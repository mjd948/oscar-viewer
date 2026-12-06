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

export const LIVE_ALARM_MIN_LATCH_MS = 10_000;
export const LIVE_ALARM_EVENT_READY_LATCH_MS = 15_000;

export interface IEventDataState {
    selectedEvent: EventTableData | null;
    adjudicatedEventId: number | null;
    triggerAlarm: boolean;
    activeLiveAlarms: Record<string, ActiveLiveAlarm>;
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
    dashboardUnreadAlarmCount: 0,
    dashboardUnreadCountCapped: false,
    dashboardAcknowledgeNonce: 0,
    dashboardUnreadOnly: false,
};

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
            state.activeLiveAlarms[laneName] = {
                laneName,
                alarmType: mergeAlarmType(continuingInProgress ? existing?.alarmType : undefined, action.payload.channel),
                detectedAt: continuingInProgress && existing ? existing.detectedAt : now,
                lastSeenAlarmAt: now,
                clearedAt: continuingInProgress ? (existing?.clearedAt ?? now) : now,
                eventData,
                eventId: normalizedEventId,
                nodeId: normalizedNodeId,
                eventReadyAt: now,
            };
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
            if (!laneName || !eventId || !state.activeLiveAlarms) return;
            const entry = state.activeLiveAlarms[laneName];
            if (!entry?.eventData || entry.eventData.id !== action.payload.eventLocalId) return;
            entry.eventId = eventId;
            if (action.payload.nodeId !== undefined) {
                entry.nodeId = action.payload.nodeId?.trim() || null;
            }
            entry.eventData = withEventObservationId(entry.eventData, eventId);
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
            action: PayloadAction<{now?: number; minLatchMs?: number} | undefined>,
        ) {
            if (!state.activeLiveAlarms) return;
            const now = typeof action.payload?.now === "number" && Number.isFinite(action.payload.now)
                ? action.payload.now
                : Date.now();
            const customMinLatchMs = typeof action.payload?.minLatchMs === "number" && Number.isFinite(action.payload.minLatchMs)
                ? action.payload.minLatchMs
                : undefined;
            for (const [laneName, entry] of Object.entries(state.activeLiveAlarms)) {
                if (isLiveAlarmExpired(entry, now, customMinLatchMs)) {
                    delete state.activeLiveAlarms[laneName];
                }
            }
        },
        dismissLiveAlarm(state, action: PayloadAction<string>) {
            const laneName = action.payload?.trim();
            if (!laneName || !state.activeLiveAlarms) return;
            delete state.activeLiveAlarms[laneName];
        },
        dismissAllLiveAlarms(state) {
            state.activeLiveAlarms = {};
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
    dismissLiveAlarm,
    dismissAllLiveAlarms,
    setDashboardUnreadAlarmCount,
    setDashboardUnreadAlarmSummary,
    requestDashboardAcknowledgeAll,
    setDashboardUnreadOnly,
    toggleDashboardUnreadOnly,
} = Slice.actions;

const EMPTY_LIVE_ALARM_MAP: Record<string, ActiveLiveAlarm> = {};

export const selectTriggeredAlarm = (state: RootState) => Boolean(state.eventLogSlice?.triggerAlarm);
export const selectActiveLiveAlarmMap = (state: RootState): Record<string, ActiveLiveAlarm> =>
    state.eventLogSlice?.activeLiveAlarms ?? EMPTY_LIVE_ALARM_MAP;
export const selectActiveLiveAlarms = createSelector(
    [selectActiveLiveAlarmMap],
    (alarmMap): ActiveLiveAlarm[] =>
        Object.values(alarmMap).sort((a, b) => b.detectedAt - a.detectedAt || a.laneName.localeCompare(b.laneName)),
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
