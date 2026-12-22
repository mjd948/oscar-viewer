"use client";

import * as React from "react";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import MoreTimeRoundedIcon from "@mui/icons-material/MoreTimeRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import PowerSettingsNewRoundedIcon from "@mui/icons-material/PowerSettingsNewRounded";
import RestartAltRoundedIcon from "@mui/icons-material/RestartAltRounded";
import StopCircleOutlinedIcon from "@mui/icons-material/StopCircleOutlined";
import {
    SandboxActiveStatus,
    SandboxHostStatus,
} from "@/lib/data/oscar/TrainingSandboxApi";
import {
    renderInlineCode,
    TrainingCoachUiStrings,
} from "./useTrainingCurriculumState";
import { PendingHostActionState } from "./useSandboxLifecycleControls";

export interface CoachSessionBannersProps {
    refresherMode: boolean;
    isDark: boolean;
    isAcademyMode: boolean;
    status: SandboxActiveStatus;
    ui: TrainingCoachUiStrings;
    hostStatus: SandboxHostStatus | null;
    hostBusy: boolean;
    hostStarting: boolean;
    pendingHostAction: PendingHostActionState | null;
    sandboxTtl: number;
    sandboxUrl: string;
    launchBadgeLabel: string;
    hostShutdownSummary: { durationText: string; expiresTimeText: string | null };
    activeShutdownSummary: { durationText: string; expiresTimeText: string | null };
    academyControlBase: string | null;
    academyConfirmAction: "reset" | "end" | null;
    setAcademyConfirmAction: (action: "reset" | "end" | null) => void;
    academyBusy: "reset" | "end" | null;
    onAcademySessionAction: (action: "reset" | "end") => void;
    onHostAction: (action: "start" | "stop" | "reset" | "extend") => void;
    sharedMultiBrowser: boolean;
    presence: SandboxActiveStatus["presence"] | null;
    participantSummary: string;
}

export function CoachSessionBanners({
    refresherMode,
    isDark,
    isAcademyMode,
    status,
    ui,
    hostStatus,
    hostBusy,
    hostStarting,
    pendingHostAction,
    sandboxTtl,
    sandboxUrl,
    launchBadgeLabel,
    hostShutdownSummary,
    activeShutdownSummary,
    academyControlBase,
    academyConfirmAction,
    setAcademyConfirmAction,
    academyBusy,
    onAcademySessionAction,
    onHostAction,
    sharedMultiBrowser,
    presence,
    participantSummary,
}: CoachSessionBannersProps) {
    if (refresherMode) {
        return (
            <details
                className="oscar-coach-orientation"
                open
                data-testid="coach-refresher-orientation"
            >
                <summary className="oscar-coach-summary">
                    <span>{ui.refresherOrientationSummary}</span>
                </summary>
                <div className="oscar-coach-accordion-body">
                    <Typography
                        variant="body2"
                        sx={{ fontSize: "0.79rem", lineHeight: 1.4, mb: 1, color: "text.primary" }}
                    >
                        {ui.refresherSafeNote}
                    </Typography>
                    <Box
                        sx={{
                            p: 1.1,
                            borderRadius: 1.5,
                            bgcolor: "background.paper",
                            border: "1px solid",
                            borderColor: isDark ? "#b45309" : "#fcd34d",
                        }}
                        data-testid="coach-sandbox-launcher"
                    >
                        <Typography
                            variant="caption"
                            sx={{
                                fontWeight: 700,
                                display: "block",
                                color: isDark ? "#fde68a" : "#92400e",
                                mb: 0.5,
                            }}>
                            {ui.practiceCardTitle}
                        </Typography>
                        <Box component="ul" sx={{ m: 0, pl: 2, mb: 1 }}>
                            <Typography
                                component="li"
                                variant="caption"
                                sx={{ display: "list-item", lineHeight: 1.38, mb: 0.4, color: "text.secondary" }}
                            >
                                {ui.practiceIsolationBullet}
                            </Typography>
                            <Typography
                                component="li"
                                variant="caption"
                                sx={{ display: "list-item", lineHeight: 1.38, mb: 0.4, color: "text.secondary" }}
                            >
                                {ui.practiceShutdownBullet(sandboxTtl)}
                            </Typography>
                            <Typography
                                component="li"
                                variant="caption"
                                sx={{ display: "list-item", lineHeight: 1.38, color: "text.secondary" }}
                            >
                                {ui.practiceSignInBullet}
                            </Typography>
                        </Box>

                        <Typography
                            variant="caption"
                            data-testid="coach-sandbox-host-status"
                            sx={{
                                fontWeight: 700,
                                display: "block",
                                mb: 0.75,
                                color: hostStatus?.sandboxRunning
                                    ? (isDark ? "#4ade80" : "#15803d")
                                    : "text.secondary",
                            }}>
                            {hostStatus?.sandboxRunning
                                ? ui.practiceRunningStatus(
                                      hostShutdownSummary.durationText,
                                      hostShutdownSummary.expiresTimeText,
                                  )
                                : ui.practiceStoppedStatus(sandboxTtl)}
                        </Typography>

                        {hostStatus?.sandboxRunning ? (
                            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                                <Button
                                    component="a"
                                    href={sandboxUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    size="small"
                                    variant="contained"
                                    color="success"
                                    endIcon={<OpenInNewRoundedIcon fontSize="small" />}
                                    data-testid="coach-sandbox-open-btn"
                                    sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.76rem" }}
                                >
                                    {ui.openPracticeBtn(launchBadgeLabel)}
                                </Button>
                                {hostStatus.agentActive && (
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        color="warning"
                                        disabled={hostBusy || pendingHostAction?.action === "extend"}
                                        startIcon={<MoreTimeRoundedIcon fontSize="small" />}
                                        onClick={() => onHostAction("extend")}
                                        data-testid="coach-sandbox-extend-btn"
                                        sx={{ textTransform: "none", fontSize: "0.74rem" }}
                                    >
                                        {pendingHostAction?.action === "extend"
                                            ? ui.extendingSandboxBtn
                                            : ui.extendSandboxBtn}
                                    </Button>
                                )}
                                {hostStatus.canStopOrReset && (
                                    <>
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            disabled={hostBusy}
                                            startIcon={<RestartAltRoundedIcon fontSize="small" />}
                                            onClick={() => onHostAction("reset")}
                                            data-testid="coach-sandbox-reset-btn"
                                            sx={{ textTransform: "none", fontSize: "0.74rem" }}
                                        >
                                            {ui.resetSandboxBtn}
                                        </Button>
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            color="error"
                                            disabled={hostBusy}
                                            startIcon={<StopCircleOutlinedIcon fontSize="small" />}
                                            onClick={() => onHostAction("stop")}
                                            data-testid="coach-sandbox-stop-btn"
                                            sx={{ textTransform: "none", fontSize: "0.74rem" }}
                                        >
                                            {ui.stopSandboxBtn}
                                        </Button>
                                    </>
                                )}
                            </Stack>
                        ) : hostStatus?.agentActive ? (
                            <Button
                                size="small"
                                variant="contained"
                                color="warning"
                                disabled={hostBusy || hostStarting}
                                startIcon={<PlayArrowRoundedIcon fontSize="small" />}
                                onClick={() => onHostAction("start")}
                                data-testid="coach-sandbox-launch-btn"
                                sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.76rem" }}
                            >
                                {hostStarting
                                    ? ui.startingPracticeBtn
                                    : ui.launchPracticeBtn(launchBadgeLabel)}
                            </Button>
                        ) : (
                            <Typography
                                variant="caption"
                                data-testid="coach-sandbox-bridge-hint"
                                sx={{ color: "text.secondary", display: "block", lineHeight: 1.35 }}>
                                {renderInlineCode(ui.practiceBridgeHint)}
                            </Typography>
                        )}
                    </Box>
                </div>
            </details>
        );
    }

    if (isAcademyMode) {
        return (
            <Alert
                severity="success"
                data-testid="coach-sandbox-session-banner"
                sx={{
                    mb: 1.25,
                    py: 0.5,
                    "& .MuiAlert-message": { fontSize: "0.76rem", lineHeight: 1.38, width: "100%" },
                }}
            >
                <Stack spacing={0.75} sx={{ alignItems: "flex-start" }}>
                    <Box sx={{ fontWeight: 700 }}>
                        {ui.academySessionNotice(status.academyOwner)}
                    </Box>
                    <Box>
                        {ui.academySessionLimitsLine(
                            status.idleTtlMinutes,
                            activeShutdownSummary.durationText,
                            activeShutdownSummary.expiresTimeText,
                        )}
                    </Box>
                    {(academyControlBase || status.canExtend === true) && (
                        <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                            {academyControlBase && (
                                <>
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        color="warning"
                                        disabled={academyBusy !== null}
                                        startIcon={<RestartAltRoundedIcon fontSize="small" />}
                                        onClick={() => setAcademyConfirmAction("reset")}
                                        data-testid="academy-reset-session-btn"
                                        sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.74rem", py: 0.2 }}
                                    >
                                        {academyBusy === "reset"
                                            ? ui.academyResettingSessionBtn
                                            : ui.academyResetSessionBtn}
                                    </Button>
                                    <Button
                                        size="small"
                                        variant="outlined"
                                        color="error"
                                        disabled={academyBusy !== null}
                                        startIcon={<PowerSettingsNewRoundedIcon fontSize="small" />}
                                        onClick={() => setAcademyConfirmAction("end")}
                                        data-testid="academy-end-session-btn"
                                        sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.74rem", py: 0.2 }}
                                    >
                                        {academyBusy === "end"
                                            ? ui.academyEndingSessionBtn
                                            : ui.academyEndSessionBtn}
                                    </Button>
                                </>
                            )}
                            {status.canExtend === true && (
                                <Button
                                    size="small"
                                    variant="outlined"
                                    color="warning"
                                    disabled={hostBusy || pendingHostAction?.action === "extend"}
                                    startIcon={<MoreTimeRoundedIcon fontSize="small" />}
                                    onClick={() => onHostAction("extend")}
                                    data-testid="training-sandbox-extend-btn"
                                    sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.74rem", py: 0.2 }}
                                >
                                    {pendingHostAction?.action === "extend"
                                        ? ui.extendingSandboxBtn
                                        : ui.extendSandboxBtn}
                                </Button>
                            )}
                        </Stack>
                    )}
                    {academyControlBase && academyConfirmAction !== null && (
                        <Box
                            data-testid="academy-confirm-bar"
                            sx={{
                                width: "100%",
                                p: 0.9,
                                borderRadius: 1,
                                bgcolor: "background.paper",
                                border: "1px solid",
                                borderColor: academyConfirmAction === "end" ? "error.main" : "warning.main",
                            }}
                        >
                            <Typography
                                variant="caption"
                                sx={{ display: "block", mb: 0.6, fontWeight: 600, color: "text.primary", lineHeight: 1.35 }}
                            >
                                {academyConfirmAction === "reset"
                                    ? ui.academyResetConfirmPrompt
                                    : ui.academyEndConfirmPrompt}
                            </Typography>
                            <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                                <Button
                                    size="small"
                                    variant="contained"
                                    color={academyConfirmAction === "end" ? "error" : "warning"}
                                    disabled={academyBusy !== null}
                                    onClick={() => onAcademySessionAction(academyConfirmAction)}
                                    data-testid="academy-confirm-action-btn"
                                    sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.73rem", py: 0.2 }}
                                >
                                    {academyConfirmAction === "reset"
                                        ? ui.academyResetConfirmBtn
                                        : ui.academyEndConfirmBtn}
                                </Button>
                                <Button
                                    size="small"
                                    variant="outlined"
                                    color="inherit"
                                    disabled={academyBusy !== null}
                                    onClick={() => setAcademyConfirmAction(null)}
                                    data-testid="academy-cancel-action-btn"
                                    sx={{ textTransform: "none", fontSize: "0.73rem", py: 0.2 }}
                                >
                                    {ui.academyCancelActionBtn}
                                </Button>
                            </Stack>
                        </Box>
                    )}
                </Stack>
            </Alert>
        );
    }

    return (
        <>
            <Alert
                severity="warning"
                data-testid="coach-sandbox-session-banner"
                sx={{
                    mb: 1.25,
                    py: 0.5,
                    "& .MuiAlert-message": { fontSize: "0.76rem", lineHeight: 1.38, width: "100%" },
                }}
            >
                <Stack spacing={0.75} sx={{ alignItems: "flex-start" }}>
                    <Box>
                        {ui.activeSandboxShutdownBanner(
                            activeShutdownSummary.durationText,
                            activeShutdownSummary.expiresTimeText,
                        )}
                    </Box>
                    {status.canExtend && (
                        <Button
                            size="small"
                            variant="outlined"
                            color="warning"
                            disabled={hostBusy || pendingHostAction?.action === "extend"}
                            startIcon={<MoreTimeRoundedIcon fontSize="small" />}
                            onClick={() => onHostAction("extend")}
                            data-testid="training-sandbox-extend-btn"
                            sx={{ textTransform: "none", fontWeight: 700, fontSize: "0.74rem", py: 0.2 }}
                        >
                            {pendingHostAction?.action === "extend"
                                ? ui.extendingSandboxBtn
                                : ui.extendSandboxBtn}
                        </Button>
                    )}
                </Stack>
            </Alert>
            {sharedMultiBrowser && presence && (
                <Alert
                    severity="warning"
                    data-testid="coach-shared-presence-alert"
                    sx={{
                        mb: 1.25,
                        py: 0.5,
                        "& .MuiAlert-message": { fontSize: "0.76rem", lineHeight: 1.38, width: "100%" },
                    }}
                >
                    <Box sx={{ fontWeight: 700, mb: 0.25 }}>
                        {presence.activeUsers >= 2
                            ? ui.sharedPresenceAlertTitleWithUsers(
                                  presence.activeBrowsers,
                                  presence.activeUsers,
                              )
                            : ui.sharedPresenceAlertTitle(presence.activeBrowsers)}
                    </Box>
                    {participantSummary && (
                        <Box sx={{ mb: 0.25 }}>
                            {ui.sharedPresenceParticipantsLine(participantSummary)}
                        </Box>
                    )}
                    <Box>{ui.sharedPresenceImpactNotice}</Box>
                </Alert>
            )}
        </>
    );
}
