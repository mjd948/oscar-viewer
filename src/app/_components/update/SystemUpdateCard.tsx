"use client";

import * as React from 'react';
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Checkbox,
    Chip,
    Divider,
    FormControlLabel,
    Grid,
    Paper,
    Stack,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from '@mui/material';
import SystemUpdateAltRoundedIcon from '@mui/icons-material/SystemUpdateAltRounded';
import CloudSyncRoundedIcon from '@mui/icons-material/CloudSyncRounded';
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded';
import VerifiedRoundedIcon from '@mui/icons-material/VerifiedRounded';
import ScienceRoundedIcon from '@mui/icons-material/ScienceRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import NewReleasesRoundedIcon from '@mui/icons-material/NewReleasesRounded';
import { useLanguage } from '@/app/contexts/LanguageContext';
import { getEnglishLocaleBundle, useLocaleBundle } from '@/lib/i18n/localeLoader';
import { interpolateTemplate } from '@/lib/i18n/localeRegistry';
import { normalizeTrustedHttpsConsoleUrl } from '@/lib/data/oscar/AuthSessionApi';
import {
    OSCAR_OPEN_WHATS_NEW_EVENT,
    WHATS_NEW_UI_STRINGS,
} from '@/lib/data/oscar/WhatsNewCatalog';
import {
    applyGitHubSystemUpdate,
    cancelSystemUpdateWait,
    checkGitHubSystemUpdate,
    fetchSystemUpdateStatus,
    setSystemUpdateChannel,
    SystemUpdateChannel,
    SystemUpdateOfflineError,
    SystemUpdateRestartingError,
    SystemUpdateStatusResponse,
    uploadOfflineReleaseBundle,
} from '@/lib/data/oscar/SystemUpdateApi';
import './SystemUpdateDialog.css';

interface SystemUpdateCopy {
    cardTitle: string;
    cardSubtitle: string;
    zeroLoginBadge: string;
    installedLabel: string;
    agentActiveBadge: string;
    agentInactiveBadge: string;
    diskSpaceBadge: (gib: number) => string;
    channelLabel: string;
    channelStableOption: string;
    channelDevOption: string;
    channelDevOptInNotice: string;
    prereleaseBadge: string;
    stableReleaseBadge: string;
    dialogPrereleaseWarning: string;
    checkGitHubBtn: string;
    checkingBtn: string;
    upToDateBanner: (ver: string) => string;
    updateAvailableBanner: (cur: string, next: string) => string;
    sandboxReadOnlyAlert: string;
    bridgeInactiveHint: string;
    releaseNotesTitle: string;
    viewOnGitHubBtn: string;
    sha256Label: string;
    sizeLabel: string;
    backupCheckboxLabel: string;
    installFromGitHubBtn: (ver: string) => string;
    reinstallFromGitHubBtn: (ver: string) => string;
    offlineSectionTitle: string;
    offlineSectionDesc: string;
    chooseZipBtn: string;
    optionalShaLabel: string;
    uploadAndInstallBtn: string;
    stageOnlyBtn: string;
    dialogConfirmTitle: (ver: string) => string;
    dialogConfirmBody: (cur: string, ver: string) => string;
    dialogSafeGuarantees: string[];
    cancelBtn: string;
    confirmStartUpgradeBtn: (ver: string) => string;
    dialogProgressTitle: (ver: string) => string;
    escBlockedNote: string;
    reconnectingStatus: string;
    completedBanner: (ver: string) => string;
    rolledBackBanner: (cur: string) => string;
    waitingForBackupBanner: string;
    waitingForBackupTimer: (elapsed: string, budget: string) => string;
    cancelWaitBtn: string;
    cancellingWaitBtn: string;
    cancelledBanner: (cur: string) => string;
    reloadConsoleBtn: string;
    closeBtn: string;
    cliFallbackTitle: string;
    stages: Record<string, string>;
}

function buildSystemUpdateCopy(raw: Record<string, any>): SystemUpdateCopy {
    const en = getEnglishLocaleBundle().admin.systemUpdate;
    const src = raw ?? en;
    const str = (key: string) => (src?.[key] ?? en[key] ?? '') as string;
    return {
        ...(en as unknown as SystemUpdateCopy),
        ...(src as unknown as SystemUpdateCopy),
        stages: {
            ...en.stages,
            ...(src.stages ?? {}),
        },
        diskSpaceBadge: (gib: number) =>
            interpolateTemplate(str('diskSpaceBadge'), { gib: gib.toFixed(1) }),
        upToDateBanner: (ver: string) =>
            interpolateTemplate(str('upToDateBanner'), { ver }),
        updateAvailableBanner: (cur: string, next: string) =>
            interpolateTemplate(str('updateAvailableBanner'), { cur, next }),
        installFromGitHubBtn: (ver: string) =>
            interpolateTemplate(str('installFromGitHubBtn'), { ver }),
        reinstallFromGitHubBtn: (ver: string) =>
            interpolateTemplate(str('reinstallFromGitHubBtn'), { ver }),
        dialogConfirmTitle: (ver: string) =>
            interpolateTemplate(str('dialogConfirmTitle'), { ver }),
        dialogConfirmBody: (cur: string, ver: string) =>
            interpolateTemplate(str('dialogConfirmBody'), { cur, ver }),
        confirmStartUpgradeBtn: (ver: string) =>
            interpolateTemplate(str('confirmStartUpgradeBtn'), { ver }),
        dialogProgressTitle: (ver: string) =>
            interpolateTemplate(str('dialogProgressTitle'), { ver }),
        completedBanner: (ver: string) =>
            interpolateTemplate(str('completedBanner'), { ver }),
        rolledBackBanner: (cur: string) =>
            interpolateTemplate(str('rolledBackBanner'), { cur }),
        waitingForBackupTimer: (elapsed: string, budget: string) =>
            interpolateTemplate(str('waitingForBackupTimer'), { elapsed, budget }),
        cancelledBanner: (cur: string) =>
            interpolateTemplate(str('cancelledBanner'), { cur }),
    };
}

function formatDurationMmSs(totalSeconds?: number): string {
    if (typeof totalSeconds !== 'number' || !Number.isFinite(totalSeconds) || totalSeconds < 0) {
        return '0:00';
    }
    const whole = Math.floor(totalSeconds);
    const mins = Math.floor(whole / 60);
    const secs = whole % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

function formatMegabytes(bytes?: number): string {
    if (!bytes || bytes <= 0) return '—';
    return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

export interface SystemUpdateCardProps {
    isAdmin: boolean;
}

export default function SystemUpdateCard({ isAdmin }: SystemUpdateCardProps) {
    const { language } = useLanguage();
    const bundle = useLocaleBundle(language);
    const copy = buildSystemUpdateCopy(bundle.admin.systemUpdate);

    const [status, setStatus] = React.useState<SystemUpdateStatusResponse | null>(null);
    const [loadingStatus, setLoadingStatus] = React.useState(true);
    const [checkingGitHub, setCheckingGitHub] = React.useState(false);
    const [switchingChannel, setSwitchingChannel] = React.useState(false);
    const [uploadingZip, setUploadingZip] = React.useState(false);
    const [createBackupFirst, setCreateBackupFirst] = React.useState(false);
    const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
    const [expectedUploadSha, setExpectedUploadSha] = React.useState('');
    const [alertMessage, setAlertMessage] = React.useState<{
        severity: 'info' | 'success' | 'warning' | 'error';
        text: string;
    } | null>(null);

    // Native <dialog> modal state: 'closed' | 'confirm' | 'progress'
    const dialogRef = React.useRef<HTMLDialogElement | null>(null);
    const cancelBtnRef = React.useRef<HTMLButtonElement | null>(null);
    const [dialogPhase, setDialogPhase] = React.useState<'closed' | 'confirm' | 'progress'>('closed');
    const [pendingTargetVersion, setPendingTargetVersion] = React.useState('');
    const [pendingExpectedSha, setPendingExpectedSha] = React.useState('');
    const [pendingIsPrerelease, setPendingIsPrerelease] = React.useState(false);
    const [reconnecting, setReconnecting] = React.useState(false);
    const [escAttemptNote, setEscAttemptNote] = React.useState(false);
    const [cancellingWait, setCancellingWait] = React.useState(false);
    const [cancelWaitError, setCancelWaitError] = React.useState<string | null>(null);
    const sawContainerRestartRef = React.useRef(false);
    const activeRequestIdRef = React.useRef<string | null>(null);

    const isWaitingForBackup =
        dialogPhase === 'progress' &&
        !reconnecting &&
        (status?.state === 'WAITING_FOR_BACKUP' ||
            (status?.state === 'QUEUED' && status?.cancellable !== false));

    const isActivelyUpgrading =
        dialogPhase === 'progress' &&
        (reconnecting ||
            status?.state === 'QUEUED' ||
            status?.state === 'WAITING_FOR_BACKUP' ||
            status?.state === 'RUNNING');

    const loadStatus = React.useCallback(async () => {
        if (!isAdmin) return;
        try {
            const s = await fetchSystemUpdateStatus();
            setStatus(s);
            if (s.backupPossible) {
                setCreateBackupFirst(true);
            }
            if (s.state === 'RUNNING' || s.state === 'QUEUED' || s.state === 'WAITING_FOR_BACKUP') {
                activeRequestIdRef.current = s.activeJob?.requestId || null;
                setPendingTargetVersion(s.targetVersion || s.latestRelease?.latestVersion || '');
                setDialogPhase('progress');
            }
        } catch (err: any) {
            setAlertMessage({ severity: 'error', text: err?.message || 'Could not load system update status.' });
        } finally {
            setLoadingStatus(false);
        }
    }, [isAdmin]);

    React.useEffect(() => {
        void loadStatus();
    }, [loadStatus]);

    // Synchronize React dialogPhase with native HTML <dialog>.showModal() / .close()
    React.useEffect(() => {
        const dlg = dialogRef.current;
        if (!dlg) return;
        if (dialogPhase !== 'closed') {
            if (!dlg.open) {
                dlg.showModal();
                if (dialogPhase === 'confirm') {
                    cancelBtnRef.current?.focus();
                }
            }
        } else if (dlg.open) {
            dlg.close();
        }
    }, [dialogPhase]);

    // Modern Web Guidance: reset returnValue on close & guard accidental Esc during live upgrade
    React.useEffect(() => {
        const dlg = dialogRef.current;
        if (!dlg) return;

        const handleCancel = (e: Event) => {
            if (isActivelyUpgrading) {
                e.preventDefault();
                setEscAttemptNote(true);
            }
        };
        const handleClose = () => {
            dlg.returnValue = '';
            setEscAttemptNote(false);
            if (!isActivelyUpgrading) {
                activeRequestIdRef.current = null;
                setDialogPhase('closed');
            }
        };

        dlg.addEventListener('cancel', handleCancel);
        dlg.addEventListener('close', handleClose);
        return () => {
            dlg.removeEventListener('cancel', handleCancel);
            dlg.removeEventListener('close', handleClose);
        };
    }, [isActivelyUpgrading]);

    // Poll status + handle seamless post-restart browser reconnection during active upgrade
    React.useEffect(() => {
        if (dialogPhase !== 'progress') return undefined;
        let cancelled = false;

        const tick = async () => {
            try {
                const next = await fetchSystemUpdateStatus();
                if (cancelled) return;
                setReconnecting(false);

                const expectedRequestId = activeRequestIdRef.current;
                const polledRequestId = next.activeJob?.requestId || '';
                const reachedTargetAfterRestart =
                    sawContainerRestartRef.current &&
                    Boolean(pendingTargetVersion) &&
                    next.currentVersion === pendingTargetVersion &&
                    next.state !== 'RUNNING';

                // While waiting for the detached host agent to pick up a newly queued request
                // (for example on Windows' 1-minute Task Scheduler cadence), status.json still
                // reflects the previous run (such as a prior FAILED or IDLE state). Ignore
                // mismatched requestId snapshots until the agent claims our request or the
                // container restarts onto the requested version.
                if (expectedRequestId && polledRequestId !== expectedRequestId && !reachedTargetAfterRestart) {
                    return;
                }

                if (reachedTargetAfterRestart) {
                    activeRequestIdRef.current = null;
                    setStatus({
                        ...next,
                        state: 'COMPLETED',
                        stage: 'COMPLETED',
                        progressPercent: 100,
                    });
                    return;
                }

                setStatus(next);
                if (
                    next.state === 'COMPLETED' ||
                    next.state === 'FAILED' ||
                    next.state === 'ROLLED_BACK' ||
                    next.state === 'CANCELLED'
                ) {
                    activeRequestIdRef.current = null;
                    setCancellingWait(false);
                }
            } catch (err) {
                if (cancelled) return;
                if (err instanceof SystemUpdateRestartingError) {
                    sawContainerRestartRef.current = true;
                    setReconnecting(true);
                }
            }
        };

        const timer = window.setInterval(() => {
            void tick();
        }, 2000);
        return () => {
            cancelled = true;
            window.clearInterval(timer);
        };
    }, [dialogPhase, pendingTargetVersion]);

    if (!isAdmin) {
        return null;
    }

    const activeChannel: SystemUpdateChannel = status?.releaseChannel === 'dev' ? 'dev' : 'stable';

    const handleCheckGitHub = async (channelOverride?: SystemUpdateChannel) => {
        setCheckingGitHub(true);
        setAlertMessage(null);
        try {
            const updated = await checkGitHubSystemUpdate(true, channelOverride || activeChannel);
            setStatus(updated);
        } catch (err: any) {
            if (err instanceof SystemUpdateOfflineError) {
                if (err.statusPayload) {
                    setStatus(err.statusPayload);
                }
                setAlertMessage({ severity: 'warning', text: err.message });
            } else {
                setAlertMessage({ severity: 'error', text: err?.message || 'GitHub update check failed.' });
            }
        } finally {
            setCheckingGitHub(false);
        }
    };

    const handleChannelChange = async (
        _event: React.MouseEvent<HTMLElement>,
        nextChannel: SystemUpdateChannel | null,
    ) => {
        if (!nextChannel || nextChannel === activeChannel) {
            return;
        }
        setSwitchingChannel(true);
        setAlertMessage(null);
        try {
            const saved = await setSystemUpdateChannel(nextChannel);
            setStatus(saved);
        } catch (err: any) {
            setAlertMessage({ severity: 'error', text: err?.message || 'Could not change release channel.' });
        } finally {
            setSwitchingChannel(false);
        }
    };

    const openConfirmDialog = (targetVer: string, expectedSha?: string, isPrerelease = false) => {
        setPendingTargetVersion(targetVer);
        setPendingExpectedSha(expectedSha || '');
        setPendingIsPrerelease(isPrerelease || targetVer.includes('-'));
        setEscAttemptNote(false);
        setDialogPhase('confirm');
    };

    const handleConfirmGitHubUpgrade = async () => {
        setAlertMessage(null);
        setCancelWaitError(null);
        setCancellingWait(false);
        sawContainerRestartRef.current = false;
        setReconnecting(false);
        try {
            const started = await applyGitHubSystemUpdate({
                targetVersion: pendingTargetVersion,
                expectedSha256: pendingExpectedSha,
                createBackupFirst,
                channel: activeChannel,
            });
            activeRequestIdRef.current = started.activeJob?.requestId || null;
            setStatus(started);
            setDialogPhase('progress');
        } catch (err: any) {
            setDialogPhase('closed');
            setAlertMessage({ severity: 'error', text: err?.message || 'Could not start upgrade.' });
        }
    };

    const handleCancelWait = async () => {
        setCancellingWait(true);
        setCancelWaitError(null);
        try {
            await cancelSystemUpdateWait();
            try {
                const refreshed = await fetchSystemUpdateStatus();
                setStatus(refreshed);
            } catch {
                // Status poll will pick up CANCELLED transition
            }
        } catch (err: any) {
            setCancellingWait(false);
            setCancelWaitError(err?.message || 'Could not cancel queued upgrade wait.');
        }
    };

    const handleOfflineUpload = async (applyImmediately: boolean) => {
        if (!selectedFile) return;
        setUploadingZip(true);
        setAlertMessage(null);
        sawContainerRestartRef.current = false;
        setReconnecting(false);
        try {
            const res = await uploadOfflineReleaseBundle({
                file: selectedFile,
                expectedSha256: expectedUploadSha,
                createBackupFirst,
                applyImmediately,
            });
            setStatus(res);
            if (res.stagedOnly) {
                setAlertMessage({
                    severity: 'success',
                    text: `Verified and staged ${res.stagedFileName} (version ${res.stagedVersion}, SHA-256 ${res.stagedSha256?.slice(0, 16)}…).`,
                });
            } else {
                activeRequestIdRef.current = res.activeJob?.requestId || null;
                setPendingTargetVersion(res.targetVersion || res.stagedVersion || '');
                setDialogPhase('progress');
            }
        } catch (err: any) {
            setAlertMessage({ severity: 'error', text: err?.message || 'Offline bundle upload failed.' });
        } finally {
            setUploadingZip(false);
        }
    };

    const curVer = status?.currentVersion || '4.3.0';
    const rel = status?.latestRelease;
    const activeStageKey = reconnecting ? 'RECONNECTING' : (status?.stage || status?.state || 'IDLE');
    const activeStageLabel = copy.stages[activeStageKey] || status?.message || activeStageKey;
    const isDeterminateProgress = !reconnecting && typeof status?.progressPercent === 'number' && status.progressPercent > 0;
    const canOneClickApply = Boolean(status?.agentActive && status?.guiUpdateEnabled && !status?.sandboxMode);

    return (
        <Stack spacing={2.5} data-testid="system-update-card">
            <Card variant="outlined">
                <CardContent>
                    <Stack spacing={2.25}>
                        <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            spacing={1.5}
                            sx={{
                                justifyContent: "space-between",
                                alignItems: { sm: 'flex-start' }
                            }}>
                            <Box>
                                <Stack
                                    direction="row"
                                    spacing={1}
                                    useFlexGap
                                    sx={{
                                        alignItems: "center",
                                        flexWrap: "wrap"
                                    }}>
                                    <SystemUpdateAltRoundedIcon color="primary" />
                                    <Typography variant="h6" sx={{
                                        fontWeight: 700
                                    }}>
                                        {copy.cardTitle}
                                    </Typography>
                                    <Chip
                                        icon={<VerifiedRoundedIcon />}
                                        size="small"
                                        color="success"
                                        variant="outlined"
                                        label={copy.zeroLoginBadge}
                                        data-testid="system-update-zero-login-badge"
                                    />
                                </Stack>
                                <Typography
                                    variant="body2"
                                    sx={{
                                        color: "text.secondary",
                                        mt: 0.5
                                    }}>
                                    {copy.cardSubtitle}
                                </Typography>
                            </Box>

                            <Button
                                variant="contained"
                                startIcon={<CloudSyncRoundedIcon />}
                                disabled={checkingGitHub || switchingChannel || loadingStatus}
                                onClick={() => void handleCheckGitHub()}
                                data-testid="system-update-check-btn"
                                sx={{ flexShrink: 0 }}
                            >
                                {checkingGitHub ? copy.checkingBtn : copy.checkGitHubBtn}
                            </Button>
                        </Stack>

                        <Stack direction="row" spacing={1.25} useFlexGap sx={{
                            flexWrap: "wrap"
                        }}>
                            <Chip
                                color="primary"
                                label={`${copy.installedLabel}: ${curVer}`}
                                data-testid="system-update-installed-chip"
                            />
                            <Chip
                                color={status?.agentActive ? 'success' : 'default'}
                                variant="outlined"
                                label={status?.agentActive ? copy.agentActiveBadge : copy.agentInactiveBadge}
                            />
                            {status && (
                                <Chip
                                    variant="outlined"
                                    label={copy.diskSpaceBadge(status.availableDiskGib)}
                                />
                            )}
                            <Button
                                size="small"
                                variant="text"
                                startIcon={<NewReleasesRoundedIcon fontSize="small" />}
                                onClick={() => window.dispatchEvent(new Event(OSCAR_OPEN_WHATS_NEW_EVENT))}
                                data-testid="system-update-whats-new-btn"
                                sx={{ textTransform: 'none', ml: 'auto' }}
                            >
                                {(WHATS_NEW_UI_STRINGS[language] ?? WHATS_NEW_UI_STRINGS.en).tabLabel}
                            </Button>
                        </Stack>

                        {/* Release Channel Selector: Production (Stable — Latest) vs. Development (Pre-release — Opt-in) */}
                        <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            spacing={1.25}
                            useFlexGap
                            sx={{
                                alignItems: { sm: 'center' },
                                flexWrap: "wrap"
                            }}>
                            <Typography
                                variant="body2"
                                sx={{
                                    fontWeight: 600,
                                    color: "text.secondary"
                                }}>
                                {copy.channelLabel}:
                            </Typography>
                            <ToggleButtonGroup
                                exclusive
                                size="small"
                                value={activeChannel}
                                onChange={handleChannelChange}
                                disabled={
                                    loadingStatus ||
                                    switchingChannel ||
                                    checkingGitHub ||
                                    Boolean(status?.sandboxMode) ||
                                    status?.state === 'RUNNING' ||
                                    status?.state === 'WAITING_FOR_BACKUP' ||
                                    status?.state === 'QUEUED'
                                }
                                aria-label={copy.channelLabel}
                                data-testid="system-update-channel-group"
                            >
                                <ToggleButton
                                    value="stable"
                                    data-testid="system-update-channel-stable"
                                    sx={{ textTransform: 'none', px: 1.5 }}
                                >
                                    {copy.channelStableOption}
                                </ToggleButton>
                                <ToggleButton
                                    value="dev"
                                    color="warning"
                                    data-testid="system-update-channel-dev"
                                    sx={{ textTransform: 'none', px: 1.5 }}
                                >
                                    <ScienceRoundedIcon fontSize="small" sx={{ mr: 0.75 }} />
                                    {copy.channelDevOption}
                                </ToggleButton>
                            </ToggleButtonGroup>
                        </Stack>

                        {activeChannel === 'dev' && (
                            <Alert severity="warning" data-testid="system-update-dev-channel-notice">
                                {copy.channelDevOptInNotice}
                            </Alert>
                        )}

                        {status?.sandboxMode && (
                            <Alert severity="info" data-testid="system-update-sandbox-alert">
                                {copy.sandboxReadOnlyAlert}
                            </Alert>
                        )}

                        {alertMessage && (
                            <Alert severity={alertMessage.severity} onClose={() => setAlertMessage(null)}>
                                {alertMessage.text}
                            </Alert>
                        )}

                        {rel && (
                            <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }} data-testid="system-update-release-panel">
                                <Stack spacing={1.75}>
                                    <Alert severity={rel.updateAvailable ? 'info' : 'success'}>
                                        {rel.updateAvailable
                                            ? copy.updateAvailableBanner(curVer, rel.latestVersion)
                                            : copy.upToDateBanner(rel.latestVersion)}
                                    </Alert>

                                    <Grid container spacing={2}>
                                        <Grid
                                            size={{
                                                xs: 12,
                                                md: 8
                                            }}>
                                            <Stack
                                                direction="row"
                                                spacing={1}
                                                useFlexGap
                                                sx={{
                                                    alignItems: "center",
                                                    flexWrap: "wrap"
                                                }}>
                                                <Typography variant="subtitle2" sx={{
                                                    fontWeight: 700
                                                }}>
                                                    {rel.releaseTitle} ({rel.tagName})
                                                </Typography>
                                                <Chip
                                                    size="small"
                                                    color={rel.isPrerelease ? 'warning' : 'success'}
                                                    variant={rel.isPrerelease ? 'filled' : 'outlined'}
                                                    label={rel.isPrerelease ? copy.prereleaseBadge : copy.stableReleaseBadge}
                                                    data-testid="system-update-release-channel-badge"
                                                />
                                            </Stack>
                                            {rel.expectedSha256 && (
                                                <Typography
                                                    variant="caption"
                                                    data-testid="system-update-expected-sha256"
                                                    sx={{
                                                        color: "text.secondary",
                                                        display: 'block',
                                                        fontFamily: 'monospace',
                                                        wordBreak: 'break-all',
                                                        mt: 0.5
                                                    }}>
                                                    {copy.sha256Label}: {rel.expectedSha256}
                                                </Typography>
                                            )}
                                            {rel.downloadBytes ? (
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        color: "text.secondary",
                                                        display: 'block',
                                                        mt: 0.25
                                                    }}>
                                                    {copy.sizeLabel}: {formatMegabytes(rel.downloadBytes)} ({rel.assetFileName})
                                                </Typography>
                                            ) : null}
                                        </Grid>
                                        <Grid
                                            size={{
                                                xs: 12,
                                                md: 4
                                            }}>
                                            <Stack spacing={1} sx={{
                                                alignItems: { md: 'flex-end' }
                                            }}>
                                                {normalizeTrustedHttpsConsoleUrl(rel.releasePageUrl) && (
                                                    <Button
                                                        size="small"
                                                        variant="outlined"
                                                        endIcon={<OpenInNewRoundedIcon fontSize="small" />}
                                                        href={normalizeTrustedHttpsConsoleUrl(rel.releasePageUrl) ?? undefined}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                    >
                                                        {copy.viewOnGitHubBtn}
                                                    </Button>
                                                )}
                                            </Stack>
                                        </Grid>
                                    </Grid>

                                    {rel.notesSummary && (
                                        <Box
                                            sx={{
                                                maxHeight: 180,
                                                overflowY: 'auto',
                                                p: 1.5,
                                                borderRadius: 1,
                                                bgcolor: 'action.hover',
                                                fontFamily: 'inherit',
                                                whiteSpace: 'pre-wrap',
                                                fontSize: '0.84rem',
                                            }}
                                        >
                                            <Typography
                                                variant="caption"
                                                sx={{
                                                    fontWeight: 700,
                                                    display: 'block',
                                                    mb: 0.5
                                                }}>
                                                {copy.releaseNotesTitle}
                                            </Typography>
                                            {rel.notesSummary}
                                        </Box>
                                    )}

                                    {status?.backupPossible && (
                                        <FormControlLabel
                                            control={
                                                <Checkbox
                                                    checked={createBackupFirst}
                                                    onChange={(_e, checked) => setCreateBackupFirst(checked)}
                                                />
                                            }
                                            label={copy.backupCheckboxLabel}
                                        />
                                    )}

                                    {!status?.agentActive && !status?.sandboxMode && (
                                        <Alert severity="warning">{copy.bridgeInactiveHint}</Alert>
                                    )}

                                    <Stack direction="row" spacing={1.5} useFlexGap sx={{
                                        flexWrap: "wrap"
                                    }}>
                                        <Button
                                            variant={rel.updateAvailable ? 'contained' : 'outlined'}
                                            color="primary"
                                            startIcon={<SystemUpdateAltRoundedIcon />}
                                            disabled={!canOneClickApply || !rel.inPlaceCompatible || !rel.assetAvailable}
                                            onClick={() =>
                                                openConfirmDialog(
                                                    rel.latestVersion,
                                                    rel.expectedSha256,
                                                    Boolean(rel.isPrerelease),
                                                )
                                            }
                                            data-testid="system-update-open-confirm-btn"
                                        >
                                            {rel.updateAvailable
                                                ? copy.installFromGitHubBtn(rel.latestVersion)
                                                : copy.reinstallFromGitHubBtn(rel.latestVersion)}
                                        </Button>
                                    </Stack>
                                </Stack>
                            </Paper>
                        )}

                        <Divider />

                        {/* Air-Gapped / Offline .zip Bundle Upload */}
                        <Box>
                            <Typography variant="subtitle1" sx={{
                                fontWeight: 700
                            }}>
                                {copy.offlineSectionTitle}
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{
                                    color: "text.secondary",
                                    mb: 1.5
                                }}>
                                {copy.offlineSectionDesc}
                            </Typography>

                            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{
                                alignItems: { md: 'center' }
                            }}>
                                <Button
                                    component="label"
                                    variant="outlined"
                                    startIcon={<UploadFileRoundedIcon />}
                                    disabled={Boolean(status?.sandboxMode) || uploadingZip}
                                    data-testid="system-update-select-zip-btn"
                                >
                                    {selectedFile ? selectedFile.name : copy.chooseZipBtn}
                                    <input
                                        hidden
                                        type="file"
                                        accept=".zip,application/zip"
                                        data-testid="system-update-zip-input"
                                        onChange={(e) => {
                                            const f = e.target.files?.[0] || null;
                                            setSelectedFile(f);
                                        }}
                                    />
                                </Button>

                                <TextField
                                    size="small"
                                    label={copy.optionalShaLabel}
                                    value={expectedUploadSha}
                                    onChange={(e) => setExpectedUploadSha(e.target.value)}
                                    sx={{ flex: 1, minWidth: 260 }}
                                    slotProps={{
                                        htmlInput: {
                                            maxLength: 64,
                                            spellCheck: false,
                                            autoCapitalize: 'none',
                                            autoCorrect: 'off',
                                            'data-testid': 'system-update-upload-sha-input',
                                        }
                                    }}
                                />

                                <Button
                                    variant="contained"
                                    disabled={!selectedFile || uploadingZip || !canOneClickApply}
                                    onClick={() => void handleOfflineUpload(true)}
                                    data-testid="system-update-upload-install-btn"
                                >
                                    {copy.uploadAndInstallBtn}
                                </Button>
                                <Button
                                    variant="outlined"
                                    disabled={!selectedFile || uploadingZip || Boolean(status?.sandboxMode)}
                                    onClick={() => void handleOfflineUpload(false)}
                                    data-testid="system-update-upload-stage-btn"
                                >
                                    {copy.stageOnlyBtn}
                                </Button>
                            </Stack>
                        </Box>

                        <Divider />

                        {/* Host CLI Reference */}
                        <Box>
                            <Typography
                                variant="caption"
                                sx={{
                                    fontWeight: 700,
                                    color: "text.secondary",
                                    display: 'block',
                                    mb: 0.75
                                }}>
                                {copy.cliFallbackTitle}
                            </Typography>
                            <Grid container spacing={1.5}>
                                <Grid
                                    size={{
                                        xs: 12,
                                        md: 6
                                    }}>
                                    <Paper variant="outlined" sx={{ p: 1.25, fontFamily: 'monospace', fontSize: '0.78rem' }}>
                                        <div># Ubuntu 24.04 / 26.04 LTS</div>
                                        <div>{status?.linuxCheckCommand || 'sudo bash oscar.sh update check'}</div>
                                        <div>{status?.linuxUpgradeCommand || 'sudo bash oscar.sh update apply'}</div>
                                    </Paper>
                                </Grid>
                                <Grid
                                    size={{
                                        xs: 12,
                                        md: 6
                                    }}>
                                    <Paper variant="outlined" sx={{ p: 1.25, fontFamily: 'monospace', fontSize: '0.78rem' }}>
                                        <div># Windows 11 (Administrator)</div>
                                        <div>{status?.windowsCheckCommand || '.\\oscar.bat update check'}</div>
                                        <div>{status?.windowsUpgradeCommand || '.\\oscar.bat update apply'}</div>
                                    </Paper>
                                </Grid>
                            </Grid>
                        </Box>
                    </Stack>
                </CardContent>
            </Card>

            {/* Native HTML <dialog> opened via .showModal() (Modern Web Guidance compliant) */}
            <dialog
                ref={dialogRef}
                className="oscar-update-dialog"
                aria-labelledby="system-update-dialog-title"
                data-testid="system-update-native-dialog"
            >
                {dialogPhase === 'confirm' && (
                    <Box sx={{ p: 3 }}>
                        <Stack spacing={2}>
                            <Typography id="system-update-dialog-title" variant="h6" sx={{
                                fontWeight: 700
                            }}>
                                {copy.dialogConfirmTitle(pendingTargetVersion)}
                            </Typography>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>
                                {copy.dialogConfirmBody(curVer, pendingTargetVersion)}
                            </Typography>
                            {pendingIsPrerelease && (
                                <Alert severity="warning" data-testid="system-update-dialog-prerelease-warning">
                                    {copy.dialogPrereleaseWarning}
                                </Alert>
                            )}
                            <Box component="ul" sx={{ pl: 2.5, m: 0, fontSize: '0.875rem' }}>
                                {copy.dialogSafeGuarantees.map((line, idx) => (
                                    <li key={idx} style={{ marginBottom: 6 }}>
                                        {line}
                                    </li>
                                ))}
                            </Box>
                            <Stack
                                direction="row"
                                spacing={1.5}
                                sx={{
                                    justifyContent: "flex-end",
                                    pt: 1
                                }}>
                                <Button
                                    ref={cancelBtnRef}
                                    autoFocus
                                    variant="outlined"
                                    onClick={() => setDialogPhase('closed')}
                                    data-testid="system-update-cancel-btn"
                                >
                                    {copy.cancelBtn}
                                </Button>
                                <Button
                                    variant="contained"
                                    color="primary"
                                    onClick={() => void handleConfirmGitHubUpgrade()}
                                    data-testid="system-update-confirm-start-btn"
                                >
                                    {copy.confirmStartUpgradeBtn(pendingTargetVersion)}
                                </Button>
                            </Stack>
                        </Stack>
                    </Box>
                )}

                {dialogPhase === 'progress' && (
                    <Box sx={{ p: 3 }}>
                        <Stack spacing={2}>
                            <Typography id="system-update-dialog-title" variant="h6" sx={{
                                fontWeight: 700
                            }}>
                                {copy.dialogProgressTitle(pendingTargetVersion || curVer)}
                            </Typography>

                            <Box>
                                <Typography
                                    id="system-update-progress-label"
                                    variant="body2"
                                    sx={{
                                        fontWeight: 600,
                                        mb: 1
                                    }}>
                                    {reconnecting ? copy.reconnectingStatus : activeStageLabel}
                                </Typography>
                                {isDeterminateProgress ? (
                                    <progress
                                        className="oscar-update-progress"
                                        aria-labelledby="system-update-progress-label"
                                        max={100}
                                        value={status?.progressPercent ?? 0}
                                        data-testid="system-update-native-progress"
                                    />
                                ) : (
                                    <progress
                                        className="oscar-update-progress"
                                        aria-labelledby="system-update-progress-label"
                                        max={100}
                                        data-testid="system-update-native-progress"
                                    />
                                )}
                            </Box>

                            <Box role="status" aria-live="polite">
                                {status?.state === 'WAITING_FOR_BACKUP' && !reconnecting && (
                                    <Alert severity="info" data-testid="system-update-waiting-backup-alert">
                                        <Typography variant="body2" sx={{
                                            fontWeight: 600
                                        }}>
                                            {copy.waitingForBackupBanner}
                                        </Typography>
                                        {typeof status.waitElapsedSeconds === 'number' &&
                                            typeof status.waitBudgetSeconds === 'number' && (
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        display: "block",
                                                        mt: 0.5
                                                    }}>
                                                    {copy.waitingForBackupTimer(
                                                        formatDurationMmSs(status.waitElapsedSeconds),
                                                        formatDurationMmSs(status.waitBudgetSeconds),
                                                    )}
                                                </Typography>
                                            )}
                                    </Alert>
                                )}
                                {status?.state === 'CANCELLED' && !reconnecting && (
                                    <Alert severity="info" data-testid="system-update-cancelled-alert">
                                        {copy.cancelledBanner(status.currentVersion)}
                                    </Alert>
                                )}
                                {status?.state === 'COMPLETED' && !reconnecting && (
                                    <Alert severity="success" data-testid="system-update-completed-alert">
                                        {copy.completedBanner(pendingTargetVersion || status.currentVersion)}
                                    </Alert>
                                )}
                                {status?.state === 'ROLLED_BACK' && (
                                    <Alert severity="warning" data-testid="system-update-rolledback-alert">
                                        {copy.rolledBackBanner(status.currentVersion)}
                                    </Alert>
                                )}
                                {status?.state === 'FAILED' && (
                                    <Alert severity="error" data-testid="system-update-failed-alert">
                                        {status.message || copy.stages.FAILED}
                                    </Alert>
                                )}
                                {cancelWaitError && (
                                    <Alert severity="warning" sx={{ mt: 1 }}>
                                        {cancelWaitError}
                                    </Alert>
                                )}
                            </Box>

                            {escAttemptNote && isActivelyUpgrading && (
                                <Alert severity="info">{copy.escBlockedNote}</Alert>
                            )}

                            {status?.logTail && (
                                <Box
                                    sx={{
                                        maxHeight: 150,
                                        overflowY: 'auto',
                                        p: 1.25,
                                        borderRadius: 1,
                                        bgcolor: 'rgba(15, 23, 42, 0.75)',
                                        color: '#e2e8f0',
                                        fontFamily: 'monospace',
                                        fontSize: '0.75rem',
                                        whiteSpace: 'pre-wrap',
                                    }}
                                >
                                    {status.logTail}
                                </Box>
                            )}

                            <Stack
                                direction="row"
                                spacing={1.5}
                                useFlexGap
                                sx={{
                                    justifyContent: "flex-end",
                                    flexWrap: "wrap",
                                    pt: 1
                                }}>
                                {isWaitingForBackup && (
                                    <Button
                                        variant="outlined"
                                        color="warning"
                                        disabled={cancellingWait}
                                        onClick={() => void handleCancelWait()}
                                        data-testid="system-update-cancel-wait-btn"
                                    >
                                        {cancellingWait ? copy.cancellingWaitBtn : copy.cancelWaitBtn}
                                    </Button>
                                )}
                                {status?.state === 'COMPLETED' && !reconnecting && (
                                    <>
                                        <Button
                                            variant="contained"
                                            color="success"
                                            startIcon={<NewReleasesRoundedIcon />}
                                            onClick={() => {
                                                const url = new URL(window.location.href);
                                                url.searchParams.set('whatsNew', '1');
                                                window.location.assign(url.toString());
                                            }}
                                            data-testid="system-update-reload-whats-new-btn"
                                        >
                                            {(WHATS_NEW_UI_STRINGS[language] ?? WHATS_NEW_UI_STRINGS.en).viewWhatsNewAfterUpgradeBtn}
                                        </Button>
                                        <Button
                                            variant="outlined"
                                            color="success"
                                            startIcon={<RefreshRoundedIcon />}
                                            onClick={() => window.location.reload()}
                                            data-testid="system-update-reload-btn"
                                        >
                                            {copy.reloadConsoleBtn}
                                        </Button>
                                    </>
                                )}
                                {!isActivelyUpgrading && (
                                    <Button
                                        variant="outlined"
                                        onClick={() => setDialogPhase('closed')}
                                        data-testid="system-update-close-progress-btn"
                                    >
                                        {copy.closeBtn}
                                    </Button>
                                )}
                            </Stack>
                        </Stack>
                    </Box>
                )}
            </dialog>
        </Stack>
    );
}
