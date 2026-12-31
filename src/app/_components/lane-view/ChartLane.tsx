"use client";

import {Grid, Stack, ToggleButton, ToggleButtonGroup, Typography, useTheme} from "@mui/material";
import ConSysApi from "osh-js/source/core/datasource/consysapi/ConSysApi.datasource";
import React, {useEffect, useRef, useState} from "react";
import ChartJsView from "osh-js/source/core/ui/view/chart/ChartJsView";
import {
    createGammaDetectorViewCurves,
    createGammaViewCurve,
    createNeutronDetectorViewCurves,
    createNeutronViewCurve,
    createThresholdViewCurve,
    destroyChartView,
    DETECTOR_DATASET_OPTIONS,
    type DetectorPlotLayout,
    getStoredDetectorPlotLayout,
    LIVE_CHART_MAX_VALUES,
    patchChartViewMultiCurveSync,
    setStoredDetectorPlotLayout,
    sortTooltipByHighestCps,
} from "@/app/utils/ChartUtils";
import {useLanguage} from '@/app/contexts/LanguageContext';
import {applyChartThemeToOptions, syncChartInstanceTheme} from "@/app/utils/chartTheme";

export class ChartInterceptProps {
    laneName: string;
    datasources: {
        gamma: typeof ConSysApi,
        neutron: typeof ConSysApi,
        threshold: typeof ConSysApi
    };
    setChartReady: (ready: boolean) => void;
    /** Unique DOM container suffix when multiple ChartWidgets mount on a custom dashboard. */
    instanceId?: string;
}
type ChartMode = 'total' | 'gamma' | 'neutron';

const BASE_NEUTRON_DETECTOR_IDS = [
    "neutron-detector-1",
    "neutron-detector-2",
    "neutron-detector-3",
    "neutron-detector-4",
];

const BASE_GAMMA_DETECTOR_IDS = [
    "gamma-detector-1",
    "gamma-detector-2",
    "gamma-detector-3",
    "gamma-detector-4",
];

export default function ChartLane({laneName, datasources, setChartReady, instanceId}: ChartInterceptProps) {
    const {t} = useLanguage();
    const theme = useTheme();
    const paletteMode = theme.palette.mode;
    const paletteModeRef = useRef(paletteMode);
    paletteModeRef.current = paletteMode;
    const idSuffix = instanceId ? `-${instanceId}` : "";
    const gammaChartID = `chart-view-gamma${idSuffix}`;
    const neutronChartID = `chart-view-neutron${idSuffix}`;
    const combinedGammaChartID = `gamma-detectors-combined${idSuffix}`;
    const combinedNeutronChartID = `neutron-detectors-combined${idSuffix}`;
    const gammaDetectorChartIds = React.useMemo(
        () => BASE_GAMMA_DETECTOR_IDS.map((base) => `${base}${idSuffix}`),
        [idSuffix],
    );
    const neutronDetectorChartIds = React.useMemo(
        () => BASE_NEUTRON_DETECTOR_IDS.map((base) => `${base}${idSuffix}`),
        [idSuffix],
    );

    const [mode, setMode] = useState<ChartMode>('total');
    const [detectorLayout, setDetectorLayout] = useState<DetectorPlotLayout>(() => getStoredDetectorPlotLayout());
    const chartViewsRef = useRef<any[]>([]);

    const createOptions = (title: string, isCombinedDetectorPlot = false) => applyChartThemeToOptions({
        ...(isCombinedDetectorPlot
            ? {
                interaction: {
                    mode: 'index' as const,
                    intersect: false,
                },
            }
            : {}),
        plugins: {
            title: {
                display: true,
                text: title,
                font: {size: 14, weight: 'bold' as const},
                align: 'center' as const,
                position: 'top' as const,
            },
            legend: {display: true, align: 'center' as const, position: 'bottom' as const},
            ...(isCombinedDetectorPlot
                ? {
                    tooltip: {
                        itemSort: sortTooltipByHighestCps,
                    },
                }
                : {}),
        },
        responsive: true,
        scales: {
            x: {
                title: {
                    display: true,
                    text: t('time'),
                    padding: 5
                },
                type: 'time'
            },
            y: {
                title: {
                    display: true,
                    text: 'CPS'
                },
                display: true,
                position: 'left' as const,
                grid: {
                    beginAtZero: false
                },
            },
        },
    }, paletteModeRef.current);

    useEffect(() => {
        const labels = { time: t('time'), gamma: t('gamma'), neutron: t('neutron'), threshold: t('threshold') };
        const views: any[] = [];

        const addChart = (
            container: string,
            layers: any[],
            title: string,
            isCombinedDetectorPlot = false,
            useCleanDetectorLines = false,
        ) => {
            if (layers.length === 0 || !document.getElementById(container)) return;

            const view = new ChartJsView({
                type: 'line',
                container,
                layers,
                css: 'chart-view',
                destroyAfterMutation: false,
                refreshRate: 0,
                ...(useCleanDetectorLines ? {datasetOptions: DETECTOR_DATASET_OPTIONS} : {}),
                options: createOptions(title, isCombinedDetectorPlot),
            });
            patchChartViewMultiCurveSync(view, false);
            syncChartInstanceTheme(view, paletteModeRef.current);
            views.push(view);
        };

        if (mode === 'total') {
            const gammaLayers = [
                createGammaViewCurve(datasources.gamma, labels, LIVE_CHART_MAX_VALUES),
                createThresholdViewCurve(datasources.threshold, labels, LIVE_CHART_MAX_VALUES),
            ].filter(Boolean);
            const neutronLayers = [createNeutronViewCurve(datasources.neutron, labels, LIVE_CHART_MAX_VALUES)].filter(Boolean);

            addChart(gammaChartID, gammaLayers, t('gammaChart'));
            addChart(neutronChartID, neutronLayers, t('neutronChart'));
        } else {
            const curves = mode === 'gamma'
                ? createGammaDetectorViewCurves(datasources.gamma, labels, LIVE_CHART_MAX_VALUES)
                : createNeutronDetectorViewCurves(datasources.neutron, labels, LIVE_CHART_MAX_VALUES);

            if (detectorLayout === 'combined') {
                const combinedContainerId = mode === 'gamma'
                    ? combinedGammaChartID
                    : combinedNeutronChartID;
                const combinedTitle = mode === 'gamma'
                    ? t('chartModeGammaDetectors')
                    : t('chartModeNeutronDetectors');
                addChart(combinedContainerId, curves, combinedTitle, true, true);
            } else {
                const chartLabel = t('detector');
                const chartIds = mode === 'gamma'
                    ? gammaDetectorChartIds
                    : neutronDetectorChartIds;

                curves.forEach((curve, index) => {
                    addChart(chartIds[index], [curve], `${chartLabel} ${index + 1}`, false, true);
                });
            }
        }

        chartViewsRef.current = views;
        return () => {
            views.forEach(destroyChartView);
            chartViewsRef.current = [];
        };
    }, [
        combinedGammaChartID,
        combinedNeutronChartID,
        datasources.gamma,
        datasources.neutron,
        datasources.threshold,
        detectorLayout,
        gammaChartID,
        gammaDetectorChartIds,
        laneName,
        mode,
        neutronChartID,
        neutronDetectorChartIds,
        t,
    ]);

    useEffect(() => {
        chartViewsRef.current.forEach((view) => syncChartInstanceTheme(view, paletteMode));
    }, [paletteMode]);

    useEffect(() => {
        const ready = Boolean(datasources.gamma || datasources.neutron);
        setChartReady(ready);

        return () => setChartReady(false);
    }, [datasources.gamma, datasources.neutron, setChartReady]);

    const handleToggle = (event: React.MouseEvent<HTMLElement>, newView: ChartMode | null) => {
        if (newView) setMode(newView);
    };

    const handleDetectorLayoutChange = (
        event: React.MouseEvent<HTMLElement>,
        nextLayout: DetectorPlotLayout | null,
    ) => {
        if (!nextLayout) return;
        setDetectorLayout(nextLayout);
        setStoredDetectorPlotLayout(nextLayout);
    };

    const renderToggleButtons = () => (
        <Grid size={12}>
            <Stack
                direction={{xs: "column", sm: "row"}}
                spacing={1.5}
                useFlexGap
                sx={{
                    alignItems: {xs: "flex-start", sm: "center"},
                    justifyContent: "space-between",
                    flexWrap: "wrap"
                }}>
                <ToggleButtonGroup
                    aria-label="chart mode"
                    exclusive
                    onChange={handleToggle}
                    size="small"
                    value={mode}
                >
                    <ToggleButton value="total" data-testid="lane-chart-mode-total">
                        {t('chartModeTotal')}
                    </ToggleButton>
                    <ToggleButton value="gamma" data-testid="lane-chart-mode-gamma">
                        {t('chartModeGammaDetectors')}
                    </ToggleButton>
                    <ToggleButton value="neutron" data-testid="lane-chart-mode-neutron">
                        {t('chartModeNeutronDetectors')}
                    </ToggleButton>
                </ToggleButtonGroup>
                {mode !== 'total' && (
                    <ToggleButtonGroup
                        aria-label={t('detectorPlotLayout')}
                        exclusive
                        onChange={handleDetectorLayoutChange}
                        size="small"
                        value={detectorLayout}
                        data-testid="lane-detector-layout-toggle-group"
                    >
                        <ToggleButton value="combined" data-testid="lane-detector-layout-combined">
                            {t('combinedPlot')}
                        </ToggleButton>
                        <ToggleButton value="separate" data-testid="lane-detector-layout-separate">
                            {t('separateAccessibilityPlots')}
                        </ToggleButton>
                    </ToggleButtonGroup>
                )}
            </Stack>
        </Grid>
    );

    const renderTotalCharts = () => (
        <Grid container size={12}>
            <Grid
                size={{
                    xs: 12,
                    md: 6
                }}>
                <div
                    id={gammaChartID}
                    style={{
                        marginBottom: 25,
                        height: '360px'
                    }}
                />
            </Grid>
            <Grid
                size={{
                    xs: 12,
                    md: 6
                }}>
                <div
                    id={neutronChartID}
                    style={{
                        marginBottom: 25,
                        height: '360px'
                    }}
                />
            </Grid>
        </Grid>
    );

    const renderDetectorCharts = (activeMode: Exclude<ChartMode, 'total'>) => {
        if (detectorLayout === 'combined') {
            const combinedChartId = activeMode === 'gamma'
                ? combinedGammaChartID
                : combinedNeutronChartID;

            return (
                <Grid container spacing={2} size={12}>
                    <Grid size={12}>
                        <div
                            id={combinedChartId}
                            data-testid={`lane-${activeMode}-detectors-combined`}
                            style={{height: '380px'}}
                        />
                    </Grid>
                </Grid>
            );
        }

        const chartIds = activeMode === 'gamma'
            ? gammaDetectorChartIds
            : neutronDetectorChartIds;

        return (
            <Grid container spacing={2} data-testid={`lane-${activeMode}-detectors-separate`} size={12}>
                {chartIds.map(chartId => (
                    <Grid
                        key={chartId}
                        size={{
                            xs: 12,
                            md: 6
                        }}>
                        <div id={chartId} style={{height: '360px'}}/>
                    </Grid>
                ))}
            </Grid>
        );
    };

    const renderChartsByMode = () => {
        switch (mode) {
            case "total":
                return (
                    <>
                        {renderToggleButtons()}
                        {renderTotalCharts()}
                    </>
                );
            case "gamma":
                return (
                    <>
                        {renderToggleButtons()}
                        {renderDetectorCharts("gamma")}
                    </>
                );

            case "neutron":
                return (
                    <>
                        {renderToggleButtons()}
                        {renderDetectorCharts("neutron")}
                    </>
                );

        }
    }

    return (
        <Grid container spacing={2} sx={{
            alignItems: "center"
        }}>
            {renderChartsByMode()}
            <Grid size={12}>
                <Typography
                    variant="caption"
                    data-testid="live-chart-window-note"
                    sx={{
                        color: "text.secondary",
                        display: "block",
                        px: 1,
                        textWrap: "pretty"
                    }}>
                    {t('liveChartRollingWindowNotice', {max: LIVE_CHART_MAX_VALUES})}
                </Typography>
            </Grid>
        </Grid>
    );
}
