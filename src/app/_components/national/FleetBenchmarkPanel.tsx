"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useCallback, useEffect, useId, useMemo, useRef, useState} from "react";
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Divider,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Tooltip,
    Typography,
} from "@mui/material";
import {alpha, useTheme} from "@mui/material/styles";
import AddTaskRounded from "@mui/icons-material/AddTaskRounded";
import CloudUploadRounded from "@mui/icons-material/CloudUploadRounded";
import CompareArrowsRounded from "@mui/icons-material/CompareArrowsRounded";
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded";
import HubRounded from "@mui/icons-material/HubRounded";
import OpenInNewRounded from "@mui/icons-material/OpenInNewRounded";
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import TrendingDownRounded from "@mui/icons-material/TrendingDownRounded";
import TrendingFlatRounded from "@mui/icons-material/TrendingFlatRounded";
import TrendingUpRounded from "@mui/icons-material/TrendingUpRounded";
import VerifiedUserRounded from "@mui/icons-material/VerifiedUserRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import {INode} from "@/lib/data/osh/Node";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import {
    aggregateFleetBenchmarks,
    DiagnosticsApiError,
    fetchNationalHealthSummarySafe,
    type FleetBenchmarkAggregation,
    type NationalDtcTrendItem,
    type NationalHealthSummary,
    previewFleetReliabilityExport,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {formatDtcTitle, formatEquipmentFamily} from "@/lib/data/oscar/diagnosticsI18n";

export interface FleetBenchmarkPanelProps {
    nodes?: readonly INode[];
    node?: INode | null;
    healthSummaryBySite?: ReadonlyMap<string, NationalHealthSummary>;
    compact?: boolean;
    nationalBenchmarkHref?: string;
}

interface LoadedExportEntry {
    id: string;
    label: string;
    isLocal?: boolean;
    payload: Record<string, unknown>;
}

const CLIMATE_LABEL_KEYS: Record<string, string> = {
    TEMPERATE: "diagClimateTemperate",
    HUMID_COASTAL: "diagClimateHumidCoastal",
    ARID_DESERT: "diagClimateAridDesert",
    COLD_WINTER: "diagClimateColdWinter",
    TROPICAL: "diagClimateTropical",
    ADJACENT_NII: "diagClimateAdjacentNii",
};

const THROUGHPUT_LABEL_KEYS: Record<string, string> = {
    UNDER_1K: "diagThroughputUnder1k",
    "1K_TO_5K": "diagThroughput1kTo5k",
    "5K_TO_15K": "diagThroughput5kTo15k",
    OVER_15K: "diagThroughputOver15k",
};

function formatClimateLabel(tag: string, t: (key: string) => string): string {
    const key = CLIMATE_LABEL_KEYS[tag.toUpperCase()];
    return key ? t(key) : tag;
}

function formatThroughputLabel(tier: string, t: (key: string) => string): string {
    const key = THROUGHPUT_LABEL_KEYS[tier.toUpperCase()];
    return key ? t(key) : tier;
}

function formatNumber(val: number | null | undefined, locale: string, decimals = 1): string {
    if (typeof val !== "number" || !Number.isFinite(val)) return "—";
    return new Intl.NumberFormat(locale, {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
    }).format(val);
}

function formatInt(val: number | null | undefined, locale: string): string {
    if (typeof val !== "number" || !Number.isFinite(val)) return "—";
    return new Intl.NumberFormat(locale, {maximumFractionDigits: 0}).format(Math.round(val));
}

function formatPct(val: number | null | undefined, locale: string, decimals = 1): string {
    if (typeof val !== "number" || !Number.isFinite(val)) return "—";
    return `${formatNumber(val, locale, decimals)}%`;
}

function uptimeChipColor(pct: number | null | undefined): "success" | "warning" | "error" | "default" {
    if (typeof pct !== "number" || !Number.isFinite(pct)) return "default";
    if (pct >= 99) return "success";
    if (pct >= 95) return "warning";
    return "error";
}

function renderTopDtcRates(
    rates: Record<string, number> | undefined,
    t: (key: string) => string,
    locale: string,
) {
    const entries = Object.entries(rates ?? {})
        .filter(([, v]) => typeof v === "number" && Number.isFinite(v))
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);
    if (entries.length === 0) {
        return (
            <Typography variant="caption" sx={{
                color: "text.disabled"
            }}>—</Typography>
        );
    }
    return (
        <Stack direction="row" spacing={0.5} useFlexGap sx={{
            flexWrap: "wrap"
        }}>
            {entries.map(([code, rate]) => (
                <Tooltip key={code} title={`${code}: ${formatNumber(rate, locale, 2)} / 1k h`} arrow>
                    <Chip
                        size="small"
                        variant="outlined"
                        label={`${formatDtcTitle(code, t)} (${formatNumber(rate, locale, 1)})`}
                        sx={{height: 20, fontSize: "0.68rem"}}
                    />
                </Tooltip>
            ))}
        </Stack>
    );
}

function renderTrendChip(
    trend: NationalDtcTrendItem,
    t: (key: string) => string,
    locale: string,
) {
    const icon = trend.trendDirection === "UP"
        ? <TrendingUpRounded fontSize="small" aria-hidden="true"/>
        : trend.trendDirection === "DOWN"
            ? <TrendingDownRounded fontSize="small" aria-hidden="true"/>
            : <TrendingFlatRounded fontSize="small" aria-hidden="true"/>;
    const color: "error" | "success" | "default" =
        trend.trendDirection === "UP"
            ? "error"
            : trend.trendDirection === "DOWN"
                ? "success"
                : "default";

    return (
        <Tooltip
            key={trend.dtcCode}
            arrow
            title={`${trend.dtcCode} · ${formatNumber(trend.ratePer1000Hours, locale, 2)} / 1k h (${trend.activeCount})`}
        >
            <Chip
                size="small"
                color={color}
                variant="outlined"
                icon={icon}
                label={`${formatDtcTitle(trend.dtcCode, t)} (${formatNumber(trend.ratePer1000Hours, locale, 1)})`}
                sx={{height: 22, fontSize: "0.7rem", fontWeight: 600}}
            />
        </Tooltip>
    );
}

function extractExportRecord(parsed: unknown): Record<string, unknown> | null {
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return null;
    }
    const obj = parsed as Record<string, unknown>;
    if (obj.exportPayload && typeof obj.exportPayload === "object" && !Array.isArray(obj.exportPayload)) {
        return obj.exportPayload as Record<string, unknown>;
    }
    return obj;
}

export default function FleetBenchmarkPanel({
    nodes,
    node,
    healthSummaryBySite,
    compact = false,
    nationalBenchmarkHref,
}: FleetBenchmarkPanelProps) {
    const {language, t} = useLanguage();
    const theme = useTheme();
    const intlLocale = getIntlLocale(language);

    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const portalCaptionId = useId();
    const mobileCaptionId = useId();
    const climateCaptionId = useId();
    const sitesCaptionId = useId();
    const federatedCaptionId = useId();

    const targetNode: INode | null = useMemo(() => {
        if (node) return node;
        if (nodes && nodes.length > 0) {
            return nodes.find((n) => n.isDefaultNode) ?? nodes[0] ?? null;
        }
        return null;
    }, [node, nodes]);

    const [loadedExports, setLoadedExports] = useState<LoadedExportEntry[]>([]);
    const [dragActive, setDragActive] = useState(false);
    const [aggregating, setAggregating] = useState(false);
    const [loadingLocalExport, setLoadingLocalExport] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [aggregation, setAggregation] = useState<FleetBenchmarkAggregation | null>(null);

    const [localFederatedSummaries, setLocalFederatedSummaries] = useState<Map<string, NationalHealthSummary>>(new Map());
    const [loadingFederated, setLoadingFederated] = useState(false);

    // Lazily load federated national-summary entries only if not provided by parent
    useEffect(() => {
        if (healthSummaryBySite && healthSummaryBySite.size > 0) {
            return;
        }
        const effectiveNodes = nodes && nodes.length > 0 ? [...nodes] : (node ? [node] : []);
        if (effectiveNodes.length === 0) {
            return;
        }
        const controller = new AbortController();
        setLoadingFederated(true);
        void Promise.all(
            effectiveNodes.map(async (n) => {
                const summary = await fetchNationalHealthSummarySafe(n, {signal: controller.signal});
                return [n.name || n.id, summary] as const;
            }),
        ).then((entries) => {
            if (controller.signal.aborted) return;
            const next = new Map<string, NationalHealthSummary>();
            for (const [siteName, summary] of entries) {
                if (summary) next.set(siteName, summary);
            }
            setLocalFederatedSummaries(next);
            setLoadingFederated(false);
        }).catch(() => {
            if (!controller.signal.aborted) {
                setLoadingFederated(false);
            }
        });
        return () => controller.abort();
    }, [healthSummaryBySite, node, nodes]);

    const effectiveFederatedMap = useMemo(() => {
        if (healthSummaryBySite && healthSummaryBySite.size > 0) {
            return healthSummaryBySite;
        }
        return localFederatedSummaries;
    }, [healthSummaryBySite, localFederatedSummaries]);

    const runAggregation = useCallback(async (entries: LoadedExportEntry[], signal?: AbortSignal) => {
        if (entries.length === 0) {
            setAggregation(null);
            return;
        }
        setAggregating(true);
        setErrorMessage(null);
        try {
            const result = await aggregateFleetBenchmarks(
                targetNode,
                entries.map((entry) => entry.payload),
                {signal},
            );
            if (!signal?.aborted) {
                setAggregation(result);
            }
        } catch (err: unknown) {
            if (signal?.aborted) return;
            setAggregation(null);
            if (err instanceof DiagnosticsApiError && err.code === "unsupported") {
                setErrorMessage(t("benchmarkUnsupportedNode"));
            } else {
                setErrorMessage(err instanceof Error ? err.message : t("benchmarkAggregateFailed"));
            }
        } finally {
            if (!signal?.aborted) {
                setAggregating(false);
            }
        }
    }, [t, targetNode]);

    const ingestFiles = useCallback(async (fileList: FileList | File[]) => {
        const files = Array.from(fileList);
        if (files.length === 0) return;

        setErrorMessage(null);
        const added: LoadedExportEntry[] = [];
        const failedNames: string[] = [];

        for (const file of files) {
            try {
                const text = await file.text();
                const parsed: unknown = JSON.parse(text);
                const record = extractExportRecord(parsed);
                if (!record) {
                    failedNames.push(file.name);
                    continue;
                }
                added.push({
                    id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
                    label: file.name,
                    payload: record,
                });
            } catch {
                failedNames.push(file.name);
            }
        }

        if (failedNames.length > 0) {
            setErrorMessage(t("benchmarkInvalidJsonFiles", {files: failedNames.join(", ")}));
        }

        if (added.length > 0) {
            setLoadedExports((prev) => {
                const next = [...prev, ...added];
                void runAggregation(next);
                return next;
            });
        }
    }, [runAggregation, t]);

    const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const files = event.target.files;
        if (files && files.length > 0) {
            void ingestFiles(files);
        }
        event.target.value = "";
    };

    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        setDragActive(false);
        if (event.dataTransfer?.files?.length) {
            void ingestFiles(event.dataTransfer.files);
        }
    };

    const handleIncludeLocalExport = async () => {
        setLoadingLocalExport(true);
        setErrorMessage(null);
        try {
            const preview = await previewFleetReliabilityExport(
                {
                    windowDays: 90,
                    pseudonymMode: "EPHEMERAL_PER_EXPORT",
                    climateTags: [],
                    dailyThroughputTier: "1K_TO_5K",
                },
                {node: targetNode},
            );
            if (!preview.privacyChecklist?.passed) {
                const details = preview.privacyChecklist?.violations?.join("; ") || "";
                setErrorMessage(t("benchmarkLocalPrivacyFailed", {details}));
                return;
            }
            const localEntry: LoadedExportEntry = {
                id: "__local_site__",
                label: t("benchmarkLocalExportChip"),
                isLocal: true,
                payload: preview.exportPayload,
            };
            setLoadedExports((prev) => {
                const filtered = prev.filter((item) => !item.isLocal);
                const next = [localEntry, ...filtered];
                void runAggregation(next);
                return next;
            });
        } catch (err: unknown) {
            setErrorMessage(err instanceof Error ? err.message : t("diagFleetExportPreviewFailed"));
        } finally {
            setLoadingLocalExport(false);
        }
    };

    const handleRemoveEntry = (id: string) => {
        setLoadedExports((prev) => {
            const next = prev.filter((item) => item.id !== id);
            if (next.length === 0) {
                setAggregation(null);
                setErrorMessage(null);
            } else {
                void runAggregation(next);
            }
            return next;
        });
    };

    const handleClearAll = () => {
        setLoadedExports([]);
        setAggregation(null);
        setErrorMessage(null);
    };

    const federatedEntries = useMemo(() => {
        return Array.from(effectiveFederatedMap.entries()).sort((a, b) => a[0].localeCompare(b[0], intlLocale));
    }, [effectiveFederatedMap, intlLocale]);

    return (
        <Stack spacing={2} data-testid="fleet-benchmark-panel">
            {/* Header + Offline Multi-File Upload & Local Voluntary Export */}
            <Paper variant="outlined" sx={{p: compact ? 1.5 : 2, borderRadius: 2}}>
                <Stack spacing={1.5}>
                    <Stack
                        direction={{xs: "column", md: "row"}}
                        spacing={1.25}
                        useFlexGap
                        sx={{
                            alignItems: {xs: "flex-start", md: "center"},
                            justifyContent: "space-between",
                            flexWrap: "wrap"
                        }}>
                        <Stack direction="row" spacing={1} sx={{
                            alignItems: "center"
                        }}>
                            <CompareArrowsRounded color="primary" aria-hidden="true"/>
                            <Box>
                                <Typography variant={compact ? "subtitle1" : "h6"} component="h2" sx={{
                                    fontWeight: 700
                                }}>
                                    {t("benchmarkPanelTitle")}
                                </Typography>
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t("benchmarkPanelSubtitle")}
                                </Typography>
                            </Box>
                        </Stack>

                        <Stack
                            direction="row"
                            spacing={1}
                            useFlexGap
                            sx={{
                                alignItems: "center",
                                flexWrap: "wrap"
                            }}>
                            <Button
                                type="button"
                                size="small"
                                variant="contained"
                                startIcon={loadingLocalExport
                                    ? <CircularProgress size={14} color="inherit"/>
                                    : <AddTaskRounded fontSize="small" aria-hidden="true"/>}
                                disabled={loadingLocalExport || aggregating}
                                onClick={() => void handleIncludeLocalExport()}
                                data-testid="fleet-benchmark-include-local-btn"
                                sx={{textTransform: "none"}}
                            >
                                {t("benchmarkIncludeLocalBtn")}
                            </Button>

                            {nationalBenchmarkHref && (
                                <Button
                                    component="a"
                                    href={nationalBenchmarkHref}
                                    size="small"
                                    variant="outlined"
                                    endIcon={<OpenInNewRounded fontSize="small" aria-hidden="true"/>}
                                    data-testid="fleet-benchmark-open-full-link"
                                    sx={{textTransform: "none"}}
                                >
                                    {t("benchmarkOpenInNationalBtn")}
                                </Button>
                            )}
                        </Stack>
                    </Stack>

                    {/* Offline Drag-and-Drop Zone */}
                    <Box
                        data-testid="fleet-benchmark-dropzone"
                        onDragOver={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setDragActive(true);
                        }}
                        onDragLeave={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            setDragActive(false);
                        }}
                        onDrop={handleDrop}
                        sx={{
                            p: compact ? 2 : 2.5,
                            borderRadius: 2,
                            border: "2px dashed",
                            borderColor: dragActive ? "primary.main" : "divider",
                            bgcolor: dragActive
                                ? alpha(theme.palette.primary.main, 0.08)
                                : (theme.palette.mode === "dark"
                                    ? "rgba(255,255,255,0.02)"
                                    : "rgba(15,23,42,0.02)"),
                            textAlign: "center",
                            transition: "border-color 150ms ease, background-color 150ms ease",
                        }}
                    >
                        <Stack spacing={1} sx={{
                            alignItems: "center"
                        }}>
                            <CloudUploadRounded color={dragActive ? "primary" : "action"} fontSize="large" aria-hidden="true"/>
                            <Typography variant="body2" sx={{
                                fontWeight: 600
                            }}>
                                {t("benchmarkDropzoneHeadline")}
                            </Typography>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("benchmarkDropzoneHint")}
                            </Typography>
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept=".json,application/json"
                                multiple
                                onChange={handleFileInputChange}
                                data-testid="fleet-benchmark-file-input"
                                style={{display: "none"}}
                            />
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                startIcon={<CloudUploadRounded fontSize="small" aria-hidden="true"/>}
                                onClick={() => fileInputRef.current?.click()}
                                data-testid="fleet-benchmark-upload-btn"
                                sx={{textTransform: "none"}}
                            >
                                {t("benchmarkSelectFilesBtn")}
                            </Button>
                        </Stack>
                    </Box>

                    {/* Loaded export chips & actions */}
                    {loadedExports.length > 0 && (
                        <Stack
                            direction={{xs: "column", sm: "row"}}
                            spacing={1}
                            useFlexGap
                            sx={{
                                alignItems: {xs: "flex-start", sm: "center"},
                                justifyContent: "space-between",
                                flexWrap: "wrap"
                            }}>
                            <Stack direction="row" spacing={0.75} useFlexGap sx={{
                                flexWrap: "wrap"
                            }}>
                                {loadedExports.map((entry) => (
                                    <Chip
                                        key={entry.id}
                                        size="small"
                                        color={entry.isLocal ? "primary" : "default"}
                                        variant="outlined"
                                        label={entry.label}
                                        onDelete={() => handleRemoveEntry(entry.id)}
                                        data-testid="fleet-benchmark-loaded-file"
                                        sx={{fontWeight: 600}}
                                    />
                                ))}
                            </Stack>
                            <Stack direction="row" spacing={1}>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    startIcon={<RefreshRounded fontSize="small" aria-hidden="true"/>}
                                    disabled={aggregating}
                                    onClick={() => void runAggregation(loadedExports)}
                                    data-testid="fleet-benchmark-aggregate-btn"
                                    sx={{textTransform: "none"}}
                                >
                                    {t("benchmarkAggregateBtn")}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    color="inherit"
                                    startIcon={<DeleteOutlineRounded fontSize="small" aria-hidden="true"/>}
                                    disabled={aggregating}
                                    onClick={handleClearAll}
                                    data-testid="fleet-benchmark-clear-btn"
                                    sx={{textTransform: "none"}}
                                >
                                    {t("clear")}
                                </Button>
                            </Stack>
                        </Stack>
                    )}

                    {aggregating && (
                        <Stack direction="row" spacing={1} sx={{
                            alignItems: "center"
                        }}>
                            <CircularProgress size={16}/>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("benchmarkAggregating")}
                            </Typography>
                        </Stack>
                    )}

                    {errorMessage && (
                        <Alert severity="error" role="alert" data-testid="fleet-benchmark-error">
                            {errorMessage}
                        </Alert>
                    )}
                </Stack>
            </Paper>

            {/* Privacy-Redaction Verification Badge & Aggregated Comparison Tables */}
            {aggregation && (
                <>
                    <Paper
                        variant="outlined"
                        data-testid="fleet-benchmark-privacy-badge"
                        sx={{
                            p: 1.75,
                            borderRadius: 2,
                            borderColor: aggregation.privacyGatePassedAll ? "success.main" : "error.main",
                            bgcolor: aggregation.privacyGatePassedAll
                                ? alpha(theme.palette.success.main, theme.palette.mode === "dark" ? 0.12 : 0.06)
                                : alpha(theme.palette.error.main, theme.palette.mode === "dark" ? 0.14 : 0.07),
                        }}
                    >
                        <Stack spacing={1}>
                            <Stack
                                direction="row"
                                spacing={1}
                                useFlexGap
                                sx={{
                                    alignItems: "center",
                                    flexWrap: "wrap"
                                }}>
                                {aggregation.privacyGatePassedAll ? (
                                    <VerifiedUserRounded color="success" aria-hidden="true"/>
                                ) : (
                                    <WarningAmberRounded color="error" aria-hidden="true"/>
                                )}
                                <Typography variant="subtitle2" sx={{
                                    fontWeight: 700
                                }}>
                                    {aggregation.privacyGatePassedAll
                                        ? t("benchmarkPrivacyPassedTitle", {count: aggregation.exportsAccepted})
                                        : t("benchmarkPrivacyFailedTitle")}
                                </Typography>
                                <Chip
                                    size="small"
                                    color={aggregation.privacyGatePassedAll ? "success" : "error"}
                                    label={t("benchmarkPrivacyZeroPiiBadge")}
                                    sx={{fontWeight: 700}}
                                />
                            </Stack>

                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("benchmarkPrivacyVerificationDetail")}
                            </Typography>

                            <Stack direction="row" spacing={0.75} useFlexGap sx={{
                                flexWrap: "wrap"
                            }}>
                                <Chip
                                    size="small"
                                    variant="outlined"
                                    label={t("benchmarkStatExportsAccepted", {count: aggregation.exportsAccepted})}
                                />
                                <Chip
                                    size="small"
                                    variant="outlined"
                                    label={t("benchmarkStatLaneHours", {hours: formatInt(aggregation.totalOperatingLaneHours, intlLocale)})}
                                />
                                <Chip
                                    size="small"
                                    variant="outlined"
                                    label={t("benchmarkStatMobileHours", {hours: formatInt(aggregation.totalOperatingMobileHours, intlLocale)})}
                                />
                                {(aggregation.climateBandsRepresented ?? []).map((band) => (
                                    <Chip
                                        key={band}
                                        size="small"
                                        color="info"
                                        variant="outlined"
                                        label={formatClimateLabel(band, t)}
                                    />
                                ))}
                            </Stack>
                        </Stack>
                    </Paper>

                    {/* 1. By Portal Equipment Model */}
                    <Paper variant="outlined" sx={{p: 2, borderRadius: 2}}>
                        <Stack spacing={1}>
                            <Typography id={portalCaptionId} variant="subtitle1" component="h3" sx={{
                                fontWeight: 700
                            }}>
                                {t("benchmarkPortalTableTitle")}
                            </Typography>
                            {(aggregation.byPortalModel ?? []).length === 0 ? (
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>{t("benchmarkNoRows")}</Typography>
                            ) : (
                                <TableContainer
                                    tabIndex={0}
                                    role="region"
                                    aria-labelledby={portalCaptionId}
                                    sx={{maxBlockSize: 360, border: "1px solid", borderColor: "divider", borderRadius: 1}}
                                >
                                    <Table size="small" stickyHeader data-testid="fleet-benchmark-portal-table">
                                        <TableHead>
                                            <TableRow>
                                                <TableCell scope="col" sx={{fontWeight: 700}}>{t("benchmarkColEquipmentFamily")}</TableCell>
                                                <TableCell scope="col" sx={{fontWeight: 700}}>{t("benchmarkColDriverModel")}</TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColSites")}</TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColUnits")}</TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColOperatingHours")}</TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColDtcRate")}</TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColMtbf")}</TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColDiurnalP50")}</TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("analyticsColRpmUptime")}</TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("analyticsColCameraUptime")}</TableCell>
                                                <TableCell scope="col" sx={{fontWeight: 700}}>{t("benchmarkColTopDtcs")}</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {aggregation.byPortalModel.map((row) => (
                                                <TableRow key={`${row.equipmentFamily}-${row.driverModel}`} hover>
                                                    <TableCell component="th" scope="row" sx={{fontWeight: 700, whiteSpace: "nowrap"}}>
                                                        {formatEquipmentFamily(row.equipmentFamily, t) || row.equipmentFamily}
                                                    </TableCell>
                                                    <TableCell sx={{whiteSpace: "nowrap"}}>{row.driverModel || "—"}</TableCell>
                                                    <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>{formatInt(row.siteCount, intlLocale)}</TableCell>
                                                    <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>{formatInt(row.unitCount, intlLocale)}</TableCell>
                                                    <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>{formatInt(row.operatingHours, intlLocale)}</TableCell>
                                                    <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums", fontWeight: 700}}>
                                                        {formatNumber(row.totalDtcRatePer1000Hours, intlLocale, 2)}
                                                    </TableCell>
                                                    <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>
                                                        {row.estimatedMtbfHours != null ? `${formatInt(row.estimatedMtbfHours, intlLocale)} h` : "—"}
                                                    </TableCell>
                                                    <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>
                                                        {formatPct(row.diurnalSwingP50Pct, intlLocale, 1)}
                                                    </TableCell>
                                                    <TableCell align="right">
                                                        {row.rpmUptimePct != null ? (
                                                            <Chip size="small" color={uptimeChipColor(row.rpmUptimePct)} variant="outlined" label={formatPct(row.rpmUptimePct, intlLocale, 2)} sx={{fontWeight: 700}}/>
                                                        ) : "—"}
                                                    </TableCell>
                                                    <TableCell align="right">
                                                        {row.cameraUptimePct != null ? (
                                                            <Chip size="small" color={uptimeChipColor(row.cameraUptimePct)} variant="outlined" label={formatPct(row.cameraUptimePct, intlLocale, 2)} sx={{fontWeight: 700}}/>
                                                        ) : "—"}
                                                    </TableCell>
                                                    <TableCell>{renderTopDtcRates(row.topDtcRatesPer1000Hours, t, intlLocale)}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            )}
                        </Stack>
                    </Paper>

                    {/* 2. By Mobile Model & Firmware */}
                    <Paper variant="outlined" sx={{p: 2, borderRadius: 2}}>
                        <Stack spacing={1}>
                            <Typography id={mobileCaptionId} variant="subtitle1" component="h3" sx={{
                                fontWeight: 700
                            }}>
                                {t("benchmarkMobileTableTitle")}
                            </Typography>
                            {(aggregation.byMobileModelFirmware ?? []).length === 0 ? (
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>{t("benchmarkNoRows")}</Typography>
                            ) : (
                                <TableContainer
                                    tabIndex={0}
                                    role="region"
                                    aria-labelledby={mobileCaptionId}
                                    sx={{maxBlockSize: 340, border: "1px solid", borderColor: "divider", borderRadius: 1}}
                                >
                                    <Table size="small" stickyHeader data-testid="fleet-benchmark-mobile-table">
                                        <TableHead>
                                            <TableRow>
                                                <TableCell scope="col" sx={{fontWeight: 700}}>{t("benchmarkColDeviceModel")}</TableCell>
                                                <TableCell scope="col" sx={{fontWeight: 700}}>{t("benchmarkColFirmware")}</TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColSites")}</TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColUnits")}</TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColOperatingHours")}</TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColDtcRate")}</TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColColdStartP95")}</TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColBatteryDecay")}</TableCell>
                                                <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColK40Drift")}</TableCell>
                                                <TableCell scope="col" sx={{fontWeight: 700}}>{t("benchmarkColTopDtcs")}</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {aggregation.byMobileModelFirmware.map((row) => (
                                                <TableRow key={`${row.deviceModel}-${row.firmwareVersion}`} hover>
                                                    <TableCell component="th" scope="row" sx={{fontWeight: 700, whiteSpace: "nowrap"}}>
                                                        {row.deviceModel}
                                                    </TableCell>
                                                    <TableCell sx={{fontFamily: "monospace", whiteSpace: "nowrap"}}>
                                                        {row.firmwareVersion || "—"}
                                                    </TableCell>
                                                    <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>{formatInt(row.siteCount, intlLocale)}</TableCell>
                                                    <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>{formatInt(row.unitCount, intlLocale)}</TableCell>
                                                    <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>{formatInt(row.operatingHours, intlLocale)}</TableCell>
                                                    <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums", fontWeight: 700}}>
                                                        {formatNumber(row.totalDtcRatePer1000Hours, intlLocale, 2)}
                                                    </TableCell>
                                                    <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>
                                                        {row.coldStartStabP95MedianSec != null ? `${formatNumber(row.coldStartStabP95MedianSec, intlLocale, 1)} s` : "—"}
                                                    </TableCell>
                                                    <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>
                                                        {formatPct(row.batteryDecaySlopePctPer30d, intlLocale, 1)}
                                                    </TableCell>
                                                    <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>
                                                        {formatPct(row.k40DriftP50Pct, intlLocale, 2)}
                                                    </TableCell>
                                                    <TableCell>{renderTopDtcRates(row.topDtcRatesPer1000Hours, t, intlLocale)}</TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </TableContainer>
                            )}
                        </Stack>
                    </Paper>

                    {/* 3. By Climate Band & 4. Pseudonymous Site Comparisons */}
                    <Box sx={{display: "grid", gridTemplateColumns: {xs: "1fr", xl: "1fr 1.2fr"}, gap: 2}}>
                        <Paper variant="outlined" sx={{p: 2, borderRadius: 2}}>
                            <Stack spacing={1}>
                                <Typography id={climateCaptionId} variant="subtitle1" component="h3" sx={{
                                    fontWeight: 700
                                }}>
                                    {t("benchmarkClimateTableTitle")}
                                </Typography>
                                {(aggregation.byClimateTag ?? []).length === 0 ? (
                                    <Typography variant="body2" sx={{
                                        color: "text.secondary"
                                    }}>{t("benchmarkNoRows")}</Typography>
                                ) : (
                                    <TableContainer
                                        tabIndex={0}
                                        role="region"
                                        aria-labelledby={climateCaptionId}
                                        sx={{maxBlockSize: 320, border: "1px solid", borderColor: "divider", borderRadius: 1}}
                                    >
                                        <Table size="small" stickyHeader data-testid="fleet-benchmark-climate-table">
                                            <TableHead>
                                                <TableRow>
                                                    <TableCell scope="col" sx={{fontWeight: 700}}>{t("benchmarkColClimateBand")}</TableCell>
                                                    <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColSites")}</TableCell>
                                                    <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColOperatingHours")}</TableCell>
                                                    <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColDtcRate")}</TableCell>
                                                    <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("analyticsColRpmUptime")}</TableCell>
                                                    <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("analyticsColCameraUptime")}</TableCell>
                                                </TableRow>
                                            </TableHead>
                                            <TableBody>
                                                {aggregation.byClimateTag.map((row) => (
                                                    <TableRow key={row.climateTag} hover>
                                                        <TableCell component="th" scope="row" sx={{fontWeight: 700}}>
                                                            {formatClimateLabel(row.climateTag, t)}
                                                        </TableCell>
                                                        <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>{formatInt(row.siteCount, intlLocale)}</TableCell>
                                                        <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>{formatInt(row.operatingHours, intlLocale)}</TableCell>
                                                        <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums", fontWeight: 700}}>
                                                            {formatNumber(row.totalDtcRatePer1000Hours, intlLocale, 2)}
                                                        </TableCell>
                                                        <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>
                                                            {formatPct(row.rpmUptimePct, intlLocale, 2)}
                                                        </TableCell>
                                                        <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>
                                                            {formatPct(row.cameraUptimePct, intlLocale, 2)}
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </TableContainer>
                                )}
                            </Stack>
                        </Paper>

                        <Paper variant="outlined" sx={{p: 2, borderRadius: 2}}>
                            <Stack spacing={1}>
                                <Typography id={sitesCaptionId} variant="subtitle1" component="h3" sx={{
                                    fontWeight: 700
                                }}>
                                    {t("benchmarkSitesTableTitle")}
                                </Typography>
                                {(aggregation.siteComparisons ?? []).length === 0 ? (
                                    <Typography variant="body2" sx={{
                                        color: "text.secondary"
                                    }}>{t("benchmarkNoRows")}</Typography>
                                ) : (
                                    <TableContainer
                                        tabIndex={0}
                                        role="region"
                                        aria-labelledby={sitesCaptionId}
                                        sx={{maxBlockSize: 320, border: "1px solid", borderColor: "divider", borderRadius: 1}}
                                    >
                                        <Table size="small" stickyHeader data-testid="fleet-benchmark-sites-table">
                                            <TableHead>
                                                <TableRow>
                                                    <TableCell scope="col" sx={{fontWeight: 700}}>{t("benchmarkColSitePseudonym")}</TableCell>
                                                    <TableCell scope="col" sx={{fontWeight: 700}}>{t("benchmarkColLaneBucket")}</TableCell>
                                                    <TableCell scope="col" sx={{fontWeight: 700}}>{t("benchmarkColThroughput")}</TableCell>
                                                    <TableCell scope="col" sx={{fontWeight: 700}}>{t("benchmarkColOscarVersion")}</TableCell>
                                                    <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColDtcRate")}</TableCell>
                                                    <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("analyticsColRpmUptime")}</TableCell>
                                                    <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("analyticsColCameraUptime")}</TableCell>
                                                </TableRow>
                                            </TableHead>
                                            <TableBody>
                                                {aggregation.siteComparisons.map((row) => (
                                                    <TableRow key={row.sitePseudonym} hover>
                                                        <TableCell component="th" scope="row">
                                                            <Chip
                                                                size="small"
                                                                variant="outlined"
                                                                label={row.sitePseudonym}
                                                                sx={{fontFamily: "monospace", fontWeight: 700}}
                                                            />
                                                        </TableCell>
                                                        <TableCell sx={{whiteSpace: "nowrap"}}>{row.laneCountBucket || "—"}</TableCell>
                                                        <TableCell sx={{whiteSpace: "nowrap"}}>
                                                            {formatThroughputLabel(row.dailyThroughputTier, t)}
                                                        </TableCell>
                                                        <TableCell sx={{fontFamily: "monospace", whiteSpace: "nowrap"}}>
                                                            {row.oscarVersion || "—"}
                                                        </TableCell>
                                                        <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums", fontWeight: 700}}>
                                                            {formatNumber(row.totalDtcRatePer1000Hours, intlLocale, 2)}
                                                        </TableCell>
                                                        <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>
                                                            {formatPct(row.rpmUptimePct, intlLocale, 2)}
                                                        </TableCell>
                                                        <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>
                                                            {formatPct(row.cameraUptimePct, intlLocale, 2)}
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </TableContainer>
                                )}
                            </Stack>
                        </Paper>
                    </Box>
                </>
            )}

            {/* 5. Federated Live Site Reliability Roll-Up */}
            {(federatedEntries.length > 0 || loadingFederated) && (
                <Paper variant="outlined" sx={{p: 2, borderRadius: 2}} data-testid="fleet-benchmark-federated-rollup">
                    <Stack spacing={1.25}>
                        <Stack
                            direction="row"
                            spacing={1}
                            useFlexGap
                            sx={{
                                alignItems: "center",
                                justifyContent: "space-between",
                                flexWrap: "wrap"
                            }}>
                            <Stack direction="row" spacing={0.75} sx={{
                                alignItems: "center"
                            }}>
                                <HubRounded fontSize="small" color="primary" aria-hidden="true"/>
                                <Typography id={federatedCaptionId} variant="subtitle1" component="h3" sx={{
                                    fontWeight: 700
                                }}>
                                    {t("benchmarkFederatedRollupTitle")}
                                </Typography>
                            </Stack>
                            {loadingFederated && <CircularProgress size={16}/>}
                        </Stack>
                        <Divider/>
                        <TableContainer
                            tabIndex={0}
                            role="region"
                            aria-labelledby={federatedCaptionId}
                            sx={{maxBlockSize: 340, border: "1px solid", borderColor: "divider", borderRadius: 1}}
                        >
                            <Table size="small" stickyHeader>
                                <TableHead>
                                    <TableRow>
                                        <TableCell scope="col" sx={{fontWeight: 700}}>{t("nodeId")}</TableCell>
                                        <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColLanes")}</TableCell>
                                        <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("analyticsColRpmUptime")}</TableCell>
                                        <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("analyticsColCameraUptime")}</TableCell>
                                        <TableCell scope="col" align="right" sx={{fontWeight: 700}}>{t("benchmarkColDtcRate")}</TableCell>
                                        <TableCell scope="col" sx={{fontWeight: 700}}>{t("benchmarkColTopDtcTrends")}</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {federatedEntries.map(([siteName, summary]) => (
                                        <TableRow key={siteName} hover>
                                            <TableCell component="th" scope="row" sx={{fontWeight: 700, whiteSpace: "nowrap"}}>
                                                {siteName}
                                            </TableCell>
                                            <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums"}}>
                                                {summary.laneCount != null ? formatInt(summary.laneCount, intlLocale) : "—"}
                                            </TableCell>
                                            <TableCell align="right">
                                                {summary.rpmUptimePct30d != null ? (
                                                    <Chip
                                                        size="small"
                                                        color={uptimeChipColor(summary.rpmUptimePct30d)}
                                                        variant="outlined"
                                                        label={formatPct(summary.rpmUptimePct30d, intlLocale, 2)}
                                                        sx={{fontWeight: 700}}
                                                    />
                                                ) : "—"}
                                            </TableCell>
                                            <TableCell align="right">
                                                {summary.cameraUptimePct30d != null ? (
                                                    <Chip
                                                        size="small"
                                                        color={uptimeChipColor(summary.cameraUptimePct30d)}
                                                        variant="outlined"
                                                        label={formatPct(summary.cameraUptimePct30d, intlLocale, 2)}
                                                        sx={{fontWeight: 700}}
                                                    />
                                                ) : "—"}
                                            </TableCell>
                                            <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums", fontWeight: 700}}>
                                                {summary.dtcRatePer1000LaneHours != null
                                                    ? formatNumber(summary.dtcRatePer1000LaneHours, intlLocale, 2)
                                                    : "—"}
                                            </TableCell>
                                            <TableCell>
                                                {Array.isArray(summary.topDtcTrends) && summary.topDtcTrends.length > 0 ? (
                                                    <Stack direction="row" spacing={0.5} useFlexGap sx={{
                                                        flexWrap: "wrap"
                                                    }}>
                                                        {summary.topDtcTrends.slice(0, 3).map((trend) =>
                                                            renderTrendChip(trend, t, intlLocale),
                                                        )}
                                                    </Stack>
                                                ) : (
                                                    <Typography variant="caption" sx={{
                                                        color: "text.disabled"
                                                    }}>—</Typography>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Stack>
                </Paper>
            )}
        </Stack>
    );
}
