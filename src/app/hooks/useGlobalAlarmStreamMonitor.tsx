"use client";

/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import {useEffect, useRef} from "react";
import {useSelector} from "react-redux";
import {EventType} from "osh-js/source/core/event/EventType";
import {RootState} from "@/lib/state/Store";
import {selectLaneMap} from "@/lib/state/OSCARLaneSlice";
import {
    markLiveAlarmCleared,
    pruneExpiredLiveAlarms,
    reportLiveAlarm,
    selectActiveLiveAlarms,
    setAlarmTrigger,
} from "@/lib/state/EventDataSlice";
import {useAppDispatch} from "@/lib/state/Hooks";
import {
    acquireSharedConnection,
    findRealtimeDataSourceForStream,
    LaneMapEntry,
    type SharedConnectionLease,
} from "@/lib/data/oscar/LaneCollection";
import {removeRealtimeEventSubscription} from "@/lib/data/oscar/RealtimeEventNotification";
import {
    alarmsOnlyThroughOccupancy,
    isGammaDataStream,
    isNeutronDataStream,
    isOccupancyDataStream,
} from "@/lib/data/oscar/Utilities";

const EMPTY_LANE_MAP = new Map<string, LaneMapEntry>();
let activeSingletonOwner: symbol | null = null;

/**
 * Subscribes once across the application to realtime Gamma, Neutron, and Mobile Detector
 * occupancy alarm streams so audible radiation alarms and the global active-alarm banner
 * trigger on every route (including /dashboards, /event-log, /map, and /health) without
 * duplicating listeners when DashboardPage is also mounted.
 */
export function useGlobalAlarmStreamMonitor(): void {
    const dispatch = useAppDispatch();
    const laneMap = useSelector((state: RootState) =>
        state?.laneSlice ? selectLaneMap(state) : EMPTY_LANE_MAP,
    );
    const activeLiveAlarms = useSelector((state: RootState) =>
        state?.eventLogSlice ? selectActiveLiveAlarms(state) : [],
    );
    const hasLatchedClearedAlarms = activeLiveAlarms.some((entry) => entry.clearedAt !== null);
    const ownerRef = useRef<symbol | null>(null);
    if (!ownerRef.current) {
        ownerRef.current = Symbol("global-alarm-stream-monitor");
    }

    useEffect(() => {
        if (!hasLatchedClearedAlarms) {
            return;
        }
        const timer = window.setInterval(() => {
            dispatch(pruneExpiredLiveAlarms({now: Date.now()}));
        }, 1_000);
        return () => window.clearInterval(timer);
    }, [dispatch, hasLatchedClearedAlarms]);

    useEffect(() => {
        const owner = ownerRef.current!;
        if (activeSingletonOwner !== null && activeSingletonOwner !== owner) {
            return;
        }
        activeSingletonOwner = owner;

        let active = true;
        const subscriptions: Array<{
            source: any;
            handler: (message: any) => void;
            lease: SharedConnectionLease;
        }> = [];
        const uniqueSources = new Set<any>();
        const channelAlarmState = new Map<string, {gamma: boolean; neutron: boolean}>();

        const getChannelState = (laneId: string) => {
            let state = channelAlarmState.get(laneId);
            if (!state) {
                state = {gamma: false, neutron: false};
                channelAlarmState.set(laneId, state);
            }
            return state;
        };

        laneMap.forEach((lane, laneId) => {
            // RS-350/D5 walkers alarm only through occupancies. A phone lane sounds through its live
            // gamma/neutron alarm state; its occupancy arrives when the alarm ends and stays silent.
            const soundOnOccupancy = alarmsOnlyThroughOccupancy(lane);
            (lane.datastreams ?? []).forEach((ds: any) => {
                const isGamma = isGammaDataStream(ds);
                const isNeutron = isNeutronDataStream(ds);
                const isGammaOrNeutron = isGamma || isNeutron;
                const isMobileOccupancy = soundOnOccupancy && isOccupancyDataStream(ds);
                if (!isGammaOrNeutron && !isMobileOccupancy) {
                    return;
                }
                const rtDS = findRealtimeDataSourceForStream(lane, ds);
                if (!rtDS || uniqueSources.has(rtDS)) {
                    return;
                }
                uniqueSources.add(rtDS);

                if (rtDS.properties) {
                    rtDS.properties.startTime = new Date().toISOString();
                    rtDS.properties.endTime = "2055-01-01T08:13:25.845Z";
                }

                const handler = (message: any) => {
                    if (!active) return;
                    const data = message?.values?.[0]?.data;
                    const now = Date.now();
                    if (isMobileOccupancy) {
                        const gammaHit = Boolean(data?.gammaAlarm);
                        const neutronHit = Boolean(data?.neutronAlarm);
                        const alarming = (gammaHit || neutronHit) && !(data?.adjudicatedIds?.length > 0);
                        if (alarming) {
                            const channel = gammaHit && neutronHit ? "both" : neutronHit ? "neutron" : "gamma";
                            dispatch(setAlarmTrigger(true));
                            dispatch(reportLiveAlarm({laneName: laneId, channel, timestamp: now}));
                            // Mobile occupancy streams emit once per pass (no Background heartbeat),
                            // so mark cleared immediately to honor the minimum 10s visual latch.
                            dispatch(markLiveAlarmCleared({laneName: laneId, timestamp: now}));
                        }
                        return;
                    }

                    const alarmState = data?.alarmState;
                    const state = getChannelState(laneId);
                    if (alarmState === "Alarm") {
                        if (isGamma) state.gamma = true;
                        if (isNeutron) state.neutron = true;
                        dispatch(setAlarmTrigger(true));
                        dispatch(reportLiveAlarm({
                            laneName: laneId,
                            channel: isGamma && isNeutron ? "both" : isNeutron ? "neutron" : "gamma",
                            timestamp: now,
                        }));
                    } else if (alarmState === "Background") {
                        if (isGamma) state.gamma = false;
                        if (isNeutron) state.neutron = false;
                        if (!state.gamma && !state.neutron) {
                            dispatch(markLiveAlarmCleared({laneName: laneId, timestamp: now}));
                        }
                    }
                };
                rtDS.subscribe(handler, [EventType.DATA]);
                const lease = acquireSharedConnection(rtDS);
                subscriptions.push({source: rtDS, handler, lease});
                void lease.ready.catch((error) => {
                    if (active) {
                        console.warn(`Unable to connect global alarm stream for ${laneId}`, error);
                    }
                });
            });
        });

        return () => {
            active = false;
            if (activeSingletonOwner === owner) {
                activeSingletonOwner = null;
            }
            subscriptions.forEach(({source, handler, lease}) => {
                removeRealtimeEventSubscription(source, handler);
                void lease.release().catch((error) => {
                    console.warn("Unable to disconnect global alarm stream", error);
                });
            });
        };
    }, [dispatch, laneMap]);
}

export default function GlobalAlarmStreamMonitor(): null {
    useGlobalAlarmStreamMonitor();
    return null;
}
