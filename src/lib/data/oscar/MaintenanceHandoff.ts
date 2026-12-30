/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {strFromU8, unzlibSync} from "fflate";
import {INode} from "@/lib/data/osh/Node";
import {resolveFetchCredentials} from "@/lib/data/osh/FetchCredentials";
import {base45Decode} from "@/lib/data/oscar/AlarmQrTransfer";
import {resolveNodeDiagnosticsBases} from "@/lib/data/oscar/SubsystemDiagnosticsApi";

export const MAINTENANCE_HANDOFF_QR_PREFIX = "OSCAR-MH:1:" as const;
export const SERVICE_RECEIPT_QR_PREFIX = "OSCAR-SR:1:" as const;
export const MAX_HANDOFF_QR_FRAMES = 32;
export const MAX_HANDOFF_QR_CHUNK_CHARS = 900;
export const DEFAULT_QR_CYCLE_SPEED_MS = 1500;
export const QR_CYCLE_SPEED_OPTIONS = [1000, 1500, 2500] as const;

const MAX_LOCAL_DECOMPRESSED_BYTES = 512 * 1024;
const STRICT_POSITIVE_INT_REGEX = /^[1-9]\d*$/;
const HEX_MSG_ID_REGEX = /^[0-9A-F]{8}$/;
const BASE45_CHUNK_REGEX = /^[0-9A-Z $%*+\-./:]+$/;

export type MaintenanceQrPrefix =
    | typeof MAINTENANCE_HANDOFF_QR_PREFIX
    | typeof SERVICE_RECEIPT_QR_PREFIX;

export type MaintenanceHandoffScopeMode = "active_deferred" | "active_only" | "selected";

export interface HandoffPublicKeyInfo {
    algorithm: string;
    keyId: string;
    keyFingerprintSha256: string;
    publicKeyB64: string;
    publicKeyPem: string;
    deploymentName?: string | null;
    nodeId?: string | null;
}

export interface MaintenanceHandoffSignature {
    algorithm: string;
    keyId: string;
    keyFingerprintSha256: string;
    publicKeyB64: string;
    signatureB64: string;
}

export interface MaintenanceHandoffSummary {
    totalIssues: number;
    critical: number;
    maintenance: number;
    advisory: number;
    targetsNeedingService: number | string[];
}

export interface MaintenanceHandoffIssue {
    indicatorId: string;
    dtcCode: string;
    domain?: string | null;
    severity: string;
    subsystemType?: string | null;
    targetUid?: string | null;
    targetLabel?: string | null;
    equipmentFamily?: string | null;
    state?: string | null;
    firstSeenAt?: string | null;
    lastSeenAt?: string | null;
    occurrenceCount?: number | null;
    windowDays?: number | null;
    observedText?: string | null;
    operatorImpact?: string | null;
    possibleCauses?: string[];
    recommendedChecks?: string[];
    reachbackNotes?: string | null;
    [key: string]: unknown;
}

export interface MaintenanceHandoffServiceHistoryEntry {
    annotationId?: string;
    scopeType?: string;
    targetUid?: string;
    targetLabel?: string;
    serviceTimeUtc?: string;
    category?: string;
    summary?: string;
    author?: string | null;
    linkedIndicatorIds?: string[];
    [key: string]: unknown;
}

export interface MaintenanceHandoffPayload {
    handoffId: string;
    generatedAt: string;
    site: {
        deploymentName?: string | null;
        nodeId?: string | null;
        oscarVersion?: string | null;
        [key: string]: unknown;
    };
    scope: {
        statuses?: string[];
        indicatorIds?: string[];
        view?: string | null;
        includeHistory?: boolean;
        [key: string]: unknown;
    };
    summary: MaintenanceHandoffSummary;
    issues: MaintenanceHandoffIssue[];
    recentServiceHistory?: MaintenanceHandoffServiceHistoryEntry[];
    sandboxMode?: boolean;
}

export interface MaintenanceHandoffEnvelope {
    schema: string;
    version: number;
    payloadEncoding: string;
    payloadB64: string;
    payloadSha256: string;
    signature: MaintenanceHandoffSignature;
    payload: MaintenanceHandoffPayload;
}

export interface MaintenanceHandoffQrResponse {
    envelope: MaintenanceHandoffEnvelope;
    qrFrames: string[];
    frameCount: number;
    totalQrChars: number;
    maxChunkChars: number;
    compressedBytes: number;
    decompressedBytes: number;
}

export interface ServiceReceiptEntry {
    indicatorId?: string | null;
    targetUid?: string | null;
    targetLabel?: string | null;
    dtcCode?: string | null;
    resolutionAction?: string | null;
    serviceCategory?: string | null;
    workPerformed?: string | null;
    summary?: string | null;
    note?: string | null;
    serviceTimeUtc?: string | null;
    workOrderId?: string | null;
    [key: string]: unknown;
}

export interface ServiceReceiptPayload {
    schema?: string;
    version?: number;
    receiptId: string;
    sourceSystem?: string | null;
    handoffId?: string | null;
    generatedAt?: string | null;
    technician?: string | null;
    entries: ServiceReceiptEntry[];
    [key: string]: unknown;
}

export interface ReceiptImportEntryResult {
    index: number;
    status: string;
    matchedIndicatorId?: string | null;
    targetUid?: string | null;
    targetLabel?: string | null;
    dtcCode?: string | null;
    resolutionAction?: string | null;
    serviceCategory?: string | null;
    annotationId?: string | null;
    workPerformed?: string | null;
    message?: string | null;
}

export interface ReceiptImportResponse {
    dryRun: boolean;
    alreadyImported: boolean;
    receiptId: string;
    sourceSystem?: string | null;
    handoffId?: string | null;
    technician?: string | null;
    importedBy?: string | null;
    importedAt?: string | null;
    requestedEntries: number;
    appliedEntries: number;
    skippedEntries: number;
    annotationsCreated: number;
    indicatorsUpdated: number;
    results: ReceiptImportEntryResult[];
}

export type ImportServiceReceiptPayload =
    | {receipt: ServiceReceiptPayload | Record<string, unknown>}
    | {qrFrames: string[]}
    | {qrTransport: string};

export type ImportServiceReceiptRequest = ImportServiceReceiptPayload & {
    dryRun: boolean;
};

export interface FetchMaintenanceHandoffOptions {
    statuses?: string[];
    indicatorIds?: string[];
    view?: string | null;
    includeHistory?: boolean;
    download?: boolean;
    node?: INode | null;
    signal?: AbortSignal;
}

export interface ParsedQrFrameHeader {
    prefix: MaintenanceQrPrefix;
    kind: "handoff" | "receipt";
    part: number;
    total: number;
    msgId: string;
    chunk: string;
    raw: string;
}

export type QrFrameCollectStatus =
    | "added"
    | "duplicate"
    | "switched"
    | "invalid"
    | "wrong_prefix";

export interface QrFrameCollectResult {
    accepted: boolean;
    status: QrFrameCollectStatus;
    header?: ParsedQrFrameHeader;
    receivedCount: number;
    total: number;
    progress: number;
    isComplete: boolean;
    msgId: string | null;
    missingParts: number[];
}

export type ParseReceiptTextResult =
    | {
        ok: true;
        payload: ImportServiceReceiptPayload;
        localEntries: ServiceReceiptEntry[];
    }
    | {
        ok: false;
        errorCode:
            | "empty"
            | "invalid_json"
            | "wrong_prefix_handoff"
            | "incomplete_frames"
            | "invalid_format";
        detail?: string;
        received?: number;
        total?: number;
        missingParts?: number[];
    };

/**
 * Parses and validates an OSCAR maintenance handoff (`OSCAR-MH:1:`) or service
 * receipt (`OSCAR-SR:1:`) QR frame header and Base45 chunk.
 *
 * Wire grammar: `<PREFIX><PART>/<TOTAL>/<MSG_ID>:<BASE45_CHUNK>`
 */
export function parseQrFrameHeader(raw: string): ParsedQrFrameHeader | null {
    if (typeof raw !== "string") {
        return null;
    }
    const trimmed = raw.trim();
    if (!trimmed) {
        return null;
    }

    let prefix: MaintenanceQrPrefix | null = null;
    let kind: "handoff" | "receipt" = "handoff";
    if (trimmed.startsWith(MAINTENANCE_HANDOFF_QR_PREFIX)) {
        prefix = MAINTENANCE_HANDOFF_QR_PREFIX;
        kind = "handoff";
    } else if (trimmed.startsWith(SERVICE_RECEIPT_QR_PREFIX)) {
        prefix = SERVICE_RECEIPT_QR_PREFIX;
        kind = "receipt";
    } else {
        return null;
    }

    const body = trimmed.slice(prefix.length);
    const colonIdx = body.indexOf(":");
    if (colonIdx <= 0) {
        return null;
    }

    const meta = body.slice(0, colonIdx);
    const chunk = body.slice(colonIdx + 1);
    if (!chunk || chunk.length > MAX_HANDOFF_QR_CHUNK_CHARS || !BASE45_CHUNK_REGEX.test(chunk)) {
        return null;
    }

    const segments = meta.split("/");
    if (segments.length !== 3) {
        return null;
    }
    const [partStr, totalStr, msgId] = segments;
    if (!STRICT_POSITIVE_INT_REGEX.test(partStr) || !STRICT_POSITIVE_INT_REGEX.test(totalStr)) {
        return null;
    }
    if (!HEX_MSG_ID_REGEX.test(msgId)) {
        return null;
    }

    const part = Number(partStr);
    const total = Number(totalStr);
    if (!Number.isInteger(part) || !Number.isInteger(total) || total < 1 || total > MAX_HANDOFF_QR_FRAMES) {
        return null;
    }
    if (part < 1 || part > total) {
        return null;
    }

    return {
        prefix,
        kind,
        part,
        total,
        msgId,
        chunk,
        raw: trimmed,
    };
}

/**
 * Stateful multi-frame collector for live webcam or multi-line QR reassembly.
 * Handles out-of-order frames, ignores duplicates, rejects invalid or mismatched
 * prefixes, and cleanly switches state when a new `msgId` is scanned.
 */
export class QrFrameCollector {
    public prefix: MaintenanceQrPrefix | null = null;
    public msgId: string | null = null;
    public total = 0;
    public readonly parts: Map<number, string> = new Map();
    private readonly expectedPrefix?: MaintenanceQrPrefix;

    constructor(expectedPrefix?: MaintenanceQrPrefix) {
        this.expectedPrefix = expectedPrefix;
    }

    public get receivedCount(): number {
        return this.parts.size;
    }

    public get progress(): number {
        return this.total > 0 ? this.parts.size / this.total : 0;
    }

    public get isComplete(): boolean {
        return this.total > 0 && this.parts.size === this.total;
    }

    public get missingParts(): number[] {
        if (this.total <= 0) {
            return [];
        }
        const missing: number[] = [];
        for (let idx = 1; idx <= this.total; idx++) {
            if (!this.parts.has(idx)) {
                missing.push(idx);
            }
        }
        return missing;
    }

    public addFrame(raw: string): QrFrameCollectResult {
        const parsed = parseQrFrameHeader(raw);
        if (!parsed) {
            return this.buildResult(false, "invalid");
        }
        if (this.expectedPrefix && parsed.prefix !== this.expectedPrefix) {
            return this.buildResult(false, "wrong_prefix", parsed);
        }

        if (
            this.msgId !== null
            && (this.msgId !== parsed.msgId || this.prefix !== parsed.prefix || this.total !== parsed.total)
        ) {
            this.parts.clear();
            this.prefix = parsed.prefix;
            this.msgId = parsed.msgId;
            this.total = parsed.total;
            this.parts.set(parsed.part, parsed.raw);
            return this.buildResult(true, "switched", parsed);
        }

        if (this.msgId === null) {
            this.prefix = parsed.prefix;
            this.msgId = parsed.msgId;
            this.total = parsed.total;
            this.parts.set(parsed.part, parsed.raw);
            return this.buildResult(true, "added", parsed);
        }

        if (this.parts.has(parsed.part)) {
            return this.buildResult(true, "duplicate", parsed);
        }

        this.parts.set(parsed.part, parsed.raw);
        return this.buildResult(true, "added", parsed);
    }

    public getOrderedFrames(): string[] {
        return Array.from(this.parts.entries())
            .sort((left, right) => left[0] - right[0])
            .map(([, frame]) => frame);
    }

    public reset(): void {
        this.prefix = null;
        this.msgId = null;
        this.total = 0;
        this.parts.clear();
    }

    private buildResult(
        accepted: boolean,
        status: QrFrameCollectStatus,
        header?: ParsedQrFrameHeader,
    ): QrFrameCollectResult {
        return {
            accepted,
            status,
            header,
            receivedCount: this.receivedCount,
            total: this.total,
            progress: this.progress,
            isComplete: this.isComplete,
            msgId: this.msgId,
            missingParts: this.missingParts,
        };
    }
}

/**
 * Best-effort local extraction of receipt entries from ordered `OSCAR-SR:1:` frames
 * so the dry-run preview table can display `workPerformed` even if the server summary
 * omits full free text. Never throws and never replaces backend validation.
 */
export function tryDecodeReceiptEntriesFromQrFrames(frames: string[]): ServiceReceiptEntry[] {
    try {
        const chunks: string[] = [];
        for (const frame of frames) {
            const parsed = parseQrFrameHeader(frame);
            if (!parsed) return [];
            chunks.push(parsed.chunk);
        }
        const compressed = base45Decode(chunks.join(""));
        const decompressed = unzlibSync(compressed);
        if (decompressed.length > MAX_LOCAL_DECOMPRESSED_BYTES) {
            return [];
        }
        const parsedJson = JSON.parse(strFromU8(decompressed));
        return extractReceiptEntries(parsedJson);
    } catch {
        return [];
    }
}

function extractReceiptEntries(candidate: unknown): ServiceReceiptEntry[] {
    if (!candidate || typeof candidate !== "object") {
        return [];
    }
    const obj = candidate as Record<string, unknown>;
    if (Array.isArray(obj.entries)) {
        return obj.entries as ServiceReceiptEntry[];
    }
    if (obj.receipt && typeof obj.receipt === "object") {
        return extractReceiptEntries(obj.receipt);
    }
    if (obj.payload && typeof obj.payload === "object") {
        return extractReceiptEntries(obj.payload);
    }
    return [];
}

/**
 * Parses pasted or uploaded service receipt text (JSON object or `OSCAR-SR:1:` QR frame lines)
 * into a request payload ready for `POST /sensorhub/oscar/diagnostics/handoff/import-receipt`.
 */
export function parseReceiptTextInput(rawText: string): ParseReceiptTextResult {
    const trimmed = rawText.trim();
    if (!trimmed) {
        return {ok: false, errorCode: "empty"};
    }

    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
        try {
            const parsed = JSON.parse(trimmed);
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
                return {ok: false, errorCode: "invalid_format"};
            }
            const record = parsed as Record<string, unknown>;
            if (Array.isArray(record.qrFrames) && record.qrFrames.every((f) => typeof f === "string")) {
                const frames = (record.qrFrames as string[]).map((f) => f.trim()).filter(Boolean);
                return parseQrFrameLines(frames);
            }
            if (typeof record.qrTransport === "string" && record.qrTransport.trim().length > 0) {
                const lines = record.qrTransport
                    .split(/\r?\n/)
                    .map((line) => line.trim())
                    .filter(Boolean);
                if (lines.length === 1 && parseQrFrameHeader(lines[0])?.prefix === SERVICE_RECEIPT_QR_PREFIX) {
                    const header = parseQrFrameHeader(lines[0])!;
                    if (header.total === 1) {
                        return {
                            ok: true,
                            payload: {qrTransport: header.raw},
                            localEntries: tryDecodeReceiptEntriesFromQrFrames([header.raw]),
                        };
                    }
                }
                return parseQrFrameLines(lines);
            }
            if (record.receipt && typeof record.receipt === "object" && !Array.isArray(record.receipt)) {
                return {
                    ok: true,
                    payload: {receipt: record.receipt as Record<string, unknown>},
                    localEntries: extractReceiptEntries(record.receipt),
                };
            }
            return {
                ok: true,
                payload: {receipt: record},
                localEntries: extractReceiptEntries(record),
            };
        } catch (err) {
            return {
                ok: false,
                errorCode: "invalid_json",
                detail: err instanceof Error ? err.message : String(err),
            };
        }
    }

    const lines = trimmed
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean);
    return parseQrFrameLines(lines);
}

function parseQrFrameLines(lines: string[]): ParseReceiptTextResult {
    if (lines.length === 0) {
        return {ok: false, errorCode: "empty"};
    }
    const collector = new QrFrameCollector(SERVICE_RECEIPT_QR_PREFIX);
    let sawHandoffPrefix = false;
    let sawAnyValidReceiptFrame = false;

    for (const line of lines) {
        const res = collector.addFrame(line);
        if (res.status === "wrong_prefix" && res.header?.prefix === MAINTENANCE_HANDOFF_QR_PREFIX) {
            sawHandoffPrefix = true;
        } else if (res.accepted) {
            sawAnyValidReceiptFrame = true;
        } else {
            return {ok: false, errorCode: "invalid_format"};
        }
    }

    if (sawHandoffPrefix && !sawAnyValidReceiptFrame) {
        return {ok: false, errorCode: "wrong_prefix_handoff"};
    }
    if (!sawAnyValidReceiptFrame) {
        return {ok: false, errorCode: "invalid_format"};
    }
    if (!collector.isComplete) {
        return {
            ok: false,
            errorCode: "incomplete_frames",
            received: collector.receivedCount,
            total: collector.total,
            missingParts: collector.missingParts,
        };
    }

    const ordered = collector.getOrderedFrames();
    return {
        ok: true,
        payload: {qrFrames: ordered},
        localEntries: tryDecodeReceiptEntriesFromQrFrames(ordered),
    };
}

/**
 * Extracts a deduplicated target list and count from a handoff payload, safely supporting
 * both `targetsNeedingService: string[]` and `targetsNeedingService: number`.
 */
export function extractHandoffTargetsSummary(payload: MaintenanceHandoffPayload): {
    count: number;
    labels: string[];
} {
    const rawTargets = payload.summary?.targetsNeedingService;
    const fromIssues = Array.from(
        new Set(
            (payload.issues ?? [])
                .map((issue) => String(issue.targetLabel || issue.targetUid || "").trim())
                .filter(Boolean),
        ),
    );

    if (Array.isArray(rawTargets)) {
        const clean = Array.from(new Set(rawTargets.map((t) => String(t).trim()).filter(Boolean)));
        const labels = clean.length > 0 ? clean : fromIssues;
        return {count: labels.length, labels};
    }
    if (typeof rawTargets === "number" && Number.isFinite(rawTargets)) {
        return {count: Math.max(0, Math.round(rawTargets)), labels: fromIssues};
    }
    return {count: fromIssues.length, labels: fromIssues};
}

export function buildNodeApiUrl(
    base: string,
    relativePath: string,
    params?: URLSearchParams,
): string {
    const cleanBase = base.replace(/\/+$/, "");
    const cleanPath = relativePath.startsWith("/") ? relativePath : `/${relativePath}`;
    const query = params ? params.toString() : "";
    return query ? `${cleanBase}${cleanPath}?${query}` : `${cleanBase}${cleanPath}`;
}

function buildAuthHeaders(node?: INode | null): Record<string, string> {
    if (node && typeof node.getBasicAuthHeader === "function") {
        return {...node.getBasicAuthHeader()};
    }
    return {};
}

async function parseApiErrorMessage(res: Response): Promise<string> {
    try {
        const payload = await res.json();
        if (payload && typeof payload.error === "string" && payload.error.trim().length > 0) {
            return payload.error;
        }
        if (payload && typeof payload.message === "string" && payload.message.trim().length > 0) {
            return payload.message;
        }
    } catch {
        // Fallback to HTTP status message
    }
    return `Request failed (HTTP ${res.status})`;
}

function parseFilenameFromContentDisposition(header: string | null): string | null {
    if (!header) return null;
    const utf8Match = /filename\*=UTF-8''([^;\n]+)/i.exec(header);
    if (utf8Match?.[1]) {
        try {
            return decodeURIComponent(utf8Match[1].trim());
        } catch {
            return utf8Match[1].trim();
        }
    }
    const basicMatch = /filename="?([^";\n]+)"?/i.exec(header);
    return basicMatch?.[1]?.trim() || null;
}

function buildPackageQueryParams(
    format: "qr" | "json" | "csv",
    options?: FetchMaintenanceHandoffOptions,
): URLSearchParams {
    const params = new URLSearchParams();
    params.set("format", format);
    if (options?.indicatorIds && options.indicatorIds.length > 0) {
        params.set("indicatorIds", options.indicatorIds.join(","));
    } else if (options?.statuses && options.statuses.length > 0) {
        params.set("statuses", options.statuses.join(","));
    }
    if (options?.view && options.view.trim().length > 0) {
        params.set("view", options.view.trim());
    }
    if (typeof options?.includeHistory === "boolean") {
        params.set("includeHistory", options.includeHistory ? "true" : "false");
    }
    if (typeof options?.download === "boolean") {
        params.set("download", options.download ? "true" : "false");
    }
    return params;
}

export async function fetchHandoffPublicKey(options?: {
    node?: INode | null;
    signal?: AbortSignal;
}): Promise<HandoffPublicKeyInfo> {
    const bases = resolveNodeDiagnosticsBases(options?.node);
    const authHeaders = buildAuthHeaders(options?.node);
    let lastError = "Handoff public key endpoint unavailable";
    for (const base of bases) {
        const url = buildNodeApiUrl(base, "/handoff/public-key");
        const headers: Record<string, string> = {
            Accept: "application/json",
            ...authHeaders,
        };
        const res = await fetch(url, {
            method: "GET",
            headers,
            credentials: resolveFetchCredentials(url, headers),
            cache: "no-store",
            signal: options?.signal,
        });
        if (res.status === 404) {
            lastError = await parseApiErrorMessage(res);
            continue;
        }
        if (!res.ok) {
            throw new Error(await parseApiErrorMessage(res));
        }
        return (await res.json()) as HandoffPublicKeyInfo;
    }
    throw new Error(lastError);
}

export async function downloadHandoffPublicKeyPem(options?: {
    node?: INode | null;
    signal?: AbortSignal;
}): Promise<{blob: Blob; filename: string}> {
    const bases = resolveNodeDiagnosticsBases(options?.node);
    const authHeaders = buildAuthHeaders(options?.node);
    const params = new URLSearchParams({format: "pem"});
    let lastError = "Handoff public key endpoint unavailable";
    for (const base of bases) {
        const url = buildNodeApiUrl(base, "/handoff/public-key", params);
        const headers: Record<string, string> = {
            Accept: "application/x-pem-file, text/plain, */*",
            ...authHeaders,
        };
        const res = await fetch(url, {
            method: "GET",
            headers,
            credentials: resolveFetchCredentials(url, headers),
            cache: "no-store",
            signal: options?.signal,
        });
        if (res.status === 404) {
            lastError = await parseApiErrorMessage(res);
            continue;
        }
        if (!res.ok) {
            throw new Error(await parseApiErrorMessage(res));
        }
        const blob = await res.blob();
        const filename =
            parseFilenameFromContentDisposition(res.headers.get("Content-Disposition"))
            ?? "oscar-handoff-public-key.pem";
        return {blob, filename};
    }
    throw new Error(lastError);
}

export async function fetchMaintenanceHandoffQr(
    options?: FetchMaintenanceHandoffOptions,
): Promise<MaintenanceHandoffQrResponse> {
    const bases = resolveNodeDiagnosticsBases(options?.node);
    const authHeaders = buildAuthHeaders(options?.node);
    const params = buildPackageQueryParams("qr", options);
    let lastError = "Maintenance handoff package endpoint unavailable";
    for (const base of bases) {
        const url = buildNodeApiUrl(base, "/handoff/package", params);
        const headers: Record<string, string> = {
            Accept: "application/json",
            ...authHeaders,
        };
        const res = await fetch(url, {
            method: "GET",
            headers,
            credentials: resolveFetchCredentials(url, headers),
            cache: "no-store",
            signal: options?.signal,
        });
        if (res.status === 404) {
            lastError = await parseApiErrorMessage(res);
            continue;
        }
        if (!res.ok) {
            throw new Error(await parseApiErrorMessage(res));
        }
        const data = await res.json();
        if (data && typeof data === "object" && data.envelope && Array.isArray(data.qrFrames)) {
            return data as MaintenanceHandoffQrResponse;
        }
        throw new Error("Invalid maintenance handoff QR response");
    }
    throw new Error(lastError);
}

export async function downloadMaintenanceHandoffFile(
    format: "json" | "csv",
    options?: FetchMaintenanceHandoffOptions,
): Promise<{blob: Blob; filename: string}> {
    const bases = resolveNodeDiagnosticsBases(options?.node);
    const authHeaders = buildAuthHeaders(options?.node);
    const params = buildPackageQueryParams(format, {
        ...options,
        download: options?.download ?? true,
    });
    let lastError = "Maintenance handoff package endpoint unavailable";
    for (const base of bases) {
        const url = buildNodeApiUrl(base, "/handoff/package", params);
        const headers: Record<string, string> = {
            Accept: format === "csv" ? "text/csv, */*" : "application/json, */*",
            ...authHeaders,
        };
        const res = await fetch(url, {
            method: "GET",
            headers,
            credentials: resolveFetchCredentials(url, headers),
            cache: "no-store",
            signal: options?.signal,
        });
        if (res.status === 404) {
            lastError = await parseApiErrorMessage(res);
            continue;
        }
        if (!res.ok) {
            throw new Error(await parseApiErrorMessage(res));
        }
        const blob = await res.blob();
        const dateStamp = new Date().toISOString().slice(0, 10);
        const fallbackName = `oscar-maintenance-handoff-${dateStamp}.${format}`;
        const filename =
            parseFilenameFromContentDisposition(res.headers.get("Content-Disposition"))
            ?? fallbackName;
        return {blob, filename};
    }
    throw new Error(lastError);
}

export function normalizeReceiptImportResponse(raw: Record<string, unknown>): ReceiptImportResponse {
    const results = Array.isArray(raw.results) ? (raw.results as ReceiptImportEntryResult[]) : [];
    const dryRun = Boolean(raw.dryRun);
    const alreadyImported = Boolean(raw.alreadyImported);
    const num = (v: unknown): number | undefined =>
        typeof v === "number" && Number.isFinite(v) ? v : undefined;
    const orig =
        raw.originalImport && typeof raw.originalImport === "object"
            ? (raw.originalImport as Record<string, unknown>)
            : null;

    const requestedEntries = num(raw.requestedEntries) ?? num(raw.entryCount) ?? results.length;
    const skippedEntries = num(raw.skippedEntries) ?? num(raw.unmatchedEntries) ?? 0;

    const rawApplied = num(raw.appliedEntries) ?? 0;
    const rawIndicators = num(raw.indicatorsUpdated) ?? 0;
    const rawAnnotations = num(raw.annotationsCreated) ?? 0;

    let appliedEntries = rawApplied;
    let indicatorsUpdated = rawIndicators;
    let annotationsCreated = rawAnnotations;

    if (dryRun && !alreadyImported) {
        const wouldApply =
            num(raw.wouldApplyEntries)
            ?? results.filter((r) => String(r.status || "").toUpperCase() === "WILL_APPLY").length;
        const wouldAnnotateOnly =
            num(raw.wouldAnnotateOnlyEntries)
            ?? results.filter((r) => String(r.status || "").toUpperCase() === "WILL_ANNOTATE_ONLY").length;
        if (appliedEntries === 0 && (wouldApply > 0 || wouldAnnotateOnly > 0)) {
            appliedEntries = wouldApply + wouldAnnotateOnly;
        }
        if (indicatorsUpdated === 0 && wouldApply > 0) {
            indicatorsUpdated = wouldApply;
        }
        if (annotationsCreated === 0 && (wouldApply > 0 || wouldAnnotateOnly > 0)) {
            annotationsCreated = wouldApply + wouldAnnotateOnly;
        }
    }

    return {
        dryRun,
        alreadyImported,
        receiptId: typeof raw.receiptId === "string" ? raw.receiptId : "",
        sourceSystem: typeof raw.sourceSystem === "string" ? raw.sourceSystem : null,
        handoffId: typeof raw.handoffId === "string" ? raw.handoffId : null,
        technician: typeof raw.technician === "string" ? raw.technician : null,
        importedBy:
            typeof raw.importedBy === "string"
                ? raw.importedBy
                : typeof orig?.importedBy === "string"
                  ? orig.importedBy
                  : null,
        importedAt:
            typeof raw.importedAt === "string"
                ? raw.importedAt
                : typeof orig?.importedAt === "string"
                  ? orig.importedAt
                  : null,
        requestedEntries,
        appliedEntries,
        skippedEntries,
        annotationsCreated,
        indicatorsUpdated,
        results,
    };
}

export async function importMaintenanceServiceReceipt(
    request: ImportServiceReceiptRequest,
    options?: {
        node?: INode | null;
        signal?: AbortSignal;
    },
): Promise<ReceiptImportResponse> {
    const bases = resolveNodeDiagnosticsBases(options?.node);
    const authHeaders = buildAuthHeaders(options?.node);
    let lastError = "Maintenance service receipt import endpoint unavailable";
    for (const base of bases) {
        const url = buildNodeApiUrl(base, "/handoff/import-receipt");
        const headers: Record<string, string> = {
            Accept: "application/json",
            "Content-Type": "application/json",
            "X-Requested-With": "XMLHttpRequest",
            ...authHeaders,
        };
        const res = await fetch(url, {
            method: "POST",
            headers,
            credentials: resolveFetchCredentials(url, headers),
            cache: "no-store",
            body: JSON.stringify(request),
            signal: options?.signal,
        });
        if (res.status === 404) {
            lastError = await parseApiErrorMessage(res);
            continue;
        }
        if (!res.ok) {
            throw new Error(await parseApiErrorMessage(res));
        }
        const data = await res.json();
        if (data && typeof data === "object" && Array.isArray(data.results)) {
            return normalizeReceiptImportResponse(data as Record<string, unknown>);
        }
        throw new Error("Invalid service receipt import response");
    }
    throw new Error(lastError);
}
