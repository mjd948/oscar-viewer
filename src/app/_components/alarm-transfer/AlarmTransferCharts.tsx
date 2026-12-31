"use client";

import React, {useEffect, useRef} from "react";
import {Box, Grid, Typography, useTheme} from "@mui/material";
import {Chart, registerables} from "chart.js";
import {AlarmTransferPayload, CompactAlarmSeries} from "@/lib/data/oscar/AlarmQrTransfer";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {applyChartThemeToOptions, syncChartInstanceTheme} from "@/app/utils/chartTheme";

Chart.register(...registerables);

function points(series: CompactAlarmSeries): {x: number; y: number}[] {
    return (series.points ?? []).map(([milliseconds, value]) => ({x: milliseconds / 1000, y: value}));
}

function syncPlotAreaAttributes(chart: Chart): void {
    const canvas = chart.canvas;
    const area = chart.chartArea;
    if (!canvas || !area) return;
    const scaleX = canvas.clientWidth > 0 ? canvas.width / canvas.clientWidth : (chart.currentDevicePixelRatio || 1);
    const scaleY = canvas.clientHeight > 0 ? canvas.height / canvas.clientHeight : (chart.currentDevicePixelRatio || 1);
    canvas.dataset.plotLeft = String(Math.max(0, Math.floor(area.left * scaleX)));
    canvas.dataset.plotTop = String(Math.max(0, Math.floor(area.top * scaleY)));
    canvas.dataset.plotRight = String(Math.min(canvas.width, Math.ceil(area.right * scaleX)));
    canvas.dataset.plotBottom = String(Math.min(canvas.height, Math.ceil(area.bottom * scaleY)));
}

const plotAreaDatasetPlugin = {
    id: "oscarPlotAreaDataset",
    afterDraw(chart: Chart) {
        syncPlotAreaAttributes(chart);
    },
};

export default function AlarmTransferCharts({payload}: {payload: AlarmTransferPayload}) {
    const {t} = useLanguage();
    const theme = useTheme();
    const paletteMode = theme.palette.mode;
    const paletteModeRef = useRef(paletteMode);
    paletteModeRef.current = paletteMode;
    const gammaCanvas = useRef<HTMLCanvasElement>(null);
    const neutronCanvas = useRef<HTMLCanvasElement>(null);
    const chartsRef = useRef<Chart[]>([]);

    useEffect(() => {
        const charts: Chart[] = [];
        const gamma = points(payload.series.gamma);
        const threshold = payload.series.threshold.constant !== undefined
            ? gamma.map(point => ({x: point.x, y: payload.series.threshold.constant!}))
            : points(payload.series.threshold);
        const neutron = points(payload.series.neutron);

        if (gammaCanvas.current && gamma.length > 0) {
            charts.push(new Chart(gammaCanvas.current, {
                type: "line",
                data: {
                    datasets: [
                        {
                            label: t("gamma"),
                            data: gamma,
                            borderColor: "#f44336",
                            backgroundColor: "#f44336",
                            pointBackgroundColor: "#f44336",
                            pointRadius: gamma.length === 1 ? 4 : 2,
                            fill: false,
                        },
                        {
                            label: t("threshold"),
                            data: threshold,
                            borderColor: "#9b27b0",
                            backgroundColor: "#9b27b0",
                            pointBackgroundColor: "#9b27b0",
                            pointRadius: threshold.length === 1 ? 3 : 1,
                            fill: false,
                        },
                    ],
                },
                plugins: [plotAreaDatasetPlugin],
                options: applyChartThemeToOptions({
                    parsing: false,
                    animation: false,
                    responsive: true,
                    scales: {
                        x: {type: "linear", title: {display: true, text: t("secondsFromStart")}},
                        y: {title: {display: true, text: "CPS"}},
                    },
                    plugins: {title: {display: true, text: t("gammaChart")}},
                }, paletteModeRef.current),
            }));
        }

        if (neutronCanvas.current && neutron.length > 0) {
            charts.push(new Chart(neutronCanvas.current, {
                type: "line",
                data: {
                    datasets: [
                        {
                            label: t("neutron"),
                            data: neutron,
                            borderColor: "#29b6f6",
                            backgroundColor: "#29b6f6",
                            pointBackgroundColor: "#29b6f6",
                            pointRadius: neutron.length === 1 ? 4 : 3,
                            fill: false,
                        },
                    ],
                },
                plugins: [plotAreaDatasetPlugin],
                options: applyChartThemeToOptions({
                    parsing: false,
                    animation: false,
                    responsive: true,
                    scales: {
                        x: {type: "linear", title: {display: true, text: t("secondsFromStart")}},
                        y: {title: {display: true, text: "CPS"}, ticks: {stepSize: 1}},
                    },
                    plugins: {title: {display: true, text: t("neutronChart")}},
                }, paletteModeRef.current),
            }));
        }
        chartsRef.current = charts;
        return () => {
            charts.forEach(chart => chart.destroy());
            chartsRef.current = [];
        };
    }, [payload, t]);

    useEffect(() => {
        chartsRef.current.forEach(chart => syncChartInstanceTheme(chart, paletteMode));
    }, [paletteMode]);

    return (
        <Box sx={{width: "100%"}}>
            <Typography
                variant="subtitle2"
                gutterBottom
                sx={{
                    color: "text.secondary",
                    textAlign: "center"
                }}>
                {t("alarmQrPreviewLabel")}
            </Typography>
            <Grid container spacing={2}>
                {payload.series.gamma.exportedCount > 0 && (
                    <Grid
                        size={{
                            xs: 12,
                            md: 6
                        }}><canvas ref={gammaCanvas}/></Grid>
                )}
                {payload.series.neutron.exportedCount > 0 && (
                    <Grid
                        size={{
                            xs: 12,
                            md: 6
                        }}><canvas ref={neutronCanvas}/></Grid>
                )}
            </Grid>
        </Box>
    );
}
