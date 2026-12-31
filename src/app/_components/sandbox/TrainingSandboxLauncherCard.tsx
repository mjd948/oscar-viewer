"use client";

import * as React from "react";
import {
    Alert,
    Box,
    Button,
    Chip,
    LinearProgress,
    Paper,
    Stack,
    Typography,
} from "@mui/material";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import PlayArrowRoundedIcon from "@mui/icons-material/PlayArrowRounded";
import RestartAltRoundedIcon from "@mui/icons-material/RestartAltRounded";
import SchoolRoundedIcon from "@mui/icons-material/SchoolRounded";
import StopCircleOutlinedIcon from "@mui/icons-material/StopCircleOutlined";
import MoreTimeRoundedIcon from "@mui/icons-material/MoreTimeRounded";
import { Locale } from "@/app/contexts/LanguageContext";
import { getEnglishLocaleBundle, useLocaleBundle, useTrainingPack } from "@/lib/i18n/localeLoader";
import { interpolateTemplate } from "@/lib/i18n/localeRegistry";
import {
    computeSandboxShutdownSummary,
    fetchSandboxActiveStatus,
    fetchSandboxHostStatus,
    resolveSandboxLaunchTarget,
    SandboxHostStatus,
    submitSandboxHostAction,
} from "@/lib/data/oscar/TrainingSandboxApi";

interface LauncherCopy {
    title: string;
    badge: string;
    desc: string;
    safetyNote: string;
    whatToKnowTitle: string;
    shutdownStopped: (ttl: number) => string;
    shutdownRunning: (dur: string, at: string | null) => string;
    credentialsNote: string;
    insideSandboxAlert: string;
    walkthroughBtn: string;
    launchBtn: (badgeLabel: string) => string;
    startingBtn: string;
    openSandboxBtn: (badgeLabel: string) => string;
    extendBtn: string;
    extendingBtn: string;
    resetBtn: string;
    stopBtn: string;
    copyLinuxBtn: string;
    copyWindowsBtn: string;
    bridgeNote: string;
    copiedMsg: string;
}

function buildLauncherCopy(raw: Record<string, string>): LauncherCopy {
    const en = getEnglishLocaleBundle().training.launcher;
    const str = (key: string) => raw?.[key] ?? en[key] ?? "";
    return {
        title: str("title"),
        badge: str("badge"),
        desc: str("desc"),
        safetyNote: str("safetyNote"),
        whatToKnowTitle: str("whatToKnowTitle"),
        shutdownStopped: (ttl) => interpolateTemplate(str("shutdownStopped"), { ttl }),
        shutdownRunning: (dur, at) =>
            interpolateTemplate(str("shutdownRunning"), {
                dur,
                atSuffix: at ? interpolateTemplate(str("atTimeSuffix"), { at }) : "",
            }),
        credentialsNote: str("credentialsNote"),
        insideSandboxAlert: str("insideSandboxAlert"),
        walkthroughBtn: str("walkthroughBtn"),
        launchBtn: (badgeLabel) => interpolateTemplate(str("launchBtn"), { badgeLabel }),
        startingBtn: str("startingBtn"),
        openSandboxBtn: (badgeLabel) => interpolateTemplate(str("openSandboxBtn"), { badgeLabel }),
        extendBtn: str("extendBtn"),
        extendingBtn: str("extendingBtn"),
        resetBtn: str("resetBtn"),
        stopBtn: str("stopBtn"),
        copyLinuxBtn: str("copyLinuxBtn"),
        copyWindowsBtn: str("copyWindowsBtn"),
        bridgeNote: str("bridgeNote"),
        copiedMsg: str("copiedMsg"),
    };
}

function renderInlineCodeText(text: string): React.ReactNode {
    if (!text || !text.includes("`")) return text;
    const parts = text.split(/(`[^`]+`)/g);
    return parts.map((part, idx) => {
        if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
            return (
                <Box
                    key={idx}
                    component="code"
                    sx={{
                        fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                        fontSize: "0.88em",
                        px: 0.5,
                        py: 0.1,
                        borderRadius: 0.75,
                        bgcolor: "action.hover",
                    }}
                >
                    {part.slice(1, -1)}
                </Box>
            );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
}

export default function TrainingSandboxLauncherCard({
    locale,
    onOpenGuidedWalkthrough,
}: {
    locale: Locale;
    onOpenGuidedWalkthrough?: () => void;
}) {
    const bundle = useLocaleBundle(locale);
    const { pack: trainingPack } = useTrainingPack(locale);
    const copy = buildLauncherCopy(trainingPack.launcher ?? bundle.training.launcher);
    const [insideSandbox, setInsideSandbox] = React.useState(false);
    const [hostStatus, setHostStatus] = React.useState<SandboxHostStatus | null>(null);
    const [busy, setBusy] = React.useState(false);
    const [pendingAction, setPendingAction] = React.useState<{
        action: "start" | "stop" | "reset" | "extend";
        requestId?: string;
        deadlineMs: number;
    } | null>(null);
    const [notice, setNotice] = React.useState<{ severity: "success" | "info" | "error"; text: string } | null>(null);

    React.useEffect(() => {
        const controller = new AbortController();
        fetchSandboxActiveStatus(controller.signal)
            .then((active) => setInsideSandbox(Boolean(active.sandboxMode)))
            .catch(() => {});
        fetchSandboxHostStatus(controller.signal)
            .then((st) => {
                if (st) setHostStatus(st);
            })
            .catch(() => {});
        return () => controller.abort();
    }, []);

    const jobInFlight =
        hostStatus?.activeJob?.state === "QUEUED" || hostStatus?.activeJob?.state === "RUNNING";
    const hostStarting =
        (!hostStatus?.sandboxRunning && jobInFlight) ||
        pendingAction?.action === "start" ||
        pendingAction?.action === "reset";
    const shouldPollHost = !insideSandbox && (jobInFlight || pendingAction !== null);

    React.useEffect(() => {
        if (!shouldPollHost) return;
        const timer = setInterval(() => {
            fetchSandboxHostStatus()
                .then((st) => {
                    if (!st) return;
                    setHostStatus(st);
                    const jobState = st.activeJob?.state;
                    if (jobState === "FAILED") {
                        setPendingAction(null);
                        setNotice({
                            severity: "error",
                            text: st.activeJob?.message ?? "Training Sandbox operation failed.",
                        });
                        return;
                    }
                    if (pendingAction) {
                        const matchedDone =
                            jobState === "COMPLETED" &&
                            (!pendingAction.requestId || st.activeJob?.requestId === pendingAction.requestId);
                        const startReady =
                            pendingAction.action === "start" && st.sandboxRunning && jobState !== "RUNNING" && jobState !== "QUEUED";
                        const stopDone =
                            pendingAction.action === "stop" && !st.sandboxRunning && jobState !== "RUNNING" && jobState !== "QUEUED";
                        const resetDone =
                            pendingAction.action === "reset" && matchedDone && st.sandboxRunning;
                        if (matchedDone || startReady || stopDone || resetDone) {
                            setPendingAction(null);
                            setNotice({
                                severity: "success",
                                text:
                                    st.activeJob?.message ??
                                    (st.sandboxRunning
                                        ? `Training Sandbox ready on port ${st.httpsPort ?? 8444}.`
                                        : "Training Sandbox stopped and flushed."),
                            });
                            return;
                        }
                        if (Date.now() > pendingAction.deadlineMs) {
                            setPendingAction(null);
                        }
                    }
                })
                .catch(() => {});
        }, 2_500);
        return () => clearInterval(timer);
    }, [insideSandbox, shouldPollHost, pendingAction]);

    const linuxStart = hostStatus?.linuxStartCommand ?? "sudo bash oscar.sh sandbox start --port 8444";
    const winStart = hostStatus?.windowsStartCommand ?? ".\\oscar.bat sandbox start --port 8444";
    const sandboxPort = hostStatus?.httpsPort ?? 8444;
    const sandboxTtl = hostStatus?.ttlMinutes ?? 120;
    const canStopOrReset = hostStatus?.canStopOrReset !== false;

    const shutdownSummary = React.useMemo(
        () =>
            computeSandboxShutdownSummary({
                expiresAt: hostStatus?.expiresAt,
                ttlMinutes: sandboxTtl,
            }),
        [hostStatus?.expiresAt, sandboxTtl],
    );

    const launchTarget = React.useMemo(
        () =>
            resolveSandboxLaunchTarget(
                hostStatus,
                typeof window !== "undefined" ? window.location.hostname : undefined,
            ),
        [hostStatus],
    );
    const sandboxUrl = launchTarget.url;

    const handleCopyCmd = async (cmd: string) => {
        try {
            await navigator.clipboard.writeText(cmd);
            setNotice({ severity: "success", text: `${copy.copiedMsg} ${cmd}` });
        } catch {
            setNotice({ severity: "info", text: cmd });
        }
    };

    const handleHostAction = async (action: "start" | "stop" | "reset" | "extend") => {
        setBusy(true);
        setNotice(null);
        try {
            const next = await submitSandboxHostAction(action, sandboxPort, hostStatus?.ttlMinutes ?? 120, 120);
            setHostStatus(next);
            const jobState = next.activeJob?.state;
            const stillInProgress =
                jobState === "QUEUED" ||
                jobState === "RUNNING" ||
                (action === "start" && !next.sandboxRunning && jobState !== "FAILED") ||
                (action === "stop" && next.sandboxRunning && jobState !== "FAILED");
            if (stillInProgress) {
                setPendingAction({
                    action,
                    requestId: next.activeJob?.requestId,
                    deadlineMs: Date.now() + 120_000,
                });
                setNotice({
                    severity: "info",
                    text: next.activeJob?.message ?? `Executing sandbox '${action}'...`,
                });
            } else {
                setPendingAction(null);
                setNotice({
                    severity: jobState === "FAILED" ? "error" : "success",
                    text: next.activeJob?.message ?? `Completed '${action}' on host sandbox agent.`,
                });
            }
        } catch (err: any) {
            setPendingAction(null);
            setNotice({
                severity: "error",
                text: err?.message ?? "Host sandbox request failed.",
            });
        } finally {
            setBusy(false);
        }
    };

    return (
        <Paper
            variant="outlined"
            sx={{ p: 2, borderColor: "#f59e0b", bgcolor: "rgba(251, 191, 36, 0.04)" }}
            data-testid="help-training-sandbox-card"
        >
            <Stack spacing={1.25}>
                <Stack
                    direction="row"
                    spacing={1}
                    useFlexGap
                    sx={{
                        alignItems: "center",
                        flexWrap: "wrap"
                    }}>
                    <SchoolRoundedIcon color="warning" fontSize="small" />
                    <Typography variant="subtitle2" sx={{
                        fontWeight: 700
                    }}>
                        {renderInlineCodeText(copy.title)}
                    </Typography>
                    <Chip size="small" color="warning" label={copy.badge} sx={{ fontWeight: 700, height: 22 }} />
                </Stack>

                <Typography variant="body2" sx={{
                    color: "text.secondary"
                }}>
                    {renderInlineCodeText(copy.desc)}
                </Typography>
                <Typography
                    variant="caption"
                    sx={{
                        color: "text.secondary",
                        display: "block"
                    }}>
                    {renderInlineCodeText(copy.safetyNote)}
                </Typography>

                {(busy || hostStarting) && <LinearProgress color="warning" />}

                {insideSandbox ? (
                    <Alert severity="success" data-testid="help-sandbox-active-alert">
                        {copy.insideSandboxAlert}
                    </Alert>
                ) : (
                    <>
                        <Box
                            sx={{
                                p: 1.25,
                                borderRadius: 1.5,
                                bgcolor: "rgba(255, 255, 255, 0.88)",
                                border: "1px solid rgba(245, 158, 11, 0.45)",
                            }}
                            data-testid="help-sandbox-what-to-know"
                        >
                            <Typography
                                variant="caption"
                                sx={{
                                    fontWeight: 700,
                                    display: "block",
                                    mb: 0.5
                                }}>
                                {copy.whatToKnowTitle}
                            </Typography>
                            <Typography
                                variant="caption"
                                sx={{
                                    display: "block",
                                    mb: 0.35,
                                    fontWeight: hostStatus?.sandboxRunning ? 700 : 500,
                                    color: hostStatus?.sandboxRunning ? "success.main" : "text.secondary",
                                }}
                                data-testid="help-sandbox-shutdown-info"
                            >
                                {hostStatus?.sandboxRunning
                                    ? copy.shutdownRunning(
                                          shutdownSummary.durationText,
                                          shutdownSummary.expiresTimeText,
                                      )
                                    : copy.shutdownStopped(sandboxTtl)}
                            </Typography>
                            <Typography
                                variant="caption"
                                sx={{
                                    color: "text.secondary",
                                    display: "block"
                                }}>
                                {copy.credentialsNote}
                            </Typography>
                        </Box>

                        <Stack direction="row" spacing={1} useFlexGap sx={{
                            flexWrap: "wrap"
                        }}>
                            {onOpenGuidedWalkthrough && (
                                <Button
                                    size="small"
                                    variant="contained"
                                    color="primary"
                                    startIcon={<SchoolRoundedIcon fontSize="small" />}
                                    onClick={onOpenGuidedWalkthrough}
                                    data-testid="help-open-walkthrough-btn"
                                    sx={{ textTransform: "none" }}
                                >
                                    {copy.walkthroughBtn}
                                </Button>
                            )}
                            {hostStatus?.sandboxRunning ? (
                                <>
                                    <Button
                                        component="a"
                                        href={sandboxUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        size="small"
                                        variant="contained"
                                        color="success"
                                        endIcon={<OpenInNewRoundedIcon fontSize="small" />}
                                        data-testid="help-sandbox-open-btn"
                                        sx={{ textTransform: "none" }}
                                    >
                                        {copy.openSandboxBtn(launchTarget.badgeLabel)}
                                    </Button>
                                    {hostStatus?.agentActive && (
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            color="warning"
                                            disabled={busy || pendingAction?.action === "extend"}
                                            startIcon={<MoreTimeRoundedIcon fontSize="small" />}
                                            onClick={() => handleHostAction("extend")}
                                            data-testid="help-sandbox-extend-btn"
                                            sx={{ textTransform: "none" }}
                                        >
                                            {pendingAction?.action === "extend" ? copy.extendingBtn : copy.extendBtn}
                                        </Button>
                                    )}
                                    {canStopOrReset && (
                                        <>
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                disabled={busy}
                                                startIcon={<RestartAltRoundedIcon fontSize="small" />}
                                                onClick={() => handleHostAction("reset")}
                                                data-testid="help-sandbox-reset-btn"
                                                sx={{ textTransform: "none" }}
                                            >
                                                {copy.resetBtn}
                                            </Button>
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                color="error"
                                                disabled={busy}
                                                startIcon={<StopCircleOutlinedIcon fontSize="small" />}
                                                onClick={() => handleHostAction("stop")}
                                                data-testid="help-sandbox-stop-btn"
                                                sx={{ textTransform: "none" }}
                                            >
                                                {copy.stopBtn}
                                            </Button>
                                        </>
                                    )}
                                </>
                            ) : (
                                hostStatus?.agentActive && (
                                    <Button
                                        size="small"
                                        variant="contained"
                                        color="warning"
                                        disabled={busy || hostStarting}
                                        startIcon={<PlayArrowRoundedIcon fontSize="small" />}
                                        onClick={() => handleHostAction("start")}
                                        data-testid="help-sandbox-launch-btn"
                                        sx={{ textTransform: "none" }}
                                    >
                                        {hostStarting ? copy.startingBtn : copy.launchBtn(launchTarget.badgeLabel)}
                                    </Button>
                                )
                            )}
                        </Stack>

                        <Stack direction="row" spacing={1} useFlexGap sx={{
                            flexWrap: "wrap"
                        }}>
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<ContentCopyRoundedIcon fontSize="small" />}
                                onClick={() => handleCopyCmd(linuxStart)}
                                data-testid="help-sandbox-copy-linux-btn"
                                sx={{ textTransform: "none" }}
                            >
                                {copy.copyLinuxBtn}: <code>{linuxStart}</code>
                            </Button>
                            <Button
                                size="small"
                                variant="outlined"
                                startIcon={<ContentCopyRoundedIcon fontSize="small" />}
                                onClick={() => handleCopyCmd(winStart)}
                                data-testid="help-sandbox-copy-windows-btn"
                                sx={{ textTransform: "none" }}
                            >
                                {copy.copyWindowsBtn}: <code>{winStart}</code>
                            </Button>
                        </Stack>

                        {hostStatus && !hostStatus.agentActive && (
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {copy.bridgeNote} <code>{hostStatus.linuxEnableBridgeCommand}</code> /{" "}
                                <code>{hostStatus.windowsEnableBridgeCommand}</code>
                            </Typography>
                        )}
                    </>
                )}

                {notice && (
                    <Alert severity={notice.severity} onClose={() => setNotice(null)}>
                        {notice.text}
                    </Alert>
                )}
            </Stack>
        </Paper>
    );
}
