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
    Chip,
    FormControl,
    FormControlLabel,
    InputAdornment,
    InputLabel,
    MenuItem,
    Select,
    Stack,
    Switch,
    TextField,
    Typography,
} from '@mui/material';
import BatteryChargingFullRoundedIcon from '@mui/icons-material/BatteryChargingFullRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import type { UpsPowerStatus } from '@/lib/data/oscar/UpsStatusApi';
import {
    HOST_ADMIN_UPS_DRIVERS,
    HOST_ADMIN_UPS_NAME_RE,
    type HostAdminTaskResult,
    type HostAdminUpsDriver,
} from '@/lib/data/oscar/HostAdminApi';
import {
    CollapsibleAdminSection,
    HostAdminResultOutputBox,
    type HostAdminRunActionFn,
    type HostAdminTranslateFn,
    type PendingConfirmRequest,
} from '@/app/_components/health/host-admin/hostAdminShared';

export interface HostAdminUpsCardProps {
    idPrefix: string;
    t: HostAdminTranslateFn;
    expanded: boolean;
    onToggle: () => void;
    actionsDisabled: boolean;
    upsStatus?: UpsPowerStatus | null;
    upsResult: HostAdminTaskResult | undefined;
    runAction: HostAdminRunActionFn;
    openConfirm: (req: PendingConfirmRequest) => void;
}

export default function HostAdminUpsCard({
    idPrefix,
    t,
    expanded,
    onToggle,
    actionsDisabled,
    upsStatus,
    upsResult,
    runAction,
    openConfirm,
}: HostAdminUpsCardProps) {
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

    return (
        <CollapsibleAdminSection
            id={`${idPrefix}-sec-ups`}
            testId="host-admin-ups-section"
            title={t('hostAdminUpsSectionTitle')}
            description={t('hostAdminUpsSectionDesc')}
            icon={<BatteryChargingFullRoundedIcon color="primary" fontSize="small" aria-hidden="true" />}
            expanded={expanded}
            onToggle={onToggle}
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
                            slotProps={{
                                input: {
                                    endAdornment: <InputAdornment position="end">%</InputAdornment>,
                                },

                                htmlInput: { inputMode: 'numeric', autoCorrect: 'off' }
                            }} />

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
                            slotProps={{
                                input: {
                                    endAdornment: (
                                        <InputAdornment position="end">
                                            {t('upsRuntimeSecondsShort')}
                                        </InputAdornment>
                                    ),
                                },

                                htmlInput: { inputMode: 'numeric', autoCorrect: 'off' }
                            }} />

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
                            slotProps={{
                                htmlInput: {
                                    autoCorrect: 'off',
                                    autoCapitalize: 'none',
                                    spellCheck: false,
                                }
                            }}
                        />
                    </Box>

                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} useFlexGap sx={{
                        flexWrap: "wrap"
                    }}>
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
                        <Stack
                            direction="row"
                            spacing={1}
                            useFlexGap
                            sx={{
                                alignItems: "center",
                                flexWrap: "wrap"
                            }}>
                            <Chip size="small" color="info" label={t('hostAdminUpsDryRunBadge')} />
                            <Typography variant="caption">{t('hostAdminUpsDryRunNote')}</Typography>
                        </Stack>
                    </Alert>

                    <Stack direction="row" spacing={1} useFlexGap sx={{
                        flexWrap: "wrap"
                    }}>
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
            <HostAdminResultOutputBox result={upsResult} testId="host-admin-ups-result" t={t} />
        </CollapsibleAdminSection>
    );
}
