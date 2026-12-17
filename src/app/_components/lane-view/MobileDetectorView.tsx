"use client";

/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import React, {useEffect, useState} from "react";
import {Box, Chip, Divider, Grid, Paper, Stack, Typography} from "@mui/material";
import DirectionsWalkRoundedIcon from "@mui/icons-material/DirectionsWalkRounded";
import GpsFixedRoundedIcon from "@mui/icons-material/GpsFixedRounded";
import GpsOffRoundedIcon from "@mui/icons-material/GpsOffRounded";
import SensorsRoundedIcon from "@mui/icons-material/SensorsRounded";
import {EventType} from "osh-js/source/core/event/EventType";
import {
    acquireSharedConnection,
    findRealtimeDataSourceForStream,
    LaneMapEntry,
    type SharedConnectionLease,
} from "@/lib/data/oscar/LaneCollection";
import {removeRealtimeEventSubscription} from "@/lib/data/oscar/RealtimeEventNotification";
import {getGammaGrossCount, getNeutronGrossCount} from "@/app/utils/ChartUtils";
import {
    isD5RadiometricStatusDataStream,
    isD5SpectrumDataStream,
    isDeviceStatusDataStream,
    isForegroundDataStream,
    isGammaDataStream,
    isKromekD5Lane,
    isMobileDetectorLane,
    isMobileGpsDataStream,
    isNeutronDataStream,
    isPhoneDetectorLane,
} from "@/lib/data/oscar/Utilities";
import {toLaneMapLocation, toLaneMapLocationFromSystem} from "@/app/_components/maps/MapUtils";
import ChartLane from "@/app/_components/lane-view/ChartLane";
import N42Chart from "@/app/_components/n42/N42Chart";
import VideoMedia from "@/app/_components/lane-view/VideoMedia";
import {getUniqueVideoControlStreams} from "@/app/_components/lane-view/VideoStreamUtils";
import EventTable from "@/app/_components/event-table/EventTable";
import {useLanguage} from "@/app/contexts/LanguageContext";

interface TelemetrySnapshot {
    doseRateUsvH: number | null;
    gammaCounts: number | null;
    neutronCounts: number | null;
    alarmActive: boolean;
    detectorLabel: string | null;
    lat: number | null;
    lon: number | null;
    lastDataAt: number | null;
}

function isLiveAlarmStateString(value: unknown): boolean {
    if (typeof value !== "string") return false;
    const norm = value.trim().toLowerCase();
    return norm === "alarm" || norm === "gamma" || norm === "neutron" || norm === "gamma - neutron";
}

export function MobileDetectorSummaryCard({
    entry,
    currentLane,
}: {
    entry: LaneMapEntry;
    currentLane: string;
}) {
    const {t} = useLanguage();
    const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(() => {
        const seeded = toLaneMapLocationFromSystem(entry?.laneSystem);
        return {
            doseRateUsvH: null,
            gammaCounts: null,
            neutronCounts: null,
            alarmActive: false,
            detectorLabel: null,
            lat: seeded?.lat ?? null,
            lon: seeded?.lon ?? null,
            lastDataAt: null,
        };
    });

    useEffect(() => {
        let active = true;
        const subscriptions: Array<{
            source: any;
            handler: (msg: any) => void;
            lease: SharedConnectionLease;
        }> = [];

        const attach = (ds: any, onData: (data: any) => void) => {
            const rt = findRealtimeDataSourceForStream(entry, ds);
            if (!rt) return;
            if (rt.properties?.mqttOpts) rt.properties.mqttOpts.shared = true;
            const handler = (msg: any) => {
                if (!active) return;
                const data = msg?.values?.[0]?.data;
                if (data) onData(data);
            };
            rt.subscribe(handler, [EventType.DATA]);
            const lease = acquireSharedConnection(rt);
            subscriptions.push({source: rt, handler, lease});
            void lease.ready.catch(() => {});
        };

        (entry.datastreams ?? []).forEach((ds: any) => {
            if (isMobileGpsDataStream(ds)) {
                attach(ds, (data) => {
                    const fix = toLaneMapLocation(data);
                    if (!fix || (fix.lat === 0 && fix.lon === 0)) return;
                    setTelemetry((prev) => ({
                        ...prev,
                        lat: fix.lat,
                        lon: fix.lon,
                        lastDataAt: Date.now(),
                    }));
                });
            } else if (isD5SpectrumDataStream(ds)) {
                attach(ds, (data) => {
                    setTelemetry((prev) => ({
                        ...prev,
                        doseRateUsvH: typeof data.doseRate === "number" ? data.doseRate : prev.doseRateUsvH,
                        gammaCounts: typeof data.gammaCounts === "number" ? data.gammaCounts : prev.gammaCounts,
                        neutronCounts: typeof data.neutronCounts === "number" ? data.neutronCounts : prev.neutronCounts,
                        lastDataAt: Date.now(),
                    }));
                });
            } else if (isD5RadiometricStatusDataStream(ds)) {
                attach(ds, (data) => {
                    const alarm = Boolean(
                        data.doseAlarmActive || data.gammaCpsAlarmActive || data.neutronCpsAlarmActive,
                    );
                    setTelemetry((prev) => ({
                        ...prev,
                        alarmActive: alarm,
                        lastDataAt: Date.now(),
                    }));
                });
            } else if (isForegroundDataStream(ds)) {
                // RS-350 foregroundReport records carry gammaGrossCount / neutronGrossCount
                // (RADHelper.createGammaGrossCount / createNeutronGrossCount), not the D5
                // spectrum's gammaCounts / neutronCounts.
                attach(ds, (data) => {
                    const gamma = getGammaGrossCount(data);
                    const neutron = getNeutronGrossCount(data)
                        ?? (typeof data.neutronCounts === "number" ? data.neutronCounts : undefined);
                    setTelemetry((prev) => ({
                        ...prev,
                        doseRateUsvH: typeof data.dose === "number" ? data.dose : prev.doseRateUsvH,
                        gammaCounts: gamma ?? prev.gammaCounts,
                        neutronCounts: neutron ?? prev.neutronCounts,
                        lastDataAt: Date.now(),
                    }));
                });
            } else if (isGammaDataStream(ds)) {
                attach(ds, (data) => {
                    const gamma = getGammaGrossCount(data);
                    const dose = typeof data.dose === "number" && Number.isFinite(data.dose) ? data.dose : null;
                    setTelemetry((prev) => ({
                        ...prev,
                        doseRateUsvH: dose ?? prev.doseRateUsvH,
                        gammaCounts: gamma ?? prev.gammaCounts,
                        alarmActive: isLiveAlarmStateString(data.alarmState),
                        lastDataAt: Date.now(),
                    }));
                });
            } else if (isNeutronDataStream(ds)) {
                attach(ds, (data) => {
                    const neutron = getNeutronGrossCount(data);
                    setTelemetry((prev) => ({
                        ...prev,
                        neutronCounts: neutron ?? prev.neutronCounts,
                        alarmActive: prev.alarmActive || isLiveAlarmStateString(data.alarmState),
                        lastDataAt: Date.now(),
                    }));
                });
            } else if (isDeviceStatusDataStream(ds)) {
                attach(ds, (data) => {
                    const rawDetector = typeof data.detector === "string" ? data.detector.trim() : "";
                    const rawModel = typeof data.model === "string" ? data.model.trim() : "";
                    const nextLabel = rawDetector || rawModel || null;
                    setTelemetry((prev) => ({
                        ...prev,
                        detectorLabel: nextLabel ?? prev.detectorLabel,
                        lastDataAt: Date.now(),
                    }));
                });
            }
        });

        return () => {
            active = false;
            subscriptions.forEach(({source, handler, lease}) => {
                removeRealtimeEventSubscription(source, handler);
                void lease.release().catch(() => {});
            });
        };
    }, [entry]);

    const hasValidGps = telemetry.lat != null && telemetry.lon != null
        && !(Math.abs(telemetry.lat) < 1e-6 && Math.abs(telemetry.lon) < 1e-6);
    const detectorModel = isPhoneDetectorLane(entry)
        ? (telemetry.detectorLabel ? `OSCAR-MIKE · ${telemetry.detectorLabel}` : "OSCAR-MIKE")
        : isKromekD5Lane(entry)
            ? "Kromek D5"
            : "RS-350";

    return (
        <Paper
            variant="outlined"
            data-testid="mobile-detector-summary-card"
            sx={{p: 2.5, height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 2}}
        >
            <Stack spacing={1.5}>
                <Stack
                    direction="row"
                    spacing={1}
                    sx={{
                        alignItems: "center",
                        justifyContent: "space-between",
                        flexWrap: "wrap"
                    }}>
                    <Stack direction="row" spacing={1} sx={{
                        alignItems: "center"
                    }}>
                        <DirectionsWalkRoundedIcon color="primary"/>
                        <Typography variant="subtitle1" sx={{
                            fontWeight: 700
                        }}>
                            {currentLane} · {detectorModel}
                        </Typography>
                    </Stack>
                    <Chip
                        size="small"
                        color={telemetry.alarmActive ? "error" : telemetry.lastDataAt ? "success" : "default"}
                        icon={<SensorsRoundedIcon/>}
                        label={telemetry.alarmActive ? t("status.alarm") : telemetry.lastDataAt ? t("online") : t("waiting")}
                        data-testid="mobile-detector-live-status-chip"
                    />
                </Stack>
                <Divider/>
                <Grid container spacing={1.5}>
                    <Grid
                        size={{
                            xs: 12,
                            sm: 6
                        }}>
                        <Typography variant="caption" sx={{
                            color: "text.secondary"
                        }}>
                            {t("gpsLocation")}
                        </Typography>
                        <Stack
                            direction="row"
                            spacing={0.75}
                            sx={{
                                alignItems: "center",
                                mt: 0.25
                            }}>
                            {hasValidGps ? (
                                <>
                                    <GpsFixedRoundedIcon fontSize="small" color="success"/>
                                    <Typography variant="body2" sx={{fontFamily: "monospace"}} data-testid="mobile-detector-gps-value">
                                        {telemetry.lat!.toFixed(5)}, {telemetry.lon!.toFixed(5)}
                                    </Typography>
                                </>
                            ) : (
                                <>
                                    <GpsOffRoundedIcon fontSize="small" color="disabled"/>
                                    <Typography variant="body2" data-testid="mobile-detector-gps-indoor" sx={{
                                        color: "text.secondary"
                                    }}>
                                        {t("mobileGpsUnavailable")}
                                    </Typography>
                                </>
                            )}
                        </Stack>
                    </Grid>
                    <Grid
                        size={{
                            xs: 12,
                            sm: 6
                        }}>
                        <Typography variant="caption" sx={{
                            color: "text.secondary"
                        }}>
                            {t("lastUpdate")}
                        </Typography>
                        <Typography variant="body2" sx={{mt: 0.25}}>
                            {telemetry.lastDataAt ? new Date(telemetry.lastDataAt).toLocaleTimeString() : t("waitingForTelemetry")}
                        </Typography>
                    </Grid>
                    {telemetry.doseRateUsvH != null && (
                        <Grid
                            size={{
                                xs: 6,
                                sm: 4
                            }}>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("estimatedDose")}
                            </Typography>
                            <Typography variant="body2" sx={{
                                fontWeight: 600
                            }}>
                                {telemetry.doseRateUsvH.toFixed(3)} µSv/h
                            </Typography>
                        </Grid>
                    )}
                    {telemetry.gammaCounts != null && (
                        <Grid
                            size={{
                                xs: 6,
                                sm: 4
                            }}>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("gamma")}
                            </Typography>
                            <Typography variant="body2" sx={{
                                fontWeight: 600
                            }}>
                                {telemetry.gammaCounts.toLocaleString()} {t("counts")}
                            </Typography>
                        </Grid>
                    )}
                    {telemetry.neutronCounts != null && (
                        <Grid
                            size={{
                                xs: 6,
                                sm: 4
                            }}>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("neutron")}
                            </Typography>
                            <Typography variant="body2" sx={{
                                fontWeight: 600
                            }}>
                                {telemetry.neutronCounts.toLocaleString()} {t("counts")}
                            </Typography>
                        </Grid>
                    )}
                </Grid>
            </Stack>
            <Typography variant="caption" sx={{
                color: "text.secondary"
            }}>
                {t("mobileFaultsNotMonitored")}
            </Typography>
        </Paper>
    );
}

/**
 * Dedicated lane view for Kromek D5 detectors (mobile walkers and camera-equipped portals):
 * renders the live 4,096-channel spectrumBins chart alongside either live camera video (when
 * cameras are attached) or the mobile detector status/GPS summary card, plus occupancy history.
 */
export default function KromekD5LaneView({
    entry,
    currentLane,
    laneMap,
    instanceId,
}: {
    entry: LaneMapEntry;
    currentLane: string;
    laneMap: Map<string, LaneMapEntry>;
    instanceId?: string;
}) {
    const {t} = useLanguage();
    const [spectrumSource, setSpectrumSource] = useState<any>(undefined);

    useEffect(() => {
        const ds = (entry.datastreams ?? []).find((candidate: any) => isD5SpectrumDataStream(candidate));
        const rt = ds ? findRealtimeDataSourceForStream(entry, ds) : undefined;
        if (rt?.properties?.mqttOpts) {
            rt.properties.mqttOpts.shared = true;
        }
        setSpectrumSource(rt);
    }, [entry]);

    useEffect(() => {
        if (!spectrumSource) return;
        const lease = acquireSharedConnection(spectrumSource);
        void lease.ready.catch((error) => {
            console.warn("Unable to connect Kromek D5 spectrum stream", error);
        });
        return () => {
            void lease.release().catch((error) => {
                console.warn("Unable to disconnect Kromek D5 spectrum stream", error);
            });
        };
    }, [spectrumSource, currentLane]);

    const hasCameras = !isMobileDetectorLane(entry) && getUniqueVideoControlStreams(entry).length > 0;

    return (
        <>
            <Grid container spacing={2} sx={{width: "100%", mt: 1}} data-testid="kromek-d5-lane-view">
                <Grid size={12}>
                    <Paper variant="outlined" sx={{width: "100%", p: 2, overflow: "hidden"}}>
                        <Grid container spacing={2}>
                            <Grid
                                size={{
                                    xs: 12,
                                    md: 7
                                }}>
                                <N42Chart
                                    laneName={currentLane}
                                    datasource={spectrumSource}
                                    title={t("d5RealtimeSpectrum")}
                                    yCurve={t("counts")}
                                    yValue="spectrumBins"
                                    chartId={`chart-d5-spectrum-${instanceId ?? currentLane}`}
                                />
                            </Grid>
                            <Grid
                                size={{
                                    xs: 12,
                                    md: 5
                                }}>
                                {hasCameras ? (
                                    <VideoMedia currentLane={currentLane}/>
                                ) : (
                                    <MobileDetectorSummaryCard entry={entry} currentLane={currentLane}/>
                                )}
                            </Grid>
                        </Grid>
                    </Paper>
                </Grid>
            </Grid>

            <Grid container spacing={2} sx={{width: "100%", mt: 1}}>
                <Grid size={12}>
                    <Paper variant="outlined" sx={{width: "100%", p: 2}}>
                        <Box sx={{width: "100%", height: {xs: 400, sm: 500, md: 600, lg: 800}}}>
                            <EventTable
                                tableMode="lanelog"
                                laneMap={laneMap}
                                viewLane
                                viewAdjudicated
                                currentLane={currentLane}
                            />
                        </Box>
                    </Paper>
                </Grid>
            </Grid>
        </>
    );
}

/**
 * Dedicated lane view for OSCAR-MIKE Android phone detectors: renders the live gamma/neutron
 * count chart alongside the mobile detector GPS/telemetry summary card and the occupancy log,
 * without fixed-portal camera placeholders, fault tables, or portal long-term health panels.
 */
export function PhoneDetectorLaneView({
    entry,
    currentLane,
    laneMap,
    gammaDS,
    neutronDS,
}: {
    entry: LaneMapEntry;
    currentLane: string;
    laneMap: Map<string, LaneMapEntry>;
    gammaDS?: any;
    neutronDS?: any;
}) {
    const [, setChartReady] = useState(false);

    useEffect(() => {
        const sources = [gammaDS, neutronDS].filter(Boolean);
        if (sources.length === 0) return;

        let active = true;
        const leases = sources.map((source) => {
            const lease = acquireSharedConnection(source);
            void lease.ready.catch((error) => {
                if (active) {
                    console.warn("Unable to connect phone lane chart stream", error);
                }
            });
            return lease;
        });

        return () => {
            active = false;
            leases.forEach((lease) => {
                void lease.release().catch((error) => {
                    console.warn("Unable to disconnect phone lane chart stream", error);
                });
            });
        };
    }, [currentLane, gammaDS, neutronDS]);

    return (
        <>
            <Grid container spacing={2} sx={{width: "100%", mt: 1}} data-testid="phone-detector-lane-view">
                <Grid size={12}>
                    <Paper variant="outlined" sx={{width: "100%", p: 2, overflow: "hidden"}}>
                        <Grid container spacing={2}>
                            <Grid
                                size={{
                                    xs: 12,
                                    md: 7
                                }}>
                                <ChartLane
                                    laneName={currentLane}
                                    setChartReady={setChartReady}
                                    datasources={{
                                        gamma: gammaDS,
                                        neutron: neutronDS,
                                        threshold: undefined,
                                    }}
                                />
                            </Grid>
                            <Grid
                                size={{
                                    xs: 12,
                                    md: 5
                                }}>
                                <MobileDetectorSummaryCard entry={entry} currentLane={currentLane}/>
                            </Grid>
                        </Grid>
                    </Paper>
                </Grid>
            </Grid>

            <Grid container spacing={2} sx={{width: "100%", mt: 1}}>
                <Grid size={12}>
                    <Paper variant="outlined" sx={{width: "100%", p: 2}}>
                        <Box sx={{width: "100%", height: {xs: 400, sm: 500, md: 600, lg: 800}}}>
                            <EventTable
                                tableMode="lanelog"
                                laneMap={laneMap}
                                viewLane
                                viewAdjudicated
                                currentLane={currentLane}
                            />
                        </Box>
                    </Paper>
                </Grid>
            </Grid>
        </>
    );
}
