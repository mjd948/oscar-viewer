"use client";

import {useCallback, useContext, useEffect, useMemo, useRef, useState} from "react";
import {Alert, Box, Button} from "@mui/material";
import {useSelector} from "react-redux";
import {
    DataGrid,
    GRID_CHECKBOX_SELECTION_FIELD,
    GridColumnOrderChangeParams,
    GridColumnResizeParams,
    GridColumnVisibilityModel,
    GridRowParams,
    GridRowSelectionModel,
    GridSortModel,
    useGridApiRef,
} from "@mui/x-data-grid";
import DataStream from "osh-js/source/core/sweapi/datastream/DataStream.js";
import ObservationFilter from "osh-js/source/core/sweapi/observation/ObservationFilter";
import Observations from "osh-js/source/core/consysapi/observation/Observations";
import {EventType} from "osh-js/source/core/event/EventType";
import {useRouter} from "next/navigation";

import {
    acquireSharedConnection,
    findRealtimeDataSourceForStream,
    LaneMapEntry,
    type SharedConnectionLease,
} from "@/lib/data/oscar/LaneCollection";
import {EventTableData, sortEventsByAlarmPriority, sortEventsByTimeDesc} from "@/lib/data/oscar/TableHelpers";
import {AdjudicationCodes} from "@/lib/data/oscar/adjudication/models/AdjudicationConstants";
import {useCustomAdjudicationCodes} from "@/app/hooks/useCustomAdjudicationCodes";
import {isThresholdDataStream} from "@/lib/data/oscar/Utilities";
import {convertToMap} from "@/app/utils/Utils";
import {OCCUPANCY_PILLAR_DEF} from "@/lib/data/Constants";
import {getObservations} from "@/app/utils/ChartUtils";
import {useAppDispatch} from "@/lib/state/Hooks";
import {selectNodes} from "@/lib/state/OSHSlice";
import {
    selectSelectedRowId,
    setEventPreview,
    setLatestGB,
    setSelectedRowId,
} from "@/lib/state/EventPreviewSlice";
import {
    dismissAlarmBannerEvent,
    selectAdjudicatedEventId,
    selectDashboardAcknowledgeNonce,
    selectDashboardUnreadOnly,
    setAdjudicatedEventId,
    setSelectedEvent,
    toggleDashboardUnreadOnly,
} from "@/lib/state/EventDataSlice";
import {
    parseAlarmTimestampMs,
    useDashboardAlarmReadState,
} from "@/lib/data/oscar/DashboardAlarmReadState";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {NotificationService, NotificationTemplates} from "../notifications/NotificationService";
import {getIntlLocale, useDataGridLocaleText} from "@/app/utils/LocaleUtils";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import CustomToolbar, {ToolbarTimeWindowOption} from "@/app/_components/CustomToolbar";
import {
    countEventFilterRules,
    createEventFilterGroup,
    EventFilterGroup,
    eventMatchesFilter,
    eventSelectionKey,
    extractFilterPhenomenonTimeBounds,
} from "@/lib/data/oscar/EventFilter";
import {
    buildEventDetailsHref,
    createEventFromOccupancyObservation,
} from "@/lib/data/oscar/EventLookup";
import {
    removeRealtimeEventSubscription,
    resolveRealtimeEventForNotification,
    type RealtimeEventHandler,
} from "@/lib/data/oscar/RealtimeEventNotification";
import {
    ACTIVE_ALARM_WINDOW_MS,
    ALARM_TIME_WINDOW_PRESET_MS,
    AlarmTimeWindowPreset,
    deduplicateEvents,
    fetchCollectionDataWithSignal,
    isAbortRequestError,
    useAbortableEventQueries,
} from "@/lib/data/oscar/EventTableRequests";
import {useVehicleOcrMap} from "@/app/_components/event-table/useVehicleOcrMap";
import {useAdjudicationSync} from "@/app/_components/event-table/useAdjudicationSync";
import {EventTableColumnSetting} from "@/lib/layout/PageConfigTypes";
import {
    applyColumnSettings,
    applyFieldOrder,
    resolveEventTableColumns,
    visibilityFromColumnSettings,
} from "@/lib/layout/EventTableColumns";
import {
    CachedEventLogQuerySnapshot,
    clearFilteredEventLogSnapshot,
    deleteSavedEventQueryBookmark,
    EventLogQueryCriteria,
    getFilteredEventLogRestoreState,
    hasActiveEventLogCriteria,
    loadSavedEventQueries,
    SavedEventQueryBookmark,
    saveEventQueryBookmark,
    setCurrentEventLogFilteredFlag,
    setFilteredEventLogSnapshot,
    summarizeEventLogQuery,
} from "@/lib/data/oscar/SavedEventQueries";
import {
    buildBaseQueryPlans,
    buildBulkNeutronQueryPlans,
    buildBulkQueryPlans,
    buildLaneWatermarksSignature,
    buildPageQueryPlans,
    buildPostWatermarkReadKeysSummary,
    buildReadKeysSignature,
    buildUnreadScopePlanBundle,
    cacheEventBoundedInMap,
    computeOcrWindowEndIso,
    computeOcrWindowStartIso,
    computePhenomenonTimeForCutoff,
    computeSelectedNeutronCount,
    computeVisibleSelectionModel,
    enrichEventsWithVehicleId,
    EventTableProps,
    getBaseServerFilter,
    getEventTableCellClassName,
    getEventTableRowClassName,
    isEventSelectableForBulk,
    PAGE_SIZE,
    parseLaneWatermarksByKey,
    QueryPlan,
    REALTIME_ID_RESOLUTION_TIMEOUT_MS,
    resolveVisibleSelectionKeys,
    UnreadSummary,
} from "@/app/_components/event-table/eventTableHelpers";
import {buildEventTableColumns, EVENT_TABLE_GRID_SX} from "@/app/_components/event-table/eventTableColumns";
import {useEventTableVehicleSearch} from "@/app/_components/event-table/useEventTableVehicleSearch";
import {useEventTableUpSet} from "@/app/_components/event-table/useEventTableUpSet";
import {useEventTableUnreadReconciliation} from "@/app/_components/event-table/useEventTableUnreadReconciliation";
import {useEventTableBulkActions} from "@/app/_components/event-table/useEventTableBulkActions";
import EventTableAlarmHeader from "@/app/_components/event-table/EventTableAlarmHeader";
import EventTableVehicleSearchBar from "@/app/_components/event-table/EventTableVehicleSearchBar";
import EventTableUpSetPanel from "@/app/_components/event-table/EventTableUpSetPanel";
import EventTableDialogs from "@/app/_components/event-table/EventTableDialogs";

export {fetchCollectionDataWithSignal, isAbortRequestError};

const EMPTY_SORT_MODEL: GridSortModel = [];
const EVENT_TABLE_PAGE_SIZE_OPTIONS = [PAGE_SIZE];
const EVENT_TABLE_SLOTS = {toolbar: CustomToolbar};
const LIVE_PAGE_ZERO_GRACE_MS = 3_000;
const LIVE_PAGE_ZERO_MAX_ENTRIES = PAGE_SIZE * 2;
const POST_HYDRATION_CATCHUP_DELAY_MS = 1_500;
const POST_HYDRATION_CATCHUP_LOOKBACK_MS = 30_000;
const RECENTLY_ADJUDICATED_TTL_MS = 60_000;
const RECENTLY_ADJUDICATED_MAX_ENTRIES = 200;

interface LivePageZeroArrivalEntry {
    event: EventTableData;
    lane: LaneMapEntry;
    arrivedAtMs: number;
}

function buildFallbackEventTupleKey(event: EventTableData): string {
    return `${event.parentNode ?? ""}|${event.laneId ?? ""}|${event.startTime ?? ""}|${event.endTime ?? ""}`;
}

function createRefPreviewHandler(
    ref: {current: (event: EventTableData, navigate?: boolean) => void},
): (event: EventTableData, navigate?: boolean) => void {
    return (event, navigate) => ref.current(event, navigate);
}

export default function EventTable({
    tableMode,
    viewAdjudicated = false,
    laneMap,
    currentLane,
    readStateFetch,
    restoreFiltered,
    isWidgetMode = false,
    columnSettings,
    onColumnSettingsChange,
    fillHeight = false,
}: EventTableProps) {
    const isAlarmTable = tableMode === "alarmtable";
    const isEventLog = tableMode === "eventlog";
    const isLaneLog = tableMode === "lanelog";
    const selectedRowId = useSelector(selectSelectedRowId);
    const adjudicatedEventId = useSelector(selectAdjudicatedEventId);
    const dashboardAcknowledgeNonce = useSelector(selectDashboardAcknowledgeNonce);
    const globalUnreadOnly = useSelector(selectDashboardUnreadOnly);
    const configuredNodes = useSelector(selectNodes);
    const [widgetUnreadOnly, setWidgetUnreadOnly] = useState(false);
    const unreadOnly = isWidgetMode ? widgetUnreadOnly : globalUnreadOnly;
    const effectiveUnreadOnly = isAlarmTable && unreadOnly;
    const lastHandledAckNonceRef = useRef(dashboardAcknowledgeNonce);
    const [ackStatusMessage, setAckStatusMessage] = useState("");
    const dispatch = useAppDispatch();
    const router = useRouter();
    const {activeViewKey, scopedHref} = useContext(DataSourceContext);
    const {language, t} = useLanguage();
    const locale = getIntlLocale(language);

    const [initialHydration] = useState(() => {
        if (!isEventLog || isWidgetMode) return null;
        const shouldRestore = restoreFiltered === true
            || (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("restore") === "1");
        if (!shouldRestore) return null;
        return getFilteredEventLogRestoreState(activeViewKey);
    });

    const defaultSortByTimeOnly = isLaneLog;
    const initialSortByTimeOnly = typeof initialHydration?.criteria?.sortByTimeOnly === "boolean"
        ? initialHydration.criteria.sortByTimeOnly
        : typeof initialHydration?.snapshot?.sortByTimeOnly === "boolean"
            ? initialHydration.snapshot.sortByTimeOnly
            : defaultSortByTimeOnly;
    const [sortByTimeOnly, setSortByTimeOnly] = useState(initialSortByTimeOnly);
    const supportsSortByTimeToggle = isAlarmTable || isEventLog || isLaneLog;
    const effectiveSortByTimeOnly = supportsSortByTimeToggle && sortByTimeOnly;
    const effectiveSortByTimeOnlyRef = useRef(effectiveSortByTimeOnly);
    effectiveSortByTimeOnlyRef.current = effectiveSortByTimeOnly;
    const [sortModel, setSortModel] = useState<GridSortModel>(() =>
        initialSortByTimeOnly ? [{field: "startTime", sort: "desc"}] : [{field: "status", sort: "asc"}],
    );
    const [timeWindowPreset, setTimeWindowPreset] = useState<AlarmTimeWindowPreset>("15d");
    const activeAlarmWindowMs = isAlarmTable
        ? ALARM_TIME_WINDOW_PRESET_MS[timeWindowPreset]
        : ACTIVE_ALARM_WINDOW_MS;
    const [unreadReconcileEpoch, setUnreadReconcileEpoch] = useState(0);
    const [scopedUnreadSummary, setScopedUnreadSummary] = useState<UnreadSummary>({
        count: 0,
        capped: false,
    });
    const [scopedUnreadReady, setScopedUnreadReady] = useState(false);

    const [restoredSnapshot, setRestoredSnapshot] = useState<CachedEventLogQuerySnapshot | null>(
        () => initialHydration?.snapshot ?? null,
    );
    const restoredSnapshotRef = useRef<CachedEventLogQuerySnapshot | null>(restoredSnapshot);
    restoredSnapshotRef.current = restoredSnapshot;
    const [savedBookmarks, setSavedBookmarks] = useState<SavedEventQueryBookmark[]>(
        () => (isEventLog ? loadSavedEventQueries() : []),
    );
    const [savedQueriesAnchorEl, setSavedQueriesAnchorEl] = useState<HTMLElement | null>(null);

    const stableLaneMap = useMemo(() => convertToMap(laneMap), [laneMap]);
    const [paginationModel, setPaginationModel] = useState(() => ({
        page: initialHydration?.snapshot?.page ?? 0,
        pageSize: PAGE_SIZE,
    }));
    const [columnVisibilityModel, setColumnVisibilityModel] = useState<GridColumnVisibilityModel>(() => ({
        adjudicatedIds: viewAdjudicated,
        adjudicationCode: viewAdjudicated,
        vehicleId: Boolean(initialHydration?.criteria.vehicleSearch),
        ...(columnSettings ? visibilityFromColumnSettings(columnSettings) : {}),
    }));
    const gridApiRef = useGridApiRef();
    const [syncedViewAdjudicated, setSyncedViewAdjudicated] = useState(viewAdjudicated);
    if (syncedViewAdjudicated !== viewAdjudicated) {
        setSyncedViewAdjudicated(viewAdjudicated);
        setColumnVisibilityModel(previous => ({
            ...previous,
            adjudicatedIds: viewAdjudicated,
            adjudicationCode: viewAdjudicated,
        }));
    }
    const [filterEpoch, setFilterEpoch] = useState(0);
    const [filter, setFilter] = useState<EventFilterGroup>(
        () => initialHydration?.criteria.filter ?? createEventFilterGroup(),
    );
    const [filterDialogOpen, setFilterDialogOpen] = useState(false);
    const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
    const [bulkSelectionError, setBulkSelectionError] = useState(false);
    const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
    const [allFilteredSelected, setAllFilteredSelected] = useState(false);
    const [allFilteredTotal, setAllFilteredTotal] = useState(0);
    const [allFilteredNeutronTotal, setAllFilteredNeutronTotal] = useState(0);
    const [excludedKeys, setExcludedKeys] = useState<Set<string>>(new Set());
    const [postSelectionKeys, setPostSelectionKeys] = useState<Set<string>>(new Set());

    const [syncedUnreadOnly, setSyncedUnreadOnly] = useState(effectiveUnreadOnly);
    if (syncedUnreadOnly !== effectiveUnreadOnly) {
        setSyncedUnreadOnly(effectiveUnreadOnly);
        if (paginationModel.page !== 0) {
            setPaginationModel(previous => ({...previous, page: 0}));
        }
        setFilterEpoch(previous => previous + 1);
        setSelectedKeys(new Set());
        setExcludedKeys(new Set());
        setPostSelectionKeys(new Set());
        setAllFilteredSelected(false);
        setAllFilteredTotal(0);
        setAllFilteredNeutronTotal(0);
    }

    const latestCutoffRef = useRef<string>(
        initialHydration?.snapshot?.latestCutoff
        ?? initialHydration?.snapshot?.pageLoadedTime
        ?? new Date().toISOString(),
    );
    // Stamp the REST snapshot upper bound when discovered lanes hydrate (or when filters
    // are re-applied), rather than at empty initial mount before MQTT subscriptions exist.
    const pageLoadedTime = useMemo(
        () => {
            const snap = restoredSnapshotRef.current;
            if (isEventLog && snap && stableLaneMap.size > 0) {
                latestCutoffRef.current = snap.latestCutoff || snap.pageLoadedTime;
                return snap.pageLoadedTime;
            }
            const now = new Date().toISOString();
            latestCutoffRef.current = now;
            return now;
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [stableLaneMap, filterEpoch, isEventLog],
    );
    const allFilteredCutoffRef = useRef<string | null>(null);
    const eventCacheRef = useRef<Map<string, EventTableData>>(new Map());
    const selectedKeysRef = useRef<Set<string>>(selectedKeys);
    const excludedKeysRef = useRef<Set<string>>(excludedKeys);
    const bulkDialogOpenRef = useRef<boolean>(bulkDialogOpen);
    const allFilteredSelectedRef = useRef<boolean>(allFilteredSelected);
    const remoteReconcileTimerRef = useRef<number | null>(null);
    const selectedRowIdRef = useRef(selectedRowId);
    const realtimeResolutionJobsRef = useRef<Set<{
        controller: AbortController;
        cancelledByCleanup: boolean;
        timeout: number;
    }>>(new Set());
    const failedBulkRef = useRef<EventTableData[]>([]);

    useEffect(() => {
        selectedRowIdRef.current = selectedRowId;
    }, [selectedRowId]);

    useEffect(() => {
        selectedKeysRef.current = selectedKeys;
    }, [selectedKeys]);

    useEffect(() => {
        excludedKeysRef.current = excludedKeys;
    }, [excludedKeys]);

    useEffect(() => {
        bulkDialogOpenRef.current = bulkDialogOpen;
    }, [bulkDialogOpen]);

    useEffect(() => {
        allFilteredSelectedRef.current = allFilteredSelected;
    }, [allFilteredSelected]);

    useEffect(() => {
        return () => {
            if (remoteReconcileTimerRef.current !== null) {
                window.clearTimeout(remoteReconcileTimerRef.current);
                remoteReconcileTimerRef.current = null;
            }
        };
    }, []);

    useEffect(() => {
        allFilteredCutoffRef.current = null;
        failedBulkRef.current = [];
    }, [syncedUnreadOnly]);

    const clearSelection = useCallback(() => {
        setSelectedKeys(new Set());
        setExcludedKeys(new Set());
        setPostSelectionKeys(new Set());
        setAllFilteredSelected(false);
        setAllFilteredTotal(0);
        setAllFilteredNeutronTotal(0);
        allFilteredCutoffRef.current = null;
        failedBulkRef.current = [];
    }, []);

    const cacheEventBounded = useCallback((key: string, event: EventTableData) => {
        cacheEventBoundedInMap(eventCacheRef.current, key, event, selectedKeysRef.current, excludedKeysRef.current);
    }, []);

    const {
        vehicleSearchInput,
        setVehicleSearchInput,
        vehicleSearchMatchMode,
        setVehicleSearchMatchMode,
        vehicleSearchWindow,
        setVehicleSearchWindow,
        submittedVehicleQuery,
        vehicleSearchResult,
        vehicleSearchLoading,
        vehicleSearchError,
        comparisonDialogState,
        setComparisonDialogState,
        uffOmniboxMatches,
        uffOmniboxStatus,
        eventLogUffViewerUuid,
        setEventLogUffViewerUuid,
        primaryEventLogNode,
        federatedNodesForSearch,
        hasFilterVehicleRule,
        activeVehicleQuery,
        isVehicleSearchMode,
        wantsVehicleIdColumn,
        vehicleFilteredRows,
        vehicleFilteredSummary,
        vehiclePageRows,
        activeVehicleStartTimeIso,
        handleVehicleSearchSubmit,
        handleVehicleSearchClear,
        applyVehicleSearchFromCriteria,
        bumpSubmittedVehicleNonce,
    } = useEventTableVehicleSearch({
        isEventLog,
        tableMode,
        currentLane,
        stableLaneMap,
        configuredNodes,
        activeViewKey,
        filter,
        filterEpoch,
        page: paginationModel.page,
        initialVehicleSearchCriteria: initialHydration?.criteria.vehicleSearch,
        initialVehicleSearchResult: initialHydration?.snapshot?.vehicleSearchResult,
        restoredSnapshotRef,
        setRestoredSnapshot,
        setPaginationModel,
        clearSelection,
        cacheEventBounded,
        vehicleIdColumnVisible: Boolean(columnVisibilityModel.vehicleId),
        setColumnVisibilityModel,
    });

    const nodeOptions = useMemo(
        () =>
            Array.from(
                new Set([
                    ...Array.from(stableLaneMap.values()).map(lane => lane.parentNode.name),
                    ...(federatedNodesForSearch ?? [])
                        .map((node: {name?: string}) => node?.name)
                        .filter((name: string | undefined): name is string => Boolean(name)),
                ]),
            ).sort(),
        [federatedNodesForSearch, stableLaneMap],
    );
    const laneOptions = useMemo(
        () => Array.from(new Set(Array.from(stableLaneMap.values()).map(lane => lane.laneName))).sort(),
        [stableLaneMap],
    );

    const customCodeNodes = useMemo(() => {
        if (!viewAdjudicated && !filterDialogOpen) return [];
        const unique = new Map<string, any>();
        for (const lane of stableLaneMap.values()) {
            const node = lane.parentNode as any;
            if (
                node?.id &&
                typeof node.getConnectedSystemsEndpoint === "function" &&
                typeof node.fetchDataStreamWithObservedProperty === "function" &&
                typeof node.createRealtimeObservationSource === "function"
            ) {
                unique.set(node.id, node);
            }
        }
        return Array.from(unique.values());
    }, [filterDialogOpen, stableLaneMap, viewAdjudicated]);
    const {codes: customAdjudicationCodes} = useCustomAdjudicationCodes(customCodeNodes, {mode: "union"});

    const formatAdjudicationCodeLabel = useCallback((code: number): string => {
        const builtIn = AdjudicationCodes.codes.find(entry => entry.code === code && entry.code > 0);
        if (builtIn) return t(`adjudicationCode.${builtIn.code}`);
        const custom = customAdjudicationCodes.find(entry => entry.code === code);
        if (custom) return t("customAdjudicationCodeLabel", {code: custom.code, label: custom.label});
        return t("customAdjudicationCodeLabel", {code, label: `${code}`});
    }, [customAdjudicationCodes, t]);

    const adjudicationCodeOptions = useMemo(() => [
        ...AdjudicationCodes.codes
            .filter(entry => entry.code > 0)
            .map(entry => ({
                value: String(entry.code),
                label: t(`adjudicationCode.${entry.code}`),
            })),
        ...customAdjudicationCodes.map(entry => ({
            value: String(entry.code),
            label: t("customAdjudicationCodeLabel", {code: entry.code, label: entry.label}),
        })),
    ], [customAdjudicationCodes, t]);

    const baseServerFilter = useMemo(() => getBaseServerFilter(tableMode), [tableMode]);

    const laneByDataStreamId = useMemo(() => {
        const index = new Map<string, LaneMapEntry>();
        for (const lane of stableLaneMap.values()) {
            for (const stream of lane.datastreams as any[]) {
                const streamId = stream?.properties?.id;
                if (typeof streamId === "string" && streamId.length > 0 && !index.has(streamId)) {
                    index.set(streamId, lane);
                }
            }
        }
        return index;
    }, [stableLaneMap]);

    const findLaneByDataStreamId = useCallback(
        (datastreamId: string): LaneMapEntry | undefined => laneByDataStreamId.get(datastreamId),
        [laneByDataStreamId],
    );

    const readStateNodes = useMemo(() => {
        if (!isAlarmTable) return [];
        const unique = new Map<string, any>();
        for (const lane of stableLaneMap.values()) {
            const node = lane.parentNode as any;
            if (node?.id && !unique.has(node.id)) {
                unique.set(node.id, node);
            }
        }
        return Array.from(unique.values());
    }, [isAlarmTable, stableLaneMap]);

    const {
        nodeStates,
        getLaneReadState,
        isEventRead,
        markEventsRead,
        pruneReadKeysForEvents,
        acknowledgeLanes,
    } = useDashboardAlarmReadState(readStateNodes, isAlarmTable, readStateFetch);

    const resolveEventNodeId = useCallback(
        (event: EventTableData): string | undefined =>
            findLaneByDataStreamId(event.dataStreamId)?.parentNode.id
            ?? stableLaneMap.get(event.laneId)?.parentNode.id,
        [findLaneByDataStreamId, stableLaneMap],
    );

    const isRowUnread = useCallback(
        (row: EventTableData): boolean => {
            if (!isAlarmTable) return false;
            if (row.status === "None" || (row.adjudicatedIds?.length ?? 0) > 0) return false;
            return !isEventRead(row, resolveEventNodeId(row));
        },
        [isAlarmTable, isEventRead, resolveEventNodeId],
    );

    const isEventReadRef = useRef(isEventRead);
    const markEventsReadRef = useRef(markEventsRead);
    const pruneReadKeysForEventsRef = useRef(pruneReadKeysForEvents);
    const isRowUnreadRef = useRef(isRowUnread);
    const activeAlarmWindowMsRef = useRef(activeAlarmWindowMs);
    const effectiveUnreadOnlyRef = useRef(effectiveUnreadOnly);
    isEventReadRef.current = isEventRead;
    markEventsReadRef.current = markEventsRead;
    pruneReadKeysForEventsRef.current = pruneReadKeysForEvents;
    isRowUnreadRef.current = isRowUnread;
    activeAlarmWindowMsRef.current = activeAlarmWindowMs;
    effectiveUnreadOnlyRef.current = effectiveUnreadOnly;

    const laneWatermarksSignature = useMemo(
        () => buildLaneWatermarksSignature(isAlarmTable, stableLaneMap, nodeStates),
        [isAlarmTable, nodeStates, stableLaneMap],
    );

    const laneWatermarksByKey = useMemo(
        () => parseLaneWatermarksByKey(laneWatermarksSignature),
        [laneWatermarksSignature],
    );

    const readKeysSignature = useMemo(
        () => buildReadKeysSignature(isAlarmTable, stableLaneMap, nodeStates),
        [isAlarmTable, nodeStates, stableLaneMap],
    );

    const baseQueryPlans = useMemo<QueryPlan[]>(
        () => buildBaseQueryPlans(stableLaneMap, tableMode, currentLane, filter, baseServerFilter),
        [stableLaneMap, tableMode, currentLane, filter, baseServerFilter],
    );

    const unreadScopePlanBundle = useMemo<{plans: QueryPlan[]; hasPositiveWatermark: boolean}>(
        () => buildUnreadScopePlanBundle(
            isAlarmTable,
            stableLaneMap,
            filter,
            baseServerFilter,
            laneWatermarksByKey,
            pageLoadedTime,
            activeAlarmWindowMs,
        ),
        [activeAlarmWindowMs, baseServerFilter, filter, isAlarmTable, laneWatermarksByKey, pageLoadedTime, stableLaneMap],
    );

    const postWatermarkReadKeysSummary = useMemo(
        () => buildPostWatermarkReadKeysSummary(
            isAlarmTable,
            stableLaneMap,
            filter,
            getLaneReadState,
            pageLoadedTime,
            activeAlarmWindowMs,
        ),
        [activeAlarmWindowMs, filter, getLaneReadState, isAlarmTable, pageLoadedTime, stableLaneMap],
    );

    const queryPlans = effectiveUnreadOnly ? unreadScopePlanBundle.plans : baseQueryPlans;

    const hasRS350Lane = useMemo(() => {
        for (const lane of stableLaneMap.values()) {
            if (tableMode === "lanelog" && (!currentLane || lane.laneName !== currentLane)) continue;
            if (lane.isRS350Backpack) return true;
        }
        return false;
    }, [stableLaneMap, tableMode, currentLane]);

    const pageQueryPlans = useMemo<QueryPlan[]>(
        () => buildPageQueryPlans(queryPlans, effectiveSortByTimeOnly, tableMode),
        [effectiveSortByTimeOnly, queryPlans, tableMode],
    );

    const bulkQueryPlans = useMemo<QueryPlan[]>(
        () => buildBulkQueryPlans(queryPlans),
        [queryPlans],
    );

    const bulkNeutronQueryPlans = useMemo<QueryPlan[]>(
        () => buildBulkNeutronQueryPlans(queryPlans),
        [queryPlans],
    );

    const filterPhenomenonTimeBounds = useMemo(
        () => extractFilterPhenomenonTimeBounds(filter),
        [filter],
    );

    const phenomenonTimeForCutoff = useCallback(
        (cutoff: string, plan?: QueryPlan): string | undefined =>
            computePhenomenonTimeForCutoff(cutoff, plan, tableMode, activeAlarmWindowMs, filterPhenomenonTimeBounds),
        [activeAlarmWindowMs, filterPhenomenonTimeBounds, tableMode],
    );

    const notificationServiceRef = useRef<NotificationService | null>(null);
    useEffect(() => {
        if (!notificationServiceRef.current) notificationServiceRef.current = new NotificationService();
        if ("serviceWorker" in navigator) {
            navigator.serviceWorker.ready.then(registration => notificationServiceRef.current?.init(registration));
        }
    }, []);

    const advanceSnapshotCutoff = useCallback((candidateTime?: string): string => {
        const nowIso = new Date().toISOString();
        let next = latestCutoffRef.current > nowIso ? latestCutoffRef.current : nowIso;
        if (candidateTime && candidateTime > next) {
            next = candidateTime;
        }
        latestCutoffRef.current = next;
        return next;
    }, []);

    const cancelRealtimeResolutionJobs = useCallback(() => {
        realtimeResolutionJobsRef.current.forEach(job => {
            job.cancelledByCleanup = true;
            window.clearTimeout(job.timeout);
            job.controller.abort();
        });
        realtimeResolutionJobsRef.current.clear();
    }, []);

    useEffect(() => () => cancelRealtimeResolutionJobs(), [cancelRealtimeResolutionJobs]);

    const sendNotification = useCallback(async (event: EventTableData, nodeId: string): Promise<void> => {
        if (event.status === "None" || !notificationServiceRef.current?.isReady()) return;
        try {
            await notificationServiceRef.current.showNotification(NotificationTemplates.newAlarm(event, {
                title: t("newAlarmTitle", {status: t(event.status === "Gamma & Neutron" ? "gammaAndNeutron" : event.status.toLowerCase())}),
                body: t("newAlarmBody", {lane: event.laneId, occupancyId: event.occupancyCount ?? ""}),
                viewAlarm: t("viewAlarm"),
                events: t("events"),
                dismiss: t("dismiss"),
            }, activeViewKey, nodeId));
        } catch (error) {
            console.error("Unable to show alarm notification", error);
        }
    }, [t, activeViewKey]);

    const eventFromObservation = useCallback((observation: any, lane: LaneMapEntry, live: boolean, cacheRow = true): EventTableData => {
        const event = createEventFromOccupancyObservation(observation, lane, !live);
        if (cacheRow) {
            cacheEventBounded(eventSelectionKey(event), event);
        }
        return event;
    }, [cacheEventBounded]);

    const fetchPlanRows = useCallback(async (
        plan: QueryPlan,
        limit: number,
        offset: number,
        cutoff = pageLoadedTime,
        signal?: AbortSignal,
        cacheRows = true,
    ) => {
        const effectiveCutoff = cutoff === pageLoadedTime && offset === 0 && limit <= PAGE_SIZE && latestCutoffRef.current > cutoff
            ? latestCutoffRef.current
            : cutoff;
        const phenomenonTime = phenomenonTimeForCutoff(effectiveCutoff, plan);
        const observationFilter = new ObservationFilter({
            dataStream: plan.datastreamIds,
            ...(phenomenonTime ? {phenomenonTime} : {}),
            resultTime: `../${effectiveCutoff}`,
            filter: plan.filter ? encodeURIComponent(plan.filter) : undefined,
            order: "desc",
        });
        const api: typeof Observations = await plan.node.getObservationsApi();
        const collection = await api.searchObservations(observationFilter, limit, offset);
        if (signal?.aborted) {
            throw new DOMException("Aborted", "AbortError");
        }
        const observations = await fetchCollectionDataWithSignal(collection, signal);
        return observations.flatMap((observation: any) => {
            const lane = findLaneByDataStreamId(observation.properties["datastream@id"]);
            return lane ? [eventFromObservation(observation, lane, false, cacheRows)] : [];
        });
    }, [eventFromObservation, findLaneByDataStreamId, pageLoadedTime, phenomenonTimeForCutoff]);

    const effectiveQueryPlans = useMemo<QueryPlan[]>(
        () => (isEventLog && isVehicleSearchMode ? [] : queryPlans),
        [isEventLog, isVehicleSearchMode, queryPlans],
    );
    const effectivePageQueryPlans = useMemo<QueryPlan[]>(
        () => (isEventLog && isVehicleSearchMode ? [] : pageQueryPlans),
        [isEventLog, isVehicleSearchMode, pageQueryPlans],
    );

    const recentLivePageZeroArrivalsRef = useRef<LivePageZeroArrivalEntry[]>([]);
    const recentlyAdjudicatedObsIdsRef = useRef<Map<string, number>>(new Map());
    const rowPassesLocalFiltersRef = useRef<(event: EventTableData, lane: LaneMapEntry) => boolean>(() => true);

    const pruneExpiredAdjudicatedObsIds = useCallback((nowMs: number) => {
        const map = recentlyAdjudicatedObsIdsRef.current;
        for (const [id, recordedAt] of map.entries()) {
            if (nowMs - recordedAt > RECENTLY_ADJUDICATED_TTL_MS) {
                map.delete(id);
            }
        }
        while (map.size > RECENTLY_ADJUDICATED_MAX_ENTRIES) {
            const oldestKey = map.keys().next().value;
            if (oldestKey === undefined) break;
            map.delete(oldestKey);
        }
    }, []);

    const recordRecentlyAdjudicatedObsIds = useCallback((obsIds: Iterable<string>) => {
        const nowMs = Date.now();
        pruneExpiredAdjudicatedObsIds(nowMs);
        const map = recentlyAdjudicatedObsIdsRef.current;
        for (const rawId of obsIds) {
            const id = rawId?.trim();
            if (!id) continue;
            map.delete(id);
            map.set(id, nowMs);
        }
        pruneExpiredAdjudicatedObsIds(nowMs);
    }, [pruneExpiredAdjudicatedObsIds]);

    const isRecentlyAdjudicatedObsId = useCallback((obsId: string | undefined, nowMs: number): boolean => {
        if (!obsId) return false;
        const recordedAt = recentlyAdjudicatedObsIdsRef.current.get(obsId);
        if (recordedAt === undefined) return false;
        if (nowMs - recordedAt > RECENTLY_ADJUDICATED_TTL_MS) {
            recentlyAdjudicatedObsIdsRef.current.delete(obsId);
            return false;
        }
        return true;
    }, []);

    const getPreservableLivePageZeroArrivals = useCallback((referenceStartedAtMs: number): EventTableData[] => {
        const nowMs = Date.now();
        pruneExpiredAdjudicatedObsIds(nowMs);
        const minArrivedAtMs = referenceStartedAtMs - LIVE_PAGE_ZERO_GRACE_MS;
        const preserved: EventTableData[] = [];
        for (const entry of recentLivePageZeroArrivalsRef.current) {
            if (entry.arrivedAtMs < minArrivedAtMs) continue;
            if (isRecentlyAdjudicatedObsId(entry.event.occupancyObsId, nowMs)) continue;
            if (!rowPassesLocalFiltersRef.current(entry.event, entry.lane)) continue;
            preserved.push(entry.event);
        }
        return preserved;
    }, [isRecentlyAdjudicatedObsId, pruneExpiredAdjudicatedObsIds]);

    const mergePageZeroRows = useCallback((
        fetchedRows: EventTableData[],
        fetchStartedAtMs: number,
    ): EventTableData[] => {
        const preservedLive = getPreservableLivePageZeroArrivals(fetchStartedAtMs);
        if (preservedLive.length === 0) {
            return fetchedRows;
        }
        const byObsId = new Set<string>();
        const byTuple = new Set<string>();
        for (const row of fetchedRows) {
            if (row.occupancyObsId) byObsId.add(row.occupancyObsId);
            byTuple.add(buildFallbackEventTupleKey(row));
        }
        const additions: EventTableData[] = [];
        for (const liveRow of preservedLive) {
            if (liveRow.occupancyObsId && byObsId.has(liveRow.occupancyObsId)) {
                continue;
            }
            const tupleKey = buildFallbackEventTupleKey(liveRow);
            if (byTuple.has(tupleKey)) {
                continue;
            }
            if (liveRow.occupancyObsId) byObsId.add(liveRow.occupancyObsId);
            byTuple.add(tupleKey);
            additions.push(liveRow);
        }
        if (additions.length === 0) {
            return fetchedRows;
        }
        const comparator = effectiveSortByTimeOnlyRef.current
            ? sortEventsByTimeDesc
            : sortEventsByAlarmPriority;
        return deduplicateEvents([...fetchedRows, ...additions])
            .sort(comparator)
            .slice(0, PAGE_SIZE);
    }, [getPreservableLivePageZeroArrivals]);

    const minLiveRowCountForFetch = useCallback((countStartedAtMs: number): number => {
        return getPreservableLivePageZeroArrivals(countStartedAtMs).length;
    }, [getPreservableLivePageZeroArrivals]);

    useEffect(() => {
        recentLivePageZeroArrivalsRef.current = [];
    }, [stableLaneMap, filter, timeWindowPreset, tableMode, currentLane]);

    const {
        rows,
        setRows,
        rowCount,
        setRowCount,
        loading,
        setLoading,
        countQueryError,
        pageQueryError,
        currentPageRef,
        getCachedBucketCounts,
        invalidatePrefetch,
        fetchPlanCount,
        refreshCounts,
        fetchPage,
    } = useAbortableEventQueries({
        queryPlans: effectiveQueryPlans,
        pageQueryPlans: effectivePageQueryPlans,
        page: paginationModel.page,
        pageSize: paginationModel.pageSize,
        pageLoadedTime,
        phenomenonTimeForCutoff,
        rowFilter: isRowUnread,
        sortComparator: effectiveSortByTimeOnly ? sortEventsByTimeDesc : sortEventsByAlarmPriority,
        extraFetchRows: effectiveUnreadOnly ? postWatermarkReadKeysSummary.totalEstimatedCount : 0,
        filterModeActive: effectiveUnreadOnly,
        disjointPriorityPlans: !hasRS350Lane && effectiveQueryPlans.length === 1 && effectivePageQueryPlans.length > 1,
        prewarmBucketCounts: !hasRS350Lane && effectiveQueryPlans.length === 1 && effectivePageQueryPlans.length > 1,
        prefetchNextPage: true,
        cachedSnapshot: isEventLog ? restoredSnapshot : null,
        mergePageZeroRows,
        minLiveRowCountForFetch,
        fetchPlanRows,
    });

    const rowsRef = useRef<EventTableData[]>(rows);
    rowsRef.current = rows;
    const loadingRef = useRef<boolean>(loading);
    loadingRef.current = loading;
    const postHydrationCatchUpRanKeyRef = useRef<string | null>(null);

    const replaceRealtimeEventIdentity = useCallback((original: EventTableData, resolved: EventTableData) => {
        if (!resolved.occupancyObsId || resolved === original) return;

        const originalKey = eventSelectionKey(original);
        const resolvedKey = eventSelectionKey(resolved);
        const originalTuple = buildFallbackEventTupleKey(original);
        recentLivePageZeroArrivalsRef.current = recentLivePageZeroArrivalsRef.current.map(entry =>
            entry.event === original || buildFallbackEventTupleKey(entry.event) === originalTuple
                ? {...entry, event: resolved}
                : entry,
        );
        if (eventCacheRef.current.get(originalKey) === original)
            eventCacheRef.current.delete(originalKey);
        cacheEventBounded(resolvedKey, resolved);
        setRows(previous => deduplicateEvents(previous.map(row => row === original ? resolved : row)));

        const replaceKey = (previous: Set<string>) => {
            if (!previous.has(originalKey)) return previous;
            const next = new Set(previous);
            next.delete(originalKey);
            next.add(resolvedKey);
            return next;
        };
        setSelectedKeys(replaceKey);
        setExcludedKeys(replaceKey);
        setPostSelectionKeys(replaceKey);

        if (selectedRowIdRef.current === original.id) {
            dispatch(setEventPreview({isOpen: true, eventData: resolved}));
            dispatch(setSelectedEvent(resolved));
        }

        if (isAlarmTable && isEventReadRef.current(original, resolveEventNodeId(original))) {
            markEventsReadRef.current([resolved], resolveEventNodeId);
        }
    }, [cacheEventBounded, dispatch, isAlarmTable, resolveEventNodeId, setRows]);

    const adjudicationSyncNodes = useMemo(() => {
        const byKey = new Map<string, LaneMapEntry["parentNode"]>();
        for (const lane of stableLaneMap.values()) {
            const node = lane.parentNode;
            if (!node) continue;
            const key = node.id || `${node.address}:${node.port}`;
            if (!byKey.has(key)) {
                byKey.set(key, node);
            }
        }
        return Array.from(byKey.values());
    }, [stableLaneMap]);

    const scheduleRemoteAdjudicationReconcile = useCallback(() => {
        if (!isAlarmTable) return;
        if (remoteReconcileTimerRef.current !== null) {
            window.clearTimeout(remoteReconcileTimerRef.current);
        }
        remoteReconcileTimerRef.current = window.setTimeout(() => {
            remoteReconcileTimerRef.current = null;
            invalidatePrefetch();
            const cutoff = advanceSnapshotCutoff();
            setUnreadReconcileEpoch(previous => previous + 1);
            void refreshCounts(cutoff);
            if (
                !bulkDialogOpenRef.current
                && !allFilteredSelectedRef.current
                && selectedKeysRef.current.size === 0
            ) {
                void fetchPage(currentPageRef.current, cutoff);
            }
        }, 350);
    }, [advanceSnapshotCutoff, currentPageRef, fetchPage, invalidatePrefetch, isAlarmTable, refreshCounts]);

    const {scopedLaneNames, scopedLaneUids} = useMemo(() => {
        const names = new Set<string>();
        const uids = new Set<string>();
        for (const lane of stableLaneMap.values()) {
            if (lane.laneName) {
                names.add(lane.laneName.trim());
            }
            const uid = lane.laneSystem?.properties?.properties?.uid;
            if (typeof uid === "string" && uid.trim()) {
                uids.add(uid.trim());
            }
        }
        return {scopedLaneNames: names, scopedLaneUids: uids};
    }, [stableLaneMap]);

    const isVisibleOccupancyObsId = useCallback(
        (obsId: string): boolean => rowsRef.current.some(row => row.occupancyObsId === obsId),
        [],
    );

    const handleRemoteAdjudicationsReceived = useCallback((occupancyObsIds: Set<string>) => {
        if (!isAlarmTable || occupancyObsIds.size === 0) return;
        recordRecentlyAdjudicatedObsIds(occupancyObsIds);
        recentLivePageZeroArrivalsRef.current = recentLivePageZeroArrivalsRef.current.filter(
            entry => !(entry.event.occupancyObsId && occupancyObsIds.has(entry.event.occupancyObsId)),
        );
        for (const obsId of occupancyObsIds) {
            dispatch(dismissAlarmBannerEvent(obsId));
        }
        const matchedRows = rowsRef.current.filter(
            row => Boolean(row.occupancyObsId && occupancyObsIds.has(row.occupancyObsId)),
        );
        if (matchedRows.length === 0) return;
        const removedSelectionKeys = new Set(matchedRows.map(eventSelectionKey));
        setRows(previous => {
            const next = previous.filter(
                row => !(row.occupancyObsId && occupancyObsIds.has(row.occupancyObsId)),
            );
            return next.length !== previous.length ? next : previous;
        });
        setRowCount(previous => Math.max(0, previous - matchedRows.length));
        const pruneKeys = (previous: Set<string>) => {
            let changed = false;
            for (const key of removedSelectionKeys) {
                if (previous.has(key)) {
                    changed = true;
                    break;
                }
            }
            if (!changed) return previous;
            const next = new Set(previous);
            for (const key of removedSelectionKeys) {
                next.delete(key);
            }
            return next;
        };
        setSelectedKeys(pruneKeys);
        setExcludedKeys(pruneKeys);
        setPostSelectionKeys(pruneKeys);
        for (const key of removedSelectionKeys) {
            eventCacheRef.current.delete(key);
        }
    }, [dispatch, isAlarmTable, recordRecentlyAdjudicatedObsIds, setRowCount, setRows]);

    useAdjudicationSync({
        enabled: isAlarmTable && stableLaneMap.size > 0,
        nodes: adjudicationSyncNodes,
        scopedLaneNames,
        scopedLaneUids,
        isVisibleOccupancyObsId,
        onAdjudicationsReceived: handleRemoteAdjudicationsReceived,
        onFullReconcileNeeded: scheduleRemoteAdjudicationReconcile,
    });

    const resolveIdentityAndNotify = useCallback((event: EventTableData, lane: LaneMapEntry) => {
        if (event.status === "None" || (event.adjudicatedIds?.length ?? 0) > 0) return;

        // Alarm delivery is immediate. Until the durable observation exists,
        // the honest action opens Events; a successful resolution replaces
        // this notification with the direct Event Details action.
        const fallbackDelivery = sendNotification(event, lane.parentNode.id);

        const controller = new AbortController();
        const job = {
            controller,
            cancelledByCleanup: false,
            timeout: window.setTimeout(() => controller.abort(), REALTIME_ID_RESOLUTION_TIMEOUT_MS),
        };
        realtimeResolutionJobsRef.current.add(job);

        void resolveRealtimeEventForNotification(event, lane, controller.signal)
            .then(async resolved => {
                if (job.cancelledByCleanup) return;
                if (!resolved.occupancyObsId || resolved === event) return;
                if (isAlarmTable && (resolved.adjudicatedIds?.length ?? 0) > 0) {
                    const originalKey = eventSelectionKey(event);
                    const resolvedKey = eventSelectionKey(resolved);
                    const originalTuple = buildFallbackEventTupleKey(event);
                    if (resolved.occupancyObsId) {
                        recordRecentlyAdjudicatedObsIds([resolved.occupancyObsId]);
                    }
                    recentLivePageZeroArrivalsRef.current = recentLivePageZeroArrivalsRef.current.filter(
                        entry => entry.event !== event
                            && entry.event.id !== event.id
                            && entry.event.occupancyObsId !== resolved.occupancyObsId
                            && buildFallbackEventTupleKey(entry.event) !== originalTuple,
                    );
                    eventCacheRef.current.delete(originalKey);
                    eventCacheRef.current.delete(resolvedKey);
                    const presentInRows = rowsRef.current.some(
                        row => row === event
                            || row.id === event.id
                            || row.occupancyObsId === resolved.occupancyObsId,
                    );
                    if (presentInRows) {
                        setRows(previous => {
                            const next = previous.filter(
                                row => row !== event
                                    && row.id !== event.id
                                    && row.occupancyObsId !== resolved.occupancyObsId,
                            );
                            return next.length !== previous.length ? next : previous;
                        });
                        setRowCount(previous => Math.max(0, previous - 1));
                    }
                    const pruneKeys = (previous: Set<string>) => {
                        if (!previous.has(originalKey) && !previous.has(resolvedKey)) return previous;
                        const next = new Set(previous);
                        next.delete(originalKey);
                        next.delete(resolvedKey);
                        return next;
                    };
                    setSelectedKeys(pruneKeys);
                    setExcludedKeys(pruneKeys);
                    setPostSelectionKeys(pruneKeys);
                    dispatch(dismissAlarmBannerEvent(resolved.occupancyObsId));
                    dispatch(dismissAlarmBannerEvent(String(event.id)));
                    scheduleRemoteAdjudicationReconcile();
                    return;
                }
                replaceRealtimeEventIdentity(event, resolved);
                if ((resolved.adjudicatedIds?.length ?? 0) > 0) return;
                await fallbackDelivery;
                if (job.cancelledByCleanup) return;
                await sendNotification(resolved, lane.parentNode.id);
            })
            .catch(error => {
                if (job.cancelledByCleanup) return;
                console.error("Unable to resolve realtime event identity before notification", error);
            })
            .finally(() => {
                window.clearTimeout(job.timeout);
                realtimeResolutionJobsRef.current.delete(job);
            });
    }, [dispatch, isAlarmTable, recordRecentlyAdjudicatedObsIds, replaceRealtimeEventIdentity, scheduleRemoteAdjudicationReconcile, sendNotification, setRowCount, setRows]);

    const rowPassesLocalFilters = useCallback((event: EventTableData, lane: LaneMapEntry): boolean => {
        if (tableMode === "alarmtable") {
            if (event.status === "None" || event.adjudicatedIds?.length > 0) return false;
            const endTimeMs = Date.parse(event.endTime || event.startTime);
            const cutoffMs = Date.parse(latestCutoffRef.current);
            if (
                Number.isFinite(endTimeMs)
                && Number.isFinite(cutoffMs)
                && endTimeMs < cutoffMs - activeAlarmWindowMsRef.current
            ) {
                return false;
            }
            if (effectiveUnreadOnlyRef.current && isEventReadRef.current(event, lane.parentNode.id)) {
                return false;
            }
        }
        if (tableMode === "lanelog" && currentLane && event.laneId !== currentLane) return false;
        return eventMatchesFilter(filter, event, {
            nodeId: lane.parentNode.id,
            nodeName: lane.parentNode.name,
            laneId: lane.laneName,
        });
    }, [tableMode, currentLane, filter]);
    rowPassesLocalFiltersRef.current = rowPassesLocalFilters;

    useEffect(() => {
        if (stableLaneMap.size === 0) return;
        let active = true;
        const subscriptions: Array<{
            source: any;
            handler: RealtimeEventHandler;
            lease: SharedConnectionLease;
        }> = [];
        for (const lane of stableLaneMap.values()) {
            if (tableMode === "lanelog" && (!currentLane || lane.laneName !== currentLane)) continue;
            const occupancyStream: typeof DataStream = lane.findDataStreamByObsProperty(OCCUPANCY_PILLAR_DEF);
            if (!occupancyStream) continue;
            const source = findRealtimeDataSourceForStream(lane, occupancyStream);
            if (!source) continue;
            const handleMessage = (message: any) => {
                if (!active) return;
                try {
                    const event = eventFromObservation(message.values?.[0]?.data || message, lane, true);
                    event.setDataStreamId(occupancyStream.properties.id);
                    event.setRPMSystemId(occupancyStream.properties["system@id"]);
                    advanceSnapshotCutoff(event.endTime);
                    resolveIdentityAndNotify(event, lane);
                    const isLiveAlarm = isAlarmTable
                        && event.status !== "None"
                        && !event.adjudicatedIds?.length
                        && !isEventReadRef.current(event, lane.parentNode.id);
                    if (isLiveAlarm) {
                        const eventMs = parseAlarmTimestampMs(event);
                        const cutoffMs = Date.parse(latestCutoffRef.current);
                        const inActiveWindow = eventMs === null
                            || !Number.isFinite(cutoffMs)
                            || eventMs >= cutoffMs - activeAlarmWindowMsRef.current;
                        const matchesFilter = eventMatchesFilter(filter, event, {
                            nodeId: lane.parentNode.id,
                            nodeName: lane.parentNode.name,
                            laneId: lane.laneName,
                        });
                        if (inActiveWindow && matchesFilter) {
                            setScopedUnreadSummary(previous => (
                                previous.capped ? previous : {count: previous.count + 1, capped: false}
                            ));
                        }
                    }
                    if (!rowPassesLocalFilters(event, lane)) return;
                    const arrivedAtMs = Date.now();
                    const tupleKey = buildFallbackEventTupleKey(event);
                    const nextArrivals = recentLivePageZeroArrivalsRef.current.filter(
                        entry =>
                            !(event.occupancyObsId && entry.event.occupancyObsId === event.occupancyObsId)
                            && buildFallbackEventTupleKey(entry.event) !== tupleKey,
                    );
                    nextArrivals.unshift({event, lane, arrivedAtMs});
                    if (nextArrivals.length > LIVE_PAGE_ZERO_MAX_ENTRIES) {
                        nextArrivals.length = LIVE_PAGE_ZERO_MAX_ENTRIES;
                    }
                    recentLivePageZeroArrivalsRef.current = nextArrivals;
                    // Historical pages (page >= 1) use the immutable pageLoadedTime snapshot cutoff;
                    // do not abort in-flight historical prefetches on live MQTT arrivals.
                    if (allFilteredCutoffRef.current && event.status !== "None" && !event.adjudicatedIds?.length) {
                        setPostSelectionKeys(previous => new Set(previous).add(eventSelectionKey(event)));
                    }
                    setRowCount(previous => previous + 1);
                    if (currentPageRef.current !== 0) return;
                    setRows(previous => deduplicateEvents([event, ...previous])
                        .sort(effectiveSortByTimeOnlyRef.current ? sortEventsByTimeDesc : sortEventsByAlarmPriority)
                        .slice(0, PAGE_SIZE));
                } catch (error) {
                    console.error("Error processing live occupancy event", error);
                }
            };
            source.subscribe(handleMessage, [EventType.DATA]);
            const lease = acquireSharedConnection(source);
            subscriptions.push({source, handler: handleMessage, lease});
            void lease.ready.catch((error) => {
                console.error("Error connecting occupancy source", error);
            });
        }
        return () => {
            active = false;
            cancelRealtimeResolutionJobs();
            subscriptions.forEach(({source, handler, lease}) => {
                removeRealtimeEventSubscription(source, handler);
                void lease.release().catch((error) => {
                    console.error("Error disconnecting occupancy source", error);
                });
            });
        };
    }, [
        stableLaneMap,
        eventFromObservation,
        rowPassesLocalFilters,
        resolveIdentityAndNotify,
        cancelRealtimeResolutionJobs,
        advanceSnapshotCutoff,
        currentPageRef,
        filter,
        isAlarmTable,
        tableMode,
        currentLane,
        setRowCount,
        setRows,
    ]);

    useEffect(() => {
        if (!adjudicatedEventId || tableMode !== "alarmtable") return;
        const adjudicatedKey = String(adjudicatedEventId);
        const obsIdsToRecord: string[] = [adjudicatedKey];
        const adjudicatedEvents: EventTableData[] = [];
        const seenAdjudicated = new Set<string>();
        const collectAdjudicated = (evt: EventTableData) => {
            const key = `${evt.laneId}|${evt.occupancyObsId ?? evt.id}`;
            if (!seenAdjudicated.has(key)) {
                seenAdjudicated.add(key);
                adjudicatedEvents.push(evt);
            }
        };
        for (const row of rowsRef.current) {
            if (row.id === adjudicatedEventId || row.occupancyObsId === adjudicatedKey) {
                if (row.occupancyObsId) obsIdsToRecord.push(row.occupancyObsId);
                collectAdjudicated(row);
            }
        }
        for (const entry of recentLivePageZeroArrivalsRef.current) {
            if (entry.event.id === adjudicatedEventId || entry.event.occupancyObsId === adjudicatedKey) {
                if (entry.event.occupancyObsId) obsIdsToRecord.push(entry.event.occupancyObsId);
                collectAdjudicated(entry.event);
            }
        }
        if (adjudicatedEvents.length > 0) {
            pruneReadKeysForEventsRef.current(adjudicatedEvents, resolveEventNodeId);
        }
        recordRecentlyAdjudicatedObsIds(obsIdsToRecord);
        const obsIdSet = new Set(obsIdsToRecord);
        recentLivePageZeroArrivalsRef.current = recentLivePageZeroArrivalsRef.current.filter(
            entry =>
                entry.event.id !== adjudicatedEventId
                && !(entry.event.occupancyObsId && obsIdSet.has(entry.event.occupancyObsId)),
        );
        invalidatePrefetch();
        setRows(previous => previous.filter(
            row => row.id !== adjudicatedEventId && row.occupancyObsId !== adjudicatedKey,
        ));
        setRowCount(previous => Math.max(0, previous - 1));
        setUnreadReconcileEpoch(previous => previous + 1);
        dispatch(dismissAlarmBannerEvent(adjudicatedKey));
        dispatch(setAdjudicatedEventId(null));
        const cutoff = advanceSnapshotCutoff();
        void refreshCounts(cutoff);
        void fetchPage(currentPageRef.current, cutoff);
    }, [adjudicatedEventId, tableMode, dispatch, advanceSnapshotCutoff, invalidatePrefetch, recordRecentlyAdjudicatedObsIds, refreshCounts, fetchPage, currentPageRef, setRowCount, setRows]);

    useEffect(() => {
        if (stableLaneMap.size === 0) return;
        const reconcileAfterReconnect = (evt?: Event) => {
            const resetForSandbox =
                evt instanceof CustomEvent && Boolean(evt.detail?.resetForSandboxInjection);
            invalidatePrefetch();
            if (resetForSandbox) {
                recentLivePageZeroArrivalsRef.current = [];
                restoredSnapshotRef.current = null;
                setRestoredSnapshot(null);
                if (currentPageRef.current !== 0) {
                    setPaginationModel(previous => ({...previous, page: 0}));
                }
            }
            const cutoff = advanceSnapshotCutoff();
            setUnreadReconcileEpoch(previous => previous + 1);
            void refreshCounts(cutoff);
            if (resetForSandbox || currentPageRef.current === 0) {
                void fetchPage(0, cutoff);
            }
        };
        window.addEventListener("online", reconcileAfterReconnect);
        window.addEventListener("oscar:sandbox-events-mutated", reconcileAfterReconnect);
        return () => {
            window.removeEventListener("online", reconcileAfterReconnect);
            window.removeEventListener("oscar:sandbox-events-mutated", reconcileAfterReconnect);
        };
    }, [stableLaneMap.size, advanceSnapshotCutoff, invalidatePrefetch, refreshCounts, fetchPage, currentPageRef]);

    // ORNL/oscar#338: One-shot, zero-count silent Page-0 hot-PG delta probe after
    // initial hydration or scoped view switch settles. Recovers any unadjudicated
    // alarm whose MQTT ObsEvent fired during navigation before PostGIS committed
    // its batch, without issuing /observations/count calls, mutating cutoffs on
    // no-op loads, or disturbing Next-page prefetches.
    useEffect(() => {
        if (
            !isAlarmTable
            || stableLaneMap.size === 0
            || effectiveQueryPlans.length === 0
            || paginationModel.page !== 0
            || loading
            || pageQueryError
        ) {
            return;
        }
        const catchUpKey = `${pageLoadedTime}|${filterEpoch}|${activeViewKey ?? ""}|${effectiveUnreadOnly ? "u" : "a"}`;
        if (postHydrationCatchUpRanKeyRef.current === catchUpKey) {
            return;
        }
        const loadedAtMs = Date.parse(pageLoadedTime);
        if (
            Number.isFinite(loadedAtMs)
            && filterPhenomenonTimeBounds?.maxMs !== undefined
            && filterPhenomenonTimeBounds.maxMs < loadedAtMs - POST_HYDRATION_CATCHUP_LOOKBACK_MS
        ) {
            postHydrationCatchUpRanKeyRef.current = catchUpKey;
            return;
        }

        let cancelled = false;
        const controller = new AbortController();
        const timer = window.setTimeout(() => {
            if (cancelled) return;
            postHydrationCatchUpRanKeyRef.current = catchUpKey;
            if (
                currentPageRef.current !== 0
                || loadingRef.current
                || bulkDialogOpenRef.current
                || allFilteredSelectedRef.current
                || selectedKeysRef.current.size > 0
            ) {
                return;
            }

            const nowIso = new Date().toISOString();
            const probeCutoff = latestCutoffRef.current > nowIso ? latestCutoffRef.current : nowIso;
            const probeCutoffMs = Date.parse(probeCutoff);
            const baseLowerMs = Number.isFinite(loadedAtMs)
                ? loadedAtMs - POST_HYDRATION_CATCHUP_LOOKBACK_MS
                : probeCutoffMs - POST_HYDRATION_CATCHUP_LOOKBACK_MS;
            const windowLowerMs = Number.isFinite(probeCutoffMs)
                ? probeCutoffMs - activeAlarmWindowMsRef.current
                : baseLowerMs;
            const lowerMs = Math.max(
                baseLowerMs,
                windowLowerMs,
                filterPhenomenonTimeBounds?.minMs ?? Number.NEGATIVE_INFINITY,
            );
            const upperMs = filterPhenomenonTimeBounds?.maxMs !== undefined
                ? Math.min(probeCutoffMs, filterPhenomenonTimeBounds.maxMs)
                : probeCutoffMs;
            if (!Number.isFinite(lowerMs) || !Number.isFinite(upperMs) || lowerMs > upperMs) {
                return;
            }
            const probePhenomenonTime = `${new Date(lowerMs).toISOString()}/${new Date(upperMs).toISOString()}`;

            void (async () => {
                try {
                    const perPlanResults = await Promise.all(
                        effectiveQueryPlans.map(async plan => {
                            let effectiveLowerMs = lowerMs;
                            if (plan.minTimestampMs !== undefined && Number.isFinite(plan.minTimestampMs) && plan.minTimestampMs > effectiveLowerMs) {
                                effectiveLowerMs = plan.minTimestampMs;
                            }
                            if (effectiveLowerMs > upperMs) {
                                return [] as EventTableData[];
                            }
                            const planPhenomenonTime = effectiveLowerMs === lowerMs
                                ? probePhenomenonTime
                                : `${new Date(effectiveLowerMs).toISOString()}/${new Date(upperMs).toISOString()}`;
                            const obsFilter = new ObservationFilter({
                                dataStream: plan.datastreamIds,
                                phenomenonTime: planPhenomenonTime,
                                resultTime: `../${probeCutoff}`,
                                filter: plan.filter ? encodeURIComponent(plan.filter) : undefined,
                                order: "desc",
                            });
                            const api: typeof Observations = await plan.node.getObservationsApi();
                            const collection = await api.searchObservations(obsFilter, PAGE_SIZE, 0);
                            if (cancelled || controller.signal.aborted) {
                                return [] as EventTableData[];
                            }
                            const observations = await fetchCollectionDataWithSignal(collection, controller.signal);
                            return observations.flatMap((observation: any) => {
                                const lane = findLaneByDataStreamId(observation.properties["datastream@id"]);
                                return lane ? [eventFromObservation(observation, lane, false, true)] : [];
                            });
                        }),
                    );
                    if (
                        cancelled
                        || controller.signal.aborted
                        || currentPageRef.current !== 0
                        || loadingRef.current
                        || bulkDialogOpenRef.current
                        || allFilteredSelectedRef.current
                        || selectedKeysRef.current.size > 0
                    ) {
                        return;
                    }
                    const nowMs = Date.now();
                    pruneExpiredAdjudicatedObsIds(nowMs);
                    const existingRows = rowsRef.current;
                    const existingObsIds = new Set<string>();
                    const existingTuples = new Set<string>();
                    for (const row of existingRows) {
                        if (row.occupancyObsId) existingObsIds.add(row.occupancyObsId);
                        existingTuples.add(buildFallbackEventTupleKey(row));
                    }
                    const comparator = effectiveSortByTimeOnlyRef.current
                        ? sortEventsByTimeDesc
                        : sortEventsByAlarmPriority;
                    const tailRow = existingRows.length >= PAGE_SIZE
                        ? existingRows[PAGE_SIZE - 1]
                        : null;

                    const missed: Array<{event: EventTableData; lane: LaneMapEntry}> = [];
                    const seenObsIds = new Set(existingObsIds);
                    const seenTuples = new Set(existingTuples);
                    for (const candidate of perPlanResults.flat()) {
                        if (candidate.occupancyObsId && seenObsIds.has(candidate.occupancyObsId)) continue;
                        const tupleKey = buildFallbackEventTupleKey(candidate);
                        if (seenTuples.has(tupleKey)) continue;
                        if (isRecentlyAdjudicatedObsId(candidate.occupancyObsId, nowMs)) continue;
                        const lane = findLaneByDataStreamId(candidate.dataStreamId)
                            ?? stableLaneMap.get(candidate.laneId);
                        if (!lane || !rowPassesLocalFiltersRef.current(candidate, lane)) continue;
                        if (effectiveUnreadOnlyRef.current && !isRowUnreadRef.current(candidate)) continue;
                        if (tailRow && comparator(candidate, tailRow) >= 0) continue;
                        if (candidate.occupancyObsId) seenObsIds.add(candidate.occupancyObsId);
                        seenTuples.add(tupleKey);
                        missed.push({event: candidate, lane});
                    }

                    if (missed.length === 0) {
                        return;
                    }

                    advanceSnapshotCutoff(probeCutoff);
                    const arrivedAtMs = Date.now();
                    const nextArrivals = [...recentLivePageZeroArrivalsRef.current];
                    let unreadAdditions = 0;
                    for (const {event: ev, lane} of missed) {
                        const tupleKey = buildFallbackEventTupleKey(ev);
                        const filteredArrivals = nextArrivals.filter(
                            entry =>
                                !(ev.occupancyObsId && entry.event.occupancyObsId === ev.occupancyObsId)
                                && buildFallbackEventTupleKey(entry.event) !== tupleKey,
                        );
                        nextArrivals.length = 0;
                        nextArrivals.push({event: ev, lane, arrivedAtMs}, ...filteredArrivals);
                        if (
                            ev.status !== "None"
                            && !ev.adjudicatedIds?.length
                            && !isEventReadRef.current(ev, lane.parentNode.id)
                        ) {
                            const eventMs = parseAlarmTimestampMs(ev);
                            const cutoffMs = Date.parse(latestCutoffRef.current);
                            const inActiveWindow = eventMs === null
                                || !Number.isFinite(cutoffMs)
                                || eventMs >= cutoffMs - activeAlarmWindowMsRef.current;
                            const matchesFilter = eventMatchesFilter(filter, ev, {
                                nodeId: lane.parentNode.id,
                                nodeName: lane.parentNode.name,
                                laneId: lane.laneName,
                            });
                            if (inActiveWindow && matchesFilter) {
                                unreadAdditions += 1;
                            }
                        }
                    }
                    if (nextArrivals.length > LIVE_PAGE_ZERO_MAX_ENTRIES) {
                        nextArrivals.length = LIVE_PAGE_ZERO_MAX_ENTRIES;
                    }
                    recentLivePageZeroArrivalsRef.current = nextArrivals;

                    const missedEvents = missed.map(item => item.event);
                    setRows(previous => deduplicateEvents([...missedEvents, ...previous])
                        .sort(comparator)
                        .slice(0, PAGE_SIZE));
                    setRowCount(previous => previous + missedEvents.length);
                    if (unreadAdditions > 0) {
                        setScopedUnreadSummary(previous => (
                            previous.capped ? previous : {count: previous.count + unreadAdditions, capped: false}
                        ));
                    }
                } catch (error) {
                    if (!cancelled && !controller.signal.aborted && !isAbortRequestError(error)) {
                        console.warn("Post-hydration Page-0 catch-up probe failed", error);
                    }
                }
            })();
        }, POST_HYDRATION_CATCHUP_DELAY_MS);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [
        isAlarmTable,
        stableLaneMap,
        effectiveQueryPlans,
        paginationModel.page,
        loading,
        pageQueryError,
        pageLoadedTime,
        filterEpoch,
        activeViewKey,
        effectiveUnreadOnly,
        filterPhenomenonTimeBounds,
        filter,
        currentPageRef,
        advanceSnapshotCutoff,
        findLaneByDataStreamId,
        eventFromObservation,
        pruneExpiredAdjudicatedObsIds,
        isRecentlyAdjudicatedObsId,
        setRows,
        setRowCount,
    ]);

    const applyFilter = (next: EventFilterGroup) => {
        restoredSnapshotRef.current = null;
        setRestoredSnapshot(null);
        if (isEventLog && countEventFilterRules(next) === 0 && !submittedVehicleQuery) {
            clearFilteredEventLogSnapshot(activeViewKey);
        }
        setFilter(next);
        setFilterDialogOpen(false);
        setPaginationModel(previous => ({...previous, page: 0}));
        setFilterEpoch(previous => previous + 1);
        clearSelection();
    };

    const handleSelectTimeWindowPreset = useCallback((nextPreset: AlarmTimeWindowPreset) => {
        if (nextPreset === timeWindowPreset) return;
        setTimeWindowPreset(nextPreset);
        setPaginationModel(previous => (previous.page === 0 ? previous : {...previous, page: 0}));
        setFilterEpoch(previous => previous + 1);
        clearSelection();
    }, [clearSelection, timeWindowPreset]);

    const handleToggleUnreadOnly = useCallback(() => {
        if (isWidgetMode) {
            setWidgetUnreadOnly(previous => !previous);
            return;
        }
        dispatch(toggleDashboardUnreadOnly());
    }, [dispatch, isWidgetMode]);

    const applySortMode = useCallback((next: boolean) => {
        if (next === sortByTimeOnly) return;
        restoredSnapshotRef.current = null;
        setRestoredSnapshot(null);
        setSortByTimeOnly(next);
        setSortModel(next ? [{field: "startTime", sort: "desc"}] : [{field: "status", sort: "asc"}]);
        setPaginationModel(previous => (previous.page === 0 ? previous : {...previous, page: 0}));
        if (latestCutoffRef.current > pageLoadedTime) {
            setFilterEpoch(previous => previous + 1);
        }
        setAckStatusMessage(
            next
                ? t(isAlarmTable ? "dashboardSortedByTimeAnnouncement" : "eventsSortedByTimeAnnouncement")
                : t(isAlarmTable ? "dashboardSortedByPriorityAnnouncement" : "eventsSortedByPriorityAnnouncement"),
        );
    }, [isAlarmTable, pageLoadedTime, sortByTimeOnly, t]);

    const handleToggleSortByTimeOnly = useCallback(() => {
        applySortMode(!sortByTimeOnly);
    }, [applySortMode, sortByTimeOnly]);

    const handleSelectSortByPriority = useCallback(() => {
        applySortMode(false);
    }, [applySortMode]);

    const timeWindowOptions = useMemo<ToolbarTimeWindowOption[]>(
        () => [
            {value: "15m", label: t("timeWindow15m")},
            {value: "1h", label: t("timeWindow1h")},
            {value: "24h", label: t("timeWindow24h")},
            {value: "15d", label: t("timeWindow15d")},
        ],
        [t],
    );

    const visibleOcrLanes = useMemo<LaneMapEntry[]>(() => {
        if (!wantsVehicleIdColumn) return [];
        const result: LaneMapEntry[] = [];
        for (const lane of stableLaneMap.values()) {
            if (tableMode === "lanelog" && (!currentLane || lane.laneName !== currentLane)) continue;
            result.push(lane);
        }
        return result;
    }, [currentLane, stableLaneMap, tableMode, wantsVehicleIdColumn]);

    const ocrWindowStartIso = useMemo(
        () => computeOcrWindowStartIso(wantsVehicleIdColumn, rows, pageLoadedTime),
        [pageLoadedTime, rows, wantsVehicleIdColumn],
    );

    const ocrWindowEndIso = useMemo(
        () => computeOcrWindowEndIso(wantsVehicleIdColumn, paginationModel.page, rows),
        [paginationModel.page, rows, wantsVehicleIdColumn],
    );

    const {ocrByObsId, adjudicatedVehicleIdByObsId} = useVehicleOcrMap({
        enabled: wantsVehicleIdColumn && !isVehicleSearchMode,
        lanes: visibleOcrLanes,
        windowStartIso: ocrWindowStartIso,
        windowEndIso: ocrWindowEndIso,
    });

    const pendingQuietResolutionIdsRef = useRef<Set<string>>(new Set());
    useEffect(() => {
        if (!wantsVehicleIdColumn || rows.length === 0) return;
        const unresolved = rows.filter(
            row => !row.occupancyObsId && !pendingQuietResolutionIdsRef.current.has(eventSelectionKey(row)),
        );
        if (unresolved.length === 0) return;
        const controller = new AbortController();
        let active = true;
        for (const row of unresolved) {
            const lane = findLaneByDataStreamId(row.dataStreamId) ?? stableLaneMap.get(row.laneId);
            if (!lane) continue;
            const rowKey = eventSelectionKey(row);
            pendingQuietResolutionIdsRef.current.add(rowKey);
            void resolveRealtimeEventForNotification(row, lane, controller.signal)
                .then(resolved => {
                    if (!active || controller.signal.aborted) return;
                    if (resolved.occupancyObsId && resolved !== row) {
                        replaceRealtimeEventIdentity(row, resolved);
                    }
                })
                .catch((): void => {})
                .finally(() => {
                    pendingQuietResolutionIdsRef.current.delete(rowKey);
                });
        }
        return () => {
            active = false;
            controller.abort();
        };
    }, [findLaneByDataStreamId, replaceRealtimeEventIdentity, rows, stableLaneMap, wantsVehicleIdColumn]);

    const enrichRowsWithVehicleId = useCallback(
        (sourceRows: EventTableData[]): EventTableData[] =>
            enrichEventsWithVehicleId(sourceRows, wantsVehicleIdColumn, ocrByObsId, adjudicatedVehicleIdByObsId),
        [adjudicatedVehicleIdByObsId, ocrByObsId, wantsVehicleIdColumn],
    );

    const displayRows = useMemo<EventTableData[]>(() => {
        if (isVehicleSearchMode) return vehiclePageRows;
        return enrichRowsWithVehicleId(rows);
    }, [enrichRowsWithVehicleId, isVehicleSearchMode, rows, vehiclePageRows]);

    const {
        upSetExpanded,
        selectedUpSetFilter,
        upSetFetchState,
        eventLogUpSetData,
        upSetSummaryLoading,
        isUpSetMaskFiltered,
        upSetMatchedRows,
        upSetPageRows,
        handleToggleUpSetExpanded,
        handleSelectUpSetFilter,
        retryUpSetFetch,
        resetUpSet,
        applyBulkAdjudicationToUpSet,
    } = useEventTableUpSet({
        isEventLog,
        isVehicleSearchMode,
        vehicleSearchLoading,
        vehicleFilteredRows,
        queryPlans,
        hasFilterVehicleRule,
        filter,
        stableLaneMap,
        findLaneByDataStreamId,
        enrichRowsWithVehicleId,
        pageLoadedTime,
        latestCutoffRef,
        page: paginationModel.page,
        pageSize: paginationModel.pageSize,
        cacheEventBounded,
        fetchPlanRows,
        fetchPlanCount,
        clearSelection,
        setPaginationModel,
    });

    const effectiveDisplayRows = useMemo<EventTableData[]>(() => {
        if (!isUpSetMaskFiltered) return displayRows;
        return isVehicleSearchMode ? upSetPageRows : enrichRowsWithVehicleId(upSetPageRows);
    }, [displayRows, enrichRowsWithVehicleId, isUpSetMaskFiltered, isVehicleSearchMode, upSetPageRows]);

    const activePageSourceRows = isUpSetMaskFiltered
        ? upSetPageRows
        : (isVehicleSearchMode ? vehiclePageRows : rows);

    const visibleSelectionModel = useMemo<GridRowSelectionModel>(
        () => computeVisibleSelectionModel(
            activePageSourceRows,
            allFilteredSelected,
            selectedKeys,
            excludedKeys,
            postSelectionKeys,
        ),
        [activePageSourceRows, allFilteredSelected, excludedKeys, postSelectionKeys, selectedKeys],
    );

    const handleSelectionChange = (model: GridRowSelectionModel) => {
        const visible = resolveVisibleSelectionKeys(model, activePageSourceRows);
        if (allFilteredSelected) {
            setExcludedKeys(previous => {
                let changed = false;
                const next = new Set(previous);
                activePageSourceRows.filter(isEventSelectableForBulk).forEach(row => {
                    const key = eventSelectionKey(row);
                    if (visible.has(key)) {
                        if (next.delete(key)) changed = true;
                    } else {
                        cacheEventBounded(key, row);
                        if (!next.has(key)) {
                            next.add(key);
                            changed = true;
                        }
                    }
                });
                return changed ? next : previous;
            });
        } else {
            setSelectedKeys(previous => {
                let changed = false;
                const next = new Set(previous);
                activePageSourceRows.filter(isEventSelectableForBulk).forEach(row => {
                    const key = eventSelectionKey(row);
                    if (visible.has(key)) {
                        cacheEventBounded(key, row);
                        if (!next.has(key)) {
                            next.add(key);
                            changed = true;
                        }
                    } else {
                        if (next.delete(key)) changed = true;
                    }
                });
                return changed ? next : previous;
            });
        }
    };

    const dataGridLocaleText = useDataGridLocaleText(language);

    const selectedCount = allFilteredSelected ? Math.max(0, allFilteredTotal - excludedKeys.size) : selectedKeys.size;

    const selectedNeutronCount = useMemo(
        () => computeSelectedNeutronCount({
            allFilteredSelected,
            allFilteredNeutronTotal,
            selectedCount,
            selectedKeys,
            excludedKeys,
            eventCache: eventCacheRef.current,
            activePageSourceRows,
        }),
        [activePageSourceRows, allFilteredNeutronTotal, allFilteredSelected, excludedKeys, selectedCount, selectedKeys],
    );

    const {effectiveUnreadSummary, effectiveRowCount} = useEventTableUnreadReconciliation({
        isAlarmTable,
        isWidgetMode,
        effectiveUnreadOnly,
        rows,
        rowCount,
        loading,
        countQueryError,
        pageQueryError,
        page: paginationModel.page,
        pageLoadedTime,
        latestCutoffRef,
        isRowUnread,
        isRowUnreadRef,
        unreadScopePlanBundle,
        postWatermarkReadKeysSummary,
        readKeysSignature,
        unreadReconcileEpoch,
        scopedUnreadSummary,
        setScopedUnreadSummary,
        scopedUnreadReady,
        setScopedUnreadReady,
        fetchPlanCount,
        fetchPlanRows,
        dispatch,
    });

    const getLatestGB = async (event: EventTableData) => {
        for (const lane of stableLaneMap.values()) {
            const threshold = lane.datastreams
                .filter((stream: any) => isThresholdDataStream(stream))
                .find((stream: typeof DataStream) => stream.properties["system@id"] === event.rpmSystemId);
            if (threshold) dispatch(setLatestGB(await getObservations(event.startTime, event.endTime, threshold)));
        }
    };

    const previewEvent = (event: EventTableData, navigate = false) => {
        if (isAlarmTable) {
            const wasUnread = isRowUnread(event);
            markEventsRead([event], resolveEventNodeId);
            if (wasUnread) {
                if (effectiveUnreadOnly) {
                    invalidatePrefetch();
                }
                setScopedUnreadSummary({
                    count: effectiveUnreadSummary.capped
                        ? effectiveUnreadSummary.count
                        : Math.max(0, effectiveUnreadSummary.count - 1),
                    capped: effectiveUnreadSummary.capped,
                });
                setScopedUnreadReady(true);
            }
        }
        dispatch(setEventPreview({isOpen: true, eventData: event}));
        dispatch(setSelectedRowId(event.id));
        dispatch(setSelectedEvent(event));
        getLatestGB(event);
        if (navigate) {
            const lane = stableLaneMap.get(event.laneId);
            const fromFiltered = isEventLog && hasActiveQueryRef.current;
            const href = event.occupancyObsId
                ? buildEventDetailsHref(event.occupancyObsId, lane?.parentNode.id, fromFiltered)
                : (fromFiltered ? "/event-details?fromFiltered=1" : "/event-details");
            router.push(scopedHref(href));
        }
    };
    const previewEventRef = useRef(previewEvent);
    previewEventRef.current = previewEvent;
    const onPreviewEventRefHandler = useMemo(() => createRefPreviewHandler(previewEventRef), []);

    const refreshVehicleSearchAfterBulk = useCallback(() => {
        if (submittedVehicleQuery) {
            bumpSubmittedVehicleNonce();
        } else {
            setFilterEpoch(previous => previous + 1);
        }
    }, [bumpSubmittedVehicleNonce, submittedVehicleQuery]);

    const handleBulkAdjudicatedEvents = useCallback((adjudicatedEvents: EventTableData[]) => {
        const obsIds: string[] = [];
        const adjudicatedKeys = new Set<string>();
        const adjudicatedTuples = new Set<string>();
        for (const ev of adjudicatedEvents) {
            if (ev.occupancyObsId) obsIds.push(ev.occupancyObsId);
            adjudicatedKeys.add(eventSelectionKey(ev));
            adjudicatedTuples.add(buildFallbackEventTupleKey(ev));
        }
        if (obsIds.length > 0) {
            recordRecentlyAdjudicatedObsIds(obsIds);
        }
        recentLivePageZeroArrivalsRef.current = recentLivePageZeroArrivalsRef.current.filter(
            entry =>
                !adjudicatedKeys.has(eventSelectionKey(entry.event))
                && !adjudicatedTuples.has(buildFallbackEventTupleKey(entry.event))
                && !(entry.event.occupancyObsId && obsIds.includes(entry.event.occupancyObsId)),
        );
    }, [recordRecentlyAdjudicatedObsIds]);

    const {
        acknowledgeAllScopedAlarms,
        acknowledgeSelectedAlarms,
        selectAllFilteredAlarms,
        handleBulkSubmit,
    } = useEventTableBulkActions({
        tableMode,
        isAlarmTable,
        isUpSetMaskFiltered,
        isVehicleSearchMode,
        effectiveUnreadOnly,
        timeWindowPreset,
        filter,
        stableLaneMap,
        rows,
        upSetMatchedRows,
        vehicleFilteredRows,
        bulkQueryPlans,
        bulkNeutronQueryPlans,
        selectedKeys,
        setSelectedKeys,
        allFilteredSelected,
        setAllFilteredSelected,
        setAllFilteredTotal,
        setAllFilteredNeutronTotal,
        excludedKeys,
        setExcludedKeys,
        setPostSelectionKeys,
        allFilteredCutoffRef,
        eventCacheRef,
        failedBulkRef,
        currentPageRef,
        dashboardAcknowledgeNonce,
        lastHandledAckNonceRef,
        effectiveUnreadSummary,
        postWatermarkReadKeysSummary,
        isRowUnread,
        resolveEventNodeId,
        markEventsRead,
        pruneReadKeysForEvents,
        acknowledgeLanes,
        advanceSnapshotCutoff,
        cacheEventBounded,
        clearSelection,
        fetchPlanCount,
        fetchPlanRows,
        refreshCounts,
        fetchPage,
        setRows,
        setRowCount,
        setLoading,
        setScopedUnreadSummary,
        setScopedUnreadReady,
        setUnreadReconcileEpoch,
        setAckStatusMessage,
        setBulkSelectionError,
        onRefreshVehicleSearchAfterBulk: refreshVehicleSearchAfterBulk,
        onBulkAdjudicated: handleBulkAdjudicatedEvents,
        applyBulkAdjudicationToUpSet,
        t,
    });

    const activeCriteria = useMemo<EventLogQueryCriteria>(() => ({
        filter,
        vehicleSearch: submittedVehicleQuery
            ? {
                query: submittedVehicleQuery.query,
                matchMode:
                    submittedVehicleQuery.matchMode === "equals"
                    || submittedVehicleQuery.matchMode === "startsWith"
                        ? submittedVehicleQuery.matchMode
                        : "contains",
                window: submittedVehicleQuery.window,
            }
            : null,
        ...(isEventLog ? {sortByTimeOnly} : {}),
    }), [filter, isEventLog, sortByTimeOnly, submittedVehicleQuery]);

    const hasActiveQuery = useMemo(
        () => isEventLog && hasActiveEventLogCriteria(activeCriteria),
        [activeCriteria, isEventLog],
    );
    const hasActiveQueryRef = useRef<boolean>(hasActiveQuery);
    hasActiveQueryRef.current = hasActiveQuery;

    // Seed bounded row cache when hydrating from the single-slot return snapshot
    useEffect(() => {
        if (!isEventLog || !restoredSnapshot) return;
        for (const row of restoredSnapshot.rows) {
            cacheEventBounded(eventSelectionKey(row), row);
        }
        if (restoredSnapshot.vehicleSearchResult) {
            for (const pass of restoredSnapshot.vehicleSearchResult.passes) {
                cacheEventBounded(eventSelectionKey(pass.eventRow), pass.eventRow);
            }
        }
    }, [cacheEventBounded, isEventLog, restoredSnapshot]);

    const applyCriteriaAndSnapshot = useCallback(
        (criteria: EventLogQueryCriteria, snapshot: CachedEventLogQuerySnapshot | null) => {
            restoredSnapshotRef.current = snapshot;
            setRestoredSnapshot(snapshot);
            setFilter(criteria.filter ?? createEventFilterGroup());
            const nextSortByTimeOnly = typeof criteria.sortByTimeOnly === "boolean"
                ? criteria.sortByTimeOnly
                : typeof snapshot?.sortByTimeOnly === "boolean"
                    ? snapshot.sortByTimeOnly
                    : defaultSortByTimeOnly;
            setSortByTimeOnly(nextSortByTimeOnly);
            setSortModel(nextSortByTimeOnly ? [{field: "startTime", sort: "desc"}] : [{field: "status", sort: "asc"}]);
            setPaginationModel({page: snapshot?.page ?? 0, pageSize: PAGE_SIZE});
            applyVehicleSearchFromCriteria(criteria.vehicleSearch, snapshot);
            resetUpSet();
            clearSelection();
            setFilterEpoch(previous => previous + 1);
        },
        [applyVehicleSearchFromCriteria, clearSelection, defaultSortByTimeOnly, resetUpSet],
    );

    const handleApplyBookmark = useCallback(
        (criteria: EventLogQueryCriteria) => {
            applyCriteriaAndSnapshot(criteria, null);
        },
        [applyCriteriaAndSnapshot],
    );

    const handleResetEventLogQuery = useCallback(() => {
        clearFilteredEventLogSnapshot(activeViewKey);
        applyCriteriaAndSnapshot({}, null);
        if (typeof window !== "undefined" && window.location.search.includes("restore=")) {
            const url = new URL(window.location.href);
            url.searchParams.delete("restore");
            window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
        }
    }, [activeViewKey, applyCriteriaAndSnapshot]);

    useEffect(() => {
        if (!isEventLog || isWidgetMode) return;
        setCurrentEventLogFilteredFlag(activeViewKey, hasActiveQuery);
        return () => {
            setCurrentEventLogFilteredFlag(activeViewKey, false);
        };
    }, [activeViewKey, hasActiveQuery, isEventLog, isWidgetMode]);

    const prevRestoreFilteredRef = useRef<boolean | undefined>(restoreFiltered);
    useEffect(() => {
        if (!isEventLog || isWidgetMode) return;
        const prev = prevRestoreFilteredRef.current;
        prevRestoreFilteredRef.current = restoreFiltered;
        if (restoreFiltered === undefined || prev === restoreFiltered) return;
        if (restoreFiltered) {
            const restored = getFilteredEventLogRestoreState(activeViewKey);
            if (restored) {
                applyCriteriaAndSnapshot(restored.criteria, restored.snapshot);
            }
        } else if (prev === true && hasActiveQueryRef.current) {
            handleResetEventLogQuery();
        }
    }, [activeViewKey, applyCriteriaAndSnapshot, handleResetEventLogQuery, isEventLog, isWidgetMode, restoreFiltered]);

    // Update the single-slot return snapshot when a filtered /event-log query settles
    useEffect(() => {
        if (!isEventLog || isWidgetMode || !hasActiveQuery || stableLaneMap.size === 0) return;
        if (isVehicleSearchMode) {
            if (vehicleSearchLoading || vehicleSearchError || !vehicleSearchResult) return;
            setFilteredEventLogSnapshot(activeViewKey, {
                criteria: activeCriteria,
                rows: [],
                rowCount: vehicleFilteredRows.length,
                page: paginationModel.page,
                pageLoadedTime,
                latestCutoff: latestCutoffRef.current,
                bucketCounts: null,
                vehicleSearchResult,
                sortByTimeOnly: effectiveSortByTimeOnly,
            });
            return;
        }
        if (loading || countQueryError || pageQueryError) return;
        if (currentPageRef.current !== paginationModel.page) return;
        setFilteredEventLogSnapshot(activeViewKey, {
            criteria: activeCriteria,
            rows,
            rowCount,
            page: paginationModel.page,
            pageLoadedTime,
            latestCutoff: latestCutoffRef.current,
            bucketCounts: getCachedBucketCounts(),
            vehicleSearchResult: null,
            sortByTimeOnly: effectiveSortByTimeOnly,
        });
    }, [
        activeCriteria,
        activeViewKey,
        countQueryError,
        currentPageRef,
        effectiveSortByTimeOnly,
        getCachedBucketCounts,
        hasActiveQuery,
        isEventLog,
        isVehicleSearchMode,
        loading,
        pageLoadedTime,
        pageQueryError,
        paginationModel.page,
        rowCount,
        rows,
        stableLaneMap.size,
        vehicleFilteredRows.length,
        vehicleSearchError,
        vehicleSearchLoading,
        vehicleSearchResult,
    ]);

    const handleSaveBookmark = useCallback(
        (name: string) => {
            if (!hasActiveQuery) return;
            setSavedBookmarks(saveEventQueryBookmark(name, activeCriteria));
        },
        [activeCriteria, hasActiveQuery],
    );

    const handleDeleteBookmark = useCallback((id: string) => {
        setSavedBookmarks(deleteSavedEventQueryBookmark(id));
    }, []);

    const defaultBookmarkName = useMemo(
        () => (hasActiveQuery ? summarizeEventLogQuery(activeCriteria, t) : ""),
        [activeCriteria, hasActiveQuery, t],
    );

    const isClientPagedMode = isVehicleSearchMode || isUpSetMaskFiltered;

    const columns = useMemo(
        () => buildEventTableColumns({
            t,
            locale,
            isClientPagedMode,
            isRowUnread,
            formatAdjudicationCodeLabel,
            onOpenVehicleCompare: setComparisonDialogState,
            onPreviewEvent: onPreviewEventRefHandler,
        }),
        [formatAdjudicationCodeLabel, isClientPagedMode, isRowUnread, locale, onPreviewEventRefHandler, setComparisonDialogState, t],
    );

    const resolvedColumnSettings = useMemo(
        () => (columnSettings ? resolveEventTableColumns(columnSettings) : undefined),
        [columnSettings],
    );
    const displayColumns = useMemo(
        () => (resolvedColumnSettings ? applyColumnSettings(columns, resolvedColumnSettings) : columns),
        [columns, resolvedColumnSettings],
    );
    const reportColumnSettings = (next: EventTableColumnSetting[]) => {
        if (onColumnSettingsChange) {
            onColumnSettingsChange(next);
        }
    };
    const handleColumnVisibilityChange = (model: GridColumnVisibilityModel) => {
        setColumnVisibilityModel(model);
        if (resolvedColumnSettings) {
            reportColumnSettings(
                resolvedColumnSettings.map((c) => (c.key in model ? {...c, visible: model[c.key] !== false} : c)),
            );
        }
    };
    const handleColumnOrderChange = (params: GridColumnOrderChangeParams) => {
        if (!resolvedColumnSettings) return;
        const fields = gridApiRef.current?.getAllColumns?.().map((c) => c.field) ?? [];
        reportColumnSettings(applyFieldOrder(resolvedColumnSettings, fields.length ? fields : [params.column.field]));
    };
    const handleColumnWidthChange = (params: GridColumnResizeParams) => {
        if (!resolvedColumnSettings) return;
        reportColumnSettings(
            resolvedColumnSettings.map((c) =>
                c.key === params.colDef.field ? {...c, width: Math.round(params.width)} : c,
            ),
        );
    };

    const getColumnList = () => columns
        .filter(column => viewAdjudicated || (column.field !== "adjudicatedIds" && column.field !== "adjudicationCode"))
        .map(column => column.field);

    const retryEventQueries = () => {
        invalidatePrefetch();
        restoredSnapshotRef.current = null;
        setRestoredSnapshot(null);
        const cutoff = advanceSnapshotCutoff();
        setUnreadReconcileEpoch(previous => previous + 1);
        void refreshCounts(cutoff);
        void fetchPage(paginationModel.page, cutoff);
        if (isVehicleSearchMode) {
            refreshVehicleSearchAfterBulk();
        }
    };

    const tableRowCount = isUpSetMaskFiltered
        ? upSetMatchedRows.length
        : (isVehicleSearchMode ? vehicleFilteredRows.length : effectiveRowCount);
    const tableLoading = isVehicleSearchMode ? vehicleSearchLoading : loading;

    const bulkDialogNodes = allFilteredSelected
        ? bulkQueryPlans.map(plan => plan.node)
        : Array.from(selectedKeys).flatMap(key => {
            const event = eventCacheRef.current.get(key);
            const lane = event && findLaneByDataStreamId(event.dataStreamId);
            return lane ? [lane.parentNode] : [];
        });

    return (
        <Box sx={{display: "flex", flexDirection: "column", ...(fillHeight ? {height: "100%"} : isEventLog ? {minHeight: 860} : {height: 800}), width: "100%"}}>
            <EventTableAlarmHeader
                supportsSortByTimeToggle={supportsSortByTimeToggle}
                ackStatusMessage={ackStatusMessage}
                isAlarmTable={isAlarmTable}
                isWidgetMode={isWidgetMode}
                tableRowCount={tableRowCount}
                locale={locale}
                t={t}
            />
            <EventTableVehicleSearchBar
                isEventLog={isEventLog}
                isVehicleSearchMode={isVehicleSearchMode}
                vehicleSearchInput={vehicleSearchInput}
                vehicleSearchMatchMode={vehicleSearchMatchMode}
                vehicleSearchWindow={vehicleSearchWindow}
                vehicleSearchLoading={vehicleSearchLoading}
                vehicleSearchError={vehicleSearchError}
                vehicleSearchResult={vehicleSearchResult}
                vehicleFilteredCount={vehicleFilteredRows.length}
                vehicleFilteredSummary={vehicleFilteredSummary}
                activeVehicleQuery={activeVehicleQuery}
                uffOmniboxMatches={uffOmniboxMatches}
                uffOmniboxStatus={uffOmniboxStatus}
                locale={locale}
                t={t}
                onVehicleSearchInputChange={setVehicleSearchInput}
                onVehicleSearchMatchModeChange={setVehicleSearchMatchMode}
                onVehicleSearchWindowChange={setVehicleSearchWindow}
                onVehicleSearchSubmit={handleVehicleSearchSubmit}
                onVehicleSearchClear={handleVehicleSearchClear}
                onOpenUffViewer={setEventLogUffViewerUuid}
                onOpenComparisonDialog={setComparisonDialogState}
            />
            {pageQueryError && !isVehicleSearchMode && (
                <Alert
                    severity="error"
                    role="alert"
                    action={<Button type="button" color="inherit" size="small" onClick={retryEventQueries}>{t("retry")}</Button>}
                    sx={{mb: 1}}
                >
                    {t("eventQueryLoadFailed")}
                </Alert>
            )}
            {isEventLog && (
                <EventTableUpSetPanel
                    upSetExpanded={upSetExpanded}
                    upSetSummaryLoading={upSetSummaryLoading}
                    upSetFetchState={upSetFetchState}
                    isVehicleSearchMode={isVehicleSearchMode}
                    eventLogUpSetData={eventLogUpSetData}
                    selectedUpSetFilter={selectedUpSetFilter}
                    locale={locale}
                    t={t}
                    onToggleExpanded={handleToggleUpSetExpanded}
                    onRetry={retryUpSetFetch}
                    onSelectFilter={handleSelectUpSetFilter}
                />
            )}
            <Box sx={{...(isEventLog && !fillHeight ? {height: 680} : {flex: 1, minHeight: 0}), width: "100%"}}>
                <DataGrid
                    localeText={dataGridLocaleText}
                    rows={effectiveDisplayRows}
                    getRowId={eventSelectionKey}
                    apiRef={gridApiRef}
                    columns={displayColumns}
                    columnVisibilityModel={columnVisibilityModel}
                    onColumnVisibilityModelChange={handleColumnVisibilityChange}
                    onColumnOrderChange={handleColumnOrderChange}
                    onColumnWidthChange={handleColumnWidthChange}
                    columnHeaderHeight={48}
                    rowHeight={48}
                    loading={tableLoading}
                    paginationMode="server"
                    filterMode="server"
                    sortingMode={isClientPagedMode ? "client" : "server"}
                    paginationModel={paginationModel}
                    onPaginationModelChange={model => {
                        if (isEventLog && model.page !== paginationModel.page) {
                            restoredSnapshotRef.current = null;
                            setRestoredSnapshot(null);
                        }
                        setPaginationModel(model);
                    }}
                    rowCount={tableRowCount}
                    pageSizeOptions={EVENT_TABLE_PAGE_SIZE_OPTIONS}
                    checkboxSelection
                    // Keep header Select-All scoped to explicit visible page IDs; server-wide
                    // "Select all filtered" uses its own snapshot cutoff + O(1) Neutron /count.
                    disableRowSelectionExcludeModel
                    isRowSelectable={params => isEventSelectableForBulk(params.row)}
                    disableRowSelectionOnClick
                    keepNonExistentRowsSelected
                    rowSelectionModel={visibleSelectionModel}
                    onRowSelectionModelChange={handleSelectionChange}
                    onRowClick={(params, event) => {
                        const cell = (event.target as HTMLElement).closest("[data-field]");
                        const field = cell?.getAttribute("data-field");
                        if (
                            field !== GRID_CHECKBOX_SELECTION_FIELD
                            && field !== "Menu"
                            && !(field === "vehicleId" && params.row.vehicleId)
                        ) {
                            previewEvent(params.row);
                        }
                    }}
                    onRowDoubleClick={(params: GridRowParams<EventTableData>) => previewEvent(params.row, true)}
                    showToolbar
                    slots={EVENT_TABLE_SLOTS}
                    slotProps={{
                        toolbar: {
                            activeFilterCount: countEventFilterRules(filter),
                            selectedCount,
                            rowCount: tableRowCount,
                            allFilteredSelected,
                            filterLabel: t("advancedFilters"),
                            selectAllFilteredLabel: t("selectAllFiltered"),
                            clearSelectionLabel: t("clearSelection"),
                            bulkAdjudicateLabel: t("bulkAdjudicateSelected", {count: selectedCount}),
                            acknowledgeSelectedLabel: t("acknowledgeSelected", {count: selectedCount}),
                            acknowledgeAllLabel: t("acknowledgeAll"),
                            onOpenFilters: () => setFilterDialogOpen(true),
                            ...(isEventLog
                                ? {
                                    savedQueriesLabel: t("savedQueriesLabel"),
                                    savedQueryCount: savedBookmarks.length,
                                    resetQueryLabel: t("resetQueryButton"),
                                    hasActiveQuery,
                                    onOpenSavedQueries: (anchor: HTMLElement) => setSavedQueriesAnchorEl(anchor),
                                    onResetQuery: handleResetEventLogQuery,
                                }
                                : {}),
                            onSelectAllFiltered: selectAllFilteredAlarms,
                            onClearSelection: clearSelection,
                            onBulkAdjudicate: () => setBulkDialogOpen(true),
                            ...(supportsSortByTimeToggle
                                ? {
                                    sortByTimeOnly: effectiveSortByTimeOnly,
                                    sortByPriorityLabel: t("sortPriority"),
                                    sortByTimeOnlyLabel: t("newestFirst"),
                                    sortOrderGroupLabel: t("sortOrderGroupLabel"),
                                    onSelectSortByPriority: handleSelectSortByPriority,
                                    onToggleSortByTimeOnly: handleToggleSortByTimeOnly,
                                }
                                : {}),
                            ...(isAlarmTable
                                ? {
                                    unreadOnly: effectiveUnreadOnly,
                                    unreadOnlyLabel: t("unreadOnly"),
                                    onToggleUnreadOnly: handleToggleUnreadOnly,
                                    timeWindowPreset,
                                    timeWindowOptions,
                                    timeWindowGroupLabel: t("alarmTimeWindow"),
                                    onSelectTimeWindowPreset: handleSelectTimeWindowPreset,
                                    onAcknowledgeSelected: () => {
                                        void acknowledgeSelectedAlarms();
                                    },
                                    onAcknowledgeAll: () => {
                                        void acknowledgeAllScopedAlarms();
                                    },
                                }
                                : {}),
                        },
                        columnsManagement: {getTogglableColumns: getColumnList},
                    }}
                    sortModel={isClientPagedMode ? sortModel : EMPTY_SORT_MODEL}
                    onSortModelChange={isClientPagedMode ? setSortModel : undefined}
                    getCellClassName={getEventTableCellClassName}
                    getRowClassName={params => getEventTableRowClassName(params.row, selectedRowId, isAlarmTable, isRowUnread)}
                    sx={EVENT_TABLE_GRID_SX}
                />
            </Box>
            <EventTableDialogs
                comparisonDialogState={comparisonDialogState}
                onCloseComparisonDialog={() => setComparisonDialogState(null)}
                stableLaneMap={stableLaneMap}
                federatedNodesForSearch={federatedNodesForSearch}
                activeViewKey={activeViewKey}
                activeVehicleStartTimeIso={activeVehicleStartTimeIso}
                onAdjudicationComplete={retryEventQueries}
                eventLogUffViewerUuid={eventLogUffViewerUuid}
                onCloseUffViewer={() => setEventLogUffViewerUuid(null)}
                onSelectUffUuid={setEventLogUffViewerUuid}
                uffCorrelatedMatches={uffOmniboxMatches}
                primaryEventLogNode={primaryEventLogNode}
                firstVehicleFilteredObsId={vehicleFilteredRows[0]?.occupancyObsId ?? null}
                filterDialogOpen={filterDialogOpen}
                filter={filter}
                nodeOptions={nodeOptions}
                laneOptions={laneOptions}
                adjudicationCodeOptions={adjudicationCodeOptions}
                onCloseFilterDialog={() => setFilterDialogOpen(false)}
                onApplyFilter={applyFilter}
                isEventLog={isEventLog}
                savedQueriesAnchorEl={savedQueriesAnchorEl}
                hasActiveQuery={hasActiveQuery}
                defaultBookmarkName={defaultBookmarkName}
                savedBookmarks={savedBookmarks}
                onCloseSavedQueries={() => setSavedQueriesAnchorEl(null)}
                onApplyBookmark={handleApplyBookmark}
                onSaveBookmark={handleSaveBookmark}
                onDeleteBookmark={handleDeleteBookmark}
                bulkDialogNodes={bulkDialogNodes}
                bulkDialogOpen={bulkDialogOpen}
                selectedCount={selectedCount}
                selectedNeutronCount={selectedNeutronCount}
                allFilteredSelected={allFilteredSelected}
                vehicleSearchTruncated={Boolean(
                    (isVehicleSearchMode && vehicleSearchResult?.truncated)
                    || (isUpSetMaskFiltered && upSetFetchState.capped),
                )}
                onCloseBulkDialog={() => setBulkDialogOpen(false)}
                onBulkSubmit={handleBulkSubmit}
                bulkSelectionError={bulkSelectionError}
                onCloseBulkSelectionError={() => setBulkSelectionError(false)}
                t={t}
            />
        </Box>
    );
}
