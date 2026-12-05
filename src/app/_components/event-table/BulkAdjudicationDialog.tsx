"use client";

import React, {useEffect, useRef, useState} from "react";
import {
    Alert,
    Button,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    LinearProgress,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import AdjudicationSelect from "@/app/_components/adjudication/AdjudicationSelect";
import SecondaryInspectionSelect from "@/app/_components/adjudication/SecondaryInspectionSelect";
import {AdjudicationCode, AdjudicationCodes} from "@/lib/data/oscar/adjudication/models/AdjudicationConstants";
import {BulkAdjudicationValues} from "@/lib/data/oscar/BulkAdjudication";
import {INode} from "@/lib/data/osh/Node";

export interface BulkAdjudicationSummary {
    success: number;
    failed: number;
}

interface Props {
    open: boolean;
    count: number;
    allFiltered: boolean;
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
    const [running, setRunning] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    const [progress, setProgress] = useState({complete: 0, total: 0});
    const [summary, setSummary] = useState<BulkAdjudicationSummary | null>(null);
    const [error, setError] = useState("");
    const abortControllerRef = useRef<AbortController | null>(null);
    const mountedRef = useRef(true);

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
        setCode(AdjudicationCodes.codes[0]);
        setFeedback("");
        setVehicleId("");
        setSecondaryInspection("NONE");
        setCancelling(false);
        setProgress({complete: 0, total: 0});
        setSummary(null);
        setError("");
    }, [open]);

    const submit = async (retryFailures = false) => {
        if (!code.code || running) return;
        const expectedTotal = retryFailures && summary ? summary.failed : count;
        const controller = new AbortController();
        abortControllerRef.current = controller;
        setRunning(true);
        setCancelling(false);
        setProgress({complete: 0, total: expectedTotal});
        setSummary(null);
        setError("");
        try {
            const result = await onSubmit(
                {adjudicationCode: code, feedback, vehicleId, secondaryInspectionStatus: secondaryInspection},
                retryFailures,
                (complete, total) => {
                    if (!mountedRef.current) return;
                    setProgress({complete, total});
                },
                controller.signal,
            );
            if (!mountedRef.current) return;
            setSummary(result);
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
                        inputProps={{
                            autoCorrect: "off",
                            autoCapitalize: "none",
                            spellCheck: false,
                        }}
                    />
                    <TextField label={t("notes")} value={feedback} onChange={event => setFeedback(event.target.value)} multiline minRows={3} />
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
                        <Alert severity={summary.failed ? "warning" : "success"}>
                            {t("bulkAdjudicationResult", {...summary})}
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
                <Button variant="contained" color="success" disabled={running || !code.code || count === 0} onClick={() => submit(false)}>
                    {t("adjudicateCount", {count})}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
