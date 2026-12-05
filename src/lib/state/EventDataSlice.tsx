import {createSelector, createSlice, PayloadAction} from "@reduxjs/toolkit";
import {enableMapSet} from "immer";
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
}

export const LIVE_ALARM_MIN_LATCH_MS = 10_000;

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
            if (existing) {
                state.activeLiveAlarms[laneName] = {
                    laneName,
                    alarmType: mergeAlarmType(existing.alarmType, action.payload.channel),
                    detectedAt: existing.detectedAt,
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
                };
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
            if (now - existing.detectedAt >= LIVE_ALARM_MIN_LATCH_MS) {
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
            const minLatchMs = typeof action.payload?.minLatchMs === "number" && Number.isFinite(action.payload.minLatchMs)
                ? action.payload.minLatchMs
                : LIVE_ALARM_MIN_LATCH_MS;
            for (const [laneName, entry] of Object.entries(state.activeLiveAlarms)) {
                if (entry.clearedAt !== null && now - entry.detectedAt >= minLatchMs) {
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
