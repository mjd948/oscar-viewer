"use client";

import * as React from "react";
import { Alert, Box, Button, Chip, Stack, Typography } from "@mui/material";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import TipsAndUpdatesRoundedIcon from "@mui/icons-material/TipsAndUpdatesRounded";
import TuneRoundedIcon from "@mui/icons-material/TuneRounded";
import { SandboxTrackId } from "@/lib/data/oscar/TrainingSandboxApi";
import {
    ResolvedTrainingLab,
    TrainingLabDefinition,
    TrainingTrackDefinition,
} from "@/lib/data/oscar/TrainingCurriculum";
import {
    CoachFeedbackBanner,
    renderInlineCode,
    TrainingCoachUiStrings,
} from "./useTrainingCurriculumState";

export interface CoachWelcomeAndTrackPickerProps {
    locale: string;
    ui: TrainingCoachUiStrings;
    showWelcomePrimer: boolean;
    onDismissWelcome: () => void;
    isCustomized: boolean;
    siteFlowSummaryLabel: string;
    effectiveTracks: TrainingTrackDefinition[];
    effectiveLabs: ResolvedTrainingLab[];
    selectedTrack: SandboxTrackId;
    activeTrackDef: TrainingTrackDefinition;
    trackLabs: ResolvedTrainingLab[];
    activeLab: ResolvedTrainingLab;
    busyAction: boolean;
    pendingTrackSwitch: SandboxTrackId | null;
    onSelectTrack: (trackId: SandboxTrackId) => void;
    onConfirmTrackSwitch: (trackId: SandboxTrackId) => void;
    onCancelTrackSwitch: () => void;
    isAcademyMode: boolean;
    completedInTrackCount: number;
    completedOverallCount: number;
    isLabVerified: (lab: TrainingLabDefinition) => boolean;
    isLabDone: (lab: TrainingLabDefinition) => boolean;
    onActivateLab: (lab: TrainingLabDefinition) => void;
    feedbackBanner: CoachFeedbackBanner | null;
    onClearFeedback: () => void;
}

export function CoachWelcomeAndTrackPicker({
    locale,
    ui,
    showWelcomePrimer,
    onDismissWelcome,
    isCustomized,
    siteFlowSummaryLabel,
    effectiveTracks,
    effectiveLabs,
    selectedTrack,
    activeTrackDef,
    trackLabs,
    activeLab,
    busyAction,
    pendingTrackSwitch,
    onSelectTrack,
    onConfirmTrackSwitch,
    onCancelTrackSwitch,
    isAcademyMode,
    completedInTrackCount,
    completedOverallCount,
    isLabVerified,
    isLabDone,
    onActivateLab,
    feedbackBanner,
    onClearFeedback,
}: CoachWelcomeAndTrackPickerProps) {
    const trackProgressLabelId = React.useId();

    return (
        <>
            {/* 30-Second Welcome Primer & Role Picker */}
            {showWelcomePrimer && (
                <section
                    className="oscar-coach-welcome-card"
                    aria-label={ui.welcomeTitle}
                    data-testid="training-welcome-primer"
                >
                    <Stack
                        direction="row"
                        spacing={1}
                        sx={{ justifyContent: "space-between", alignItems: "center" }}>
                        <Stack direction="row" spacing={0.75} sx={{ alignItems: "center", minInlineSize: 0 }}>
                            <TipsAndUpdatesRoundedIcon fontSize="small" color="primary" aria-hidden="true" />
                            <Typography variant="caption" sx={{ fontWeight: 800, fontSize: "0.78rem", lineHeight: 1.25 }}>
                                {ui.welcomeTitle}
                            </Typography>
                        </Stack>
                        <Button
                            type="button"
                            size="small"
                            variant="text"
                            onClick={onDismissWelcome}
                            data-testid="training-welcome-dismiss-btn"
                            sx={{ textTransform: "none", fontSize: "0.72rem", minHeight: 24, py: 0, px: 0.5, flexShrink: 0 }}
                        >
                            {ui.welcomeDismissBtn}
                        </Button>
                    </Stack>
                    <div className="oscar-coach-welcome-steps">
                        {[
                            { num: "1", title: ui.welcomeStep1Title, desc: ui.welcomeStep1Desc },
                            { num: "2", title: ui.welcomeStep2Title, desc: ui.welcomeStep2Desc },
                            { num: "3", title: ui.welcomeStep3Title, desc: ui.welcomeStep3Desc },
                        ].map((step) => (
                            <div key={step.num} className="oscar-coach-welcome-step">
                                <span className="oscar-coach-welcome-step-num" aria-hidden="true">{step.num}</span>
                                <Box sx={{ minInlineSize: 0 }}>
                                    <Typography variant="caption" sx={{ fontWeight: 700, display: "block", lineHeight: 1.22 }}>
                                        {step.title}
                                    </Typography>
                                    <Typography variant="caption" sx={{ color: "text.secondary", display: "block", lineHeight: 1.28 }}>
                                        {step.desc}
                                    </Typography>
                                </Box>
                            </div>
                        ))}
                    </div>
                </section>
            )}

            {isCustomized && (
                <div className="oscar-coach-flow-badge-row">
                    <span className="oscar-coach-flow-badge" data-testid="training-flow-customized-badge">
                        <TuneRoundedIcon sx={{ fontSize: 14, flexShrink: 0 }} aria-hidden="true" />
                        <span>{siteFlowSummaryLabel}</span>
                    </span>
                </div>
            )}

            {/* 4-Track Role & Optional Specialty Switcher (compact single-row bar) */}
            <div className="oscar-coach-track-grid">
                {effectiveTracks.map((track) => {
                    const selected = track.id === selectedTrack;
                    const labsInTrack = effectiveLabs.filter((l) => l.trackId === track.id);
                    const doneInTrack = labsInTrack.filter(isLabDone).length;
                    const shortTitle = track.shortLabel[locale] ?? track.shortLabel.en;
                    return (
                        <Button
                            key={track.id}
                            variant={selected ? "contained" : "outlined"}
                            size="small"
                            color={selected ? "primary" : "inherit"}
                            disabled={busyAction}
                            title={`${shortTitle} (${doneInTrack}/${labsInTrack.length})`}
                            onClick={() => onSelectTrack(track.id)}
                            data-testid={`training-track-btn-${track.id}`}
                            sx={{
                                minInlineSize: 0,
                                textTransform: "none",
                                fontSize: "0.69rem",
                                px: 0.55,
                                py: 0.3,
                                minHeight: 28,
                                lineHeight: 1.15,
                                fontWeight: selected ? 700 : 500,
                                justifyContent: "space-between",
                            }}
                        >
                            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {shortTitle}
                            </span>
                            <span style={{ fontSize: "0.64rem", opacity: 0.88, marginInlineStart: 3, flexShrink: 0 }}>
                                {doneInTrack}/{labsInTrack.length}
                            </span>
                        </Button>
                    );
                })}
            </div>

            {pendingTrackSwitch && (() => {
                const targetTrack = effectiveTracks.find((t) => t.id === pendingTrackSwitch);
                const targetLabel = targetTrack?.shortLabel[locale] ?? targetTrack?.shortLabel.en ?? pendingTrackSwitch;
                return (
                    <div className="oscar-coach-track-confirm" data-testid="training-track-switch-confirm">
                        <Typography variant="caption" sx={{ display: "block", fontWeight: 600, mb: 0.75, lineHeight: 1.38 }}>
                            {ui.trackSwitchConfirmPrompt(targetLabel)}
                        </Typography>
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                            <Button
                                type="button"
                                size="small"
                                variant="contained"
                                color="warning"
                                disabled={busyAction}
                                onClick={() => onConfirmTrackSwitch(pendingTrackSwitch)}
                                data-testid="training-track-switch-confirm-btn"
                                sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.73rem", py: 0.25 }}
                            >
                                {ui.trackSwitchConfirmBtn}
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                color="inherit"
                                disabled={busyAction}
                                onClick={onCancelTrackSwitch}
                                data-testid="training-track-switch-cancel-btn"
                                sx={{ textTransform: "none", fontSize: "0.73rem", py: 0.25 }}
                            >
                                {ui.academyCancelActionBtn}
                            </Button>
                        </Stack>
                    </div>
                );
            })()}

            <div className="oscar-coach-role-scope" data-testid="training-track-role-scope">
                {renderInlineCode(
                    isAcademyMode
                        ? (activeTrackDef.roleScope[locale] ?? activeTrackDef.roleScope.en)
                              .replace(
                                  /\s*[^.!?\n]*:8444[^.!?\n]*[.!?]?/g,
                                  ` ${ui.academyZeroProdImpactNote}`,
                              )
                              .trim()
                        : (activeTrackDef.roleScope[locale] ?? activeTrackDef.roleScope.en),
                )}
            </div>

            {/* Semantic Native Track & Overall Progress Bar */}
            <div className="oscar-coach-progress-wrap" data-testid="training-track-progress">
                <div className="oscar-coach-progress-meta">
                    <span id={trackProgressLabelId}>
                        {ui.trackProgressLabel(completedInTrackCount, trackLabs.length)}
                    </span>
                    <span>{ui.overallProgressLabel(completedOverallCount, effectiveLabs.length)}</span>
                </div>
                <progress
                    className="oscar-coach-progress"
                    value={completedInTrackCount}
                    max={Math.max(trackLabs.length, 1)}
                    aria-labelledby={trackProgressLabelId}
                />
            </div>

            {/* Lab Pills within Track */}
            <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: "wrap", mb: 0.85 }}>
                {trackLabs.map((lab) => {
                    const active = lab.id === activeLab.id;
                    const verified = isLabVerified(lab);
                    const done = isLabDone(lab);
                    return (
                        <Chip
                            key={lab.id}
                            clickable
                            size="small"
                            icon={done ? <CheckCircleRoundedIcon fontSize="small" /> : undefined}
                            label={`${lab.badge} ${lab.chipLabel}`}
                            color={active ? "primary" : verified ? "success" : done ? "info" : "default"}
                            variant={active ? "filled" : "outlined"}
                            onClick={() => onActivateLab(lab)}
                            data-testid={`training-lab-chip-${lab.id}`}
                            sx={{ fontWeight: active ? 700 : 500, height: 24, fontSize: "0.72rem" }}
                        />
                    );
                })}
            </Stack>

            {feedbackBanner && (
                <Alert
                    severity={feedbackBanner.severity}
                    onClose={onClearFeedback}
                    sx={{ mb: 0.85, py: 0.25, "& .MuiAlert-message": { fontSize: "0.76rem" } }}
                >
                    {renderInlineCode(feedbackBanner.text)}
                </Alert>
            )}
        </>
    );
}
