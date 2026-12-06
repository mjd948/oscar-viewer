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
    ButtonBase,
    Checkbox,
    Chip,
    CircularProgress,
    Collapse,
    Divider,
    FormControl,
    FormControlLabel,
    IconButton,
    InputAdornment,
    InputLabel,
    LinearProgress,
    MenuItem,
    Paper,
    Select,
    Stack,
    Switch,
    TextField,
    Typography,
    useTheme,
} from '@mui/material';
import AdminPanelSettingsRoundedIcon from '@mui/icons-material/AdminPanelSettingsRounded';
import BatteryChargingFullRoundedIcon from '@mui/icons-material/BatteryChargingFullRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';
import TerminalRoundedIcon from '@mui/icons-material/TerminalRounded';
import RadarRoundedIcon from '@mui/icons-material/RadarRounded';
import HubRoundedIcon from '@mui/icons-material/HubRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import ExpandLessRoundedIcon from '@mui/icons-material/ExpandLessRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import GavelRoundedIcon from '@mui/icons-material/GavelRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import ShieldRoundedIcon from '@mui/icons-material/ShieldRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import { useLanguage } from '@/app/contexts/LanguageContext';
import { getIntlLocale } from '@/app/utils/LocaleUtils';
import {
    fetchGatewayTlsStatusSafe,
    getGatewayTlsCertificateDownloadUrl,
    type GatewayTlsStatus,
} from '@/lib/data/oscar/GatewayTlsApi';
import type { UpsPowerStatus } from '@/lib/data/oscar/UpsStatusApi';
import {
    extractArchiveHolds,
    extractDiscoveredDevices,
    extractHostCheckItems,
    fetchHostAdminStatus,
    fetchHostAdminTaskResult,
    HOST_ADMIN_DOMAIN_RE,
    HOST_ADMIN_IFACE_RE,
    HOST_ADMIN_LOG_SERVICES,
    HOST_ADMIN_LOGIN_URL_RE,
    HOST_ADMIN_SERVICE_SLUG_RE,
    HOST_ADMIN_STORE_KEY_RE,
    HOST_ADMIN_UPS_DRIVERS,
    HOST_ADMIN_UPS_NAME_RE,
    HOST_ADMIN_UUID_RE,
    HostAdminApiError,
    type HostAdminLogService,
    type HostAdminStatus,
    type HostAdminTaskResult,
    type HostAdminTaskState,
    type HostAdminUpsDriver,
    parseSanEntries,
    submitAndPollHostAdminAction,
    validateHoldReason,
} from '@/lib/data/oscar/HostAdminApi';
import './HostAdminConsole.css';

export type HostAdminSectionId = 'ups' | 'tls' | 'archive' | 'host' | 'discover' | 'remote';

const ALL_SECTIONS: HostAdminSectionId[] = ['ups', 'tls', 'archive', 'host', 'discover', 'remote'];

export interface HostAdminConsoleProps {
    gatewayTlsStatus?: GatewayTlsStatus | null;
    upsStatus?: UpsPowerStatus | null;
    onTlsRefreshed?: () => void;
    onUpsUpdated?: () => void;
    defaultExpandedSections?: HostAdminSectionId[];
}

interface PendingConfirmRequest {
    title: string;
    body: string;
    confirmLabel: string;
    confirmColor?: 'primary' | 'warning' | 'error';
    onConfirm: () => Promise<void>;
}

interface CollapsibleSectionProps {
    id: string;
    testId: string;
    title: string;
    description: string;
    icon: React.ReactNode;
    expanded: boolean;
    onToggle: () => void;
    statusChip?: React.ReactNode;
    children: React.ReactNode;
}

function CollapsibleAdminSection({
    id,
    testId,
    title,
    description,
    icon,
    expanded,
    onToggle,
    statusChip,
    children,
}: CollapsibleSectionProps) {
    const contentId = `${id}-content`;
    return (
        <Paper
            variant="outlined"
            data-testid={testId}
            sx={{ borderRadius: 1.5, overflow: 'hidden' }}
        >
            <Typography component="h3" variant="subtitle1" sx={{ m: 0 }}>
                <ButtonBase
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={contentId}
                    onClick={onToggle}
                    data-testid={`${testId}-toggle`}
                    sx={{
                        inlineSize: '100%',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        px: 2,
                        py: 1.35,
                        textAlign: 'left',
                        gap: 1.5,
                        minBlockSize: 48,
                        '&:hover': { bgcolor: 'action.hover' },
                        '&:focus-visible': {
                            outline: '2px solid',
                            outlineColor: 'primary.main',
                            outlineOffset: '-2px',
                        },
                    }}
                >
                    <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minInlineSize: 0 }}>
                        {icon}
                        <Box sx={{ minInlineSize: 0 }}>
                            <Typography component="span" variant="subtitle2" fontWeight={700} display="block">
                                {title}
                            </Typography>
                            <Typography component="span" variant="caption" color="text.secondary" display="block">
                                {description}
                            </Typography>
                        </Box>
                    </Stack>
                    <Stack direction="row" spacing={1} alignItems="center" flexShrink={0}>
                        {statusChip}
                        {expanded
                            ? <ExpandLessRoundedIcon fontSize="small" aria-hidden="true" />
                            : <ExpandMoreRoundedIcon fontSize="small" aria-hidden="true" />}
                    </Stack>
                </ButtonBase>
            </Typography>
            <Collapse in={expanded}>
                <Box
                    id={contentId}
                    sx={{
                        p: 2,
                        pt: 1.75,
                        borderTop: '1px solid',
                        borderColor: 'divider',
                    }}
                >
                    {children}
                </Box>
            </Collapse>
        </Paper>
    );
}

function formatUtcTimestamp(raw: string | null | undefined, intlLocale: string): string {
    if (!raw) return '—';
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    try {
        return new Intl.DateTimeFormat(intlLocale, {
            dateStyle: 'medium',
            timeStyle: 'short',
        }).format(parsed);
    } catch {
        return raw;
    }
}

export default function HostAdminConsole({
    gatewayTlsStatus: controlledTlsStatus,
    upsStatus,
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

    const [runningTask, setRunningTask] = React.useState<{
        action: string;
        requestId?: string;
        state: HostAdminTaskState;
    } | null>(null);
    const [resultsByAction, setResultsByAction] = React.useState<Record<string, HostAdminTaskResult>>({});
    const [inspectedResult, setInspectedResult] = React.useState<HostAdminTaskResult | null>(null);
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
    const [recentTasksOpen, setRecentTasksOpen] = React.useState<boolean>(false);

    // Section 1: UPS form state
    const [upsDriver, setUpsDriver] = React.useState<HostAdminUpsDriver>(() => {
        const drv = upsStatus?.driver?.toLowerCase();
        return HOST_ADMIN_UPS_DRIVERS.includes(drv as HostAdminUpsDriver)
            ? (drv as HostAdminUpsDriver)
            : 'auto';
    });
    const [upsMinBattery, setUpsMinBattery] = React.useState<string>(() =>
        typeof upsStatus?.shutdownPolicy?.minBatteryPct === 'number'
            ? String(Math.round(upsStatus.shutdownPolicy.minBatteryPct))
            : '25'
    );
    const [upsMinRuntime, setUpsMinRuntime] = React.useState<string>(() =>
        typeof upsStatus?.shutdownPolicy?.minRuntimeSeconds === 'number'
            ? String(Math.round(upsStatus.shutdownPolicy.minRuntimeSeconds))
            : '300'
    );
    const [upsName, setUpsName] = React.useState<string>(() => upsStatus?.upsName ?? '');
    const [upsAutoShutdown, setUpsAutoShutdown] = React.useState<boolean>(
        () => upsStatus?.shutdownPolicy?.autoShutdownEnabled ?? true
    );
    const [upsPoweroffHost, setUpsPoweroffHost] = React.useState<boolean>(
        () => upsStatus?.shutdownPolicy?.powerOffHost ?? false
    );
    const [upsFormError, setUpsFormError] = React.useState<string | null>(null);

    // Section 2: TLS SAN form state
    const [tlsSansInput, setTlsSansInput] = React.useState<string>('');
    const [tlsFormError, setTlsFormError] = React.useState<string | null>(null);

    // Section 3: Archive & Legal Holds state
    const [releaseHoldIdInput, setReleaseHoldIdInput] = React.useState<string>('');
    const [archiveFormError, setArchiveFormError] = React.useState<string | null>(null);
    const [createdHoldIds, setCreatedHoldIds] = React.useState<
        Array<{ holdId: string; storeKey: string; idScope: number; generation: string; reason: string }>
    >([]);
    const [holdStoreKey, setHoldStoreKey] = React.useState<string>('');
    const [holdIdScope, setHoldIdScope] = React.useState<string>('0');
    const [holdGeneration, setHoldGeneration] = React.useState<string>('');
    const [holdReason, setHoldReason] = React.useState<string>('');
    const [createHoldError, setCreateHoldError] = React.useState<string | null>(null);

    // Section 4: Host Check, Host Health & Logs state
    const [hostCheckAllowDhcp, setHostCheckAllowDhcp] = React.useState<boolean>(false);
    const [hostHealthEnsureInstalled, setHostHealthEnsureInstalled] = React.useState<boolean>(true);
    const [logService, setLogService] = React.useState<HostAdminLogService>('oscar');
    const [logTail, setLogTail] = React.useState<string>('200');
    const [logsFormError, setLogsFormError] = React.useState<string | null>(null);

    // Section 5: Sensor-LAN Discovery state
    const [discoverIface, setDiscoverIface] = React.useState<string>('');
    const [discoverFormError, setDiscoverFormError] = React.useState<string | null>(null);

    // Section 6: Zero-Trust Hub Enrollment state
    const [remoteDomain, setRemoteDomain] = React.useState<string>('');
    const [remoteService, setRemoteService] = React.useState<string>('');
    const [remoteLoginUrl, setRemoteLoginUrl] = React.useState<string>('');
    const [remoteAuthKey, setRemoteAuthKey] = React.useState<string>('');
    const [showRemoteAuthKey, setShowRemoteAuthKey] = React.useState<boolean>(false);
    const [remoteFormError, setRemoteFormError] = React.useState<string | null>(null);

    // Dialog refs & state
    const confirmDialogRef = React.useRef<HTMLDialogElement | null>(null);
    const pendingConfirmRef = React.useRef<PendingConfirmRequest | null>(null);
    const [pendingConfirm, setPendingConfirm] = React.useState<PendingConfirmRequest | null>(null);
    const createHoldDialogRef = React.useRef<HTMLDialogElement | null>(null);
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

    const translateTaskState = (state: HostAdminTaskState): string => {
        switch (state) {
            case 'QUEUED':
                return t('hostAdminStateQueued');
            case 'RUNNING':
                return t('hostAdminStateRunning');
            case 'SUCCEEDED':
                return t('hostAdminStateSucceeded');
            case 'FAILED':
                return t('hostAdminStateFailed');
            default:
                return state;
        }
    };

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
                        });
                    },
                });
                if (controller.signal.aborted) return null;

                setResultsByAction((prev) => ({ ...prev, [action]: finalResult }));
                if (finalResult.state === 'SUCCEEDED') {
                    setGlobalNotice(t('hostAdminTaskSucceeded', { action }));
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

    const openConfirm = (req: PendingConfirmRequest) => {
        pendingConfirmRef.current = req;
        setPendingConfirm(req);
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

    const allExpanded = ALL_SECTIONS.every((s) => expandedMap[s]);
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

    // Section 1: UPS submit handler
    const handleUpsSaveSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setUpsFormError(null);
        const pct = Number(upsMinBattery.trim());
        if (!Number.isInteger(pct) || pct < 10 || pct > 80) {
            setUpsFormError(t('hostAdminUpsErrBattery'));
            return;
        }
        const rt = Number(upsMinRuntime.trim());
        if (!Number.isInteger(rt) || rt < 60 || rt > 3600) {
            setUpsFormError(t('hostAdminUpsErrRuntime'));
            return;
        }
        const trimmedName = upsName.trim();
        if (trimmedName && (trimmedName.startsWith('-') || !HOST_ADMIN_UPS_NAME_RE.test(trimmedName))) {
            setUpsFormError(t('hostAdminUpsErrName'));
            return;
        }

        const params: Record<string, unknown> = {
            driver: upsDriver,
            minBatteryPct: pct,
            minRuntimeSeconds: rt,
            autoShutdown: upsAutoShutdown,
            poweroffHost: upsPoweroffHost,
            ...(trimmedName ? { upsName: trimmedName } : {}),
        };

        openConfirm({
            title: t('hostAdminUpsConfirmSaveTitle'),
            body: t('hostAdminUpsConfirmSaveBody', {
                driver: upsDriver,
                minBattery: pct,
                minRuntime: rt,
            }),
            confirmLabel: t('hostAdminConfirmBtn'),
            confirmColor: 'primary',
            onConfirm: async () => {
                await runAction('ups-configure', params);
            },
        });
    };

    // Section 2: TLS SAN refresh submit handler
    const handleTlsRefreshSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setTlsFormError(null);
        const parsed = parseSanEntries(tlsSansInput);
        if (parsed.tooMany) {
            setTlsFormError(t('hostAdminTlsErrTooManySans'));
            return;
        }
        if (parsed.invalidEntry) {
            setTlsFormError(t('hostAdminTlsErrInvalidSan', { san: parsed.invalidEntry }));
            return;
        }
        openConfirm({
            title: t('hostAdminTlsConfirmTitle'),
            body: t('hostAdminTlsConfirmBody'),
            confirmLabel: t('hostAdminConfirmBtn'),
            confirmColor: 'primary',
            onConfirm: async () => {
                await runAction('tls-refresh', { sanList: parsed.entries });
            },
        });
    };

    // Section 3: Legal Hold create & release
    const openCreateHoldDialog = () => {
        setCreateHoldError(null);
        const dlg = createHoldDialogRef.current;
        if (dlg && typeof dlg.showModal === 'function' && !dlg.open) {
            dlg.returnValue = '';
            dlg.showModal();
        }
    };

    const handleCreateHoldSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setCreateHoldError(null);
        const storeKey = holdStoreKey.trim();
        if (!storeKey || storeKey.startsWith('-') || !HOST_ADMIN_STORE_KEY_RE.test(storeKey)) {
            setCreateHoldError(t('hostAdminArchiveErrStoreKey'));
            return;
        }
        const scopeNum = Number(holdIdScope.trim());
        if (!Number.isInteger(scopeNum) || scopeNum < 0 || scopeNum > 2147483647) {
            setCreateHoldError(t('hostAdminArchiveErrIdScope'));
            return;
        }
        const gen = holdGeneration.trim();
        if (!HOST_ADMIN_UUID_RE.test(gen)) {
            setCreateHoldError(t('hostAdminArchiveErrGeneration'));
            return;
        }
        const reason = holdReason.trim();
        if (!validateHoldReason(reason)) {
            setCreateHoldError(t('hostAdminArchiveErrReason'));
            return;
        }

        createHoldDialogRef.current?.close('submitted');
        const res = await runAction('archive-hold-create', {
            storeKey,
            idScope: scopeNum,
            generation: gen,
            reason,
        });
        if (res?.state === 'SUCCEEDED') {
            const createdId = typeof res.data?.holdId === 'string' ? res.data.holdId : '';
            if (createdId) {
                setCreatedHoldIds((prev) => [
                    { holdId: createdId, storeKey, idScope: scopeNum, generation: gen, reason },
                    ...prev.filter((h) => h.holdId !== createdId),
                ]);
            }
            setHoldStoreKey('');
            setHoldIdScope('0');
            setHoldGeneration('');
            setHoldReason('');
        }
    };

    const triggerReleaseHold = (holdId: string) => {
        const trimmed = holdId.trim();
        setArchiveFormError(null);
        if (!HOST_ADMIN_UUID_RE.test(trimmed)) {
            setArchiveFormError(t('hostAdminArchiveErrHoldId'));
            return;
        }
        openConfirm({
            title: t('hostAdminArchiveReleaseConfirmTitle'),
            body: t('hostAdminArchiveReleaseConfirmBody', { holdId: trimmed }),
            confirmLabel: t('hostAdminArchiveHoldReleaseBtn'),
            confirmColor: 'warning',
            onConfirm: async () => {
                const res = await runAction('archive-hold-release', { holdId: trimmed });
                if (res?.state === 'SUCCEEDED') {
                    setCreatedHoldIds((prev) => prev.filter((h) => h.holdId !== trimmed));
                    setReleaseHoldIdInput('');
                }
            },
        });
    };

    // Section 4: Container logs submit
    const handleFetchLogsSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setLogsFormError(null);
        const tailNum = Number(logTail.trim());
        if (!Number.isInteger(tailNum) || tailNum < 1 || tailNum > 200) {
            setLogsFormError(t('hostAdminLogsErrTail'));
            return;
        }
        void runAction('container-logs', { service: logService, tail: tailNum });
    };

    // Section 5: Discover devices submit
    const handleDiscoverSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setDiscoverFormError(null);
        const iface = discoverIface.trim();
        if (iface && (iface.startsWith('-') || !HOST_ADMIN_IFACE_RE.test(iface))) {
            setDiscoverFormError(t('hostAdminDiscoverErrIface'));
            return;
        }
        void runAction('discover-devices', iface ? { interfaceName: iface } : {});
    };

    // Section 6: Zero-Trust Hub enrollment submit
    const handleRemoteEnrollSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setRemoteFormError(null);
        const domain = remoteDomain.trim();
        const service = remoteService.trim();
        const loginUrl = remoteLoginUrl.trim();
        const authKey = remoteAuthKey.trim();

        if (!HOST_ADMIN_DOMAIN_RE.test(domain)) {
            setRemoteFormError(t('hostAdminRemoteErrDomain'));
            return;
        }
        if (!HOST_ADMIN_SERVICE_SLUG_RE.test(service)) {
            setRemoteFormError(t('hostAdminRemoteErrService'));
            return;
        }
        if (loginUrl && !HOST_ADMIN_LOGIN_URL_RE.test(loginUrl)) {
            setRemoteFormError(t('hostAdminRemoteErrLoginUrl'));
            return;
        }
        if (!authKey) {
            setRemoteFormError(t('hostAdminRemoteErrAuthKey'));
            return;
        }

        openConfirm({
            title: t('hostAdminRemoteConfirmTitle'),
            body: t('hostAdminRemoteConfirmBody', { domain, service }),
            confirmLabel: t('hostAdminConfirmBtn'),
            confirmColor: 'primary',
            onConfirm: async () => {
                const payload: Record<string, unknown> = {
                    domain,
                    service,
                    authKey,
                    ...(loginUrl ? { loginUrl } : {}),
                };
                // Immediately clear the single-use key from React state as soon as submission starts
                setRemoteAuthKey('');
                setShowRemoteAuthKey(false);
                await runAction('remote-access-enroll', payload);
            },
        });
    };

    const handleInspectRecentTask = async (requestId: string) => {
        setGlobalError(null);
        try {
            const detail = await fetchHostAdminTaskResult(requestId);
            setInspectedResult(detail);
        } catch (err: unknown) {
            setGlobalError(
                t('hostAdminErrGeneric', {
                    error: (err as Error)?.message || 'HTTP error',
                })
            );
        }
    };

    // Derived views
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
    const logsResult = resultsByAction['container-logs'];
    const discoverResult = resultsByAction['discover-devices'];
    const remoteResult = resultsByAction['remote-access-enroll'] ?? resultsByAction['remote-access-status'];
    const rpmProxyResult =
        resultsByAction['rpm-proxy-status']
        ?? resultsByAction['rpm-proxy-restart']
        ?? resultsByAction['rpm-proxy-stop'];

    const hostCheckItems = React.useMemo(() => extractHostCheckItems(hostCheckResult), [hostCheckResult]);
    const hostCheckCounts = React.useMemo(() => {
        const pass =
            typeof hostCheckResult?.data?.passCount === 'number'
                ? hostCheckResult.data.passCount
                : hostCheckItems.filter((c) => c.status === 'PASS').length;
        const warn =
            typeof hostCheckResult?.data?.warnCount === 'number'
                ? hostCheckResult.data.warnCount
                : hostCheckItems.filter((c) => c.status === 'WARN').length;
        const fail =
            typeof hostCheckResult?.data?.failCount === 'number'
                ? hostCheckResult.data.failCount
                : hostCheckItems.filter((c) => c.status === 'FAIL').length;
        return { pass, warn, fail };
    }, [hostCheckItems, hostCheckResult]);

    const mergedArchiveHolds = React.useMemo(() => {
        const fromList = extractArchiveHolds(archiveHoldListResult);
        const byId = new Map(fromList.map((item) => [item.holdId, item]));
        for (const created of createdHoldIds) {
            if (!byId.has(created.holdId)) {
                byId.set(created.holdId, created);
            }
        }
        return Array.from(byId.values());
    }, [archiveHoldListResult, createdHoldIds]);

    const discoveredDevices = React.useMemo(
        () => extractDiscoveredDevices(discoverResult),
        [discoverResult]
    );

    const activeTlsSans = React.useMemo(() => {
        const list = effectiveTlsStatus?.sans ?? effectiveTlsStatus?.subjectAltNames;
        return Array.isArray(list) ? list.filter(Boolean) : [];
    }, [effectiveTlsStatus]);

    const renderResultOutputBox = (
        result: HostAdminTaskResult | undefined,
        testId: string,
        collapsible = false
    ) => {
        if (!result) return null;
        const output = result.redactedOutput || result.summary || '';
        const tone: 'success' | 'error' | 'info' =
            result.state === 'SUCCEEDED' ? 'success' : result.state === 'FAILED' ? 'error' : 'info';

        return (
            <Box sx={{ mt: 1.5 }} data-testid={testId}>
                <Alert
                    severity={tone}
                    variant="outlined"
                    role={tone === 'error' ? 'alert' : 'status'}
                    sx={{ mb: output ? 1 : 0 }}
                >
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Typography variant="body2" fontWeight={700} component="span">
                            {result.action}
                        </Typography>
                        <Chip
                            size="small"
                            color={tone === 'info' ? 'default' : tone}
                            label={translateTaskState(result.state)}
                        />
                        {result.summary && (
                            <Typography variant="body2" component="span">
                                {result.summary}
                            </Typography>
                        )}
                    </Stack>
                </Alert>
                {output && (
                    collapsible ? (
                        <details className="oscar-host-admin-details">
                            <summary>{t('hostAdminShowRawOutput')}</summary>
                            <pre
                                className="oscar-host-admin-pre"
                                tabIndex={0}
                                role="region"
                                aria-label={t('hostAdminOutputLabel')}
                                style={{ marginTop: 8 }}
                            >
                                {output}
                            </pre>
                        </details>
                    ) : (
                        <pre
                            className="oscar-host-admin-pre"
                            tabIndex={0}
                            role="region"
                            aria-label={t('hostAdminOutputLabel')}
                        >
                            {output}
                        </pre>
                    )
                )}
            </Box>
        );
    };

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
                {/* Status Header */}
                <Stack
                    direction={{ xs: 'column', lg: 'row' }}
                    spacing={1.5}
                    justifyContent="space-between"
                    alignItems={{ xs: 'flex-start', lg: 'center' }}
                >
                    <Stack direction="row" spacing={1.25} alignItems="flex-start" sx={{ minInlineSize: 0 }}>
                        <AdminPanelSettingsRoundedIcon color="primary" sx={{ mt: 0.25 }} aria-hidden="true" />
                        <Box sx={{ minInlineSize: 0 }}>
                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                                <Typography variant="h6" component="h2" fontWeight={700}>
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
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                                {t('hostAdminConsoleSubtitle')}
                            </Typography>
                            <Stack
                                direction="row"
                                spacing={1.25}
                                flexWrap="wrap"
                                useFlexGap
                                sx={{ mt: 0.75 }}
                            >
                                {status?.hostOs && (
                                    <Typography variant="caption" color="text.secondary">
                                        {t('hostAdminMetaOs', {
                                            os: status.hostOs,
                                            arch: status.hostArch || '—',
                                        })}
                                    </Typography>
                                )}
                                {status?.oscarVersion && (
                                    <Typography variant="caption" color="text.secondary">
                                        {t('hostAdminMetaVersion', { version: status.oscarVersion })}
                                    </Typography>
                                )}
                                {status?.lastHeartbeatUtc && (
                                    <Typography variant="caption" color="text.secondary">
                                        {t('hostAdminMetaHeartbeat', {
                                            time: formatUtcTimestamp(status.lastHeartbeatUtc, intlLocale),
                                        })}
                                    </Typography>
                                )}
                            </Stack>
                            <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.5 }}>
                                <ShieldRoundedIcon fontSize="inherit" color="success" aria-hidden="true" />
                                <Typography variant="caption" color="text.secondary">
                                    {t('hostAdminSecurityZeroSocketNote')}
                                </Typography>
                            </Stack>
                        </Box>
                    </Stack>

                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            onClick={handleToggleExpandAll}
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
                            onClick={() => void loadStatus()}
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
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.5 }}>
                            {t('hostAdminTaskRunning', {
                                action: runningTask.action,
                                state: translateTaskState(runningTask.state),
                            })}
                        </Typography>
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

                {/* Section 1: UPS Policy & Non-Destructive Dry-Run */}
                <CollapsibleAdminSection
                    id={`${idPrefix}-sec-ups`}
                    testId="host-admin-ups-section"
                    title={t('hostAdminUpsSectionTitle')}
                    description={t('hostAdminUpsSectionDesc')}
                    icon={<BatteryChargingFullRoundedIcon color="primary" fontSize="small" aria-hidden="true" />}
                    expanded={expandedMap.ups}
                    onToggle={() => toggleSection('ups')}
                >
                    <Box
                        component="form"
                        onSubmit={handleUpsSaveSubmit}
                        aria-label={t('hostAdminUpsSectionTitle')}
                        noValidate
                    >
                        <Stack spacing={1.75}>
                            <Box
                                sx={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                                    gap: 1.5,
                                }}
                            >
                                <FormControl size="small" fullWidth>
                                    <InputLabel id={`${idPrefix}-ups-driver-label`}>
                                        {t('hostAdminUpsDriverLabel')}
                                    </InputLabel>
                                    <Select
                                        labelId={`${idPrefix}-ups-driver-label`}
                                        label={t('hostAdminUpsDriverLabel')}
                                        value={upsDriver}
                                        disabled={actionsDisabled}
                                        onChange={(e) => setUpsDriver(e.target.value as HostAdminUpsDriver)}
                                        data-testid="host-admin-ups-driver"
                                    >
                                        <MenuItem value="auto">{t('hostAdminUpsDriverAuto')}</MenuItem>
                                        <MenuItem value="nut">{t('hostAdminUpsDriverNut')}</MenuItem>
                                        <MenuItem value="apcupsd">{t('hostAdminUpsDriverApcupsd')}</MenuItem>
                                        <MenuItem value="sysfs">{t('hostAdminUpsDriverSysfs')}</MenuItem>
                                        <MenuItem value="win32">{t('hostAdminUpsDriverWin32')}</MenuItem>
                                    </Select>
                                </FormControl>

                                <TextField
                                    size="small"
                                    type="text"
                                    label={t('hostAdminUpsMinBatteryLabel')}
                                    value={upsMinBattery}
                                    disabled={actionsDisabled}
                                    helperText={t('hostAdminUpsMinBatteryHelper')}
                                    onChange={(e) => {
                                        setUpsMinBattery(e.target.value);
                                        setUpsFormError(null);
                                    }}
                                    data-testid="host-admin-ups-min-battery"
                                    inputProps={{ inputMode: 'numeric', autoCorrect: 'off' }}
                                    InputProps={{
                                        endAdornment: <InputAdornment position="end">%</InputAdornment>,
                                    }}
                                />

                                <TextField
                                    size="small"
                                    type="text"
                                    label={t('hostAdminUpsMinRuntimeLabel')}
                                    value={upsMinRuntime}
                                    disabled={actionsDisabled}
                                    helperText={t('hostAdminUpsMinRuntimeHelper')}
                                    onChange={(e) => {
                                        setUpsMinRuntime(e.target.value);
                                        setUpsFormError(null);
                                    }}
                                    data-testid="host-admin-ups-min-runtime"
                                    inputProps={{ inputMode: 'numeric', autoCorrect: 'off' }}
                                    InputProps={{
                                        endAdornment: (
                                            <InputAdornment position="end">
                                                {t('upsRuntimeSecondsShort')}
                                            </InputAdornment>
                                        ),
                                    }}
                                />

                                <TextField
                                    size="small"
                                    type="text"
                                    label={t('hostAdminUpsNameLabel')}
                                    value={upsName}
                                    disabled={actionsDisabled}
                                    helperText={t('hostAdminUpsNameHelper')}
                                    onChange={(e) => {
                                        setUpsName(e.target.value);
                                        setUpsFormError(null);
                                    }}
                                    data-testid="host-admin-ups-name"
                                    inputProps={{
                                        autoCorrect: 'off',
                                        autoCapitalize: 'none',
                                        spellCheck: false,
                                    }}
                                />
                            </Box>

                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} flexWrap="wrap" useFlexGap>
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={upsAutoShutdown}
                                            disabled={actionsDisabled}
                                            onChange={(_e, checked) => setUpsAutoShutdown(checked)}
                                            data-testid="host-admin-ups-auto-shutdown"
                                        />
                                    }
                                    label={t('hostAdminUpsAutoShutdownLabel')}
                                />
                                <FormControlLabel
                                    control={
                                        <Switch
                                            checked={upsPoweroffHost}
                                            disabled={actionsDisabled}
                                            onChange={(_e, checked) => setUpsPoweroffHost(checked)}
                                            data-testid="host-admin-ups-poweroff-host"
                                        />
                                    }
                                    label={t('hostAdminUpsPoweroffHostLabel')}
                                />
                            </Stack>

                            {upsFormError && (
                                <Alert severity="error" role="alert" data-testid="host-admin-ups-error">
                                    {upsFormError}
                                </Alert>
                            )}

                            <Alert severity="info" variant="outlined" icon={<VerifiedUserRoundedIcon aria-hidden="true" />}>
                                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                                    <Chip size="small" color="info" label={t('hostAdminUpsDryRunBadge')} />
                                    <Typography variant="caption">{t('hostAdminUpsDryRunNote')}</Typography>
                                </Stack>
                            </Alert>

                            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                <Button
                                    type="submit"
                                    size="small"
                                    variant="contained"
                                    disabled={actionsDisabled}
                                    data-testid="host-admin-ups-save-btn"
                                >
                                    {t('hostAdminUpsSaveBtn')}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    color="info"
                                    startIcon={<PlayArrowRoundedIcon aria-hidden="true" />}
                                    disabled={actionsDisabled}
                                    onClick={() => void runAction('ups-dry-run', {})}
                                    data-testid="host-admin-ups-dry-run-btn"
                                >
                                    {t('hostAdminUpsDryRunBtn')}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    startIcon={<RefreshRoundedIcon aria-hidden="true" />}
                                    disabled={actionsDisabled}
                                    onClick={() => void runAction('ups-status', {})}
                                    data-testid="host-admin-ups-status-btn"
                                >
                                    {t('hostAdminUpsStatusBtn')}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    color="warning"
                                    disabled={actionsDisabled}
                                    onClick={() =>
                                        openConfirm({
                                            title: t('hostAdminUpsConfirmDisableTitle'),
                                            body: t('hostAdminUpsConfirmDisableBody'),
                                            confirmLabel: t('hostAdminUpsDisableBtn'),
                                            confirmColor: 'warning',
                                            onConfirm: async () => {
                                                await runAction('ups-disable', {});
                                            },
                                        })
                                    }
                                    data-testid="host-admin-ups-disable-btn"
                                >
                                    {t('hostAdminUpsDisableBtn')}
                                </Button>
                            </Stack>
                        </Stack>
                    </Box>
                    {renderResultOutputBox(upsResult, 'host-admin-ups-result')}
                </CollapsibleAdminSection>

                {/* Section 2: TLS Certificate, 1-Click Root CA Download & Safe SAN Refresh */}
                <CollapsibleAdminSection
                    id={`${idPrefix}-sec-tls`}
                    testId="host-admin-tls-section"
                    title={t('hostAdminTlsSectionTitle')}
                    description={t('hostAdminTlsSectionDesc')}
                    icon={<LockRoundedIcon color="primary" fontSize="small" aria-hidden="true" />}
                    expanded={expandedMap.tls}
                    onToggle={() => toggleSection('tls')}
                    statusChip={
                        effectiveTlsStatus?.available ? (
                            <Chip
                                size="small"
                                color={
                                    effectiveTlsStatus.status === 'OK'
                                        ? 'success'
                                        : effectiveTlsStatus.status === 'WARNING'
                                            ? 'warning'
                                            : 'error'
                                }
                                label={effectiveTlsStatus.status}
                            />
                        ) : undefined
                    }
                >
                    <Stack spacing={1.75}>
                        {effectiveTlsStatus?.available ? (
                            <Box
                                component="dl"
                                sx={{
                                    display: 'grid',
                                    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
                                    gap: 1.25,
                                    m: 0,
                                }}
                            >
                                <Box>
                                    <Typography component="dt" variant="caption" color="text.secondary">
                                        {t('hostAdminTlsStatusLabel')}
                                    </Typography>
                                    <Typography component="dd" variant="body2" fontWeight={700} sx={{ m: 0 }}>
                                        {effectiveTlsStatus.status}
                                        {typeof effectiveTlsStatus.daysRemaining === 'number'
                                            ? ` · ${t('hostAdminTlsDaysRemaining', {
                                                days: Math.max(0, Math.floor(effectiveTlsStatus.daysRemaining)),
                                            })}`
                                            : ''}
                                    </Typography>
                                </Box>
                                {effectiveTlsStatus.notAfter && (
                                    <Box>
                                        <Typography component="dt" variant="caption" color="text.secondary">
                                            {t('hostAdminTlsExpiryLabel')}
                                        </Typography>
                                        <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                                            {formatUtcTimestamp(effectiveTlsStatus.notAfter, intlLocale)}
                                        </Typography>
                                    </Box>
                                )}
                                {effectiveTlsStatus.subject && (
                                    <Box>
                                        <Typography component="dt" variant="caption" color="text.secondary">
                                            {t('hostAdminTlsSubjectLabel')}
                                        </Typography>
                                        <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
                                            {effectiveTlsStatus.subject}
                                        </Typography>
                                    </Box>
                                )}
                                {effectiveTlsStatus.issuer && (
                                    <Box>
                                        <Typography component="dt" variant="caption" color="text.secondary">
                                            {t('hostAdminTlsIssuerLabel')}
                                        </Typography>
                                        <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
                                            {effectiveTlsStatus.issuer}
                                        </Typography>
                                    </Box>
                                )}
                                {effectiveTlsStatus.trustCertificateSha256 && (
                                    <Box sx={{ gridColumn: '1 / -1' }}>
                                        <Typography component="dt" variant="caption" color="text.secondary">
                                            {t('hostAdminTlsFingerprintLabel')}
                                        </Typography>
                                        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                                            <Typography
                                                component="dd"
                                                variant="caption"
                                                sx={{ m: 0, fontFamily: 'monospace', overflowWrap: 'anywhere' }}
                                                data-testid="host-admin-tls-fingerprint"
                                            >
                                                {effectiveTlsStatus.trustCertificateSha256}
                                            </Typography>
                                            <Button
                                                type="button"
                                                size="small"
                                                variant="text"
                                                startIcon={<ContentCopyRoundedIcon fontSize="small" aria-hidden="true" />}
                                                onClick={() => void copyText(effectiveTlsStatus.trustCertificateSha256 || '')}
                                            >
                                                {t('hostAdminCopyBtn')}
                                            </Button>
                                        </Stack>
                                    </Box>
                                )}
                                {activeTlsSans.length > 0 && (
                                    <Box sx={{ gridColumn: '1 / -1' }}>
                                        <Typography component="dt" variant="caption" color="text.secondary" display="block" sx={{ mb: 0.5 }}>
                                            {t('hostAdminTlsActiveSansLabel')}
                                        </Typography>
                                        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap data-testid="host-admin-tls-active-sans">
                                            {activeTlsSans.map((san) => (
                                                <Chip key={san} size="small" variant="outlined" label={san} sx={{ fontFamily: 'monospace' }} />
                                            ))}
                                        </Stack>
                                    </Box>
                                )}
                            </Box>
                        ) : (
                            <Alert severity="info" variant="outlined">
                                {t('hostAdminTlsUnavailable')}
                            </Alert>
                        )}

                        {/* 1-click Root CA download (works even if host agent bridge is offline) */}
                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                            <Button
                                component="a"
                                href={getGatewayTlsCertificateDownloadUrl('trust')}
                                download="oscar-site-root-ca.crt"
                                variant="contained"
                                size="small"
                                startIcon={<DownloadRoundedIcon aria-hidden="true" />}
                                data-testid="host-admin-tls-download-ca-btn"
                            >
                                {t('hostAdminTlsDownloadCaBtn')}
                            </Button>
                            {(effectiveTlsStatus?.chainLength ?? 0) > 1 && (
                                <Button
                                    component="a"
                                    href={getGatewayTlsCertificateDownloadUrl('chain')}
                                    download="oscar-gateway-chain.pem"
                                    variant="outlined"
                                    size="small"
                                    startIcon={<DownloadRoundedIcon aria-hidden="true" />}
                                    data-testid="host-admin-tls-download-chain-btn"
                                >
                                    {t('hostAdminTlsDownloadChainBtn')}
                                </Button>
                            )}
                        </Stack>

                        <Divider />

                        {/* Safe SAN Refresh form */}
                        <Box
                            component="form"
                            onSubmit={handleTlsRefreshSubmit}
                            aria-label={t('hostAdminTlsRefreshBtn')}
                            noValidate
                        >
                            <Stack spacing={1.25}>
                                <Alert severity="info" variant="outlined">
                                    {t('hostAdminTlsPreserveCaNote')}
                                </Alert>
                                <TextField
                                    fullWidth
                                    multiline
                                    minRows={2}
                                    size="small"
                                    label={t('hostAdminTlsSansInputLabel')}
                                    placeholder={t('hostAdminTlsSansInputPlaceholder')}
                                    helperText={t('hostAdminTlsSansInputHelper')}
                                    value={tlsSansInput}
                                    disabled={actionsDisabled}
                                    error={Boolean(tlsFormError)}
                                    onChange={(e) => {
                                        setTlsSansInput(e.target.value);
                                        setTlsFormError(null);
                                    }}
                                    data-testid="host-admin-tls-sans-input"
                                    inputProps={{
                                        autoCorrect: 'off',
                                        autoCapitalize: 'none',
                                        spellCheck: false,
                                    }}
                                />
                                {tlsFormError && (
                                    <Alert severity="error" role="alert" data-testid="host-admin-tls-error">
                                        {tlsFormError}
                                    </Alert>
                                )}
                                <Box>
                                    <Button
                                        type="submit"
                                        size="small"
                                        variant="outlined"
                                        disabled={actionsDisabled}
                                        data-testid="host-admin-tls-refresh-btn"
                                    >
                                        {t('hostAdminTlsRefreshBtn')}
                                    </Button>
                                </Box>
                            </Stack>
                        </Box>
                    </Stack>
                    {renderResultOutputBox(tlsRefreshResult, 'host-admin-tls-result')}
                </CollapsibleAdminSection>

                {/* Section 3: Cold-Tier Archive Status, Background Verify & Legal Retention Holds */}
                <CollapsibleAdminSection
                    id={`${idPrefix}-sec-archive`}
                    testId="host-admin-archive-section"
                    title={t('hostAdminArchiveSectionTitle')}
                    description={t('hostAdminArchiveSectionDesc')}
                    icon={<Inventory2RoundedIcon color="primary" fontSize="small" aria-hidden="true" />}
                    expanded={expandedMap.archive}
                    onToggle={() => toggleSection('archive')}
                >
                    <Stack spacing={1.5}>
                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                startIcon={<RefreshRoundedIcon aria-hidden="true" />}
                                disabled={actionsDisabled}
                                onClick={() => void runAction('archive-status', {})}
                                data-testid="host-admin-archive-status-btn"
                            >
                                {t('hostAdminArchiveStatusBtn')}
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                variant="contained"
                                startIcon={<VerifiedUserRoundedIcon aria-hidden="true" />}
                                disabled={actionsDisabled}
                                onClick={() => void runAction('archive-verify', {})}
                                data-testid="host-admin-archive-verify-btn"
                            >
                                {t('hostAdminArchiveVerifyBtn')}
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                startIcon={<GavelRoundedIcon aria-hidden="true" />}
                                disabled={actionsDisabled}
                                onClick={() => void runAction('archive-hold-list', {})}
                                data-testid="host-admin-archive-holds-refresh-btn"
                            >
                                {t('hostAdminArchiveHoldsRefreshBtn')}
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                color="secondary"
                                disabled={actionsDisabled}
                                onClick={openCreateHoldDialog}
                                data-testid="host-admin-archive-hold-open-create-btn"
                            >
                                {t('hostAdminArchiveHoldCreateOpenBtn')}
                            </Button>
                        </Stack>

                        {runningTask?.action === 'archive-verify' && (
                            <Alert severity="info" variant="outlined" data-testid="host-admin-archive-verify-progress">
                                {t('hostAdminArchiveVerifyProgress', {
                                    state: translateTaskState(runningTask.state),
                                })}
                            </Alert>
                        )}

                        {renderResultOutputBox(archiveStatusResult, 'host-admin-archive-status-result')}
                        {renderResultOutputBox(archiveVerifyResult, 'host-admin-archive-verify-result')}
                        {renderResultOutputBox(archiveHoldCreateResult, 'host-admin-archive-hold-create-result')}
                        {renderResultOutputBox(archiveHoldReleaseResult, 'host-admin-archive-hold-release-result')}

                        {/* Legal Holds Table */}
                        {mergedArchiveHolds.length > 0 ? (
                            <div
                                className="oscar-host-admin-table-wrap"
                                tabIndex={0}
                                role="region"
                                aria-label={t('hostAdminArchiveHoldsTableLabel')}
                                data-testid="host-admin-archive-holds-table"
                            >
                                <table className="oscar-host-admin-table">
                                    <thead>
                                        <tr style={{ backgroundColor: tableHeaderBg }}>
                                            <th scope="col">{t('hostAdminArchiveColHoldId')}</th>
                                            <th scope="col">{t('hostAdminArchiveColStoreKey')}</th>
                                            <th scope="col">{t('hostAdminArchiveColScope')}</th>
                                            <th scope="col">{t('hostAdminArchiveColReason')}</th>
                                            <th scope="col">{t('hostAdminArchiveColActions')}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {mergedArchiveHolds.map((hold) => (
                                            <tr key={hold.holdId}>
                                                <td style={{ fontFamily: 'monospace' }}>{hold.holdId}</td>
                                                <td>{hold.storeKey ?? '—'}</td>
                                                <td>{hold.idScope ?? '—'}</td>
                                                <td>{hold.reason ?? '—'}</td>
                                                <td>
                                                    <Button
                                                        type="button"
                                                        size="small"
                                                        variant="outlined"
                                                        color="warning"
                                                        disabled={actionsDisabled}
                                                        onClick={() => triggerReleaseHold(hold.holdId)}
                                                        data-testid={`host-admin-release-hold-${hold.holdId}`}
                                                    >
                                                        {t('hostAdminArchiveHoldReleaseBtn')}
                                                    </Button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ) : (
                            <Typography variant="body2" color="text.secondary">
                                {t('hostAdminArchiveHoldsEmpty')}
                            </Typography>
                        )}

                        {/* Direct release by UUID */}
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'flex-start' }}>
                            <TextField
                                size="small"
                                label={t('hostAdminArchiveHoldReleaseByIdLabel')}
                                placeholder={t('hostAdminArchiveHoldReleaseByIdPlaceholder')}
                                value={releaseHoldIdInput}
                                disabled={actionsDisabled}
                                onChange={(e) => {
                                    setReleaseHoldIdInput(e.target.value);
                                    setArchiveFormError(null);
                                }}
                                sx={{ minInlineSize: { xs: '100%', sm: 320 } }}
                                data-testid="host-admin-archive-hold-release-id-input"
                                inputProps={{
                                    autoCorrect: 'off',
                                    autoCapitalize: 'none',
                                    spellCheck: false,
                                }}
                            />
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                color="warning"
                                disabled={actionsDisabled || !releaseHoldIdInput.trim()}
                                onClick={() => triggerReleaseHold(releaseHoldIdInput)}
                                data-testid="host-admin-archive-hold-release-btn"
                                sx={{ minBlockSize: 40 }}
                            >
                                {t('hostAdminArchiveHoldReleaseBtn')}
                            </Button>
                        </Stack>

                        {archiveFormError && (
                            <Alert severity="error" role="alert" data-testid="host-admin-archive-error">
                                {archiveFormError}
                            </Alert>
                        )}

                        <Alert
                            severity="info"
                            variant="outlined"
                            data-testid="host-admin-archive-purge-cli-note"
                        >
                            {t('hostAdminArchivePurgeCliNote')}
                        </Alert>
                    </Stack>
                </CollapsibleAdminSection>

                {/* Section 4: Host Readiness, Host Health Agent & Redacted Container Logs */}
                <CollapsibleAdminSection
                    id={`${idPrefix}-sec-host`}
                    testId="host-admin-host-section"
                    title={t('hostAdminHostSectionTitle')}
                    description={t('hostAdminHostSectionDesc')}
                    icon={<TerminalRoundedIcon color="primary" fontSize="small" aria-hidden="true" />}
                    expanded={expandedMap.host}
                    onToggle={() => toggleSection('host')}
                >
                    <Stack spacing={2}>
                        {/* Host Readiness Check */}
                        <Box>
                            <Typography variant="subtitle2" component="h4" fontWeight={700} sx={{ mb: 1 }}>
                                {t('hostAdminHostCheckTitle')}
                            </Typography>
                            <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="contained"
                                    disabled={actionsDisabled}
                                    onClick={() => void runAction('host-check', { allowDhcp: hostCheckAllowDhcp })}
                                    data-testid="host-admin-host-check-btn"
                                >
                                    {t('hostAdminHostCheckBtn')}
                                </Button>
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            size="small"
                                            checked={hostCheckAllowDhcp}
                                            disabled={actionsDisabled}
                                            onChange={(_e, checked) => setHostCheckAllowDhcp(checked)}
                                            data-testid="host-admin-host-check-allow-dhcp"
                                        />
                                    }
                                    label={t('hostAdminHostCheckAllowDhcp')}
                                />
                            </Stack>

                            {hostCheckItems.length > 0 && (
                                <Box sx={{ mt: 1.5 }} data-testid="host-admin-host-check-list">
                                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                                        <Chip
                                            size="small"
                                            color="success"
                                            label={`${t('hostAdminHostCheckPass')}: ${hostCheckCounts.pass}`}
                                        />
                                        <Chip
                                            size="small"
                                            color="warning"
                                            label={`${t('hostAdminHostCheckWarn')}: ${hostCheckCounts.warn}`}
                                        />
                                        <Chip
                                            size="small"
                                            color="error"
                                            label={`${t('hostAdminHostCheckFail')}: ${hostCheckCounts.fail}`}
                                        />
                                        <Typography variant="caption" color="text.secondary">
                                            {t('hostAdminHostCheckSummary', {
                                                pass: hostCheckCounts.pass,
                                                warn: hostCheckCounts.warn,
                                                fail: hostCheckCounts.fail,
                                            })}
                                        </Typography>
                                    </Stack>

                                    <div
                                        className="oscar-host-admin-table-wrap"
                                        tabIndex={0}
                                        role="region"
                                        aria-label={t('hostAdminHostCheckTableLabel')}
                                    >
                                        <table className="oscar-host-admin-table">
                                            <thead>
                                                <tr style={{ backgroundColor: tableHeaderBg }}>
                                                    <th scope="col">{t('hostAdminHostCheckColStatus')}</th>
                                                    <th scope="col">{t('hostAdminHostCheckColDetail')}</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {hostCheckItems.map((chk, idx) => (
                                                    <tr key={`${chk.status}-${idx}`}>
                                                        <td>
                                                            <Chip
                                                                size="small"
                                                                color={
                                                                    chk.status === 'PASS'
                                                                        ? 'success'
                                                                        : chk.status === 'WARN'
                                                                            ? 'warning'
                                                                            : 'error'
                                                                }
                                                                icon={
                                                                    chk.status === 'PASS'
                                                                        ? <CheckCircleRoundedIcon aria-hidden="true" />
                                                                        : chk.status === 'WARN'
                                                                            ? <WarningAmberRoundedIcon aria-hidden="true" />
                                                                            : <ErrorRoundedIcon aria-hidden="true" />
                                                                }
                                                                label={
                                                                    chk.status === 'PASS'
                                                                        ? t('hostAdminHostCheckPass')
                                                                        : chk.status === 'WARN'
                                                                            ? t('hostAdminHostCheckWarn')
                                                                            : t('hostAdminHostCheckFail')
                                                                }
                                                            />
                                                        </td>
                                                        <td>{chk.message}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </Box>
                            )}
                            {renderResultOutputBox(hostCheckResult, 'host-admin-host-check-result', true)}
                        </Box>

                        <Divider />

                        {/* Host Health Telemetry */}
                        <Box>
                            <Typography variant="subtitle2" component="h4" fontWeight={700} sx={{ mb: 1 }}>
                                {t('hostAdminHostHealthTitle')}
                            </Typography>
                            <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    disabled={actionsDisabled}
                                    onClick={() =>
                                        void runAction('host-health-refresh', {
                                            ensureInstalled: hostHealthEnsureInstalled,
                                        })
                                    }
                                    data-testid="host-admin-host-health-refresh-btn"
                                >
                                    {t('hostAdminHostHealthRefreshBtn')}
                                </Button>
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            size="small"
                                            checked={hostHealthEnsureInstalled}
                                            disabled={actionsDisabled}
                                            onChange={(_e, checked) => setHostHealthEnsureInstalled(checked)}
                                            data-testid="host-admin-host-health-ensure-installed"
                                        />
                                    }
                                    label={t('hostAdminHostHealthEnsureInstalled')}
                                />
                            </Stack>
                            {renderResultOutputBox(hostHealthResult, 'host-admin-host-health-result')}
                        </Box>

                        <Divider />

                        {/* Redacted Container Logs Viewer */}
                        <Box
                            component="form"
                            onSubmit={handleFetchLogsSubmit}
                            aria-label={t('hostAdminLogsTitle')}
                            noValidate
                        >
                            <Typography variant="subtitle2" component="h4" fontWeight={700} sx={{ mb: 1 }}>
                                {t('hostAdminLogsTitle')}
                            </Typography>
                            <Stack
                                direction={{ xs: 'column', sm: 'row' }}
                                spacing={1.25}
                                alignItems={{ xs: 'stretch', sm: 'flex-start' }}
                                flexWrap="wrap"
                                useFlexGap
                            >
                                <FormControl size="small" sx={{ minInlineSize: 210 }}>
                                    <InputLabel id={`${idPrefix}-logs-service-label`}>
                                        {t('hostAdminLogsServiceLabel')}
                                    </InputLabel>
                                    <Select
                                        labelId={`${idPrefix}-logs-service-label`}
                                        label={t('hostAdminLogsServiceLabel')}
                                        value={logService}
                                        disabled={actionsDisabled}
                                        onChange={(e) => setLogService(e.target.value as HostAdminLogService)}
                                        data-testid="host-admin-logs-service"
                                    >
                                        {HOST_ADMIN_LOG_SERVICES.map((svc) => (
                                            <MenuItem key={svc} value={svc}>
                                                {svc === 'oscar'
                                                    ? t('hostAdminLogsServiceOscar')
                                                    : svc === 'postgres'
                                                        ? t('hostAdminLogsServicePostgres')
                                                        : t('hostAdminLogsServiceGateway')}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>

                                <TextField
                                    size="small"
                                    type="text"
                                    label={t('hostAdminLogsTailLabel')}
                                    helperText={t('hostAdminLogsTailHelper')}
                                    value={logTail}
                                    disabled={actionsDisabled}
                                    onChange={(e) => {
                                        setLogTail(e.target.value);
                                        setLogsFormError(null);
                                    }}
                                    sx={{ inlineSize: { xs: '100%', sm: 140 } }}
                                    data-testid="host-admin-logs-tail"
                                    inputProps={{ inputMode: 'numeric', autoCorrect: 'off' }}
                                />

                                <Button
                                    type="submit"
                                    size="small"
                                    variant="contained"
                                    disabled={actionsDisabled}
                                    data-testid="host-admin-logs-fetch-btn"
                                    sx={{ minBlockSize: 40 }}
                                >
                                    {t('hostAdminLogsFetchBtn')}
                                </Button>

                                {logsResult?.redactedOutput && (
                                    <Button
                                        type="button"
                                        size="small"
                                        variant="outlined"
                                        startIcon={<ContentCopyRoundedIcon fontSize="small" aria-hidden="true" />}
                                        onClick={() => void copyText(logsResult.redactedOutput || '')}
                                        data-testid="host-admin-logs-copy-btn"
                                        sx={{ minBlockSize: 40 }}
                                    >
                                        {t('hostAdminCopyBtn')}
                                    </Button>
                                )}
                            </Stack>

                            {logsFormError && (
                                <Alert severity="error" role="alert" sx={{ mt: 1 }} data-testid="host-admin-logs-error">
                                    {logsFormError}
                                </Alert>
                            )}

                            {logsResult?.redactedOutput && (
                                <pre
                                    className="oscar-host-admin-pre"
                                    tabIndex={0}
                                    role="region"
                                    aria-label={t('hostAdminLogsRegionLabel')}
                                    data-testid="host-admin-logs-output"
                                    style={{ marginTop: 12 }}
                                >
                                    {logsResult.redactedOutput}
                                </pre>
                            )}
                        </Box>
                    </Stack>
                </CollapsibleAdminSection>

                {/* Section 5: Read-Only Sensor-LAN Device Discovery */}
                <CollapsibleAdminSection
                    id={`${idPrefix}-sec-discover`}
                    testId="host-admin-discover-section"
                    title={t('hostAdminDiscoverSectionTitle')}
                    description={t('hostAdminDiscoverSectionDesc')}
                    icon={<RadarRoundedIcon color="primary" fontSize="small" aria-hidden="true" />}
                    expanded={expandedMap.discover}
                    onToggle={() => toggleSection('discover')}
                >
                    <Box
                        component="form"
                        onSubmit={handleDiscoverSubmit}
                        aria-label={t('hostAdminDiscoverSectionTitle')}
                        noValidate
                    >
                        <Stack spacing={1.5}>
                            <Alert severity="info" variant="outlined">
                                {t('hostAdminDiscoverReadOnlyNote')}
                            </Alert>

                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems={{ xs: 'stretch', sm: 'flex-start' }}>
                                <TextField
                                    size="small"
                                    type="text"
                                    label={t('hostAdminDiscoverIfaceLabel')}
                                    placeholder={t('hostAdminDiscoverIfacePlaceholder')}
                                    helperText={t('hostAdminDiscoverIfaceHelper')}
                                    value={discoverIface}
                                    disabled={actionsDisabled}
                                    onChange={(e) => {
                                        setDiscoverIface(e.target.value);
                                        setDiscoverFormError(null);
                                    }}
                                    sx={{ minInlineSize: { xs: '100%', sm: 260 } }}
                                    data-testid="host-admin-discover-iface"
                                    inputProps={{
                                        autoCorrect: 'off',
                                        autoCapitalize: 'none',
                                        spellCheck: false,
                                    }}
                                />
                                <Button
                                    type="submit"
                                    size="small"
                                    variant="contained"
                                    startIcon={<RadarRoundedIcon aria-hidden="true" />}
                                    disabled={actionsDisabled}
                                    data-testid="host-admin-discover-btn"
                                    sx={{ minBlockSize: 40 }}
                                >
                                    {t('hostAdminDiscoverScanBtn')}
                                </Button>
                            </Stack>

                            {discoverFormError && (
                                <Alert severity="error" role="alert" data-testid="host-admin-discover-error">
                                    {discoverFormError}
                                </Alert>
                            )}

                            {discoverResult && (
                                <Box data-testid="host-admin-discover-results">
                                    {discoveredDevices.length > 0 ? (
                                        <div
                                            className="oscar-host-admin-table-wrap"
                                            tabIndex={0}
                                            role="region"
                                            aria-label={t('hostAdminDiscoverTableLabel')}
                                        >
                                            <table className="oscar-host-admin-table">
                                                <thead>
                                                    <tr style={{ backgroundColor: tableHeaderBg }}>
                                                        <th scope="col">{t('hostAdminDiscoverColType')}</th>
                                                        <th scope="col">{t('hostAdminDiscoverColEndpoint')}</th>
                                                        <th scope="col">{t('hostAdminDiscoverColDetails')}</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {discoveredDevices.map((dev, idx) => (
                                                        <tr key={`${dev.endpoint}-${idx}`}>
                                                            <td>
                                                                <Chip size="small" variant="outlined" label={dev.kind} />
                                                            </td>
                                                            <td style={{ fontFamily: 'monospace' }}>{dev.endpoint}</td>
                                                            <td>{dev.details || '—'}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <Typography variant="body2" color="text.secondary">
                                            {t('hostAdminDiscoverEmpty')}
                                        </Typography>
                                    )}
                                    {renderResultOutputBox(discoverResult, 'host-admin-discover-raw', true)}
                                </Box>
                            )}
                        </Stack>
                    </Box>
                </CollapsibleAdminSection>

                {/* Section 6: Zero-Trust Hub Enrollment & Optional CAS RPM Proxy */}
                <CollapsibleAdminSection
                    id={`${idPrefix}-sec-remote`}
                    testId="host-admin-remote-section"
                    title={t('hostAdminRemoteSectionTitle')}
                    description={t('hostAdminRemoteSectionDesc')}
                    icon={<HubRoundedIcon color="primary" fontSize="small" aria-hidden="true" />}
                    expanded={expandedMap.remote}
                    onToggle={() => toggleSection('remote')}
                >
                    <Stack spacing={2}>
                        <Box>
                            <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap sx={{ mb: 1.25 }}>
                                <Typography variant="subtitle2" component="h4" fontWeight={700}>
                                    {t('hostAdminRemoteEnrollHeading')}
                                </Typography>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    startIcon={<RefreshRoundedIcon aria-hidden="true" />}
                                    disabled={actionsDisabled}
                                    onClick={() => void runAction('remote-access-status', {})}
                                    data-testid="host-admin-remote-status-btn"
                                >
                                    {t('hostAdminRemoteStatusBtn')}
                                </Button>
                            </Stack>

                            <Box
                                component="form"
                                onSubmit={handleRemoteEnrollSubmit}
                                aria-label={t('hostAdminRemoteEnrollHeading')}
                                noValidate
                            >
                                <Stack spacing={1.5}>
                                    <Box
                                        sx={{
                                            display: 'grid',
                                            gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))',
                                            gap: 1.5,
                                        }}
                                    >
                                        <TextField
                                            size="small"
                                            required
                                            type="text"
                                            label={t('hostAdminRemoteDomainLabel')}
                                            placeholder={t('hostAdminRemoteDomainPlaceholder')}
                                            value={remoteDomain}
                                            disabled={actionsDisabled}
                                            onChange={(e) => {
                                                setRemoteDomain(e.target.value);
                                                setRemoteFormError(null);
                                            }}
                                            data-testid="host-admin-remote-domain"
                                            inputProps={{
                                                autoCorrect: 'off',
                                                autoCapitalize: 'none',
                                                spellCheck: false,
                                            }}
                                        />

                                        <TextField
                                            size="small"
                                            required
                                            type="text"
                                            label={t('hostAdminRemoteServiceLabel')}
                                            placeholder={t('hostAdminRemoteServicePlaceholder')}
                                            value={remoteService}
                                            disabled={actionsDisabled}
                                            onChange={(e) => {
                                                setRemoteService(e.target.value);
                                                setRemoteFormError(null);
                                            }}
                                            data-testid="host-admin-remote-service"
                                            inputProps={{
                                                autoCorrect: 'off',
                                                autoCapitalize: 'none',
                                                spellCheck: false,
                                            }}
                                        />

                                        <TextField
                                            size="small"
                                            type="url"
                                            label={t('hostAdminRemoteLoginUrlLabel')}
                                            placeholder={t('hostAdminRemoteLoginUrlPlaceholder')}
                                            value={remoteLoginUrl}
                                            disabled={actionsDisabled}
                                            onChange={(e) => {
                                                setRemoteLoginUrl(e.target.value);
                                                setRemoteFormError(null);
                                            }}
                                            data-testid="host-admin-remote-login-url"
                                            inputProps={{
                                                autoCorrect: 'off',
                                                autoCapitalize: 'none',
                                                spellCheck: false,
                                            }}
                                        />

                                        <TextField
                                            size="small"
                                            required
                                            type={showRemoteAuthKey ? 'text' : 'password'}
                                            label={t('hostAdminRemoteAuthKeyLabel')}
                                            value={remoteAuthKey}
                                            disabled={actionsDisabled}
                                            onChange={(e) => {
                                                setRemoteAuthKey(e.target.value);
                                                setRemoteFormError(null);
                                            }}
                                            data-testid="host-admin-remote-auth-key"
                                            inputProps={{
                                                'data-testid': 'host-admin-remote-auth-key-input',
                                                autoComplete: 'new-password',
                                                autoCorrect: 'off',
                                                autoCapitalize: 'none',
                                                spellCheck: false,
                                            }}
                                            InputProps={{
                                                endAdornment: (
                                                    <InputAdornment position="end">
                                                        <IconButton
                                                            type="button"
                                                            size="small"
                                                            edge="end"
                                                            aria-pressed={showRemoteAuthKey}
                                                            aria-label={
                                                                showRemoteAuthKey
                                                                    ? t('hostAdminRemoteHideKeyAria')
                                                                    : t('hostAdminRemoteShowKeyAria')
                                                            }
                                                            onClick={() => setShowRemoteAuthKey((prev) => !prev)}
                                                        >
                                                            {showRemoteAuthKey
                                                                ? <VisibilityOffRoundedIcon fontSize="small" aria-hidden="true" />
                                                                : <VisibilityRoundedIcon fontSize="small" aria-hidden="true" />}
                                                        </IconButton>
                                                    </InputAdornment>
                                                ),
                                            }}
                                        />
                                    </Box>

                                    <Alert severity="info" variant="outlined" icon={<ShieldRoundedIcon aria-hidden="true" />}>
                                        {t('hostAdminRemoteAuthKeyShredNote')}
                                    </Alert>

                                    {remoteFormError && (
                                        <Alert severity="error" role="alert" data-testid="host-admin-remote-error">
                                            {remoteFormError}
                                        </Alert>
                                    )}

                                    <Box>
                                        <Button
                                            type="submit"
                                            size="small"
                                            variant="contained"
                                            disabled={actionsDisabled}
                                            data-testid="host-admin-remote-enroll-btn"
                                        >
                                            {t('hostAdminRemoteEnrollBtn')}
                                        </Button>
                                    </Box>
                                </Stack>
                            </Box>
                            {renderResultOutputBox(remoteResult, 'host-admin-remote-result')}
                        </Box>

                        <Divider />

                        {/* Optional CAS RPM Edge Proxy */}
                        <Box>
                            <Typography variant="subtitle2" component="h4" fontWeight={700} sx={{ mb: 1 }}>
                                {t('hostAdminRpmProxyHeading')}
                            </Typography>
                            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    disabled={actionsDisabled}
                                    onClick={() => void runAction('rpm-proxy-status', {})}
                                    data-testid="host-admin-rpm-proxy-status-btn"
                                >
                                    {t('hostAdminRpmProxyStatusBtn')}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    color="warning"
                                    disabled={actionsDisabled}
                                    onClick={() =>
                                        openConfirm({
                                            title: t('hostAdminRpmProxyConfirmRestartTitle'),
                                            body: t('hostAdminRpmProxyConfirmRestartBody'),
                                            confirmLabel: t('hostAdminRpmProxyRestartBtn'),
                                            confirmColor: 'warning',
                                            onConfirm: async () => {
                                                await runAction('rpm-proxy-restart', {});
                                            },
                                        })
                                    }
                                    data-testid="host-admin-rpm-proxy-restart-btn"
                                >
                                    {t('hostAdminRpmProxyRestartBtn')}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    color="error"
                                    disabled={actionsDisabled}
                                    onClick={() =>
                                        openConfirm({
                                            title: t('hostAdminRpmProxyConfirmStopTitle'),
                                            body: t('hostAdminRpmProxyConfirmStopBody'),
                                            confirmLabel: t('hostAdminRpmProxyStopBtn'),
                                            confirmColor: 'error',
                                            onConfirm: async () => {
                                                await runAction('rpm-proxy-stop', {});
                                            },
                                        })
                                    }
                                    data-testid="host-admin-rpm-proxy-stop-btn"
                                >
                                    {t('hostAdminRpmProxyStopBtn')}
                                </Button>
                            </Stack>
                            {renderResultOutputBox(rpmProxyResult, 'host-admin-rpm-proxy-result')}
                        </Box>
                    </Stack>
                </CollapsibleAdminSection>

                {/* Collapsible Recent Host-Admin Tasks Audit Strip */}
                <Paper variant="outlined" sx={{ borderRadius: 1.5, overflow: 'hidden' }} data-testid="host-admin-recent-tasks">
                    <Typography component="h3" variant="subtitle2" sx={{ m: 0 }}>
                        <ButtonBase
                            type="button"
                            aria-expanded={recentTasksOpen}
                            aria-controls={`${idPrefix}-recent-tasks-panel`}
                            onClick={() => setRecentTasksOpen((prev) => !prev)}
                            data-testid="host-admin-recent-tasks-toggle"
                            sx={{
                                inlineSize: '100%',
                                justifyContent: 'space-between',
                                px: 2,
                                py: 1.1,
                                textAlign: 'left',
                                minBlockSize: 44,
                                '&:hover': { bgcolor: 'action.hover' },
                                '&:focus-visible': {
                                    outline: '2px solid',
                                    outlineColor: 'primary.main',
                                    outlineOffset: '-2px',
                                },
                            }}
                        >
                            <Stack direction="row" spacing={1} alignItems="center">
                                <HistoryRoundedIcon fontSize="small" color="action" aria-hidden="true" />
                                <Typography component="span" variant="subtitle2" fontWeight={700}>
                                    {t('hostAdminRecentTasksTitle', { count: recentTasks.length })}
                                </Typography>
                            </Stack>
                            {recentTasksOpen
                                ? <ExpandLessRoundedIcon fontSize="small" aria-hidden="true" />
                                : <ExpandMoreRoundedIcon fontSize="small" aria-hidden="true" />}
                        </ButtonBase>
                    </Typography>
                    <Collapse in={recentTasksOpen}>
                        <Box
                            id={`${idPrefix}-recent-tasks-panel`}
                            sx={{ p: 1.75, borderTop: '1px solid', borderColor: 'divider' }}
                        >
                            {recentTasks.length === 0 ? (
                                <Typography variant="body2" color="text.secondary">
                                    {t('hostAdminRecentEmpty')}
                                </Typography>
                            ) : (
                                <div
                                    className="oscar-host-admin-table-wrap"
                                    tabIndex={0}
                                    role="region"
                                    aria-label={t('hostAdminRecentTasksTableLabel')}
                                >
                                    <table className="oscar-host-admin-table">
                                        <thead>
                                            <tr style={{ backgroundColor: tableHeaderBg }}>
                                                <th scope="col">{t('hostAdminRecentColAction')}</th>
                                                <th scope="col">{t('hostAdminRecentColState')}</th>
                                                <th scope="col">{t('hostAdminRecentColActor')}</th>
                                                <th scope="col">{t('hostAdminRecentColTime')}</th>
                                                <th scope="col">{t('hostAdminRecentColExit')}</th>
                                                <th scope="col">{t('hostAdminRecentColSummary')}</th>
                                                <th scope="col">{t('hostAdminRecentColInspect')}</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {recentTasks.map((task) => (
                                                <tr key={task.requestId}>
                                                    <td style={{ fontFamily: 'monospace' }}>{task.action}</td>
                                                    <td>
                                                        <Chip
                                                            size="small"
                                                            color={
                                                                task.state === 'SUCCEEDED'
                                                                    ? 'success'
                                                                    : task.state === 'FAILED'
                                                                        ? 'error'
                                                                        : 'info'
                                                            }
                                                            label={translateTaskState(task.state)}
                                                        />
                                                    </td>
                                                    <td>{task.requestedBy || '—'}</td>
                                                    <td>
                                                        {formatUtcTimestamp(
                                                            task.completedAtUtc || task.startedAtUtc || task.requestedAtUtc,
                                                            intlLocale
                                                        )}
                                                    </td>
                                                    <td>{task.exitCode ?? '—'}</td>
                                                    <td>{task.summary || '—'}</td>
                                                    <td>
                                                        <Button
                                                            type="button"
                                                            size="small"
                                                            variant="text"
                                                            onClick={() => void handleInspectRecentTask(task.requestId)}
                                                        >
                                                            {t('hostAdminRecentViewOutputBtn')}
                                                        </Button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                            {renderResultOutputBox(inspectedResult ?? undefined, 'host-admin-inspected-task-result')}
                        </Box>
                    </Collapse>
                </Paper>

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
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
                        {pendingConfirm?.body || ''}
                    </Typography>
                    <form method="dialog">
                        <Stack direction="row" spacing={1.5} justifyContent="flex-end">
                            <Button
                                type="submit"
                                value="cancel"
                                variant="outlined"
                                autoFocus
                                data-testid="host-admin-confirm-cancel-btn"
                            >
                                {t('hostAdminCancelBtn')}
                            </Button>
                            <Button
                                type="submit"
                                value="confirm"
                                variant="contained"
                                color={pendingConfirm?.confirmColor || 'primary'}
                                data-testid="host-admin-confirm-ok-btn"
                            >
                                {pendingConfirm?.confirmLabel || t('hostAdminConfirmBtn')}
                            </Button>
                        </Stack>
                    </form>
                </div>
            </dialog>

            {/* Native modal <dialog> for creating a Legal Retention Hold */}
            <dialog
                ref={createHoldDialogRef}
                aria-labelledby={`${idPrefix}-create-hold-title`}
                data-testid="host-admin-create-hold-dialog"
                className="oscar-host-admin-dialog"
                style={{
                    backgroundColor: theme.palette.background.paper,
                    color: theme.palette.text.primary,
                    borderColor: theme.palette.divider,
                }}
            >
                <div className="oscar-host-admin-dialog-body">
                    <Typography
                        id={`${idPrefix}-create-hold-title`}
                        variant="h6"
                        component="h1"
                        sx={{ fontWeight: 700, mb: 0.75 }}
                    >
                        {t('hostAdminArchiveCreateDialogTitle')}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                        {t('hostAdminArchiveCreateDialogBody')}
                    </Typography>
                    <Box
                        component="form"
                        onSubmit={(e) => void handleCreateHoldSubmit(e)}
                        aria-labelledby={`${idPrefix}-create-hold-title`}
                        noValidate
                    >
                        <Stack spacing={1.5}>
                            <TextField
                                size="small"
                                required
                                label={t('hostAdminArchiveStoreKeyLabel')}
                                helperText={t('hostAdminArchiveStoreKeyHelper')}
                                value={holdStoreKey}
                                onChange={(e) => {
                                    setHoldStoreKey(e.target.value);
                                    setCreateHoldError(null);
                                }}
                                data-testid="host-admin-create-hold-store-key"
                                inputProps={{
                                    autoCorrect: 'off',
                                    autoCapitalize: 'none',
                                    spellCheck: false,
                                }}
                            />
                            <TextField
                                size="small"
                                required
                                type="text"
                                label={t('hostAdminArchiveIdScopeLabel')}
                                helperText={t('hostAdminArchiveIdScopeHelper')}
                                value={holdIdScope}
                                onChange={(e) => {
                                    setHoldIdScope(e.target.value);
                                    setCreateHoldError(null);
                                }}
                                data-testid="host-admin-create-hold-id-scope"
                                inputProps={{ inputMode: 'numeric', autoCorrect: 'off' }}
                            />
                            <TextField
                                size="small"
                                required
                                label={t('hostAdminArchiveGenerationLabel')}
                                helperText={t('hostAdminArchiveGenerationHelper')}
                                value={holdGeneration}
                                onChange={(e) => {
                                    setHoldGeneration(e.target.value);
                                    setCreateHoldError(null);
                                }}
                                data-testid="host-admin-create-hold-generation"
                                inputProps={{
                                    autoCorrect: 'off',
                                    autoCapitalize: 'none',
                                    spellCheck: false,
                                }}
                            />
                            <TextField
                                size="small"
                                required
                                multiline
                                minRows={2}
                                label={t('hostAdminArchiveReasonLabel')}
                                helperText={t('hostAdminArchiveReasonHelper')}
                                value={holdReason}
                                onChange={(e) => {
                                    setHoldReason(e.target.value);
                                    setCreateHoldError(null);
                                }}
                                data-testid="host-admin-create-hold-reason"
                            />
                            {createHoldError && (
                                <Alert severity="error" role="alert" data-testid="host-admin-create-hold-error">
                                    {createHoldError}
                                </Alert>
                            )}
                            <Stack direction="row" spacing={1.5} justifyContent="flex-end" sx={{ pt: 0.5 }}>
                                <Button
                                    type="button"
                                    variant="outlined"
                                    autoFocus
                                    onClick={() => createHoldDialogRef.current?.close('cancel')}
                                    data-testid="host-admin-create-hold-cancel-btn"
                                >
                                    {t('hostAdminCancelBtn')}
                                </Button>
                                <Button
                                    type="submit"
                                    variant="contained"
                                    data-testid="host-admin-create-hold-submit-btn"
                                >
                                    {t('hostAdminArchiveCreateSubmitBtn')}
                                </Button>
                            </Stack>
                        </Stack>
                    </Box>
                </div>
            </dialog>
        </Paper>
    );
}
