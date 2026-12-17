"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useCallback, useEffect, useId, useState} from "react";
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    FormControlLabel,
    FormLabel,
    InputLabel,
    MenuItem,
    Radio,
    RadioGroup,
    Select,
    Stack,
    Typography,
} from "@mui/material";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import DownloadRounded from "@mui/icons-material/DownloadRounded";
import ErrorRounded from "@mui/icons-material/ErrorRounded";
import PrivacyTipRounded from "@mui/icons-material/PrivacyTipRounded";
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {
    downloadFleetReliabilityExport,
    type FleetExportPreviewResponse,
    type FleetExportPseudonymMode,
    previewFleetReliabilityExport,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";

export interface FleetReliabilityExportDialogProps {
    open: boolean;
    onClose: () => void;
}

const WINDOW_OPTIONS = [30, 90, 365] as const;

const CLIMATE_TAG_OPTIONS: ReadonlyArray<{value: string; labelKey: string}> = [
    {value: "TEMPERATE", labelKey: "diagClimateTemperate"},
    {value: "HUMID_COASTAL", labelKey: "diagClimateHumidCoastal"},
    {value: "ARID_DESERT", labelKey: "diagClimateAridDesert"},
    {value: "COLD_WINTER", labelKey: "diagClimateColdWinter"},
    {value: "TROPICAL", labelKey: "diagClimateTropical"},
    {value: "ADJACENT_NII", labelKey: "diagClimateAdjacentNii"},
];

const THROUGHPUT_TIER_OPTIONS: ReadonlyArray<{value: string; labelKey: string}> = [
    {value: "UNDER_1K", labelKey: "diagThroughputUnder1k"},
    {value: "1K_TO_5K", labelKey: "diagThroughput1kTo5k"},
    {value: "5K_TO_15K", labelKey: "diagThroughput5kTo15k"},
    {value: "OVER_15K", labelKey: "diagThroughputOver15k"},
];

export default function FleetReliabilityExportDialog({
    open,
    onClose,
}: FleetReliabilityExportDialogProps) {
    const {t} = useLanguage();
    const titleId = useId();
    const windowSelectId = useId();
    const throughputSelectId = useId();
    const pseudonymLabelId = useId();

    const [windowDays, setWindowDays] = useState<number>(90);
    const [pseudonymMode, setPseudonymMode] = useState<FleetExportPseudonymMode>("EPHEMERAL_PER_EXPORT");
    const [climateTags, setClimateTags] = useState<string[]>([]);
    const [dailyThroughputTier, setDailyThroughputTier] = useState<string>("1K_TO_5K");

    const [loadingPreview, setLoadingPreview] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [preview, setPreview] = useState<FleetExportPreviewResponse | null>(null);

    const requestPreview = useCallback(async (signal?: AbortSignal) => {
        setLoadingPreview(true);
        setErrorMessage(null);
        try {
            const response = await previewFleetReliabilityExport(
                {
                    windowDays,
                    pseudonymMode,
                    climateTags,
                    dailyThroughputTier,
                },
                {signal},
            );
            if (!signal?.aborted) {
                setPreview(response);
            }
        } catch (err) {
            if (!signal?.aborted) {
                setPreview(null);
                setErrorMessage(err instanceof Error ? err.message : t("diagFleetExportPreviewFailed"));
            }
        } finally {
            if (!signal?.aborted) {
                setLoadingPreview(false);
            }
        }
    }, [climateTags, dailyThroughputTier, pseudonymMode, t, windowDays]);

    useEffect(() => {
        if (!open) {
            return;
        }
        const controller = new AbortController();
        void requestPreview(controller.signal);
        return () => controller.abort();
    }, [open, requestPreview]);

    const toggleClimateTag = (tag: string) => {
        setClimateTags((prev) => (prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]));
    };

    const handleDownload = async () => {
        if (!preview?.privacyChecklist?.passed) {
            return;
        }
        setDownloading(true);
        setErrorMessage(null);
        try {
            const {blob, filename} = await downloadFleetReliabilityExport({
                windowDays,
                pseudonymMode,
                climateTags,
                dailyThroughputTier,
            });
            const objectUrl = URL.createObjectURL(blob);
            try {
                const anchor = document.createElement("a");
                anchor.href = objectUrl;
                anchor.download = filename;
                document.body.appendChild(anchor);
                anchor.click();
                document.body.removeChild(anchor);
            } finally {
                URL.revokeObjectURL(objectUrl);
            }
        } catch (err) {
            setErrorMessage(err instanceof Error ? err.message : t("diagFleetExportDownloadFailed"));
        } finally {
            setDownloading(false);
        }
    };

    const checklist = preview?.privacyChecklist ?? null;
    const checklistItems = checklist
        ? [
            {key: "siteIdentityCount", label: t("diagPrivacySiteNames"), count: checklist.siteIdentityCount},
            {key: "ipOrHostnameCount", label: t("diagPrivacyIpsHostnames"), count: checklist.ipOrHostnameCount},
            {key: "gpsCoordinateCount", label: t("diagPrivacyGps"), count: checklist.gpsCoordinateCount},
            {key: "vehicleOrMediaCount", label: t("diagPrivacyVehicleMedia"), count: checklist.vehicleOrMediaCount},
            {key: "operatorFreeTextCount", label: t("diagPrivacyFreeText"), count: checklist.operatorFreeTextCount},
        ]
        : [];

    const canDownload = Boolean(checklist?.passed) && !loadingPreview && !downloading;

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="md"
            fullWidth
            aria-labelledby={titleId}
            data-testid="fleet-reliability-export-dialog"
        >
            <DialogTitle id={titleId}>
                <Stack direction="row" spacing={1} sx={{
                    alignItems: "center"
                }}>
                    <PrivacyTipRounded color="primary" aria-hidden="true"/>
                    <span>{t("diagFleetExportTitle")}</span>
                </Stack>
            </DialogTitle>
            <DialogContent dividers>
                <Stack spacing={2}>
                    <Alert severity="info">
                        {t("diagFleetExportDescription")}
                    </Alert>

                    <Stack direction={{xs: "column", sm: "row"}} spacing={2}>
                        <FormControl size="small" fullWidth>
                            <InputLabel id={`${windowSelectId}-label`}>
                                {t("diagFleetExportWindowLabel")}
                            </InputLabel>
                            <Select
                                labelId={`${windowSelectId}-label`}
                                id={windowSelectId}
                                label={t("diagFleetExportWindowLabel")}
                                value={windowDays}
                                onChange={(e) => setWindowDays(Number(e.target.value))}
                                data-testid="fleet-export-window-select"
                            >
                                {WINDOW_OPTIONS.map((days) => (
                                    <MenuItem key={days} value={days}>
                                        {t("diagWindowDaysOption", {days})}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>

                        <FormControl size="small" fullWidth>
                            <InputLabel id={`${throughputSelectId}-label`}>
                                {t("diagFleetExportThroughputLabel")}
                            </InputLabel>
                            <Select
                                labelId={`${throughputSelectId}-label`}
                                id={throughputSelectId}
                                label={t("diagFleetExportThroughputLabel")}
                                value={dailyThroughputTier}
                                onChange={(e) => setDailyThroughputTier(String(e.target.value))}
                                data-testid="fleet-export-throughput-select"
                            >
                                {THROUGHPUT_TIER_OPTIONS.map((opt) => (
                                    <MenuItem key={opt.value} value={opt.value}>
                                        {t(opt.labelKey)}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Stack>

                    <FormControl component="fieldset">
                        <FormLabel id={pseudonymLabelId} sx={{fontSize: "0.875rem", fontWeight: 600}}>
                            {t("diagFleetExportPseudonymLabel")}
                        </FormLabel>
                        <RadioGroup
                            aria-labelledby={pseudonymLabelId}
                            value={pseudonymMode}
                            onChange={(e) => setPseudonymMode(e.target.value as FleetExportPseudonymMode)}
                            row
                        >
                            <FormControlLabel
                                value="EPHEMERAL_PER_EXPORT"
                                control={<Radio size="small"/>}
                                label={t("diagPseudonymEphemeral")}
                            />
                            <FormControlLabel
                                value="LONGITUDINAL_SITE_HASH"
                                control={<Radio size="small"/>}
                                label={t("diagPseudonymLongitudinal")}
                            />
                        </RadioGroup>
                    </FormControl>

                    <Box>
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                fontWeight: 600,
                                display: "block",
                                mb: 0.75
                            }}>
                            {t("diagFleetExportClimateTagsLabel")}
                        </Typography>
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{
                            flexWrap: "wrap"
                        }}>
                            {CLIMATE_TAG_OPTIONS.map((opt) => {
                                const selected = climateTags.includes(opt.value);
                                return (
                                    <Chip
                                        key={opt.value}
                                        size="small"
                                        clickable
                                        color={selected ? "primary" : "default"}
                                        variant={selected ? "filled" : "outlined"}
                                        label={t(opt.labelKey)}
                                        aria-pressed={selected}
                                        onClick={() => toggleClimateTag(opt.value)}
                                        data-testid={`fleet-export-climate-${opt.value}`}
                                    />
                                );
                            })}
                        </Stack>
                    </Box>

                    {errorMessage && (
                        <Alert severity="error" role="alert">
                            {errorMessage}
                        </Alert>
                    )}

                    {loadingPreview ? (
                        <Stack
                            direction="row"
                            spacing={1.25}
                            sx={{
                                alignItems: "center",
                                py: 2
                            }}>
                            <CircularProgress size={20} aria-label={t("diagFleetExportGeneratingPreview")}/>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>
                                {t("diagFleetExportGeneratingPreview")}
                            </Typography>
                        </Stack>
                    ) : checklist ? (
                        <Stack spacing={1.5}>
                            <Box
                                data-testid="fleet-export-privacy-checklist"
                                sx={{
                                    p: 1.5,
                                    borderRadius: 1.5,
                                    border: "1px solid",
                                    borderColor: checklist.passed ? "success.main" : "error.main",
                                }}
                            >
                                <Stack spacing={1}>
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
                                            {checklist.passed
                                                ? <CheckCircleRounded color="success" fontSize="small" aria-hidden="true"/>
                                                : <ErrorRounded color="error" fontSize="small" aria-hidden="true"/>}
                                            <Typography variant="subtitle2" sx={{
                                                fontWeight: 700
                                            }}>
                                                {checklist.passed
                                                    ? t("diagPrivacyChecklistPassed")
                                                    : t("diagPrivacyChecklistFailed")}
                                            </Typography>
                                        </Stack>
                                        <Button
                                            type="button"
                                            size="small"
                                            variant="text"
                                            startIcon={<RefreshRounded fontSize="small" aria-hidden="true"/>}
                                            onClick={() => void requestPreview()}
                                            sx={{textTransform: "none"}}
                                        >
                                            {t("diagRefreshPreview")}
                                        </Button>
                                    </Stack>

                                    <Stack direction="row" spacing={0.75} useFlexGap sx={{
                                        flexWrap: "wrap"
                                    }}>
                                        {checklistItems.map((item) => {
                                            const clean = item.count === 0;
                                            return (
                                                <Chip
                                                    key={item.key}
                                                    size="small"
                                                    color={clean ? "success" : "error"}
                                                    variant="outlined"
                                                    icon={clean
                                                        ? <CheckCircleRounded fontSize="small" aria-hidden="true"/>
                                                        : <ErrorRounded fontSize="small" aria-hidden="true"/>}
                                                    label={`${item.count} ${item.label}`}
                                                />
                                            );
                                        })}
                                    </Stack>

                                    {Array.isArray(checklist.violations) && checklist.violations.length > 0 && (
                                        <Alert severity="error" sx={{mt: 0.5}}>
                                            <ul style={{margin: 0, paddingInlineStart: "1.25rem"}}>
                                                {checklist.violations.map((v, idx) => (
                                                    <li key={idx}>{v}</li>
                                                ))}
                                            </ul>
                                        </Alert>
                                    )}
                                </Stack>
                            </Box>

                            <Box
                                component="details"
                                sx={{
                                    border: "1px solid",
                                    borderColor: "divider",
                                    borderRadius: 1.5,
                                    p: 1.25,
                                    "& > summary": {
                                        cursor: "pointer",
                                        fontWeight: 600,
                                        fontSize: "0.875rem",
                                        userSelect: "none",
                                        minBlockSize: "24px",
                                        "&:focus-visible": {
                                            outline: "2px solid",
                                            outlineColor: "primary.main",
                                            outlineOffset: "2px",
                                        },
                                    },
                                }}
                            >
                                <summary data-testid="fleet-export-preview-summary">
                                    {t("diagFleetExportInspectJson")}
                                </summary>
                                <Box
                                    component="pre"
                                    data-testid="fleet-export-preview-json"
                                    sx={{
                                        mt: 1,
                                        mb: 0,
                                        p: 1.25,
                                        maxHeight: 280,
                                        overflow: "auto",
                                        borderRadius: 1,
                                        bgcolor: "action.hover",
                                        fontFamily: "monospace",
                                        fontSize: "0.75rem",
                                        whiteSpace: "pre-wrap",
                                        overflowWrap: "anywhere",
                                    }}
                                >
                                    {JSON.stringify(preview?.exportPayload ?? {}, null, 2)}
                                </Box>
                            </Box>
                        </Stack>
                    ) : null}
                </Stack>
            </DialogContent>
            <DialogActions>
                <Button type="button" onClick={onClose}>
                    {t("close")}
                </Button>
                <Button
                    type="button"
                    variant="contained"
                    startIcon={<DownloadRounded aria-hidden="true"/>}
                    disabled={!canDownload}
                    onClick={() => void handleDownload()}
                    data-testid="fleet-export-download-btn"
                >
                    {downloading ? t("diagFleetExportDownloading") : t("diagFleetExportDownloadBtn")}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
