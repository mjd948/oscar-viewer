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
    Divider,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import {
    getGatewayTlsCertificateDownloadUrl,
    type GatewayTlsStatus,
} from '@/lib/data/oscar/GatewayTlsApi';
import {
    parseSanEntries,
    type HostAdminTaskResult,
} from '@/lib/data/oscar/HostAdminApi';
import {
    CollapsibleAdminSection,
    formatUtcTimestamp,
    HostAdminResultOutputBox,
    type HostAdminRunActionFn,
    type HostAdminTranslateFn,
    type PendingConfirmRequest,
} from '@/app/_components/health/host-admin/hostAdminShared';

export interface HostAdminTlsCardProps {
    idPrefix: string;
    intlLocale: string;
    t: HostAdminTranslateFn;
    expanded: boolean;
    onToggle: () => void;
    actionsDisabled: boolean;
    effectiveTlsStatus: GatewayTlsStatus | null;
    tlsRefreshResult: HostAdminTaskResult | undefined;
    copyText: (text: string) => Promise<void>;
    runAction: HostAdminRunActionFn;
    openConfirm: (req: PendingConfirmRequest) => void;
}

export default function HostAdminTlsCard({
    idPrefix,
    intlLocale,
    t,
    expanded,
    onToggle,
    actionsDisabled,
    effectiveTlsStatus,
    tlsRefreshResult,
    copyText,
    runAction,
    openConfirm,
}: HostAdminTlsCardProps) {
    const [tlsSansInput, setTlsSansInput] = React.useState<string>('');
    const [tlsFormError, setTlsFormError] = React.useState<string | null>(null);

    const activeTlsSans = React.useMemo(() => {
        const list = effectiveTlsStatus?.sans ?? effectiveTlsStatus?.subjectAltNames;
        return Array.isArray(list) ? list.filter(Boolean) : [];
    }, [effectiveTlsStatus]);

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

    return (
        <CollapsibleAdminSection
            id={`${idPrefix}-sec-tls`}
            testId="host-admin-tls-section"
            title={t('hostAdminTlsSectionTitle')}
            description={t('hostAdminTlsSectionDesc')}
            icon={<LockRoundedIcon color="primary" fontSize="small" aria-hidden="true" />}
            expanded={expanded}
            onToggle={onToggle}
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
                            <Typography component="dt" variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t('hostAdminTlsStatusLabel')}
                            </Typography>
                            <Typography
                                component="dd"
                                variant="body2"
                                sx={{
                                    fontWeight: 700,
                                    m: 0
                                }}>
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
                                <Typography component="dt" variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t('hostAdminTlsExpiryLabel')}
                                </Typography>
                                <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                                    {formatUtcTimestamp(effectiveTlsStatus.notAfter, intlLocale)}
                                </Typography>
                            </Box>
                        )}
                        {effectiveTlsStatus.subject && (
                            <Box>
                                <Typography component="dt" variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t('hostAdminTlsSubjectLabel')}
                                </Typography>
                                <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
                                    {effectiveTlsStatus.subject}
                                </Typography>
                            </Box>
                        )}
                        {effectiveTlsStatus.issuer && (
                            <Box>
                                <Typography component="dt" variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t('hostAdminTlsIssuerLabel')}
                                </Typography>
                                <Typography component="dd" variant="body2" sx={{ m: 0, overflowWrap: 'anywhere' }}>
                                    {effectiveTlsStatus.issuer}
                                </Typography>
                            </Box>
                        )}
                        {effectiveTlsStatus.trustCertificateSha256 && (
                            <Box sx={{ gridColumn: '1 / -1' }}>
                                <Typography component="dt" variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t('hostAdminTlsFingerprintLabel')}
                                </Typography>
                                <Stack
                                    direction="row"
                                    spacing={1}
                                    useFlexGap
                                    sx={{
                                        alignItems: "center",
                                        flexWrap: "wrap"
                                    }}>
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
                                <Typography
                                    component="dt"
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        display: "block",
                                        mb: 0.5
                                    }}>
                                    {t('hostAdminTlsActiveSansLabel')}
                                </Typography>
                                <Stack direction="row" spacing={0.75} useFlexGap data-testid="host-admin-tls-active-sans" sx={{
                                    flexWrap: "wrap"
                                }}>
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
                <Stack direction="row" spacing={1} useFlexGap sx={{
                    flexWrap: "wrap"
                }}>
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
                            slotProps={{
                                htmlInput: {
                                    autoCorrect: 'off',
                                    autoCapitalize: 'none',
                                    spellCheck: false,
                                }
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
            <HostAdminResultOutputBox result={tlsRefreshResult} testId="host-admin-tls-result" t={t} />
        </CollapsibleAdminSection>
    );
}
