"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import {
    Alert,
    Box,
    Button,
    Checkbox,
    Chip,
    Divider,
    FormControl,
    FormControlLabel,
    InputLabel,
    MenuItem,
    Select,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import TerminalRoundedIcon from '@mui/icons-material/TerminalRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import {
    extractHostCheckItems,
    HOST_ADMIN_LOG_SERVICES,
    type HostAdminLogService,
    type HostAdminTaskResult,
} from '@/lib/data/oscar/HostAdminApi';
import {
    CollapsibleAdminSection,
    HostAdminResultOutputBox,
    type HostAdminRunActionFn,
    type HostAdminTranslateFn,
    type PendingConfirmRequest,
} from '@/app/_components/health/host-admin/hostAdminShared';
import type { HostHealthSnapshot } from '@/lib/data/oscar/SubsystemDiagnosticsApi';

const WAIT_FOR_IDLE_PRESETS = [0, 600, 1800, 3600] as const;

function formatCompactBytes(bytes: number | null | undefined, intlLocale: string): string | null {
    if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return null;
    const gib = bytes / (1024 * 1024 * 1024);
    if (gib >= 1) {
        return `${new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 1, minimumFractionDigits: 1 }).format(gib)} GiB`;
    }
    const mib = bytes / (1024 * 1024);
    return `${new Intl.NumberFormat(intlLocale, { maximumFractionDigits: 0 }).format(mib)} MiB`;
}

export interface HostAdminSystemLogsCardProps {
    idPrefix: string;
    intlLocale?: string;
    t: HostAdminTranslateFn;
    expanded: boolean;
    onToggle: () => void;
    actionsDisabled: boolean;
    tableHeaderBg: string;
    hostCheckResult: HostAdminTaskResult | undefined;
    hostHealthResult: HostAdminTaskResult | undefined;
    logsResult: HostAdminTaskResult | undefined;
    showWslVhdxCompact?: boolean;
    showLinuxOsPatch?: boolean;
    linuxOsPatchOfflineFallback?: boolean;
    linuxOsPatchActionsDisabled?: boolean;
    hostSnapshot?: HostHealthSnapshot | null;
    wslVhdxCompactResult?: HostAdminTaskResult | undefined;
    osPatchCheckResult?: HostAdminTaskResult | undefined;
    osPatchApplyResult?: HostAdminTaskResult | undefined;
    osPatchManifestResult?: HostAdminTaskResult | undefined;
    copyText: (text: string) => Promise<void>;
    runAction: HostAdminRunActionFn;
    openConfirm?: (req: PendingConfirmRequest) => void;
}

export default function HostAdminSystemLogsCard({
    idPrefix,
    intlLocale = 'en-US',
    t,
    expanded,
    onToggle,
    actionsDisabled,
    tableHeaderBg,
    hostCheckResult,
    hostHealthResult,
    logsResult,
    showWslVhdxCompact = false,
    showLinuxOsPatch = false,
    linuxOsPatchOfflineFallback = false,
    linuxOsPatchActionsDisabled,
    hostSnapshot,
    wslVhdxCompactResult,
    osPatchCheckResult,
    osPatchApplyResult,
    osPatchManifestResult,
    copyText,
    runAction,
    openConfirm,
}: HostAdminSystemLogsCardProps) {
    const [hostCheckAllowDhcp, setHostCheckAllowDhcp] = React.useState<boolean>(false);
    const [hostHealthEnsureInstalled, setHostHealthEnsureInstalled] = React.useState<boolean>(true);
    const [logService, setLogService] = React.useState<HostAdminLogService>('oscar');
    const [logTail, setLogTail] = React.useState<string>('200');
    const [logsFormError, setLogsFormError] = React.useState<string | null>(null);
    const [waitForIdleSeconds, setWaitForIdleSeconds] = React.useState<number>(600);
    const [osPatchIncludeDocker, setOsPatchIncludeDocker] = React.useState<boolean>(true);
    const [osPatchRebootIfRequired, setOsPatchRebootIfRequired] = React.useState<boolean>(false);
    const [osPatchAckTpm2, setOsPatchAckTpm2] = React.useState<boolean>(false);
    const [osPatchWaitSeconds, setOsPatchWaitSeconds] = React.useState<number>(600);

    const effectiveOsPatchDisabled = linuxOsPatchActionsDisabled ?? actionsDisabled;
    const hostBootFreeLabel = formatCompactBytes(hostSnapshot?.hostBootFreeBytes, intlLocale);
    const tpm2LuksActive = hostSnapshot?.hostOsTpm2LuksActive === true
        || Boolean((osPatchCheckResult?.data as Record<string, unknown> | undefined)?.tpm2BootloaderWarning);

    const handleRequestOsPatchApply = () => {
        const trigger = async () => {
            await runAction('os-patch-apply', {
                confirm: 'PATCH',
                includeDocker: osPatchIncludeDocker,
                includeDockerMajor: false,
                rebootIfRequired: osPatchRebootIfRequired,
                ackTpm2RecoveryKey: osPatchAckTpm2,
                waitForIdleSeconds: osPatchWaitSeconds,
            });
        };
        if (!openConfirm) {
            void trigger();
            return;
        }
        const rebootNote = osPatchRebootIfRequired
            ? t('hostAdminOsPatchConfirmRebootNote')
            : t('hostAdminOsPatchConfirmNoRebootNote');
        openConfirm({
            title: t('hostAdminOsPatchConfirmTitle'),
            body: `${t('hostAdminOsPatchConfirmBody')} ${rebootNote}`,
            confirmLabel: t('hostAdminOsPatchConfirmBtn'),
            confirmColor: 'warning',
            requiredConfirmText: 'PATCH',
            onConfirm: trigger,
        });
    };

    const vhdxPhysicalLabel = formatCompactBytes(hostSnapshot?.wslVhdxBytes, intlLocale);
    const vhdxExt4Label = formatCompactBytes(hostSnapshot?.wslVhdxExt4UsedBytes, intlLocale);
    const computedSlackBytes =
        typeof hostSnapshot?.wslVhdxSlackBytes === 'number'
            ? hostSnapshot.wslVhdxSlackBytes
            : typeof hostSnapshot?.wslVhdxBytes === 'number' && typeof hostSnapshot?.wslVhdxExt4UsedBytes === 'number'
                ? Math.max(0, hostSnapshot.wslVhdxBytes - hostSnapshot.wslVhdxExt4UsedBytes)
                : null;
    const vhdxSlackLabel = formatCompactBytes(computedSlackBytes, intlLocale);

    const handleRequestVhdxCompact = () => {
        const trigger = async () => {
            await runAction('wsl-vhdx-compact', {
                confirm: 'COMPACT',
                waitForIdleSeconds,
            });
        };
        if (!openConfirm) {
            void trigger();
            return;
        }
        const summaryLine = vhdxPhysicalLabel && vhdxExt4Label && vhdxSlackLabel
            ? t('hostAdminVhdxCompactConfirmStats', {
                vhdx: vhdxPhysicalLabel,
                ext4: vhdxExt4Label,
                slack: vhdxSlackLabel,
            })
            : t('hostAdminVhdxCompactConfirmStatsFallback');
        openConfirm({
            title: t('hostAdminVhdxCompactConfirmTitle'),
            body: `${summaryLine} ${t('hostAdminVhdxCompactConfirmBody')}`,
            confirmLabel: t('hostAdminVhdxCompactConfirmBtn'),
            confirmColor: 'warning',
            requiredConfirmText: 'COMPACT',
            onConfirm: trigger,
        });
    };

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

    return (
        <CollapsibleAdminSection
            id={`${idPrefix}-sec-host`}
            testId="host-admin-host-section"
            title={t('hostAdminHostSectionTitle')}
            description={
                showLinuxOsPatch
                    ? `${t('hostAdminHostSectionDesc')} · ${t('hostAdminOsPatchTitle')}`
                    : t('hostAdminHostSectionDesc')
            }
            icon={<TerminalRoundedIcon color="primary" fontSize="small" aria-hidden="true" />}
            expanded={expanded}
            onToggle={onToggle}
        >
            <Stack spacing={2}>
                {/* Host Readiness Check */}
                <Box>
                    <Typography
                        variant="subtitle2"
                        component="h4"
                        sx={{
                            fontWeight: 700,
                            mb: 1
                        }}>
                        {t('hostAdminHostCheckTitle')}
                    </Typography>
                    <Stack
                        direction="row"
                        spacing={1.5}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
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
                            <Stack
                                direction="row"
                                spacing={1}
                                useFlexGap
                                sx={{
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                    mb: 1
                                }}>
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
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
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
                    <HostAdminResultOutputBox
                        result={hostCheckResult}
                        testId="host-admin-host-check-result"
                        t={t}
                        collapsible
                    />
                </Box>

                <Divider />

                {/* Host Health Telemetry */}
                <Box>
                    <Typography
                        variant="subtitle2"
                        component="h4"
                        sx={{
                            fontWeight: 700,
                            mb: 1
                        }}>
                        {t('hostAdminHostHealthTitle')}
                    </Typography>
                    <Stack
                        direction="row"
                        spacing={1.5}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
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
                    <HostAdminResultOutputBox result={hostHealthResult} testId="host-admin-host-health-result" t={t} />
                </Box>

                {/* Windows-Only Guided WSL 2 VHDX Storage Reality & Safe Compaction */}
                {showWslVhdxCompact && (
                    <>
                        <Divider />
                        <Box data-testid="host-admin-wsl-vhdx-section">
                            <Typography
                                variant="subtitle2"
                                component="h4"
                                sx={{
                                    fontWeight: 700,
                                    mb: 0.5
                                }}>
                                {t('hostAdminVhdxTitle')}
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{
                                    color: "text.secondary",
                                    mb: 1.25
                                }}>
                                {t('hostAdminVhdxDesc')}
                            </Typography>
                            {(vhdxPhysicalLabel || vhdxExt4Label || vhdxSlackLabel) && (
                                <Stack
                                    direction="row"
                                    spacing={1}
                                    useFlexGap
                                    data-testid="host-admin-wsl-vhdx-stats"
                                    sx={{
                                        flexWrap: "wrap",
                                        mb: 1.5
                                    }}>
                                    {vhdxPhysicalLabel && (
                                        <Chip
                                            size="small"
                                            variant="outlined"
                                            label={t('hostAdminVhdxChipPhysical', { size: vhdxPhysicalLabel })}
                                        />
                                    )}
                                    {vhdxExt4Label && (
                                        <Chip
                                            size="small"
                                            variant="outlined"
                                            color="primary"
                                            label={t('hostAdminVhdxChipActive', { size: vhdxExt4Label })}
                                        />
                                    )}
                                    {vhdxSlackLabel && (
                                        <Chip
                                            size="small"
                                            variant="outlined"
                                            color="info"
                                            label={t('hostAdminVhdxChipSlack', { size: vhdxSlackLabel })}
                                        />
                                    )}
                                </Stack>
                            )}
                            <Stack
                                direction={{ xs: 'column', sm: 'row' }}
                                spacing={1.25}
                                useFlexGap
                                sx={{
                                    alignItems: { xs: 'stretch', sm: 'center' },
                                    flexWrap: "wrap"
                                }}>
                                <FormControl size="small" sx={{ minInlineSize: 220 }}>
                                    <InputLabel id={`${idPrefix}-vhdx-wait-label`}>
                                        {t('hostAdminVhdxWaitLabel')}
                                    </InputLabel>
                                    <Select
                                        labelId={`${idPrefix}-vhdx-wait-label`}
                                        label={t('hostAdminVhdxWaitLabel')}
                                        value={waitForIdleSeconds}
                                        disabled={actionsDisabled}
                                        onChange={(e) => setWaitForIdleSeconds(Number(e.target.value))}
                                        data-testid="host-admin-wsl-vhdx-wait-select"
                                    >
                                        {WAIT_FOR_IDLE_PRESETS.map((secs) => (
                                            <MenuItem key={secs} value={secs}>
                                                {secs === 0
                                                    ? t('hostAdminVhdxWaitImmediate')
                                                    : t('hostAdminVhdxWaitMinutes', { minutes: Math.round(secs / 60) })}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    color="warning"
                                    disabled={actionsDisabled}
                                    onClick={handleRequestVhdxCompact}
                                    data-testid="host-admin-wsl-vhdx-compact-btn"
                                    sx={{ minBlockSize: 40 }}
                                >
                                    {t('hostAdminVhdxCompactBtn')}
                                </Button>
                            </Stack>
                            <HostAdminResultOutputBox
                                result={wslVhdxCompactResult}
                                testId="host-admin-wsl-vhdx-compact-result"
                                t={t}
                                collapsible
                            />
                        </Box>
                    </>
                )}

                {showLinuxOsPatch && (
                    <>
                        <Divider />
                        <Box data-testid="host-admin-linux-os-patch-section">
                            <Typography
                                variant="subtitle2"
                                component="h4"
                                sx={{
                                    fontWeight: 700,
                                    mb: 0.75
                                }}>
                                {t('hostAdminOsPatchTitle')}
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{
                                    color: 'text.secondary',
                                    mb: 1.25
                                }}>
                                {t('hostAdminOsPatchDesc')}
                            </Typography>
                            {linuxOsPatchOfflineFallback && (
                                <Alert
                                    severity="info"
                                    sx={{ mb: 1.25 }}
                                    data-testid="host-admin-os-patch-offline-notice"
                                >
                                    {t('hostAdminOsPatchOfflineNotice')}
                                </Alert>
                            )}
                            <Stack
                                direction="row"
                                spacing={0.75}
                                useFlexGap
                                sx={{ flexWrap: 'wrap', mb: 1.25 }}
                            >
                                {hostBootFreeLabel && (
                                    <Chip
                                        size="small"
                                        variant="outlined"
                                        color={(hostSnapshot?.hostBootFreeBytes ?? 0) < 350 * 1024 * 1024 ? 'warning' : 'default'}
                                        label={t('hostAdminOsPatchChipBoot', { size: hostBootFreeLabel })}
                                        data-testid="host-admin-os-patch-chip-boot"
                                    />
                                )}
                                {typeof hostSnapshot?.hostOsPendingSecurityUpdates === 'number' && (
                                    <Chip
                                        size="small"
                                        variant="outlined"
                                        color={hostSnapshot.hostOsPendingSecurityUpdates > 0 ? 'warning' : 'success'}
                                        label={t('hostAdminOsPatchChipSecurity', {
                                            count: Math.round(hostSnapshot.hostOsPendingSecurityUpdates),
                                        })}
                                        data-testid="host-admin-os-patch-chip-security"
                                    />
                                )}
                                {hostSnapshot?.hostOsRebootRequired && (
                                    <Chip
                                        size="small"
                                        color="warning"
                                        label={t('hostAdminOsPatchChipReboot')}
                                        data-testid="host-admin-os-patch-chip-reboot"
                                    />
                                )}
                                {typeof hostSnapshot?.hostOsDockerHeld === 'boolean' && (
                                    <Chip
                                        size="small"
                                        variant="outlined"
                                        color={hostSnapshot.hostOsDockerHeld ? 'success' : 'warning'}
                                        label={hostSnapshot.hostOsDockerHeld
                                            ? t('hostAdminOsPatchChipDockerHeld')
                                            : t('hostAdminOsPatchChipDockerUnheld')}
                                        data-testid="host-admin-os-patch-chip-docker-hold"
                                    />
                                )}
                                {hostSnapshot?.hostOsLtsEolDate && (
                                    <Chip
                                        size="small"
                                        variant="outlined"
                                        label={t('hostAdminOsPatchChipEol', { date: hostSnapshot.hostOsLtsEolDate })}
                                        data-testid="host-admin-os-patch-chip-eol"
                                    />
                                )}
                            </Stack>
                            {tpm2LuksActive && osPatchRebootIfRequired && (
                                <Alert
                                    severity="warning"
                                    sx={{ mb: 1.25 }}
                                    data-testid="host-admin-os-patch-tpm2-alert"
                                >
                                    {t('hostAdminOsPatchTpm2Warning')}
                                </Alert>
                            )}
                            <Stack
                                direction={{ xs: 'column', sm: 'row' }}
                                spacing={1}
                                useFlexGap
                                sx={{ alignItems: { xs: 'stretch', sm: 'center' }, flexWrap: 'wrap', mb: 1 }}
                            >
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            size="small"
                                            checked={osPatchIncludeDocker}
                                            disabled={effectiveOsPatchDisabled}
                                            onChange={(e) => setOsPatchIncludeDocker(e.target.checked)}
                                            data-testid="host-admin-os-patch-docker-cb"
                                        />
                                    }
                                    label={t('hostAdminOsPatchIncludeDocker')}
                                />
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            size="small"
                                            checked={osPatchRebootIfRequired}
                                            disabled={effectiveOsPatchDisabled}
                                            onChange={(e) => setOsPatchRebootIfRequired(e.target.checked)}
                                            data-testid="host-admin-os-patch-reboot-cb"
                                        />
                                    }
                                    label={t('hostAdminOsPatchRebootIfRequired')}
                                />
                                {tpm2LuksActive && osPatchRebootIfRequired && (
                                    <FormControlLabel
                                        control={
                                            <Checkbox
                                                size="small"
                                                checked={osPatchAckTpm2}
                                                disabled={effectiveOsPatchDisabled}
                                                onChange={(e) => setOsPatchAckTpm2(e.target.checked)}
                                                data-testid="host-admin-os-patch-ack-tpm2-cb"
                                            />
                                        }
                                        label={t('hostAdminOsPatchAckTpm2')}
                                    />
                                )}
                            </Stack>
                            <Stack
                                direction={{ xs: 'column', sm: 'row' }}
                                spacing={1.25}
                                useFlexGap
                                sx={{ alignItems: { xs: 'stretch', sm: 'center' }, flexWrap: 'wrap' }}
                            >
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    disabled={effectiveOsPatchDisabled}
                                    onClick={() => void runAction('os-patch-check', { refreshApt: true })}
                                    data-testid="host-admin-os-patch-check-btn"
                                    sx={{ minBlockSize: 40 }}
                                >
                                    {t('hostAdminOsPatchCheckBtn')}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    disabled={effectiveOsPatchDisabled}
                                    onClick={() => void runAction('os-patch-export-manifest', {})}
                                    data-testid="host-admin-os-patch-export-btn"
                                    sx={{ minBlockSize: 40 }}
                                >
                                    {t('hostAdminOsPatchExportBtn')}
                                </Button>
                                <FormControl size="small" sx={{ minInlineSize: 210 }}>
                                    <InputLabel id={`${idPrefix}-ospatch-wait-label`}>
                                        {t('hostAdminVhdxWaitLabel')}
                                    </InputLabel>
                                    <Select
                                        labelId={`${idPrefix}-ospatch-wait-label`}
                                        label={t('hostAdminVhdxWaitLabel')}
                                        value={osPatchWaitSeconds}
                                        disabled={effectiveOsPatchDisabled}
                                        onChange={(e) => setOsPatchWaitSeconds(Number(e.target.value))}
                                        data-testid="host-admin-os-patch-wait-select"
                                    >
                                        {WAIT_FOR_IDLE_PRESETS.map((secs) => (
                                            <MenuItem key={secs} value={secs}>
                                                {secs === 0
                                                    ? t('hostAdminVhdxWaitImmediate')
                                                    : t('hostAdminVhdxWaitMinutes', { minutes: Math.round(secs / 60) })}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    color="warning"
                                    disabled={effectiveOsPatchDisabled || (tpm2LuksActive && osPatchRebootIfRequired && !osPatchAckTpm2)}
                                    onClick={handleRequestOsPatchApply}
                                    data-testid="host-admin-os-patch-apply-btn"
                                    sx={{ minBlockSize: 40 }}
                                >
                                    {t('hostAdminOsPatchApplyBtn')}
                                </Button>
                            </Stack>
                            <HostAdminResultOutputBox
                                result={osPatchCheckResult}
                                testId="host-admin-os-patch-check-result"
                                t={t}
                                collapsible
                            />
                            <HostAdminResultOutputBox
                                result={osPatchManifestResult}
                                testId="host-admin-os-patch-manifest-result"
                                t={t}
                                collapsible
                            />
                            <HostAdminResultOutputBox
                                result={osPatchApplyResult}
                                testId="host-admin-os-patch-apply-result"
                                t={t}
                                collapsible
                            />
                        </Box>
                    </>
                )}

                <Divider />

                {/* Redacted Container Logs Viewer */}
                <Box
                    component="form"
                    onSubmit={handleFetchLogsSubmit}
                    aria-label={t('hostAdminLogsTitle')}
                    noValidate
                >
                    <Typography
                        variant="subtitle2"
                        component="h4"
                        sx={{
                            fontWeight: 700,
                            mb: 1
                        }}>
                        {t('hostAdminLogsTitle')}
                    </Typography>
                    <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1.25}
                        useFlexGap
                        sx={{
                            alignItems: { xs: 'stretch', sm: 'flex-start' },
                            flexWrap: "wrap"
                        }}>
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
                            slotProps={{
                                htmlInput: { inputMode: 'numeric', autoCorrect: 'off' }
                            }}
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
    );
}
