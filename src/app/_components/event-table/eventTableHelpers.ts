import DataStream from "osh-js/source/core/sweapi/datastream/DataStream.js";
import {GridCellParams, GridRowId, GridRowSelectionModel} from "@mui/x-data-grid";

import {LaneMapEntry} from "@/lib/data/oscar/LaneCollection";
import {EventTableData} from "@/lib/data/oscar/TableHelpers";
import {isOccupancyDataStream} from "@/lib/data/oscar/Utilities";
import {
    DashboardLaneReadState,
    DashboardNodeReadState,
    DashboardReadStateFetch,
    inspectPostWatermarkReadKeys,
    MAX_UNREAD_RECONCILIATION_FETCH,
    UNREAD_COUNT_RECONCILIATION_CAP,
} from "@/lib/data/oscar/DashboardAlarmReadState";
import {
    combineServerFilters,
    compileEventFilterForLane,
    EventFilterGroup,
    eventMatchesFilter,
    eventSelectionKey,
    ExtractedPhenomenonTimeBounds,
    formatPhenomenonTimeRange,
} from "@/lib/data/oscar/EventFilter";
import {
    FederatedVehicleSearchResult,
    normalizeVehicleId,
    VehiclePassItem,
    VehicleSearchMatchMode,
    VehicleSearchWindowPreset,
} from "@/lib/data/oscar/VehicleSearch";
import {isNeutronAlarmStatus} from "@/lib/data/oscar/adjudication/AdjudicationMetadata";
import {
    computeActiveAlarmPhenomenonTime,
    EventQueryPlan,
} from "@/lib/data/oscar/EventTableRequests";
import {formatIso6346} from "@/lib/data/oscar/adjudication/Iso6346";
import {IVehicleOcrResult} from "@/lib/data/oscar/adjudication/VehicleOcr";
import {EventTableColumnSetting} from "@/lib/layout/PageConfigTypes";

export type EventTableMode = "eventlog" | "alarmtable" | "lanelog";

export interface EventTableProps {
    tableMode: EventTableMode;
    viewSecondary?: boolean;
    currentLane?: string;
    viewMenu?: boolean;
    viewLane?: boolean;
    viewAdjudicated?: boolean;
    laneMap: Map<string, LaneMapEntry>;
    setEvents?: unknown;
    readStateFetch?: DashboardReadStateFetch;
    restoreFiltered?: boolean;
    /** Isolates custom-dashboard widgets from global Dashboard unread/snapshot Redux state. */
    isWidgetMode?: boolean;
    columnSettings?: EventTableColumnSetting[];
    onColumnSettingsChange?: (columns: EventTableColumnSetting[]) => void;
    fillHeight?: boolean;
}

export type QueryPlan = EventQueryPlan;

export interface UffOmniboxStatus {
    indexing: boolean;
    truncated: boolean;
    lastError: string;
    totalIndexed?: number;
    discoveredTotal?: number;
    maxIndexedFiles?: number;
}

export interface SubmittedVehicleQuery {
    query: string;
    matchMode: VehicleSearchMatchMode;
    window: VehicleSearchWindowPreset;
    nonce: number;
}

export interface ActiveVehicleQuery {
    vehicleId: string;
    matchMode: VehicleSearchMatchMode;
    window: VehicleSearchWindowPreset;
    nonce: number;
}

export interface ComparisonDialogState {
    vehicleId: string;
    matchMode: VehicleSearchMatchMode;
    highlightObsId?: string | null;
    initialResult?: FederatedVehicleSearchResult | null;
}

export interface UpSetFetchState {
    loading: boolean;
    error: boolean;
    events: EventTableData[];
    totalAlarmCount: number;
    capped: boolean;
}

export interface VehicleFilteredSummary {
    passes: number;
    distinctLanes: number;
    distinctNodes: number;
}

export interface UnreadSummary {
    count: number;
    capped: boolean;
}

export interface PostWatermarkAggregateSummary {
    hasPostWatermarkKeys: boolean;
    totalEstimatedCount: number;
}

export const PAGE_SIZE = 15;
export const BULK_FETCH_SIZE = 5000;
export const MAX_UPSET_SUMMARY_EVENTS = 1000;
export const REALTIME_ID_RESOLUTION_TIMEOUT_MS = 12_000;
export const MAX_EVENT_CACHE_ENTRIES = 1000;

export const EVENT_PRIORITY_FILTERS = [
    "gammaAlarm=true AND neutronAlarm=true",
    "gammaAlarm=false AND neutronAlarm=true",
    "gammaAlarm=true AND neutronAlarm=false",
    "gammaAlarm=false AND neutronAlarm=false",
];

export const EMPTY_UPSET_FETCH_STATE: UpSetFetchState = {
    loading: false,
    error: false,
    events: [],
    totalAlarmCount: 0,
    capped: false,
};

export function getBaseServerFilter(tableMode: EventTableMode): string {
    if (tableMode === "alarmtable") {
        return "(gammaAlarm=true OR neutronAlarm=true) AND adjudicatedIdsCount=0";
    }
    return "";
}

export function buildLaneWatermarksSignature(
    isAlarmTable: boolean,
    stableLaneMap: Map<string, LaneMapEntry>,
    nodeStates: ReadonlyMap<string, DashboardNodeReadState>,
): string {
    if (!isAlarmTable) return "";
    const parts: string[] = [];
    for (const lane of stableLaneMap.values()) {
        const ackMs = nodeStates.get(lane.parentNode.id)?.lanes.get(lane.laneName)?.acknowledgedThroughMs ?? 0;
        if (ackMs > 0) {
            parts.push(`${lane.parentNode.id}\u001f${lane.laneName}\u001f${ackMs}`);
        }
    }
    parts.sort();
    return parts.join("\u001e");
}

export function parseLaneWatermarksByKey(laneWatermarksSignature: string): Map<string, number> {
    const map = new Map<string, number>();
    if (!laneWatermarksSignature) return map;
    for (const entry of laneWatermarksSignature.split("\u001e")) {
        const sep = entry.lastIndexOf("\u001f");
        if (sep <= 0) continue;
        const key = entry.slice(0, sep);
        const ackMs = Number(entry.slice(sep + 1));
        if (Number.isFinite(ackMs) && ackMs > 0) {
            map.set(key, ackMs);
        }
    }
    return map;
}

export function buildReadKeysSignature(
    isAlarmTable: boolean,
    stableLaneMap: Map<string, LaneMapEntry>,
    nodeStates: ReadonlyMap<string, DashboardNodeReadState>,
): string {
    if (!isAlarmTable) return "";
    const parts: string[] = [];
    for (const lane of stableLaneMap.values()) {
        const laneState = nodeStates.get(lane.parentNode.id)?.lanes.get(lane.laneName);
        if (laneState && laneState.readKeys.length > 0) {
            parts.push(
                `${lane.parentNode.id}\u001f${lane.laneName}\u001f${laneState.readKeys.length}\u001f${laneState.readKeys[laneState.readKeys.length - 1]}`,
            );
        }
    }
    parts.sort();
    return parts.join("\u001e");
}

export function buildBaseQueryPlans(
    stableLaneMap: Map<string, LaneMapEntry>,
    tableMode: EventTableMode,
    currentLane: string | undefined,
    filter: EventFilterGroup,
    baseServerFilter: string,
): QueryPlan[] {
    const grouped = new Map<string, QueryPlan>();
    for (const lane of stableLaneMap.values()) {
        if (tableMode === "lanelog" && (!currentLane || lane.laneName !== currentLane)) continue;
        const compiled = compileEventFilterForLane(filter, {
            nodeId: lane.parentNode.id,
            nodeName: lane.parentNode.name,
            laneId: lane.laneName,
        });
        if (compiled === false) continue;
        const serverFilter = combineServerFilters(baseServerFilter, compiled || "");
        const groupKey = `${lane.parentNode.id}\u001f${serverFilter}`;
        let plan = grouped.get(groupKey);
        if (!plan) {
            plan = {key: groupKey, node: lane.parentNode, datastreamIds: [], filter: serverFilter};
            grouped.set(groupKey, plan);
        }
        lane.datastreams
            .filter((stream: typeof DataStream) => isOccupancyDataStream(stream))
            .forEach((stream: typeof DataStream) => plan!.datastreamIds.push(stream.properties.id));
    }
    return Array.from(grouped.values())
        .map(plan => ({...plan, datastreamIds: Array.from(new Set(plan.datastreamIds))}))
        .filter(plan => plan.datastreamIds.length > 0);
}

export function buildUnreadScopePlanBundle(
    isAlarmTable: boolean,
    stableLaneMap: Map<string, LaneMapEntry>,
    filter: EventFilterGroup,
    baseServerFilter: string,
    laneWatermarksByKey: ReadonlyMap<string, number>,
    pageLoadedTime: string,
    activeAlarmWindowMs: number,
): {plans: QueryPlan[]; hasPositiveWatermark: boolean} {
    if (!isAlarmTable) return {plans: [], hasPositiveWatermark: false};
    const cutoffMs = Date.parse(pageLoadedTime);
    const windowStartMs = Number.isFinite(cutoffMs) ? Math.max(0, cutoffMs - activeAlarmWindowMs) : 0;
    const grouped = new Map<string, QueryPlan>();
    let hasPositiveWatermark = false;

    for (const lane of stableLaneMap.values()) {
        const compiled = compileEventFilterForLane(filter, {
            nodeId: lane.parentNode.id,
            nodeName: lane.parentNode.name,
            laneId: lane.laneName,
        });
        if (compiled === false) continue;

        const rawAckMs = laneWatermarksByKey.get(`${lane.parentNode.id}\u001f${lane.laneName}`) ?? 0;
        const effectiveAckMs = rawAckMs > 0 && (windowStartMs <= 0 || rawAckMs >= Math.max(0, windowStartMs - 60_000))
            ? rawAckMs
            : 0;
        if (effectiveAckMs > 0) {
            hasPositiveWatermark = true;
        }
        const watermarkFilter = effectiveAckMs > 0
            ? `endTime>'${new Date(effectiveAckMs).toISOString()}'`
            : "";
        const serverFilter = combineServerFilters(baseServerFilter, compiled || "", watermarkFilter);
        const groupKey = `${lane.parentNode.id}\u001f${serverFilter}\u001f${effectiveAckMs}`;
        let plan = grouped.get(groupKey);
        if (!plan) {
            plan = {
                key: groupKey,
                node: lane.parentNode,
                datastreamIds: [],
                filter: serverFilter,
                ...(effectiveAckMs > 0 ? {minTimestampMs: effectiveAckMs} : {}),
            };
            grouped.set(groupKey, plan);
        }
        lane.datastreams
            .filter((stream: typeof DataStream) => isOccupancyDataStream(stream))
            .forEach((stream: typeof DataStream) => plan!.datastreamIds.push(stream.properties.id));
    }

    const plans = Array.from(grouped.values())
        .map(plan => ({...plan, datastreamIds: Array.from(new Set(plan.datastreamIds))}))
        .filter(plan => plan.datastreamIds.length > 0);
    return {plans, hasPositiveWatermark};
}

export function buildPostWatermarkReadKeysSummary(
    isAlarmTable: boolean,
    stableLaneMap: Map<string, LaneMapEntry>,
    filter: EventFilterGroup,
    getLaneReadState: (nodeId: string, laneId: string) => DashboardLaneReadState | undefined,
    pageLoadedTime: string,
    activeAlarmWindowMs: number,
): PostWatermarkAggregateSummary {
    if (!isAlarmTable) return {hasPostWatermarkKeys: false, totalEstimatedCount: 0};
    const cutoffMs = Date.parse(pageLoadedTime);
    const windowStartMs = Number.isFinite(cutoffMs) ? Math.max(0, cutoffMs - activeAlarmWindowMs) : 0;
    let hasPostWatermarkKeys = false;
    let totalEstimatedCount = 0;

    for (const lane of stableLaneMap.values()) {
        const compiled = compileEventFilterForLane(filter, {
            nodeId: lane.parentNode.id,
            nodeName: lane.parentNode.name,
            laneId: lane.laneName,
        });
        if (compiled === false) continue;
        const summary = inspectPostWatermarkReadKeys(
            getLaneReadState(lane.parentNode.id, lane.laneName),
            windowStartMs,
        );
        if (summary.hasPostWatermarkKeys) {
            hasPostWatermarkKeys = true;
            totalEstimatedCount += summary.estimatedCount;
        }
    }
    return {hasPostWatermarkKeys, totalEstimatedCount};
}

export function buildPageQueryPlans(
    queryPlans: readonly QueryPlan[],
    effectiveSortByTimeOnly: boolean,
    tableMode: EventTableMode,
): QueryPlan[] {
    if (effectiveSortByTimeOnly) {
        return queryPlans.map(plan => ({
            ...plan,
            key: `${plan.key}\u001ftime-desc`,
        }));
    }
    const priorities = tableMode === "alarmtable"
        ? EVENT_PRIORITY_FILTERS.slice(0, 3)
        : EVENT_PRIORITY_FILTERS;
    return queryPlans.flatMap(plan => priorities.map(priorityFilter => ({
        ...plan,
        key: `${plan.key}\u001f${priorityFilter}`,
        filter: combineServerFilters(plan.filter, priorityFilter),
    })));
}

export function buildBulkQueryPlans(queryPlans: readonly QueryPlan[]): QueryPlan[] {
    return queryPlans.map(plan => ({
        ...plan,
        key: `${plan.key}\u001fbulk-eligible`,
        filter: combineServerFilters(plan.filter, "gammaAlarm=true OR neutronAlarm=true", "adjudicatedIdsCount=0"),
    }));
}

export function buildBulkNeutronQueryPlans(queryPlans: readonly QueryPlan[]): QueryPlan[] {
    return queryPlans.map(plan => ({
        ...plan,
        key: `${plan.key}\u001fbulk-neutron-eligible`,
        filter: combineServerFilters(plan.filter, "neutronAlarm=true", "adjudicatedIdsCount=0"),
    }));
}

export function buildUpSetAlarmQueryPlans(
    isEventLog: boolean,
    upSetExpanded: boolean,
    isVehicleSearchMode: boolean,
    queryPlans: readonly QueryPlan[],
): QueryPlan[] {
    if (!isEventLog || !upSetExpanded || isVehicleSearchMode) return [];
    return queryPlans.map(plan => ({
        ...plan,
        key: `${plan.key}\u001fupset-alarms`,
        filter: combineServerFilters(plan.filter, "gammaAlarm=true OR neutronAlarm=true"),
    }));
}

export function computePhenomenonTimeForCutoff(
    cutoff: string,
    plan: QueryPlan | undefined,
    tableMode: EventTableMode,
    activeAlarmWindowMs: number,
    filterPhenomenonTimeBounds: ExtractedPhenomenonTimeBounds | null,
): string | undefined {
    if (tableMode === "alarmtable") {
        const alarmBase = computeActiveAlarmPhenomenonTime(cutoff, activeAlarmWindowMs, plan?.minTimestampMs);
        if (!filterPhenomenonTimeBounds) {
            return alarmBase;
        }
        const alarmMinIso = alarmBase ? alarmBase.split("/")[0] : undefined;
        const alarmMinMs = alarmMinIso && alarmMinIso !== ".." ? Date.parse(alarmMinIso) : undefined;
        const minMs = alarmMinMs !== undefined && Number.isFinite(alarmMinMs)
            ? (filterPhenomenonTimeBounds.minMs !== undefined
                ? Math.max(alarmMinMs, filterPhenomenonTimeBounds.minMs)
                : alarmMinMs)
            : filterPhenomenonTimeBounds.minMs;
        const maxMs = filterPhenomenonTimeBounds.maxMs;
        if (minMs !== undefined && maxMs !== undefined && minMs > maxMs) {
            return alarmBase;
        }
        return formatPhenomenonTimeRange({
            ...(minMs !== undefined ? {minMs} : {}),
            ...(maxMs !== undefined ? {maxMs} : {}),
        }) ?? alarmBase;
    }
    return formatPhenomenonTimeRange(filterPhenomenonTimeBounds);
}

export function cacheEventBoundedInMap(
    cache: Map<string, EventTableData>,
    key: string,
    event: EventTableData,
    selectedKeys: ReadonlySet<string>,
    excludedKeys: ReadonlySet<string>,
    maxEntries = MAX_EVENT_CACHE_ENTRIES,
): void {
    cache.delete(key);
    cache.set(key, event);
    if (cache.size > maxEntries) {
        for (const candidateKey of cache.keys()) {
            if (!selectedKeys.has(candidateKey) && !excludedKeys.has(candidateKey)) {
                cache.delete(candidateKey);
                if (cache.size <= maxEntries) break;
            }
        }
    }
}

export function isEventSelectableForBulk(event: EventTableData): boolean {
    return event.status !== "None" && !event.adjudicatedIds?.length;
}

export function computeVisibleSelectionModel(
    activePageSourceRows: readonly EventTableData[],
    allFilteredSelected: boolean,
    selectedKeys: ReadonlySet<string>,
    excludedKeys: ReadonlySet<string>,
    postSelectionKeys: ReadonlySet<string>,
): GridRowSelectionModel {
    const ids = new Set<GridRowId>(
        activePageSourceRows
            .filter(isEventSelectableForBulk)
            .filter(row => allFilteredSelected
                ? !excludedKeys.has(eventSelectionKey(row)) && !postSelectionKeys.has(eventSelectionKey(row))
                : selectedKeys.has(eventSelectionKey(row)))
            .map(eventSelectionKey),
    );
    return {type: "include", ids};
}

/**
 * Resolves a MUI X v9 GridRowSelectionModel (`{ type: 'include' | 'exclude', ids }`)
 * strictly against the bulk-selectable rows on the active page.
 *
 * Radiation-safety boundary: page-local header checkbox selection must remain
 * strictly scoped to the visible page (never silently selecting unseen server pages),
 * whereas explicit "Select all filtered" locks an immutable snapshot cutoff, fences
 * live MQTT arrivals via `postSelectionKeys`, and queries server-wide O(1) Neutron
 * counts. Handling both `'include'` and `'exclude'` defensively guarantees Neutron
 * rows on the active page are always accounted for in `eventCacheRef` and
 * `computeSelectedNeutronCount`.
 */
export function resolveVisibleSelectionKeys(
    model: GridRowSelectionModel,
    activePageSourceRows: readonly EventTableData[],
): Set<string> {
    const selectableKeys = activePageSourceRows
        .filter(isEventSelectableForBulk)
        .map(eventSelectionKey);
    const modelIds = new Set<string>(Array.from(model.ids, String));
    if (model.type === "exclude") {
        return new Set(selectableKeys.filter(key => !modelIds.has(key)));
    }
    const selectableSet = new Set(selectableKeys);
    const visible = new Set<string>();
    for (const id of modelIds) {
        if (selectableSet.has(id)) {
            visible.add(id);
        }
    }
    return visible;
}

export function computeSelectedNeutronCount(args: {
    allFilteredSelected: boolean;
    allFilteredNeutronTotal: number;
    selectedCount: number;
    selectedKeys: ReadonlySet<string>;
    excludedKeys: ReadonlySet<string>;
    eventCache: ReadonlyMap<string, EventTableData>;
    activePageSourceRows: readonly EventTableData[];
}): number {
    const {
        allFilteredSelected,
        allFilteredNeutronTotal,
        selectedCount,
        selectedKeys,
        excludedKeys,
        eventCache,
        activePageSourceRows,
    } = args;
    if (allFilteredSelected) {
        let activePageByKey: Map<string, EventTableData> | null = null;
        let excludedNeutronCount = 0;
        for (const key of excludedKeys) {
            let event = eventCache.get(key);
            if (!event) {
                if (!activePageByKey) {
                    activePageByKey = new Map(activePageSourceRows.map(row => [eventSelectionKey(row), row]));
                }
                event = activePageByKey.get(key);
            }
            if (event && isNeutronAlarmStatus(event.status)) {
                excludedNeutronCount += 1;
            }
        }
        return Math.min(selectedCount, Math.max(0, allFilteredNeutronTotal - excludedNeutronCount));
    }
    let count = 0;
    for (const key of selectedKeys) {
        const event = eventCache.get(key);
        if (event && isNeutronAlarmStatus(event.status)) {
            count += 1;
        }
    }
    return count;
}

export function filterClientEligibleBulkEvents(
    rows: readonly EventTableData[],
    effectiveUnreadOnly: boolean,
    isRowUnread: (row: EventTableData) => boolean,
    excludedKeys?: ReadonlySet<string>,
): EventTableData[] {
    return rows
        .filter(isEventSelectableForBulk)
        .filter(event => !effectiveUnreadOnly || isRowUnread(event))
        .filter(event => !excludedKeys || !excludedKeys.has(eventSelectionKey(event)));
}

export function filterVehicleSearchPasses(
    passes: readonly VehiclePassItem[],
    tableMode: EventTableMode,
    currentLane: string | undefined,
    filter: EventFilterGroup,
): EventTableData[] {
    const matched: EventTableData[] = [];
    for (const pass of passes) {
        if (tableMode === "lanelog" && currentLane && pass.laneName !== currentLane) continue;
        if (
            tableMode === "alarmtable"
            && (pass.eventRow.status === "None" || (pass.eventRow.adjudicatedIds?.length ?? 0) > 0)
        ) {
            continue;
        }
        if (
            !eventMatchesFilter(filter, pass.eventRow, {
                nodeId: pass.nodeId,
                nodeName: pass.nodeName,
                laneId: pass.laneName,
            })
        ) {
            continue;
        }
        matched.push(pass.eventRow);
    }
    matched.sort((left, right) => right.getStartTimeNum() - left.getStartTimeNum());
    return matched;
}

export function summarizeVehicleFilteredRows(
    vehicleFilteredRows: readonly EventTableData[],
): VehicleFilteredSummary {
    const lanes = new Set<string>();
    const nodes = new Set<string>();
    for (const row of vehicleFilteredRows) {
        if (row.laneId) lanes.add(row.laneId);
        if (row.parentNode) nodes.add(row.parentNode);
    }
    return {
        passes: vehicleFilteredRows.length,
        distinctLanes: lanes.size,
        distinctNodes: nodes.size,
    };
}

export function sliceClientPageRows(
    rows: readonly EventTableData[],
    page: number,
    pageSize: number,
): EventTableData[] {
    const startIdx = page * pageSize;
    return rows.slice(startIdx, startIdx + pageSize);
}

export function buildEmptyUffCorrelatedVehicleResult(
    rawVehicleId: string,
    matchMode: VehicleSearchMatchMode,
    archiveFileName: string | undefined,
    omniboxUffUuid: string,
): FederatedVehicleSearchResult {
    return {
        rawVehicleId,
        normalizedVehicleId: normalizeVehicleId(rawVehicleId),
        formattedVehicleId: archiveFileName || omniboxUffUuid,
        matchMode,
        passes: [],
        summary: {
            totalPasses: 0,
            alarmingPasses: 0,
            openAlarmPasses: 0,
            emlAutoReleasePasses: 0,
            spectroscopicPasses: 0,
            distinctLanes: 0,
            distinctNodes: 0,
            confirmedIsotopes: [],
            latestDisposition: "",
        },
        truncated: false,
        unreachableNodes: [],
    };
}

export function computeOcrWindowStartIso(
    wantsVehicleIdColumn: boolean,
    rows: readonly EventTableData[],
    pageLoadedTime: string,
): string {
    if (!wantsVehicleIdColumn) return pageLoadedTime;
    let earliestMs = Number.POSITIVE_INFINITY;
    for (const row of rows) {
        const ms = Date.parse(row.startTime || row.endTime);
        if (Number.isFinite(ms) && ms < earliestMs) {
            earliestMs = ms;
        }
    }
    if (Number.isFinite(earliestMs)) {
        const bucketedMs = Math.floor(Math.max(0, earliestMs - 60_000) / 900_000) * 900_000;
        return new Date(bucketedMs).toISOString();
    }
    const fallbackBaseMs = Date.parse(pageLoadedTime);
    const baseMs = Number.isFinite(fallbackBaseMs) ? fallbackBaseMs : Date.now();
    return new Date(Math.max(0, baseMs - 86_400_000)).toISOString();
}

export function computeOcrWindowEndIso(
    wantsVehicleIdColumn: boolean,
    page: number,
    rows: readonly EventTableData[],
): string | null {
    if (!wantsVehicleIdColumn || page === 0 || rows.length === 0) {
        return null;
    }
    let latestMs = Number.NEGATIVE_INFINITY;
    for (const row of rows) {
        const ms = Date.parse(row.endTime || row.startTime);
        if (Number.isFinite(ms) && ms > latestMs) {
            latestMs = ms;
        }
    }
    if (!Number.isFinite(latestMs)) {
        return null;
    }
    const paddedUpperMs = Math.ceil((latestMs + 15 * 60_000) / 900_000) * 900_000;
    return new Date(paddedUpperMs).toISOString();
}

export function enrichEventsWithVehicleId(
    sourceRows: EventTableData[],
    wantsVehicleIdColumn: boolean,
    ocrByObsId: ReadonlyMap<string, IVehicleOcrResult>,
    adjudicatedVehicleIdByObsId: ReadonlyMap<string, string>,
): EventTableData[] {
    if (!wantsVehicleIdColumn) return sourceRows;
    if (ocrByObsId.size === 0 && adjudicatedVehicleIdByObsId.size === 0) return sourceRows;
    let changed = false;
    const mapped = sourceRows.map(row => {
        const obsId = row.occupancyObsId;
        if (!obsId) return row;
        const adjVehicleId = adjudicatedVehicleIdByObsId.get(obsId);
        if (adjVehicleId) {
            if (row.vehicleId === adjVehicleId && !row.vehicleIdFromOcr) return row;
            changed = true;
            const clone = row.clone();
            clone.setVehicleId(adjVehicleId, false);
            return clone;
        }
        const ocrCandidate = ocrByObsId.get(obsId);
        if (ocrCandidate?.value) {
            const formatted = ocrCandidate.kind === "container" && ocrCandidate.isoChecksumValid
                ? formatIso6346(ocrCandidate.value)
                : ocrCandidate.value;
            if (row.vehicleId === formatted && row.vehicleIdFromOcr) return row;
            changed = true;
            const clone = row.clone();
            clone.setVehicleId(formatted, true);
            return clone;
        }
        return row;
    });
    return changed ? mapped : sourceRows;
}

export function buildUnreadReconcileKey(
    effectiveCutoff: string,
    plans: readonly QueryPlan[],
    readKeysSignature: string,
    postWatermarkReadKeysSummary: PostWatermarkAggregateSummary,
    unreadReconcileEpoch: number,
): string {
    const plansKey = plans
        .map(plan => `${plan.node?.id ?? plan.key}\u001f${plan.datastreamIds.join(",")}\u001f${plan.filter}`)
        .join("\u001d");
    return [
        effectiveCutoff,
        plansKey,
        readKeysSignature,
        String(postWatermarkReadKeysSummary.hasPostWatermarkKeys),
        String(postWatermarkReadKeysSummary.totalEstimatedCount),
        String(unreadReconcileEpoch),
    ].join("\u001e");
}

export function computeReconciledUnreadSummary(
    serverPostWatermarkCount: number,
    sampledEventsCount: number,
    unreadInSample: number,
    totalEstimatedPostWatermarkReadKeys: number,
): UnreadSummary {
    if (serverPostWatermarkCount <= MAX_UNREAD_RECONCILIATION_FETCH) {
        return {count: unreadInSample, capped: false};
    }
    if (unreadInSample > UNREAD_COUNT_RECONCILIATION_CAP) {
        return {count: UNREAD_COUNT_RECONCILIATION_CAP, capped: true};
    }
    const unseenCount = Math.max(0, serverPostWatermarkCount - sampledEventsCount);
    const estimatedUnread = Math.max(
        unreadInSample,
        serverPostWatermarkCount - totalEstimatedPostWatermarkReadKeys,
    );
    if (
        estimatedUnread > UNREAD_COUNT_RECONCILIATION_CAP
        || unreadInSample + unseenCount > UNREAD_COUNT_RECONCILIATION_CAP
    ) {
        return {count: UNREAD_COUNT_RECONCILIATION_CAP, capped: true};
    }
    return {count: estimatedUnread, capped: false};
}

export function computeEffectiveUnreadSummary(args: {
    isAlarmTable: boolean;
    canUseZeroQueryTotalCount: boolean;
    canUseZeroQueryPage0VisibleCount: boolean;
    canUseZeroQueryUnreadOnlyCount: boolean;
    rowCount: number;
    unreadVisibleCount: number;
    scopedUnreadReady: boolean;
    scopedUnreadSummary: UnreadSummary;
}): UnreadSummary {
    const {
        isAlarmTable,
        canUseZeroQueryTotalCount,
        canUseZeroQueryPage0VisibleCount,
        canUseZeroQueryUnreadOnlyCount,
        rowCount,
        unreadVisibleCount,
        scopedUnreadReady,
        scopedUnreadSummary,
    } = args;
    if (!isAlarmTable) return {count: 0, capped: false};
    if (canUseZeroQueryTotalCount) {
        return {count: rowCount, capped: false};
    }
    if (canUseZeroQueryPage0VisibleCount) {
        return {count: unreadVisibleCount, capped: false};
    }
    if (canUseZeroQueryUnreadOnlyCount) {
        return {count: rowCount, capped: false};
    }
    if (scopedUnreadReady) {
        return scopedUnreadSummary;
    }
    return {count: unreadVisibleCount, capped: false};
}

export function computeEffectiveRowCount(args: {
    countQueryError: boolean;
    effectiveUnreadOnly: boolean;
    loading: boolean;
    pageQueryError: boolean;
    page: number;
    postWatermarkReadKeysSummary: PostWatermarkAggregateSummary;
    rowCount: number;
    rowsLength: number;
    scopedUnreadReady: boolean;
    scopedUnreadSummary: UnreadSummary;
}): number {
    const {
        countQueryError,
        effectiveUnreadOnly,
        loading,
        pageQueryError,
        page,
        postWatermarkReadKeysSummary,
        rowCount,
        rowsLength,
        scopedUnreadReady,
        scopedUnreadSummary,
    } = args;
    const lowerBoundCount = !pageQueryError && rowsLength > 0
        ? page * PAGE_SIZE + rowsLength + (!loading && rowsLength >= PAGE_SIZE ? 1 : 0)
        : 0;
    const safeTotalCount = countQueryError
        ? Math.max(rowCount, lowerBoundCount)
        : rowCount;

    if (!effectiveUnreadOnly) return safeTotalCount;
    if (!postWatermarkReadKeysSummary.hasPostWatermarkKeys) return safeTotalCount;
    if (!loading && page === 0 && safeTotalCount <= PAGE_SIZE && rowsLength <= safeTotalCount) {
        return rowsLength;
    }
    const estimated = scopedUnreadReady
        ? (scopedUnreadSummary.capped
            ? Math.max(0, safeTotalCount - postWatermarkReadKeysSummary.totalEstimatedCount)
            : scopedUnreadSummary.count)
        : Math.max(0, safeTotalCount - postWatermarkReadKeysSummary.totalEstimatedCount);
    return Math.max(rowsLength, estimated);
}

export function getEventTableCellClassName(params: GridCellParams<any, any, string>): string {
    if (params.value === "Gamma") return "highlightGamma";
    if (params.value === "Neutron") return "highlightNeutron";
    if (params.value === "Gamma & Neutron" || (params.value !== "None" && params.field === "status")) {
        return "highlightGammaNeutron";
    }
    return "";
}

export function getEventTableRowClassName(
    row: EventTableData,
    selectedRowId: number | null | undefined,
    isAlarmTable: boolean,
    isRowUnread: (row: EventTableData) => boolean,
): string {
    const classes: string[] = [];
    if (row.id === selectedRowId) classes.push("preview-row");
    if (isAlarmTable) {
        classes.push(isRowUnread(row) ? "unread-alarm-row" : "read-alarm-row");
    }
    return classes.join(" ");
}
