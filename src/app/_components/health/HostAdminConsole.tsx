"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import {
    Alert,
    AlertTitle,
    Button,
    Paper,
    Stack,
    TextField,
    Typography,
    useTheme,
} from '@mui/material';
import ShieldRoundedIcon from '@mui/icons-material/ShieldRounded';
import { useLanguage } from '@/app/contexts/LanguageContext';
import { getIntlLocale } from '@/app/utils/LocaleUtils';
import {
    fetchGatewayTlsStatusSafe,
    type GatewayTlsStatus,
} from '@/lib/data/oscar/GatewayTlsApi';
import type { UpsPowerStatus } from '@/lib/data/oscar/UpsStatusApi';
import type { HostHealthSnapshot } from '@/lib/data/oscar/SubsystemDiagnosticsApi';
import {
    cancelHostAdminAction,
    fetchHostAdminStatus,
    HostAdminApiError,
    type HostAdminStatus,
    type HostAdminTaskResult,
    submitAndPollHostAdminAction,
} from '@/lib/data/oscar/HostAdminApi';
import {
    ALL_HOST_ADMIN_SECTIONS,
    type HostAdminRunningTask,
    type HostAdminSectionId,
    type PendingConfirmRequest,
} from '@/app/_components/health/host-admin/hostAdminShared';
import HostAdminStatusHeader from '@/app/_components/health/host-admin/HostAdminStatusHeader';
import HostAdminUpsCard from '@/app/_components/health/host-admin/HostAdminUpsCard';
import HostAdminTlsCard from '@/app/_components/health/host-admin/HostAdminTlsCard';
import HostAdminArchiveCard from '@/app/_components/health/host-admin/HostAdminArchiveCard';
import HostAdminSystemLogsCard from '@/app/_components/health/host-admin/HostAdminSystemLogsCard';
import HostAdminDiscoveryCard from '@/app/_components/health/host-admin/HostAdminDiscoveryCard';
import HostAdminRemoteAccessCard from '@/app/_components/health/host-admin/HostAdminRemoteAccessCard';
import HostAdminRecentTasksStrip from '@/app/_components/health/host-admin/HostAdminRecentTasksStrip';
import { AdminCautionBanner } from '@/app/_components/admin/AdminDangerZone';
import '@/app/_components/admin/AdminWorkspace.css';
import './HostAdminConsole.css';

export type { HostAdminSectionId };

export interface HostAdminConsoleProps {
    gatewayTlsStatus?: GatewayTlsStatus | null;
    upsStatus?: UpsPowerStatus | null;
    hostSnapshot?: HostHealthSnapshot | null;
    onTlsRefreshed?: () => void;
    onUpsUpdated?: () => void;
    defaultExpandedSections?: HostAdminSectionId[];
}

export default function HostAdminConsole({
    gatewayTlsStatus: controlledTlsStatus,
    upsStatus,
    hostSnapshot,
    onTlsRefreshed,
    onUpsUpdated,
    defaultExpandedSections = ['ups'],
}: HostAdminConsoleProps) {
    const { language, t } = useLanguage();
    const intlLocale = getIntlLocale(language);
    const theme = useTheme();
    const idPrefix = React.useId();

    // Bridge status & task state
    const [status, setStatus] = React.useState<HostAdminStatus | null>(null);
    const [statusLoading, setStatusLoading] = React.useState<boolean>(true);
    const [statusUnavailable, setStatusUnavailable] = React.useState<boolean>(false);
    const [localTlsStatus, setLocalTlsStatus] = React.useState<GatewayTlsStatus | null>(null);
    const effectiveTlsStatus = controlledTlsStatus !== undefined ? controlledTlsStatus : localTlsStatus;

    const [runningTask, setRunningTask] = React.useState<HostAdminRunningTask | null>(null);
    const [resultsByAction, setResultsByAction] = React.useState<Record<string, HostAdminTaskResult>>({});
    const [globalError, setGlobalError] = React.useState<string | null>(null);
    const [globalNotice, setGlobalNotice] = React.useState<string | null>(null);
    const [copiedBanner, setCopiedBanner] = React.useState<string | null>(null);

    const [expandedMap, setExpandedMap] = React.useState<Record<HostAdminSectionId, boolean>>(() => ({
        ups: defaultExpandedSections.includes('ups'),
        tls: defaultExpandedSections.includes('tls'),
        archive: defaultExpandedSections.includes('archive'),
        host: defaultExpandedSections.includes('host'),
        discover: defaultExpandedSections.includes('discover'),
        remote: defaultExpandedSections.includes('remote'),
    }));

    // Dialog refs & state
    const confirmDialogRef = React.useRef<HTMLDialogElement | null>(null);
    const pendingConfirmRef = React.useRef<PendingConfirmRequest | null>(null);
    const [pendingConfirm, setPendingConfirm] = React.useState<PendingConfirmRequest | null>(null);
    const [confirmTextInput, setConfirmTextInput] = React.useState<string>('');
    const [cancelPending, setCancelPending] = React.useState<boolean>(false);
    const activePollAbortRef = React.useRef<AbortController | null>(null);

    const loadStatus = React.useCallback(async (signal?: AbortSignal) => {
        setStatusLoading(true);
        try {
            const next = await fetchHostAdminStatus({ signal });
            if (signal?.aborted) return;
            setStatus(next);
            setStatusUnavailable(false);
        } catch (err: unknown) {
            if (signal?.aborted || (err as { name?: string })?.name === 'AbortError') return;
            setStatus(null);
            setStatusUnavailable(true);
            if (err instanceof HostAdminApiError && err.code === 'FORBIDDEN') {
                setGlobalError(t('hostAdminErrForbidden'));
            }
        } finally {
            if (!signal?.aborted) {
                setStatusLoading(false);
            }
        }
    }, [t]);

    React.useEffect(() => {
        const controller = new AbortController();
        void loadStatus(controller.signal);
        return () => {
            controller.abort();
            activePollAbortRef.current?.abort();
        };
    }, [loadStatus]);

    // Load TLS metadata only when mounted standalone without a controlled gatewayTlsStatus prop
    React.useEffect(() => {
        if (controlledTlsStatus !== undefined) return;
        const controller = new AbortController();
        void fetchGatewayTlsStatusSafe({ signal: controller.signal }).then((payload) => {
            if (!controller.signal.aborted) {
                setLocalTlsStatus(payload);
            }
        });
        return () => controller.abort();
    }, [controlledTlsStatus]);

    const agentOnline = Boolean(status && status.agentActive && !statusUnavailable);
    const isTaskInFlight = Boolean(runningTask);
    const actionsDisabled = !agentOnline || isTaskInFlight;

    const runAction = React.useCallback(
        async (action: string, params: Record<string, unknown> = {}): Promise<HostAdminTaskResult | null> => {
            setGlobalError(null);
            setGlobalNotice(null);
            activePollAbortRef.current?.abort();
            const controller = new AbortController();
            activePollAbortRef.current = controller;
            setRunningTask({ action, state: 'QUEUED' });

            try {
                const finalResult = await submitAndPollHostAdminAction(action, params, {
                    signal: controller.signal,
                    onAccepted: (accepted) => {
                        setRunningTask({
                            action: accepted.action || action,
                            requestId: accepted.requestId,
                            state: accepted.state || 'QUEUED',
                        });
                    },
                    onProgress: (progress) => {
                        setRunningTask({
                            action: progress.action || action,
                            requestId: progress.requestId,
                            state: progress.state,
                            cancellable: progress.cancellable,
                            summary: progress.summary,
                        });
                    },
                });
                if (controller.signal.aborted) return null;

                setResultsByAction((prev) => ({ ...prev, [action]: finalResult }));
                if (finalResult.state === 'SUCCEEDED') {
                    setGlobalNotice(t('hostAdminTaskSucceeded', { action }));
                } else if (finalResult.state === 'CANCELLED') {
                    setGlobalNotice(t('hostAdminTaskCancelled', { action }));
                } else {
                    setGlobalError(
                        t('hostAdminTaskFailed', {
                            action,
                            code: finalResult.exitCode ?? -1,
                        })
                    );
                }

                void loadStatus();
                if (action === 'tls-refresh' && finalResult.state === 'SUCCEEDED') {
                    onTlsRefreshed?.();
                    if (controlledTlsStatus === undefined) {
                        void fetchGatewayTlsStatusSafe().then((tls) => setLocalTlsStatus(tls));
                    }
                }
                if (action.startsWith('ups-') && finalResult.state === 'SUCCEEDED') {
                    onUpsUpdated?.();
                }
                return finalResult;
            } catch (err: unknown) {
                if (err instanceof HostAdminApiError) {
                    if (err.code === 'ABORTED') return null;
                    if (err.code === 'BUSY') {
                        setGlobalError(t('hostAdminErrBusy'));
                    } else if (err.code === 'FORBIDDEN') {
                        setGlobalError(t('hostAdminErrForbidden'));
                    } else if (err.code === 'UNAVAILABLE') {
                        setGlobalError(t('hostAdminErrUnavailable'));
                    } else {
                        setGlobalError(t('hostAdminErrGeneric', { error: err.message }));
                    }
                } else if ((err as { name?: string })?.name !== 'AbortError') {
                    setGlobalError(
                        t('hostAdminErrGeneric', {
                            error: (err as Error)?.message || 'HTTP error',
                        })
                    );
                }
                return null;
            } finally {
                if (activePollAbortRef.current === controller) {
                    activePollAbortRef.current = null;
                    setRunningTask(null);
                }
            }
        },
        [controlledTlsStatus, loadStatus, onTlsRefreshed, onUpsUpdated, t]
    );

    const handleCancelRunningTask = React.useCallback(async () => {
        if (!runningTask?.requestId || cancelPending) return;
        setCancelPending(true);
        try {
            await cancelHostAdminAction(runningTask.requestId);
            setGlobalNotice(t('hostAdminCancelRequestedNotice'));
        } catch (err: unknown) {
            setGlobalError(
                t('hostAdminErrGeneric', {
                    error: (err as Error)?.message || 'Cancel request failed',
                })
            );
        } finally {
            setCancelPending(false);
        }
    }, [cancelPending, runningTask?.requestId, t]);

    const openConfirm = (req: PendingConfirmRequest) => {
        pendingConfirmRef.current = req;
        setPendingConfirm(req);
        setConfirmTextInput('');
        const dlg = confirmDialogRef.current;
        if (dlg && typeof dlg.showModal === 'function' && !dlg.open) {
            dlg.returnValue = '';
            dlg.showModal();
        }
    };

    const handleConfirmDialogClose = async () => {
        const dlg = confirmDialogRef.current;
        const choice = dlg?.returnValue || '';
        if (dlg) {
            dlg.returnValue = '';
        }
        const pending = pendingConfirmRef.current;
        pendingConfirmRef.current = null;
        setPendingConfirm(null);
        setConfirmTextInput('');
        if (choice !== 'confirm' || !pending) return;
        await pending.onConfirm();
    };

    const copyText = async (text: string) => {
        if (!text) return;
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(text);
                setCopiedBanner(t('hostAdminCopiedFeedback'));
                window.setTimeout(() => setCopiedBanner(null), 2500);
            }
        } catch {
            // Clipboard permission unavailable
        }
    };

    const toggleSection = (sec: HostAdminSectionId) => {
        setExpandedMap((prev) => ({ ...prev, [sec]: !prev[sec] }));
    };

    const allExpanded = ALL_HOST_ADMIN_SECTIONS.every((s) => expandedMap[s]);
    const handleToggleExpandAll = () => {
        const nextVal = !allExpanded;
        setExpandedMap({
            ups: nextVal,
            tls: nextVal,
            archive: nextVal,
            host: nextVal,
            discover: nextVal,
            remote: nextVal,
        });
    };

    // Derived views (preserving exact action-result precedence)
    const upsResult =
        resultsByAction['ups-dry-run']
        ?? resultsByAction['ups-configure']
        ?? resultsByAction['ups-status']
        ?? resultsByAction['ups-disable'];
    const tlsRefreshResult = resultsByAction['tls-refresh'];
    const archiveStatusResult = resultsByAction['archive-status'];
    const archiveVerifyResult = resultsByAction['archive-verify'];
    const archiveHoldListResult = resultsByAction['archive-hold-list'];
    const archiveHoldCreateResult = resultsByAction['archive-hold-create'];
    const archiveHoldReleaseResult = resultsByAction['archive-hold-release'];
    const hostCheckResult = resultsByAction['host-check'];
    const hostHealthResult = resultsByAction['host-health-refresh'];
    const wslVhdxCompactResult = resultsByAction['wsl-vhdx-compact'];
    const osPatchCheckResult = resultsByAction['os-patch-check'];
    const osPatchApplyResult = resultsByAction['os-patch-apply'];
    const osPatchManifestResult = resultsByAction['os-patch-export-manifest'];
    const logsResult = resultsByAction['container-logs'];
    const isWslOrWindowsHost = Boolean(
        status?.hostOs?.toLowerCase() === 'windows'
        || (typeof hostSnapshot?.containerRuntime === 'string'
            && hostSnapshot.containerRuntime.toLowerCase().includes('wsl'))
        || typeof hostSnapshot?.wslVhdxBytes === 'number'
    );
    const hostSnapshotProvesLinux = Boolean(
        !isWslOrWindowsHost
        && hostSnapshot
        && (
            (typeof hostSnapshot.containerRuntime === 'string'
                && (hostSnapshot.containerRuntime.toLowerCase() === 'linux-dockerd'
                    || hostSnapshot.containerRuntime.toLowerCase() === 'linux'))
            || typeof hostSnapshot.hostBootFreeBytes === 'number'
            || typeof hostSnapshot.hostBootUsedPct === 'number'
            || typeof hostSnapshot.hostOsPendingSecurityUpdates === 'number'
            || typeof hostSnapshot.hostOsRebootRequired === 'boolean'
            || (typeof hostSnapshot.hostOsLastPatchedAt === 'string'
                && hostSnapshot.hostOsLastPatchedAt.trim().length > 0)
        )
    );
    const linuxOsPatchBridgeSupported = Boolean(
        status?.hostOs?.toLowerCase() === 'linux'
        && status.supportedActions.includes('os-patch-check')
    );
    const showWslVhdxCompact = Boolean(
        status?.hostOs?.toLowerCase() === 'windows'
        && status.supportedActions.includes('wsl-vhdx-compact')
    );
    const showLinuxOsPatch = linuxOsPatchBridgeSupported || hostSnapshotProvesLinux;
    const linuxOsPatchOfflineFallback = showLinuxOsPatch && !linuxOsPatchBridgeSupported;
    const linuxOsPatchActionsDisabled = actionsDisabled || !linuxOsPatchBridgeSupported;
    const confirmSubmitDisabled = Boolean(
        pendingConfirm?.requiredConfirmText
        && confirmTextInput.trim() !== pendingConfirm.requiredConfirmText
    );
    const discoverResult = resultsByAction['discover-devices'];
    const remoteResult = resultsByAction['remote-access-enroll'] ?? resultsByAction['remote-access-status'];
    const rpmProxyResult =
        resultsByAction['rpm-proxy-status']
        ?? resultsByAction['rpm-proxy-restart']
        ?? resultsByAction['rpm-proxy-stop'];

    const tableHeaderBg = theme.palette.mode === 'dark'
        ? theme.palette.background.paper
        : theme.palette.grey[100];

    const recentTasks = status?.recentTasks ?? [];

    return (
        <Paper
            variant="outlined"
            data-testid="host-admin-console"
            sx={{ p: 2, borderRadius: 2 }}
        >
            <Stack spacing={2}>
                <HostAdminStatusHeader
                    status={status}
                    statusLoading={statusLoading}
                    agentOnline={agentOnline}
                    runningTask={runningTask}
                    allExpanded={allExpanded}
                    intlLocale={intlLocale}
                    t={t}
                    globalError={globalError}
                    globalNotice={globalNotice}
                    copiedBanner={copiedBanner}
                    cancelPending={cancelPending}
                    onCancelRunningTask={() => void handleCancelRunningTask()}
                    onToggleExpandAll={handleToggleExpandAll}
                    onRefreshStatus={() => void loadStatus()}
                />

                <AdminCautionBanner
                    severity="warning"
                    title={t('hostAdminCautionTitle')}
                    description={t('hostAdminCautionBody')}
                    testId="host-admin-caution-banner"
                />

                {/* Section 1: UPS Policy & Non-Destructive Dry-Run */}
                <HostAdminUpsCard
                    idPrefix={idPrefix}
                    t={t}
                    expanded={expandedMap.ups}
                    onToggle={() => toggleSection('ups')}
                    actionsDisabled={actionsDisabled}
                    upsStatus={upsStatus}
                    upsResult={upsResult}
                    runAction={runAction}
                    openConfirm={openConfirm}
                />

                {/* Section 2: TLS Certificate, 1-Click Root CA Download & Safe SAN Refresh */}
                <HostAdminTlsCard
                    idPrefix={idPrefix}
                    intlLocale={intlLocale}
                    t={t}
                    expanded={expandedMap.tls}
                    onToggle={() => toggleSection('tls')}
                    actionsDisabled={actionsDisabled}
                    effectiveTlsStatus={effectiveTlsStatus}
                    tlsRefreshResult={tlsRefreshResult}
                    copyText={copyText}
                    runAction={runAction}
                    openConfirm={openConfirm}
                />

                {/* Section 3: Cold-Tier Archive Status, Background Verify & Legal Retention Holds */}
                <HostAdminArchiveCard
                    idPrefix={idPrefix}
                    t={t}
                    expanded={expandedMap.archive}
                    onToggle={() => toggleSection('archive')}
                    actionsDisabled={actionsDisabled}
                    runningTask={runningTask}
                    tableHeaderBg={tableHeaderBg}
                    archiveStatusResult={archiveStatusResult}
                    archiveVerifyResult={archiveVerifyResult}
                    archiveHoldListResult={archiveHoldListResult}
                    archiveHoldCreateResult={archiveHoldCreateResult}
                    archiveHoldReleaseResult={archiveHoldReleaseResult}
                    runAction={runAction}
                    openConfirm={openConfirm}
                />

                {/* Section 4: Host Readiness, Host Health Agent & Redacted Container Logs */}
                <HostAdminSystemLogsCard
                    idPrefix={idPrefix}
                    intlLocale={intlLocale}
                    t={t}
                    expanded={expandedMap.host}
                    onToggle={() => toggleSection('host')}
                    actionsDisabled={actionsDisabled}
                    tableHeaderBg={tableHeaderBg}
                    hostCheckResult={hostCheckResult}
                    hostHealthResult={hostHealthResult}
                    logsResult={logsResult}
                    showWslVhdxCompact={showWslVhdxCompact}
                    showLinuxOsPatch={showLinuxOsPatch}
                    linuxOsPatchOfflineFallback={linuxOsPatchOfflineFallback}
                    linuxOsPatchActionsDisabled={linuxOsPatchActionsDisabled}
                    hostSnapshot={hostSnapshot}
                    wslVhdxCompactResult={wslVhdxCompactResult}
                    osPatchCheckResult={osPatchCheckResult}
                    osPatchApplyResult={osPatchApplyResult}
                    osPatchManifestResult={osPatchManifestResult}
                    copyText={copyText}
                    runAction={runAction}
                    openConfirm={openConfirm}
                />

                {/* Section 5: Read-Only Sensor-LAN Device Discovery */}
                <HostAdminDiscoveryCard
                    idPrefix={idPrefix}
                    t={t}
                    expanded={expandedMap.discover}
                    onToggle={() => toggleSection('discover')}
                    actionsDisabled={actionsDisabled}
                    tableHeaderBg={tableHeaderBg}
                    discoverResult={discoverResult}
                    runAction={runAction}
                />

                {/* Section 6: Zero-Trust Hub Enrollment & Optional CAS RPM Proxy */}
                <HostAdminRemoteAccessCard
                    idPrefix={idPrefix}
                    t={t}
                    expanded={expandedMap.remote}
                    onToggle={() => toggleSection('remote')}
                    actionsDisabled={actionsDisabled}
                    remoteResult={remoteResult}
                    rpmProxyResult={rpmProxyResult}
                    runAction={runAction}
                    openConfirm={openConfirm}
                />

                {/* Collapsible Recent Host-Admin Tasks Audit Strip */}
                <HostAdminRecentTasksStrip
                    idPrefix={idPrefix}
                    intlLocale={intlLocale}
                    t={t}
                    tableHeaderBg={tableHeaderBg}
                    recentTasks={recentTasks}
                    onError={setGlobalError}
                />

                {/* Subtle Intentionally Host-CLI-Only Security Notice */}
                <Alert
                    severity="info"
                    variant="outlined"
                    icon={<ShieldRoundedIcon aria-hidden="true" />}
                    data-testid="host-admin-cli-only-notice"
                >
                    <AlertTitle>{t('hostAdminCliOnlyTitle')}</AlertTitle>
                    {t('hostAdminCliOnlyBody')}
                </Alert>
            </Stack>

            {/* Native modal <dialog> for confirming mutating host actions (modern-web-guidance: dialog) */}
            <dialog
                ref={confirmDialogRef}
                aria-labelledby={`${idPrefix}-confirm-title`}
                data-testid="host-admin-confirm-dialog"
                className="oscar-host-admin-dialog"
                style={{
                    backgroundColor: theme.palette.background.paper,
                    color: theme.palette.text.primary,
                    borderColor: theme.palette.divider,
                }}
                onClose={() => void handleConfirmDialogClose()}
            >
                <div className="oscar-host-admin-dialog-body">
                    <Typography
                        id={`${idPrefix}-confirm-title`}
                        variant="h6"
                        component="h1"
                        sx={{ fontWeight: 700, mb: 1 }}
                    >
                        {pendingConfirm?.title || t('hostAdminConfirmBtn')}
                    </Typography>
                    <Typography
                        variant="body2"
                        sx={{
                            color: "text.secondary",
                            mb: pendingConfirm?.requiredConfirmText ? 1.5 : 2.5
                        }}>
                        {pendingConfirm?.body || ''}
                    </Typography>
                    {pendingConfirm?.requiredConfirmText && (
                        <TextField
                            size="small"
                            fullWidth
                            label={t('hostAdminConfirmTypeLabel', { token: pendingConfirm.requiredConfirmText })}
                            value={confirmTextInput}
                            onChange={(e) => setConfirmTextInput(e.target.value)}
                            sx={{ mb: 2 }}
                            slotProps={{
                                htmlInput: {
                                    autoComplete: 'off',
                                    spellCheck: false,
                                    'data-testid': 'host-admin-confirm-text-input',
                                }
                            }}
                        />
                    )}
                    <form method="dialog">
                        <Stack direction="row" spacing={1.5} sx={{
                            justifyContent: "flex-end"
                        }}>
                            <Button
                                type="submit"
                                value="cancel"
                                variant="outlined"
                                autoFocus={!pendingConfirm?.requiredConfirmText}
                                data-testid="host-admin-confirm-cancel-btn"
                            >
                                {t('hostAdminCancelBtn')}
                            </Button>
                            <Button
                                type="submit"
                                value="confirm"
                                variant="contained"
                                color={pendingConfirm?.confirmColor || 'primary'}
                                disabled={confirmSubmitDisabled}
                                data-testid="host-admin-confirm-ok-btn"
                            >
                                {pendingConfirm?.confirmLabel || t('hostAdminConfirmBtn')}
                            </Button>
                        </Stack>
                    </form>
                </div>
            </dialog>
        </Paper>
    );
}
