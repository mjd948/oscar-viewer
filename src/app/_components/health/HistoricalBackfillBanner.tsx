"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useId, useRef} from "react";
import {
    Alert,
    Box,
    Button,
    Paper,
    Stack,
    Typography,
    useTheme,
} from "@mui/material";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import ErrorOutlineRounded from "@mui/icons-material/ErrorOutlineRounded";
import HistoryRounded from "@mui/icons-material/HistoryRounded";
import PauseCircleOutlineRounded from "@mui/icons-material/PauseCircleOutlineRounded";
import PauseRounded from "@mui/icons-material/PauseRounded";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import ReplayRounded from "@mui/icons-material/ReplayRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import type {
    BackfillControlAction,
    BackfillStatus,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import "./HistoricalBackfillBanner.css";

export interface HistoricalBackfillBannerProps {
    backfill: BackfillStatus | null | undefined;
    isAdmin?: boolean;
    compact?: boolean;
    actionPending?: boolean;
    actionError?: string | null;
    onControlAction?: (action: BackfillControlAction) => void | Promise<void>;
}

export interface HistoricalBackfillFooterProps {
    backfill: BackfillStatus | null | undefined;
    isAdmin?: boolean;
    actionPending?: boolean;
    actionError?: string | null;
    onControlAction?: (action: BackfillControlAction) => void | Promise<void>;
}

function clampPercent(raw: number | null | undefined): number {
    if (typeof raw !== "number" || !Number.isFinite(raw)) {
        return 0;
    }
    return Math.min(100, Math.max(0, raw));
}

export default function HistoricalBackfillBanner({
    backfill,
    isAdmin = false,
    compact = false,
    actionPending = false,
    actionError = null,
    onControlAction,
}: HistoricalBackfillBannerProps) {
    const {t} = useLanguage();
    const theme = useTheme();
    const statusLabelId = useId();

    if (
        !backfill
        || (backfill.state !== "RUNNING" && backfill.state !== "PAUSED" && backfill.state !== "FAILED")
    ) {
        return null;
    }

    const isDark = theme.palette.mode === "dark";
    const clampedPct = clampPercent(backfill.percentComplete);
    const displayPct = Math.round(clampedPct);
    const monthsTotal = typeof backfill.monthsTotal === "number" && Number.isFinite(backfill.monthsTotal)
        ? Math.max(0, backfill.monthsTotal)
        : 0;
    const monthsCompleted = typeof backfill.monthsCompleted === "number" && Number.isFinite(backfill.monthsCompleted)
        ? Math.max(0, backfill.monthsCompleted)
        : 0;
    const isIndeterminate = backfill.state === "RUNNING" && monthsTotal <= 0 && clampedPct <= 0;

    const visual = (() => {
        switch (backfill.state) {
            case "PAUSED":
                return {
                    statusLabel: t("diagBackfillStatusPaused"),
                    borderColor: "warning.main",
                    bgcolor: isDark ? "rgba(237, 108, 2, 0.10)" : "rgba(237, 108, 2, 0.045)",
                    progressFill: theme.palette.warning.main,
                    icon: <PauseCircleOutlineRounded color="warning" fontSize="small" aria-hidden="true"/>,
                    toggleAction: "resume" as BackfillControlAction,
                    toggleLabel: t("diagBackfillResumeBtn"),
                    toggleIcon: <PlayArrowRounded fontSize="small" aria-hidden="true"/>,
                    toggleColor: "warning" as const,
                };
            case "FAILED":
                return {
                    statusLabel: t("diagBackfillStatusFailed"),
                    borderColor: "error.main",
                    bgcolor: isDark ? "rgba(244, 67, 54, 0.10)" : "rgba(211, 47, 47, 0.045)",
                    progressFill: theme.palette.error.main,
                    icon: <ErrorOutlineRounded color="error" fontSize="small" aria-hidden="true"/>,
                    toggleAction: "resume" as BackfillControlAction,
                    toggleLabel: t("diagBackfillRetryBtn"),
                    toggleIcon: <ReplayRounded fontSize="small" aria-hidden="true"/>,
                    toggleColor: "error" as const,
                };
            default:
                return {
                    statusLabel: backfill.newestFirst
                        ? t("diagBackfillStatusRunningNewestFirst")
                        : t("diagBackfillStatusRunning"),
                    borderColor: "info.main",
                    bgcolor: isDark ? "rgba(2, 136, 209, 0.10)" : "rgba(2, 136, 209, 0.045)",
                    progressFill: theme.palette.info.main,
                    icon: <HistoryRounded color="info" fontSize="small" aria-hidden="true"/>,
                    toggleAction: "pause" as BackfillControlAction,
                    toggleLabel: t("diagBackfillPauseBtn"),
                    toggleIcon: <PauseRounded fontSize="small" aria-hidden="true"/>,
                    toggleColor: "info" as const,
                };
        }
    })();

    const progressTrack = isDark ? "rgba(255, 255, 255, 0.14)" : "rgba(15, 23, 42, 0.10)";

    return (
        <Paper
            variant="outlined"
            data-testid="subsystem-health-backfill-banner"
            sx={{
                p: compact ? 1.25 : 1.5,
                borderColor: visual.borderColor,
                borderInlineStartWidth: 4,
                bgcolor: visual.bgcolor,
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
                        spacing={0.75}
                        sx={{
                            alignItems: "center",
                            minInlineSize: 0
                        }}>
                        {visual.icon}
                        <Typography id={statusLabelId} variant="subtitle2" sx={{
                            fontWeight: 700
                        }}>
                            {visual.statusLabel}
                        </Typography>
                    </Stack>

                    <Stack
                        direction="row"
                        spacing={1.25}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
                        <Typography
                            variant="caption"
                            data-testid="subsystem-health-backfill-percent"
                            sx={{
                                fontWeight: 700,
                                fontVariantNumeric: "tabular-nums"
                            }}>
                            {`${displayPct}%`}
                        </Typography>

                        {monthsTotal > 0 && (
                            <Typography
                                variant="caption"
                                data-testid="subsystem-health-backfill-months"
                                sx={{
                                    color: "text.secondary",
                                    fontVariantNumeric: "tabular-nums"
                                }}>
                                {t("diagBackfillMonthsProgress", {
                                    completed: monthsCompleted,
                                    total: monthsTotal,
                                })}
                            </Typography>
                        )}

                        {backfill.state === "RUNNING" && backfill.currentMonth && (
                            <Typography
                                variant="caption"
                                data-testid="subsystem-health-backfill-current-month"
                                sx={{
                                    color: "text.secondary",
                                    fontFamily: "monospace"
                                }}>
                                {t("diagBackfillCurrentMonth", {month: backfill.currentMonth})}
                            </Typography>
                        )}

                        {isAdmin && onControlAction && (
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                color={visual.toggleColor}
                                startIcon={visual.toggleIcon}
                                disabled={actionPending}
                                onClick={() => void onControlAction(visual.toggleAction)}
                                data-testid="subsystem-health-backfill-toggle-btn"
                                sx={{textTransform: "none", py: 0.25, px: 1, minBlockSize: 28}}
                            >
                                {visual.toggleLabel}
                            </Button>
                        )}
                    </Stack>
                </Stack>

                <progress
                    className="oscar-backfill-progress"
                    aria-labelledby={statusLabelId}
                    max={100}
                    {...(isIndeterminate ? {} : {value: clampedPct})}
                    data-testid="subsystem-health-backfill-progress"
                    style={{
                        "--backfill-progress-fill": visual.progressFill,
                        "--backfill-progress-track": progressTrack,
                    } as React.CSSProperties}
                />

                <Typography variant="caption" sx={{
                    color: "text.secondary"
                }}>
                    {t("diagBackfillHelperText")}
                </Typography>

                {backfill.state === "FAILED" && backfill.lastError && (
                    <Typography
                        variant="caption"
                        data-testid="subsystem-health-backfill-error"
                        sx={{
                            color: "error.main",
                            fontFamily: "monospace",
                            wordBreak: "break-word"
                        }}>
                        {backfill.lastError}
                    </Typography>
                )}

                {actionError && (
                    <Alert
                        severity="error"
                        role="alert"
                        data-testid="subsystem-health-backfill-action-error"
                        sx={{py: 0.25}}
                    >
                        {actionError}
                    </Alert>
                )}
            </Stack>
        </Paper>
    );
}

export function HistoricalBackfillFooter({
    backfill,
    isAdmin = false,
    actionPending = false,
    actionError = null,
    onControlAction,
}: HistoricalBackfillFooterProps) {
    const {t} = useLanguage();
    const theme = useTheme();
    const rebuildDialogRef = useRef<HTMLDialogElement | null>(null);
    const rebuildDialogTitleId = useId();

    if (!backfill || backfill.state !== "COMPLETED" || !(backfill.monthsTotal > 0)) {
        return null;
    }

    const monthsCompleted = typeof backfill.monthsCompleted === "number" && Number.isFinite(backfill.monthsCompleted)
        ? Math.max(0, backfill.monthsCompleted)
        : 0;

    const summaryText = backfill.oldestArchiveMonth && backfill.newestArchiveMonth
        ? t("diagBackfillCompleteSpan", {
            oldest: backfill.oldestArchiveMonth,
            newest: backfill.newestArchiveMonth,
            months: monthsCompleted,
        })
        : t("diagBackfillCompleteMonthsOnly", {months: monthsCompleted});

    const openRebuildDialog = () => {
        const dlg = rebuildDialogRef.current;
        if (dlg && typeof dlg.showModal === "function" && !dlg.open) {
            dlg.returnValue = "";
            dlg.showModal();
        }
    };

    const handleDialogClose = () => {
        const dlg = rebuildDialogRef.current;
        const choice = dlg?.returnValue ?? "";
        if (dlg) {
            dlg.returnValue = "";
        }
        if (choice === "confirm" && onControlAction) {
            void onControlAction("rebuild");
        }
    };

    return (
        <Box
            component="footer"
            data-testid="subsystem-health-backfill-complete"
            sx={{
                pt: 1.25,
                borderTop: 1,
                borderColor: "divider",
            }}
        >
            <Stack
                direction={{xs: "column", sm: "row"}}
                spacing={1}
                useFlexGap
                sx={{
                    alignItems: {xs: "flex-start", sm: "center"},
                    justifyContent: "space-between",
                    flexWrap: "wrap"
                }}>
                <Stack direction="row" spacing={0.75} sx={{
                    alignItems: "center"
                }}>
                    <CheckCircleOutlineRounded
                        sx={{fontSize: 16, color: "text.secondary"}}
                        aria-hidden="true"
                    />
                    <Typography variant="caption" sx={{
                        color: "text.secondary"
                    }}>
                        {summaryText}
                    </Typography>
                </Stack>

                {isAdmin && onControlAction && (
                    <Button
                        type="button"
                        size="small"
                        variant="text"
                        startIcon={<HistoryRounded fontSize="small" aria-hidden="true"/>}
                        disabled={actionPending}
                        onClick={openRebuildDialog}
                        data-testid="subsystem-health-backfill-rebuild-btn"
                        sx={{
                            textTransform: "none",
                            color: "text.secondary",
                            fontSize: "0.75rem",
                            py: 0.25,
                            px: 0.75,
                            minBlockSize: 28,
                            "&:hover": {color: "text.primary"},
                        }}
                    >
                        {t("diagBackfillRebuildBtn")}
                    </Button>
                )}
            </Stack>

            {actionError && (
                <Alert
                    severity="error"
                    role="alert"
                    data-testid="subsystem-health-backfill-action-error"
                    sx={{mt: 1, py: 0.25}}
                >
                    {actionError}
                </Alert>
            )}

            {isAdmin && onControlAction && (
                <dialog
                    ref={rebuildDialogRef}
                    aria-labelledby={rebuildDialogTitleId}
                    className="oscar-backfill-dialog"
                    data-testid="subsystem-health-backfill-rebuild-dialog"
                    onClose={handleDialogClose}
                    style={{
                        "--backfill-dialog-bg": theme.palette.background.paper,
                        "--backfill-dialog-color": theme.palette.text.primary,
                        "--backfill-dialog-border": theme.palette.divider,
                    } as React.CSSProperties}
                >
                    <div className="oscar-backfill-dialog-body">
                        <Typography
                            id={rebuildDialogTitleId}
                            variant="h6"
                            component="h1"
                            sx={{
                                fontWeight: 700,
                                mb: 1
                            }}>
                            {t("diagBackfillRebuildConfirmTitle")}
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: "text.secondary",
                                mb: 2.5
                            }}>
                            {t("diagBackfillRebuildConfirmBody")}
                        </Typography>
                        <form method="dialog">
                            <Stack direction="row" spacing={1.25} sx={{
                                justifyContent: "flex-end"
                            }}>
                                <Button
                                    type="submit"
                                    value="cancel"
                                    variant="outlined"
                                    autoFocus
                                    data-testid="subsystem-health-backfill-rebuild-cancel-btn"
                                    sx={{textTransform: "none"}}
                                >
                                    {t("cancel")}
                                </Button>
                                <Button
                                    type="submit"
                                    value="confirm"
                                    variant="contained"
                                    color="warning"
                                    data-testid="subsystem-health-backfill-rebuild-confirm-btn"
                                    sx={{textTransform: "none"}}
                                >
                                    {t("diagBackfillRebuildConfirmAction")}
                                </Button>
                            </Stack>
                        </form>
                    </div>
                </dialog>
            )}
        </Box>
    );
}
