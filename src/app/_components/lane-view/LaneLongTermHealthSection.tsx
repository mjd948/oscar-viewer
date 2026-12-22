"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useEffect, useId, useMemo, useRef, useState} from "react";
import {
    Alert,
    Box,
    Button,
    Chip,
    Collapse,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    Skeleton,
    Stack,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
    Typography,
} from "@mui/material";
import BuildRounded from "@mui/icons-material/BuildRounded";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import ExpandLessRounded from "@mui/icons-material/ExpandLessRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import MonitorHeartRounded from "@mui/icons-material/MonitorHeartRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import {
    getCachedSessionInfo,
    subscribeSessionInfo,
} from "@/lib/data/oscar/AuthSessionApi";
import {
    createServiceAnnotation,
    type DiagnosticIndicator,
    fetchLaneHealthTrendsSafe,
    type LaneHealthTrendsResponse,
    sanitizeTargetForTestId,
    type ServiceAnnotationCategory,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {
    formatDiagnosticTimestamp,
    formatDtcTitle,
    formatEquipmentFamily,
} from "@/lib/data/oscar/diagnosticsI18n";
import LanePeerEnvelopeChart from "./LanePeerEnvelopeChart";
import DiurnalClockHeatmap from "./DiurnalClockHeatmap";
import EventBurstBarcode from "./EventBurstBarcode";
import SeasonalYoyAnalysisCard from "@/app/_components/health/SeasonalYoyAnalysisCard";
import PostMaintenanceVerificationPanel from "@/app/_components/health/PostMaintenanceVerificationBadge";

export function isActiveCheckEngineIndicator(ind: DiagnosticIndicator): boolean {
    const severe = ind.severity === "MAINTENANCE" || ind.severity === "CRITICAL";
    const activeState = !ind.state || ind.state === "ACTIVE";
    return severe && activeState;
}

export interface LaneLongTermHealthSectionProps {
    laneUid: string | null | undefined;
    laneLabel: string | null | undefined;
    /** Optional preloaded trends payload (bypasses initial network fetch for component testing). */
    initialTrends?: LaneHealthTrendsResponse | null;
    /** Optional override for RBAC maintenance logging capability (defaults to session role). */
    canLogMaintenance?: boolean;
    /** Optional override for initial expanded state; defaults to auto-expanding only on active MAINTENANCE/CRITICAL issues. */
    defaultExpanded?: boolean;
    /** Optional callback reporting active MAINTENANCE/CRITICAL issues on this lane ("Check Engine Light"). */
    onActiveIssueSummary?: (issues: DiagnosticIndicator[]) => void;
    /** Optional monotonic counter incremented by parent to expand and scroll this section into view. */
    expandRequestToken?: number;
}

const DAY_RANGES = [7, 30, 90] as const;

const SERVICE_CATEGORIES: ReadonlyArray<{value: ServiceAnnotationCategory; labelKey: string}> = [
    {value: "CALIBRATION", labelKey: "diagServiceCatCalibration"},
    {value: "HARDWARE_REPLACE", labelKey: "diagServiceCatHardwareReplace"},
    {value: "CLEANING_ALIGNMENT", labelKey: "diagServiceCatCleaningAlignment"},
    {value: "NETWORK_FIX", labelKey: "diagServiceCatNetworkFix"},
    {value: "FIRMWARE_UPDATE", labelKey: "diagServiceCatFirmwareUpdate"},
    {value: "OTHER", labelKey: "diagServiceCatOther"},
];

export default function LaneLongTermHealthSection({
    laneUid,
    laneLabel,
    initialTrends,
    canLogMaintenance: canLogProp,
    defaultExpanded,
    onActiveIssueSummary,
    expandRequestToken = 0,
}: LaneLongTermHealthSectionProps) {
    const {language, t} = useLanguage();
    const intlLocale = getIntlLocale(language);
    const dialogTitleId = useId();
    const categorySelectId = useId();
    const sectionRef = useRef<HTMLDivElement | null>(null);
    const userToggledRef = useRef<boolean>(false);
    // Track the already-loaded lane (both raw target and server-resolved URN/label) so
    // direct /lane-view loads do not re-fetch ~360 KB of 30-day trends when laneUid
    // resolves from the URL label ("Lane05") to its canonical URN after Redux hydration.
    const loadedTrendsKeyRef = useRef<{
        days: number;
        target: string;
        resolvedUid: string | null;
        resolvedLabel: string | null;
    } | null>(null);

    const [days, setDays] = useState<number>(initialTrends?.days ?? 30);
    const [trends, setTrends] = useState<LaneHealthTrendsResponse | null>(initialTrends ?? null);
    const [loadingTrends, setLoadingTrends] = useState<boolean>(false);
    const [expanded, setExpanded] = useState<boolean>(() => {
        if (defaultExpanded !== undefined) {
            return defaultExpanded;
        }
        return (initialTrends?.indicators ?? []).some(isActiveCheckEngineIndicator);
    });
    const [sessionCanEdit, setSessionCanEdit] = useState<boolean>(() => {
        const sess = getCachedSessionInfo();
        return Boolean(sess?.isAdmin || sess?.canAdjudicate);
    });

    const [dialogOpen, setDialogOpen] = useState(false);
    const [serviceCategory, setServiceCategory] = useState<ServiceAnnotationCategory>("CALIBRATION");
    const [serviceSummary, setServiceSummary] = useState("");
    const [serviceTimeUtc, setServiceTimeUtc] = useState(() => new Date().toISOString().slice(0, 16));
    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState<string | null>(null);

    const hasControlledInitial = initialTrends !== undefined;
    const canEdit = canLogProp !== undefined ? canLogProp : sessionCanEdit;

    const activeCheckEngineIssues = useMemo(
        () => (trends?.indicators ?? []).filter(isActiveCheckEngineIndicator),
        [trends?.indicators],
    );
    const hasCheckEngineIssues = activeCheckEngineIssues.length > 0;

    useEffect(() => {
        userToggledRef.current = false;
        if (defaultExpanded !== undefined) {
            setExpanded(defaultExpanded);
        }
    }, [defaultExpanded, laneLabel, laneUid]);

    useEffect(() => {
        if (initialTrends !== undefined) {
            setTrends(initialTrends);
        }
    }, [initialTrends]);

    useEffect(() => {
        if (defaultExpanded === undefined && !userToggledRef.current) {
            setExpanded(hasCheckEngineIssues);
        }
    }, [defaultExpanded, hasCheckEngineIssues]);

    useEffect(() => {
        onActiveIssueSummary?.(activeCheckEngineIssues);
    }, [activeCheckEngineIssues, onActiveIssueSummary]);

    useEffect(() => {
        if (expandRequestToken <= 0) {
            return;
        }
        userToggledRef.current = true;
        setExpanded(true);
        const node = sectionRef.current;
        if (node && typeof node.scrollIntoView === "function") {
            try {
                const reducedMotion = typeof window !== "undefined"
                    && typeof window.matchMedia === "function"
                    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                node.scrollIntoView({
                    behavior: reducedMotion ? "auto" : "smooth",
                    block: "start",
                });
            } catch {
                // Ignore in constrained test environments
            }
        }
    }, [expandRequestToken]);

    useEffect(() => {
        return subscribeSessionInfo((sess) => {
            setSessionCanEdit(Boolean(sess?.isAdmin || sess?.canAdjudicate));
        });
    }, []);

    useEffect(() => {
        const target = laneUid || laneLabel;
        if (!target) {
            loadedTrendsKeyRef.current = null;
            setTrends(null);
            setLoadingTrends(false);
            return;
        }
        if (hasControlledInitial && days === (initialTrends?.days ?? 30)) {
            setLoadingTrends(false);
            return;
        }
        const loaded = loadedTrendsKeyRef.current;
        if (
            loaded
            && loaded.days === days
            && (
                loaded.target === target
                || (loaded.resolvedUid != null && loaded.resolvedUid === target)
                || (
                    laneLabel != null
                    && loaded.resolvedLabel != null
                    && loaded.resolvedLabel === laneLabel
                    && (laneUid == null || loaded.resolvedUid === laneUid)
                )
            )
        ) {
            setLoadingTrends(false);
            return;
        }
        const controller = new AbortController();
        setLoadingTrends(true);
        void fetchLaneHealthTrendsSafe(target, {days, signal: controller.signal})
            .then((payload) => {
                if (!controller.signal.aborted) {
                    if (payload) {
                        loadedTrendsKeyRef.current = {
                            days,
                            target,
                            resolvedUid: payload.laneUid ?? null,
                            resolvedLabel: payload.laneLabel ?? null,
                        };
                        setTrends(payload);
                    } else if (!hasControlledInitial) {
                        loadedTrendsKeyRef.current = null;
                        setTrends(null);
                    }
                    setLoadingTrends(false);
                }
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setLoadingTrends(false);
                }
            });
        return () => controller.abort();
    }, [days, hasControlledInitial, initialTrends?.days, laneLabel, laneUid]);

    if (!trends) {
        return null;
    }

    const displayLabel = trends.laneLabel || laneLabel || laneUid || "";
    const resolvedUid = trends.laneUid || laneUid || displayLabel;

    const handleOpenDialog = () => {
        setServiceCategory("CALIBRATION");
        setServiceSummary("");
        setServiceTimeUtc(new Date().toISOString().slice(0, 16));
        setSubmitError(null);
        setDialogOpen(true);
    };

    const handleSubmitAnnotation = async () => {
        const trimmed = serviceSummary.trim();
        if (!trimmed) {
            setSubmitError(t("diagServiceSummaryRequired"));
            return;
        }
        setSubmitting(true);
        setSubmitError(null);
        try {
            const isoTime = serviceTimeUtc.endsWith("Z")
                ? serviceTimeUtc
                : new Date(`${serviceTimeUtc}:00Z`).toISOString();
            const created = await createServiceAnnotation({
                scopeType: "LANE",
                targetUid: resolvedUid,
                targetLabel: displayLabel,
                serviceTimeUtc: isoTime,
                category: serviceCategory,
                summary: trimmed,
                linkedIndicatorIds: (trends.indicators ?? []).map((ind) => ind.indicatorId),
            });
            setTrends((prev) =>
                prev
                    ? {
                        ...prev,
                        serviceAnnotations: [...(prev.serviceAnnotations ?? []), created],
                    }
                    : prev,
            );
            setDialogOpen(false);
        } catch (err) {
            setSubmitError(err instanceof Error ? err.message : t("diagServiceAnnotationFailed"));
        } finally {
            setSubmitting(false);
        }
    };

    const windowStartUtc = trends.laneSeries?.[0]?.bucketHourUtc ?? null;
    const windowEndUtc = trends.laneSeries?.[trends.laneSeries.length - 1]?.bucketHourUtc ?? null;
    const isNominalCollapsed = !expanded && !hasCheckEngineIssues;

    const handleToggleExpanded = () => {
        userToggledRef.current = true;
        setExpanded((prev) => !prev);
    };

    return (
        <Paper
            ref={sectionRef}
            variant="outlined"
            data-testid="lane-long-term-health-section"
            sx={{p: 1.5}}
        >
            <Stack spacing={expanded ? 1.5 : 0}>
                <Stack
                    direction={{xs: "column", md: "row"}}
                    spacing={1.25}
                    useFlexGap
                    sx={{
                        alignItems: {xs: "flex-start", md: "center"},
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        minHeight: 36,
                    }}>
                    <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
                        {isNominalCollapsed ? (
                            <>
                                <CheckCircleOutlineRounded color="success" fontSize="small" aria-hidden="true"/>
                                <Typography
                                    variant="body2"
                                    component="h2"
                                    data-testid="lane-long-term-health-nominal-summary"
                                    sx={{
                                        fontWeight: 600
                                    }}
                                >
                                    {t("diagLaneHealthNominalSummary", {days})}
                                </Typography>
                                {trends.equipmentFamily && (
                                    <Chip size="small" variant="outlined" label={formatEquipmentFamily(trends.equipmentFamily, t)}/>
                                )}
                            </>
                        ) : (
                            <>
                                <MonitorHeartRounded color="primary" fontSize="small" aria-hidden="true"/>
                                <Typography variant="subtitle1" component="h2" sx={{
                                    fontWeight: 700
                                }}>
                                    {t("diagLaneLongTermHealthTitle")}
                                </Typography>
                                {trends.equipmentFamily && (
                                    <Chip size="small" variant="outlined" label={formatEquipmentFamily(trends.equipmentFamily, t)}/>
                                )}
                                {(trends.indicators ?? []).map((ind) => (
                                    <Tooltip key={ind.indicatorId} title={ind.dtcCode} arrow>
                                        <Chip
                                            size="small"
                                            color={ind.severity === "CRITICAL" ? "error" : ind.severity === "MAINTENANCE" ? "warning" : "info"}
                                            label={formatDtcTitle(ind.dtcCode, t)}
                                            data-dtc-code={ind.dtcCode}
                                            sx={{fontWeight: 700}}
                                        />
                                    </Tooltip>
                                ))}
                            </>
                        )}
                    </Stack>

                    <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
                        {expanded && (
                            <>
                                <ToggleButtonGroup
                                    size="small"
                                    exclusive
                                    value={days}
                                    aria-label={t("diagLaneRangeSelectorAria")}
                                    data-testid="lane-trends-range-selector"
                                    onChange={(_e, val) => {
                                        if (typeof val === "number") {
                                            setDays(val);
                                        }
                                    }}
                                >
                                    {DAY_RANGES.map((rangeDays) => (
                                        <ToggleButton
                                            key={rangeDays}
                                            value={rangeDays}
                                            data-testid={`lane-trends-range-${rangeDays}d`}
                                            sx={{py: 0.25, px: 1, textTransform: "none"}}
                                        >
                                            {`${rangeDays}d`}
                                        </ToggleButton>
                                    ))}
                                </ToggleButtonGroup>

                                {canEdit && (
                                    <Button
                                        type="button"
                                        size="small"
                                        variant="outlined"
                                        startIcon={<BuildRounded fontSize="small" aria-hidden="true"/>}
                                        onClick={handleOpenDialog}
                                        data-testid="log-service-annotation-btn"
                                        sx={{textTransform: "none"}}
                                    >
                                        {t("diagLogMaintenanceActionBtn")}
                                    </Button>
                                )}
                            </>
                        )}

                        <Button
                            type="button"
                            size="small"
                            variant="text"
                            endIcon={expanded
                                ? <ExpandLessRounded fontSize="small" aria-hidden="true"/>
                                : <ExpandMoreRounded fontSize="small" aria-hidden="true"/>}
                            aria-expanded={expanded}
                            onClick={handleToggleExpanded}
                            data-testid="lane-long-term-health-toggle"
                            sx={{textTransform: "none"}}
                        >
                            {expanded ? t("diagLaneHideTrends") : t("diagLaneShowTrends")}
                        </Button>
                    </Stack>
                </Stack>

                <Collapse in={expanded} timeout={userToggledRef.current ? 200 : 0} unmountOnExit>
                    <Stack spacing={1.5}>
                        {(loadingTrends || (trends.laneSeries?.length ?? 0) > 0) && (
                            <Box sx={{minHeight: 316}}>
                                {loadingTrends ? (
                                    <Skeleton variant="rounded" width="100%" height={316} data-testid="lane-peer-envelope-skeleton"/>
                                ) : (
                                    <LanePeerEnvelopeChart
                                        laneLabel={displayLabel}
                                        peerMode={trends.peerMode}
                                        laneSeries={trends.laneSeries ?? []}
                                        sitePeerRibbon={trends.sitePeerRibbon ?? []}
                                        serviceAnnotations={trends.serviceAnnotations ?? []}
                                    />
                                )}
                            </Box>
                        )}

                        {(loadingTrends || Boolean(trends.diurnalMatrix?.dates?.length)) && (
                            <Box sx={{minHeight: 348}}>
                                {loadingTrends ? (
                                    <Skeleton variant="rounded" width="100%" height={348} data-testid="lane-diurnal-skeleton"/>
                                ) : (
                                    <DiurnalClockHeatmap
                                        matrix={trends.diurnalMatrix}
                                        laneLabel={displayLabel}
                                    />
                                )}
                            </Box>
                        )}

                        {(loadingTrends || Boolean(trends.seasonalAnalysis)) && (
                            <Box sx={{minHeight: 420}}>
                                {loadingTrends ? (
                                    <Skeleton variant="rounded" width="100%" height={420} data-testid="lane-seasonal-skeleton"/>
                                ) : (
                                    <SeasonalYoyAnalysisCard
                                        analysis={trends.seasonalAnalysis}
                                        laneLabel={displayLabel}
                                    />
                                )}
                            </Box>
                        )}

                        <Box sx={{minHeight: 96}}>
                            {loadingTrends ? (
                                <Skeleton variant="rounded" width="100%" height={96} data-testid="lane-burst-skeleton"/>
                            ) : (
                                <EventBurstBarcode
                                    ticks={trends.faultBarcodeTicks ?? []}
                                    windowStartUtc={windowStartUtc}
                                    windowEndUtc={windowEndUtc}
                                    laneLabel={displayLabel}
                                />
                            )}
                        </Box>

                        {(trends.serviceAnnotations ?? []).length > 0 && (
                            <Paper
                                variant="outlined"
                                sx={{p: 1.5, borderRadius: 1.5}}
                                data-testid="lane-service-annotations-list"
                            >
                                <Stack spacing={1.25}>
                                    <Stack direction="row" spacing={0.75} sx={{
                                        alignItems: "center"
                                    }}>
                                        <BuildRounded fontSize="small" color="primary" aria-hidden="true"/>
                                        <Typography variant="subtitle2" component="h3" sx={{
                                            fontWeight: 700
                                        }}>
                                            {t("diagServiceHistoryTitle")}
                                        </Typography>
                                    </Stack>
                                    <Stack spacing={1}>
                                        {(trends.serviceAnnotations ?? []).map((ann) => {
                                            const categoryMeta = SERVICE_CATEGORIES.find((cat) => cat.value === ann.category);
                                            return (
                                                <Box
                                                    key={ann.annotationId}
                                                    data-testid={`lane-service-annotation-${sanitizeTargetForTestId(ann.annotationId)}`}
                                                    sx={{
                                                        p: 1.25,
                                                        borderRadius: 1.25,
                                                        border: "1px solid",
                                                        borderColor: "divider",
                                                    }}
                                                >
                                                    <Stack spacing={0.75}>
                                                        <Stack
                                                            direction="row"
                                                            spacing={0.75}
                                                            useFlexGap
                                                            sx={{
                                                                alignItems: "center",
                                                                flexWrap: "wrap"
                                                            }}>
                                                            <Chip
                                                                size="small"
                                                                variant="outlined"
                                                                color="primary"
                                                                label={categoryMeta ? t(categoryMeta.labelKey) : ann.category}
                                                                sx={{fontWeight: 600}}
                                                            />
                                                            <Typography variant="caption" sx={{
                                                                color: "text.secondary"
                                                            }}>
                                                                {formatDiagnosticTimestamp(ann.serviceTimeUtc, intlLocale)}
                                                            </Typography>
                                                            {ann.author && (
                                                                <Typography variant="caption" sx={{
                                                                    color: "text.secondary"
                                                                }}>
                                                                    {`· ${ann.author}`}
                                                                </Typography>
                                                            )}
                                                        </Stack>
                                                        <Typography variant="body2">
                                                            {ann.summary}
                                                        </Typography>
                                                        {ann.verification && (
                                                            <PostMaintenanceVerificationPanel
                                                                verification={ann.verification}
                                                                compact
                                                            />
                                                        )}
                                                    </Stack>
                                                </Box>
                                            );
                                        })}
                                    </Stack>
                                </Stack>
                            </Paper>
                        )}
                    </Stack>
                </Collapse>
            </Stack>

            {/* Log Maintenance / Service Action Dialog */}
            <Dialog
                open={dialogOpen}
                onClose={() => {
                    if (!submitting) setDialogOpen(false);
                }}
                maxWidth="sm"
                fullWidth
                aria-labelledby={dialogTitleId}
                data-testid="log-service-annotation-dialog"
            >
                <DialogTitle id={dialogTitleId}>
                    {t("diagLogMaintenanceDialogTitle", {lane: displayLabel})}
                </DialogTitle>
                <DialogContent dividers>
                    <Stack spacing={2} sx={{pt: 0.5}}>
                        <FormControl size="small" fullWidth>
                            <InputLabel id={`${categorySelectId}-label`}>
                                {t("diagServiceCategoryLabel")}
                            </InputLabel>
                            <Select
                                labelId={`${categorySelectId}-label`}
                                id={categorySelectId}
                                label={t("diagServiceCategoryLabel")}
                                value={serviceCategory}
                                onChange={(e) => setServiceCategory(e.target.value as ServiceAnnotationCategory)}
                                data-testid="service-annotation-category-select"
                            >
                                {SERVICE_CATEGORIES.map((cat) => (
                                    <MenuItem key={cat.value} value={cat.value}>
                                        {t(cat.labelKey)}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <TextField
                            size="small"
                            fullWidth
                            type="datetime-local"
                            label={t("diagServiceTimeUtcLabel")}
                            value={serviceTimeUtc}
                            onChange={(e) => setServiceTimeUtc(e.target.value)}
                            slotProps={{
                                htmlInput: {"data-testid": "service-annotation-time-input"},
                                inputLabel: {shrink: true}
                            }} />

                        <TextField
                            size="small"
                            fullWidth
                            multiline
                            minRows={2}
                            required
                            label={t("diagServiceSummaryLabel")}
                            placeholder={t("diagServiceSummaryPlaceholder")}
                            value={serviceSummary}
                            onChange={(e) => setServiceSummary(e.target.value)}
                            slotProps={{
                                htmlInput: {maxLength: 500, "data-testid": "service-annotation-summary-input"}
                            }}
                        />

                        {submitError && (
                            <Alert severity="error" role="alert">
                                {submitError}
                            </Alert>
                        )}
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button type="button" onClick={() => setDialogOpen(false)} disabled={submitting}>
                        {t("cancel")}
                    </Button>
                    <Button
                        type="button"
                        variant="contained"
                        disabled={submitting}
                        onClick={() => void handleSubmitAnnotation()}
                        data-testid="service-annotation-submit-btn"
                    >
                        {submitting ? t("saving") : t("save")}
                    </Button>
                </DialogActions>
            </Dialog>
        </Paper>
    );
}
