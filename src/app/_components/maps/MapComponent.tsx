"use client"

import React, {useCallback, useContext, useEffect, useMemo, useRef, useState} from "react";
import {useRouter} from "next/navigation";
import {
    acquireSharedConnection,
    findRealtimeDataSourceForStream,
    getRealtimeDataSourceStreamId,
    LaneDSColl,
    LaneMapEntry,
    type SharedConnectionLease,
} from "@/lib/data/oscar/LaneCollection";
import LeafletView from "osh-js/source/core/ui/view/map/LeafletView";
import {useSelector} from "react-redux";
import {RootState} from "@/lib/state/Store";
import Link from "next/link";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import {useTheme} from "@mui/material/styles";
import "leaflet/dist/leaflet.css";
import '../../style/map.css';
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {selectLaneMap} from "@/lib/state/OSCARLaneSlice";
import {
    isBackgroundDataStream,
    isConnectionDataStream,
    isDeviceStatusDataStream,
    isForegroundDataStream,
    isGammaDataStream,
    isLiveAlarmMobileLane,
    isLocationDataStream,
    isMobileDetectorLane,
    isMobileGpsDataStream,
    isNeutronDataStream,
    isOccupancyDataStream,
    isSiteDiagramPathDataStream,
    isTamperDataStream,
} from "@/lib/data/oscar/Utilities";
import {buildEventDetailsHref} from "@/lib/data/oscar/EventLookup";
import {fetchCollectionDataWithSignal, isAbortRequestError} from "@/lib/data/oscar/EventTableRequests";
import {setCurrentLane} from "@/lib/state/LaneViewSlice";
import {useAppDispatch} from "@/lib/state/Hooks";
import L from "leaflet";
import {selectNodes} from "@/lib/state/OSHSlice";
import {INode} from "@/lib/data/osh/Node";
import ObservationFilter from "osh-js/source/core/consysapi/observation/ObservationFilter";
import DataStreamFilter from "osh-js/source/core/consysapi/datastream/DataStreamFilter.js";
import {useLanguage} from '@/app/contexts/LanguageContext';
import {EventType} from "osh-js/source/core/event/EventType";
import {removeRealtimeEventSubscription} from "@/lib/data/oscar/RealtimeEventNotification";
import {
    attachMapPopupNavigation,
    buildLaneExtentSignature,
    buildLanePopupHtml,
    buildLaneViewMapHref,
    buildMobileAlarmPopupHtml,
    buildSiteDiagramUrl,
    combineFixedLaneAlarmStates,
    escapeHtml,
    isMobileLiveAlarm,
    LANE_EXTENT_FIT_OPTIONS,
    LANE_MARKER_ICON_ANCHOR,
    LANE_MARKER_ICON_SIZE,
    LANE_MARKER_PANE,
    LANE_MARKER_PANE_Z_INDEX,
    LANE_SILENCE_THRESHOLD_MS,
    LaneMapLocation,
    MOBILE_ALARM_COLOR,
    MOBILE_ALARM_FLASH_MS,
    MOBILE_ALARM_QUERY_LIMIT,
    MOBILE_ALARM_REFRESH_MS,
    MOBILE_SILENCE_THRESHOLD_MS,
    MOBILE_SWEEP_MS,
    mobileAlarmPosition,
    type MobileLiveAlarm,
    type MobileReadingLabel,
    type MobileReadings,
    mobileReadingsHtml,
    nextMobileLiveAlarm,
    OSM_TILE_URL,
    readMobileDeviceStatus,
    readMobileGammaCounts,
    readMobileNeutronCounts,
    resolveLaneMapLocation,
    SITE_DIAGRAM_FIT_OPTIONS,
    SITE_DIAGRAM_PANE,
    SITE_DIAGRAM_PANE_Z_INDEX,
    SiteDiagramBounds,
    startOfLocalDayIso,
    tileCoordsToLatLon,
    toEpochMs,
    toLaneMapLocation,
    toLaneMapLocationFromSystem,
    toLeafletLaneExtentBounds,
    toLeafletSiteDiagramBounds,
    UNADJUDICATED_ALARM_FILTER,
    walkerIconHtml,
    walkerLastSeen,
    walkerState,
    walkerTitleNote,
} from "@/app/_components/maps/MapUtils";
import {fetchActiveOfflineMapInfo} from "@/lib/data/oscar/RuntimeExtensionsApi";
import {
    buildOfflineMapLayerLabel,
    createLeafletPmTilesLayer,
    isValidOfflineMapBounds,
} from "@/app/_components/maps/PmTilesLayerFactory";

interface LaneMarkerState {
    laneName: string;
    location: LaneMapLocation;
    status: string;
    /** Mobile detector lane: drawn as a walker that follows live GPS fixes. */
    mobile?: boolean;
    /** Initial fix used for lane-extent fitting so moving walkers do not reset pan/zoom. */
    fitLocation?: LaneMapLocation;
    /** Browser arrival timestamp of the walker's latest fix or live detector heartbeat. */
    lastFixAt?: number;
    /** Active alarm flash expiration timestamp. */
    alarmUntil?: number;
    /**
     * The detector also publishes live counts and alarm state (the OSCAR-MIKE phone): its count
     * messages keep the walker alive without a GPS fix, and its alarm state turns it red live.
     */
    liveCounts?: boolean;
    /** Live gamma/neutron alarm state; red for as long as either says Alarm. */
    liveAlarm?: MobileLiveAlarm;
    /**
     * Browser arrival time of the latest GPS fix alone (lastFixAt also moves on heartbeats), so
     * a phone lane can tell when its position has gone stale.
     */
    lastPositionAt?: number;
    /** When the shown position was fixed (observation time, ms), for "Position as of". */
    fixTime?: number;
}

const fitLocationOf = (marker: LaneMarkerState) => marker.fitLocation ?? marker.location;

/** Applies a live gamma/neutron alarmState message to a walker; unchanged state keeps the same object. */
function withMobileAlarmState(marker: LaneMarkerState, kind: "gamma" | "neutron", alarmState: unknown): LaneMarkerState {
    if (typeof alarmState !== "string") return marker;
    const liveAlarm = nextMobileLiveAlarm(marker.liveAlarm, kind, alarmState);
    // either stream still alarming keeps the lane in Alarm; otherwise the newest state is shown
    const status = isMobileLiveAlarm(liveAlarm) ? 'Alarm' : alarmState;
    if (liveAlarm === marker.liveAlarm && status === marker.status) return marker;
    return {...marker, liveAlarm, status};
}

/** Time of a fix: its samplingTime, else the observation's own time. */
function fixTimeOf(observation: any, record: any): number | undefined {
    return toEpochMs(record?.samplingTime ?? observation?.phenomenonTime ?? observation?.resultTime
        ?? observation?.properties?.phenomenonTime ?? observation?.properties?.resultTime) ?? undefined;
}

function formatGraticuleCoord(lat: number, lon: number, zoom: number): string {
    const decimals = zoom >= 15 ? 4 : zoom >= 10 ? 3 : zoom >= 6 ? 2 : 1;
    const ns = lat >= 0 ? "N" : "S";
    const ew = lon >= 0 ? "E" : "W";
    return `${Math.abs(lat).toFixed(decimals)}°${ns}, ${Math.abs(lon).toFixed(decimals)}°${ew}`;
}

function createOfflineGraticuleLayer(isDark: boolean): L.GridLayer {
    const OfflineGraticuleGrid = L.GridLayer.extend({
        createTile(coords: L.Coords) {
            const tile = document.createElement("canvas");
            const size = this.getTileSize();
            tile.width = size.x;
            tile.height = size.y;
            const ctx = tile.getContext("2d");
            if (!ctx) return tile;

            ctx.fillStyle = isDark ? "#131922" : "#f1f4f8";
            ctx.fillRect(0, 0, size.x, size.y);

            // Subtle quarter-tile subdivision grid
            ctx.strokeStyle = isDark ? "rgba(148, 163, 184, 0.08)" : "rgba(100, 116, 139, 0.10)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (const step of [64, 128, 192]) {
                ctx.moveTo(step + 0.5, 0);
                ctx.lineTo(step + 0.5, size.y);
                ctx.moveTo(0, step + 0.5);
                ctx.lineTo(size.x, step + 0.5);
            }
            ctx.stroke();

            // Tile border graticule
            ctx.strokeStyle = isDark ? "rgba(148, 163, 184, 0.22)" : "rgba(100, 116, 139, 0.24)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0.5, 0);
            ctx.lineTo(0.5, size.y);
            ctx.moveTo(0, 0.5);
            ctx.lineTo(size.x, 0.5);
            ctx.stroke();

            const {lat, lon} = tileCoordsToLatLon(coords.x, coords.y, coords.z);
            ctx.fillStyle = isDark ? "rgba(203, 213, 225, 0.55)" : "rgba(71, 85, 105, 0.65)";
            ctx.font = "10px ui-monospace, SFMono-Regular, Menlo, monospace";
            ctx.fillText(formatGraticuleCoord(lat, lon, coords.z), 6, 14);
            return tile;
        },
    });
    return new (OfflineGraticuleGrid as unknown as new (opts?: L.GridLayerOptions) => L.GridLayer)({
        pane: "tilePane",
        zIndex: 1,
        opacity: 1,
    });
}

export interface MapComponentProps {
    /** Unique DOM container ID when multiple maps mount on a custom dashboard. */
    containerId?: string;
    /** CSS height of the map container. */
    height?: string;
    /** Optional subset of lane names selected in a widget configuration. */
    allowedLaneNames?: string[];
    showMobileUnits?: boolean;
    showAlarmMarkers?: boolean;
    alarmTimeWindow?: "today" | "1h" | "8h" | "24h";
}

function resolveAlarmWindowStartIso(windowMode: "today" | "1h" | "8h" | "24h" = "today"): string {
    const now = Date.now();
    if (windowMode === "1h") return new Date(now - 60 * 60_000).toISOString();
    if (windowMode === "8h") return new Date(now - 8 * 60 * 60_000).toISOString();
    if (windowMode === "24h") return new Date(now - 24 * 60 * 60_000).toISOString();
    return startOfLocalDayIso();
}

export default function MapComponent({
    containerId = "mapcontainer",
    height = "100vh",
    allowedLaneNames,
    showMobileUnits = true,
    showAlarmMarkers = true,
    alarmTimeWindow = "today",
}: MapComponentProps = {}) {
    const {language, t} = useLanguage();
    const theme = useTheme();
    const isDarkMode = theme.palette.mode === "dark";
    const isDarkModeRef = useRef(isDarkMode);
    isDarkModeRef.current = isDarkMode;
    const router = useRouter();
    const mapcontainer: string = containerId;
    const rawLaneMap = useSelector((state: RootState) => selectLaneMap(state));
    const laneMap = useMemo(() => {
        const filtered = new Map<string, LaneMapEntry>();
        const allowed = allowedLaneNames ? new Set(allowedLaneNames) : null;
        rawLaneMap.forEach((entry, key) => {
            if (entry.isRetired) return;
            if (allowed && !allowed.has(key)) return;
            filtered.set(key, entry);
        });
        return filtered;
    }, [allowedLaneNames, rawLaneMap]);
    const leafletViewRef = useRef<typeof LeafletView | null>(null);
    const osmLayerRef = useRef<L.TileLayer | null>(null);
    const esriLayerRef = useRef<L.TileLayer | null>(null);
    const offlinePmLayerRef = useRef<L.Layer | null>(null);
    const offlineGraticuleLayerRef = useRef<L.GridLayer | null>(null);
    const onlineTileLoadedRef = useRef(false);
    const offlineBoundsRef = useRef<L.LatLngBounds | null>(null);
    const siteDiagramLayersRef = useRef<Map<string, L.ImageOverlay>>(new Map());
    const siteDiagramBoundsRef = useRef<L.LatLngBounds | null>(null);
    const laneMarkerLayersRef = useRef<Map<string, L.Marker>>(new Map());
    const markerRenderCacheRef = useRef<WeakMap<L.Marker, {iconKey: string; popupHtml: string}>>(new WeakMap());
    const detachPopupNavigationRef = useRef<(() => void) | null>(null);
    const locationListRef = useRef<LaneMarkerState[]>([]);
    const hasUserAdjustedViewRef = useRef(false);
    const isProgrammaticViewChangeRef = useRef(false);
    const previousLanguageRef = useRef(language);
    const {activeViewKey, laneMapReady, scopedHref} = useContext(DataSourceContext);
    const dispatch = useAppDispatch();
    const routerRef = useRef(router);
    routerRef.current = router;
    const dispatchRef = useRef(dispatch);
    dispatchRef.current = dispatch;

    const nodes = useSelector((state: RootState) => selectNodes(state));

    const [isInit, setIsInit] = useState(false);
    const [offlineBasemapActive, setOfflineBasemapActive] = useState(false);
    const [offlineBannerDismissed, setOfflineBannerDismissed] = useState(false);
    const [dataSourcesByLane, setDataSourcesByLane] = useState<Map<string, LaneDSColl>>(new Map<string, LaneDSColl>());
    const [locationList, setLocationList] = useState<LaneMarkerState[]>([]);
    const [sweepTick, setSweepTick] = useState(0);
    const mobileAlarmMarkersRef = useRef<Map<string, L.CircleMarker>>(new Map());
    const refreshMobileAlarmsRef = useRef<() => void>(() => {});
    const pendingAlarmRefreshTimerRef = useRef<number | null>(null);
    const mobileLaneSetRef = useRef<Set<string>>(new Set());
    // Latest counts, dose, model and battery of phone lanes, for their popups. Kept out of React
    // state so the 1 Hz count streams do not re-render the map; the popup is updated directly.
    const mobileReadingsRef = useRef<Map<string, MobileReadings>>(new Map());
    const laneMapRef = useRef(laneMap);
    laneMapRef.current = laneMap;

    const mobileAlarmStreamsKey = useMemo(() => {
        const parts: string[] = [];
        laneMap.forEach((lane) => {
            if (!isMobileDetectorLane(lane)) return;
            const occIds = lane.datastreams
                .filter((ds) => isOccupancyDataStream(ds))
                .map((ds) => String(ds?.properties?.id ?? ""))
                .filter(Boolean)
                .sort()
                .join(",");
            parts.push(`${lane.parentNode?.id ?? ""}\u001f${lane.laneName}\u001f${occIds}`);
        });
        return parts.sort().join("\u001e");
    }, [laneMap]);

    locationListRef.current = locationList;

    const laneExtentSignature = useMemo(
        () => buildLaneExtentSignature(locationList.map((marker) => ({
            laneName: marker.laneName,
            location: fitLocationOf(marker),
        }))),
        [locationList],
    );

    const fitMapToActiveExtent = useCallback((resetUserAdjustment = false) => {
        const view = leafletViewRef.current;
        if (!view?.map)
            return;

        if (resetUserAdjustment)
            hasUserAdjustedViewRef.current = false;

        const laneBoundsCoords = toLeafletLaneExtentBounds(
            locationListRef.current.map(fitLocationOf),
        );

        if (laneBoundsCoords) {
            isProgrammaticViewChangeRef.current = true;
            try {
                view.map.invalidateSize({pan: false, animate: false});
                view.map.fitBounds(L.latLngBounds(laneBoundsCoords), LANE_EXTENT_FIT_OPTIONS);
            } finally {
                isProgrammaticViewChangeRef.current = false;
            }
            return;
        }

        if (siteDiagramBoundsRef.current?.isValid()) {
            isProgrammaticViewChangeRef.current = true;
            try {
                view.map.invalidateSize({pan: false, animate: false});
                view.map.fitBounds(siteDiagramBoundsRef.current, SITE_DIAGRAM_FIT_OPTIONS);
            } finally {
                isProgrammaticViewChangeRef.current = false;
            }
            return;
        }

        if (offlineBoundsRef.current?.isValid()) {
            isProgrammaticViewChangeRef.current = true;
            try {
                view.map.invalidateSize({pan: false, animate: false});
                view.map.fitBounds(offlineBoundsRef.current, {animate: false});
            } finally {
                isProgrammaticViewChangeRef.current = false;
            }
        }
    }, []);

    useEffect(() => {
        if (laneMap.size === 0 && !laneMapReady)
            return;

        if (laneMap.size === 0) {
            setDataSourcesByLane(new Map());
            setLocationList([]);
            return;
        }

        let cancelled = false;
        const laneDSMap = new Map<string, LaneDSColl>();
        const nextMobileSet = new Set<string>();
        const locationSources: Array<{
            laneName: string;
            dataStream: any | null;
            systemLocation: LaneMapLocation | null;
            mobile: boolean;
            liveCounts: boolean;
        }> = [];
        const statusSources: Array<{laneName: string; dataStream: any}> = [];
        const seededAt = Date.now();

        for (const [laneName, lane] of laneMap.entries()) {
            const mobile = isMobileDetectorLane(lane);
            if (mobile && !showMobileUnits) {
                continue;
            }
            if (mobile) {
                nextMobileSet.add(laneName);
            }
            const laneDSColl = new LaneDSColl();
            laneDSMap.set(laneName, laneDSColl);

            const laneSystemId = lane.laneSystem?.properties?.id;
            const locationStreams: any[] = [];
            const liveCounts = mobile && isLiveAlarmMobileLane(lane);

            lane.datastreams.forEach((dataStream) => {
                const realtimeSource = findRealtimeDataSourceForStream(lane, dataStream);

                if (isLocationDataStream(dataStream))
                    locationStreams.push(dataStream);
                if (realtimeSource && isGammaDataStream(dataStream))
                    laneDSColl.addDS('gammaRT', realtimeSource);
                if (realtimeSource && isNeutronDataStream(dataStream))
                    laneDSColl.addDS('neutronRT', realtimeSource);
                if (realtimeSource && isTamperDataStream(dataStream))
                    laneDSColl.addDS('tamperRT', realtimeSource);
                if (realtimeSource && isConnectionDataStream(dataStream))
                    laneDSColl.addDS('connectionRT', realtimeSource);
                if (realtimeSource && isMobileGpsDataStream(dataStream))
                    laneDSColl.addDS('locRT', realtimeSource);
                if (realtimeSource && isOccupancyDataStream(dataStream))
                    laneDSColl.addDS('occRT', realtimeSource);
                if (
                    realtimeSource
                    && (
                        isForegroundDataStream(dataStream)
                        || isBackgroundDataStream(dataStream)
                    )
                ) {
                    laneDSColl.addDS('foregroundRT', realtimeSource);
                }
                // phone lanes only: the RS-350's status output stays unsubscribed, as before
                if (liveCounts && isDeviceStatusDataStream(dataStream)) {
                    if (realtimeSource)
                        laneDSColl.addDS('statusRT', realtimeSource);
                    statusSources.push({laneName, dataStream});
                }
            });

            const gpsStream = mobile
                ? (lane.datastreams.find((dataStream) => isMobileGpsDataStream(dataStream)) ?? null)
                : null;
            const laneLocationStream = gpsStream ?? locationStreams.find((dataStream) =>
                dataStream?.properties?.["system@id"] === laneSystemId) ?? locationStreams[0] ?? null;
            locationSources.push({
                laneName,
                dataStream: laneLocationStream,
                systemLocation: toLaneMapLocationFromSystem(lane.laneSystem),
                mobile,
                liveCounts,
            });
        }
        mobileLaneSetRef.current = nextMobileSet;
        for (const key of Array.from(mobileReadingsRef.current.keys())) {
            if (!nextMobileSet.has(key))
                mobileReadingsRef.current.delete(key);
        }
        setDataSourcesByLane(laneDSMap);

        // Seed lane markers immediately from the lane system GeoJSON geometry
        // so the map fits the active lane extent on the first render frame
        // without waiting for per-lane latest observation queries to settle.
        setLocationList((current) => {
            const currentByLane = new Map(current.map((item) => [item.laneName, item]));
            return locationSources
                .map(({laneName, systemLocation, mobile, liveCounts}) => {
                    const existing = currentByLane.get(laneName);
                    const location = (mobile && existing?.location) || systemLocation || existing?.location || null;
                    if (!location)
                        return null;
                    return {
                        laneName,
                        location,
                        status: existing?.status ?? 'None',
                        ...(mobile ? {
                            mobile: true,
                            fitLocation: existing?.fitLocation ?? location,
                            lastFixAt: existing?.lastFixAt ?? seededAt,
                            alarmUntil: existing?.alarmUntil,
                            ...(liveCounts ? {
                                liveCounts,
                                liveAlarm: existing?.liveAlarm,
                                // grace baseline: a stale position is only claimed once a fix could have arrived
                                lastPositionAt: existing?.lastPositionAt ?? seededAt,
                                fixTime: existing?.fixTime,
                            } : {}),
                        } : {}),
                    } as LaneMarkerState;
                })
                .filter((marker): marker is LaneMarkerState => marker !== null);
        });

        const loadLatestLocations = async () => {
            const markers = await Promise.all(locationSources.map(async ({laneName, dataStream, systemLocation, mobile, liveCounts}) => {
                if (!dataStream) {
                    if (!systemLocation)
                        console.warn(`No configured location is available for lane ${laneName}`);
                    return systemLocation
                        ? {laneName, location: systemLocation, status: 'None', ...(mobile ? {mobile: true} : {}), ...(liveCounts ? {liveCounts: true} : {})} as LaneMarkerState
                        : null;
                }

                try {
                    const observations = await dataStream.searchObservations(
                        new ObservationFilter({resultTime: "latest"}), 1);
                    const results = await observations.nextPage();
                    const location = resolveLaneMapLocation(results[0]?.result, systemLocation);
                    if (!location) {
                        console.warn(`No valid latest location is available for lane ${laneName}`);
                        return null;
                    }
                    // only a position that came from a fix has a fix time; a configured location has none
                    const observed = toLaneMapLocation(results[0]?.result);
                    const fromFix = liveCounts && observed != null && observed.lat === location.lat && observed.lon === location.lon;
                    const fixTime = fromFix ? fixTimeOf(results[0], results[0]?.result) : undefined;
                    return {laneName, location, status: 'None', ...(mobile ? {mobile: true} : {}),
                        ...(liveCounts ? {liveCounts: true} : {}),
                        ...(fixTime != null ? {fixTime} : {})} as LaneMarkerState;
                } catch (error) {
                    console.error(`Unable to load the latest location for lane ${laneName}`, error);
                    return systemLocation
                        ? {laneName, location: systemLocation, status: 'None', ...(mobile ? {mobile: true} : {}), ...(liveCounts ? {liveCounts: true} : {})} as LaneMarkerState
                        : null;
                }
            }));

            if (cancelled) return;
            setLocationList((current) => markers
                .filter((marker): marker is LaneMarkerState => marker !== null)
                .map((marker) => {
                    const existing = current.find((item) => item.laneName === marker.laneName);
                    if (!marker.mobile)
                        return {...marker, status: existing?.status ?? marker.status};
                    const liveFixArrived = existing?.lastFixAt != null && existing.lastFixAt > seededAt;
                    const location = liveFixArrived ? existing!.location : marker.location;
                    const hasLiveCounts = Boolean(existing?.liveCounts || marker.liveCounts);
                    return {
                        ...marker,
                        location,
                        status: existing?.status ?? marker.status,
                        fitLocation: marker.location,
                        lastFixAt: existing?.lastFixAt ?? seededAt,
                        alarmUntil: existing?.alarmUntil,
                        ...(hasLiveCounts ? {
                            liveCounts: true,
                            liveAlarm: existing?.liveAlarm,
                            lastPositionAt: existing?.lastPositionAt ?? seededAt,
                            // a live fix that arrived before this seed is newer than the seed's
                            fixTime: existing?.lastPositionAt != null && existing.lastPositionAt > seededAt
                                ? existing.fixTime
                                : marker.fixTime ?? existing?.fixTime,
                        } : {}),
                    };
                }));
        };

        // A phone publishes its status (model, battery) only now and then: seed it so the popup
        // has it before the next one. One latest-only query per phone lane.
        const loadLatestDeviceStatus = async () => {
            await Promise.all(statusSources.map(async ({laneName, dataStream}) => {
                try {
                    const observations = await dataStream.searchObservations(
                        new ObservationFilter({resultTime: "latest"}), 1);
                    const results = await observations.nextPage();
                    if (cancelled) return;
                    // a live status message that already arrived is newer than this seed
                    noteMobileReadings(laneName, readMobileDeviceStatus(results[0]?.result), true);
                } catch (error) {
                    console.warn(`Unable to load the latest detector status for lane ${laneName}`, error);
                }
            }));
        };

        void loadLatestLocations();
        void loadLatestDeviceStatus();
        return () => {
            cancelled = true;
        };
    }, [laneMap, laneMapReady, showMobileUnits]);


    const addSubscriptionCallbacks = useCallback(() => {
        let active = true;
        const subscriptions: Array<{
            source: any;
            handler: (message: any) => void;
            lease: SharedConnectionLease;
        }> = [];

        const subscribe = (
            sources: any[],
            handlerFactory: ((message: any) => void) | ((source: any, index: number) => (message: any) => void),
            perSource = false,
        ) => {
            sources.forEach((source, index) => {
                const handler = perSource
                    ? (handlerFactory as (src: any, idx: number) => (message: any) => void)(source, index)
                    : (handlerFactory as (message: any) => void);
                source.subscribe(handler, [EventType.DATA]);
                const lease = acquireSharedConnection(source);
                subscriptions.push({source, handler, lease});
                void lease.ready.catch((error) => {
                    if (active)
                        console.warn("Unable to connect map status stream", error);
                });
            });
        };

        const subscribedAt = Date.now();
        const fixedAlarmChannels = new Map<string, Map<string, string>>();
        for (const [laneName, laneDSColl] of dataSourcesByLane.entries()) {
            const msgLaneName = laneName;
            const isMobileLane = mobileLaneSetRef.current.has(msgLaneName);
            if (!isMobileLane && laneDSColl.gammaRT.length + laneDSColl.neutronRT.length > 0)
                deviceMessageAtRef.current.set(msgLaneName, subscribedAt);
            const noteDeviceMessage = () => deviceMessageAtRef.current.set(msgLaneName, Date.now());

            subscribe(laneDSColl.connectionRT, (message: any) => {
                const data = message.values?.[0]?.data;
                const connected = data?.isConnected ?? data?.connection;
                if (!active || typeof connected !== "boolean") return;
                updateLaneMarker(msgLaneName, (marker) => {
                    if (!connected)
                        return marker.status === 'Alarm' ? marker : {...marker, status: 'Offline'};
                    return marker.status === 'Offline' && !isLaneSilent(msgLaneName, marker, Date.now())
                        ? {...marker, status: 'None'}
                        : marker;
                });
            });

            const onAlarmStateMessage = (kind: "gamma" | "neutron") => (source: any, index: number) => {
                const streamId = getRealtimeDataSourceStreamId(source);
                const streamKey = streamId
                    ? `${kind}:${streamId}`
                    : `${kind}:${source?.id ?? source?.name ?? index}`;
                return (message: any) => {
                    const previousMessageAt = deviceMessageAtRef.current.get(msgLaneName);
                    noteDeviceMessage();
                    const data = message.values?.[0]?.data;
                    const alarmstate = data?.alarmState;
                    if (!active) return;
                    if (isMobileLane) {
                        // A mobile detector with live counts (the OSCAR-MIKE phone) alarms live, before its
                        // occupancy exists, and its counts alone keep it alive while it has no GPS fix.
                        noteMobileReadings(msgLaneName, kind === "gamma" ? readMobileGammaCounts(data) : readMobileNeutronCounts(data));
                        if (alarmstate !== undefined)
                            updateLaneMarker(msgLaneName, (marker) => withMobileAlarmState(marker, kind, alarmstate));
                        // counts resuming after a silence must turn a grey walker back without waiting for the sweep
                        if (
                            (previousMessageAt == null || Date.now() - previousMessageAt > MOBILE_SILENCE_THRESHOLD_MS)
                            && mobileLaneSetRef.current.size > 0
                        ) {
                            setSweepTick((tick) => tick + 1);
                        }
                        return;
                    }
                    if (alarmstate !== undefined) {
                        let streams = fixedAlarmChannels.get(msgLaneName);
                        if (!streams) {
                            streams = new Map<string, string>();
                            fixedAlarmChannels.set(msgLaneName, streams);
                        }
                        streams.set(streamKey, String(alarmstate));
                        const combined = combineFixedLaneAlarmStates(streams.values());
                        if (combined !== null) {
                            updateLocationList(msgLaneName, combined);
                        }
                    }
                };
            };
            subscribe(laneDSColl.gammaRT, onAlarmStateMessage("gamma"), true);
            subscribe(laneDSColl.neutronRT, onAlarmStateMessage("neutron"), true);

            if (isMobileLane) {
                subscribe(laneDSColl.locRT, (message: any) => {
                    const data = message.values?.[0]?.data;
                    const location = toLaneMapLocation(data);
                    if (!active || !location || (location.lat === 0 && location.lon === 0)) return;
                    const arrivedAt = Date.now();
                    updateLaneMarker(msgLaneName, (marker) => ({
                        ...marker,
                        location,
                        fitLocation: marker.fitLocation ?? location,
                        lastFixAt: arrivedAt,
                        ...(marker.liveCounts ? {
                            lastPositionAt: arrivedAt,
                            fixTime: fixTimeOf(undefined, data) ?? arrivedAt,
                        } : {}),
                        status: marker.status === 'Offline' ? 'None' : marker.status,
                    }));
                });
                subscribe(laneDSColl.statusRT, (message: any) => {
                    if (active)
                        noteMobileReadings(msgLaneName, readMobileDeviceStatus(message.values?.[0]?.data));
                });
                subscribe(laneDSColl.foregroundRT, () => {
                    if (!active) return;
                    updateLaneMarker(msgLaneName, (marker) => ({
                        ...marker,
                        lastFixAt: Date.now(),
                        status: marker.status === 'Offline' ? 'None' : marker.status,
                    }));
                });
                subscribe(laneDSColl.occRT, (message: any) => {
                    const data = message.values?.[0]?.data;
                    if (!active || !(data?.gammaAlarm || data?.neutronAlarm)) return;
                    updateLaneMarker(msgLaneName, (marker) => ({
                        ...marker,
                        lastFixAt: Date.now(),
                        alarmUntil: Date.now() + MOBILE_ALARM_FLASH_MS,
                    }));
                    if (pendingAlarmRefreshTimerRef.current !== null) {
                        window.clearTimeout(pendingAlarmRefreshTimerRef.current);
                    }
                    pendingAlarmRefreshTimerRef.current = window.setTimeout(() => {
                        pendingAlarmRefreshTimerRef.current = null;
                        if (active) refreshMobileAlarmsRef.current();
                    }, 2_000);
                });
            }
            subscribe(laneDSColl.tamperRT, (message: any) => {
                const tamperState = message.values?.[0]?.data?.tamperStatus;
                if (active && tamperState)
                    updateLocationList(msgLaneName, 'Tamper');
            });
        }

        return () => {
            active = false;
            if (pendingAlarmRefreshTimerRef.current !== null) {
                window.clearTimeout(pendingAlarmRefreshTimerRef.current);
                pendingAlarmRefreshTimerRef.current = null;
            }
            subscriptions.forEach(({source, handler, lease}) => {
                removeRealtimeEventSubscription(source, handler);
                void lease.release().catch((error) => {
                    console.warn("Unable to disconnect map status stream", error);
                });
            });
        };
    }, [dataSourcesByLane]);

    useEffect(() => {
        if (dataSourcesByLane.size === 0) return;
        return addSubscriptionCallbacks();
    }, [addSubscriptionCallbacks, dataSourcesByLane]);

    // Silence sweep: transitions markers whose device streams have stopped publishing.
    useEffect(() => {
        if (dataSourcesByLane.size === 0) return;
        const sweep = () => {
            const now = Date.now();
            setLocationList((current) => {
                let changed = false;
                const next = current.map((marker) => {
                    if (marker.mobile || marker.status === 'Alarm' || marker.status === 'Offline'
                        || !isLaneSilent(marker.laneName, marker, now))
                        return marker;
                    changed = true;
                    return {...marker, status: 'Offline'};
                });
                return changed ? next : current;
            });
            if (mobileLaneSetRef.current.size > 0) {
                setSweepTick((tick) => tick + 1);
            }
        };
        const timer = window.setInterval(() => {
            if (typeof document !== "undefined" && document.visibilityState === "hidden") {
                return;
            }
            sweep();
        }, MOBILE_SWEEP_MS);
        const onVisible = () => { if (document.visibilityState === 'visible') sweep(); };
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, [dataSourcesByLane]);

    // Batched unadjudicated mobile alarms per node, bounded by phenomenonTime and resultTime.
    useEffect(() => {
        const view = leafletViewRef.current;
        const markers = mobileAlarmMarkersRef.current;
        if (!view?.map || !isInit || !showMobileUnits || !showAlarmMarkers) {
            refreshMobileAlarmsRef.current = () => {};
            markers.forEach((marker) => marker.remove());
            markers.clear();
            return;
        }
        if (!mobileAlarmStreamsKey) {
            refreshMobileAlarmsRef.current = () => {};
            markers.forEach((marker) => marker.remove());
            markers.clear();
            return;
        }

        let cancelled = false;
        let inFlight = false;
        let activeAbortController: AbortController | null = null;

        const refresh = async () => {
            if (inFlight || cancelled) return;
            const mobileLanes = Array.from(laneMapRef.current.values()).filter((lane) => isMobileDetectorLane(lane));
            if (mobileLanes.length === 0) return;
            inFlight = true;
            const controller = new AbortController();
            activeAbortController = controller;
            try {
                const seen = new Set<string>();
                const windowStart = resolveAlarmWindowStartIso(alarmTimeWindow);
                const nowIso = new Date().toISOString();

                const byNode = new Map<string, {
                    node: INode;
                    occupancyIds: string[];
                    laneByStreamId: Map<string, LaneMapEntry>;
                    laneNames: string[];
                }>();
                for (const lane of mobileLanes) {
                    const nodeId = lane.parentNode?.id;
                    if (!nodeId) continue;
                    const occStreams = lane.datastreams.filter((ds) => isOccupancyDataStream(ds));
                    if (occStreams.length === 0) continue;
                    let group = byNode.get(nodeId);
                    if (!group) {
                        group = {
                            node: lane.parentNode,
                            occupancyIds: [],
                            laneByStreamId: new Map(),
                            laneNames: [],
                        };
                        byNode.set(nodeId, group);
                    }
                    group.laneNames.push(lane.laneName);
                    for (const ds of occStreams) {
                        const streamId = ds?.properties?.id;
                        if (typeof streamId === "string" && streamId.length > 0) {
                            group.occupancyIds.push(streamId);
                            group.laneByStreamId.set(streamId, lane);
                        }
                    }
                }

                await Promise.all(Array.from(byNode.values()).map(async ({node, occupancyIds, laneByStreamId, laneNames}) => {
                    if (occupancyIds.length === 0) return;
                    try {
                        const api = await node.getObservationsApi();
                        const collection = await api.searchObservations(new ObservationFilter({
                            dataStream: occupancyIds,
                            phenomenonTime: `${windowStart}/${nowIso}`,
                            resultTime: `${windowStart}/${nowIso}`,
                            filter: encodeURIComponent(UNADJUDICATED_ALARM_FILTER),
                            order: "desc",
                        }), MOBILE_ALARM_QUERY_LIMIT);
                        const observations = typeof collection?.fetchData === "function"
                            ? await fetchCollectionDataWithSignal(collection, controller.signal)
                            : await collection.nextPage();
                        if (cancelled || controller.signal.aborted) return;
                        (observations ?? []).forEach((observation: any) => {
                            const obsId = observation?.properties?.id ?? observation?.id;
                            const streamId = observation?.properties?.["datastream@id"] ?? observation?.["datastream@id"];
                            const lane = (typeof streamId === "string" ? laneByStreamId.get(streamId) : undefined)
                                ?? (laneByStreamId.size === 1 ? Array.from(laneByStreamId.values())[0] : undefined);
                            if (!lane) return;
                            const result = observation?.properties?.result ?? observation?.result;
                            const position = mobileAlarmPosition(result);
                            if (!obsId || !position) return;
                            const key = `${lane.laneName}\u001f${obsId}`;
                            seen.add(key);
                            if (markers.has(key)) return;
                            const kind = t('status.alarm');
                            const href = scopedHref(buildEventDetailsHref(obsId, lane.parentNode?.id));
                            const when = result?.startTime ? new Date(result.startTime).toLocaleString() : '';
                            const marker = L.circleMarker([position.lat, position.lon], {
                                className: 'mobile-alarm-marker',
                                radius: 7,
                                weight: 2,
                                color: MOBILE_ALARM_COLOR,
                                fillColor: MOBILE_ALARM_COLOR,
                                fillOpacity: 0.15,
                                pane: LANE_MARKER_PANE,
                            }).addTo(view.map);
                            marker.bindPopup(
                                buildMobileAlarmPopupHtml({
                                    laneName: lane.laneName,
                                    kind,
                                    when,
                                    href,
                                    viewEventLabel: t('viewEvent'),
                                }),
                                {
                                    autoPanPaddingTopLeft: L.point(60, 16),
                                    autoPanPaddingBottomRight: L.point(16, 16),
                                },
                            );
                            marker.getElement()?.setAttribute('data-occ-obs', obsId);
                            markers.set(key, marker);
                        });
                    } catch (error) {
                        if (cancelled || controller.signal.aborted || isAbortRequestError(error)) return;
                        console.warn(`Unable to load mobile alarms for node ${node.name}`, error);
                        markers.forEach((_marker, key) => {
                            if (laneNames.some((ln) => key.startsWith(`${ln}\u001f`))) {
                                seen.add(key);
                            }
                        });
                    }
                }));
                if (cancelled || controller.signal.aborted) return;
                markers.forEach((marker, key) => {
                    if (!seen.has(key)) {
                        marker.remove();
                        markers.delete(key);
                    }
                });
            } finally {
                if (activeAbortController === controller) {
                    activeAbortController = null;
                }
                inFlight = false;
            }
        };
        refreshMobileAlarmsRef.current = () => { void refresh(); };
        void refresh();
        const timer = window.setInterval(() => {
            if (typeof document !== "undefined" && document.visibilityState === "hidden") {
                return;
            }
            void refresh();
        }, MOBILE_ALARM_REFRESH_MS);
        const onVisible = () => { if (document.visibilityState === 'visible') void refresh(); };
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            cancelled = true;
            activeAbortController?.abort();
            activeAbortController = null;
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', onVisible);
            refreshMobileAlarmsRef.current = () => {};
            markers.forEach((marker) => marker.remove());
            markers.clear();
        };
    }, [alarmTimeWindow, isInit, mobileAlarmStreamsKey, scopedHref, showAlarmMarkers, showMobileUnits, t]);

    useEffect(() => {
        if (!leafletViewRef.current && !isInit) {
            // define base layers

            const osmLayer = L.tileLayer(OSM_TILE_URL, {
                attribution: 'Map data &copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
                minZoom: 1,
                maxZoom: 22,
                maxNativeZoom: 19,
                referrerPolicy: "strict-origin-when-cross-origin",
            });
            const esriLayer = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
                attribution: '&copy; <a href="https://www.esri.com/" target="_blank" rel="noopener noreferrer">Esri</a>, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community',
                maxZoom: 22,
                maxNativeZoom: 19,
                referrerPolicy: "strict-origin-when-cross-origin"
            });

            let view = new LeafletView({
                container: mapcontainer,
                destroyAfterMutation: false,
                layers: [],
                imageOverlays: [],
                autoZoomOnFirstMarker: false,
                baseLayers:{
                    [escapeHtml(t('osmStreets'))]: osmLayer,
                    [escapeHtml(t('esriSatellite'))]: esriLayer
                },
                overlayLayers: {},
                defaultLayer: osmLayer
            });
            view.map.options.zoomSnap = 0;
            view.map.options.zoomDelta = 0.5;
            const markUserAdjustedView = () => {
                if (!isProgrammaticViewChangeRef.current)
                    hasUserAdjustedViewRef.current = true;
            };
            view.map.on("dragstart", markUserAdjustedView);
            view.map.on("zoomstart", markUserAdjustedView);
            detachPopupNavigationRef.current?.();
            detachPopupNavigationRef.current = attachMapPopupNavigation(
                view.map.getContainer(),
                (dest, laneName) => {
                    if (laneName) {
                        dispatchRef.current(setCurrentLane(laneName));
                    }
                    routerRef.current.push(dest);
                },
            );

            const siteDiagramPane = view.map.createPane(SITE_DIAGRAM_PANE);
            siteDiagramPane.style.zIndex = String(SITE_DIAGRAM_PANE_Z_INDEX);
            siteDiagramPane.style.pointerEvents = "none";
            const laneMarkerPane = view.map.createPane(LANE_MARKER_PANE);
            laneMarkerPane.style.zIndex = String(LANE_MARKER_PANE_Z_INDEX);

            const activateOfflineGraticule = () => {
                if (onlineTileLoadedRef.current) return;
                if (offlinePmLayerRef.current && view.map.hasLayer(offlinePmLayerRef.current)) return;
                if (siteDiagramLayersRef.current.size > 0) return;
                if (!offlineGraticuleLayerRef.current) {
                    offlineGraticuleLayerRef.current = createOfflineGraticuleLayer(isDarkModeRef.current);
                }
                if (!view.map.hasLayer(offlineGraticuleLayerRef.current)) {
                    offlineGraticuleLayerRef.current.addTo(view.map);
                }
                setOfflineBasemapActive(true);
            };
            const deactivateOfflineGraticule = () => {
                if (offlineGraticuleLayerRef.current && view.map.hasLayer(offlineGraticuleLayerRef.current)) {
                    view.map.removeLayer(offlineGraticuleLayerRef.current);
                }
                setOfflineBasemapActive(false);
            };
            const onOnlineTileError = () => {
                activateOfflineGraticule();
            };
            const onOnlineTileLoad = () => {
                onlineTileLoadedRef.current = true;
                deactivateOfflineGraticule();
            };
            osmLayer.on("tileerror", onOnlineTileError);
            esriLayer.on("tileerror", onOnlineTileError);
            osmLayer.on("tileload", onOnlineTileLoad);
            esriLayer.on("tileload", onOnlineTileLoad);
            view.map.on("baselayerchange", (evt: L.LayersControlEvent) => {
                if (evt.layer === offlinePmLayerRef.current) {
                    deactivateOfflineGraticule();
                } else {
                    onlineTileLoadedRef.current = false;
                }
            });

            // LeafletView accepts a default layer, but explicitly enforce OSM
            // here so an empty map never depends on the layer-control state.
            if (!view.map.hasLayer(osmLayer))
                osmLayer.addTo(view.map);

            osmLayerRef.current = osmLayer;
            esriLayerRef.current = esriLayer;

            hasUserAdjustedViewRef.current = false;
            leafletViewRef.current = view;
            setIsInit(true);
        }

        return () =>{
            if(isInit && leafletViewRef.current != null){
                detachPopupNavigationRef.current?.();
                detachPopupNavigationRef.current = null;
                siteDiagramLayersRef.current.clear();
                siteDiagramBoundsRef.current = null;
                offlineBoundsRef.current = null;
                offlinePmLayerRef.current = null;
                offlineGraticuleLayerRef.current = null;
                onlineTileLoadedRef.current = false;
                osmLayerRef.current = null;
                esriLayerRef.current = null;
                laneMarkerLayersRef.current.clear();
                leafletViewRef.current.destroy();
                leafletViewRef.current = undefined;
            }
        }
    }, [isInit]);

    // Refresh offline graticule colors cleanly when the user toggles light/dark theme.
    useEffect(() => {
        const view = leafletViewRef.current;
        if (!view?.map || !offlineBasemapActive) return;
        if (offlineGraticuleLayerRef.current && view.map.hasLayer(offlineGraticuleLayerRef.current)) {
            view.map.removeLayer(offlineGraticuleLayerRef.current);
        }
        const refreshed = createOfflineGraticuleLayer(isDarkMode);
        offlineGraticuleLayerRef.current = refreshed;
        refreshed.addTo(view.map);
    }, [isDarkMode, offlineBasemapActive]);

    useEffect(() => {
        const view = leafletViewRef.current;
        if (!view?.map || !isInit) return;
        let cancelled = false;

        void (async () => {
            const activeMap = await fetchActiveOfflineMapInfo();
            if (cancelled || leafletViewRef.current !== view || !activeMap.active) {
                return;
            }
            const pmLayer = createLeafletPmTilesLayer(activeMap, language);
            if (!pmLayer) {
                return;
            }
            offlinePmLayerRef.current = pmLayer;
            if (isValidOfflineMapBounds(activeMap.bounds)) {
                offlineBoundsRef.current = L.latLngBounds(activeMap.bounds);
            }

            if (activeMap.defaultBasemap) {
                if (osmLayerRef.current && view.map.hasLayer(osmLayerRef.current)) {
                    view.map.removeLayer(osmLayerRef.current);
                }
                if (offlineGraticuleLayerRef.current && view.map.hasLayer(offlineGraticuleLayerRef.current)) {
                    view.map.removeLayer(offlineGraticuleLayerRef.current);
                }
                setOfflineBasemapActive(false);
                pmLayer.addTo(view.map);
            }

            // Replace LeafletView's anonymous base-layer control so operators can toggle
            // seamlessly between the Offline PMTiles pack, OSM Streets, and Esri Satellite.
            const existingCtrlEl = view.map.getContainer()?.querySelector('.leaflet-control-layers');
            if (existingCtrlEl && existingCtrlEl.parentElement) {
                existingCtrlEl.parentElement.removeChild(existingCtrlEl);
            }
            const offlineLabel = buildOfflineMapLayerLabel(activeMap);
            const baseLayers: Record<string, L.Layer> = {
                [offlineLabel]: pmLayer,
            };
            if (osmLayerRef.current) baseLayers[escapeHtml(t('osmStreets'))] = osmLayerRef.current;
            if (esriLayerRef.current) baseLayers[escapeHtml(t('esriSatellite'))] = esriLayerRef.current;
            L.control.layers(baseLayers, {}).addTo(view.map);

            if (!hasUserAdjustedViewRef.current
                && locationListRef.current.length === 0
                && !siteDiagramBoundsRef.current?.isValid()
                && offlineBoundsRef.current?.isValid()) {
                fitMapToActiveExtent(false);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [fitMapToActiveExtent, isInit, language, t]);

    useEffect(() => {
        if (previousLanguageRef.current === language) return;
        previousLanguageRef.current = language;

        if (leafletViewRef.current) {
            detachPopupNavigationRef.current?.();
            detachPopupNavigationRef.current = null;
            siteDiagramLayersRef.current.clear();
            siteDiagramBoundsRef.current = null;
            laneMarkerLayersRef.current.clear();
            leafletViewRef.current.destroy();
            leafletViewRef.current = null;
            setIsInit(false);
        }
    }, [language]);

    useEffect(() => {
        const view = leafletViewRef.current;
        if (!view || !isInit) return;

        const renderedLaneNames = new Set<string>();
        const now = Date.now();
        locationList.forEach((laneMarker) => {
            const {laneName, location, status} = laneMarker;
            renderedLaneNames.add(laneName);
            let iconKey: string;
            let markerIcon: L.Icon | L.DivIcon | null = null;
            if (laneMarker.mobile) {
                const lastSeenAt = walkerLastSeen(laneMarker.lastFixAt, deviceMessageAtRef.current.get(laneName));
                const state = walkerState(lastSeenAt, laneMarker.alarmUntil, status === 'Offline', now,
                    isMobileLiveAlarm(laneMarker.liveAlarm));
                const note = walkerTitleNote(state, lastSeenAt, laneMarker.lastPositionAt, laneMarker.fixTime, now,
                    Boolean(laneMarker.liveCounts));
                const title = note?.kind === 'noDataSince'
                    ? `${laneName} — ${t('mobileNoDataSince', {time: new Date(note.at).toLocaleTimeString()})}`
                    : note?.kind === 'positionAsOf'
                        ? `${laneName} — ${t('mobilePositionAsOf', {
                            time: new Date(note.at).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'}),
                        })}`
                        : laneName;
                iconKey = `mobile:${state}:${title}`;
                const existingMarker = laneMarkerLayersRef.current.get(laneName);
                const existingCached = existingMarker ? markerRenderCacheRef.current.get(existingMarker) : undefined;
                if (!existingMarker || existingCached?.iconKey !== iconKey) {
                    markerIcon = L.divIcon({
                        className: 'mobile-unit-marker',
                        iconSize: [30, 30],
                        iconAnchor: [15, 15],
                        popupAnchor: [0, -14],
                        html: walkerIconHtml(state, title),
                    });
                }
            } else {
                const iconUrl = getMarkerIcon(status);
                iconKey = `fixed:${iconUrl}`;
                const existingMarker = laneMarkerLayersRef.current.get(laneName);
                const existingCached = existingMarker ? markerRenderCacheRef.current.get(existingMarker) : undefined;
                if (!existingMarker || existingCached?.iconKey !== iconKey) {
                    markerIcon = L.icon({
                        iconUrl,
                        iconSize: LANE_MARKER_ICON_SIZE,
                        iconAnchor: LANE_MARKER_ICON_ANCHOR,
                    });
                }
            }
            const nextPopupHtml = getContent(laneName, status);
            let marker = laneMarkerLayersRef.current.get(laneName);
            const cached = marker ? markerRenderCacheRef.current.get(marker) : undefined;

            if (!marker) {
                marker = L.marker([location.lat, location.lon], {
                    icon: markerIcon!,
                    pane: LANE_MARKER_PANE,
                    zIndexOffset: 1000,
                    title: laneName,
                    alt: laneName,
                }).addTo(view.map);
                marker.bindTooltip(`<div class='popup-text-lane'>${escapeHtml(laneName)}</div>`, {
                    direction: 'center',
                    offset: L.point(-5, -15),
                });
                marker.on('click', () => dispatchRef.current(setCurrentLane(laneName)));
                marker.on('popupopen', () => {
                    const currentStatus = locationListRef.current.find((item) => item.laneName === laneName)?.status ?? 'None';
                    const latestHtml = popupContentRef.current(laneName, currentStatus);
                    const curCached = markerRenderCacheRef.current.get(marker!);
                    if (curCached?.popupHtml !== latestHtml) {
                        marker!.setPopupContent(latestHtml);
                        if (curCached) markerRenderCacheRef.current.set(marker!, {...curCached, popupHtml: latestHtml});
                    }
                });
                marker.bindPopup(nextPopupHtml, {
                    offset: L.point(-5, -15),
                    autoPanPaddingTopLeft: L.point(60, 16),
                    autoPanPaddingBottomRight: L.point(16, 16),
                });
                laneMarkerLayersRef.current.set(laneName, marker);
                markerRenderCacheRef.current.set(marker, {iconKey, popupHtml: nextPopupHtml});
            } else {
                const currentLatLng = marker.getLatLng();
                if (currentLatLng.lat !== location.lat || currentLatLng.lng !== location.lon) {
                    marker.setLatLng([location.lat, location.lon]);
                }
                if (cached?.iconKey !== iconKey && markerIcon) {
                    marker.setIcon(markerIcon);
                }
                if (!marker.getPopup()) {
                    marker.bindPopup(nextPopupHtml, {
                    offset: L.point(-5, -15),
                    autoPanPaddingTopLeft: L.point(60, 16),
                    autoPanPaddingBottomRight: L.point(16, 16),
                });
                } else if (cached?.popupHtml !== nextPopupHtml) {
                    marker.setPopupContent(nextPopupHtml);
                }
                markerRenderCacheRef.current.set(marker, {iconKey, popupHtml: nextPopupHtml});
            }
        });

        laneMarkerLayersRef.current.forEach((marker, laneName) => {
            if (!renderedLaneNames.has(laneName)) {
                view.map.removeLayer(marker);
                laneMarkerLayersRef.current.delete(laneName);
            }
        });
    }, [locationList, isInit, language, scopedHref, t, sweepTick]);

    useEffect(() => {
        if (!isInit || !laneExtentSignature)
            return;

        fitMapToActiveExtent(true);
        const frameId = window.requestAnimationFrame(() => {
            fitMapToActiveExtent(false);
        });

        return () => {
            window.cancelAnimationFrame(frameId);
        };
    }, [activeViewKey, fitMapToActiveExtent, isInit, laneExtentSignature]);

    useEffect(() => {
        const view = leafletViewRef.current;
        if (!view?.map || !isInit || typeof ResizeObserver === "undefined")
            return;

        const containerElement = document.getElementById(mapcontainer);
        if (!containerElement)
            return;

        let resizeFrameId: number | null = null;
        const observer = new ResizeObserver(() => {
            if (resizeFrameId !== null)
                window.cancelAnimationFrame(resizeFrameId);
            resizeFrameId = window.requestAnimationFrame(() => {
                if (leafletViewRef.current !== view)
                    return;
                if (!hasUserAdjustedViewRef.current) {
                    fitMapToActiveExtent(false);
                } else {
                    isProgrammaticViewChangeRef.current = true;
                    try {
                        view.map.invalidateSize({pan: false, animate: false});
                    } finally {
                        isProgrammaticViewChangeRef.current = false;
                    }
                }
            });
        });
        observer.observe(containerElement);

        return () => {
            observer.disconnect();
            if (resizeFrameId !== null)
                window.cancelAnimationFrame(resizeFrameId);
        };
    }, [fitMapToActiveExtent, isInit]);

    useEffect(() => {
        const view = leafletViewRef.current;
        if (!view || !isInit || !laneMapReady) {
            return;
        }

        let cancelled = false;
        let fitFrameId: number | null = null;

        type LoadedSiteDiagram = {
            node: INode,
            path: string,
            bounds: SiteDiagramBounds,
        };

        const loadSiteDiagram = async (node: INode): Promise<LoadedSiteDiagram | null> => {
            const oscarSystem = node.getOscarServiceSystem();
            if (!oscarSystem)
                return null;

            const oscarSystemDatastreams = [];
            const dataStreamsCol = await oscarSystem.searchDataStreams(
                new DataStreamFilter({validTime: "latest"}), 10);
            while (dataStreamsCol.hasNext()) {
                const datastreamResults = await dataStreamsCol.nextPage();
                oscarSystemDatastreams.push(...datastreamResults);
            }

            const siteDiagramStream = oscarSystemDatastreams.find(isSiteDiagramPathDataStream);
            if (!siteDiagramStream)
                return null;

            const observations = await siteDiagramStream.searchObservations(
                new ObservationFilter({resultTime: "latest"}), 1);
            const results = await observations.nextPage();
            const siteDiagram = results[0]?.result;
            if (!siteDiagram?.siteDiagramPath)
                return null;

            const bounds = toLeafletSiteDiagramBounds(siteDiagram.siteBoundingBox);
            if (!bounds) {
                console.warn(`Invalid site diagram bounds for ${node.name}`, siteDiagram.siteBoundingBox);
                return null;
            }

            const path = buildSiteDiagramUrl(siteDiagram.siteDiagramPath, node);
            node.setSiteMapPath(path);
            node.setLowerLeftBox(bounds[0]);
            node.setUpperRightBox(bounds[1]);
            return {node, path, bounds};
        };

        const renderSiteDiagrams = async () => {
            const diagramResults: Array<LoadedSiteDiagram | null> = await Promise.all(
                (nodes as INode[]).map(async (node: INode) => {
                    try {
                        return await loadSiteDiagram(node);
                    } catch (error) {
                        console.error(`Unable to load the site diagram for ${node.name}`, error);
                        return null;
                    }
                }));
            const diagrams: LoadedSiteDiagram[] = diagramResults.filter(
                (diagram): diagram is LoadedSiteDiagram => diagram !== null);

            if (cancelled || leafletViewRef.current !== view)
                return;

            siteDiagramLayersRef.current.forEach((layer) => view.map.removeLayer(layer));
            siteDiagramLayersRef.current.clear();

            const combinedBounds = L.latLngBounds([]);
            diagrams.forEach(({node, path, bounds}: LoadedSiteDiagram) => {
                const leafletBounds = L.latLngBounds(bounds);
                const overlay = view.addImageOverlay(path, leafletBounds, {
                    opacity: 0.85,
                    interactive: false,
                    pane: SITE_DIAGRAM_PANE,
                    alt: t('siteMapForNode', {name: node.name, id: node.id}),
                }) as L.ImageOverlay;

                overlay.on("load", () => overlay.bringToFront());
                overlay.on("error", () => console.error(`Unable to render the site diagram for ${node.name}: ${path}`));
                overlay.bringToFront();
                siteDiagramLayersRef.current.set(node.id, overlay);
                combinedBounds.extend(leafletBounds);
            });

            siteDiagramBoundsRef.current = diagrams.length > 0 ? combinedBounds : null;

            if (diagrams.length > 0) {
                if (offlineGraticuleLayerRef.current && view.map.hasLayer(offlineGraticuleLayerRef.current)) {
                    view.map.removeLayer(offlineGraticuleLayerRef.current);
                }
                setOfflineBasemapActive(false);
                view.autoZoomOnFirstMarker = false;
                // Fit to the active lane extent when lane locations exist, or
                // fall back to the uploaded site diagram extent when no lane
                // coordinates are available.
                fitFrameId = window.requestAnimationFrame(() => {
                    if (cancelled || leafletViewRef.current !== view)
                        return;

                    fitMapToActiveExtent(false);
                });
            }
        };

        void renderSiteDiagrams();
        return () => {
            cancelled = true;
            if (fitFrameId !== null)
                window.cancelAnimationFrame(fitFrameId);
        };
    }, [fitMapToActiveExtent, isInit, laneMap, laneMapReady, nodes, language]);

    const deviceMessageAtRef = useRef<Map<string, number>>(new Map());

    /** True when a portal lane's device streams, or a walker's fixes, heartbeats and live counts, have been quiet too long. */
    const isLaneSilent = (laneName: string, marker: LaneMarkerState, now: number): boolean => {
        if (marker.mobile)
            return walkerState(walkerLastSeen(marker.lastFixAt, deviceMessageAtRef.current.get(laneName)),
                undefined, false, now) === 'offline';
        const last = deviceMessageAtRef.current.get(laneName);
        return last != null && now - last > LANE_SILENCE_THRESHOLD_MS;
    };

    const updateLaneMarker = (laneName: string, updater: (marker: LaneMarkerState) => LaneMarkerState) => {
        setLocationList((prevState) => {
            let changed = false;
            const next = prevState.map((data) => {
                if (data.laneName !== laneName) return data;
                const updated = updater(data);
                changed ||= updated !== data;
                return updated;
            });
            return changed ? next : prevState;
        });
    };

    const updateLocationList = (laneName: string, newStatus: string) =>
        updateLaneMarker(laneName, (marker) =>
            marker.status === newStatus ? marker : {...marker, status: newStatus});

    function getMarkerIcon(status: string) {
        const normalizedStatus = typeof status === 'string' ? status : '';
        if (normalizedStatus === 'Alarm') return '/alarm.svg';
        if (normalizedStatus.includes('Fault')) return '/fault.svg';
        if (normalizedStatus === 'Offline') return '/offline.svg';
        return '/default.svg';
    }

    /***************content in popup************/
    function readingLabel(key: MobileReadingLabel): string {
        switch (key) {
            case "gamma": return t('gamma');
            case "dose": return t('mobileDoseRate');
            case "neutron": return t('neutron');
            case "detector": return t('detector');
            case "detectorBattery": return t('mobileDetectorBattery');
            case "phoneBattery": return t('mobilePhoneBattery');
        }
    }

    function getContent(laneName: string, status: string) {
        const normalizedStatus = typeof status === 'string' && status ? status : 'None';
        const statusKey = normalizedStatus.toLowerCase().replace(/[ -]/g, '');
        return buildLanePopupHtml({
            laneName,
            statusText: t('statusValue', {status: t(`status.${statusKey}`)}),
            href: buildLaneViewMapHref(scopedHref, laneName),
            viewLaneLabel: t('viewLane'),
            // phone lanes only: counts, dose, model and battery, escaped ("" for every other lane)
            readingsHtml: mobileReadingsHtml(mobileReadingsRef.current.get(laneName), readingLabel, language),
        });
    }

    // The realtime handlers outlive renders; let them build popups with this render's language.
    const popupContentRef = useRef(getContent);
    popupContentRef.current = getContent;

    /**
     * Records a phone lane's latest readings and puts them in its popup: redrawn at once if it is
     * open, and ready for when it is opened (no render follows a reading that changes no state).
     */
    function noteMobileReadings(laneName: string, update: MobileReadings, fillOnly = false) {
        if (Object.keys(update).length === 0) return;
        const current = mobileReadingsRef.current.get(laneName);
        mobileReadingsRef.current.set(laneName, fillOnly ? {...update, ...current} : {...current, ...update});
        const marker = laneMarkerLayersRef.current.get(laneName);
        if (!marker?.getPopup() || !marker.isPopupOpen()) return;
        const status = locationListRef.current.find((item) => item.laneName === laneName)?.status ?? 'None';
        const html = popupContentRef.current(laneName, status);
        const cached = markerRenderCacheRef.current.get(marker);
        if (cached?.popupHtml === html) return;
        marker.setPopupContent(html);
        if (cached) markerRenderCacheRef.current.set(marker, {...cached, popupHtml: html});
    }

    return (
        <Box sx={{position: 'relative', display: 'flex', flexDirection: 'column', width: '100%', height}}>
            {offlineBasemapActive && !offlineBannerDismissed && (
                <Alert
                    severity="info"
                    onClose={() => setOfflineBannerDismissed(true)}
                    data-testid="map-offline-basemap-banner"
                    sx={{
                        flexShrink: 0,
                        borderRadius: 0,
                        py: 0.25,
                        px: 1.25,
                        alignItems: 'center',
                        '& .MuiAlert-message': {py: 0.25},
                    }}
                >
                    <Stack direction="row" spacing={1} useFlexGap sx={{flexWrap: 'wrap', alignItems: 'center'}}>
                        <Typography variant="caption" sx={{fontWeight: 500}}>
                            {t('mapOfflineBasemapNotice')}
                        </Typography>
                        <Link
                            href={scopedHref('/extensions')}
                            style={{fontSize: '0.75rem', fontWeight: 600, color: 'inherit', textDecoration: 'underline'}}
                            data-testid="map-offline-extensions-link"
                        >
                            {t('mapOfflineConfigurePmTiles')}
                        </Link>
                        <Typography variant="caption" aria-hidden="true">·</Typography>
                        <Link
                            href={scopedHref('/admin')}
                            style={{fontSize: '0.75rem', fontWeight: 600, color: 'inherit', textDecoration: 'underline'}}
                            data-testid="map-offline-admin-link"
                        >
                            {t('mapOfflineUploadSiteDiagram')}
                        </Link>
                    </Stack>
                </Alert>
            )}
            <Box
                id={mapcontainer}
                sx={{flex: 1, minHeight: 0, width: '100%'}}
            />
        </Box>
    );
}
