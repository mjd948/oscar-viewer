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
    Divider,
    IconButton,
    InputAdornment,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import HubRoundedIcon from '@mui/icons-material/HubRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import ShieldRoundedIcon from '@mui/icons-material/ShieldRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded';
import {
    HOST_ADMIN_DOMAIN_RE,
    HOST_ADMIN_LOGIN_URL_RE,
    HOST_ADMIN_SERVICE_SLUG_RE,
    type HostAdminTaskResult,
} from '@/lib/data/oscar/HostAdminApi';
import {
    CollapsibleAdminSection,
    HostAdminResultOutputBox,
    type HostAdminRunActionFn,
    type HostAdminTranslateFn,
    type PendingConfirmRequest,
} from '@/app/_components/health/host-admin/hostAdminShared';

export interface HostAdminRemoteAccessCardProps {
    idPrefix: string;
    t: HostAdminTranslateFn;
    expanded: boolean;
    onToggle: () => void;
    actionsDisabled: boolean;
    remoteResult: HostAdminTaskResult | undefined;
    rpmProxyResult: HostAdminTaskResult | undefined;
    runAction: HostAdminRunActionFn;
    openConfirm: (req: PendingConfirmRequest) => void;
}

export default function HostAdminRemoteAccessCard({
    idPrefix,
    t,
    expanded,
    onToggle,
    actionsDisabled,
    remoteResult,
    rpmProxyResult,
    runAction,
    openConfirm,
}: HostAdminRemoteAccessCardProps) {
    const [remoteDomain, setRemoteDomain] = React.useState<string>('');
    const [remoteService, setRemoteService] = React.useState<string>('');
    const [remoteLoginUrl, setRemoteLoginUrl] = React.useState<string>('');
    const [remoteAuthKey, setRemoteAuthKey] = React.useState<string>('');
    const [showRemoteAuthKey, setShowRemoteAuthKey] = React.useState<boolean>(false);
    const [remoteFormError, setRemoteFormError] = React.useState<string | null>(null);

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

    return (
        <CollapsibleAdminSection
            id={`${idPrefix}-sec-remote`}
            testId="host-admin-remote-section"
            title={t('hostAdminRemoteSectionTitle')}
            description={t('hostAdminRemoteSectionDesc')}
            icon={<HubRoundedIcon color="primary" fontSize="small" aria-hidden="true" />}
            expanded={expanded}
            onToggle={onToggle}
        >
            <Stack spacing={2}>
                <Box>
                    <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            mb: 1.25
                        }}>
                        <Typography variant="subtitle2" component="h4" sx={{
                            fontWeight: 700
                        }}>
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
                                    slotProps={{
                                        htmlInput: {
                                            autoCorrect: 'off',
                                            autoCapitalize: 'none',
                                            spellCheck: false,
                                        }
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
                                    slotProps={{
                                        htmlInput: {
                                            autoCorrect: 'off',
                                            autoCapitalize: 'none',
                                            spellCheck: false,
                                        }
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
                                    slotProps={{
                                        htmlInput: {
                                            autoCorrect: 'off',
                                            autoCapitalize: 'none',
                                            spellCheck: false,
                                        }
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
                                    slotProps={{
                                        input: {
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
                                        },

                                        htmlInput: {
                                            'data-testid': 'host-admin-remote-auth-key-input',
                                            autoComplete: 'new-password',
                                            autoCorrect: 'off',
                                            autoCapitalize: 'none',
                                            spellCheck: false,
                                        }
                                    }} />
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
                    <HostAdminResultOutputBox result={remoteResult} testId="host-admin-remote-result" t={t} />
                </Box>

                <Divider />

                {/* Optional CAS RPM Edge Proxy */}
                <Box>
                    <Typography
                        variant="subtitle2"
                        component="h4"
                        sx={{
                            fontWeight: 700,
                            mb: 1
                        }}>
                        {t('hostAdminRpmProxyHeading')}
                    </Typography>
                    <Stack direction="row" spacing={1} useFlexGap sx={{
                        flexWrap: "wrap"
                    }}>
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
                    <HostAdminResultOutputBox result={rpmProxyResult} testId="host-admin-rpm-proxy-result" t={t} />
                </Box>
            </Stack>
        </CollapsibleAdminSection>
    );
}
