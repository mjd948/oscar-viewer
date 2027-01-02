import {INode} from "@/lib/data/osh/Node";

// OSM's tile policy requires this exact hostname. Do not restore Leaflet's
// historical a/b/c subdomains; OSM may return policy-block tiles for them.
export const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const SITE_DIAGRAM_PANE = "site-diagram";
export const LANE_MARKER_PANE = "lane-markers";

// Leaflet renders tiles at 200, ordinary image overlays at 400, and markers at
// 600. Keeping site diagrams at 450 makes them the top raster layer without
// hiding lane markers or their popups.
export const SITE_DIAGRAM_PANE_Z_INDEX = 450;
export const LANE_MARKER_PANE_Z_INDEX = 650;

// Zero padding and fractional zoom make the initial viewport the tightest
// possible fit for the coordinates supplied when the diagram was uploaded.
export const SITE_DIAGRAM_FIT_OPTIONS = {
    animate: false,
    padding: [0, 0] as [number, number],
};

export const LANE_MARKER_ICON_SIZE: [number, number] = [24, 24];
export const LANE_MARKER_ICON_ANCHOR: [number, number] = [12, 12];

// Reserve 56px on left/right so top-left zoom controls and top-right layer controls
// never cover westernmost or easternmost lanes, 20px at the top, and 52px at the
// bottom so southernmost lane icons never sit underneath Leaflet's wrapped bottom
// attribution bar on narrow/mobile viewports.
export const LANE_EXTENT_FIT_OPTIONS = {
    animate: false,
    paddingTopLeft: [56, 20] as [number, number],
    paddingBottomRight: [56, 52] as [number, number],
    maxZoom: 18,
};

/** Converts Web Mercator tile coordinates (x, y, z) to northwest WGS84 latitude/longitude. */
export function tileCoordsToLatLon(x: number, y: number, z: number): {lat: number; lon: number} {
    const n = Math.pow(2, z);
    const lon = (x / n) * 360 - 180;
    const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n)));
    const lat = (latRad * 180) / Math.PI;
    return {lat, lon};
}

export type SiteDiagramBounds = [
    [latitude: number, longitude: number],
    [latitude: number, longitude: number]
];

interface GeographicPoint {
    lat: number;
    lon: number;
}

interface SiteBoundingBox {
    lowerLeftBound: GeographicPoint;
    upperRightBound: GeographicPoint;
}

export interface LaneMapLocation {
    lat: number;
    lon: number;
    alt: number;
}

type SiteDiagramNode = Pick<INode,
    "address" | "port" | "oshPathRoot" | "bucketsEndpoint">;

function normalizeUrlPath(path: string, fallback: string): string {
    const normalized = (path || fallback).replace(/\\/g, "/").replace(/^\/+|\/+$/g, "");
    return normalized ? `/${normalized}` : "";
}

export function buildSiteDiagramUrl(path: string, node: SiteDiagramNode): string {
    if (/^https?:\/\//i.test(path))
        return path;

    const rootPath = normalizeUrlPath(node.oshPathRoot, "/sensorhub");
    const bucketPath = normalizeUrlPath(node.bucketsEndpoint, "/buckets");
    const bucketPathWithoutLeadingSlash = bucketPath.substring(1);
    let resourcePath = path.replace(/\\/g, "/").replace(/^\/+/, "");

    // Accept either the relative value published by the service
    // (sitemap/file.png) or a value that already includes the bucket endpoint.
    if (resourcePath === bucketPathWithoutLeadingSlash)
        resourcePath = "";
    else if (resourcePath.startsWith(`${bucketPathWithoutLeadingSlash}/`))
        resourcePath = resourcePath.substring(bucketPathWithoutLeadingSlash.length + 1);

    const resourceSuffix = resourcePath ? `/${resourcePath}` : "";
    return `https://${node.address}:${node.port}${rootPath}${bucketPath}${resourceSuffix}`;
}

export function toLeafletSiteDiagramBounds(siteBoundingBox: SiteBoundingBox): SiteDiagramBounds | null {
    const lowerLeft = siteBoundingBox?.lowerLeftBound;
    const upperRight = siteBoundingBox?.upperRightBound;
    const coordinates = [lowerLeft?.lat, lowerLeft?.lon, upperRight?.lat, upperRight?.lon];

    if (!coordinates.every(Number.isFinite))
        return null;

    if (Math.abs(lowerLeft.lat) > 90 || Math.abs(upperRight.lat) > 90 ||
        Math.abs(lowerLeft.lon) > 180 || Math.abs(upperRight.lon) > 180)
        return null;

    if (lowerLeft.lat >= upperRight.lat || lowerLeft.lon >= upperRight.lon)
        return null;

    return [
        [lowerLeft.lat, lowerLeft.lon],
        [upperRight.lat, upperRight.lon],
    ];
}

export function toLaneMapLocation(result: unknown): LaneMapLocation | null {
    // Fixed lanes publish {location}; mobile RS-350 and OSCAR-MIKE GPS outputs publish {sensorLocation}.
    const record = result as {
        location?: {lat?: unknown; lon?: unknown; alt?: unknown};
        sensorLocation?: {lat?: unknown; lon?: unknown; alt?: unknown};
    } | null | undefined;
    const location = record?.location ?? record?.sensorLocation;
    const lat = location?.lat;
    const lon = location?.lon;
    const alt = location?.alt ?? 0;

    if (typeof lat !== "number" || typeof lon !== "number" || typeof alt !== "number" ||
        !Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(alt))
        return null;

    if (Math.abs(lat) > 90 || Math.abs(lon) > 180)
        return null;

    return {lat, lon, alt};
}

export function toLaneMapLocationFromSystem(system: unknown): LaneMapLocation | null {
    const rawSystem = system as {
        geometry?: unknown;
        properties?: {
            geometry?: unknown;
            properties?: {geometry?: unknown};
        };
    };
    const geometryCandidates = [
        rawSystem?.geometry,
        rawSystem?.properties?.geometry,
        rawSystem?.properties?.properties?.geometry,
    ];

    for (const candidate of geometryCandidates) {
        const geometry = candidate as {type?: unknown; coordinates?: unknown};
        if (geometry?.type !== "Point" || !Array.isArray(geometry.coordinates))
            continue;

        // GeoJSON point coordinates are ordered longitude, latitude, altitude.
        const [lon, lat, rawAlt = 0] = geometry.coordinates;
        const alt = rawAlt ?? 0;
        if (typeof lat !== "number" || typeof lon !== "number" || typeof alt !== "number" ||
            !Number.isFinite(lat) || !Number.isFinite(lon) || !Number.isFinite(alt))
            continue;
        if (Math.abs(lat) > 90 || Math.abs(lon) > 180)
            continue;

        return {lat, lon, alt};
    }

    return null;
}

export function isValidGeographicCoordinate(lat: unknown, lon: unknown): boolean {
    return typeof lat === "number" &&
        typeof lon === "number" &&
        Number.isFinite(lat) &&
        Number.isFinite(lon) &&
        Math.abs(lat) <= 90 &&
        Math.abs(lon) <= 180;
}

export function isUnconfiguredNullIsland(location: Pick<LaneMapLocation, "lat" | "lon">): boolean {
    return Math.abs(location.lat) < 1e-6 && Math.abs(location.lon) < 1e-6;
}

export function resolveLaneMapLocation(
    observationResult: unknown,
    systemLocation: LaneMapLocation | null,
): LaneMapLocation | null {
    const observationLocation = toLaneMapLocation(observationResult);
    if (!observationLocation)
        return systemLocation;

    if (isUnconfiguredNullIsland(observationLocation) &&
        systemLocation &&
        !isUnconfiguredNullIsland(systemLocation)) {
        return systemLocation;
    }

    return observationLocation;
}

export function toLeafletLaneExtentBounds(
    locations: ReadonlyArray<Pick<LaneMapLocation, "lat" | "lon">>,
): SiteDiagramBounds | null {
    const validLocations = locations.filter((location) =>
        isValidGeographicCoordinate(location?.lat, location?.lon));
    if (validLocations.length === 0)
        return null;

    const configuredLocations = validLocations.filter((location) =>
        !isUnconfiguredNullIsland(location));
    const effectiveLocations = configuredLocations.length > 0
        ? configuredLocations
        : validLocations;

    let minLat = effectiveLocations[0].lat;
    let maxLat = effectiveLocations[0].lat;
    let minLon = effectiveLocations[0].lon;
    let maxLon = effectiveLocations[0].lon;

    for (const location of effectiveLocations) {
        if (location.lat < minLat)
            minLat = location.lat;
        if (location.lat > maxLat)
            maxLat = location.lat;
        if (location.lon < minLon)
            minLon = location.lon;
        if (location.lon > maxLon)
            maxLon = location.lon;
    }

    return [
        [minLat, minLon],
        [maxLat, maxLon],
    ];
}

export function buildLaneExtentSignature(
    markers: ReadonlyArray<{laneName: string; location: Pick<LaneMapLocation, "lat" | "lon">}>,
): string {
    if (markers.length === 0)
        return "";

    return [...markers]
        .filter(({location}) => isValidGeographicCoordinate(location?.lat, location?.lon))
        .sort((a, b) => a.laneName.localeCompare(b.laneName))
        .map(({laneName, location}) => `${laneName}:${location.lat.toFixed(6)},${location.lon.toFixed(6)}`)
        .join("|");
}

/* ------------------------------------------------------------------------------------------
 * Mobile detectors (RS-350 backpack, OSCAR-MIKE phone)
 * ---------------------------------------------------------------------------------------- */

/** Duration a walker marker remains red after a live alarm occupancy. */
export const MOBILE_ALARM_FLASH_MS = 30_000;
/** Walkers silent for longer than this threshold are drawn offline. */
export const MOBILE_SILENCE_THRESHOLD_MS = 15_000;
/** Portal lanes whose ~1 Hz gamma/neutron counts stop arriving for this duration are drawn offline. */
export const LANE_SILENCE_THRESHOLD_MS = 15_000;
/** Re-evaluation cadence for walker silence and alarm flashes. */
export const MOBILE_SWEEP_MS = 5_000;
/** Refresh cadence for the unadjudicated mobile alarm layer. */
export const MOBILE_ALARM_REFRESH_MS = 30_000;
/** Bounded page size for batched mobile alarm observation queries (<= 500). */
export const MOBILE_ALARM_QUERY_LIMIT = 200;
/** Server-side CQL for alarms awaiting operator adjudication. */
export const UNADJUDICATED_ALARM_FILTER = "(gammaAlarm=true OR neutronAlarm=true) AND adjudicatedIdsCount=0";

export type WalkerState = "normal" | "alarm" | "offline";

const WALKER_COLORS: Record<WalkerState, string> = {
    normal: "#1565c0",
    alarm: "#d32f2f",
    offline: "#9e9e9e",
};
export const MOBILE_ALARM_COLOR = WALKER_COLORS.alarm;

/**
 * Alarm outranks offline: an unacknowledged radiation alarm is never visually downgraded
 * if walker telemetry goes quiet. Silence is measured from browser arrival time of the
 * latest heartbeat/fix so node-to-browser clock skew cannot falsify it.
 *
 * liveAlarm is the lane's live gamma/neutron alarm state, for mobile detectors that publish
 * one (the OSCAR-MIKE phone). It keeps the walker red for as long as the alarm lasts; the
 * alarmUntilMs flash only starts when the occupancy arrives, which for a phone is when the
 * alarm ends.
 */
export function walkerState(
    lastFixArrivalMs: number | null | undefined,
    alarmUntilMs: number | null | undefined,
    reportedOffline: boolean,
    now: number,
    liveAlarm = false,
): WalkerState {
    if (liveAlarm) return "alarm";
    if (alarmUntilMs != null && alarmUntilMs > now) return "alarm";
    if (reportedOffline) return "offline";
    if (lastFixArrivalMs == null || now - lastFixArrivalMs > MOBILE_SILENCE_THRESHOLD_MS) return "offline";
    return "normal";
}

export function escapeHtml(value: string): string {
    return String(value).replace(/[&<>"']/g, (c) => (
        {"&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;"}[c]!
    ));
}

/** Validates that a popup navigation target is a strictly same-origin relative path. */
export function isSafeInternalNavHref(href: string | null | undefined): href is string {
    if (typeof href !== "string" || href.length === 0) return false;
    return href.startsWith("/") && !href.startsWith("//") && !/[\u0000-\u001f\u007f]/.test(href);
}

/** Builds a trailing-slash, operational-view-scoped `/lane-view/?name=...` URL for a lane. */
export function buildLaneViewMapHref(
    scopedHref: (path: string) => string,
    laneName: string,
): string {
    const base = scopedHref("/lane-view");
    const sep = base.includes("?") ? "&" : "?";
    return `${base}${sep}name=${encodeURIComponent(laneName)}`;
}

/**
 * XSS-safe semantic popup markup for a lane map marker.
 * Uses a native `<a href>` with visible-text-first accessible label so middle-click /
 * open-in-new-tab, keyboard Enter, and screen readers work natively, while
 * {@link attachMapPopupNavigation} intercepts plain clicks for SPA routing.
 */
export function buildLanePopupHtml(params: {
    laneName: string;
    statusText: string;
    href: string;
    viewLaneLabel: string;
    /** Trusted, already-escaped extra rows shown under the status (phone lane readings). */
    readingsHtml?: string;
}): string {
    const safeLane = escapeHtml(params.laneName);
    const safeStatus = escapeHtml(params.statusText);
    const rawHref = isSafeInternalNavHref(params.href) ? params.href : "";
    const safeHref = escapeHtml(rawHref || "#");
    const safeLabel = escapeHtml(params.viewLaneLabel);
    const safeAriaLabel = escapeHtml(`${params.viewLaneLabel} — ${params.laneName}`);
    return (
        `<div class="point-popup" data-lane-name="${safeLane}">`
        + `<div class="popup-text-lane">${safeLane}</div><hr/>`
        + `<h3 class="popup-text-status">${safeStatus}</h3>${params.readingsHtml ?? ""}`
        + `<a href="${safeHref}" data-nav-href="${escapeHtml(rawHref)}" data-lane-name="${safeLane}"`
        + ` class="popup-button" aria-label="${safeAriaLabel}">${safeLabel}</a>`
        + `</div>`
    );
}

/**
 * Attaches a single capture-phase delegated click handler to a Leaflet map container so
 * `.popup-button[data-nav-href]` links survive repeated `marker.setPopupContent(...)` DOM
 * replacements (which do not re-fire Leaflet's `popupopen` event) and run before Leaflet's
 * popup `disableClickPropagation`.
 */
export function attachMapPopupNavigation(
    container: HTMLElement,
    onNavigate: (href: string, laneName: string | null) => void,
): () => void {
    const handleClick = (clickEvt: MouseEvent) => {
        const target = clickEvt.target as Element | null;
        const navEl = target?.closest?.<HTMLElement>(".popup-button[data-nav-href]");
        if (!navEl) return;

        const dest = navEl.getAttribute("data-nav-href");
        if (!isSafeInternalNavHref(dest)) {
            clickEvt.preventDefault();
            return;
        }

        // Preserve native browser link behavior for open-in-new-tab / context clicks.
        if (
            clickEvt.metaKey
            || clickEvt.ctrlKey
            || clickEvt.shiftKey
            || clickEvt.altKey
            || clickEvt.button !== 0
        ) {
            return;
        }

        clickEvt.preventDefault();
        clickEvt.stopPropagation();
        onNavigate(dest, navEl.getAttribute("data-lane-name"));
    };

    container.addEventListener("click", handleClick, true);
    return () => container.removeEventListener("click", handleClick, true);
}

/** Ringed walker glyph; title carries "no data since" when offline. */
export function walkerIconHtml(state: WalkerState, title: string): string {
    const color = WALKER_COLORS[state];
    return `<div data-walker-state="${escapeHtml(state)}" title="${escapeHtml(title)}" style="width:30px;height:30px;border-radius:50%;background:#ffffff;border:3px solid ${color};box-shadow:0 1px 4px rgba(0,0,0,.5);display:flex;align-items:center;justify-content:center;${state === "offline" ? "opacity:.8;" : ""}">`
        + `<svg viewBox="0 0 24 24" width="20" height="20" fill="${color}"><path d="M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.9L7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3C14.8 12 16.8 13 19 13v-2c-1.9 0-3.5-1-4.3-2.4l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7"/></svg>`
        + `</div>`;
}

/** XSS-safe popup markup for a mobile alarm marker; navigation binds via delegated capture listener. */
export function buildMobileAlarmPopupHtml(params: {
    laneName: string;
    kind: string;
    when: string;
    href: string;
    viewEventLabel: string;
}): string {
    const safeLane = escapeHtml(params.laneName);
    const safeKind = escapeHtml(params.kind);
    const safeWhen = escapeHtml(params.when);
    const rawHref = isSafeInternalNavHref(params.href) ? params.href : "";
    const safeHrefAttr = escapeHtml(rawHref || "#");
    const safeDataHref = escapeHtml(rawHref);
    const safeButton = escapeHtml(params.viewEventLabel);
    const safeAriaLabel = escapeHtml(`${params.viewEventLabel} — ${params.laneName}`);
    return `<div class="point-popup"><strong>${safeLane}</strong> — ${safeKind}`
        + `<br/><span style="font-size:0.85em">${safeWhen}</span><hr/>`
        + `<a href="${safeHrefAttr}" data-nav-href="${safeDataHref}" class="popup-button" aria-label="${safeAriaLabel}">${safeButton}</a></div>`;
}

/** Position stamped on a mobile alarm occupancy by the RS-350/D5 occupancy process, if valid. */
export function mobileAlarmPosition(result: any): LaneMapLocation | null {
    const lat = result?.latitude;
    const lon = result?.longitude;
    if (typeof lat !== "number" || typeof lon !== "number") return null;
    if (lat === 0 && lon === 0) return null;
    if (!isValidGeographicCoordinate(lat, lon)) return null;
    return {lat, lon, alt: 0};
}

/** Local midnight today, used as the default start of the mobile alarm layer window. */
export function startOfLocalDayIso(now: Date = new Date()): string {
    const day = new Date(now);
    day.setHours(0, 0, 0, 0);
    return day.toISOString();
}

/* ------------------------------------------------------------------------------------------
 * Mobile detectors that publish live counts and alarm state (OSCAR-MIKE phone)
 * ---------------------------------------------------------------------------------------- */

/**
 * When a walker last proved it is alive: its last fix or heartbeat or, for a detector that
 * also publishes live counts, its last count message. A phone indoors keeps sending counts
 * with no fix. RS-350/D5 walkers publish no counts, so for them this is lastFixAt, as before.
 */
export function walkerLastSeen(
    lastFixArrivalMs: number | null | undefined,
    lastCountsArrivalMs: number | null | undefined,
): number | null {
    if (lastFixArrivalMs == null) return lastCountsArrivalMs ?? null;
    if (lastCountsArrivalMs == null) return lastFixArrivalMs;
    return Math.max(lastFixArrivalMs, lastCountsArrivalMs);
}

/** True when no GPS fix has arrived for longer than the walker silence threshold. */
export function isWalkerFixStale(lastPositionArrivalMs: number | null | undefined, now: number): boolean {
    return lastPositionArrivalMs == null || now - lastPositionArrivalMs > MOBILE_SILENCE_THRESHOLD_MS;
}

export type WalkerTitleNote =
    | {kind: "noDataSince"; at: number}
    | {kind: "positionAsOf"; at: number}
    | null;

/**
 * What the walker's title adds after the lane name. An offline walker says when it was last
 * heard from. A walker that publishes live counts (liveCounts) and has had no GPS fix for a
 * while says how old its position is, so an operator does not take a stale fix for where the
 * detector is now; if it went silent during a live alarm (still drawn red), it says when it
 * was last heard from.
 */
export function walkerTitleNote(
    state: WalkerState,
    lastSeenArrivalMs: number | null | undefined,
    lastPositionArrivalMs: number | null | undefined,
    fixTimeMs: number | null | undefined,
    now: number,
    liveCounts: boolean,
): WalkerTitleNote {
    const silent = lastSeenArrivalMs == null || now - lastSeenArrivalMs > MOBILE_SILENCE_THRESHOLD_MS;
    if (state === "offline" || (liveCounts && silent))
        return lastSeenArrivalMs != null ? {kind: "noDataSince", at: lastSeenArrivalMs} : null;
    if (liveCounts && fixTimeMs != null && isWalkerFixStale(lastPositionArrivalMs, now))
        return {kind: "positionAsOf", at: fixTimeMs};
    return null;
}

/** Live gamma and neutron alarm state of a mobile lane, kept per stream. */
export interface MobileLiveAlarm {
    gamma: boolean;
    neutron: boolean;
}

/**
 * Applies one gamma or neutron alarmState message. The two streams are tracked apart, so a
 * neutron "Background" cannot clear a gamma "Alarm" that is still going on. Returns the same
 * object when nothing changed, so a 1 Hz stream does not re-render the map.
 */
export function nextMobileLiveAlarm(
    current: MobileLiveAlarm | undefined,
    kind: "gamma" | "neutron",
    alarmState: unknown,
): MobileLiveAlarm | undefined {
    if (typeof alarmState !== "string") return current;
    const alarming = alarmState === "Alarm";
    if ((current?.[kind] ?? false) === alarming) return current;
    return {gamma: current?.gamma ?? false, neutron: current?.neutron ?? false, [kind]: alarming};
}

export function isMobileLiveAlarm(alarm: MobileLiveAlarm | undefined): boolean {
    return Boolean(alarm?.gamma || alarm?.neutron);
}

/**
 * Deterministically combines per-stream fixed-lane alarmState values in subscription order:
 * Alarm > Fault > Scan > other non-Background status > Background.
 */
export function combineFixedLaneAlarmStates(states: Iterable<string>): string | null {
    let firstFault: string | null = null;
    let firstScan: string | null = null;
    let firstOther: string | null = null;
    let hasBackground = false;

    for (const raw of states) {
        const state = raw.trim();
        if (!state) continue;
        if (state === "Alarm") return "Alarm";
        if (state.includes("Fault")) {
            if (firstFault === null) firstFault = state;
        } else if (state === "Scan") {
            if (firstScan === null) firstScan = state;
        } else if (state === "Background") {
            hasBackground = true;
        } else if (firstOther === null) {
            firstOther = state;
        }
    }

    return firstFault ?? firstScan ?? firstOther ?? (hasBackground ? "Background" : null);
}

/** Milliseconds since the epoch from an ISO string, epoch seconds or epoch milliseconds. */
export function toEpochMs(value: unknown): number | null {
    if (typeof value === "number") {
        if (!Number.isFinite(value) || value <= 0) return null;
        return value * (value < 1_000_000_000_000 ? 1000 : 1);
    }
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    if (!trimmed) return null;
    const numeric = Number(trimmed);
    const ms = Number.isFinite(numeric)
        ? (numeric > 0 ? numeric * (numeric < 1_000_000_000_000 ? 1000 : 1) : NaN)
        : Date.parse(trimmed);
    return Number.isFinite(ms) && ms > 0 ? ms : null;
}

/** Latest readings shown in a phone lane's popup. Missing values are left out. */
export interface MobileReadings {
    gammaCps?: number;
    doseUSvh?: number;
    neutronCps?: number;
    detectorModel?: string;
    detectorBatteryPct?: number;
    phoneBatteryPct?: number;
}

function finiteNumber(value: unknown): number | undefined {
    return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

function percent(...values: unknown[]): number | undefined {
    for (const value of values) {
        const pct = finiteNumber(value);
        if (pct !== undefined && pct >= 0 && pct <= 100) return pct;
    }
    return undefined;
}

function text(value: unknown): string | undefined {
    return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function withoutUndefined(readings: MobileReadings): MobileReadings {
    return Object.fromEntries(Object.entries(readings).filter(([, value]) => value !== undefined)) as MobileReadings;
}

/** A phone's gammaCounts record: gammaGrossCount is counts per second, dose is µSv/h. */
export function readMobileGammaCounts(data: any): MobileReadings {
    return withoutUndefined({gammaCps: finiteNumber(data?.gammaGrossCount), doseUSvh: finiteNumber(data?.dose)});
}

/** A phone's neutronCounts record: neutronGrossCount is counts per second. */
export function readMobileNeutronCounts(data: any): MobileReadings {
    return withoutUndefined({neutronCps: finiteNumber(data?.neutronGrossCount)});
}

/** A phone's status record: the detector's make and model, and the detector and phone batteries. */
export function readMobileDeviceStatus(data: any): MobileReadings {
    const manufacturer = text(data?.manufacturer);
    const model = text(data?.model) ?? text(data?.detectorModel);
    const detectorModel = manufacturer && model && !model.toLowerCase().includes(manufacturer.toLowerCase())
        ? `${manufacturer} ${model}`
        : model ?? manufacturer;
    return withoutUndefined({
        detectorModel,
        detectorBatteryPct: percent(data?.detectorBatteryPct, data?.detectorBattery, data?.batteryPct, data?.batteryCharge),
        phoneBatteryPct: percent(data?.phoneBatteryPct, data?.deviceBatteryPct, data?.phoneBattery),
    });
}

function formatReading(value: number, locale?: string): string {
    const magnitude = Math.abs(value);
    const maximumFractionDigits = magnitude >= 100 ? 0 : magnitude >= 10 ? 1 : magnitude >= 1 ? 2 : 3;
    return value.toLocaleString(locale, {maximumFractionDigits});
}

export type MobileReadingLabel = "gamma" | "dose" | "neutron" | "detector" | "detectorBattery" | "phoneBattery";

/** Popup rows for a phone lane, or "" when nothing has been read yet. Every value is escaped. */
export function mobileReadingsHtml(
    readings: MobileReadings | undefined,
    label: (key: MobileReadingLabel) => string,
    locale?: string,
): string {
    if (!readings) return "";
    const rows: Array<[MobileReadingLabel, string]> = [];
    if (readings.gammaCps !== undefined) rows.push(["gamma", `${formatReading(readings.gammaCps, locale)} cps`]);
    if (readings.doseUSvh !== undefined) rows.push(["dose", `${formatReading(readings.doseUSvh, locale)} µSv/h`]);
    if (readings.neutronCps !== undefined) rows.push(["neutron", `${formatReading(readings.neutronCps, locale)} cps`]);
    if (readings.detectorModel !== undefined) rows.push(["detector", readings.detectorModel]);
    if (readings.detectorBatteryPct !== undefined) rows.push(["detectorBattery", `${Math.round(readings.detectorBatteryPct)} %`]);
    if (readings.phoneBatteryPct !== undefined) rows.push(["phoneBattery", `${Math.round(readings.phoneBatteryPct)} %`]);
    if (rows.length === 0) return "";
    return `<table class="popup-readings" style="margin:4px auto;font-size:0.85em;border-collapse:collapse">`
        + rows.map(([key, value]) =>
            `<tr data-reading="${key}"><td style="padding:0;padding-inline-end:8px;text-align:start">${escapeHtml(label(key))}</td>`
            + `<td style="padding:0;text-align:end"><strong dir="ltr" style="unicode-bidi:isolate">${escapeHtml(value)}</strong></td></tr>`).join("")
        + `</table>`;
}
