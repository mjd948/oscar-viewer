import {LaneMapEntry} from "@/lib/data/oscar/LaneCollection";
import {INode} from "@/lib/data/osh/Node";
import {getCachedSessionInfo} from "@/lib/data/oscar/AuthSessionApi";
import {
    buildDiscoveryCacheKey,
    computeDiscoverySnapshotFingerprint,
    type DiscoveryCacheRuntimeOptions,
    invalidateDiscoveryMetadataCache,
    normalizeDiscoveryNodeEndpoint,
    type RawDiscoverySnapshot,
    readDiscoveryMetadataCache,
    resolveDefaultOrigin,
    resolveNodeAuthCacheIdentity,
    writeDiscoveryMetadataCache,
} from "@/lib/data/oscar/DiscoveryMetadataCache";

export {invalidateDiscoveryMetadataCache};

export interface LaneDiscoveryOptions {
    /** Session/user identity string used to isolate sessionStorage SWR cache keys per user. */
    authIdentity?: string | null;
    /** Skip reading from sessionStorage cache (still writes fresh raw snapshots on success). */
    bypassCache?: boolean;
    /** Optional storage/clock/origin/version overrides for deterministic tests. */
    cacheOptions?: DiscoveryCacheRuntimeOptions;
}

export interface LaneDiscoveryResult {
    laneMap: Map<string, LaneMapEntry>;
    failures: Array<{node: INode; reason: unknown}>;
    hydratedFromCache: boolean;
    hydratedNodeIds: Set<string>;
    fingerprintsByNodeId: Map<string, string>;
}

export interface LaneRevalidationResult {
    changed: boolean;
    laneMap: Map<string, LaneMapEntry> | null;
    replacedEntries: LaneMapEntry[];
    failures: Array<{node: INode; reason: unknown}>;
    fingerprintsByNodeId: Map<string, string>;
}

function mergeNodeLanes(
    allLanes: Map<string, LaneMapEntry>,
    node: INode,
    nodeLaneMap: Map<string, LaneMapEntry>,
) {
    nodeLaneMap.forEach((value, key) => {
        if (!allLanes.has(key)) {
            allLanes.set(key, value);
            return;
        }

        const prefixedKey = `${node.name} - ${key}`;
        value.setLaneName(prefixedKey);
        allLanes.set(prefixedKey, value);

        const existing = allLanes.get(key);
        if (existing) {
            const existingPrefixedKey = `${existing.parentNode.name} - ${key}`;
            existing.setLaneName(existingPrefixedKey);
            allLanes.set(existingPrefixedKey, existing);
            allLanes.delete(key);
        }
    });
}

function resolveSessionIdentity(explicitIdentity?: string | null): string | null {
    if (typeof explicitIdentity === "string" && explicitIdentity.trim().length > 0) {
        return explicitIdentity.trim();
    }
    const cached = getCachedSessionInfo();
    if (!cached?.username) {
        return null;
    }
    const views = Array.isArray(cached.allowedViews) ? cached.allowedViews.join(",") : "";
    return `${cached.username}|${views}`;
}

function buildNodeDiscoveryCacheKey(
    node: INode,
    viewKey: string | null,
    options?: LaneDiscoveryOptions,
): string | null {
    const endpoint = normalizeDiscoveryNodeEndpoint(node);
    if (!endpoint) return null;
    const sessionIdentity = resolveSessionIdentity(options?.authIdentity);
    return buildDiscoveryCacheKey({
        origin: options?.cacheOptions?.origin ?? resolveDefaultOrigin(),
        nodeEndpoint: endpoint,
        viewKey,
        authIdentityOrMode: resolveNodeAuthCacheIdentity(node, sessionIdentity),
        appVersion: options?.cacheOptions?.appVersion,
    });
}

function attachDefaultConSysApis(nodeLaneMap: Map<string, LaneMapEntry>): void {
    for (const [key, mapEntry] of nodeLaneMap.entries()) {
        try {
            mapEntry.addDefaultConSysApis();
        } catch (error) {
            console.error(`[ERROR] addDefaultConSysApis failed for ${key}:`, error);
        }
    }
}

function getCanonicalLaneKey(entry: LaneMapEntry, fallbackKey: string): string {
    const systemName = (entry.laneSystem as any)?.properties?.properties?.name;
    if (typeof systemName === "string" && systemName.length > 0) {
        return systemName;
    }
    const prefix = entry.parentNode?.name ? `${entry.parentNode.name} - ` : "";
    if (prefix && fallbackKey.startsWith(prefix)) {
        return fallbackKey.slice(prefix.length);
    }
    return fallbackKey;
}

/**
 * Discovers each node independently and publishes a snapshot as soon as that
 * node is usable. A slow or failed node never withholds lanes from healthy
 * nodes while the remaining discovery work settles.
 *
 * When a fresh (`< 5 min`) `sessionStorage` raw-JSON discovery snapshot exists
 * for a node, hydrates its `LaneMapEntry` immediately (stale-while-revalidate)
 * so reloads and direct `/lane-view` links avoid blocking on `/systems` and
 * `/datastreams` downloads over slow cellular links.
 */
export async function discoverLanesIncrementally(
    nodes: INode[],
    publish: (laneMap: Map<string, LaneMapEntry>) => void,
    viewKey: string | null = null,
    options?: LaneDiscoveryOptions,
): Promise<LaneDiscoveryResult> {
    const allLanes = new Map<string, LaneMapEntry>();
    const hydratedNodeIds = new Set<string>();
    const fingerprintsByNodeId = new Map<string, string>();

    const settled = await Promise.allSettled(nodes.map(async (node) => {
        const supportsSnapshotCache =
            typeof node.hydrateLaneDiscoverySnapshot === "function"
            && typeof node.extractLaneDiscoverySnapshot === "function";
        const cacheKey = supportsSnapshotCache
            ? buildNodeDiscoveryCacheKey(node, viewKey, options)
            : null;

        if (!options?.bypassCache && supportsSnapshotCache && cacheKey) {
            const cached = readDiscoveryMetadataCache(cacheKey, options?.cacheOptions);
            if (cached) {
                const hydratedLaneMap = node.hydrateLaneDiscoverySnapshot!(cached.snapshot, viewKey);
                if (hydratedLaneMap && hydratedLaneMap.size > 0) {
                    attachDefaultConSysApis(hydratedLaneMap);
                    mergeNodeLanes(allLanes, node, hydratedLaneMap);
                    if (node.id) {
                        hydratedNodeIds.add(node.id);
                        fingerprintsByNodeId.set(node.id, cached.fingerprint);
                    }
                    publish(new Map(allLanes));
                    return;
                }
            }
        }

        const nodeLaneMap = await node.fetchLaneSystemsAndSubsystems(viewKey);
        if (!nodeLaneMap)
            return;

        // An empty scoped result must not turn into an unfiltered stream query.
        if (nodeLaneMap.size === 0)
            return;

        // These API queries are independent and can safely run together.
        await Promise.all([
            node.fetchDataStreams(nodeLaneMap),
            node.fetchLaneControlStreams(nodeLaneMap),
        ]);

        if (supportsSnapshotCache) {
            const rawSnapshot = node.extractLaneDiscoverySnapshot!(nodeLaneMap);
            if (rawSnapshot) {
                const fp = computeDiscoverySnapshotFingerprint(rawSnapshot);
                if (node.id) {
                    fingerprintsByNodeId.set(node.id, fp);
                }
                if (cacheKey) {
                    writeDiscoveryMetadataCache(cacheKey, rawSnapshot, options?.cacheOptions);
                }
            }
        }

        attachDefaultConSysApis(nodeLaneMap);
        mergeNodeLanes(allLanes, node, nodeLaneMap);
        publish(new Map(allLanes));
    }));

    const failures: Array<{node: INode; reason: unknown}> = [];
    settled.forEach((result, index) => {
        if (result.status === "rejected")
            failures.push({node: nodes[index], reason: result.reason});
    });

    return {
        laneMap: new Map(allLanes),
        failures,
        hydratedFromCache: hydratedNodeIds.size > 0,
        hydratedNodeIds,
        fingerprintsByNodeId,
    };
}

/**
 * Performs silent background SWR revalidation for cache-hydrated nodes.
 * Refreshes the `sessionStorage` TTL on success and only constructs replacement
 * `ConSysApi` datasources / returns `changed: true` when server discovery
 * metadata actually differs from the hydrated snapshot.
 */
export async function revalidateDiscoveredLanes(
    nodes: INode[],
    existingLaneMap: ReadonlyMap<string, LaneMapEntry>,
    viewKey: string | null,
    previousFingerprintsByNodeId: ReadonlyMap<string, string>,
    hydratedNodeIds: ReadonlySet<string>,
    options?: LaneDiscoveryOptions,
): Promise<LaneRevalidationResult> {
    const nextFingerprints = new Map<string, string>(previousFingerprintsByNodeId);
    const updatedNodeMaps = new Map<string, Map<string, LaneMapEntry>>();
    const targetNodes = nodes.filter((node) => node.id && hydratedNodeIds.has(node.id));

    if (targetNodes.length === 0) {
        return {
            changed: false,
            laneMap: null,
            replacedEntries: [],
            failures: [],
            fingerprintsByNodeId: nextFingerprints,
        };
    }

    const settled = await Promise.allSettled(targetNodes.map(async (node) => {
        const nodeLaneMap = await node.fetchLaneSystemsAndSubsystems(viewKey, {throwOnError: true});
        if (nodeLaneMap.size > 0) {
            await Promise.all([
                node.fetchDataStreams(nodeLaneMap),
                node.fetchLaneControlStreams(nodeLaneMap),
            ]);
        }

        let rawSnapshot: RawDiscoverySnapshot | null = null;
        if (typeof node.extractLaneDiscoverySnapshot === "function") {
            rawSnapshot = node.extractLaneDiscoverySnapshot(nodeLaneMap);
        }
        if (!rawSnapshot && nodeLaneMap.size === 0) {
            const rawSystems = (node.getLastDiscoveredSystems?.() ?? [])
                .map((sys: any) => sys?.properties)
                .filter((props: unknown) => props && typeof props === "object");
            rawSnapshot = {
                systems: rawSystems,
                datastreams: [],
                controlStreams: [],
            };
        }

        if (!rawSnapshot) {
            return;
        }

        const cacheKey = buildNodeDiscoveryCacheKey(node, viewKey, options);
        if (cacheKey) {
            if (nodeLaneMap.size > 0) {
                writeDiscoveryMetadataCache(cacheKey, rawSnapshot, options?.cacheOptions);
            } else {
                invalidateDiscoveryMetadataCache({
                    origin: options?.cacheOptions?.origin,
                    nodeEndpoint: node,
                    storage: options?.cacheOptions?.storage,
                });
            }
        }

        const nextFp = computeDiscoverySnapshotFingerprint(rawSnapshot);
        const prevFp = previousFingerprintsByNodeId.get(node.id);
        nextFingerprints.set(node.id, nextFp);
        if (prevFp !== nextFp) {
            updatedNodeMaps.set(node.id, nodeLaneMap);
        }
    }));

    const failures: Array<{node: INode; reason: unknown}> = [];
    settled.forEach((result, index) => {
        if (result.status === "rejected") {
            failures.push({node: targetNodes[index], reason: result.reason});
        }
    });

    if (updatedNodeMaps.size === 0) {
        return {
            changed: false,
            laneMap: null,
            replacedEntries: [],
            failures,
            fingerprintsByNodeId: nextFingerprints,
        };
    }

    // Build replacement ConSysApi datasources only for nodes that actually changed.
    for (const changedMap of updatedNodeMaps.values()) {
        attachDefaultConSysApis(changedMap);
    }

    const replacedEntries: LaneMapEntry[] = [];
    const existingByNodeId = new Map<string, Map<string, LaneMapEntry>>();
    for (const [key, entry] of existingLaneMap.entries()) {
        const nodeId = entry.parentNode?.id;
        if (!nodeId) continue;
        if (updatedNodeMaps.has(nodeId)) {
            replacedEntries.push(entry);
            continue;
        }
        let perNode = existingByNodeId.get(nodeId);
        if (!perNode) {
            perNode = new Map<string, LaneMapEntry>();
            existingByNodeId.set(nodeId, perNode);
        }
        const canonicalKey = getCanonicalLaneKey(entry, key);
        entry.setLaneName(canonicalKey);
        perNode.set(canonicalKey, entry);
    }

    const merged = new Map<string, LaneMapEntry>();
    for (const node of nodes) {
        const nodeMap = updatedNodeMaps.get(node.id) ?? existingByNodeId.get(node.id);
        if (nodeMap && nodeMap.size > 0) {
            mergeNodeLanes(merged, node, nodeMap);
        }
    }

    return {
        changed: true,
        laneMap: new Map(merged),
        replacedEntries,
        failures,
        fingerprintsByNodeId: nextFingerprints,
    };
}
