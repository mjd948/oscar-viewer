"use client";

import {useEffect, useRef} from "react";
import type {INode} from "@/lib/data/osh/Node";
import {resolveFetchCredentials} from "@/lib/data/osh/FetchCredentials";

const ADJUDICATION_SYNC_CHANNEL = "oscar-adjudication-sync";
export const DEFAULT_ADJUDICATION_SYNC_INTERVAL_MS = 4_000;

export interface RemoteAdjudicationEvent {
    revision: number;
    occupancyObsId: string;
    laneUid: string;
    laneName: string;
    adjudicationCode: number;
    adjudicatedAt: string;
}

export interface AdjudicationEventsResponse {
    revision?: number;
    reset?: boolean;
    events?: RemoteAdjudicationEvent[];
}

export interface BroadcastAdjudicationScope {
    laneName?: string | null;
    laneUid?: string | null;
}

export interface UseAdjudicationSyncArgs {
    enabled: boolean;
    nodes: INode[];
    onAdjudicationsReceived: (occupancyObsIds: Set<string>) => void;
    onFullReconcileNeeded: () => void;
    scopedLaneNames?: ReadonlySet<string>;
    scopedLaneUids?: ReadonlySet<string>;
    isVisibleOccupancyObsId?: (occupancyObsId: string) => boolean;
    pollIntervalMs?: number;
    fetchImpl?: typeof fetch;
}

export function broadcastLocalAdjudication(
    occupancyObsId?: string | null,
    scope?: BroadcastAdjudicationScope,
): void {
    if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") {
        return;
    }
    try {
        const channel = new BroadcastChannel(ADJUDICATION_SYNC_CHANNEL);
        const laneName = scope?.laneName?.trim() || undefined;
        const laneUid = scope?.laneUid?.trim() || undefined;
        channel.postMessage({
            type: "adjudicated",
            occupancyObsId: occupancyObsId?.trim() || null,
            ...(laneName ? {laneName} : {}),
            ...(laneUid ? {laneUid} : {}),
        });
        channel.close();
    } catch {
        // Ignore BroadcastChannel errors in restricted contexts.
    }
}

function eventMatchesActiveScope(
    ev: {occupancyObsId?: string | null; laneName?: string | null; laneUid?: string | null},
    scopedLaneNames?: ReadonlySet<string>,
    scopedLaneUids?: ReadonlySet<string>,
    isVisibleOccupancyObsId?: (occupancyObsId: string) => boolean,
): boolean {
    const obsId = typeof ev.occupancyObsId === "string" ? ev.occupancyObsId.trim() : "";
    if (obsId && isVisibleOccupancyObsId?.(obsId)) {
        return true;
    }
    const hasScopeFilter =
        Boolean(scopedLaneNames && scopedLaneNames.size > 0)
        || Boolean(scopedLaneUids && scopedLaneUids.size > 0);
    if (!hasScopeFilter) {
        return true;
    }
    const laneName = typeof ev.laneName === "string" ? ev.laneName.trim() : "";
    const laneUid = typeof ev.laneUid === "string" ? ev.laneUid.trim() : "";
    // Fail-safe: include events lacking both scope fields so older servers/tabs still sync.
    if (!laneName && !laneUid) {
        return true;
    }
    if (laneName && scopedLaneNames?.has(laneName)) {
        return true;
    }
    if (laneUid && scopedLaneUids?.has(laneUid)) {
        return true;
    }
    return false;
}

export function buildAdjudicationEventsUrl(node: INode, sinceRevision: number): string {
    const withDiagnostics = node as INode & {getDiagnosticsEndpoint?: (noProtocolPrefix?: boolean) => string};
    let diagnosticsBase: string;
    if (typeof withDiagnostics.getDiagnosticsEndpoint === "function") {
        diagnosticsBase = withDiagnostics.getDiagnosticsEndpoint(false).replace(/\/+$/, "");
    } else {
        const oshPathRoot = String(node.oshPathRoot ?? "/sensorhub").trim().replace(/\/+$/, "") || "/sensorhub";
        const hostPort = node.port ? `${node.address}:${node.port}` : node.address;
        diagnosticsBase = node.address
            ? `https://${hostPort}${oshPathRoot}/oscar/diagnostics`
            : `${oshPathRoot}/oscar/diagnostics`;
    }
    return `${diagnosticsBase}/adjudication-events?since=${encodeURIComponent(String(sinceRevision))}`;
}

function buildNodeAuthHeaders(node: INode): Record<string, string> {
    if (typeof node.getBasicAuthHeader === "function") {
        const headers = node.getBasicAuthHeader();
        if (headers && typeof headers === "object") {
            return headers as Record<string, string>;
        }
    }
    return {};
}

/**
 * Keeps live `alarmtable` dashboards, wallboards, and the Global Active Alarm Banner
 * synchronized when alarms are adjudicated from another browser tab, another operator
 * workstation, bulk adjudication, or automated EML / extended-occupancy release.
 *
 * Uses a zero-database in-memory server revision counter (`GET .../adjudication-events?since=`)
 * polled only while the tab is visible, paired with same-origin `BroadcastChannel` for
 * instant cross-tab sync. Gracefully disables per-node polling on HTTP 404/405/501 so
 * older servers never accumulate failed requests.
 */
export function useAdjudicationSync({
    enabled,
    nodes,
    onAdjudicationsReceived,
    onFullReconcileNeeded,
    scopedLaneNames,
    scopedLaneUids,
    isVisibleOccupancyObsId,
    pollIntervalMs = DEFAULT_ADJUDICATION_SYNC_INTERVAL_MS,
    fetchImpl,
}: UseAdjudicationSyncArgs): void {
    const onAdjudicationsRef = useRef(onAdjudicationsReceived);
    const onReconcileRef = useRef(onFullReconcileNeeded);
    const scopedLaneNamesRef = useRef(scopedLaneNames);
    const scopedLaneUidsRef = useRef(scopedLaneUids);
    const isVisibleOccupancyObsIdRef = useRef(isVisibleOccupancyObsId);
    onAdjudicationsRef.current = onAdjudicationsReceived;
    onReconcileRef.current = onFullReconcileNeeded;
    scopedLaneNamesRef.current = scopedLaneNames;
    scopedLaneUidsRef.current = scopedLaneUids;
    isVisibleOccupancyObsIdRef.current = isVisibleOccupancyObsId;

    const revisionByNodeRef = useRef<Map<string, number>>(new Map());
    const unsupportedNodesRef = useRef<Set<string>>(new Set());

    // Stable node-identity signature so polling resets only when the node set changes.
    const nodesKey = nodes
        .map(n => `${n.id ?? ""}|${n.address ?? ""}|${n.port ?? ""}|${n.oshPathRoot ?? ""}|${n.csAPIEndpoint ?? ""}`)
        .sort()
        .join(";");
    const nodesRef = useRef(nodes);
    nodesRef.current = nodes;
    const channelRef = useRef<BroadcastChannel | null>(null);

    useEffect(() => {
        if (!enabled || typeof window === "undefined") {
            return;
        }
        if (typeof BroadcastChannel === "undefined") {
            return;
        }
        let channel: BroadcastChannel | null = null;
        try {
            channel = new BroadcastChannel(ADJUDICATION_SYNC_CHANNEL);
            channelRef.current = channel;
            channel.onmessage = (evt: MessageEvent) => {
                const payload = evt?.data;
                if (!payload) return;
                if (payload.type === "adjudicated") {
                    const obsId = typeof payload.occupancyObsId === "string" ? payload.occupancyObsId.trim() : "";
                    if (!eventMatchesActiveScope(
                        {
                            occupancyObsId: obsId,
                            laneName: typeof payload.laneName === "string" ? payload.laneName : null,
                            laneUid: typeof payload.laneUid === "string" ? payload.laneUid : null,
                        },
                        scopedLaneNamesRef.current,
                        scopedLaneUidsRef.current,
                        isVisibleOccupancyObsIdRef.current,
                    )) {
                        return;
                    }
                    if (obsId) {
                        onAdjudicationsRef.current(new Set([obsId]));
                    }
                    onReconcileRef.current();
                } else if (payload.type === "remote-adjudicated") {
                    if (Array.isArray(payload.events)) {
                        const ids = new Set<string>();
                        let matchedAny = false;
                        for (const rawEv of payload.events) {
                            if (!rawEv || typeof rawEv !== "object") continue;
                            if (!eventMatchesActiveScope(
                                rawEv as {occupancyObsId?: string | null; laneName?: string | null; laneUid?: string | null},
                                scopedLaneNamesRef.current,
                                scopedLaneUidsRef.current,
                                isVisibleOccupancyObsIdRef.current,
                            )) {
                                continue;
                            }
                            matchedAny = true;
                            const obsId = typeof rawEv.occupancyObsId === "string" ? rawEv.occupancyObsId.trim() : "";
                            if (obsId) {
                                ids.add(obsId);
                            }
                        }
                        if (!matchedAny) return;
                        if (ids.size > 0) {
                            onAdjudicationsRef.current(ids);
                        }
                        onReconcileRef.current();
                    } else if (Array.isArray(payload.occupancyObsIds)) {
                        const ids = new Set<string>();
                        for (const raw of payload.occupancyObsIds) {
                            if (typeof raw === "string" && raw.trim()) {
                                ids.add(raw.trim());
                            }
                        }
                        if (ids.size > 0) {
                            onAdjudicationsRef.current(ids);
                        }
                        onReconcileRef.current();
                    }
                }
            };
        } catch {
            return;
        }
        return () => {
            if (channelRef.current === channel) {
                channelRef.current = null;
            }
            try {
                channel?.close();
            } catch {
                // Ignore close errors.
            }
        };
    }, [enabled]);

    useEffect(() => {
        if (!enabled || typeof window === "undefined" || nodesRef.current.length === 0) {
            return;
        }
        const activeFetch = fetchImpl ?? (typeof fetch === "function" ? fetch.bind(window) : null);
        if (!activeFetch) {
            return;
        }

        let disposed = false;
        let inFlight = false;
        let activeController: AbortController | null = null;

        const pollOnce = async () => {
            if (disposed || inFlight) return;
            if (typeof document !== "undefined" && document.visibilityState === "hidden") {
                return;
            }
            const currentNodes = nodesRef.current;
            if (currentNodes.length === 0) return;

            inFlight = true;
            const controller = new AbortController();
            activeController = controller;
            const collectedObsIds = new Set<string>();
            const relayEvents: Array<{occupancyObsId: string; laneName: string; laneUid: string}> = [];
            let needsFullReconcile = false;

            try {
                await Promise.all(
                    currentNodes.map(async (node) => {
                        const nodeKey = node.id || `${node.address}:${node.port}`;
                        if (unsupportedNodesRef.current.has(nodeKey)) {
                            return;
                        }
                        const knownRev = revisionByNodeRef.current.has(nodeKey)
                            ? revisionByNodeRef.current.get(nodeKey)!
                            : -1;
                        const url = buildAdjudicationEventsUrl(node, knownRev);
                        try {
                            const headers: Record<string, string> = {
                                ...buildNodeAuthHeaders(node),
                                Accept: "application/json",
                            };
                            const res = await activeFetch(url, {
                                method: "GET",
                                mode: "cors",
                                credentials: resolveFetchCredentials(url, headers),
                                headers,
                                cache: "no-store",
                                signal: controller.signal,
                            });
                            if (res.status === 404 || res.status === 405 || res.status === 501) {
                                unsupportedNodesRef.current.add(nodeKey);
                                return;
                            }
                            if (!res.ok) {
                                return;
                            }
                            const body = (await res.json()) as AdjudicationEventsResponse;
                            if (typeof body.revision === "number" && Number.isFinite(body.revision)) {
                                revisionByNodeRef.current.set(nodeKey, body.revision);
                            }
                            if (knownRev >= 0) {
                                if (body.reset) {
                                    needsFullReconcile = true;
                                }
                                if (Array.isArray(body.events) && body.events.length > 0) {
                                    for (const ev of body.events) {
                                        if (!eventMatchesActiveScope(
                                            ev,
                                            scopedLaneNamesRef.current,
                                            scopedLaneUidsRef.current,
                                            isVisibleOccupancyObsIdRef.current,
                                        )) {
                                            continue;
                                        }
                                        needsFullReconcile = true;
                                        const obsId = typeof ev?.occupancyObsId === "string"
                                            ? ev.occupancyObsId.trim()
                                            : "";
                                        if (obsId) {
                                            collectedObsIds.add(obsId);
                                            relayEvents.push({
                                                occupancyObsId: obsId,
                                                laneName: typeof ev?.laneName === "string" ? ev.laneName.trim() : "",
                                                laneUid: typeof ev?.laneUid === "string" ? ev.laneUid.trim() : "",
                                            });
                                        }
                                    }
                                }
                            }
                        } catch {
                            // Ignore transient network errors or aborts; retry on next interval.
                        }
                    }),
                );

                if (disposed) return;
                if (collectedObsIds.size > 0) {
                    onAdjudicationsRef.current(collectedObsIds);
                    if (typeof BroadcastChannel !== "undefined") {
                        try {
                            const payload = {
                                type: "remote-adjudicated",
                                occupancyObsIds: Array.from(collectedObsIds),
                                events: relayEvents,
                            };
                            if (channelRef.current) {
                                channelRef.current.postMessage(payload);
                            } else {
                                const relay = new BroadcastChannel(ADJUDICATION_SYNC_CHANNEL);
                                relay.postMessage(payload);
                                relay.close();
                            }
                        } catch {
                            // Ignore BroadcastChannel relay errors in restricted contexts.
                        }
                    }
                }
                if (needsFullReconcile) {
                    onReconcileRef.current();
                }
            } finally {
                if (activeController === controller) {
                    activeController = null;
                }
                inFlight = false;
            }
        };

        void pollOnce();
        const timer = window.setInterval(() => {
            void pollOnce();
        }, Math.max(1_000, pollIntervalMs));

        const handleVisibilityChange = () => {
            if (typeof document !== "undefined" && document.visibilityState === "visible") {
                void pollOnce();
            }
        };
        document.addEventListener("visibilitychange", handleVisibilityChange);

        return () => {
            disposed = true;
            window.clearInterval(timer);
            document.removeEventListener("visibilitychange", handleVisibilityChange);
            activeController?.abort();
        };
    }, [enabled, fetchImpl, nodesKey, pollIntervalMs]);
}
