"use client";

import React, {useEffect, useRef, useState} from "react";
import {
    Alert,
    Button,
    Checkbox,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControlLabel,
    LinearProgress,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import AdjudicationSelect from "@/app/_components/adjudication/AdjudicationSelect";
import SecondaryInspectionSelect from "@/app/_components/adjudication/SecondaryInspectionSelect";
import {AdjudicationCode, AdjudicationCodes} from "@/lib/data/oscar/adjudication/models/AdjudicationConstants";
import {
    BULK_JUSTIFICATION_THRESHOLD,
    computeDwellSeconds,
} from "@/lib/data/oscar/adjudication/AdjudicationMetadata";
import {BulkAdjudicationValues} from "@/lib/data/oscar/BulkAdjudication";
import {dispatchTrainingInteraction} from "@/lib/data/oscar/training/interactions";
import {INode} from "@/lib/data/osh/Node";

export interface BulkAdjudicationSummary {
    success: number;
    failed: number;
    failureReasons?: Record<string, number>;
}

interface Props {
    open: boolean;
    count: number;
    allFiltered: boolean;
    neutronCount?: number;
    hasNeutronAlarms?: boolean;
    vehicleSearchTruncated?: boolean;
    nodes?: INode[];
    t: (key: string, values?: Record<string, unknown>) => string;
    onClose: () => void;
    onSubmit: (
        values: BulkAdjudicationValues,
        retryFailures: boolean,
        onProgress: (complete: number, total: number) => void,
        signal?: AbortSignal,
    ) => Promise<BulkAdjudicationSummary>;
}

export default function BulkAdjudicationDialog({
    open,
    count,
    allFiltered,
    neutronCount = 0,
    hasNeutronAlarms = false,
    vehicleSearchTruncated = false,
    nodes = [],
    t,
    onClose,
    onSubmit,
}: Props) {
    const [code, setCode] = useState<AdjudicationCode>(AdjudicationCodes.codes[0]);
    const [feedback, setFeedback] = useState("");
    const [vehicleId, setVehicleId] = useState("");
    const [secondaryInspection, setSecondaryInspection] = useState("NONE");
    const [neutronConfirmed, setNeutronConfirmed] = useState(false);
    const [running, setRunning] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    const [progress, setProgress] = useState({complete: 0, total: 0});
    const [summary, setSummary] = useState<BulkAdjudicationSummary | null>(null);
    const [error, setError] = useState("");
    const abortControllerRef = useRef<AbortController | null>(null);
    const openedAtRef = useRef<number>(Date.now());
    const mountedRef = useRef(true);

    const effectiveNeutronCount = Math.max(0, Math.floor(neutronCount ?? 0));
    const includesNeutron = effectiveNeutronCount > 0 || Boolean(hasNeutronAlarms);
    const requiresJustification = count >= BULK_JUSTIFICATION_THRESHOLD;
    const missingJustification = requiresJustification && feedback.trim().length === 0;
    const missingNeutronConfirmation = includesNeutron && !neutronConfirmed;
    const submitDisabled = running || !code.code || count === 0 || missingJustification || missingNeutronConfirmation;

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            abortControllerRef.current?.abort();
            abortControllerRef.current = null;
        };
    }, []);

    useEffect(() => {
        if (!open) {
            abortControllerRef.current?.abort();
            abortControllerRef.current = null;
            return;
        }
        openedAtRef.current = Date.now();
        setCode(AdjudicationCodes.codes[0]);
        setFeedback("");
        setVehicleId("");
        setSecondaryInspection("NONE");
        setNeutronConfirmed(false);
        setCancelling(false);
        setProgress({complete: 0, total: 0});
        setSummary(null);
        setError("");
    }, [open]);

    const submit = async (retryFailures = false) => {
        if (!code.code || running) return;
        if (!retryFailures && (missingJustification || missingNeutronConfirmation)) return;
        const expectedTotal = retryFailures && summary ? summary.failed : count;
        const dwellSec = computeDwellSeconds(openedAtRef.current);
        const controller = new AbortController();
        abortControllerRef.current = controller;
        setRunning(true);
        setCancelling(false);
        setProgress({complete: 0, total: expectedTotal});
        setSummary(null);
        setError("");
        try {
            const result = await onSubmit(
                {
                    adjudicationCode: code,
                    feedback,
                    vehicleId,
                    secondaryInspectionStatus: secondaryInspection,
                    ...(dwellSec !== undefined ? {dwellSec} : {}),
                },
                retryFailures,
                (complete, total) => {
                    if (!mountedRef.current) return;
                    setProgress({complete, total});
                },
                controller.signal,
            );
            if (!mountedRef.current) return;
            setSummary(result);
            if (result.success > 0) {
                dispatchTrainingInteraction({type: "adjudication-submitted"});
            }
        } catch (submitError) {
            if (!mountedRef.current) return;
            console.error("Bulk adjudication failed", submitError);
            setError(t("bulkAdjudicationFailed"));
        } finally {
            if (abortControllerRef.current === controller) {
                abortControllerRef.current = null;
            }
            if (mountedRef.current) {
                setRunning(false);
                setCancelling(false);
            }
        }
    };

    const failureReasonsBreakdown = summary && summary.failed > 0 && summary.failureReasons
        ? Object.entries(summary.failureReasons)
            .filter(([, reasonCount]) => reasonCount > 0)
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
            .map(([reason, reasonCount]) => `${reason}: ${reasonCount}`)
            .join(", ")
        : "";

    const handleCancelOrClose = () => {
        if (running) {
            if (cancelling) return;
            setCancelling(true);
            abortControllerRef.current?.abort();
            return;
        }
        onClose();
    };

    return (
        <Dialog open={open} onClose={running ? undefined : onClose} fullWidth maxWidth="sm">
            <DialogTitle>{t("bulkAdjudication")}</DialogTitle>
            <DialogContent dividers>
                <Stack spacing={2}>
                    <Alert severity="warning">
                        {allFiltered
                            ? t("bulkAdjudicationAllFilteredWarning", {count})
                            : t("bulkAdjudicationSelectedWarning", {count})}
                    </Alert>
                    {includesNeutron && (
                        <Alert
                            severity="error"
                            data-testid="bulk-neutron-warning-alert"
                            sx={{ "& .MuiAlert-message": { textWrap: "pretty" } }}
                        >
                            {effectiveNeutronCount > 0
                                ? t("bulkAdjudicationNeutronWarning", {count: effectiveNeutronCount})
                                : t("bulkAdjudicationNeutronWarningGeneric")}
                        </Alert>
                    )}
                    {requiresJustification && (
                        <Alert
                            severity="info"
                            data-testid="bulk-justification-required-alert"
                            sx={{ "& .MuiAlert-message": { textWrap: "pretty" } }}
                        >
                            {t("bulkAdjudicationJustificationRequired", {threshold: BULK_JUSTIFICATION_THRESHOLD})}
                        </Alert>
                    )}
                    {vehicleSearchTruncated && (
                        <Alert
                            severity="warning"
                            role="status"
                            data-testid="bulk-adjudication-truncated-warning"
                            sx={{ "& .MuiAlert-message": { textWrap: "pretty" } }}
                        >
                            {t("bulkAdjudicationTruncatedVehicleSearchWarning")}
                        </Alert>
                    )}
                    <AdjudicationSelect onSelect={setCode} adjCode={code} nodes={open ? nodes : []} />
                    <SecondaryInspectionSelect onSelect={setSecondaryInspection} secondarySelectVal={secondaryInspection} />
                    <TextField
                        label={t("vehicleId")}
                        value={vehicleId}
                        onChange={event => setVehicleId(event.target.value)}
                        helperText={t("bulkVehicleIdHelp")}
                        slotProps={{
                            htmlInput: {
                                autoCorrect: "off",
                                autoCapitalize: "none",
                                spellCheck: false,
                            }
                        }}
                    />
                    <TextField
                        label={t("notes")}
                        value={feedback}
                        onChange={event => setFeedback(event.target.value)}
                        multiline
                        minRows={3}
                        required={requiresJustification}
                        error={missingJustification}
                        helperText={
                            requiresJustification
                                ? t("bulkAdjudicationJustificationHelper", {threshold: BULK_JUSTIFICATION_THRESHOLD})
                                : undefined
                        }
                        slotProps={{
                            htmlInput: {"data-testid": "bulk-adjudication-notes-input"}
                        }}
                    />
                    {includesNeutron && (
                        <FormControlLabel
                            control={
                                <Checkbox
                                    checked={neutronConfirmed}
                                    onChange={event => setNeutronConfirmed(event.target.checked)}
                                    data-testid="bulk-neutron-confirm-checkbox"
                                />
                            }
                            label={
                                effectiveNeutronCount > 0
                                    ? t("bulkAdjudicationNeutronConfirmLabel", {count: effectiveNeutronCount})
                                    : t("bulkAdjudicationNeutronConfirmLabelGeneric")
                            }
                        />
                    )}
                    {running && (
                        <Stack spacing={0.5}>
                            <LinearProgress
                                {...(progress.total && progress.complete > 0
                                    ? {variant: "determinate" as const, value: (progress.complete / progress.total) * 100}
                                    : {variant: "indeterminate" as const})}
                            />
                            <Typography variant="caption" data-testid="bulk-adjudication-progress">
                                {t("bulkAdjudicationProgress", progress)}
                            </Typography>
                        </Stack>
                    )}
                    {summary && (
                        <Alert
                            severity={summary.failed ? "warning" : "success"}
                            data-testid="bulk-adjudication-summary-alert"
                            sx={{ "& .MuiAlert-message": { textWrap: "pretty" } }}
                        >
                            <Stack spacing={0.5}>
                                <Typography variant="body2">
                                    {t("bulkAdjudicationResult", {success: summary.success, failed: summary.failed})}
                                </Typography>
                                {failureReasonsBreakdown && (
                                    <Typography
                                        variant="caption"
                                        component="div"
                                        data-testid="bulk-adjudication-failure-reasons"
                                    >
                                        {t("bulkAdjudicationFailureReasons", {reasons: failureReasonsBreakdown})}
                                    </Typography>
                                )}
                            </Stack>
                        </Alert>
                    )}
                    {error && <Alert severity="error">{error}</Alert>}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button disabled={running && cancelling} onClick={handleCancelOrClose}>
                    {running ? t("cancel") : (summary ? t("close") : t("cancel"))}
                </Button>
                {Boolean(summary?.failed) && <Button disabled={running} onClick={() => submit(true)}>{t("retryFailed")}</Button>}
                <Button
                    variant="contained"
                    color="success"
                    disabled={submitDisabled}
                    data-testid="bulk-adjudication-submit-btn"
                    onClick={() => submit(false)}
                >
                    {t("adjudicateCount", {count})}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
