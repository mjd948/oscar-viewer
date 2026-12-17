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
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import RadarRoundedIcon from '@mui/icons-material/RadarRounded';
import {
    extractDiscoveredDevices,
    HOST_ADMIN_IFACE_RE,
    type HostAdminTaskResult,
} from '@/lib/data/oscar/HostAdminApi';
import {
    CollapsibleAdminSection,
    HostAdminResultOutputBox,
    type HostAdminRunActionFn,
    type HostAdminTranslateFn,
} from '@/app/_components/health/host-admin/hostAdminShared';

export interface HostAdminDiscoveryCardProps {
    idPrefix: string;
    t: HostAdminTranslateFn;
    expanded: boolean;
    onToggle: () => void;
    actionsDisabled: boolean;
    tableHeaderBg: string;
    discoverResult: HostAdminTaskResult | undefined;
    runAction: HostAdminRunActionFn;
}

export default function HostAdminDiscoveryCard({
    idPrefix,
    t,
    expanded,
    onToggle,
    actionsDisabled,
    tableHeaderBg,
    discoverResult,
    runAction,
}: HostAdminDiscoveryCardProps) {
    const [discoverIface, setDiscoverIface] = React.useState<string>('');
    const [discoverFormError, setDiscoverFormError] = React.useState<string | null>(null);

    const discoveredDevices = React.useMemo(
        () => extractDiscoveredDevices(discoverResult),
        [discoverResult]
    );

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

    return (
        <CollapsibleAdminSection
            id={`${idPrefix}-sec-discover`}
            testId="host-admin-discover-section"
            title={t('hostAdminDiscoverSectionTitle')}
            description={t('hostAdminDiscoverSectionDesc')}
            icon={<RadarRoundedIcon color="primary" fontSize="small" aria-hidden="true" />}
            expanded={expanded}
            onToggle={onToggle}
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

                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{
                        alignItems: { xs: 'stretch', sm: 'flex-start' }
                    }}>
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
                            slotProps={{
                                htmlInput: {
                                    autoCorrect: 'off',
                                    autoCapitalize: 'none',
                                    spellCheck: false,
                                }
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
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t('hostAdminDiscoverEmpty')}
                                </Typography>
                            )}
                            <HostAdminResultOutputBox
                                result={discoverResult}
                                testId="host-admin-discover-raw"
                                t={t}
                                collapsible
                            />
                        </Box>
                    )}
                </Stack>
            </Box>
        </CollapsibleAdminSection>
    );
}
