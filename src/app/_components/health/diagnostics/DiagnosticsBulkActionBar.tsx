"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useEffect, useRef} from "react";
import {
    Alert,
    Button,
    Chip,
    Stack,
    Tooltip,
    Typography,
    useTheme,
} from "@mui/material";
import BuildCircleRounded from "@mui/icons-material/BuildCircleRounded";
import CloseRounded from "@mui/icons-material/CloseRounded";
import QrCode2Rounded from "@mui/icons-material/QrCode2Rounded";
import ScheduleRounded from "@mui/icons-material/ScheduleRounded";
import TaskAltRounded from "@mui/icons-material/TaskAltRounded";
import TuneRounded from "@mui/icons-material/TuneRounded";
import {
    type DiagnosticAckAction,
    MAX_BULK_ACK_BATCH_SIZE,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import type {DiagnosticsTranslateFn} from "./diagnosticsShared";

export interface DiagnosticsBulkActionBarProps {
    showBulkBar: boolean;
    selectedCount: number;
    isSelectionAtCap: boolean;
    bulkFeedback: {severity: "success" | "warning"; message: string} | null;
    onClearBulkFeedback: () => void;
    onOpenBulkDialog: (action: DiagnosticAckAction) => void;
    onOpenHandoffSelected: () => void;
    onClearSelection: () => void;
    t: DiagnosticsTranslateFn;
}

export function DiagnosticsBulkActionBar({
    showBulkBar,
    selectedCount,
    isSelectionAtCap,
    bulkFeedback,
    onClearBulkFeedback,
    onOpenBulkDialog,
    onOpenHandoffSelected,
    onClearSelection,
    t,
}: DiagnosticsBulkActionBarProps) {
    const theme = useTheme();
    const bulkBarRef = useRef<HTMLDivElement | null>(null);

    // Roving-tabindex keyboard navigation fallback for bulk action toolbar when native focusgroup is unavailable
    useEffect(() => {
        if (!showBulkBar) return;
        const bar = bulkBarRef.current;
        if (!bar || typeof HTMLElement === "undefined" || "focusGroup" in HTMLElement.prototype) {
            return;
        }
        const getItems = () =>
            Array.from(bar.querySelectorAll<HTMLButtonElement>('button:not([disabled]):not([aria-disabled="true"])'));
        const items = getItems();
        if (items.length === 0) return;
        if (!items.some((btn) => btn.tabIndex === 0)) {
            items.forEach((btn, idx) => {
                btn.tabIndex = idx === 0 ? 0 : -1;
            });
        }
        const onFocusIn = (event: FocusEvent) => {
            const target = event.target;
            const currentItems = getItems();
            if (target instanceof HTMLButtonElement && currentItems.includes(target)) {
                currentItems.forEach((btn) => {
                    btn.tabIndex = btn === target ? 0 : -1;
                });
            }
        };
        const onKeyDown = (event: KeyboardEvent) => {
            const currentItems = getItems();
            if (currentItems.length === 0) return;
            const activeIdx = currentItems.indexOf(document.activeElement as HTMLButtonElement);
            if (activeIdx < 0) return;
            const rtl = getComputedStyle(bar).direction === "rtl";
            let nextIdx: number | null = null;
            if (event.key === "ArrowRight") {
                nextIdx = (activeIdx + (rtl ? -1 : 1) + currentItems.length) % currentItems.length;
            } else if (event.key === "ArrowLeft") {
                nextIdx = (activeIdx + (rtl ? 1 : -1) + currentItems.length) % currentItems.length;
            } else if (event.key === "Home") {
                nextIdx = 0;
            } else if (event.key === "End") {
                nextIdx = currentItems.length - 1;
            }
            if (nextIdx !== null) {
                event.preventDefault();
                currentItems.forEach((btn, idx) => {
                    btn.tabIndex = idx === nextIdx ? 0 : -1;
                });
                currentItems[nextIdx]?.focus();
            }
        };
        bar.addEventListener("focusin", onFocusIn);
        bar.addEventListener("keydown", onKeyDown);
        return () => {
            bar.removeEventListener("focusin", onFocusIn);
            bar.removeEventListener("keydown", onKeyDown);
        };
    }, [showBulkBar]);

    return (
        <>
            {bulkFeedback && (
                <Alert
                    severity={bulkFeedback.severity}
                    onClose={onClearBulkFeedback}
                    data-testid="diagnostics-bulk-feedback"
                >
                    {bulkFeedback.message}
                </Alert>
            )}

            {showBulkBar && (
                <div
                    ref={bulkBarRef}
                    role="toolbar"
                    aria-label={t("diagBulkToolbarAria")}
                    className="oscar-dtc-bulk-bar"
                    data-testid="diagnostics-bulk-action-bar"
                    {...({focusgroup: "toolbar wrap"} as Record<string, string>)}
                    style={{
                        "--dtc-bulk-bg": theme.palette.mode === "dark" ? "#132235" : "#f0f7ff",
                        "--dtc-bulk-border-color": theme.palette.primary.main,
                        "--dtc-divider-color": theme.palette.divider,
                        "--dtc-bulk-shadow": theme.palette.mode === "dark"
                            ? "0 4px 12px rgba(0, 0, 0, 0.45)"
                            : "0 2px 10px rgba(15, 23, 42, 0.1)",
                    } as React.CSSProperties}
                >
                    <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap",
                        }}>
                        <Typography
                            variant="subtitle2"
                            component="span"
                            color="primary"
                            data-testid="diagnostics-bulk-selected-count"
                            sx={{
                                fontWeight: 700,
                            }}
                        >
                            {t("diagBulkSelectedCount", {count: selectedCount})}
                        </Typography>
                        {isSelectionAtCap && (
                            <Tooltip title={t("diagBulkMaxBatchNotice", {max: MAX_BULK_ACK_BATCH_SIZE})} arrow>
                                <Chip
                                    size="small"
                                    color="info"
                                    variant="outlined"
                                    label={t("diagBulkMaxReachedChip", {max: MAX_BULK_ACK_BATCH_SIZE})}
                                    data-testid="diagnostics-bulk-cap-chip"
                                    sx={{height: 22, fontWeight: 600}}
                                />
                            </Tooltip>
                        )}
                    </Stack>

                    <Stack
                        direction="row"
                        spacing={0.75}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap",
                        }}>
                        <Button
                            type="button"
                            size="small"
                            variant="contained"
                            color="primary"
                            startIcon={<BuildCircleRounded fontSize="small" aria-hidden="true"/>}
                            onClick={() => onOpenBulkDialog("DEFER_FOR_MAINTENANCE")}
                            data-testid="diagnostics-bulk-defer-btn"
                            sx={{
                                textTransform: "none",
                                minBlockSize: 28,
                                minInlineSize: 28,
                                "@media (pointer: coarse)": {minBlockSize: 44},
                            }}
                        >
                            {t("diagBulkDeferBtn")}
                        </Button>
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            startIcon={<ScheduleRounded fontSize="small" aria-hidden="true"/>}
                            onClick={() => onOpenBulkDialog("SNOOZE_7D")}
                            data-testid="diagnostics-bulk-snooze-btn"
                            sx={{
                                textTransform: "none",
                                minBlockSize: 28,
                                minInlineSize: 28,
                                "@media (pointer: coarse)": {minBlockSize: 44},
                            }}
                        >
                            {t("diagBulkSnoozeBtn")}
                        </Button>
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            color="success"
                            startIcon={<TaskAltRounded fontSize="small" aria-hidden="true"/>}
                            onClick={() => onOpenBulkDialog("RESOLVE")}
                            data-testid="diagnostics-bulk-resolve-btn"
                            sx={{
                                textTransform: "none",
                                minBlockSize: 28,
                                minInlineSize: 28,
                                "@media (pointer: coarse)": {minBlockSize: 44},
                            }}
                        >
                            {t("diagBulkResolveBtn")}
                        </Button>
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            startIcon={<TuneRounded fontSize="small" aria-hidden="true"/>}
                            onClick={() => onOpenBulkDialog("DEFER_FOR_MAINTENANCE")}
                            data-testid="diagnostics-bulk-actions-btn"
                            sx={{
                                textTransform: "none",
                                minBlockSize: 28,
                                minInlineSize: 28,
                                "@media (pointer: coarse)": {minBlockSize: 44},
                            }}
                        >
                            {t("diagBulkMoreActionsBtn")}
                        </Button>
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            startIcon={<QrCode2Rounded fontSize="small" aria-hidden="true"/>}
                            onClick={onOpenHandoffSelected}
                            data-testid="diagnostics-bulk-handoff-btn"
                            sx={{
                                textTransform: "none",
                                minBlockSize: 28,
                                minInlineSize: 28,
                                "@media (pointer: coarse)": {minBlockSize: 44},
                            }}
                        >
                            {t("diagBulkExportHandoffBtn")}
                        </Button>
                        <span
                            role="separator"
                            aria-orientation="vertical"
                            className="oscar-dtc-bulk-separator"
                        />
                        <Button
                            type="button"
                            size="small"
                            variant="text"
                            color="inherit"
                            startIcon={<CloseRounded fontSize="small" aria-hidden="true"/>}
                            onClick={onClearSelection}
                            data-testid="diagnostics-bulk-clear-btn"
                            sx={{
                                textTransform: "none",
                                minBlockSize: 28,
                                minInlineSize: 28,
                                "@media (pointer: coarse)": {minBlockSize: 44},
                            }}
                        >
                            {t("diagBulkClearBtn")}
                        </Button>
                    </Stack>
                </div>
            )}
        </>
    );
}
