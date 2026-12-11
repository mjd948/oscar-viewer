/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

export type HostAdminTaskState =
    | 'QUEUED'
    | 'WAITING_FOR_IDLE'
    | 'RUNNING'
    | 'SUCCEEDED'
    | 'FAILED'
    | 'CANCELLED';

export interface HostAdminTaskSummary {
    requestId: string;
    action: string;
    state: HostAdminTaskState;
    requestedBy?: string;
    requestedAtUtc?: string;
    startedAtUtc?: string | null;
    completedAtUtc?: string | null;
    exitCode?: number | null;
    summary?: string;
    cancellable?: boolean;
}

export interface HostAdminStatus {
    schemaVersion: number;
    agentActive: boolean;
    hostOs?: string;
    hostArch?: string;
    containerRuntime?: string;
    oscarVersion?: string;
    lastHeartbeatUtc?: string | null;
    staleHeartbeat?: boolean;
    sandboxMode?: boolean;
    hostAdminEnabled?: boolean;
    busy: boolean;
    activeRequestId?: string | null;
    activeAction?: string | null;
    supportedActions: string[];
    recentTasks: HostAdminTaskSummary[];
    latestByAction: Record<string, HostAdminTaskSummary>;
}

export interface HostAdminTaskResult extends HostAdminTaskSummary {
    schemaVersion?: number;
    data?: Record<string, unknown>;
    redactedOutput?: string;
}

export interface HostAdminActionAccepted {
    requestId: string;
    action: string;
    state: HostAdminTaskState;
    requestedBy?: string;
    requestedAtUtc?: string;
}

export type HostAdminErrorCode =
    | 'BUSY'
    | 'FORBIDDEN'
    | 'UNAVAILABLE'
    | 'BAD_REQUEST'
    | 'TIMEOUT'
    | 'ABORTED'
    | 'UNKNOWN';

export class HostAdminApiError extends Error {
    public readonly status: number;
    public readonly code: HostAdminErrorCode;

    constructor(message: string, status: number, code: HostAdminErrorCode) {
        super(message);
        this.name = 'HostAdminApiError';
        this.status = status;
        this.code = code;
    }
}

export const HOST_ADMIN_UPS_DRIVERS = ['auto', 'nut', 'apcupsd', 'sysfs', 'win32'] as const;
export type HostAdminUpsDriver = (typeof HOST_ADMIN_UPS_DRIVERS)[number];

export const HOST_ADMIN_LOG_SERVICES = ['oscar', 'postgres', 'gateway'] as const;
export type HostAdminLogService = (typeof HOST_ADMIN_LOG_SERVICES)[number];

export const HOST_ADMIN_UUID_RE =
    /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;
export const HOST_ADMIN_UPS_NAME_RE = /^[A-Za-z0-9._:@/-]{1,64}$/;
export const HOST_ADMIN_SAN_RE = /^[A-Za-z0-9._:-]{1,253}$/;
export const HOST_ADMIN_STORE_KEY_RE = /^[A-Za-z0-9._:-]{1,128}$/;
export const HOST_ADMIN_IFACE_RE = /^[A-Za-z0-9._:-]{1,32}$/;
export const HOST_ADMIN_DOMAIN_RE = /^[A-Za-z0-9]([A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$/;
export const HOST_ADMIN_SERVICE_SLUG_RE = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/;
export const HOST_ADMIN_LOGIN_URL_RE = /^https:\/\/[A-Za-z0-9._:-]+(\/[A-Za-z0-9._~/%-]*)?$/;
export const HOST_ADMIN_FORBIDDEN_REASON_RE = /[`$;|&<>\\'"!*?{}[\]~]/;

export interface ParsedHostCheckItem {
    status: 'PASS' | 'WARN' | 'FAIL';
    message: string;
}

export interface ParsedArchiveHoldEntry {
    holdId: string;
    storeKey?: string;
    idScope?: number | string;
    generation?: string;
    reason?: string;
    createdBy?: string;
    createdAt?: string;
}

export interface ParsedDiscoveredDevice {
    kind: string;
    endpoint: string;
    details: string;
}

const HOST_ADMIN_BASES = ['/sensorhub/oscar/host-admin', '/oscar/host-admin'];

function classifyStatusCode(status: number): HostAdminErrorCode {
    if (status === 409) return 'BUSY';
    if (status === 401 || status === 403) return 'FORBIDDEN';
    if (status === 404 || status === 502 || status === 503 || status === 504) return 'UNAVAILABLE';
    if (status === 400 || status === 422) return 'BAD_REQUEST';
    return 'UNKNOWN';
}

async function requestHostAdminEndpoint(subpath: string, init?: RequestInit): Promise<Response> {
    let lastResponse: Response | null = null;
    for (const base of HOST_ADMIN_BASES) {
        const res = await fetch(`${base}${subpath}`, {
            credentials: 'include',
            ...init,
        });
        if (res.status !== 404) {
            return res;
        }
        lastResponse = res;
    }
    return lastResponse as Response;
}

async function parseHostAdminJson<T>(res: Response, fallbackMsg: string): Promise<T> {
    let payload: any = null;
    try {
        payload = await res.json();
    } catch {
        // Non-JSON error response
    }
    if (!res.ok) {
        const msg =
            (payload && typeof payload.error === 'string' && payload.error)
            || (payload && typeof payload.message === 'string' && payload.message)
            || `${fallbackMsg} (HTTP ${res.status})`;
        throw new HostAdminApiError(msg, res.status, classifyStatusCode(res.status));
    }
    return payload as T;
}

export async function fetchHostAdminStatus(
    options?: { signal?: AbortSignal }
): Promise<HostAdminStatus> {
    const res = await requestHostAdminEndpoint('/status', {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal: options?.signal,
    });
    const raw = await parseHostAdminJson<Partial<HostAdminStatus>>(
        res,
        'Unable to load host administration bridge status'
    );
    return {
        schemaVersion: typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 1,
        agentActive: Boolean(raw.agentActive),
        hostOs: typeof raw.hostOs === 'string' ? raw.hostOs : undefined,
        hostArch: typeof raw.hostArch === 'string' ? raw.hostArch : undefined,
        containerRuntime: typeof raw.containerRuntime === 'string' ? raw.containerRuntime : undefined,
        oscarVersion: typeof raw.oscarVersion === 'string' ? raw.oscarVersion : undefined,
        lastHeartbeatUtc: raw.lastHeartbeatUtc ?? null,
        staleHeartbeat: Boolean(raw.staleHeartbeat),
        sandboxMode: Boolean(raw.sandboxMode),
        hostAdminEnabled: raw.hostAdminEnabled,
        busy: Boolean(raw.busy),
        activeRequestId: raw.activeRequestId ?? null,
        activeAction: raw.activeAction ?? null,
        supportedActions: Array.isArray(raw.supportedActions) ? raw.supportedActions : [],
        recentTasks: Array.isArray(raw.recentTasks) ? raw.recentTasks : [],
        latestByAction:
            raw.latestByAction && typeof raw.latestByAction === 'object'
                ? raw.latestByAction
                : {},
    };
}

export async function submitHostAdminAction(
    action: string,
    params: Record<string, unknown> = {},
    options?: { signal?: AbortSignal }
): Promise<HostAdminActionAccepted> {
    const res = await requestHostAdminEndpoint('/action', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ action, params }),
        signal: options?.signal,
    });
    return parseHostAdminJson<HostAdminActionAccepted>(
        res,
        `Host administration action "${action}" failed`
    );
}

export interface HostAdminCancelAccepted {
    requestId: string;
    cancelRequested: boolean;
    requestedBy?: string;
    requestedAtUtc?: string;
}

export async function cancelHostAdminAction(
    requestId: string,
    options?: { signal?: AbortSignal }
): Promise<HostAdminCancelAccepted> {
    const res = await requestHostAdminEndpoint('/cancel', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ requestId }),
        signal: options?.signal,
    });
    return parseHostAdminJson<HostAdminCancelAccepted>(
        res,
        `Unable to cancel host administration request ${requestId}`
    );
}

export async function fetchHostAdminTaskResult(
    requestId: string,
    options?: { signal?: AbortSignal }
): Promise<HostAdminTaskResult> {
    const res = await requestHostAdminEndpoint(`/results/${encodeURIComponent(requestId)}`, {
        method: 'GET',
        cache: 'no-store',
        headers: { Accept: 'application/json' },
        signal: options?.signal,
    });
    return parseHostAdminJson<HostAdminTaskResult>(
        res,
        `Unable to load host administration result for ${requestId}`
    );
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        if (signal?.aborted) {
            reject(new HostAdminApiError('Polling aborted', 0, 'ABORTED'));
            return;
        }
        const onAbort = () => {
            window.clearTimeout(timer);
            reject(new HostAdminApiError('Polling aborted', 0, 'ABORTED'));
        };
        const timer = window.setTimeout(() => {
            signal?.removeEventListener('abort', onAbort);
            resolve();
        }, ms);
        signal?.addEventListener('abort', onAbort, { once: true });
    });
}

export interface SubmitAndPollHostAdminOptions {
    signal?: AbortSignal;
    initialDelayMs?: number;
    maxDelayMs?: number;
    timeoutMs?: number;
    onAccepted?: (accepted: HostAdminActionAccepted) => void;
    onProgress?: (result: HostAdminTaskResult) => void;
}

export async function submitAndPollHostAdminAction(
    action: string,
    params: Record<string, unknown> = {},
    options: SubmitAndPollHostAdminOptions = {}
): Promise<HostAdminTaskResult> {
    const defaultTimeoutMs = action === 'wsl-vhdx-compact'
        ? Math.min(5_400_000, ((typeof params.waitForIdleSeconds === 'number' ? params.waitForIdleSeconds : 0) + 1_800) * 1000)
        : action === 'archive-verify'
            ? 1_800_000
            : 120_000;
    const {
        signal,
        initialDelayMs = 350,
        maxDelayMs = 2500,
        timeoutMs = defaultTimeoutMs,
        onAccepted,
        onProgress,
    } = options;

    const accepted = await submitHostAdminAction(action, params, { signal });
    onAccepted?.(accepted);

    const deadline = Date.now() + timeoutMs;
    let delayMs = initialDelayMs;

    while (true) {
        if (signal?.aborted) {
            throw new HostAdminApiError('Polling aborted', 0, 'ABORTED');
        }
        try {
            const result = await fetchHostAdminTaskResult(accepted.requestId, { signal });
            onProgress?.(result);
            if (result.state === 'SUCCEEDED' || result.state === 'FAILED' || result.state === 'CANCELLED') {
                return result;
            }
        } catch (err: unknown) {
            if (err instanceof HostAdminApiError) {
                if (err.status === 404) {
                    // Result file not yet written by host agent; treat as QUEUED and continue polling.
                    onProgress?.({
                        requestId: accepted.requestId,
                        action: accepted.action,
                        state: 'QUEUED',
                        requestedBy: accepted.requestedBy,
                        requestedAtUtc: accepted.requestedAtUtc,
                    });
                } else if (err.code === 'FORBIDDEN' || err.code === 'BUSY' || err.code === 'ABORTED') {
                    throw err;
                }
            } else if ((err as { name?: string })?.name === 'AbortError') {
                throw new HostAdminApiError('Polling aborted', 0, 'ABORTED');
            }
        }

        if (Date.now() >= deadline) {
            throw new HostAdminApiError(
                `Timed out waiting for host administration action "${action}" (${accepted.requestId})`,
                408,
                'TIMEOUT'
            );
        }

        await sleepWithAbort(delayMs, signal);
        delayMs = Math.min(maxDelayMs, Math.round(delayMs * 1.4));
    }
}

export function parseSanEntries(raw: string): { entries: string[]; invalidEntry?: string; tooMany?: boolean } {
    const tokens = raw
        .split(/[\s,;]+/)
        .map((s) => s.trim())
        .filter(Boolean);
    const deduped = Array.from(new Set(tokens));
    if (deduped.length > 16) {
        return { entries: deduped, tooMany: true };
    }
    for (const san of deduped) {
        if (san.startsWith('-') || san.includes('..') || !HOST_ADMIN_SAN_RE.test(san)) {
            return { entries: deduped, invalidEntry: san };
        }
    }
    return { entries: deduped };
}

export function validateHoldReason(raw: string): boolean {
    const trimmed = raw.trim();
    if (trimmed.length < 1 || trimmed.length > 200) return false;
    if (trimmed.startsWith('-')) return false;
    if (HOST_ADMIN_FORBIDDEN_REASON_RE.test(trimmed)) return false;
    for (let i = 0; i < trimmed.length; i++) {
        const code = trimmed.charCodeAt(i);
        if (code < 0x20 || code === 0x7f) return false;
    }
    return true;
}

export function extractHostCheckItems(result: HostAdminTaskResult | null | undefined): ParsedHostCheckItem[] {
    if (!result) return [];
    const dataChecks = result.data?.checks;
    if (Array.isArray(dataChecks)) {
        const parsed: ParsedHostCheckItem[] = [];
        for (const item of dataChecks) {
            if (!item || typeof item !== 'object') continue;
            const status = String((item as Record<string, unknown>).status ?? '').toUpperCase();
            const message = String((item as Record<string, unknown>).message ?? '').trim();
            if ((status === 'PASS' || status === 'WARN' || status === 'FAIL') && message) {
                parsed.push({ status, message });
            }
        }
        if (parsed.length > 0) return parsed;
    }

    const out = result.redactedOutput ?? '';
    const lineRe = /^\s*(?:\[\s*(PASS|WARN|FAIL)\s*\]|(PASS|WARN|FAIL)\s*[:|-]?)\s+(.+?)\s*$/;
    const fallback: ParsedHostCheckItem[] = [];
    for (const line of out.split(/\r?\n/)) {
        const match = lineRe.exec(line);
        if (match) {
            const st = (match[1] || match[2]) as 'PASS' | 'WARN' | 'FAIL';
            fallback.push({ status: st, message: match[3].trim() });
        }
    }
    return fallback;
}

export function extractArchiveHolds(result: HostAdminTaskResult | null | undefined): ParsedArchiveHoldEntry[] {
    if (!result) return [];
    const dataHolds = result.data?.holds;
    if (Array.isArray(dataHolds)) {
        const out: ParsedArchiveHoldEntry[] = [];
        for (const item of dataHolds) {
            if (!item || typeof item !== 'object') continue;
            const rec = item as Record<string, unknown>;
            const holdId = String(rec.holdId ?? rec.id ?? '').trim();
            if (!holdId) continue;
            out.push({
                holdId,
                storeKey: typeof rec.storeKey === 'string' ? rec.storeKey : undefined,
                idScope:
                    typeof rec.idScope === 'number' || typeof rec.idScope === 'string'
                        ? rec.idScope
                        : undefined,
                generation: typeof rec.generation === 'string' ? rec.generation : undefined,
                reason: typeof rec.reason === 'string' ? rec.reason : undefined,
                createdBy: typeof rec.createdBy === 'string' ? rec.createdBy : undefined,
                createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : undefined,
            });
        }
        if (out.length > 0) return out;
    }

    // Fallback: parse UUID-bearing lines from redactedOutput
    const text = result.redactedOutput ?? '';
    const uuidInlineRe = /([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})/;
    const found: ParsedArchiveHoldEntry[] = [];
    const seen = new Set<string>();
    for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line) continue;
        const m = uuidInlineRe.exec(line);
        if (m && !seen.has(m[1])) {
            seen.add(m[1]);
            found.push({
                holdId: m[1],
                reason: line.replace(m[1], '').replace(/^[\s|:,-]+/, '').trim() || undefined,
            });
        }
    }
    return found;
}

export function extractDiscoveredDevices(result: HostAdminTaskResult | null | undefined): ParsedDiscoveredDevice[] {
    if (!result) return [];
    const rawDevices = result.data?.devices;
    if (Array.isArray(rawDevices)) {
        const out: ParsedDiscoveredDevice[] = [];
        for (const item of rawDevices) {
            if (!item || typeof item !== 'object') continue;
            const rec = item as Record<string, unknown>;
            const kind = String(rec.kind ?? rec.type ?? rec.protocol ?? 'Device').trim();
            const endpoint = String(rec.endpoint ?? rec.address ?? rec.host ?? rec.ip ?? '').trim();
            const port = rec.port !== undefined && rec.port !== null ? `:${rec.port}` : '';
            const details = String(rec.details ?? rec.description ?? rec.label ?? '').trim();
            if (endpoint) {
                out.push({
                    kind,
                    endpoint: endpoint.includes(':') ? endpoint : `${endpoint}${port}`,
                    details,
                });
            }
        }
        if (out.length > 0) return out;
    }

    // Fallback: parse Rapiscan / Aspect / RTSP lines from redactedOutput
    const text = result.redactedOutput ?? '';
    const out: ParsedDiscoveredDevice[] = [];
    for (const rawLine of text.split(/\r?\n/)) {
        const line = rawLine.trim();
        if (!line) continue;
        const rtspMatch = /(rtsp:\/\/[^\s,;]+)/i.exec(line);
        if (rtspMatch) {
            out.push({
                kind: 'RTSP Camera',
                endpoint: rtspMatch[1],
                details: line,
            });
            continue;
        }
        const hostPortMatch = /\b((?:\d{1,3}\.){3}\d{1,3}:\d{2,5})\b/.exec(line);
        if (hostPortMatch) {
            const lower = line.toLowerCase();
            const kind = lower.includes('rapiscan')
                ? 'Rapiscan RPM'
                : lower.includes('aspect')
                    ? 'Aspect RPM'
                    : lower.includes('rtsp') || lower.includes('camera') || lower.includes(':554')
                        ? 'RTSP Camera'
                        : 'Sensor Device';
            out.push({
                kind,
                endpoint: hostPortMatch[1],
                details: line,
            });
        }
    }
    return out;
}
