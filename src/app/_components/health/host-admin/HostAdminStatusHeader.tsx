"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import {
    Alert,
    AlertTitle,
    Box,
    Button,
    Chip,
    CircularProgress,
    LinearProgress,
    Stack,
    Typography,
} from '@mui/material';
import AdminPanelSettingsRoundedIcon from '@mui/icons-material/AdminPanelSettingsRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import ShieldRoundedIcon from '@mui/icons-material/ShieldRounded';
import type { HostAdminStatus } from '@/lib/data/oscar/HostAdminApi';
import {
    formatUtcTimestamp,
    type HostAdminRunningTask,
    type HostAdminTranslateFn,
    translateHostAdminTaskState,
} from '@/app/_components/health/host-admin/hostAdminShared';

export interface HostAdminStatusHeaderProps {
    status: HostAdminStatus | null;
    statusLoading: boolean;
    agentOnline: boolean;
    runningTask: HostAdminRunningTask | null;
    allExpanded: boolean;
    intlLocale: string;
    t: HostAdminTranslateFn;
    globalError: string | null;
    globalNotice: string | null;
    copiedBanner: string | null;
    cancelPending?: boolean;
    onCancelRunningTask?: () => void;
    onToggleExpandAll: () => void;
    onRefreshStatus: () => void;
}

export default function HostAdminStatusHeader({
    status,
    statusLoading,
    agentOnline,
    runningTask,
    allExpanded,
    intlLocale,
    t,
    globalError,
    globalNotice,
    copiedBanner,
    cancelPending = false,
    onCancelRunningTask,
    onToggleExpandAll,
    onRefreshStatus,
}: HostAdminStatusHeaderProps) {
    return (
        <>
            {/* Status Header */}
            <Stack
                direction={{ xs: 'column', lg: 'row' }}
                spacing={1.5}
                sx={{
                    justifyContent: "space-between",
                    alignItems: { xs: 'flex-start', lg: 'center' }
                }}>
                <Stack
                    direction="row"
                    spacing={1.25}
                    sx={{
                        alignItems: "flex-start",
                        minInlineSize: 0
                    }}>
                    <AdminPanelSettingsRoundedIcon color="primary" sx={{ mt: 0.25 }} aria-hidden="true" />
                    <Box sx={{ minInlineSize: 0 }}>
                        <Stack
                            direction="row"
                            spacing={1}
                            useFlexGap
                            sx={{
                                alignItems: "center",
                                flexWrap: "wrap"
                            }}>
                            <Typography variant="h6" component="h2" sx={{
                                fontWeight: 700
                            }}>
                                {t('hostAdminConsoleTitle')}
                            </Typography>
                            <Chip
                                size="small"
                                color={
                                    !agentOnline
                                        ? 'warning'
                                        : status?.staleHeartbeat
                                            ? 'warning'
                                            : 'success'
                                }
                                variant={agentOnline ? 'filled' : 'outlined'}
                                icon={
                                    agentOnline
                                        ? <CheckCircleRoundedIcon aria-hidden="true" />
                                        : <WarningAmberRoundedIcon aria-hidden="true" />
                                }
                                label={
                                    !agentOnline
                                        ? t('hostAdminStatusOffline')
                                        : status?.staleHeartbeat
                                            ? t('hostAdminStatusStale')
                                            : t('hostAdminStatusConnected')
                                }
                                data-testid="host-admin-agent-status"
                                sx={{ fontWeight: 700 }}
                            />
                            {status?.sandboxMode && (
                                <Chip size="small" color="info" variant="outlined" label={t('hostAdminStatusSandbox')} />
                            )}
                            {(status?.busy || runningTask) && (
                                <Chip
                                    size="small"
                                    color="info"
                                    icon={<CircularProgress size={12} color="inherit" aria-hidden="true" />}
                                    label={t('hostAdminStatusBusy', {
                                        action: runningTask?.action || status?.activeAction || 'task',
                                    })}
                                    data-testid="host-admin-busy-chip"
                                />
                            )}
                        </Stack>
                        <Typography
                            variant="body2"
                            sx={{
                                color: "text.secondary",
                                mt: 0.25
                            }}>
                            {t('hostAdminConsoleSubtitle')}
                        </Typography>
                        <Stack
                            direction="row"
                            spacing={1.25}
                            useFlexGap
                            sx={{
                                flexWrap: "wrap",
                                mt: 0.75
                            }}>
                            {status?.hostOs && (
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t('hostAdminMetaOs', {
                                        os: status.hostOs,
                                        arch: status.hostArch || '—',
                                    })}
                                </Typography>
                            )}
                            {status?.oscarVersion && (
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t('hostAdminMetaVersion', { version: status.oscarVersion })}
                                </Typography>
                            )}
                            {status?.lastHeartbeatUtc && (
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t('hostAdminMetaHeartbeat', {
                                        time: formatUtcTimestamp(status.lastHeartbeatUtc, intlLocale),
                                    })}
                                </Typography>
                            )}
                        </Stack>
                        <Stack
                            direction="row"
                            spacing={0.75}
                            sx={{
                                alignItems: "center",
                                mt: 0.5
                            }}>
                            <ShieldRoundedIcon fontSize="inherit" color="success" aria-hidden="true" />
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t('hostAdminSecurityZeroSocketNote')}
                            </Typography>
                        </Stack>
                    </Box>
                </Stack>

                <Stack
                    direction="row"
                    spacing={1}
                    useFlexGap
                    sx={{
                        alignItems: "center",
                        flexWrap: "wrap"
                    }}>
                    <Button
                        type="button"
                        size="small"
                        variant="outlined"
                        onClick={onToggleExpandAll}
                        data-testid="host-admin-expand-all-btn"
                    >
                        {allExpanded ? t('hostAdminCollapseAllBtn') : t('hostAdminExpandAllBtn')}
                    </Button>
                    <Button
                        type="button"
                        size="small"
                        variant="outlined"
                        startIcon={
                            statusLoading
                                ? <CircularProgress size={14} aria-hidden="true" />
                                : <RefreshRoundedIcon aria-hidden="true" />
                        }
                        disabled={statusLoading}
                        onClick={onRefreshStatus}
                        data-testid="host-admin-refresh-status-btn"
                    >
                        {t('hostAdminRefreshStatusBtn')}
                    </Button>
                </Stack>
            </Stack>

            {/* Offline CLI-Fallback Banner */}
            {!statusLoading && !agentOnline && (
                <Alert
                    severity="warning"
                    variant="outlined"
                    data-testid="host-admin-cli-fallback-banner"
                >
                    <AlertTitle>{t('hostAdminOfflineBannerTitle')}</AlertTitle>
                    {t('hostAdminOfflineBannerBody')}
                </Alert>
            )}

            {/* Running Task Progress */}
            {runningTask && (
                <Box data-testid="host-admin-running-progress">
                    <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            mb: 0.5
                        }}>
                        <Typography variant="caption" sx={{
                            color: "text.secondary"
                        }}>
                            {runningTask.summary
                                ? `${t('hostAdminTaskRunning', {
                                    action: runningTask.action,
                                    state: translateHostAdminTaskState(runningTask.state, t),
                                })} — ${runningTask.summary}`
                                : t('hostAdminTaskRunning', {
                                    action: runningTask.action,
                                    state: translateHostAdminTaskState(runningTask.state, t),
                                })}
                        </Typography>
                        {onCancelRunningTask
                            && runningTask.requestId
                            && (runningTask.cancellable
                                || runningTask.state === 'QUEUED'
                                || runningTask.state === 'WAITING_FOR_IDLE') && (
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    color="warning"
                                    disabled={cancelPending}
                                    onClick={onCancelRunningTask}
                                    data-testid="host-admin-cancel-running-btn"
                                >
                                    {t('hostAdminCancelWaitBtn')}
                                </Button>
                            )}
                    </Stack>
                    <LinearProgress />
                </Box>
            )}

            {/* Global error & polite live announcements */}
            {globalError && (
                <Alert severity="error" role="alert" data-testid="host-admin-global-error">
                    {globalError}
                </Alert>
            )}
            {globalNotice && (
                <Alert severity="success" role="status" aria-live="polite" data-testid="host-admin-global-notice">
                    {globalNotice}
                </Alert>
            )}
            {copiedBanner && (
                <Alert severity="info" role="status" aria-live="polite">
                    {copiedBanner}
                </Alert>
            )}
        </>
    );
}
