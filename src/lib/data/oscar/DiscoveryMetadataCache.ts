/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import packageJson from "../../../../package.json";

export const DISCOVERY_CACHE_PREFIX = "oscar:discovery:v1:";
export const DISCOVERY_CACHE_SCHEMA_VERSION = 1;
export const DISCOVERY_CACHE_TTL_MS = 5 * 60 * 1_000; // 300_000 ms
export const MAX_DISCOVERY_CACHE_ENTRY_CHARS = 4_000_000;
export const SWR_REVALIDATE_DELAY_MS = 3_000;

export const DISCOVERY_CACHE_APP_VERSION: string =
    typeof packageJson?.version === "string" && packageJson.version.trim().length > 0
        ? packageJson.version.trim()
        : "unknown";

export interface RawDiscoverySnapshot {
    systems: any[];
    datastreams: any[];
    controlStreams: any[];
    /** Active configured lane/mobile UIDs from /oscar/diagnostics/active-lanes (null/omitted on pre-4.5.5 peers). */
    activeLaneUids?: string[] | null;
}

export interface DiscoveryCacheEntry {
    snapshot: RawDiscoverySnapshot;
    fingerprint: string;
    ts: number;
}

interface StoredDiscoveryCacheEnvelope {
    v: number;
    ts: number;
    fingerprint: string;
    snapshot: RawDiscoverySnapshot;
}

export interface DiscoveryCacheStorageLike {
    readonly length: number;
    key(index: number): string | null;
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}

export interface DiscoveryCacheRuntimeOptions {
    storage?: DiscoveryCacheStorageLike | null;
    now?: () => number;
    ttlMs?: number;
    maxEntryChars?: number;
    origin?: string;
    appVersion?: string;
}

export interface DiscoveryCacheKeyParams {
    origin: string;
    nodeEndpoint: string;
    viewKey?: string | null;
    authIdentityOrMode: string;
    appVersion?: string;
}

export interface DiscoveryCacheNodeLike {
    address?: string;
    port?: number;
    oshPathRoot?: string;
    csAPIEndpoint?: string;
    authenticationMode?: string;
    auth?: {username?: string; password?: string; token?: string};
    getConnectedSystemsEndpoint?: (noProtocolPrefix?: boolean) => string;
}

/**
 * Computes a deterministic 64-bit hex fingerprint (two independent 32-bit FNV-1a
 * passes) so cache keys stay compact and never store plaintext credentials.
 */
export function fingerprintString(input: string): string {
    let h1 = 0x811c9dc5;
    let h2 = 0x01000193;
    for (let i = 0; i < input.length; i++) {
        const ch = input.charCodeAt(i);
        h1 ^= ch;
        h1 = Math.imul(h1, 0x01000193);
        h2 ^= (ch + (i & 0xff));
        h2 = Math.imul(h2, 0x85ebca6b);
    }
    return `${(h1 >>> 0).toString(16).padStart(8, "0")}${(h2 >>> 0).toString(16).padStart(8, "0")}`;
}

function normalizePathSegment(segment: string | undefined, fallback: string): string {
    const raw = (segment ?? fallback).trim();
    if (!raw) return fallback;
    return raw.startsWith("/") ? raw.replace(/\/+$/, "") : `/${raw.replace(/\/+$/, "")}`;
}

export function normalizeDiscoveryNodeEndpoint(nodeOrEndpoint: DiscoveryCacheNodeLike | string): string {
    let rawEndpoint = "";
    if (typeof nodeOrEndpoint === "string") {
        rawEndpoint = nodeOrEndpoint.trim();
    } else if (typeof nodeOrEndpoint.getConnectedSystemsEndpoint === "function") {
        rawEndpoint = String(nodeOrEndpoint.getConnectedSystemsEndpoint(false) ?? "").trim();
    } else {
        const address = String(nodeOrEndpoint.address ?? "").trim();
        const port = nodeOrEndpoint.port ?? 443;
        const root = normalizePathSegment(nodeOrEndpoint.oshPathRoot, "/sensorhub");
        const api = normalizePathSegment(nodeOrEndpoint.csAPIEndpoint, "/api");
        rawEndpoint = address ? `https://${address}:${port}${root}${api}` : "";
    }

    if (!rawEndpoint) return "";
    try {
        const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(rawEndpoint)
            ? rawEndpoint
            : `https://${rawEndpoint}`;
        const parsed = new URL(withScheme);
        const normalizedPath = parsed.pathname.replace(/\/+$/, "") || "/";
        const portPart = parsed.port ? `:${parsed.port}` : "";
        return `${parsed.protocol.toLowerCase()}//${parsed.hostname.toLowerCase()}${portPart}${normalizedPath}`;
    } catch {
        return rawEndpoint.toLowerCase().replace(/\/+$/, "");
    }
}

export function resolveNodeAuthCacheIdentity(
    node: DiscoveryCacheNodeLike,
    sessionIdentity?: string | null,
): string {
    const mode = (node.authenticationMode || "session").trim().toLowerCase();
    if (mode === "bearer") {
        const token = (node.auth?.token ?? "").trim();
        return `bearer:${fingerprintString(token)}`;
    }
    if (mode === "basic") {
        const username = node.auth?.username ?? "";
        const password = node.auth?.password ?? "";
        return `basic:${fingerprintString(`${username}\u001f${password}`)}`;
    }
    const normalizedSession = typeof sessionIdentity === "string" && sessionIdentity.trim().length > 0
        ? sessionIdentity.trim()
        : "anonymous";
    return `session:${fingerprintString(normalizedSession)}`;
}

export function resolveDefaultOrigin(originOverride?: string): string {
    if (typeof originOverride === "string") {
        return originOverride.trim().toLowerCase().replace(/\/+$/, "");
    }
    if (typeof window !== "undefined" && typeof window.location?.origin === "string") {
        return window.location.origin.trim().toLowerCase().replace(/\/+$/, "");
    }
    return "";
}

/**
 * Builds a collision-resistant cache key partitioned by:
 * `(origin, normalizedNodeEndpoint, viewKey, authIdentityOrMode, appVersion)`.
 */
export function buildDiscoveryCacheKey(params: DiscoveryCacheKeyParams): string {
    const normalizedOrigin = resolveDefaultOrigin(params.origin);
    const normalizedEndpoint = normalizeDiscoveryNodeEndpoint(params.nodeEndpoint);
    const normalizedView = params.viewKey && params.viewKey.trim().length > 0
        ? params.viewKey.trim()
        : "__all__";
    const normalizedAuth = (params.authIdentityOrMode || "session:anonymous").trim();
    const normalizedVersion = (params.appVersion || DISCOVERY_CACHE_APP_VERSION).trim();

    return [
        `${DISCOVERY_CACHE_PREFIX}${fingerprintString(normalizedOrigin)}`,
        fingerprintString(normalizedEndpoint),
        encodeURIComponent(normalizedView),
        encodeURIComponent(normalizedAuth),
        encodeURIComponent(normalizedVersion),
    ].join("|");
}

function getDefaultStorage(): DiscoveryCacheStorageLike | null {
    if (typeof window === "undefined")
        return null;
    try {
        return window.sessionStorage ?? null;
    } catch {
        return null;
    }
}

function resolveStorage(options?: Pick<DiscoveryCacheRuntimeOptions, "storage">): DiscoveryCacheStorageLike | null {
    if (options && "storage" in options) {
        return options.storage ?? null;
    }
    return getDefaultStorage();
}

function canonicalItemKey(item: any): string {
    if (!item || typeof item !== "object") return "";
    const id = typeof item.id === "string" ? item.id : "";
    const uid = typeof item.properties?.uid === "string" ? item.properties.uid : "";
    return `${id}\u001f${uid}`;
}

const VOLATILE_DATASTREAM_FIELDS = new Set(["phenomenonTime", "resultTime", "runTimes"]);
const VOLATILE_CONTROLSTREAM_FIELDS = new Set(["issueTime", "executionTime", "runTimes"]);

function omitObjectKeys(
    value: Record<string, unknown>,
    volatileKeys: ReadonlySet<string>,
): Record<string, unknown> {
    let stripped: Record<string, unknown> | null = null;
    for (const [key, fieldValue] of Object.entries(value)) {
        if (volatileKeys.has(key)) {
            if (!stripped) {
                stripped = {...value};
            }
            delete stripped[key];
            continue;
        }
        if (key === "properties" && fieldValue && typeof fieldValue === "object" && !Array.isArray(fieldValue)) {
            const nested = omitObjectKeys(fieldValue as Record<string, unknown>, volatileKeys);
            if (nested !== fieldValue) {
                if (!stripped) {
                    stripped = {...value};
                }
                stripped[key] = nested;
            }
        }
    }
    return stripped ?? value;
}

function normalizeItemForFingerprint(item: any, volatileKeys: ReadonlySet<string> | null): any {
    if (!volatileKeys || !item || typeof item !== "object" || Array.isArray(item)) {
        return item;
    }
    return omitObjectKeys(item as Record<string, unknown>, volatileKeys);
}

function hashCollection(items: any[], volatileKeys: ReadonlySet<string> | null = null): string {
    const entries = items.map((item) => {
        const normalized = normalizeItemForFingerprint(item, volatileKeys);
        let serialized = "";
        try {
            serialized = JSON.stringify(normalized) ?? "";
        } catch {
            serialized = "";
        }
        return `${canonicalItemKey(item)}\u001e${serialized}`;
    });
    entries.sort();
    return fingerprintString(entries.join("\u001d"));
}

/**
 * Order-independent structural fingerprint across raw systems, datastreams,
 * and controlstreams so silent SWR revalidation only updates Redux when
 * server discovery metadata actually changed (ignoring volatile live telemetry
 * and command time-extent fields that advance every second on active lanes).
 */
export function computeDiscoverySnapshotFingerprint(snapshot: RawDiscoverySnapshot): string {
    const baseSystemsHash = hashCollection(snapshot.systems);
    const systemsHash = Array.isArray(snapshot.activeLaneUids)
        ? fingerprintString(
            `${baseSystemsHash}\u001c${snapshot.activeLaneUids.length}\u001c${[...snapshot.activeLaneUids].sort().join("\u001d")}`,
        )
        : baseSystemsHash;
    return [
        snapshot.systems.length,
        systemsHash,
        snapshot.datastreams.length,
        hashCollection(snapshot.datastreams, VOLATILE_DATASTREAM_FIELDS),
        snapshot.controlStreams.length,
        hashCollection(snapshot.controlStreams, VOLATILE_CONTROLSTREAM_FIELDS),
    ].join(":");
}

function isValidSnapshot(value: unknown): value is RawDiscoverySnapshot {
    if (!value || typeof value !== "object") return false;
    const candidate = value as Record<string, unknown>;
    return (
        Array.isArray(candidate.systems)
        && Array.isArray(candidate.datastreams)
        && Array.isArray(candidate.controlStreams)
    );
}

/**
 * Reads a fresh (`age < ttlMs`, default 5 min) discovery metadata snapshot from
 * `sessionStorage`. Expired or malformed entries are removed automatically and
 * all storage errors fail open by returning `null`.
 */
export function readDiscoveryMetadataCache(
    key: string,
    options?: DiscoveryCacheRuntimeOptions,
): DiscoveryCacheEntry | null {
    const storage = resolveStorage(options);
    if (!storage || !key) return null;

    const now = options?.now ? options.now() : Date.now();
    const ttlMs = options?.ttlMs ?? DISCOVERY_CACHE_TTL_MS;

    try {
        const raw = storage.getItem(key);
        if (!raw) return null;

        const parsed = JSON.parse(raw) as Partial<StoredDiscoveryCacheEnvelope> | null;
        if (
            !parsed
            || typeof parsed !== "object"
            || parsed.v !== DISCOVERY_CACHE_SCHEMA_VERSION
            || typeof parsed.ts !== "number"
            || !Number.isFinite(parsed.ts)
            || !isValidSnapshot(parsed.snapshot)
        ) {
            try {
                storage.removeItem(key);
            } catch {
                // Ignore cleanup errors.
            }
            return null;
        }

        const ageMs = now - parsed.ts;
        if (!Number.isFinite(ageMs) || ageMs < 0 || ageMs >= ttlMs) {
            try {
                storage.removeItem(key);
            } catch {
                // Ignore cleanup errors.
            }
            return null;
        }

        const fingerprint = typeof parsed.fingerprint === "string" && parsed.fingerprint.length > 0
            ? parsed.fingerprint
            : computeDiscoverySnapshotFingerprint(parsed.snapshot);

        return {
            snapshot: parsed.snapshot,
            fingerprint,
            ts: parsed.ts,
        };
    } catch {
        try {
            storage.removeItem(key);
        } catch {
            // Ignore storage errors in private browsing or restricted sandboxes.
        }
        return null;
    }
}

function evictOtherDiscoveryEntries(storage: DiscoveryCacheStorageLike, keepKey: string): void {
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k && k.startsWith(DISCOVERY_CACHE_PREFIX) && k !== keepKey) {
            keysToRemove.push(k);
        }
    }
    for (const k of keysToRemove) {
        storage.removeItem(k);
    }
}

/**
 * Writes a raw JSON discovery snapshot to `sessionStorage` with a bounded size
 * cap and fail-open `QuotaExceededError` handling (evicts older discovery keys
 * once, then skips caching safely if the entry still exceeds quota).
 */
export function writeDiscoveryMetadataCache(
    key: string,
    snapshot: RawDiscoverySnapshot,
    options?: DiscoveryCacheRuntimeOptions,
): boolean {
    const storage = resolveStorage(options);
    if (!storage || !key || !isValidSnapshot(snapshot)) return false;

    const now = options?.now ? options.now() : Date.now();
    const maxEntryChars = options?.maxEntryChars ?? MAX_DISCOVERY_CACHE_ENTRY_CHARS;

    let serialized: string;
    try {
        const envelope: StoredDiscoveryCacheEnvelope = {
            v: DISCOVERY_CACHE_SCHEMA_VERSION,
            ts: now,
            fingerprint: computeDiscoverySnapshotFingerprint(snapshot),
            snapshot,
        };
        serialized = JSON.stringify(envelope);
    } catch {
        return false;
    }

    if (serialized.length > maxEntryChars) {
        return false;
    }

    try {
        storage.setItem(key, serialized);
        return true;
    } catch {
        try {
            evictOtherDiscoveryEntries(storage, key);
            storage.setItem(key, serialized);
            return true;
        } catch {
            // Fail open on QuotaExceededError or restricted storage modes.
            return false;
        }
    }
}

/**
 * Clears cached discovery metadata entries from `sessionStorage`. When
 * `nodeEndpoint` is provided, only entries matching that normalized node
 * endpoint are removed; otherwise all discovery cache entries are cleared.
 */
export function invalidateDiscoveryMetadataCache(options?: {
    origin?: string;
    nodeEndpoint?: DiscoveryCacheNodeLike | string;
    storage?: DiscoveryCacheStorageLike | null;
}): void {
    const storage = resolveStorage(options);
    if (!storage) return;

    const originFingerprint = options?.origin !== undefined
        ? fingerprintString(resolveDefaultOrigin(options.origin))
        : null;
    const endpointFingerprint = options?.nodeEndpoint !== undefined
        ? fingerprintString(normalizeDiscoveryNodeEndpoint(options.nodeEndpoint))
        : null;

    try {
        const matchingKeys: string[] = [];
        for (let i = 0; i < storage.length; i++) {
            const k = storage.key(i);
            if (!k || !k.startsWith(DISCOVERY_CACHE_PREFIX)) continue;

            if (originFingerprint !== null || endpointFingerprint !== null) {
                const body = k.slice(DISCOVERY_CACHE_PREFIX.length);
                const [keyOriginFp, keyEndpointFp] = body.split("|");
                if (originFingerprint !== null && keyOriginFp !== originFingerprint) continue;
                if (endpointFingerprint !== null && keyEndpointFp !== endpointFingerprint) continue;
            }
            matchingKeys.push(k);
        }
        for (const k of matchingKeys) {
            storage.removeItem(k);
        }
    } catch {
        // Ignore unavailable or restricted sessionStorage.
    }
}

/**
 * Returns true when an HTTP status code or thrown fetch/osh-js error indicates
 * an authentication or authorization rejection (`401` or `403`).
 */
export function isAuthRejectionStatusOrError(errorOrStatus: unknown): boolean {
    if (typeof errorOrStatus === "number") {
        return errorOrStatus === 401 || errorOrStatus === 403;
    }
    if (!errorOrStatus || typeof errorOrStatus !== "object") {
        return false;
    }
    const err = errorOrStatus as {
        status?: unknown;
        response?: {status?: unknown};
        message?: unknown;
    };
    const status = Number(err.response?.status ?? err.status ?? 0);
    if (status === 401 || status === 403) {
        return true;
    }
    if (typeof err.message === "string" && /\b(?:Got\s+)?(?:HTTP\s+)?(401|403)\b/i.test(err.message)) {
        return true;
    }
    return false;
}
