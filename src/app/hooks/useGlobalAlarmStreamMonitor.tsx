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
    attachLiveAlarmEvent,
    markLiveAlarmCleared,
    pruneExpiredLiveAlarms,
    reportLiveAlarm,
    selectActiveLiveAlarms,
    setAlarmTrigger,
    updateLiveAlarmEventId,
} from "@/lib/state/EventDataSlice";
import {useAppDispatch} from "@/lib/state/Hooks";
import {
    acquireSharedConnection,
    findRealtimeDataSourceForStream,
    LaneMapEntry,
    type SharedConnectionLease,
} from "@/lib/data/oscar/LaneCollection";
import {
    createEventFromOccupancyObservation,
    EventLookupError,
    resolveEventObservationId,
} from "@/lib/data/oscar/EventLookup";
import {removeRealtimeEventSubscription} from "@/lib/data/oscar/RealtimeEventNotification";
import {
    isGammaDataStream,
    isLiveAlarmMobileLane,
    isNeutronDataStream,
    isOccupancyDataStream,
} from "@/lib/data/oscar/Utilities";

const EMPTY_LANE_MAP = new Map<string, LaneMapEntry>();
const ALARM_EVENT_ID_RESOLVE_TIMEOUT_MS = 2_500;
const ALARM_EVENT_ID_RETRY_DELAYS_MS = [350, 750] as const;
let activeSingletonOwner: symbol | null = null;

function waitForResolveRetry(milliseconds: number, signal: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        if (signal.aborted) {
            reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
            return;
        }
        const timeout = window.setTimeout(() => {
            signal.removeEventListener("abort", onAbort);
            resolve();
        }, milliseconds);
        const onAbort = () => {
            window.clearTimeout(timeout);
            reject(signal.reason ?? new DOMException("Aborted", "AbortError"));
        };
        signal.addEventListener("abort", onAbort, {once: true});
    });
}

/**
 * Subscribes once across the application to realtime Gamma, Neutron, and Occupancy
 * alarm streams across all lanes (fixed RPM portals and mobile detectors) using shared
 * MQTT leases so audible radiation alarms and the two-stage global active-alarm banner
 * (Stage 1 Watch Live while alarming -> Stage 2 Inspect Alarm once the occupancy event
 * completes) work on every route without duplicating listeners or connections.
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
        const inFlightResolvers = new Set<AbortController>();

        const getChannelState = (laneId: string) => {
            let state = channelAlarmState.get(laneId);
            if (!state) {
                state = {gamma: false, neutron: false};
                channelAlarmState.set(laneId, state);
            }
            return state;
        };

        laneMap.forEach((lane, laneId) => {
            // A phone lane sounds through its live gamma/neutron alarm state; its occupancy arrives
            // when the alarm ends and must not sound it a second time. It still opens Stage 2.
            const silentOccupancy = isLiveAlarmMobileLane(lane);
            (lane.datastreams ?? []).forEach((ds: any) => {
                const isGamma = isGammaDataStream(ds);
                const isNeutron = isNeutronDataStream(ds);
                const isGammaOrNeutron = isGamma || isNeutron;
                const isOccupancy = isOccupancyDataStream(ds);
                if (!isGammaOrNeutron && !isOccupancy) {
                    return;
                }
                const rtDS = findRealtimeDataSourceForStream(lane, ds);
                if (!rtDS || uniqueSources.has(rtDS)) {
                    return;
                }
                uniqueSources.add(rtDS);

                if (rtDS.properties && Object.isExtensible(rtDS.properties)) {
                    rtDS.properties.startTime = new Date().toISOString();
                    rtDS.properties.endTime = "2055-01-01T08:13:25.845Z";
                }

                const handler = (message: any) => {
                    if (!active) return;
                    const data = message?.values?.[0]?.data;
                    const now = Date.now();
                    if (isOccupancy) {
                        const gammaHit = Boolean(data?.gammaAlarm);
                        const neutronHit = Boolean(data?.neutronAlarm);
                        const alarming = (gammaHit || neutronHit) && !(data?.adjudicatedIds?.length > 0);
                        if (!alarming) {
                            return;
                        }
                        const channel = gammaHit && neutronHit ? "both" : neutronHit ? "neutron" : "gamma";
                        let event;
                        try {
                            event = createEventFromOccupancyObservation(data || message, lane, false);
                            if (ds.properties?.id) {
                                event.setDataStreamId(ds.properties.id);
                            }
                            if (ds.properties?.["system@id"]) {
                                event.setRPMSystemId(ds.properties["system@id"]);
                            }
                        } catch (error) {
                            console.warn(`Unable to build live alarm event for ${laneId}`, error);
                            return;
                        }
                        const nodeId = lane.parentNode?.id ?? null;
                        if (!silentOccupancy) {
                            dispatch(setAlarmTrigger(true));
                        }
                        dispatch(attachLiveAlarmEvent({
                            laneName: laneId,
                            channel,
                            eventData: event,
                            eventId: event.occupancyObsId ?? null,
                            nodeId,
                            timestamp: now,
                        }));

                        if (!event.occupancyObsId) {
                            const controller = new AbortController();
                            inFlightResolvers.add(controller);
                            void (async () => {
                                try {
                                    for (let attempt = 0; attempt <= ALARM_EVENT_ID_RETRY_DELAYS_MS.length; attempt += 1) {
                                        if (!active || controller.signal.aborted) return;
                                        try {
                                            const resolvedId = await resolveEventObservationId(
                                                event,
                                                lane,
                                                fetch,
                                                controller.signal,
                                                ALARM_EVENT_ID_RESOLVE_TIMEOUT_MS,
                                            );
                                            if (!active || controller.signal.aborted || !resolvedId) return;
                                            dispatch(updateLiveAlarmEventId({
                                                laneName: laneId,
                                                eventLocalId: event.id,
                                                eventId: resolvedId,
                                                nodeId,
                                            }));
                                            return;
                                        } catch (error) {
                                            if (!active || controller.signal.aborted) return;
                                            const retryable = error instanceof EventLookupError
                                                && error.code === "not-found"
                                                && attempt < ALARM_EVENT_ID_RETRY_DELAYS_MS.length;
                                            if (!retryable) {
                                                return;
                                            }
                                            await waitForResolveRetry(ALARM_EVENT_ID_RETRY_DELAYS_MS[attempt], controller.signal);
                                        }
                                    }
                                } catch {
                                    // Background resolution is best-effort; Stage 2 still opens via Redux eventData fallback.
                                } finally {
                                    inFlightResolvers.delete(controller);
                                }
                            })();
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
            inFlightResolvers.forEach((controller) => controller.abort());
            inFlightResolvers.clear();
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
