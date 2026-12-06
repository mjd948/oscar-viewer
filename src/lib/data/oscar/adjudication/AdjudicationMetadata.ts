export const ADJ_METADATA_PREFIX = "OSCAR_ADJ_META:";
export const BULK_JUSTIFICATION_THRESHOLD = 5;

export type AdjudicationSubmissionMode =
    | "EVENT_DETAILS"
    | "QUICK_VIEW"
    | "BULK_UI"
    | "EML_AUTO"
    | "EXT_OCC_AUTO"
    | "LEGACY_UNCLASSIFIED";

export interface AdjudicationProvenanceMetadata {
    mode: AdjudicationSubmissionMode;
    batchId?: string;
    batchSize?: number;
    dwellSec?: number;
}

export interface ParsedAdjudicationFeedback {
    cleanText: string;
    provenance: AdjudicationProvenanceMetadata | null;
}

const VALID_SUBMISSION_MODES: ReadonlySet<AdjudicationSubmissionMode> = new Set([
    "EVENT_DETAILS",
    "QUICK_VIEW",
    "BULK_UI",
    "EML_AUTO",
    "EXT_OCC_AUTO",
    "LEGACY_UNCLASSIFIED",
]);

function normalizeMode(value: unknown): AdjudicationSubmissionMode | null {
    if (typeof value !== "string") return null;
    const upper = value.trim().toUpperCase() as AdjudicationSubmissionMode;
    return VALID_SUBMISSION_MODES.has(upper) ? upper : null;
}

function normalizeProvenanceObject(raw: unknown): AdjudicationProvenanceMetadata | null {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
        return null;
    }
    const record = raw as Record<string, unknown>;
    const mode = normalizeMode(record.mode);
    if (!mode) {
        return null;
    }
    const result: AdjudicationProvenanceMetadata = {mode};
    if (typeof record.batchId === "string" && record.batchId.trim().length > 0) {
        result.batchId = record.batchId.trim();
    }
    if (typeof record.batchSize === "number" && Number.isFinite(record.batchSize) && record.batchSize > 0) {
        result.batchSize = Math.floor(record.batchSize);
    }
    if (typeof record.dwellSec === "number" && Number.isFinite(record.dwellSec) && record.dwellSec >= 0) {
        result.dwellSec = Math.round(record.dwellSec * 100) / 100;
    }
    return result;
}

function findBalancedJsonEnd(text: string, openBraceIndex: number): number {
    if (openBraceIndex < 0 || openBraceIndex >= text.length || text[openBraceIndex] !== "{") {
        return -1;
    }
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = openBraceIndex; i < text.length; i += 1) {
        const ch = text[i];
        if (inString) {
            if (escaped) {
                escaped = false;
            } else if (ch === "\\") {
                escaped = true;
            } else if (ch === "\"") {
                inString = false;
            }
            continue;
        }
        if (ch === "\"") {
            inString = true;
        } else if (ch === "{") {
            depth += 1;
        } else if (ch === "}") {
            depth -= 1;
            if (depth === 0) {
                return i;
            }
        }
    }
    return -1;
}

function joinAroundRemovedSpan(before: string, after: string): string {
    const cleanBefore = before.replace(/[ \t]+$/, "");
    const cleanAfter = after.replace(/^[ \t]+/, "");

    if (!cleanBefore.trim()) {
        return cleanAfter.replace(/^\r?\n+/, "").trim();
    }
    if (!cleanAfter.trim()) {
        return cleanBefore.replace(/\r?\n+$/, "").trim();
    }

    const beforeEndsLine = /\r?\n$/.test(cleanBefore);
    const afterStartsLine = /^\r?\n/.test(cleanAfter);
    if (beforeEndsLine && afterStartsLine) {
        return `${cleanBefore.replace(/\r?\n+$/, "")}\n${cleanAfter.replace(/^\r?\n+/, "")}`.trim();
    }
    if (beforeEndsLine || afterStartsLine) {
        return `${cleanBefore.replace(/\r?\n+$/, "")}\n${cleanAfter.replace(/^\r?\n+/, "")}`.trim();
    }
    return `${cleanBefore} ${cleanAfter}`.trim();
}

/**
 * Strips any trailing or embedded `OSCAR_ADJ_META:{...}` provenance sentinel from
 * raw adjudication feedback while preserving user text and `EML_METADATA:{...}`.
 */
export function parseAdjudicationProvenance(rawFeedback: unknown): ParsedAdjudicationFeedback {
    const original = typeof rawFeedback === "string" ? rawFeedback : String(rawFeedback ?? "");
    if (!original.includes(ADJ_METADATA_PREFIX)) {
        return {cleanText: original, provenance: null};
    }

    let current = original;
    let extractedProvenance: AdjudicationProvenanceMetadata | null = null;
    let guard = 0;

    while (guard < 8) {
        guard += 1;
        const markerIndex = current.indexOf(ADJ_METADATA_PREFIX);
        if (markerIndex < 0) {
            break;
        }
        let cursor = markerIndex + ADJ_METADATA_PREFIX.length;
        while (cursor < current.length && (current[cursor] === " " || current[cursor] === "\t")) {
            cursor += 1;
        }

        if (cursor < current.length && current[cursor] === "{") {
            const jsonEnd = findBalancedJsonEnd(current, cursor);
            if (jsonEnd >= cursor) {
                const jsonSlice = current.slice(cursor, jsonEnd + 1);
                try {
                    const parsed = JSON.parse(jsonSlice);
                    const normalized = normalizeProvenanceObject(parsed);
                    if (normalized) {
                        extractedProvenance = normalized;
                    }
                } catch {
                    // Malformed JSON sentinel — still strip it from operator-visible text.
                }
                current = joinAroundRemovedSpan(current.slice(0, markerIndex), current.slice(jsonEnd + 1));
                continue;
            }
            // Truncated JSON sentinel — strip through end of current line so raw sentinel never leaks.
            const nextLineIdx = current.indexOf("\n", cursor);
            const after = nextLineIdx >= 0 ? current.slice(nextLineIdx) : "";
            current = joinAroundRemovedSpan(current.slice(0, markerIndex), after);
            continue;
        }

        // Non-JSON literal mention of the prefix; stop scanning to avoid corrupting prose.
        break;
    }

    return {
        cleanText: current,
        provenance: extractedProvenance,
    };
}

/**
 * Appends a compact `OSCAR_ADJ_META:{...}` provenance sentinel onto an adjudication
 * feedback string without modifying SWE Common DataBlock schemas. Idempotent: any
 * existing `OSCAR_ADJ_META:` sentinel is replaced cleanly while preserving user text
 * and `EML_METADATA:`.
 */
export function appendAdjudicationProvenance(
    rawFeedback: string,
    meta: AdjudicationProvenanceMetadata,
): string {
    const mode = normalizeMode(meta?.mode) ?? "LEGACY_UNCLASSIFIED";
    const compact: AdjudicationProvenanceMetadata = {mode};
    if (typeof meta?.batchId === "string" && meta.batchId.trim().length > 0) {
        compact.batchId = meta.batchId.trim();
    }
    if (typeof meta?.batchSize === "number" && Number.isFinite(meta.batchSize) && meta.batchSize > 0) {
        compact.batchSize = Math.floor(meta.batchSize);
    }
    if (typeof meta?.dwellSec === "number" && Number.isFinite(meta.dwellSec) && meta.dwellSec >= 0) {
        compact.dwellSec = Math.round(meta.dwellSec);
    }

    const {cleanText} = parseAdjudicationProvenance(rawFeedback ?? "");
    const sentinel = `${ADJ_METADATA_PREFIX}${JSON.stringify(compact)}`;
    const trimmedClean = cleanText.trim();
    if (!trimmedClean) {
        return sentinel;
    }
    return `${trimmedClean}\n${sentinel}`;
}

export function createAdjudicationBatchId(): string {
    try {
        if (typeof globalThis !== "undefined" && typeof globalThis.crypto?.randomUUID === "function") {
            return globalThis.crypto.randomUUID();
        }
    } catch {
        // Fall through to deterministic RFC-4122 v4 fallback.
    }
    const bytes = new Uint8Array(16);
    if (typeof globalThis !== "undefined" && typeof globalThis.crypto?.getRandomValues === "function") {
        globalThis.crypto.getRandomValues(bytes);
    } else {
        for (let i = 0; i < 16; i += 1) {
            bytes[i] = Math.floor(Math.random() * 256);
        }
    }
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function computeDwellSeconds(
    openedAtMs: number | null | undefined,
    nowMs: number = Date.now(),
): number | undefined {
    if (typeof openedAtMs !== "number" || !Number.isFinite(openedAtMs) || openedAtMs <= 0) {
        return undefined;
    }
    return Math.max(0, Math.round((nowMs - openedAtMs) / 1000));
}

export function isNeutronAlarmStatus(status: unknown): boolean {
    const normalized = String(status ?? "").trim().toLowerCase();
    return normalized === "neutron" || normalized === "gamma & neutron" || normalized.includes("neutron");
}
