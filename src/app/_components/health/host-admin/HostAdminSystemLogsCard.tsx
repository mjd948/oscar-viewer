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
} from '@/app/_components/health/host-admin/hostAdminShared';

export interface HostAdminSystemLogsCardProps {
    idPrefix: string;
    t: HostAdminTranslateFn;
    expanded: boolean;
    onToggle: () => void;
    actionsDisabled: boolean;
    tableHeaderBg: string;
    hostCheckResult: HostAdminTaskResult | undefined;
    hostHealthResult: HostAdminTaskResult | undefined;
    logsResult: HostAdminTaskResult | undefined;
    copyText: (text: string) => Promise<void>;
    runAction: HostAdminRunActionFn;
}

export default function HostAdminSystemLogsCard({
    idPrefix,
    t,
    expanded,
    onToggle,
    actionsDisabled,
    tableHeaderBg,
    hostCheckResult,
    hostHealthResult,
    logsResult,
    copyText,
    runAction,
}: HostAdminSystemLogsCardProps) {
    const [hostCheckAllowDhcp, setHostCheckAllowDhcp] = React.useState<boolean>(false);
    const [hostHealthEnsureInstalled, setHostHealthEnsureInstalled] = React.useState<boolean>(true);
    const [logService, setLogService] = React.useState<HostAdminLogService>('oscar');
    const [logTail, setLogTail] = React.useState<string>('200');
    const [logsFormError, setLogsFormError] = React.useState<string | null>(null);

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
            description={t('hostAdminHostSectionDesc')}
            icon={<TerminalRoundedIcon color="primary" fontSize="small" aria-hidden="true" />}
            expanded={expanded}
            onToggle={onToggle}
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
                    <HostAdminResultOutputBox result={hostHealthResult} testId="host-admin-host-health-result" t={t} />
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
    );
}
