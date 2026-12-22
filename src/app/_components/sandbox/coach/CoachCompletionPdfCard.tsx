"use client";

import * as React from "react";
import { Box, Button, Divider, TextField } from "@mui/material";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import {
    CompletedLabSubmission,
    downloadTrainingCertificatePdf,
} from "@/lib/data/oscar/TrainingSandboxApi";
import { ResolvedTrainingLab, TrainingLabDefinition } from "@/lib/data/oscar/TrainingCurriculum";
import { stripMarkdownAndIconTokens } from "@/lib/data/oscar/training/interactions";
import { CoachFeedbackBanner, TrainingCoachUiStrings } from "./useTrainingCurriculumState";

export interface CoachCompletionPdfCardProps {
    isDark: boolean;
    ui: TrainingCoachUiStrings;
    academyOwner?: string | null;
    effectiveLabs: ResolvedTrainingLab[];
    isLabVerified: (lab: TrainingLabDefinition) => boolean;
    isLabDone: (lab: TrainingLabDefinition) => boolean;
    busyAction: boolean;
    setBusyAction: (busy: boolean) => void;
    setFeedbackBanner: (banner: CoachFeedbackBanner | null) => void;
}

export function CoachCompletionPdfCard({
    isDark,
    ui,
    academyOwner,
    effectiveLabs,
    isLabVerified,
    isLabDone,
    busyAction,
    setBusyAction,
    setFeedbackBanner,
}: CoachCompletionPdfCardProps) {
    const traineeNameDirtyRef = React.useRef<boolean>(false);
    const [traineeName, setTraineeName] = React.useState<string>(() => academyOwner?.trim() ?? "");

    // Auto-prefill Completion PDF trainee name from Academy owner unless user typed a custom name
    React.useEffect(() => {
        const owner = academyOwner?.trim();
        if (!traineeNameDirtyRef.current && owner) {
            setTraineeName(owner);
        }
    }, [academyOwner]);

    const handleDownloadCertificate = async () => {
        setBusyAction(true);
        setFeedbackBanner(null);
        try {
            const submissions: CompletedLabSubmission[] = effectiveLabs.filter(isLabDone).map((lab) => ({
                trackId: lab.trackId,
                labId: lab.badge,
                title: stripMarkdownAndIconTokens(lab.title),
                status: isLabVerified(lab) ? "verified" : "completed",
            }));
            await downloadTrainingCertificatePdf(traineeName, submissions);
            setFeedbackBanner({
                severity: "success",
                text: ui.certificateSuccessNotice,
            });
        } catch (err: any) {
            setFeedbackBanner({
                severity: "error",
                text: err?.message ?? "Failed generating PDF completion record.",
            });
        } finally {
            setBusyAction(false);
        }
    };

    return (
        <>
            <Divider sx={{ my: 1.5 }} />

            {/* 1-Page PDF Training Completion Record */}
            <Box
                sx={{
                    p: 1.25,
                    borderRadius: 2,
                    bgcolor: isDark ? "#1e293b" : "#ffffff",
                    border: "1px solid",
                    borderColor: isDark ? "#334155" : "#cbd5e1",
                }}
            >
                <TextField
                    size="small"
                    fullWidth
                    label={ui.traineeNamePlaceholder}
                    value={traineeName}
                    onChange={(e) => {
                        traineeNameDirtyRef.current = true;
                        setTraineeName(e.target.value);
                    }}
                    sx={{ mb: 1 }}
                    slotProps={{
                        htmlInput: { maxLength: 80, "data-testid": "training-trainee-name-input" },
                    }}
                />
                <Button
                    fullWidth
                    size="small"
                    variant="outlined"
                    startIcon={<DownloadRoundedIcon fontSize="small" />}
                    disabled={busyAction}
                    onClick={() => void handleDownloadCertificate()}
                    data-testid="training-download-certificate-btn"
                    sx={{ textTransform: "none", fontWeight: 600 }}
                >
                    {ui.certificateButtonLabel}
                </Button>
            </Box>
        </>
    );
}
