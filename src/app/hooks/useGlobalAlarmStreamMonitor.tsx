"use client";

/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import {useEffect, useRef} from "react";
import {usePathname} from "next/navigation";
import {useSelector} from "react-redux";
import {EventType} from "osh-js/source/core/event/EventType";
import {RootState} from "@/lib/state/Store";
import {selectLaneMap} from "@/lib/state/OSCARLaneSlice";
import {
    attachLiveAlarmEvent,
    dismissAllLiveAlarms,
    dismissLiveAlarm,
    markLiveAlarmCleared,
    pruneExpiredLiveAlarms,
    reportLiveAlarm,
    selectActiveLiveAlarms,
    selectAlarmBannerEvents,
    setAlarmTrigger,
    updateLiveAlarmEventId,
} from "@/lib/state/EventDataSlice";
import {OSCAR_SANDBOX_LANES_EVENT} from "@/lib/data/oscar/TrainingSandboxApi";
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
/**
 * On direct `/lane-view` loads, defer non-selected background lane realtime
 * alarm subscriptions so their `/datastreams/{id}/schema` fetches do not
 * contend with `POST /commands`, `master.m3u8`, and the active lane's charts
 * over constrained cellular links.
 */
export const BACKGROUND_LANE_STREAM_DEFER_MS = 2_000;
const BACKGROUND_IDLE_TIMEOUT_MS = 500;

let activeSingletonOwner: symbol | null = null;
let alarmBannerInteractionPaused = false;

export function setAlarmBannerInteractionPaused(paused: boolean): void {
    alarmBannerInteractionPaused = Boolean(paused);
}

export function isAlarmBannerInteractionPaused(): boolean {
    return alarmBannerInteractionPaused;
}

export interface GlobalAlarmStreamMonitorOptions {
    /** Override route pathname (primarily provided by Navbar or tests). */
    pathname?: string;
    /** Override query string (primarily for deterministic unit/component tests). */
    search?: string;
    /** Override deferral delay for non-selected lanes on `/lane-view`. */
    backgroundDeferMs?: number;
}

export interface ActiveLaneViewTarget {
    isLaneView: boolean;
    priorityLane: string | null;
}

export function isLaneViewPathname(pathname: string | null | undefined): boolean {
    if (!pathname) return false;
    return pathname === "/lane-view" || pathname.startsWith("/lane-view/");
}

export function resolveActiveLaneViewTarget(
    pathname: string | null | undefined,
    search: string | null | undefined,
    reduxCurrentLane: string | null | undefined,
): ActiveLaneViewTarget {
    if (!isLaneViewPathname(pathname)) {
        return {isLaneView: false, priorityLane: null};
    }
    let queryLane: string | null = null;
    if (search) {
        try {
            const raw = new URLSearchParams(search).get("name")?.trim();
            if (raw) queryLane = raw;
        } catch {
            // Ignore malformed query strings.
        }
    }
    const fallbackLane = typeof reduxCurrentLane === "string" && reduxCurrentLane.trim().length > 0
        ? reduxCurrentLane.trim()
        : null;
    return {
        isLaneView: true,
        priorityLane: queryLane ?? fallbackLane,
    };
}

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
 * MQTT leases so live Dashboard lane highlights, audible radiation alarms, and the
 * post-occupancy global alarm inspection banner (populated strictly after a completed,
 * non-downgraded alarm occupancy event is created) work on every route without
 * duplicating listeners or connections.
 *
 * When mounted on `/lane-view`, prioritizes the active/selected lane immediately
 * and defers non-selected background lanes cleanly (~2 s + idle callback) so initial
 * video and live chart startup is never starved by background `/schema` fetches.
 */
export function useGlobalAlarmStreamMonitor(options?: GlobalAlarmStreamMonitorOptions): void {
    const dispatch = useAppDispatch();
    const routerPathname = usePathname();
    const laneMap = useSelector((state: RootState) =>
        state?.laneSlice ? selectLaneMap(state) : EMPTY_LANE_MAP,
    );
    const reduxCurrentLane = useSelector((state: RootState) =>
        state?.laneView ? state.laneView.currentLane : null,
    );
    const activeLiveAlarms = useSelector((state: RootState) =>
        state?.eventLogSlice ? selectActiveLiveAlarms(state) : [],
    );
    const bannerAlarmEvents = useSelector((state: RootState) =>
        state?.eventLogSlice ? selectAlarmBannerEvents(state) : [],
    );
    const hasLatchedClearedAlarms = activeLiveAlarms.some((entry) => entry.clearedAt !== null);
    const hasBannerAlarmEvents = bannerAlarmEvents.length > 0;

    const effectivePathname = options?.pathname
        ?? routerPathname
        ?? (typeof window !== "undefined" ? window.location.pathname : "");
    const effectiveSearch = options?.search
        ?? (typeof window !== "undefined" ? window.location.search : "");
    const routeTarget = resolveActiveLaneViewTarget(effectivePathname, effectiveSearch, reduxCurrentLane);
    const backgroundDeferMs = options?.backgroundDeferMs ?? BACKGROUND_LANE_STREAM_DEFER_MS;

    const routeTargetRef = useRef<ActiveLaneViewTarget>(routeTarget);
    routeTargetRef.current = routeTarget;
    const backgroundDeferMsRef = useRef<number>(backgroundDeferMs);
    backgroundDeferMsRef.current = backgroundDeferMs;
    const syncPendingLanesRef = useRef<((target: ActiveLaneViewTarget) => void) | null>(null);

    const ownerRef = useRef<symbol | null>(null);
    if (!ownerRef.current) {
        ownerRef.current = Symbol("global-alarm-stream-monitor");
    }

    useEffect(() => {
        if (!hasLatchedClearedAlarms && !hasBannerAlarmEvents) {
            return;
        }
        const timer = window.setInterval(() => {
            dispatch(pruneExpiredLiveAlarms({
                now: Date.now(),
                pauseBannerExpiry: isAlarmBannerInteractionPaused(),
            }));
        }, 1_000);
        return () => window.clearInterval(timer);
    }, [dispatch, hasLatchedClearedAlarms, hasBannerAlarmEvents]);

    // Clear stale active alarm banners immediately whenever Training Sandbox
    // re-stages or resets its lanes (e.g. switching from Track 2 -> Track 3).
    useEffect(() => {
        if (typeof window === "undefined") return;
        const onSandboxLanesChanged = () => {
            dispatch(dismissAllLiveAlarms());
            dispatch(setAlarmTrigger(false));
        };
        window.addEventListener(OSCAR_SANDBOX_LANES_EVENT, onSandboxLanesChanged);
        return () => {
            window.removeEventListener(OSCAR_SANDBOX_LANES_EVENT, onSandboxLanesChanged);
        };
    }, [dispatch]);

    // Dismiss alarms targeting lanes that were removed from an active laneMap.
    useEffect(() => {
        if ((activeLiveAlarms.length === 0 && bannerAlarmEvents.length === 0) || laneMap.size === 0) return;
        const laneNamesToCheck = new Set<string>();
        for (const alarm of activeLiveAlarms) {
            laneNamesToCheck.add(alarm.laneName);
        }
        for (const bannerEvent of bannerAlarmEvents) {
            laneNamesToCheck.add(bannerEvent.laneName);
        }
        for (const laneName of laneNamesToCheck) {
            const entry = laneMap.get(laneName);
            if (!entry || entry.isRetired) {
                dispatch(dismissLiveAlarm(laneName));
            }
        }
    }, [activeLiveAlarms, bannerAlarmEvents, dispatch, laneMap]);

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
        const connectedLanes = new Set<string>();
        const pendingBackgroundLanes = new Map<string, LaneMapEntry>();
        const channelAlarmState = new Map<string, {gamma: boolean; neutron: boolean; lastReportedAt: number}>();
        const inFlightResolvers = new Set<AbortController>();
        let deferTimer: number | null = null;
        let idleHandle: number | null = null;

        const cancelDeferredSchedule = () => {
            if (deferTimer !== null) {
                window.clearTimeout(deferTimer);
                deferTimer = null;
            }
            if (idleHandle !== null) {
                const cancelIdle = (window as unknown as {cancelIdleCallback?: (id: number) => void}).cancelIdleCallback;
                if (typeof cancelIdle === "function") {
                    cancelIdle(idleHandle);
                }
                idleHandle = null;
            }
        };

        const getChannelState = (laneId: string) => {
            let state = channelAlarmState.get(laneId);
            if (!state) {
                state = {gamma: false, neutron: false, lastReportedAt: 0};
                channelAlarmState.set(laneId, state);
            }
            return state;
        };

        const connectLane = (laneId: string, lane: LaneMapEntry) => {
            if (!active || connectedLanes.has(laneId)) {
                return;
            }
            connectedLanes.add(laneId);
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
                        const adjudicatedIds = Array.isArray(data?.adjudicatedIds) ? data.adjudicatedIds : [];
                        const adjudicatedCount = Number(data?.adjudicatedIdsCount ?? adjudicatedIds.length);
                        const alreadyAdjudicated = adjudicatedIds.length > 0
                            || (Number.isFinite(adjudicatedCount) && adjudicatedCount > 0);
                        const alarming = (gammaHit || neutronHit) && !alreadyAdjudicated;
                        if (!alarming) {
                            if (gammaHit || neutronHit) {
                                dispatch(markLiveAlarmCleared({laneName: laneId, timestamp: now}));
                            }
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
                        const wasGamma = state.gamma;
                        const wasNeutron = state.neutron;
                        if (isGamma) state.gamma = true;
                        if (isNeutron) state.neutron = true;
                        const stateEscalated = (isGamma && !wasGamma) || (isNeutron && !wasNeutron);
                        // Fixed RPM portals sound and surface the top banner strictly after a
                        // completed non-downgraded occupancy event arrives (so EML-downgraded
                        // alarms never beep or flash the banner). Phone detectors have no EML
                        // downgrade and continue sounding live once when the handheld alarms.
                        if (silentOccupancy && !wasGamma && !wasNeutron) {
                            dispatch(setAlarmTrigger(true));
                        }
                        if (stateEscalated || now - state.lastReportedAt >= 5_000) {
                            state.lastReportedAt = now;
                            dispatch(reportLiveAlarm({
                                laneName: laneId,
                                channel: state.gamma && state.neutron ? "both" : state.neutron ? "neutron" : "gamma",
                                timestamp: now,
                            }));
                        }
                    } else if (typeof alarmState === "string" && alarmState.trim().length > 0) {
                        const wasAlarming = state.gamma || state.neutron;
                        if (isGamma) state.gamma = false;
                        if (isNeutron) state.neutron = false;
                        if (wasAlarming && !state.gamma && !state.neutron) {
                            state.lastReportedAt = 0;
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
        };

        const flushPendingBackgroundLanes = () => {
            if (!active) return;
            cancelDeferredSchedule();
            if (pendingBackgroundLanes.size === 0) return;
            const entries = Array.from(pendingBackgroundLanes.entries());
            pendingBackgroundLanes.clear();
            for (const [laneId, lane] of entries) {
                connectLane(laneId, lane);
            }
        };

        const currentTarget = routeTargetRef.current;
        const deferMs = backgroundDeferMsRef.current;
        const shouldDeferBackground = currentTarget.isLaneView && deferMs > 0;

        laneMap.forEach((lane, laneId) => {
            if (lane.isRetired) {
                return;
            }
            if (!shouldDeferBackground || laneId === currentTarget.priorityLane) {
                connectLane(laneId, lane);
            } else {
                pendingBackgroundLanes.set(laneId, lane);
            }
        });

        if (pendingBackgroundLanes.size > 0) {
            deferTimer = window.setTimeout(() => {
                deferTimer = null;
                if (!active) return;
                const requestIdle = (
                    window as unknown as {
                        requestIdleCallback?: (cb: () => void, opts?: {timeout?: number}) => number;
                    }
                ).requestIdleCallback;
                if (typeof requestIdle === "function") {
                    idleHandle = requestIdle(() => {
                        idleHandle = null;
                        flushPendingBackgroundLanes();
                    }, {timeout: BACKGROUND_IDLE_TIMEOUT_MS});
                } else {
                    flushPendingBackgroundLanes();
                }
            }, deferMs);
        }

        syncPendingLanesRef.current = (target: ActiveLaneViewTarget) => {
            if (!active || pendingBackgroundLanes.size === 0) {
                return;
            }
            if (!target.isLaneView) {
                flushPendingBackgroundLanes();
                return;
            }
            if (target.priorityLane && pendingBackgroundLanes.has(target.priorityLane)) {
                const promotedLane = pendingBackgroundLanes.get(target.priorityLane)!;
                pendingBackgroundLanes.delete(target.priorityLane);
                connectLane(target.priorityLane, promotedLane);
                if (pendingBackgroundLanes.size === 0) {
                    cancelDeferredSchedule();
                }
            }
        };

        return () => {
            active = false;
            cancelDeferredSchedule();
            pendingBackgroundLanes.clear();
            syncPendingLanesRef.current = null;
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

    useEffect(() => {
        syncPendingLanesRef.current?.({
            isLaneView: routeTarget.isLaneView,
            priorityLane: routeTarget.priorityLane,
        });
    }, [routeTarget.isLaneView, routeTarget.priorityLane]);
}

export default function GlobalAlarmStreamMonitor(props?: GlobalAlarmStreamMonitorOptions): null {
    useGlobalAlarmStreamMonitor(props);
    return null;
}
