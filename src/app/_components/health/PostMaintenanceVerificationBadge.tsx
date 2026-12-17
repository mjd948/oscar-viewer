"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useId, useState} from "react";
import {
    Alert,
    Box,
    Button,
    Chip,
    Collapse,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Tooltip,
    Typography,
    useTheme,
} from "@mui/material";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import ErrorRounded from "@mui/icons-material/ErrorRounded";
import ExpandLessRounded from "@mui/icons-material/ExpandLessRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import HelpOutlineRounded from "@mui/icons-material/HelpOutlineRounded";
import ReplayRounded from "@mui/icons-material/ReplayRounded";
import ScheduleRounded from "@mui/icons-material/ScheduleRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import type {
    PostMaintenanceMetricDelta,
    PostMaintenanceMetricOutcome,
    PostMaintenanceVerification,
    PostMaintenanceVerificationStatus,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";

function formatMetricNumber(value: number | null | undefined, unit: string | null | undefined, locale: string): string {
    if (typeof value !== "number" || !Number.isFinite(value)) {
        return "—";
    }
    const formatted = new Intl.NumberFormat(locale, {
        maximumFractionDigits: Math.abs(value) >= 100 ? 1 : 2,
    }).format(value);
    const trimmedUnit = String(unit ?? "").trim();
    if (!trimmedUnit) {
        return formatted;
    }
    return trimmedUnit === "%" ? `${formatted}%` : `${formatted} ${trimmedUnit}`;
}

function formatDeltaPct(deltaPct: number | null | undefined, deltaAbsolute: number | null | undefined, locale: string): string {
    if (typeof deltaPct === "number" && Number.isFinite(deltaPct)) {
        const sign = deltaPct > 0 ? "+" : "";
        return `${sign}${new Intl.NumberFormat(locale, {maximumFractionDigits: 1}).format(deltaPct)}%`;
    }
    if (typeof deltaAbsolute === "number" && Number.isFinite(deltaAbsolute)) {
        const sign = deltaAbsolute > 0 ? "+" : "";
        return `${sign}${new Intl.NumberFormat(locale, {maximumFractionDigits: 2}).format(deltaAbsolute)}`;
    }
    return "—";
}

export function getVerificationStatusMeta(
    verification: PostMaintenanceVerification,
    t: (key: string, values?: Record<string, unknown>) => string,
): {
    color: "success" | "warning" | "error" | "info" | "default";
    variant: "filled" | "outlined";
    label: string;
    icon: React.ReactElement;
} {
    const totalDays = Math.max(1, Math.round((verification.postWindowHours || 168) / 24));
    const elapsedDays = Math.max(0, Math.min(totalDays, Math.floor(verification.daysElapsedSinceService ?? 0)));

    switch (verification.status as PostMaintenanceVerificationStatus) {
        case "VERIFIED_IMPROVED":
            return {
                color: "success",
                variant: "filled",
                label: t("diagVerifyStatusImproved"),
                icon: <CheckCircleRounded fontSize="small" aria-hidden="true"/>,
            };
        case "UNCHANGED_ESCALATE":
            return {
                color: "warning",
                variant: "filled",
                label: t("diagVerifyStatusUnchanged"),
                icon: <WarningAmberRounded fontSize="small" aria-hidden="true"/>,
            };
        case "WORSENED_ESCALATE":
            return {
                color: "error",
                variant: "filled",
                label: t("diagVerifyStatusWorsened"),
                icon: <ErrorRounded fontSize="small" aria-hidden="true"/>,
            };
        case "PENDING_POST_WINDOW":
            return {
                color: "info",
                variant: "outlined",
                label: t("diagVerifyStatusPending", {elapsed: elapsedDays, total: totalDays}),
                icon: <ScheduleRounded fontSize="small" aria-hidden="true"/>,
            };
        case "INSUFFICIENT_DATA":
        default:
            return {
                color: "default",
                variant: "outlined",
                label: t("diagVerifyStatusInsufficient"),
                icon: <HelpOutlineRounded fontSize="small" aria-hidden="true"/>,
            };
    }
}

function getOutcomeMeta(
    outcome: PostMaintenanceMetricOutcome,
    t: (key: string) => string,
): {color: "success" | "warning" | "error" | "default"; label: string} {
    switch (outcome) {
        case "IMPROVED":
            return {color: "success", label: t("diagVerifyOutcomeImproved")};
        case "UNCHANGED":
            return {color: "warning", label: t("diagVerifyOutcomeUnchanged")};
        case "WORSENED":
            return {color: "error", label: t("diagVerifyOutcomeWorsened")};
        case "INSUFFICIENT_DATA":
        default:
            return {color: "default", label: t("diagVerifyOutcomeInsufficient")};
    }
}

export interface PostMaintenanceVerificationChipProps {
    verification: PostMaintenanceVerification;
    showTooltip?: boolean;
}

export function PostMaintenanceVerificationChip({
    verification,
    showTooltip = true,
}: PostMaintenanceVerificationChipProps) {
    const {t} = useLanguage();
    const meta = getVerificationStatusMeta(verification, t);

    const chip = (
        <Chip
            size="small"
            color={meta.color}
            variant={meta.variant}
            icon={meta.icon}
            label={meta.label}
            data-testid="annotation-verification-chip"
            data-verification-status={verification.status}
            sx={{fontWeight: 700, flexShrink: 0}}
        />
    );

    if (!showTooltip || !verification.summary) {
        return chip;
    }

    return (
        <Tooltip title={verification.summary} arrow>
            {chip}
        </Tooltip>
    );
}

export interface PostMaintenanceVerificationPanelProps {
    verification: PostMaintenanceVerification;
    defaultExpanded?: boolean;
    canReopen?: boolean;
    onReopen?: () => void;
    compact?: boolean;
    hideChip?: boolean;
}

export default function PostMaintenanceVerificationPanel({
    verification,
    defaultExpanded = false,
    canReopen = false,
    onReopen,
    compact = false,
    hideChip = false,
}: PostMaintenanceVerificationPanelProps) {
    const {language, t} = useLanguage();
    const theme = useTheme();
    const intlLocale = getIntlLocale(language);
    const [expanded, setExpanded] = useState(defaultExpanded);
    const tableCaptionId = useId();

    const preDays = Math.max(1, Math.round((verification.preWindowHours || 168) / 24));
    const postDays = Math.max(1, Math.round((verification.postWindowHours || 168) / 24));
    const deltas: PostMaintenanceMetricDelta[] = Array.isArray(verification.metricDeltas)
        ? verification.metricDeltas
        : [];
    const showEscalate = Boolean(
        verification.escalateRecommended
        || verification.status === "UNCHANGED_ESCALATE"
        || verification.status === "WORSENED_ESCALATE",
    );

    const borderColor =
        verification.status === "VERIFIED_IMPROVED"
            ? theme.palette.success.main
            : verification.status === "WORSENED_ESCALATE"
                ? theme.palette.error.main
                : verification.status === "UNCHANGED_ESCALATE"
                    ? theme.palette.warning.main
                    : verification.status === "PENDING_POST_WINDOW"
                        ? theme.palette.info.main
                        : theme.palette.divider;

    return (
        <Box
            data-testid="verification-delta-panel"
            data-verification-status={verification.status}
            sx={{
                p: compact ? 1 : 1.25,
                borderRadius: 1.5,
                border: "1px solid",
                borderColor: "divider",
                borderInlineStart: `3px solid ${borderColor}`,
                bgcolor: theme.palette.mode === "dark"
                    ? "rgba(255, 255, 255, 0.025)"
                    : "rgba(15, 23, 42, 0.02)",
            }}
        >
            <Stack spacing={1}>
                <Stack
                    direction={{xs: "column", sm: "row"}}
                    spacing={1}
                    useFlexGap
                    sx={{
                        alignItems: {xs: "flex-start", sm: "center"},
                        justifyContent: "space-between",
                        flexWrap: "wrap"
                    }}>
                    <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                fontWeight: 700
                            }}>
                            {t("diagVerifyHeading")}
                        </Typography>
                        {!hideChip && (
                            <PostMaintenanceVerificationChip verification={verification} showTooltip={false}/>
                        )}
                        {verification.primaryMetricLabel && verification.deltaPct != null && (
                            <Typography
                                variant="caption"
                                data-testid="verification-primary-delta"
                                sx={{
                                    color: "text.secondary",
                                    fontVariantNumeric: "tabular-nums"
                                }}>
                                {`${verification.primaryMetricLabel}: ${formatMetricNumber(verification.preValue, verification.unit, intlLocale)} → ${formatMetricNumber(verification.postValue, verification.unit, intlLocale)} (${formatDeltaPct(verification.deltaPct, null, intlLocale)})`}
                            </Typography>
                        )}
                    </Stack>

                    {deltas.length > 0 && (
                        <Button
                            type="button"
                            size="small"
                            variant="text"
                            aria-expanded={expanded}
                            onClick={() => setExpanded((prev) => !prev)}
                            endIcon={expanded
                                ? <ExpandLessRounded fontSize="small" aria-hidden="true"/>
                                : <ExpandMoreRounded fontSize="small" aria-hidden="true"/>}
                            data-testid="verification-delta-toggle"
                            sx={{textTransform: "none", py: 0.25}}
                        >
                            {expanded
                                ? t("diagVerifyHideDeltas")
                                : t("diagVerifyShowDeltas", {count: deltas.length})}
                        </Button>
                    )}
                </Stack>

                {verification.summary && (
                    <Typography variant="body2" data-testid="verification-summary-text" sx={{
                        color: "text.primary"
                    }}>
                        {verification.summary}
                    </Typography>
                )}

                <Typography variant="caption" sx={{
                    color: "text.secondary"
                }}>
                    {t("diagVerifyWindowCaption", {
                        preDays,
                        postDays,
                        elapsed: Math.max(0, Math.floor(verification.daysElapsedSinceService ?? 0)),
                    })}
                </Typography>

                {showEscalate && (
                    <Alert
                        severity={verification.status === "WORSENED_ESCALATE" ? "error" : "warning"}
                        data-testid="verification-escalate-callout"
                        action={canReopen && onReopen ? (
                            <Button
                                type="button"
                                size="small"
                                color="inherit"
                                variant="outlined"
                                startIcon={<ReplayRounded fontSize="small" aria-hidden="true"/>}
                                onClick={onReopen}
                                data-testid="verification-reopen-btn"
                                sx={{textTransform: "none", whiteSpace: "nowrap"}}
                            >
                                {t("diagVerifyReopenBtn")}
                            </Button>
                        ) : undefined}
                    >
                        <Typography variant="body2" sx={{
                            fontWeight: 600
                        }}>
                            {verification.status === "WORSENED_ESCALATE"
                                ? t("diagVerifyEscalateTitleWorsened")
                                : t("diagVerifyEscalateTitleUnchanged")}
                        </Typography>
                        <Typography variant="caption" sx={{
                            display: "block"
                        }}>
                            {t("diagVerifyEscalateGuidance")}
                        </Typography>
                    </Alert>
                )}

                {deltas.length > 0 && (
                    <Collapse in={expanded} unmountOnExit>
                        <TableContainer
                            tabIndex={0}
                            role="region"
                            aria-labelledby={tableCaptionId}
                            sx={{
                                maxBlockSize: 320,
                                border: "1px solid",
                                borderColor: "divider",
                                borderRadius: 1,
                            }}
                        >
                            <Table
                                size="small"
                                stickyHeader
                                data-testid="verification-delta-table"
                            >
                                <caption
                                    id={tableCaptionId}
                                    style={{
                                        captionSide: "top",
                                        textAlign: "left",
                                        padding: "6px 12px",
                                        fontSize: "0.75rem",
                                        fontWeight: 600,
                                        color: theme.palette.text.secondary,
                                    }}
                                >
                                    {t("diagVerifyDeltaTableCaption", {preDays, postDays})}
                                </caption>
                                <TableHead>
                                    <TableRow>
                                        <TableCell scope="col" sx={{fontWeight: 700}}>
                                            {t("diagVerifyColMetric")}
                                        </TableCell>
                                        <TableCell scope="col" align="right" sx={{fontWeight: 700, whiteSpace: "nowrap"}}>
                                            {t("diagVerifyColPre", {days: preDays})}
                                        </TableCell>
                                        <TableCell scope="col" align="right" sx={{fontWeight: 700, whiteSpace: "nowrap"}}>
                                            {t("diagVerifyColPost", {days: postDays})}
                                        </TableCell>
                                        <TableCell scope="col" align="right" sx={{fontWeight: 700, whiteSpace: "nowrap"}}>
                                            {t("diagVerifyColDelta")}
                                        </TableCell>
                                        <TableCell scope="col" sx={{fontWeight: 700}}>
                                            {t("diagVerifyColOutcome")}
                                        </TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {deltas.map((delta) => {
                                        const outcomeMeta = getOutcomeMeta(delta.outcome, t);
                                        return (
                                            <TableRow key={delta.metricKey} hover>
                                                <TableCell component="th" scope="row" sx={{fontWeight: 600}}>
                                                    {delta.label}
                                                </TableCell>
                                                <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap"}}>
                                                    {formatMetricNumber(delta.preValue, delta.unit, intlLocale)}
                                                </TableCell>
                                                <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap"}}>
                                                    {formatMetricNumber(delta.postValue, delta.unit, intlLocale)}
                                                </TableCell>
                                                <TableCell align="right" sx={{fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", fontWeight: 700}}>
                                                    {formatDeltaPct(delta.deltaPct, delta.deltaAbsolute, intlLocale)}
                                                </TableCell>
                                                <TableCell>
                                                    <Chip
                                                        size="small"
                                                        color={outcomeMeta.color}
                                                        variant={outcomeMeta.color === "default" ? "outlined" : "filled"}
                                                        label={outcomeMeta.label}
                                                        sx={{fontWeight: 700, height: 22, fontSize: "0.72rem"}}
                                                    />
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Collapse>
                )}
            </Stack>
        </Box>
    );
}
