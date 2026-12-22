"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useId} from "react";
import {
    Alert,
    Box,
    Button,
    Checkbox,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    FormControlLabel,
    FormHelperText,
    InputLabel,
    MenuItem,
    Select,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import type {
    DiagnosticAckAction,
    DiagnosticIndicator,
    ServiceAnnotationCategory,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {formatDtcTitle, formatTargetLabel} from "@/lib/data/oscar/diagnosticsI18n";
import FleetReliabilityExportDialog from "../FleetReliabilityExportDialog";
import MaintenanceHandoffDialog from "../MaintenanceHandoffDialog";
import {
    ACK_ACTIONS,
    type DiagnosticsTranslateFn,
    SERVICE_CATEGORIES,
} from "./diagnosticsShared";

export interface DiagnosticsTriageDialogsProps {
    t: DiagnosticsTranslateFn;
    isAdmin: boolean;
    canAcknowledge: boolean;
    effectiveViewKey: string | null;
    // Single-indicator Ack dialog
    ackTarget: DiagnosticIndicator | null;
    ackAction: DiagnosticAckAction;
    onAckActionChange: (action: DiagnosticAckAction) => void;
    ackNote: string;
    onAckNoteChange: (note: string) => void;
    ackCreateAnnotation: boolean;
    onAckCreateAnnotationChange: (checked: boolean) => void;
    ackServiceCategory: ServiceAnnotationCategory;
    onAckServiceCategoryChange: (cat: ServiceAnnotationCategory) => void;
    ackSubmitting: boolean;
    ackError: string | null;
    onCloseAckDialog: () => void;
    onSubmitAck: () => void | Promise<void>;
    // Bulk triage dialog
    bulkDialogOpen: boolean;
    selectedIndicators: DiagnosticIndicator[];
    bulkAction: DiagnosticAckAction;
    onBulkActionChange: (action: DiagnosticAckAction) => void;
    bulkNote: string;
    onBulkNoteChange: (note: string) => void;
    bulkCreateAnnotation: boolean;
    onBulkCreateAnnotationChange: (checked: boolean) => void;
    bulkServiceCategory: ServiceAnnotationCategory;
    onBulkServiceCategoryChange: (cat: ServiceAnnotationCategory) => void;
    bulkSubmitting: boolean;
    bulkError: string | null;
    onCloseBulkDialog: () => void;
    onSubmitBulk: () => void | Promise<void>;
    // Fleet export & maintenance handoff dialogs
    exportDialogOpen: boolean;
    onCloseExportDialog: () => void;
    handoffDialogOpen: boolean;
    handoffDefaultSelected: boolean;
    onCloseHandoffDialog: () => void;
    onHandoffImported: () => void;
}

export function DiagnosticsTriageDialogs({
    t,
    isAdmin,
    canAcknowledge,
    effectiveViewKey,
    ackTarget,
    ackAction,
    onAckActionChange,
    ackNote,
    onAckNoteChange,
    ackCreateAnnotation,
    onAckCreateAnnotationChange,
    ackServiceCategory,
    onAckServiceCategoryChange,
    ackSubmitting,
    ackError,
    onCloseAckDialog,
    onSubmitAck,
    bulkDialogOpen,
    selectedIndicators,
    bulkAction,
    onBulkActionChange,
    bulkNote,
    onBulkNoteChange,
    bulkCreateAnnotation,
    onBulkCreateAnnotationChange,
    bulkServiceCategory,
    onBulkServiceCategoryChange,
    bulkSubmitting,
    bulkError,
    onCloseBulkDialog,
    onSubmitBulk,
    exportDialogOpen,
    onCloseExportDialog,
    handoffDialogOpen,
    handoffDefaultSelected,
    onCloseHandoffDialog,
    onHandoffImported,
}: DiagnosticsTriageDialogsProps) {
    const ackDialogTitleId = useId();
    const ackActionSelectId = useId();
    const ackServiceCategoryId = useId();
    const bulkDialogTitleId = useId();
    const bulkActionSelectId = useId();
    const bulkServiceCategoryId = useId();

    const selectedAckHelperKey = ACK_ACTIONS.find((opt) => opt.value === ackAction)?.helperKey ?? "diagAckHelperSnooze";
    const ackActionHelperId = `${ackActionSelectId}-helper`;
    const selectedBulkHelperKey = ACK_ACTIONS.find((opt) => opt.value === bulkAction)?.helperKey ?? "diagAckHelperSnooze";
    const bulkActionHelperId = `${bulkActionSelectId}-helper`;

    return (
        <>
            {/* Acknowledge / Snooze / Dismiss / Resolve Dialog */}
            <Dialog
                open={Boolean(ackTarget)}
                onClose={onCloseAckDialog}
                maxWidth="sm"
                fullWidth
                aria-labelledby={ackDialogTitleId}
                data-testid="dtc-acknowledge-dialog"
            >
                <DialogTitle id={ackDialogTitleId}>
                    {ackTarget
                        ? `${t("diagAckDialogTitle")} — ${formatDtcTitle(ackTarget.dtcCode, t)} (${formatTargetLabel(ackTarget.targetUid, ackTarget.targetLabel, t)})`
                        : t("diagAckDialogTitle")}
                </DialogTitle>
                <DialogContent dividers>
                    <Stack spacing={2} sx={{pt: 0.5}}>
                        <FormControl size="small" fullWidth>
                            <InputLabel id={`${ackActionSelectId}-label`}>
                                {t("diagAckActionLabel")}
                            </InputLabel>
                            <Select
                                labelId={`${ackActionSelectId}-label`}
                                id={ackActionSelectId}
                                label={t("diagAckActionLabel")}
                                value={ackAction}
                                onChange={(e) => onAckActionChange(e.target.value as DiagnosticAckAction)}
                                SelectDisplayProps={{"aria-describedby": ackActionHelperId}}
                                data-testid="dtc-ack-action-select"
                            >
                                {ACK_ACTIONS.map((opt) => (
                                    <MenuItem key={opt.value} value={opt.value} data-testid={`dtc-ack-option-${opt.value}`}>
                                        {t(opt.labelKey)}
                                    </MenuItem>
                                ))}
                            </Select>
                            <FormHelperText
                                id={ackActionHelperId}
                                data-testid="dtc-ack-action-helper"
                                sx={{mx: 0, mt: 0.75}}
                            >
                                {t(selectedAckHelperKey)}
                            </FormHelperText>
                        </FormControl>

                        <TextField
                            size="small"
                            fullWidth
                            multiline
                            minRows={2}
                            label={t("diagAckNoteLabel")}
                            placeholder={t("diagAckNotePlaceholder")}
                            value={ackNote}
                            onChange={(e) => onAckNoteChange(e.target.value)}
                            slotProps={{
                                htmlInput: {maxLength: 500, "data-testid": "dtc-ack-note-input"},
                            }}
                        />

                        <FormControlLabel
                            control={
                                <Checkbox
                                    size="small"
                                    checked={ackCreateAnnotation}
                                    onChange={(e) => onAckCreateAnnotationChange(e.target.checked)}
                                    data-testid="dtc-ack-create-annotation-checkbox"
                                />
                            }
                            label={t("diagAckCreateServiceAnnotation")}
                        />

                        {ackCreateAnnotation && (
                            <FormControl size="small" fullWidth>
                                <InputLabel id={`${ackServiceCategoryId}-label`}>
                                    {t("diagServiceCategoryLabel")}
                                </InputLabel>
                                <Select
                                    labelId={`${ackServiceCategoryId}-label`}
                                    id={ackServiceCategoryId}
                                    label={t("diagServiceCategoryLabel")}
                                    value={ackServiceCategory}
                                    onChange={(e) => onAckServiceCategoryChange(e.target.value as ServiceAnnotationCategory)}
                                    data-testid="dtc-ack-service-category-select"
                                >
                                    {SERVICE_CATEGORIES.map((cat) => (
                                        <MenuItem key={cat.value} value={cat.value}>
                                            {t(cat.labelKey)}
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>
                        )}

                        {ackError && (
                            <Alert severity="error" role="alert">
                                {ackError}
                            </Alert>
                        )}
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button type="button" onClick={onCloseAckDialog} disabled={ackSubmitting}>
                        {t("cancel")}
                    </Button>
                    <Button
                        type="button"
                        variant="contained"
                        disabled={ackSubmitting}
                        onClick={() => void onSubmitAck()}
                        data-testid="dtc-ack-submit-btn"
                    >
                        {ackSubmitting ? t("saving") : t("save")}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Bulk Maintenance Issue Triage Confirmation Dialog */}
            {canAcknowledge && (
                <Dialog
                    open={bulkDialogOpen}
                    onClose={onCloseBulkDialog}
                    maxWidth="sm"
                    fullWidth
                    aria-labelledby={bulkDialogTitleId}
                    data-testid="diagnostics-bulk-dialog"
                >
                    <DialogTitle id={bulkDialogTitleId}>
                        {t("diagBulkDialogTitle", {count: selectedIndicators.length})}
                    </DialogTitle>
                    <DialogContent dividers>
                        <Stack spacing={2} sx={{pt: 0.5}}>
                            <Box data-testid="diagnostics-bulk-target-preview">
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        fontWeight: 700,
                                        display: "block",
                                        mb: 0.75,
                                    }}>
                                    {t("diagBulkDialogSelectedHeading", {count: selectedIndicators.length})}
                                </Typography>
                                <Stack direction="row" spacing={0.5} useFlexGap sx={{
                                    flexWrap: "wrap",
                                }}>
                                    {selectedIndicators.slice(0, 6).map((ind) => (
                                        <Chip
                                            key={ind.indicatorId}
                                            size="small"
                                            variant="outlined"
                                            label={`${formatTargetLabel(ind.targetUid, ind.targetLabel, t)} · ${formatDtcTitle(ind.dtcCode, t)}`}
                                            sx={{fontSize: "0.75rem"}}
                                        />
                                    ))}
                                    {selectedIndicators.length > 6 && (
                                        <Chip
                                            size="small"
                                            color="primary"
                                            variant="outlined"
                                            label={t("diagBulkTargetsMore", {count: selectedIndicators.length - 6})}
                                            data-testid="diagnostics-bulk-targets-more"
                                            sx={{fontWeight: 600}}
                                        />
                                    )}
                                </Stack>
                            </Box>

                            <FormControl size="small" fullWidth>
                                <InputLabel id={`${bulkActionSelectId}-label`}>
                                    {t("diagAckActionLabel")}
                                </InputLabel>
                                <Select
                                    labelId={`${bulkActionSelectId}-label`}
                                    id={bulkActionSelectId}
                                    label={t("diagAckActionLabel")}
                                    value={bulkAction}
                                    onChange={(e) => onBulkActionChange(e.target.value as DiagnosticAckAction)}
                                    SelectDisplayProps={{"aria-describedby": bulkActionHelperId}}
                                    data-testid="diagnostics-bulk-action-select"
                                >
                                    {ACK_ACTIONS.map((opt) => (
                                        <MenuItem
                                            key={opt.value}
                                            value={opt.value}
                                            data-testid={`diagnostics-bulk-option-${opt.value}`}
                                        >
                                            {t(opt.labelKey)}
                                        </MenuItem>
                                    ))}
                                </Select>
                                <FormHelperText
                                    id={bulkActionHelperId}
                                    data-testid="diagnostics-bulk-action-helper"
                                    sx={{mx: 0, mt: 0.75}}
                                >
                                    {t(selectedBulkHelperKey)}
                                </FormHelperText>
                            </FormControl>

                            <TextField
                                size="small"
                                fullWidth
                                multiline
                                minRows={2}
                                label={t("diagBulkNoteLabel")}
                                placeholder={t("diagAckNotePlaceholder")}
                                value={bulkNote}
                                onChange={(e) => onBulkNoteChange(e.target.value)}
                                slotProps={{
                                    htmlInput: {maxLength: 500, "data-testid": "diagnostics-bulk-note-input"},
                                }}
                            />

                            <FormControlLabel
                                control={
                                    <Checkbox
                                        size="small"
                                        checked={bulkCreateAnnotation}
                                        onChange={(e) => onBulkCreateAnnotationChange(e.target.checked)}
                                        data-testid="diagnostics-bulk-create-annotation-checkbox"
                                    />
                                }
                                label={t("diagBulkCreateServiceAnnotation")}
                            />

                            {bulkCreateAnnotation && (
                                <FormControl size="small" fullWidth>
                                    <InputLabel id={`${bulkServiceCategoryId}-label`}>
                                        {t("diagServiceCategoryLabel")}
                                    </InputLabel>
                                    <Select
                                        labelId={`${bulkServiceCategoryId}-label`}
                                        id={bulkServiceCategoryId}
                                        label={t("diagServiceCategoryLabel")}
                                        value={bulkServiceCategory}
                                        onChange={(e) => onBulkServiceCategoryChange(e.target.value as ServiceAnnotationCategory)}
                                        data-testid="diagnostics-bulk-service-category-select"
                                    >
                                        {SERVICE_CATEGORIES.map((cat) => (
                                            <MenuItem
                                                key={cat.value}
                                                value={cat.value}
                                                data-testid={`diagnostics-bulk-service-cat-${cat.value}`}
                                            >
                                                {t(cat.labelKey)}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                            )}

                            {bulkError && (
                                <Alert severity="error" role="alert" data-testid="diagnostics-bulk-error">
                                    {bulkError}
                                </Alert>
                            )}
                        </Stack>
                    </DialogContent>
                    <DialogActions>
                        <Button type="button" onClick={onCloseBulkDialog} disabled={bulkSubmitting}>
                            {t("cancel")}
                        </Button>
                        <Button
                            type="button"
                            variant="contained"
                            disabled={bulkSubmitting || selectedIndicators.length === 0}
                            onClick={() => void onSubmitBulk()}
                            data-testid="diagnostics-bulk-confirm-btn"
                        >
                            {bulkSubmitting
                                ? t("saving")
                                : t("diagBulkConfirmBtn", {count: selectedIndicators.length})}
                        </Button>
                    </DialogActions>
                </Dialog>
            )}

            {/* Admin-only Voluntary Fleet Reliability Export Dialog */}
            {isAdmin && (
                <FleetReliabilityExportDialog
                    open={exportDialogOpen}
                    onClose={onCloseExportDialog}
                />
            )}

            {/* Offline Maintenance Handoff (NMT) QR / JSON / CSV & Service Receipt Dialog */}
            <MaintenanceHandoffDialog
                open={handoffDialogOpen}
                onClose={onCloseHandoffDialog}
                selectedIndicatorIds={selectedIndicators.map((ind) => ind.indicatorId)}
                defaultToSelectedScope={handoffDefaultSelected}
                activeViewKey={effectiveViewKey}
                canAcknowledge={canAcknowledge}
                onImported={onHandoffImported}
            />
        </>
    );
}
