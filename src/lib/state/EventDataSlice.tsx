import {createSelector, createSlice, PayloadAction} from "@reduxjs/toolkit";
import {current, enableMapSet, isDraft} from "immer";
import {REHYDRATE} from "redux-persist";
import {RootState} from "@/lib/state/Store";
import {EventTableData} from "@/lib/data/oscar/TableHelpers";

enableMapSet();

export type LiveAlarmType = "Gamma" | "Neutron" | "Gamma & Neutron";

export interface ActiveLiveAlarm {
    laneName: string;
    alarmType: LiveAlarmType;
    detectedAt: number;
    lastSeenAlarmAt: number;
    clearedAt: number | null;
    eventData?: EventTableData | null;
    eventId?: string | null;
    nodeId?: string | null;
    eventReadyAt?: number | null;
}

export interface AlarmBannerEvent {
    id: string;
    laneName: string;
    alarmType: LiveAlarmType;
    eventData: EventTableData;
    eventId: string | null;
    nodeId: string | null;
    eventReadyAt: number;
}

export const LIVE_ALARM_MIN_LATCH_MS = 10_000;
export const LIVE_ALARM_EVENT_READY_LATCH_MS = 15_000;
export const ALARM_BANNER_EVENT_TTL_MS = 30_000;
const MAX_ALARM_BANNER_EVENTS = 50;

export interface IEventDataState {
    selectedEvent: EventTableData | null;
    adjudicatedEventId: number | null;
    triggerAlarm: boolean;
    activeLiveAlarms: Record<string, ActiveLiveAlarm>;
    recentAlarmBannerEvents: Record<string, AlarmBannerEvent>;
    dashboardUnreadAlarmCount: number;
    dashboardUnreadCountCapped: boolean;
    dashboardAcknowledgeNonce: number;
    dashboardUnreadOnly: boolean;
}

const initialState: IEventDataState = {
    selectedEvent: null,
    adjudicatedEventId: null,
    triggerAlarm: false,
    activeLiveAlarms: {},
    recentAlarmBannerEvents: {},
    dashboardUnreadAlarmCount: 0,
    dashboardUnreadCountCapped: false,
    dashboardAcknowledgeNonce: 0,
    dashboardUnreadOnly: false,
};

function alarmTypePriority(type: LiveAlarmType): number {
    switch (type) {
        case "Gamma & Neutron":
            return 2;
        case "Neutron":
            return 1;
        default:
            return 0;
    }
}

function buildAlarmBannerKey(
    laneName: string,
    eventData: EventTableData,
    normalizedEventId: string | null,
): string {
    if (normalizedEventId) {
        return normalizedEventId;
    }
    return `${laneName}#${eventData.id}`;
}

function mergeAlarmType(
    existing: LiveAlarmType | undefined,
    channel: "gamma" | "neutron" | "both",
): LiveAlarmType {
    if (channel === "both") {
        return "Gamma & Neutron";
    }
    const incoming: LiveAlarmType = channel === "neutron" ? "Neutron" : "Gamma";
    if (!existing || existing === incoming) {
        return incoming;
    }
    return "Gamma & Neutron";
}

function withEventObservationId(
    event: EventTableData,
    occupancyObsId: string,
): EventTableData {
    const source = isDraft(event) ? current(event) : event;
    return Object.assign(
        Object.create(Object.getPrototypeOf(source)),
        source,
        {occupancyObsId},
    ) as EventTableData;
}

function isLiveAlarmExpired(
    entry: ActiveLiveAlarm,
    now: number,
    customMinLatchMs?: number,
): boolean {
    if (entry.clearedAt === null) {
        return false;
    }
    if (entry.eventReadyAt != null) {
        const latchMs = customMinLatchMs ?? LIVE_ALARM_EVENT_READY_LATCH_MS;
        return now - entry.eventReadyAt >= latchMs;
    }
    const latchMs = customMinLatchMs ?? LIVE_ALARM_MIN_LATCH_MS;
    return now - entry.detectedAt >= latchMs;
}

export const Slice = createSlice({
    name: "EventDataState",
    initialState,
    reducers: {
        setSelectedEvent: (state, action: PayloadAction<EventTableData>) => {
            state.selectedEvent = action.payload;
        },
        setAdjudicatedEventId(state, action: PayloadAction<number | null>) {
            state.adjudicatedEventId = action.payload;
        },
        setAlarmTrigger(state, action: PayloadAction<boolean | null>) {
            state.triggerAlarm = Boolean(action.payload);
        },
        reportLiveAlarm(
            state,
            action: PayloadAction<{
                laneName: string;
                channel: "gamma" | "neutron" | "both";
                timestamp?: number;
            }>,
        ) {
            const laneName = action.payload?.laneName?.trim();
            if (!laneName) return;
            const now = typeof action.payload.timestamp === "number" && Number.isFinite(action.payload.timestamp)
                ? action.payload.timestamp
                : Date.now();
            if (!state.activeLiveAlarms) {
                state.activeLiveAlarms = {};
            }
            const existing = state.activeLiveAlarms[laneName];
            if (existing && existing.clearedAt === null) {
                state.activeLiveAlarms[laneName] = {
                    ...existing,
                    laneName,
                    alarmType: mergeAlarmType(existing.alarmType, action.payload.channel),
                    lastSeenAlarmAt: now,
                    clearedAt: null,
                };
            } else {
                state.activeLiveAlarms[laneName] = {
                    laneName,
                    alarmType: mergeAlarmType(undefined, action.payload.channel),
                    detectedAt: now,
                    lastSeenAlarmAt: now,
                    clearedAt: null,
                    eventData: null,
                    eventId: null,
                    nodeId: null,
                    eventReadyAt: null,
                };
            }
        },
        attachLiveAlarmEvent(
            state,
            action: PayloadAction<{
                laneName: string;
                channel: "gamma" | "neutron" | "both";
                eventData: EventTableData;
                eventId?: string | null;
                nodeId?: string | null;
                timestamp?: number;
            }>,
        ) {
            const laneName = action.payload?.laneName?.trim();
            if (!laneName || !action.payload?.eventData) return;
            const now = typeof action.payload.timestamp === "number" && Number.isFinite(action.payload.timestamp)
                ? action.payload.timestamp
                : Date.now();
            if (!state.activeLiveAlarms) {
                state.activeLiveAlarms = {};
            }
            const existing = state.activeLiveAlarms[laneName];
            const normalizedEventId = action.payload.eventId?.trim()
                || action.payload.eventData.occupancyObsId?.trim()
                || null;
            const normalizedNodeId = action.payload.nodeId?.trim() || null;
            const eventData = normalizedEventId && action.payload.eventData.occupancyObsId !== normalizedEventId
                ? withEventObservationId(action.payload.eventData, normalizedEventId)
                : action.payload.eventData;
            const continuingInProgress = Boolean(existing && existing.eventReadyAt == null);
            const resolvedAlarmType = mergeAlarmType(
                continuingInProgress ? existing?.alarmType : undefined,
                action.payload.channel,
            );
            state.activeLiveAlarms[laneName] = {
                laneName,
                alarmType: resolvedAlarmType,
                detectedAt: continuingInProgress && existing ? existing.detectedAt : now,
                lastSeenAlarmAt: now,
                clearedAt: continuingInProgress ? (existing?.clearedAt ?? now) : now,
                eventData,
                eventId: normalizedEventId,
                nodeId: normalizedNodeId,
                eventReadyAt: now,
            };

            if (!state.recentAlarmBannerEvents) {
                state.recentAlarmBannerEvents = {};
            }
            const bannerKey = buildAlarmBannerKey(laneName, eventData, normalizedEventId);
            state.recentAlarmBannerEvents[bannerKey] = {
                id: bannerKey,
                laneName,
                alarmType: resolvedAlarmType,
                eventData,
                eventId: normalizedEventId,
                nodeId: normalizedNodeId,
                eventReadyAt: now,
            };
            const bannerKeys = Object.keys(state.recentAlarmBannerEvents);
            if (bannerKeys.length > MAX_ALARM_BANNER_EVENTS) {
                const oldestKey = bannerKeys.reduce((oldest, key) =>
                    state.recentAlarmBannerEvents[key].eventReadyAt < state.recentAlarmBannerEvents[oldest].eventReadyAt
                        ? key
                        : oldest,
                );
                delete state.recentAlarmBannerEvents[oldestKey];
            }
        },
        updateLiveAlarmEventId(
            state,
            action: PayloadAction<{
                laneName: string;
                eventLocalId: number;
                eventId: string;
                nodeId?: string | null;
            }>,
        ) {
            const laneName = action.payload?.laneName?.trim();
            const eventId = action.payload?.eventId?.trim();
            if (!laneName || !eventId) return;
            if (state.activeLiveAlarms) {
                const entry = state.activeLiveAlarms[laneName];
                if (entry?.eventData && entry.eventData.id === action.payload.eventLocalId) {
                    entry.eventId = eventId;
                    if (action.payload.nodeId !== undefined) {
                        entry.nodeId = action.payload.nodeId?.trim() || null;
                    }
                    entry.eventData = withEventObservationId(entry.eventData, eventId);
                }
            }
            if (state.recentAlarmBannerEvents) {
                for (const [key, bannerEntry] of Object.entries(state.recentAlarmBannerEvents)) {
                    if (bannerEntry.laneName === laneName && bannerEntry.eventData.id === action.payload.eventLocalId) {
                        bannerEntry.eventId = eventId;
                        if (action.payload.nodeId !== undefined) {
                            bannerEntry.nodeId = action.payload.nodeId?.trim() || null;
                        }
                        bannerEntry.eventData = withEventObservationId(bannerEntry.eventData, eventId);
                        if (key !== eventId) {
                            bannerEntry.id = eventId;
                            state.recentAlarmBannerEvents[eventId] = bannerEntry;
                            delete state.recentAlarmBannerEvents[key];
                        }
                        break;
                    }
                }
            }
        },
        markLiveAlarmCleared(
            state,
            action: PayloadAction<{laneName: string; timestamp?: number}>,
        ) {
            const laneName = action.payload?.laneName?.trim();
            if (!laneName || !state.activeLiveAlarms) return;
            const existing = state.activeLiveAlarms[laneName];
            if (!existing) return;
            const now = typeof action.payload.timestamp === "number" && Number.isFinite(action.payload.timestamp)
                ? action.payload.timestamp
                : Date.now();
            if (existing.clearedAt === null) {
                existing.clearedAt = now;
            }
            if (isLiveAlarmExpired(existing, now)) {
                delete state.activeLiveAlarms[laneName];
            }
        },
        pruneExpiredLiveAlarms(
            state,
            action: PayloadAction<{
                now?: number;
                minLatchMs?: number;
                bannerTtlMs?: number;
                pauseBannerExpiry?: boolean;
            } | undefined>,
        ) {
            const now = typeof action.payload?.now === "number" && Number.isFinite(action.payload.now)
                ? action.payload.now
                : Date.now();
            const customMinLatchMs = typeof action.payload?.minLatchMs === "number" && Number.isFinite(action.payload.minLatchMs)
                ? action.payload.minLatchMs
                : undefined;
            if (state.activeLiveAlarms) {
                for (const [laneName, entry] of Object.entries(state.activeLiveAlarms)) {
                    if (isLiveAlarmExpired(entry, now, customMinLatchMs)) {
                        delete state.activeLiveAlarms[laneName];
                    }
                }
            }
            if (state.recentAlarmBannerEvents && !action.payload?.pauseBannerExpiry) {
                const ttlMs = typeof action.payload?.bannerTtlMs === "number" && Number.isFinite(action.payload.bannerTtlMs)
                    ? action.payload.bannerTtlMs
                    : ALARM_BANNER_EVENT_TTL_MS;
                for (const [key, entry] of Object.entries(state.recentAlarmBannerEvents)) {
                    if (now - entry.eventReadyAt >= ttlMs) {
                        delete state.recentAlarmBannerEvents[key];
                    }
                }
            }
        },
        dismissAlarmBannerEvent(state, action: PayloadAction<string>) {
            const id = action.payload?.trim();
            if (!id || !state.recentAlarmBannerEvents) return;
            delete state.recentAlarmBannerEvents[id];
            for (const [key, entry] of Object.entries(state.recentAlarmBannerEvents)) {
                if (entry.eventId === id || entry.eventData?.occupancyObsId === id) {
                    delete state.recentAlarmBannerEvents[key];
                }
            }
        },
        dismissLiveAlarm(state, action: PayloadAction<string>) {
            const laneName = action.payload?.trim();
            if (!laneName) return;
            if (state.activeLiveAlarms) {
                delete state.activeLiveAlarms[laneName];
            }
            if (state.recentAlarmBannerEvents) {
                for (const [key, entry] of Object.entries(state.recentAlarmBannerEvents)) {
                    if (entry.laneName === laneName || key === laneName) {
                        delete state.recentAlarmBannerEvents[key];
                    }
                }
            }
        },
        dismissAllLiveAlarms(state) {
            state.activeLiveAlarms = {};
            state.recentAlarmBannerEvents = {};
        },
        setDashboardUnreadAlarmCount(state, action: PayloadAction<number>) {
            state.dashboardUnreadAlarmCount = Math.max(0, Math.floor(action.payload || 0));
            state.dashboardUnreadCountCapped = false;
        },
        setDashboardUnreadAlarmSummary(
            state,
            action: PayloadAction<{count: number; capped?: boolean}>,
        ) {
            state.dashboardUnreadAlarmCount = Math.max(0, Math.floor(action.payload?.count || 0));
            state.dashboardUnreadCountCapped = Boolean(action.payload?.capped);
        },
        requestDashboardAcknowledgeAll(state) {
            state.dashboardAcknowledgeNonce = (state.dashboardAcknowledgeNonce ?? 0) + 1;
            state.dashboardUnreadAlarmCount = 0;
            state.dashboardUnreadCountCapped = false;
        },
        setDashboardUnreadOnly(state, action: PayloadAction<boolean>) {
            state.dashboardUnreadOnly = Boolean(action.payload);
        },
        toggleDashboardUnreadOnly(state) {
            state.dashboardUnreadOnly = !state.dashboardUnreadOnly;
        },
    },
    extraReducers: (builder) => {
        builder.addCase(REHYDRATE, (state) => {
            state.triggerAlarm = false;
            state.activeLiveAlarms = {};
            state.recentAlarmBannerEvents = {};
            state.dashboardUnreadAlarmCount = 0;
            state.dashboardUnreadCountCapped = false;
            state.dashboardAcknowledgeNonce = 0;
            state.dashboardUnreadOnly = false;
        });
    },
});

export const {
    setSelectedEvent,
    setAdjudicatedEventId,
    setAlarmTrigger,
    reportLiveAlarm,
    attachLiveAlarmEvent,
    updateLiveAlarmEventId,
    markLiveAlarmCleared,
    pruneExpiredLiveAlarms,
    dismissAlarmBannerEvent,
    dismissLiveAlarm,
    dismissAllLiveAlarms,
    setDashboardUnreadAlarmCount,
    setDashboardUnreadAlarmSummary,
    requestDashboardAcknowledgeAll,
    setDashboardUnreadOnly,
    toggleDashboardUnreadOnly,
} = Slice.actions;

const EMPTY_LIVE_ALARM_MAP: Record<string, ActiveLiveAlarm> = {};
const EMPTY_ALARM_BANNER_MAP: Record<string, AlarmBannerEvent> = {};

export const selectTriggeredAlarm = (state: RootState) => Boolean(state.eventLogSlice?.triggerAlarm);
export const selectActiveLiveAlarmMap = (state: RootState): Record<string, ActiveLiveAlarm> =>
    state.eventLogSlice?.activeLiveAlarms ?? EMPTY_LIVE_ALARM_MAP;
export const selectActiveLiveAlarms = createSelector(
    [selectActiveLiveAlarmMap],
    (alarmMap): ActiveLiveAlarm[] =>
        Object.values(alarmMap).sort((a, b) => b.detectedAt - a.detectedAt || a.laneName.localeCompare(b.laneName)),
);
export const selectAlarmBannerEventMap = (state: RootState): Record<string, AlarmBannerEvent> =>
    state.eventLogSlice?.recentAlarmBannerEvents ?? EMPTY_ALARM_BANNER_MAP;
export const selectAlarmBannerEvents = createSelector(
    [selectAlarmBannerEventMap],
    (bannerMap): AlarmBannerEvent[] =>
        Object.values(bannerMap).sort(
            (a, b) =>
                alarmTypePriority(b.alarmType) - alarmTypePriority(a.alarmType)
                || b.eventReadyAt - a.eventReadyAt
                || a.laneName.localeCompare(b.laneName),
        ),
);
export const selectSelectedEvent = (state: RootState) => state.eventLogSlice?.selectedEvent ?? null;
export const selectAdjudicatedEventId = (state: RootState) => state.eventLogSlice?.adjudicatedEventId ?? null;
export const selectDashboardUnreadAlarmCount = (state: RootState) =>
    state.eventLogSlice?.dashboardUnreadAlarmCount ?? 0;
export const selectDashboardUnreadCountCapped = (state: RootState) =>
    Boolean(state.eventLogSlice?.dashboardUnreadCountCapped);
export const selectDashboardAcknowledgeNonce = (state: RootState) =>
    state.eventLogSlice?.dashboardAcknowledgeNonce ?? 0;
export const selectDashboardUnreadOnly = (state: RootState) =>
    Boolean(state.eventLogSlice?.dashboardUnreadOnly);

export default Slice.reducer;
