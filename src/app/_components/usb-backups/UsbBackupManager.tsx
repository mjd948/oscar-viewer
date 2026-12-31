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
    Tooltip,
    Typography,
} from '@mui/material';
import UsbRoundedIcon from '@mui/icons-material/UsbRounded';
import EjectRoundedIcon from '@mui/icons-material/EjectRounded';
import SyncRoundedIcon from '@mui/icons-material/SyncRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import KeyRoundedIcon from '@mui/icons-material/KeyRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import StorageRoundedIcon from '@mui/icons-material/StorageRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import { useLanguage } from '@/app/contexts/LanguageContext';
import { renderTextWithIconsAndCode } from '@/app/_components/common/PlatformIcons';
import { getEnglishLocaleBundle, useLocaleBundle } from '@/lib/i18n/localeLoader';
import { interpolateTemplate } from '@/lib/i18n/localeRegistry';
import { getIntlLocale } from '@/app/utils/LocaleUtils';
import { fetchCurrentSession, OscarSessionInfo } from '@/lib/data/oscar/AuthSessionApi';
import {
    downloadUsbBackupEscrowKey,
    fetchUsbBackupStatus,
    submitUsbBackupAction,
    UsbBackupMode,
    UsbBackupStatusResponse,
    UsbCandidateDrive,
} from '@/lib/data/oscar/UsbBackupApi';
import './UsbBackupManager.css';

interface UsbUiStrings {
    pageTitle: string;
    pageSubtitle: string;
    adminRequired: string;
    loadingProgressLabel: string;
    activeJobProgressLabel: string;
    agentInactiveWarning: string;
    statusSectionTitle: string;
    actionsSectionTitle: string;
    modeSectionTitle: string;
    setupSectionTitle: string;
    fieldGuideTitle: string;
    stateBadges: {
        ATTACHED: string;
        SAFE_TO_UNPLUG: string;
        DETACHED: string;
        UNCONFIGURED: string;
    };
    safeToUnplugBannerTitle: string;
    safeToUnplugBannerBody: string;
    detachedBannerTitle: string;
    detachedBannerBody: string;
    unconfiguredBannerBody: string;
    safelyEjectBtn: string;
    reattachSyncBtn: string;
    syncNowBtn: string;
    verifyQuickBtn: string;
    verifyDeepBtn: string;
    downloadKeyBtn: string;
    refreshDrivesBtn: string;
    watcherInactiveDisabledHint: string;
    recoveryKeyMissingHint: string;
    keyEscrowHint: string;
    keyDownloadedStatus: string;
    latestSnapshotHeading: string;
    noSnapshotYet: string;
    snapshotIdLabel: string;
    snapshotTimeLabel: string;
    postgresLsnLabel: string;
    archivePacksLabel: string;
    statePacksLabel: string;
    trackedFilesLabel: string;
    mountPathLabel: string;
    capacityLabel: string;
    modeLegend: string;
    modeContinualTitle: string;
    modeContinualDesc: string;
    modeOccasionalTitle: string;
    modeOccasionalDesc: string;
    modeDisabledTitle: string;
    modeDisabledDesc: string;
    intervalMinutesLabel: string;
    saveModeBtn: string;
    selectDriveLabel: string;
    noCandidateDrives: string;
    protectedDisksNote: string;
    filesystemLabel: string;
    fsNtfsOption: string;
    fsExt4Option: string;
    adoptWithoutFormatLabel: string;
    openFormatDialogBtn: string;
    adoptDriveBtn: string;
    dialogTitle: string;
    dialogWarningBody: (driveLabel: string, fs: string) => string;
    dialogConfirmInputLabel: string;
    dialogConfirmError: string;
    cancelBtn: string;
    confirmFormatSubmitBtn: string;
    copyBtn: string;
    copiedStatus: string;
    fieldStep1: string;
    fieldStep2: string;
    fieldStep3: string;
}

function buildUsbCopy(raw: Record<string, any>): UsbUiStrings {
    const en = getEnglishLocaleBundle().admin.usbBackup;
    const src = raw ?? en;
    const warnTpl = (src.dialogWarningBody ?? en.dialogWarningBody) as string;
    return {
        ...(en as unknown as UsbUiStrings),
        ...(src as unknown as UsbUiStrings),
        stateBadges: {
            ...en.stateBadges,
            ...(src.stateBadges ?? {}),
        },
        dialogWarningBody: (driveLabel: string, fs: string) =>
            interpolateTemplate(warnTpl, { driveLabel, fs }),
    };
}

function formatByteCount(bytes?: number): string {
    const val = Number(bytes || 0);
    if (!Number.isFinite(val) || val <= 0) return '0 B';
    if (val >= 1e12) return `${(val / 1e12).toFixed(2)} TB`;
    if (val >= 1e9) return `${(val / 1e9).toFixed(2)} GB`;
    if (val >= 1e6) return `${(val / 1e6).toFixed(1)} MB`;
    return `${Math.round(val / 1024)} KB`;
}

function CopyTokenButton({
    value,
    label,
    copiedText,
}: {
    value: string;
    label: string;
    copiedText: string;
}) {
    const [visible, setVisible] = React.useState(false);
    const [toggleNbsp, setToggleNbsp] = React.useState(false);
    const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

    React.useEffect(() => {
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, []);

    const handleCopy = async () => {
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(value);
            }
            setToggleNbsp((prev) => !prev);
            setVisible(true);
            if (timerRef.current) clearTimeout(timerRef.current);
            timerRef.current = setTimeout(() => setVisible(false), 1800);
        } catch {
            // ignore clipboard permission denial
        }
    };

    return (
        <span className="usb-copy-wrapper">
            <Button
                type="button"
                size="small"
                variant="outlined"
                onClick={handleCopy}
                startIcon={<ContentCopyRoundedIcon aria-hidden="true" fontSize="small" />}
            >
                {label}
            </Button>
            <span className="usb-copy-status" role="status" data-visible={visible ? 'true' : 'false'}>
                {visible ? (toggleNbsp ? `${copiedText}\u00A0` : copiedText) : ''}
            </span>
        </span>
    );
}

export interface UsbBackupManagerProps {
    initialSession?: OscarSessionInfo | null;
    initialStatus?: UsbBackupStatusResponse | null;
}

export default function UsbBackupManager({
    initialSession,
    initialStatus,
}: UsbBackupManagerProps = {}) {
    const { language: locale } = useLanguage();
    const bundle = useLocaleBundle(locale);
    const copy = buildUsbCopy(bundle.admin.usbBackup);
    const intlLocale = getIntlLocale(locale);

    const [session, setSession] = React.useState<OscarSessionInfo | null>(initialSession ?? null);
    const [sessionLoaded, setSessionLoaded] = React.useState<boolean>(initialSession !== undefined);
    const [status, setStatus] = React.useState<UsbBackupStatusResponse | null>(initialStatus ?? null);
    const [initialLoading, setInitialLoading] = React.useState<boolean>(initialStatus === undefined);
    const [actionSubmitting, setActionSubmitting] = React.useState<boolean>(false);
    const [banner, setBanner] = React.useState<{ severity: 'success' | 'error' | 'info'; text: string } | null>(null);

    // Mode form state
    const [selectedMode, setSelectedMode] = React.useState<'continual' | 'occasional' | 'disabled'>('continual');
    const [intervalMinutes, setIntervalMinutes] = React.useState<number>(15);
    const modeInitializedRef = React.useRef<boolean>(false);

    // Prepare-drive form state
    const [selectedDevice, setSelectedDevice] = React.useState<string>('');
    const [selectedFs, setSelectedFs] = React.useState<'ntfs' | 'ext4'>('ntfs');
    const [adoptWithoutFormat, setAdoptWithoutFormat] = React.useState<boolean>(false);

    // Native <dialog> confirmation state
    const formatDialogRef = React.useRef<HTMLDialogElement | null>(null);
    const [formatConfirmText, setFormatConfirmText] = React.useState<string>('');
    const [formatConfirmError, setFormatConfirmError] = React.useState<string>('');

    // Track last announced job transition so role="status" announces completion cleanly once
    const lastSeenJobKeyRef = React.useRef<string>('');

    const applyStatusUpdate = React.useCallback((next: UsbBackupStatusResponse) => {
        setStatus(next);
        if (!modeInitializedRef.current && next.configured && next.mode !== 'unconfigured') {
            setSelectedMode(next.mode);
            setIntervalMinutes(next.intervalMinutes || 15);
            modeInitializedRef.current = true;
        }
        if (next.candidateDrives.length > 0) {
            setSelectedDevice((prev) => {
                if (prev && next.candidateDrives.some((d) => d.device === prev)) {
                    return prev;
                }
                const preferred =
                    next.candidateDrives.find((d) => d.isConfiguredCarrier) || next.candidateDrives[0];
                return preferred.device;
            });
        } else {
            setSelectedDevice('');
        }

        const job = next.activeJob;
        if (job && job.requestId && (job.state === 'SUCCEEDED' || job.state === 'FAILED')) {
            const jobKey = `${job.requestId}:${job.state}`;
            if (lastSeenJobKeyRef.current && lastSeenJobKeyRef.current !== jobKey) {
                setBanner({
                    severity: job.state === 'SUCCEEDED' ? 'success' : 'error',
                    text: job.message || `${job.action}: ${job.state}`,
                });
            }
            lastSeenJobKeyRef.current = jobKey;
        } else if (job && job.requestId) {
            lastSeenJobKeyRef.current = `${job.requestId}:${job.state}`;
        }
    }, []);

    React.useEffect(() => {
        if (initialStatus) {
            applyStatusUpdate(initialStatus);
        }
    }, [initialStatus, applyStatusUpdate]);

    React.useEffect(() => {
        let cancelled = false;
        const controller = new AbortController();

        async function bootstrap() {
            try {
                let currentSess = initialSession;
                if (currentSess === undefined) {
                    currentSess = await fetchCurrentSession(controller.signal);
                    if (cancelled) return;
                    setSession(currentSess);
                    setSessionLoaded(true);
                }
                if (currentSess?.isAdmin && initialStatus === undefined) {
                    const st = await fetchUsbBackupStatus(controller.signal);
                    if (!cancelled) {
                        applyStatusUpdate(st);
                    }
                }
            } catch (err: any) {
                if (!cancelled && err?.name !== 'AbortError') {
                    setBanner({ severity: 'error', text: err?.message || 'Unable to load USB backup status.' });
                }
            } finally {
                if (!cancelled) {
                    setInitialLoading(false);
                }
            }
        }
        bootstrap();
        return () => {
            cancelled = true;
            controller.abort();
        };
    }, [initialSession, initialStatus, applyStatusUpdate]);

    const jobBusy =
        actionSubmitting ||
        status?.activeJob?.state === 'RUNNING' ||
        status?.activeJob?.state === 'QUEUED';

    // Poll faster while a job is running/queued, slower when idle
    React.useEffect(() => {
        if (!session?.isAdmin) return;
        const pollMs = jobBusy ? 1500 : 12000;
        const id = setInterval(async () => {
            try {
                const latest = await fetchUsbBackupStatus();
                applyStatusUpdate(latest);
            } catch {
                // ignore transient network blip during background poll
            }
        }, pollMs);
        return () => clearInterval(id);
    }, [session?.isAdmin, jobBusy, applyStatusUpdate]);

    const runAction = async (payload: Parameters<typeof submitUsbBackupAction>[0]) => {
        setActionSubmitting(true);
        setBanner(null);
        try {
            const updated = await submitUsbBackupAction(payload);
            applyStatusUpdate(updated);
            if (updated.activeJob?.state === 'SUCCEEDED' && updated.activeJob.message) {
                setBanner({ severity: 'success', text: updated.activeJob.message });
            } else if (updated.activeJob?.state === 'FAILED' && updated.activeJob.message) {
                setBanner({ severity: 'error', text: updated.activeJob.message });
            }
        } catch (err: any) {
            setBanner({ severity: 'error', text: err?.message || 'USB backup request failed.' });
        } finally {
            setActionSubmitting(false);
        }
    };

    const handleDownloadKey = async () => {
        setActionSubmitting(true);
        setBanner(null);
        try {
            const { filename, content } = await downloadUsbBackupEscrowKey();
            const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement('a');
            anchor.href = url;
            anchor.download = filename;
            document.body.appendChild(anchor);
            anchor.click();
            anchor.remove();
            URL.revokeObjectURL(url);
            setBanner({ severity: 'success', text: copy.keyDownloadedStatus });
        } catch (err: any) {
            setBanner({ severity: 'error', text: err?.message || 'Failed downloading backup key.' });
        } finally {
            setActionSubmitting(false);
        }
    };

    const handleSaveMode = async (e: React.FormEvent) => {
        e.preventDefault();
        const clampedInterval = Math.min(1440, Math.max(5, Number(intervalMinutes) || 15));
        setIntervalMinutes(clampedInterval);
        await runAction({
            action: 'set-mode',
            mode: selectedMode,
            intervalMinutes: clampedInterval,
        });
    };

    const selectedCandidate: UsbCandidateDrive | undefined = status?.candidateDrives.find(
        (d) => d.device === selectedDevice,
    );

    const openFormatDialog = () => {
        setFormatConfirmText('');
        setFormatConfirmError('');
        const dlg = formatDialogRef.current;
        if (dlg && !dlg.open) {
            dlg.showModal();
        }
    };

    const closeFormatDialog = () => {
        const dlg = formatDialogRef.current;
        if (dlg && dlg.open) {
            dlg.close();
        }
    };

    const handleFormatDialogClose = () => {
        if (formatDialogRef.current) {
            formatDialogRef.current.returnValue = '';
        }
        setFormatConfirmError('');
    };

    const validateFormatToken = (val: string): boolean => {
        if (val.trim() !== 'FORMAT') {
            setFormatConfirmError(copy.dialogConfirmError);
            return false;
        }
        setFormatConfirmError('');
        return true;
    };

    const handleConfirmFormatSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validateFormatToken(formatConfirmText) || !selectedDevice) {
            return;
        }
        closeFormatDialog();
        const initMode: 'continual' | 'occasional' =
            selectedMode === 'occasional' ? 'occasional' : 'continual';
        await runAction({
            action: 'prepare-drive',
            device: selectedDevice,
            noFormat: false,
            confirm: 'FORMAT',
            filesystem: selectedFs,
            mode: initMode,
            intervalMinutes: Math.min(1440, Math.max(5, Number(intervalMinutes) || 15)),
        });
    };

    const handleAdoptWithoutFormat = async () => {
        if (!selectedDevice) return;
        const initMode: 'continual' | 'occasional' =
            selectedMode === 'occasional' ? 'occasional' : 'continual';
        await runAction({
            action: 'prepare-drive',
            device: selectedDevice,
            noFormat: true,
            filesystem: selectedFs,
            mode: initMode,
            intervalMinutes: Math.min(1440, Math.max(5, Number(intervalMinutes) || 15)),
        });
    };

    if (sessionLoaded && !session?.isAdmin) {
        return (
            <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1080, mx: 'auto' }}>
                <Typography variant="h4" component="h1" gutterBottom sx={{
                    fontWeight: 700
                }}>
                    {copy.pageTitle}
                </Typography>
                <Alert severity="warning">{copy.adminRequired}</Alert>
            </Box>
        );
    }

    const driveState = status?.driveState || 'UNCONFIGURED';
    const stateChipColor: 'success' | 'info' | 'warning' | 'default' =
        driveState === 'ATTACHED' || driveState === 'SAFE_TO_UNPLUG'
            ? 'success'
            : driveState === 'DETACHED'
              ? 'warning'
              : 'default';

    const snap = status?.latestSnapshot;
    const formattedSnapTime = snap?.createdAt
        ? (() => {
              const dt = new Date(snap.createdAt);
              return Number.isNaN(dt.getTime()) ? snap.createdAt : dt.toLocaleString(intlLocale, { timeZone: 'UTC', timeZoneName: 'short' });
          })()
        : '';

    return (
        <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1200, mx: 'auto' }}>
            <Stack spacing={3}>
                {/* Page Header (<h1>) */}
                <Box>
                    <Stack
                        direction="row"
                        spacing={1.5}
                        sx={{
                            alignItems: "center",
                            mb: 0.75
                        }}>
                        <UsbRoundedIcon aria-hidden="true" color="primary" fontSize="large" />
                        <Typography variant="h4" component="h1" sx={{
                            fontWeight: 700
                        }}>
                            {copy.pageTitle}
                        </Typography>
                    </Stack>
                    <Typography variant="body1" sx={{
                        color: "text.secondary"
                    }}>
                        {copy.pageSubtitle}
                    </Typography>
                </Box>

                {/* Native Indeterminate <progress> while loading or running a backup job */}
                {(initialLoading || jobBusy) && (
                    <Paper variant="outlined" sx={{ p: 2 }}>
                        <Stack spacing={1}>
                            <Typography
                                component="label"
                                htmlFor="usb-job-progress"
                                variant="body2"
                                sx={{
                                    fontWeight: 600
                                }}
                            >
                                {initialLoading
                                    ? copy.loadingProgressLabel
                                    : status?.activeJob?.message || copy.activeJobProgressLabel}
                            </Typography>
                            <progress id="usb-job-progress" className="usb-native-progress" />
                        </Stack>
                    </Paper>
                )}

                {/* Polite Status / Completion Announcement */}
                <div role="status">
                    {banner && (
                        <Alert severity={banner.severity} onClose={() => setBanner(null)}>
                            {banner.text}
                        </Alert>
                    )}
                </div>

                {status && !status.agentActive && (
                    <Alert severity="warning">{renderTextWithIconsAndCode(copy.agentInactiveWarning)}</Alert>
                )}

                {/* Prominent SAFE TO UNPLUG or DETACHED Operational Banner */}
                {driveState === 'SAFE_TO_UNPLUG' && (
                    <Alert
                        severity="success"
                        icon={<CheckCircleRoundedIcon aria-hidden="true" fontSize="inherit" />}
                        sx={{ border: '2px solid', borderColor: 'success.main' }}
                    >
                        <Typography variant="subtitle1" sx={{
                            fontWeight: 700
                        }}>
                            {copy.safeToUnplugBannerTitle}
                        </Typography>
                        <Typography variant="body2">{copy.safeToUnplugBannerBody}</Typography>
                    </Alert>
                )}

                {driveState === 'DETACHED' && (
                    <Alert severity="info">
                        <Typography variant="subtitle1" sx={{
                            fontWeight: 700
                        }}>
                            {copy.detachedBannerTitle}
                        </Typography>
                        <Typography variant="body2">{copy.detachedBannerBody}</Typography>
                    </Alert>
                )}

                {driveState === 'UNCONFIGURED' && !initialLoading && (
                    <Alert severity="info">{copy.unconfiguredBannerBody}</Alert>
                )}

                {/* Section 1: Live Drive & Snapshot Status (<h2>) */}
                <Card variant="outlined">
                    <CardContent>
                        <Stack
                            direction={{ xs: 'column', sm: 'row' }}
                            spacing={1.5}
                            sx={{
                                justifyContent: "space-between",
                                alignItems: { xs: 'flex-start', sm: 'center' },
                                mb: 2
                            }}>
                            <Typography variant="h6" component="h2" sx={{
                                fontWeight: 700
                            }}>
                                {copy.statusSectionTitle}
                            </Typography>
                            <Stack direction="row" spacing={1} useFlexGap sx={{
                                flexWrap: "wrap"
                            }}>
                                <Chip
                                    color={stateChipColor}
                                    label={copy.stateBadges[driveState]}
                                    sx={{ fontWeight: 700 }}
                                />
                                {status?.configured && (
                                    <Chip
                                        variant="outlined"
                                        color={status.mode === 'continual' ? 'primary' : 'default'}
                                        label={
                                            status.mode === 'continual'
                                                ? `CONTINUAL (${status.intervalMinutes}m)`
                                                : status.mode.toUpperCase()
                                        }
                                    />
                                )}
                            </Stack>
                        </Stack>

                        <Grid container spacing={2.5}>
                            <Grid
                                size={{
                                    xs: 12,
                                    md: 5
                                }}>
                                <Stack spacing={1.25}>
                                    <Typography variant="subtitle2" sx={{
                                        color: "text.secondary"
                                    }}>
                                        {copy.mountPathLabel}
                                    </Typography>
                                    <Stack
                                        direction="row"
                                        spacing={1}
                                        sx={{
                                            alignItems: "center",
                                            flexWrap: "wrap"
                                        }}>
                                        <Typography
                                            variant="body1"
                                            sx={{
                                                fontFamily: "monospace",
                                                fontWeight: 600
                                            }}>
                                            {status?.mountPath || '—'}
                                        </Typography>
                                        {status?.mountPath && (
                                            <CopyTokenButton
                                                value={status.mountPath}
                                                label={copy.copyBtn}
                                                copiedText={copy.copiedStatus}
                                            />
                                        )}
                                    </Stack>

                                    {driveState === 'ATTACHED' && (status?.driveTotalBytes || 0) > 0 && (
                                        <Box sx={{ pt: 0.5 }}>
                                            <Typography variant="subtitle2" sx={{
                                                color: "text.secondary"
                                            }}>
                                                {copy.capacityLabel}
                                            </Typography>
                                            <Typography variant="body2" sx={{
                                                fontWeight: 600
                                            }}>
                                                {formatByteCount(status?.backupUsedBytes)} used ·{' '}
                                                {formatByteCount(status?.driveFreeBytes)} free of{' '}
                                                {formatByteCount(status?.driveTotalBytes)} (
                                                {(status?.filesystem || 'ntfs').toUpperCase()})
                                            </Typography>
                                        </Box>
                                    )}
                                </Stack>
                            </Grid>

                            <Grid
                                size={{
                                    xs: 12,
                                    md: 7
                                }}>
                                <Typography variant="subtitle2" gutterBottom sx={{
                                    color: "text.secondary"
                                }}>
                                    {copy.latestSnapshotHeading}
                                </Typography>
                                {snap ? (
                                    <Stack spacing={1}>
                                        <Stack
                                            direction="row"
                                            spacing={1}
                                            sx={{
                                                alignItems: "center",
                                                flexWrap: "wrap"
                                            }}>
                                            <Typography variant="body2" sx={{
                                                color: "text.secondary"
                                            }}>
                                                {copy.snapshotIdLabel}:
                                            </Typography>
                                            <Typography
                                                variant="body2"
                                                sx={{
                                                    fontFamily: "monospace",
                                                    fontWeight: 700
                                                }}>
                                                {snap.snapshotId}
                                            </Typography>
                                            <CopyTokenButton
                                                value={snap.snapshotId}
                                                label={copy.copyBtn}
                                                copiedText={copy.copiedStatus}
                                            />
                                        </Stack>
                                        <Grid container spacing={1.5}>
                                            <Grid
                                                size={{
                                                    xs: 6,
                                                    sm: 4
                                                }}>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        color: "text.secondary",
                                                        display: "block"
                                                    }}>
                                                    {copy.snapshotTimeLabel}
                                                </Typography>
                                                <Typography variant="body2" sx={{
                                                    fontWeight: 600
                                                }}>
                                                    {formattedSnapTime}
                                                </Typography>
                                            </Grid>
                                            <Grid
                                                size={{
                                                    xs: 6,
                                                    sm: 4
                                                }}>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        color: "text.secondary",
                                                        display: "block"
                                                    }}>
                                                    {copy.postgresLsnLabel}
                                                </Typography>
                                                <Typography
                                                    variant="body2"
                                                    sx={{
                                                        fontFamily: "monospace",
                                                        fontWeight: 600
                                                    }}>
                                                    {snap.postgresLsn}
                                                </Typography>
                                            </Grid>
                                            <Grid
                                                size={{
                                                    xs: 4,
                                                    sm: 4
                                                }}>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        color: "text.secondary",
                                                        display: "block"
                                                    }}>
                                                    {copy.archivePacksLabel}
                                                </Typography>
                                                <Typography variant="body2" sx={{
                                                    fontWeight: 600
                                                }}>
                                                    {snap.archivePackCount}
                                                </Typography>
                                            </Grid>
                                            <Grid
                                                size={{
                                                    xs: 4,
                                                    sm: 4
                                                }}>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        color: "text.secondary",
                                                        display: "block"
                                                    }}>
                                                    {copy.statePacksLabel}
                                                </Typography>
                                                <Typography variant="body2" sx={{
                                                    fontWeight: 600
                                                }}>
                                                    {snap.statePackCount}
                                                </Typography>
                                            </Grid>
                                            <Grid
                                                size={{
                                                    xs: 4,
                                                    sm: 8
                                                }}>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        color: "text.secondary",
                                                        display: "block"
                                                    }}>
                                                    {copy.trackedFilesLabel}
                                                </Typography>
                                                <Typography variant="body2" sx={{
                                                    fontWeight: 600
                                                }}>
                                                    {snap.immutableStateFileCount.toLocaleString(intlLocale)}
                                                </Typography>
                                            </Grid>
                                        </Grid>
                                    </Stack>
                                ) : (
                                    <Typography variant="body2" sx={{
                                        color: "text.secondary"
                                    }}>
                                        {copy.noSnapshotYet}
                                    </Typography>
                                )}
                            </Grid>
                        </Grid>
                    </CardContent>
                </Card>

                {/* Section 2: 1-Click Field Offload & Verification Actions (<h2>) */}
                <Card variant="outlined">
                    <CardContent>
                        <Typography variant="h6" component="h2" gutterBottom sx={{
                            fontWeight: 700
                        }}>
                            {copy.actionsSectionTitle}
                        </Typography>
                        <Stack
                            direction="row"
                            spacing={1.5}
                            useFlexGap
                            sx={{
                                flexWrap: "wrap",
                                mt: 1.5
                            }}>
                            <Button
                                type="button"
                                variant="contained"
                                color="warning"
                                disabled={!status?.agentActive || !status?.configured || driveState !== 'ATTACHED' || jobBusy}
                                startIcon={<EjectRoundedIcon aria-hidden="true" />}
                                onClick={() => runAction({ action: 'eject', noSync: false })}
                            >
                                {copy.safelyEjectBtn}
                            </Button>

                            <Button
                                type="button"
                                variant="contained"
                                color="success"
                                disabled={
                                    !status?.agentActive ||
                                    !status?.configured ||
                                    driveState === 'ATTACHED' ||
                                    jobBusy
                                }
                                startIcon={<UsbRoundedIcon aria-hidden="true" />}
                                onClick={() => runAction({ action: 'attach' })}
                            >
                                {copy.reattachSyncBtn}
                            </Button>

                            <Button
                                type="button"
                                variant="contained"
                                color="primary"
                                disabled={!status?.agentActive || !status?.configured || driveState !== 'ATTACHED' || jobBusy}
                                startIcon={<SyncRoundedIcon aria-hidden="true" />}
                                onClick={() => runAction({ action: 'sync', quiesce: false })}
                            >
                                {copy.syncNowBtn}
                            </Button>

                            <Button
                                type="button"
                                variant="outlined"
                                disabled={!status?.agentActive || !status?.configured || driveState !== 'ATTACHED' || jobBusy}
                                startIcon={<VerifiedUserRoundedIcon aria-hidden="true" />}
                                onClick={() => runAction({ action: 'verify', deep: false })}
                            >
                                {copy.verifyQuickBtn}
                            </Button>

                            <Button
                                type="button"
                                variant="outlined"
                                disabled={!status?.agentActive || !status?.configured || driveState !== 'ATTACHED' || jobBusy}
                                startIcon={<VerifiedUserRoundedIcon aria-hidden="true" />}
                                onClick={() => runAction({ action: 'verify', deep: true })}
                            >
                                {copy.verifyDeepBtn}
                            </Button>

                            <Tooltip
                                title={
                                    !status?.agentActive
                                        ? (copy.watcherInactiveDisabledHint || 'Host USB backup watcher is not active')
                                        : ''
                                }
                            >
                                <span style={{ display: 'inline-flex' }}>
                                    <Button
                                        type="button"
                                        variant="outlined"
                                        disabled={!status?.agentActive || jobBusy}
                                        startIcon={<RefreshRoundedIcon aria-hidden="true" />}
                                        onClick={() => runAction({ action: 'refresh-status' })}
                                        data-testid="usb-rescan-ports-btn"
                                    >
                                        {copy.refreshDrivesBtn}
                                    </Button>
                                </span>
                            </Tooltip>
                        </Stack>

                        <Divider sx={{ my: 2.25 }} />

                        <Stack
                            direction={{ xs: 'column', md: 'row' }}
                            spacing={1.5}
                            sx={{
                                alignItems: { xs: 'flex-start', md: 'center' },
                                justifyContent: "space-between"
                            }}>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>
                                {copy.keyEscrowHint}
                            </Typography>
                            <Tooltip
                                title={
                                    !status?.agentActive
                                        ? (copy.watcherInactiveDisabledHint || 'Host USB backup watcher is not active')
                                        : !status?.backupKeyPresent
                                            ? (copy.recoveryKeyMissingHint || 'No off-site recovery key present yet')
                                            : ''
                                }
                            >
                                <span style={{ display: 'inline-flex' }}>
                                    <Button
                                        type="button"
                                        variant="outlined"
                                        color="secondary"
                                        disabled={!status?.agentActive || !status?.backupKeyPresent || jobBusy}
                                        startIcon={<KeyRoundedIcon aria-hidden="true" />}
                                        onClick={handleDownloadKey}
                                        data-testid="usb-download-key-btn"
                                    >
                                        {copy.downloadKeyBtn}
                                    </Button>
                                </span>
                            </Tooltip>
                        </Stack>
                    </CardContent>
                </Card>

                {/* Section 3: Backup Mode & Interval Switcher (<fieldset> + visible radio buttons + explicit submit) */}
                <Card variant="outlined">
                    <CardContent>
                        <Typography variant="h6" component="h2" gutterBottom sx={{
                            fontWeight: 700
                        }}>
                            {copy.modeSectionTitle}
                        </Typography>
                        <Box component="form" onSubmit={handleSaveMode} sx={{ mt: 1.5 }}>
                            <fieldset className="usb-mode-fieldset" disabled={!status?.agentActive || !status?.configured || jobBusy}>
                                <legend>{copy.modeLegend}</legend>
                                <Stack spacing={1.25}>
                                    <label className="usb-radio-card" htmlFor="usb-mode-continual">
                                        <input
                                            id="usb-mode-continual"
                                            type="radio"
                                            name="usbBackupMode"
                                            value="continual"
                                            checked={selectedMode === 'continual'}
                                            onChange={() => setSelectedMode('continual')}
                                        />
                                        <Box>
                                            <Typography variant="subtitle2" sx={{
                                                fontWeight: 700
                                            }}>
                                                {copy.modeContinualTitle}
                                            </Typography>
                                            <Typography variant="body2" sx={{
                                                color: "text.secondary"
                                            }}>
                                                {copy.modeContinualDesc}
                                            </Typography>
                                        </Box>
                                    </label>

                                    <label className="usb-radio-card" htmlFor="usb-mode-occasional">
                                        <input
                                            id="usb-mode-occasional"
                                            type="radio"
                                            name="usbBackupMode"
                                            value="occasional"
                                            checked={selectedMode === 'occasional'}
                                            onChange={() => setSelectedMode('occasional')}
                                        />
                                        <Box>
                                            <Typography variant="subtitle2" sx={{
                                                fontWeight: 700
                                            }}>
                                                {copy.modeOccasionalTitle}
                                            </Typography>
                                            <Typography variant="body2" sx={{
                                                color: "text.secondary"
                                            }}>
                                                {copy.modeOccasionalDesc}
                                            </Typography>
                                        </Box>
                                    </label>

                                    <label className="usb-radio-card" htmlFor="usb-mode-disabled">
                                        <input
                                            id="usb-mode-disabled"
                                            type="radio"
                                            name="usbBackupMode"
                                            value="disabled"
                                            checked={selectedMode === 'disabled'}
                                            onChange={() => setSelectedMode('disabled')}
                                        />
                                        <Box>
                                            <Typography variant="subtitle2" sx={{
                                                fontWeight: 700
                                            }}>
                                                {copy.modeDisabledTitle}
                                            </Typography>
                                            <Typography variant="body2" sx={{
                                                color: "text.secondary"
                                            }}>
                                                {copy.modeDisabledDesc}
                                            </Typography>
                                        </Box>
                                    </label>

                                    {selectedMode === 'continual' && (
                                        <Box sx={{ pt: 0.75, maxWidth: 320 }}>
                                            <Typography
                                                component="label"
                                                htmlFor="usb-interval-minutes"
                                                variant="body2"
                                                sx={{
                                                    fontWeight: 600,
                                                    display: "block",
                                                    mb: 0.5
                                                }}>
                                                {copy.intervalMinutesLabel}
                                            </Typography>
                                            <select
                                                id="usb-interval-minutes"
                                                value={String(intervalMinutes)}
                                                onChange={(e) => setIntervalMinutes(Number(e.target.value))}
                                                style={{
                                                    width: '100%',
                                                    padding: '0.55rem 0.75rem',
                                                    borderRadius: 8,
                                                    border: '1px solid rgba(148, 163, 184, 0.6)',
                                                    fontSize: '0.95rem',
                                                    background: 'transparent',
                                                    color: 'inherit',
                                                }}
                                            >
                                                <option value="5">Every 5 minutes</option>
                                                <option value="15">Every 15 minutes (Default)</option>
                                                <option value="30">Every 30 minutes</option>
                                                <option value="60">Every 60 minutes</option>
                                                <option value="180">Every 3 hours</option>
                                                <option value="360">Every 6 hours</option>
                                                <option value="720">Every 12 hours</option>
                                                <option value="1440">Every 24 hours</option>
                                            </select>
                                        </Box>
                                    )}

                                    <Box sx={{ pt: 0.75 }}>
                                        <Button
                                            type="submit"
                                            variant="contained"
                                            disabled={!status?.configured || jobBusy}
                                        >
                                            {copy.saveModeBtn}
                                        </Button>
                                    </Box>
                                </Stack>
                            </fieldset>
                        </Box>
                    </CardContent>
                </Card>

                {/* Section 4: Initialize or Switch External USB NVMe SSD (<h2>) */}
                <Card variant="outlined">
                    <CardContent>
                        <Stack
                            direction="row"
                            spacing={1}
                            sx={{
                                alignItems: "center",
                                mb: 1
                            }}>
                            <StorageRoundedIcon aria-hidden="true" color="primary" />
                            <Typography variant="h6" component="h2" sx={{
                                fontWeight: 700
                            }}>
                                {copy.setupSectionTitle}
                            </Typography>
                        </Stack>
                        <Typography
                            variant="body2"
                            sx={{
                                color: "text.secondary",
                                mb: 2
                            }}>
                            {copy.protectedDisksNote}
                        </Typography>

                        {(status?.candidateDrives.length || 0) === 0 ? (
                            <Alert severity={status?.agentActive ? "warning" : "info"} sx={{ mb: 1 }}>
                                {status?.agentActive
                                    ? copy.noCandidateDrives
                                    : (copy.watcherInactiveDisabledHint || 'Host USB backup watcher is not active.')}
                            </Alert>
                        ) : (
                            <Stack spacing={2}>
                                <Box sx={{ maxWidth: 640 }}>
                                    <Typography
                                        component="label"
                                        htmlFor="usb-candidate-drive-select"
                                        variant="body2"
                                        sx={{
                                            fontWeight: 600,
                                            display: "block",
                                            mb: 0.5
                                        }}>
                                        {copy.selectDriveLabel}
                                    </Typography>
                                    <select
                                        id="usb-candidate-drive-select"
                                        value={selectedDevice}
                                        disabled={jobBusy}
                                        onChange={(e) => setSelectedDevice(e.target.value)}
                                        style={{
                                            width: '100%',
                                            padding: '0.6rem 0.75rem',
                                            borderRadius: 8,
                                            border: '1px solid rgba(148, 163, 184, 0.6)',
                                            fontSize: '0.95rem',
                                            background: 'transparent',
                                            color: 'inherit',
                                        }}
                                    >
                                        {status?.candidateDrives.map((d) => (
                                            <option key={d.device} value={d.device}>
                                                {d.model} ({d.device} — {d.sizeHuman}
                                                {d.fstype ? `, ${d.fstype.toUpperCase()}` : ''}
                                                {d.label ? ` "${d.label}"` : ''}
                                                {d.isConfiguredCarrier ? ' — Active Carrier' : ''})
                                            </option>
                                        ))}
                                    </select>
                                </Box>

                                {status?.hostPlatform !== 'windows' && !adoptWithoutFormat && (
                                    <Box sx={{ maxWidth: 640 }}>
                                        <Typography
                                            component="label"
                                            htmlFor="usb-filesystem-select"
                                            variant="body2"
                                            sx={{
                                                fontWeight: 600,
                                                display: "block",
                                                mb: 0.5
                                            }}>
                                            {copy.filesystemLabel}
                                        </Typography>
                                        <select
                                            id="usb-filesystem-select"
                                            value={selectedFs}
                                            disabled={jobBusy}
                                            onChange={(e) => setSelectedFs(e.target.value as 'ntfs' | 'ext4')}
                                            style={{
                                                width: '100%',
                                                padding: '0.6rem 0.75rem',
                                                borderRadius: 8,
                                                border: '1px solid rgba(148, 163, 184, 0.6)',
                                                fontSize: '0.95rem',
                                                background: 'transparent',
                                                color: 'inherit',
                                            }}
                                        >
                                            <option value="ntfs">{copy.fsNtfsOption}</option>
                                            <option value="ext4">{copy.fsExt4Option}</option>
                                        </select>
                                    </Box>
                                )}

                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            checked={adoptWithoutFormat}
                                            disabled={jobBusy}
                                            onChange={(_e, checked) => setAdoptWithoutFormat(checked)}
                                        />
                                    }
                                    label={copy.adoptWithoutFormatLabel}
                                />

                                <Box>
                                    {adoptWithoutFormat ? (
                                        <Tooltip
                                            title={
                                                !status?.agentActive
                                                    ? (copy.watcherInactiveDisabledHint || 'Host USB backup watcher is not active')
                                                    : ''
                                            }
                                        >
                                            <span style={{ display: 'inline-flex' }}>
                                                <Button
                                                    type="button"
                                                    variant="contained"
                                                    disabled={!status?.agentActive || !selectedDevice || jobBusy}
                                                    onClick={handleAdoptWithoutFormat}
                                                >
                                                    {copy.adoptDriveBtn}
                                                </Button>
                                            </span>
                                        </Tooltip>
                                    ) : (
                                        <Tooltip
                                            title={
                                                !status?.agentActive
                                                    ? (copy.watcherInactiveDisabledHint || 'Host USB backup watcher is not active')
                                                    : ''
                                            }
                                        >
                                            <span style={{ display: 'inline-flex' }}>
                                                <Button
                                                    type="button"
                                                    variant="contained"
                                                    color="error"
                                                    disabled={!status?.agentActive || !selectedDevice || jobBusy}
                                                    onClick={openFormatDialog}
                                                >
                                                    {copy.openFormatDialogBtn}
                                                </Button>
                                            </span>
                                        </Tooltip>
                                    )}
                                </Box>
                            </Stack>
                        )}
                    </CardContent>
                </Card>

                {/* Section 5: Quick Visiting Data Admin Field Offload Steps (<h2>) */}
                <Card variant="outlined">
                    <CardContent>
                        <Typography variant="h6" component="h2" gutterBottom sx={{
                            fontWeight: 700
                        }}>
                            {copy.fieldGuideTitle}
                        </Typography>
                        <Stack spacing={0.75}>
                            <Typography variant="body2">{copy.fieldStep1}</Typography>
                            <Typography variant="body2">{copy.fieldStep2}</Typography>
                            <Typography variant="body2">{copy.fieldStep3}</Typography>
                        </Stack>
                    </CardContent>
                </Card>
            </Stack>

            {/* Native Modal <dialog> for Destructive Format Confirmation */}
            <dialog
                ref={formatDialogRef}
                aria-labelledby="usb-format-dialog-title"
                className="usb-native-dialog"
                onClose={handleFormatDialogClose}
            >
                <Box component="form" onSubmit={handleConfirmFormatSubmit} sx={{ p: 3 }}>
                    <Stack spacing={2}>
                        <Typography id="usb-format-dialog-title" variant="h6" component="h2" sx={{
                            fontWeight: 700
                        }}>
                            {copy.dialogTitle}
                        </Typography>
                        <Alert severity="warning">
                            {copy.dialogWarningBody(
                                selectedCandidate
                                    ? `${selectedCandidate.model} (${selectedCandidate.device}, ${selectedCandidate.sizeHuman})`
                                    : selectedDevice,
                                selectedFs,
                            )}
                        </Alert>
                        <Box>
                            <Typography
                                component="label"
                                htmlFor="usb-format-confirm-input"
                                variant="body2"
                                sx={{
                                    fontWeight: 600,
                                    display: "block",
                                    mb: 0.5
                                }}>
                                {copy.dialogConfirmInputLabel}
                            </Typography>
                            <input
                                id="usb-format-confirm-input"
                                type="text"
                                value={formatConfirmText}
                                autoCorrect="off"
                                autoCapitalize="none"
                                spellCheck={false}
                                autoComplete="off"
                                aria-invalid={formatConfirmError ? 'true' : 'false'}
                                aria-describedby={formatConfirmError ? 'usb-format-confirm-error' : undefined}
                                onChange={(e) => {
                                    setFormatConfirmText(e.target.value);
                                    if (formatConfirmError) {
                                        setFormatConfirmError('');
                                    }
                                }}
                                onBlur={(e) => {
                                    if (e.target.value.trim().length > 0) {
                                        validateFormatToken(e.target.value);
                                    }
                                }}
                                style={{
                                    width: '100%',
                                    padding: '0.6rem 0.75rem',
                                    borderRadius: 8,
                                    border: formatConfirmError
                                        ? '2px solid #d32f2f'
                                        : '1px solid rgba(148, 163, 184, 0.7)',
                                    fontFamily: 'monospace',
                                    fontSize: '1rem',
                                    background: 'transparent',
                                    color: 'inherit',
                                }}
                            />
                            {formatConfirmError && (
                                <Typography
                                    id="usb-format-confirm-error"
                                    variant="caption"
                                    color="error"
                                    sx={{
                                        display: "block",
                                        mt: 0.5
                                    }}>
                                    {formatConfirmError}
                                </Typography>
                            )}
                        </Box>
                        <Stack
                            direction="row"
                            spacing={1.5}
                            sx={{
                                justifyContent: "flex-end",
                                pt: 1
                            }}>
                            <Button type="button" variant="outlined" autoFocus onClick={closeFormatDialog}>
                                {copy.cancelBtn}
                            </Button>
                            <Button type="submit" variant="contained" color="error">
                                {copy.confirmFormatSubmitBtn}
                            </Button>
                        </Stack>
                    </Stack>
                </Box>
            </dialog>
        </Box>
    );
}
