/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {N42_REPORT_DEF} from "@/lib/data/Constants";
import {N42AlarmReportItem} from "@/lib/data/oscar/adjudication/IsotopeMapping";
import {buildNodeBucketBaseUrl} from "@/lib/data/oscar/VehicleSearch";
import {resolveFetchCredentials} from "@/lib/data/osh/FetchCredentials";
import {INode} from "@/lib/data/osh/Node";
import {isServiceUnavailableStatusOrError} from "@/lib/data/osh/OshJsGuards";

export interface N42Report {
    samplingTime: string;
    duration: number;
    linearSpectrumCount: number;
    linearSpectrum: number[];
    compressedSpectrumCount: number;
    compressedSpectrum: number[];
    gammaGrossCount: number;
    neutronGrossCount: number;
    dose: string;
}

export interface N42FileData {
    fileName: string;
    foregroundReports: N42Report[];
    backgroundReports: N42Report[];
    alarmReports: N42AlarmReportItem[];
}

const FILENAME = "fileName";
const OCCUPANCY_OBS_ID = "occupancyObsId";
const FOREGROUND_REPORTS = "foregroundReports";
const BACKGROUND_REPORTS = "backgroundReports";
const ALARM_REPORTS = "alarmReports";

const MAX_HISTORICAL_N42_DATASTREAMS = 10;
const MAX_BUCKET_N42_FILES = 10;
const MAX_N42_BUCKET_BYTES = 10 * 1024 * 1024;
const MAX_ZERO_RUN_LENGTH = 65_536;
const MAX_SPECTRUM_CHANNELS = 65_536;

export type N42NodeLike = Partial<
    Pick<
        INode,
        "id" | "name" | "address" | "port" | "isDefaultNode" | "oshPathRoot" | "bucketsEndpoint"
        | "getConnectedSystemsEndpoint" | "getBasicAuthHeader"
    >
>;

export function extractN42FileBasename(rawPath: string | null | undefined): string {
    if (typeof rawPath !== "string") return "";
    const withoutQuery = rawPath.split(/[?#]/)[0] ?? "";
    const trimmed = withoutQuery.trim().replace(/\\/g, "/");
    if (!trimmed) return "";
    const parts = trimmed.split("/").filter(Boolean);
    return parts.length > 0 ? parts[parts.length - 1] : "";
}

export function isN42BucketAttachmentPath(rawPath: string | null | undefined): boolean {
    const base = extractN42FileBasename(rawPath).toLowerCase();
    return base.endsWith(".n42") || base.endsWith(".n42.xml");
}

export function buildSafeN42BucketUrl(
    node: N42NodeLike | null | undefined,
    rawPath: string,
): string | null {
    const trimmed = String(rawPath ?? "").trim();
    if (!trimmed || trimmed.length > 1024) return null;
    if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) || trimmed.startsWith("//")) {
        return null;
    }

    const cleanRelative = trimmed.replace(/^\/+/, "");
    const segments = cleanRelative.split("/");
    if (segments.some((seg) => seg === "" || seg === "." || seg === "..")) {
        return null;
    }

    const base = buildNodeBucketBaseUrl(node).replace(/\/+$/, "");
    const normalizedPath = cleanRelative.startsWith("buckets/")
        ? cleanRelative.slice("buckets/".length)
        : cleanRelative;
    const encodedPath = normalizedPath
        .split("/")
        .map((seg) => encodeURIComponent(seg))
        .join("/");

    return `${base}/${encodedPath}`;
}

function parseIsoDurationSeconds(raw: string | null | undefined): number {
    if (!raw) return 0;
    const trimmed = raw.trim();
    const numeric = Number(trimmed);
    if (Number.isFinite(numeric) && numeric >= 0) {
        return numeric;
    }
    const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(trimmed);
    if (!match) return 0;
    const days = match[1] ? Number(match[1]) : 0;
    const hours = match[2] ? Number(match[2]) : 0;
    const mins = match[3] ? Number(match[3]) : 0;
    const secs = match[4] ? Number(match[4]) : 0;
    return days * 86400 + hours * 3600 + mins * 60 + secs;
}

function sanitizeN42XmlText(rawXml: string): string {
    let cleaned = rawXml;
    if (cleaned.startsWith("\uFEFF")) {
        cleaned = cleaned.slice(1);
    }
    cleaned = cleaned.replace(/<InterSpec:[^>]*?\/>/g, "");
    for (let guard = 0; guard < 16; guard += 1) {
        const next = cleaned.replace(
            /<(InterSpec:[A-Za-z0-9_.-]+)(?:\s[^>]*)?>[\s\S]*?<\/\1>/g,
            "",
        );
        if (next === cleaned) break;
        cleaned = next;
    }
    cleaned = cleaned.replace(/<\/?InterSpec:[^>]*>/g, "");
    cleaned = cleaned.replace(/\s+(?:xmlns:)?InterSpec(?::[A-Za-z0-9_.-]*)?="[^"]*"/g, "");
    return cleaned;
}

function findChildElementsByLocalName(parent: Element | Document, localName: string): Element[] {
    const target = localName.toLowerCase();
    const out: Element[] = [];
    const nodes = parent.getElementsByTagName("*");
    for (let i = 0; i < nodes.length; i += 1) {
        const el = nodes[i];
        const name = (el.localName || el.nodeName || "").replace(/^[^:]+:/, "").toLowerCase();
        if (name === target) {
            out.push(el);
        }
    }
    return out;
}

function getFirstDescendantText(parent: Element, localNames: readonly string[]): string {
    for (const candidate of localNames) {
        const matches = findChildElementsByLocalName(parent, candidate);
        for (const el of matches) {
            const text = el.textContent?.trim();
            if (text) return text;
        }
    }
    return "";
}

function expandN42ChannelData(rawText: string, compressionCode: string | null): number[] {
    const tokens = rawText.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) return [];

    const rawValues: number[] = [];
    for (const token of tokens) {
        const parsed = Number(token);
        if (Number.isFinite(parsed)) {
            rawValues.push(parsed);
        }
    }
    if (rawValues.length === 0) return [];

    if ((compressionCode ?? "").trim().toLowerCase() === "countedzeroes") {
        const expanded: number[] = [];
        for (let i = 0; i < rawValues.length && expanded.length < MAX_SPECTRUM_CHANNELS; i += 1) {
            const val = rawValues[i];
            if (val === 0 && i + 1 < rawValues.length) {
                const run = Math.max(0, Math.min(MAX_ZERO_RUN_LENGTH, Math.round(rawValues[++i])));
                for (let z = 0; z < run && expanded.length < MAX_SPECTRUM_CHANNELS; z += 1) {
                    expanded.push(0);
                }
            } else {
                expanded.push(val);
            }
        }
        return expanded;
    }

    return rawValues.slice(0, MAX_SPECTRUM_CHANNELS);
}

/**
 * Parses an ANSI N42.42 (2012 or 2006) XML payload directly in the browser so
 * uploaded secondary-inspection `.n42` files render cleanly even when the
 * originating lane is retired or stopped (`autoStart: false`) and lacks an
 * active ConSys `N42Report` datastream.
 */
export function parseN42XmlToFileData(xmlText: string, fileName: string): N42FileData | null {
    if (typeof xmlText !== "string" || xmlText.trim().length === 0) {
        return null;
    }
    if (typeof DOMParser === "undefined") {
        return null;
    }

    const sanitized = sanitizeN42XmlText(xmlText);
    const parser = new DOMParser();
    const doc = parser.parseFromString(sanitized, "application/xml");
    if (doc.getElementsByTagName("parsererror").length > 0) {
        return null;
    }

    const foregroundReports: N42Report[] = [];
    const backgroundReports: N42Report[] = [];
    const unspecifiedReports: N42Report[] = [];

    const measurements = [
        ...findChildElementsByLocalName(doc, "RadMeasurement"),
        ...findChildElementsByLocalName(doc, "Measurement"),
    ];

    for (const rm of measurements) {
        const spectra = findChildElementsByLocalName(rm, "Spectrum");
        let linearSpectrum: number[] = [];
        let spectrumTypeAttr = "";
        for (const sp of spectra) {
            const channelEls = findChildElementsByLocalName(sp, "ChannelData");
            if (channelEls.length === 0) continue;
            const channelEl = channelEls[0];
            const compression = channelEl.getAttribute("compressionCode")
                ?? channelEl.getAttribute("CompressionCode");
            const expanded = expandN42ChannelData(channelEl.textContent ?? "", compression);
            if (expanded.length > 0) {
                linearSpectrum = expanded;
                spectrumTypeAttr = sp.getAttribute("Type") ?? sp.getAttribute("type") ?? "";
                break;
            }
        }
        if (linearSpectrum.length === 0) continue;

        const classCode = (
            getFirstDescendantText(rm, ["MeasurementClassCode"])
            || spectrumTypeAttr
            || "NotSpecified"
        ).trim().toLowerCase();

        if (classCode === "calibration" || classCode === "intrinsicactivity") {
            continue;
        }

        const samplingTime = getFirstDescendantText(rm, ["StartDateTime", "StartTime"]) || "";
        const duration = parseIsoDurationSeconds(
            getFirstDescendantText(rm, ["RealTimeDuration", "RealTime", "LiveTimeDuration", "LiveTime"]),
        );
        const grossText = getFirstDescendantText(rm, ["CountData", "TotalCounts"]);
        const grossNum = grossText ? Number(grossText.split(/\s+/)[0]) : NaN;
        const gammaGrossCount = Number.isFinite(grossNum)
            ? grossNum
            : linearSpectrum.reduce((sum, v) => sum + (v > 0 ? v : 0), 0);
        const dose = getFirstDescendantText(rm, ["DoseRateValue", "DoseRate"]) || "";

        const report: N42Report = {
            samplingTime,
            duration,
            linearSpectrumCount: linearSpectrum.length,
            linearSpectrum,
            compressedSpectrumCount: 0,
            compressedSpectrum: [],
            gammaGrossCount,
            neutronGrossCount: 0,
            dose,
        };

        if (classCode === "foreground") {
            foregroundReports.push(report);
        } else if (classCode === "background") {
            backgroundReports.push(report);
        } else {
            unspecifiedReports.push(report);
        }
    }

    if (foregroundReports.length === 0 && unspecifiedReports.length > 0) {
        foregroundReports.push(...unspecifiedReports);
    }

    const alarmReports: N42AlarmReportItem[] = [];
    const seenAlarmKeys = new Set<string>();
    const addAlarm = (item: N42AlarmReportItem) => {
        const key = `${item.alarmCategoryCode ?? ""}|${item.alarmDescription ?? ""}`;
        if (!seenAlarmKeys.has(key)) {
            seenAlarmKeys.add(key);
            alarmReports.push(item);
        }
    };

    const radAlarms = findChildElementsByLocalName(doc, "RadAlarm");
    for (const alarmEl of radAlarms) {
        const categoryCode = getFirstDescendantText(alarmEl, ["RadAlarmCategoryCode"]) || "Alarm";
        const description = getFirstDescendantText(alarmEl, ["RadAlarmDescription"]);
        const alarmTime = getFirstDescendantText(alarmEl, ["RadAlarmDateTime"]);
        if (categoryCode || description) {
            addAlarm({
                samplingTime: alarmTime || undefined,
                alarmCategoryCode: categoryCode,
                alarmDescription: description || undefined,
            });
        }
    }

    const nuclides = findChildElementsByLocalName(doc, "Nuclide");
    for (const nucEl of nuclides) {
        const identifiedRaw = getFirstDescendantText(nucEl, ["NuclideIdentifiedIndicator"]);
        if (identifiedRaw && identifiedRaw.toLowerCase() === "false") {
            continue;
        }
        const name = getFirstDescendantText(nucEl, ["NuclideName"]);
        if (!name) continue;
        const category = getFirstDescendantText(nucEl, ["NuclideCategoryDescription", "NuclideType"]);
        const confidence = getFirstDescendantText(nucEl, [
            "NuclideIDConfidenceValue",
            "NuclideIDConfidenceDescription",
        ]);
        const qualifiers: string[] = [];
        if (category) qualifiers.push(category);
        if (confidence) qualifiers.push(`Confidence: ${confidence}`);
        const description = qualifiers.length > 0
            ? `Isotope: ${name} (${qualifiers.join(", ")})`
            : `Isotope: ${name}`;
        addAlarm({
            alarmCategoryCode: "Isotope",
            alarmDescription: description,
        });
    }

    if (
        foregroundReports.length === 0
        && backgroundReports.length === 0
        && alarmReports.length === 0
    ) {
        return null;
    }

    return {
        fileName: extractN42FileBasename(fileName) || fileName,
        foregroundReports,
        backgroundReports,
        alarmReports,
    };
}

export function extractN42FileDataFromObservations(
    items: readonly any[],
    targetOccupancyObsId: string,
    matched: Map<string, N42FileData>,
): void {
    for (const obs of items) {
        const data = obs?.result ?? obs?.properties?.result;
        if (!data || typeof data !== "object") continue;
        if (String(data[OCCUPANCY_OBS_ID] ?? "") !== targetOccupancyObsId) continue;

        const foreground: N42Report[] = Array.isArray(data[FOREGROUND_REPORTS]) ? data[FOREGROUND_REPORTS] : [];
        const background: N42Report[] = Array.isArray(data[BACKGROUND_REPORTS]) ? data[BACKGROUND_REPORTS] : [];
        const alarms: N42AlarmReportItem[] = Array.isArray(data[ALARM_REPORTS]) ? data[ALARM_REPORTS] : [];
        if (foreground.length === 0 && background.length === 0 && alarms.length === 0) continue;

        const msgFileName = typeof data[FILENAME] === "string" ? data[FILENAME] : "";
        const key = msgFileName.length > 0
            ? msgFileName
            : (typeof obs?.id === "string" && obs.id.length > 0 ? obs.id : `n42-${matched.size + 1}`);
        matched.set(key, {
            fileName: msgFileName,
            foregroundReports: foreground,
            backgroundReports: background,
            alarmReports: alarms,
        });
    }
}

function normalizeLaneMatchToken(value: string | null | undefined): string {
    return String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function datastreamMatchesLane(ds: any, laneSystemId?: string | null, laneName?: string | null): boolean {
    const dsSysId = typeof ds?.["system@id"] === "string"
        ? ds["system@id"]
        : typeof ds?.properties?.["system@id"] === "string"
            ? ds.properties["system@id"]
            : "";
    if (laneSystemId && dsSysId && dsSysId === laneSystemId) {
        return true;
    }
    const targetToken = normalizeLaneMatchToken(laneName);
    if (!targetToken) return false;
    const candidates = [
        ds?.["system@link"]?.title,
        ds?.["system@link"]?.uid,
        ds?.name,
        ds?.properties?.["system@link"]?.title,
        ds?.properties?.["system@link"]?.uid,
        ds?.properties?.name,
    ];
    return candidates.some((c) => {
        const tok = normalizeLaneMatchToken(c);
        return tok.length > 0 && (tok === targetToken || tok.includes(targetToken));
    });
}

function extractDataStreamId(ds: any): string | null {
    const id = typeof ds?.id === "string"
        ? ds.id
        : typeof ds?.properties?.id === "string"
            ? ds.properties.id
            : null;
    return id && id.trim().length > 0 ? id.trim() : null;
}

/**
 * Resolves historical N42 observations directly via ConSys REST without requiring
 * `validTime=latest` or an active lane module (`autoStart: false` / retired lane).
 */
export async function fetchHistoricalN42FromNode(options: {
    node: N42NodeLike | null | undefined;
    laneName?: string | null;
    laneSystemId?: string | null;
    targetOccupancyObsId: string;
    windowStartIso?: string | null;
    windowEndIso?: string | null;
    upperBoundIso?: string | null;
    fetchImpl?: typeof fetch;
    signal?: AbortSignal;
}): Promise<Map<string, N42FileData>> {
    const matched = new Map<string, N42FileData>();
    const {node, targetOccupancyObsId} = options;
    const fetchFn = options.fetchImpl ?? (typeof fetch === "function" ? fetch : undefined);
    if (!node || !fetchFn || typeof node.getConnectedSystemsEndpoint !== "function" || !targetOccupancyObsId) {
        return matched;
    }

    let endpoint = "";
    try {
        endpoint = String(node.getConnectedSystemsEndpoint(false) ?? "").replace(/\/+$/, "");
    } catch {
        return matched;
    }
    if (!endpoint) return matched;

    const authHeaders: Record<string, string> = typeof node.getBasicAuthHeader === "function"
        ? (node.getBasicAuthHeader() ?? {})
        : {};
    const jsonHeaders = {Accept: "application/json", ...authHeaders};

    const listHistoricalStreams = async (systemId?: string | null): Promise<any[]> => {
        const params = new URLSearchParams();
        params.set("observedProperty", N42_REPORT_DEF);
        if (systemId) {
            params.set("system", systemId);
        }
        params.set("limit", "100");
        const url = `${endpoint}/datastreams?${params.toString()}`;
        const res = await fetchFn(url, {
            method: "GET",
            credentials: resolveFetchCredentials(url, jsonHeaders),
            headers: jsonHeaders,
            signal: options.signal,
        });
        if (isServiceUnavailableStatusOrError(res.status) || !res.ok) {
            return [];
        }
        const payload: any = await res.json().catch((): null => null);
        if (Array.isArray(payload?.items)) return payload.items;
        if (Array.isArray(payload)) return payload;
        return [];
    };

    try {
        let candidateStreams: any[] = [];
        if (options.laneSystemId) {
            candidateStreams = await listHistoricalStreams(options.laneSystemId);
        }
        if (candidateStreams.length === 0) {
            const allN42Streams = await listHistoricalStreams(null);
            const laneMatched = allN42Streams.filter((ds) =>
                datastreamMatchesLane(ds, options.laneSystemId, options.laneName),
            );
            candidateStreams = laneMatched.length > 0
                ? laneMatched
                : allN42Streams.slice(0, MAX_HISTORICAL_N42_DATASTREAMS);
        }

        const streamIds = Array.from(
            new Set(
                candidateStreams
                    .map(extractDataStreamId)
                    .filter((id): id is string => Boolean(id)),
            ),
        ).slice(0, MAX_HISTORICAL_N42_DATASTREAMS);

        if (streamIds.length === 0) {
            return matched;
        }

        const exactCql = `${OCCUPANCY_OBS_ID}='${String(targetOccupancyObsId).replace(/'/g, "''")}'`;
        const obsHeaders = {Accept: "application/om+json, application/json", ...authHeaders};

        for (const dsId of streamIds) {
            if (options.signal?.aborted) break;

            const queryObs = async (params: URLSearchParams): Promise<{ok: boolean; status: number; items: any[]}> => {
                const url = `${endpoint}/datastreams/${encodeURIComponent(dsId)}/observations?${params.toString()}`;
                const res = await fetchFn(url, {
                    method: "GET",
                    credentials: resolveFetchCredentials(url, obsHeaders),
                    headers: obsHeaders,
                    signal: options.signal,
                });
                if (!res.ok) {
                    return {ok: false, status: res.status, items: []};
                }
                const payload: any = await res.json().catch((): null => null);
                const items = Array.isArray(payload?.items)
                    ? payload.items
                    : Array.isArray(payload)
                        ? payload
                        : [];
                return {ok: true, status: res.status, items};
            };

            const primaryParams = new URLSearchParams();
            if (options.windowStartIso && options.upperBoundIso) {
                primaryParams.set("phenomenonTime", `${options.windowStartIso}/${options.upperBoundIso}`);
            }
            primaryParams.set("filter", exactCql);
            primaryParams.set("limit", "100");

            const primary = await queryObs(primaryParams);
            if (isServiceUnavailableStatusOrError(primary.status)) {
                break;
            }
            if (primary.ok) {
                extractN42FileDataFromObservations(primary.items, targetOccupancyObsId, matched);
            } else if (options.windowStartIso && options.windowEndIso) {
                const fallbackParams = new URLSearchParams();
                fallbackParams.set("phenomenonTime", `${options.windowStartIso}/${options.windowEndIso}`);
                fallbackParams.set("limit", "100");
                const fallback = await queryObs(fallbackParams);
                if (isServiceUnavailableStatusOrError(fallback.status)) {
                    break;
                }
                if (fallback.ok) {
                    extractN42FileDataFromObservations(fallback.items, targetOccupancyObsId, matched);
                }
            }

            if (matched.size > 0) {
                // Found authoritative N42 report(s) for this occupancy; no need to scan further streams.
                break;
            }
        }
    } catch {
        // Non-fatal fallback: caller may still resolve uploaded bucket `.n42` reports.
    }

    return matched;
}

/**
 * Fetches and parses uploaded `.n42` adjudication bucket files directly when
 * a stopped/retired historical lane does not emit ConSys `N42Report` observations.
 */
export async function fetchBucketN42Reports(options: {
    node: N42NodeLike | null | undefined;
    attachmentPaths: readonly string[];
    existingFileNames?: ReadonlySet<string>;
    fetchImpl?: typeof fetch;
    signal?: AbortSignal;
}): Promise<Map<string, N42FileData>> {
    const matched = new Map<string, N42FileData>();
    const fetchFn = options.fetchImpl ?? (typeof fetch === "function" ? fetch : undefined);
    if (!fetchFn || !options.attachmentPaths || options.attachmentPaths.length === 0) {
        return matched;
    }

    const existingNormalized = new Set<string>();
    options.existingFileNames?.forEach((name) => {
        const base = extractN42FileBasename(name).toLowerCase();
        if (base) existingNormalized.add(base);
    });

    const authHeaders: Record<string, string> = typeof options.node?.getBasicAuthHeader === "function"
        ? (options.node.getBasicAuthHeader() ?? {})
        : {};
    const headers = {Accept: "application/xml, text/xml, text/plain, */*", ...authHeaders};

    const candidatePaths = Array.from(
        new Set(options.attachmentPaths.filter(isN42BucketAttachmentPath)),
    ).slice(0, MAX_BUCKET_N42_FILES);

    for (const rawPath of candidatePaths) {
        if (options.signal?.aborted) break;
        const baseName = extractN42FileBasename(rawPath);
        if (!baseName || existingNormalized.has(baseName.toLowerCase())) {
            continue;
        }
        const url = buildSafeN42BucketUrl(options.node, rawPath);
        if (!url) continue;

        try {
            const res = await fetchFn(url, {
                method: "GET",
                credentials: resolveFetchCredentials(url, headers),
                headers,
                signal: options.signal,
            });
            if (isServiceUnavailableStatusOrError(res.status)) {
                break;
            }
            if (!res.ok) continue;

            const contentLengthRaw = res.headers?.get?.("content-length");
            const contentLength = contentLengthRaw ? Number(contentLengthRaw) : NaN;
            if (Number.isFinite(contentLength) && contentLength > MAX_N42_BUCKET_BYTES) {
                continue;
            }

            const xmlText = await res.text();
            if (xmlText.length > MAX_N42_BUCKET_BYTES) {
                continue;
            }
            const parsed = parseN42XmlToFileData(xmlText, baseName);
            if (parsed) {
                matched.set(parsed.fileName || baseName, parsed);
                existingNormalized.add(baseName.toLowerCase());
            }
        } catch {
            // Skip unreadable attachment without disrupting other reports
        }
    }

    return matched;
}
