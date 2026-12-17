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
    Card,
    CardContent,
    Checkbox,
    Chip,
    CircularProgress,
    Divider,
    FormControlLabel,
    Grid,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import { useLanguage } from '@/app/contexts/LanguageContext';
import {
    CargoUffAdminStatus,
    CargoUffConnectionTestResult,
    invalidateCargoUffActiveCache,
    testCargoUffConnection,
} from '@/lib/data/oscar/CargoUffApi';
import {
    RuntimeExtensionsFullStatus,
    submitRuntimeExtensionAction,
} from '@/lib/data/oscar/RuntimeExtensionsApi';
import { ExtUiCopy } from '@/app/_components/extensions/extensionTypes';
import { ExtensionSourceChip } from '@/app/_components/extensions/ExtensionPanelShared';

export interface CargoNiiExtensionPanelProps {
    copy: ExtUiCopy;
    intlLocale: string;
    uff?: CargoUffAdminStatus;
    syncVersion: number;
    onStatusChange: (status: RuntimeExtensionsFullStatus) => void;
    onError: (message: string | null) => void;
    onSuccess: (message: string | null) => void;
}

export default function CargoNiiExtensionPanel({
    copy,
    intlLocale,
    uff,
    syncVersion,
    onStatusChange,
    onError,
    onSuccess,
}: CargoNiiExtensionPanelProps) {
    const { t } = useLanguage();

    // Cargo NII (WCO UFF) SMB / Local share form state
    const [uffEnabled, setUffEnabled] = React.useState(() => Boolean(uff?.enabled));
    const [uffSourceType, setUffSourceType] = React.useState<'smb' | 'local'>(() =>
        uff?.sourceType === 'local' ? 'local' : 'smb'
    );
    const [uffShareUrl, setUffShareUrl] = React.useState(() => uff?.shareUrl || '');
    const [uffSubPath, setUffSubPath] = React.useState(() => uff?.subPath || '');
    const [uffLocalPath, setUffLocalPath] = React.useState(() => uff?.localPath || '');
    const [uffDomain, setUffDomain] = React.useState(() => uff?.domain || '');
    const [uffUsername, setUffUsername] = React.useState(() => uff?.username || '');
    const [uffPassword, setUffPassword] = React.useState('');
    const [showUffPassword, setShowUffPassword] = React.useState(false);
    const [uffWindowMin, setUffWindowMin] = React.useState(() => uff?.correlationWindowMinutes || 60);
    const [uffFuzzyOcr, setUffFuzzyOcr] = React.useState(() => uff?.allowFuzzyOcrMatch !== false);
    const [uffTesting, setUffTesting] = React.useState(false);
    const [uffSaving, setUffSaving] = React.useState(false);
    const [uffTestResult, setUffTestResult] = React.useState<CargoUffConnectionTestResult | null>(null);

    const latestUffRef = React.useRef(uff);
    latestUffRef.current = uff;

    React.useEffect(() => {
        const nextUff = latestUffRef.current;
        if (!nextUff) return;
        setUffEnabled(Boolean(nextUff.enabled));
        setUffSourceType(nextUff.sourceType === 'local' ? 'local' : 'smb');
        setUffShareUrl(nextUff.shareUrl || '');
        setUffSubPath(nextUff.subPath || '');
        setUffLocalPath(nextUff.localPath || '');
        setUffDomain(nextUff.domain || '');
        setUffUsername(nextUff.username || '');
        setUffPassword('');
        setUffWindowMin(nextUff.correlationWindowMinutes || 60);
        setUffFuzzyOcr(nextUff.allowFuzzyOcrMatch !== false);
    }, [syncVersion]);

    return (
        <Grid container spacing={3}>
            <Grid
                size={{
                    xs: 12,
                    md: 5
                }}>
                <Card variant="outlined">
                    <CardContent>
                        <Stack
                            direction="row"
                            sx={{
                                justifyContent: "space-between",
                                alignItems: "center",
                                mb: 1.5
                            }}>
                            <Typography variant="h6" component="h2">
                                Cargo NII Share Status
                            </Typography>
                            <ExtensionSourceChip copy={copy} customActive={Boolean(uff?.enabled)} optionalUnloaded={!uff?.enabled} />
                        </Stack>
                        <Divider sx={{ mb: 1.5 }} />
                        {uff?.enabled ? (
                            <Stack spacing={1} data-testid="uff-ext-active-summary">
                                <Typography variant="body2">
                                    <strong>Source:</strong>{' '}
                                    {uff.sourceType === 'local'
                                        ? uff.localPath
                                        : `${uff.shareUrl}${uff.subPath ? `\\${uff.subPath}` : ''}`}
                                </Typography>
                                <Typography variant="body2" component="div">
                                    <strong>Indexed Archives:</strong>{' '}
                                    {uff.indexing && uff.indexedCount === 0 ? (
                                        <Box
                                            component="span"
                                            data-testid="uff-ext-indexing-indicator"
                                            sx={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: 0.75,
                                                verticalAlign: 'middle',
                                            }}
                                        >
                                            <CircularProgress
                                                size={14}
                                                aria-label={t('uffIndexingInProgress')}
                                            />
                                            <span>{t('uffIndexingInProgress')}</span>
                                        </Box>
                                    ) : (
                                        <>
                                            <span data-testid="uff-ext-indexed-count">
                                                {uff.indexedCount}
                                            </span>{' '}
                                            (UFF 2.0: {uff.uff2Count} · UFF 3.0: {uff.uff3Count})
                                            {uff.indexing && (
                                                <Chip
                                                    size="small"
                                                    color="info"
                                                    variant="outlined"
                                                    icon={
                                                        <CircularProgress
                                                            size={12}
                                                            aria-label={t('uffIndexingInProgress')}
                                                        />
                                                    }
                                                    label={t('uffIndexingInProgress')}
                                                    data-testid="uff-ext-indexing-indicator"
                                                    sx={{ ml: 1, verticalAlign: 'middle' }}
                                                />
                                            )}
                                        </>
                                    )}
                                </Typography>
                                {uff.truncated && (
                                    <Alert
                                        severity="warning"
                                        variant="outlined"
                                        role="status"
                                        data-testid="uff-ext-truncated-notice"
                                        sx={{ py: 0.25 }}
                                    >
                                        {t('uffIndexTruncatedNotice', {
                                            maxIndexed: (
                                                uff.maxIndexedFiles ?? uff.indexedCount
                                            ).toLocaleString(intlLocale),
                                            discovered: (
                                                uff.discoveredTotal ?? uff.indexedCount
                                            ).toLocaleString(intlLocale),
                                        })}
                                    </Alert>
                                )}
                                {uff.scanners && uff.scanners.length > 0 && (
                                    <Box>
                                        <Typography
                                            variant="caption"
                                            sx={{
                                                color: "text.secondary",
                                                display: "block"
                                            }}>
                                            Discovered Scanners
                                        </Typography>
                                        <Stack
                                            direction="row"
                                            spacing={0.75}
                                            useFlexGap
                                            sx={{
                                                flexWrap: "wrap",
                                                mt: 0.5
                                            }}>
                                            {uff.scanners.map((sc) => (
                                                <Chip key={sc} size="small" variant="outlined" label={sc} />
                                            ))}
                                        </Stack>
                                    </Box>
                                )}
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    Last incremental refresh: {uff.lastRefreshAt || '—'} ({uff.lastRefreshDurationMs} ms)
                                </Typography>
                                {uff.lastError && (
                                    <Alert severity="warning" sx={{ mt: 1 }}>
                                        {uff.lastError}
                                    </Alert>
                                )}
                                <Stack
                                    direction="row"
                                    spacing={1}
                                    useFlexGap
                                    sx={{
                                        flexWrap: "wrap",
                                        pt: 1
                                    }}>
                                    <Button
                                        type="button"
                                        size="small"
                                        variant="outlined"
                                        disabled={Boolean(uff.indexing)}
                                        startIcon={<RefreshRoundedIcon aria-hidden="true" />}
                                        onClick={async () => {
                                            try {
                                                onError(null);
                                                const next = await submitRuntimeExtensionAction('uff', { action: 'refresh' });
                                                invalidateCargoUffActiveCache();
                                                onStatusChange(next);
                                                onSuccess(
                                                    next.uff?.indexing
                                                        ? t('uffIndexRefreshStarted')
                                                        : t('uffIndexRefreshed'),
                                                );
                                            } catch (err: any) {
                                                onError(err?.message || 'Failed refreshing UFF share');
                                            }
                                        }}
                                        data-testid="uff-ext-refresh-index-btn"
                                    >
                                        Refresh Index
                                    </Button>
                                    <Button
                                        type="button"
                                        size="small"
                                        variant="outlined"
                                        color="warning"
                                        startIcon={<RestartAltRoundedIcon />}
                                        onClick={async () => {
                                            try {
                                                onError(null);
                                                const next = await submitRuntimeExtensionAction('uff', { action: 'reset' });
                                                invalidateCargoUffActiveCache();
                                                onStatusChange(next);
                                                setUffEnabled(false);
                                                setUffTestResult(null);
                                                onSuccess('Disabled Cargo UFF share integration.');
                                            } catch (err: any) {
                                                onError(err?.message || 'Failed resetting UFF integration');
                                            }
                                        }}
                                        data-testid="uff-ext-disable-btn"
                                    >
                                        Disable &amp; Clear Index
                                    </Button>
                                </Stack>
                            </Stack>
                        ) : (
                            <Typography variant="body2" data-testid="uff-ext-disabled-note" sx={{
                                color: "text.secondary"
                            }}>
                                Cargo UFF share integration is disabled by default so non-NII sites see zero extra controls, zero background threads, and zero network polling. Individual .uff files can still be inspected at any time via Upload Files in Secondary Inspection.
                            </Typography>
                        )}
                    </CardContent>
                </Card>
            </Grid>

            <Grid
                size={{
                    xs: 12,
                    md: 7
                }}>
                <Card variant="outlined">
                    <CardContent>
                        <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>
                            Read-Only SMBv2/SMBv3 Share &amp; Correlation Settings
                        </Typography>
                        <Box
                            component="form"
                            onSubmit={async (e) => {
                                e.preventDefault();
                                setUffSaving(true);
                                onError(null);
                                onSuccess(null);
                                try {
                                    const next = await submitRuntimeExtensionAction('uff', {
                                        action: 'save-config',
                                        enabled: uffEnabled,
                                        sourceType: uffSourceType,
                                        shareUrl: uffShareUrl,
                                        subPath: uffSubPath,
                                        localPath: uffLocalPath,
                                        domain: uffDomain,
                                        username: uffUsername,
                                        ...(uffPassword ? { password: uffPassword } : {}),
                                        correlationWindowMinutes: uffWindowMin,
                                        allowFuzzyOcrMatch: uffFuzzyOcr,
                                    });
                                    invalidateCargoUffActiveCache();
                                    onStatusChange(next);
                                    setUffPassword('');
                                    onSuccess(
                                        next.uff?.enabled
                                            ? next.uff.indexing
                                                ? t('uffShareEnabledIndexing')
                                                : t('uffShareEnabledCount', { count: next.uff.indexedCount })
                                            : t('uffConfigSavedDisabled'),
                                    );
                                } catch (err: any) {
                                    onError(err?.message || 'Failed saving Cargo UFF settings');
                                } finally {
                                    setUffSaving(false);
                                }
                            }}
                        >
                            <Stack spacing={2}>
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            checked={uffEnabled}
                                            onChange={(e) => setUffEnabled(e.target.checked)}
                                            data-testid="uff-ext-enabled-checkbox"
                                        />
                                    }
                                    label="Enable Cargo UFF Share / Drop-Folder Integration"
                                />

                                <Stack direction="row" spacing={2}>
                                    <FormControlLabel
                                        control={
                                            <input
                                                type="radio"
                                                name="uffSourceType"
                                                checked={uffSourceType === 'smb'}
                                                onChange={() => setUffSourceType('smb')}
                                                data-testid="uff-ext-source-smb"
                                            />
                                        }
                                        label="SMB Network Share (SMBv2/SMBv3)"
                                    />
                                    <FormControlLabel
                                        control={
                                            <input
                                                type="radio"
                                                name="uffSourceType"
                                                checked={uffSourceType === 'local'}
                                                onChange={() => setUffSourceType('local')}
                                                data-testid="uff-ext-source-local"
                                            />
                                        }
                                        label="Mounted / Local Host Directory"
                                    />
                                </Stack>

                                {uffSourceType === 'smb' ? (
                                    <>
                                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                                            <TextField
                                                size="small"
                                                fullWidth
                                                label="SMB Share UNC or URL"
                                                placeholder="\\nas.port.local\oscar-uff"
                                                value={uffShareUrl}
                                                onChange={(e) => setUffShareUrl(e.target.value)}
                                                slotProps={{
                                                    htmlInput: {
                                                        autoCorrect: 'off',
                                                        autoCapitalize: 'none',
                                                        spellCheck: false,
                                                        'data-testid': 'uff-ext-share-url',
                                                    }
                                                }}
                                            />
                                            <TextField
                                                size="small"
                                                sx={{ minWidth: { sm: 210 } }}
                                                label="Optional Subfolder"
                                                placeholder="smb-date-archive"
                                                value={uffSubPath}
                                                onChange={(e) => setUffSubPath(e.target.value)}
                                                slotProps={{
                                                    htmlInput: {
                                                        autoCorrect: 'off',
                                                        autoCapitalize: 'none',
                                                        spellCheck: false,
                                                        'data-testid': 'uff-ext-subpath',
                                                    }
                                                }}
                                            />
                                        </Stack>

                                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{
                                            alignItems: { sm: 'center' }
                                        }}>
                                            <TextField
                                                size="small"
                                                label="Domain / Workgroup"
                                                placeholder="WORKGROUP"
                                                value={uffDomain}
                                                onChange={(e) => setUffDomain(e.target.value)}
                                                slotProps={{
                                                    htmlInput: {
                                                        autoCorrect: 'off',
                                                        autoCapitalize: 'none',
                                                        spellCheck: false,
                                                        'data-testid': 'uff-ext-domain',
                                                    }
                                                }}
                                            />
                                            <TextField
                                                size="small"
                                                label="Read-Only Username"
                                                value={uffUsername}
                                                onChange={(e) => setUffUsername(e.target.value)}
                                                slotProps={{
                                                    htmlInput: {
                                                        autoComplete: 'username',
                                                        autoCorrect: 'off',
                                                        autoCapitalize: 'none',
                                                        spellCheck: false,
                                                        'data-testid': 'uff-ext-username',
                                                    }
                                                }}
                                            />
                                            <Stack
                                                direction="row"
                                                spacing={0.5}
                                                sx={{
                                                    alignItems: "center",
                                                    flex: 1
                                                }}>
                                                <TextField
                                                    size="small"
                                                    fullWidth
                                                    type={showUffPassword ? 'text' : 'password'}
                                                    label={
                                                        uff?.passwordConfigured
                                                            ? 'Password (encrypted — leave blank to keep)'
                                                            : 'Read-Only Password'
                                                    }
                                                    value={uffPassword}
                                                    onChange={(e) => setUffPassword(e.target.value)}
                                                    slotProps={{
                                                        htmlInput: {
                                                            autoComplete: 'new-password',
                                                            'data-testid': 'uff-ext-password',
                                                        }
                                                    }}
                                                />
                                                <Button
                                                    type="button"
                                                    size="small"
                                                    variant="outlined"
                                                    aria-pressed={showUffPassword}
                                                    aria-label={showUffPassword ? 'Hide SMB password' : 'Show SMB password'}
                                                    onClick={() => setShowUffPassword((p) => !p)}
                                                    sx={{ minWidth: 40, px: 1 }}
                                                >
                                                    {showUffPassword ? (
                                                        <VisibilityOffRoundedIcon fontSize="small" />
                                                    ) : (
                                                        <VisibilityRoundedIcon fontSize="small" />
                                                    )}
                                                </Button>
                                            </Stack>
                                        </Stack>
                                    </>
                                ) : (
                                    <TextField
                                        size="small"
                                        fullWidth
                                        label="Local / Mounted UFF Directory Path"
                                        placeholder="/mnt/nii-uff"
                                        value={uffLocalPath}
                                        onChange={(e) => setUffLocalPath(e.target.value)}
                                        slotProps={{
                                            htmlInput: {
                                                autoCorrect: 'off',
                                                autoCapitalize: 'none',
                                                spellCheck: false,
                                                'data-testid': 'uff-ext-local-path',
                                            }
                                        }}
                                    />
                                )}

                                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{
                                    alignItems: { sm: 'center' }
                                }}>
                                    <TextField
                                        size="small"
                                        label="Correlation Window (minutes)"
                                        value={uffWindowMin}
                                        onChange={(e) => {
                                            const n = parseInt(e.target.value, 10);
                                            if (Number.isFinite(n)) setUffWindowMin(n);
                                        }}
                                        sx={{ maxWidth: 220 }}
                                        slotProps={{
                                            htmlInput: {
                                                inputMode: 'numeric',
                                                'data-testid': 'uff-ext-window-min',
                                            }
                                        }}
                                    />
                                    <FormControlLabel
                                        control={
                                            <Checkbox
                                                checked={uffFuzzyOcr}
                                                onChange={(e) => setUffFuzzyOcr(e.target.checked)}
                                                data-testid="uff-ext-fuzzy-checkbox"
                                            />
                                        }
                                        label="Allow 1-Character Scanner OCR Fuzzy Match (0↔O, 8↔B, 6↔G)"
                                    />
                                </Stack>

                                {uffTestResult && (
                                    <Alert
                                        severity={uffTestResult.truncated ? 'warning' : 'success'}
                                        role="status"
                                        data-testid="uff-ext-test-result"
                                    >
                                        <Box>
                                            Connected to <strong>{uffTestResult.target}</strong> in{' '}
                                            {uffTestResult.latencyMs} ms — discovered{' '}
                                            <strong>{uffTestResult.discoveredUffCount.toLocaleString(intlLocale)}</strong> .uff packages
                                            {uffTestResult.sampleScannerId
                                                ? ` (sample: ${uffTestResult.sampleScannerId}, UFF ${uffTestResult.sampleUffVersion})`
                                                : ''}
                                            .
                                        </Box>
                                        {uffTestResult.truncated && (
                                            <Box data-testid="uff-ext-test-truncated-notice" sx={{ mt: 0.5 }}>
                                                {t('uffIndexTruncatedNotice', {
                                                    maxIndexed: (
                                                        uffTestResult.maxIndexedFiles ?? uffTestResult.discoveredUffCount
                                                    ).toLocaleString(intlLocale),
                                                    discovered: (
                                                        uffTestResult.discoveredTotal ?? uffTestResult.discoveredUffCount
                                                    ).toLocaleString(intlLocale),
                                                })}
                                            </Box>
                                        )}
                                    </Alert>
                                )}

                                <Stack direction="row" spacing={1.5} useFlexGap sx={{
                                    flexWrap: "wrap"
                                }}>
                                    <Button
                                        type="button"
                                        variant="outlined"
                                        disabled={uffTesting || uffSaving}
                                        onClick={async () => {
                                            setUffTesting(true);
                                            onError(null);
                                            setUffTestResult(null);
                                            try {
                                                const res = await testCargoUffConnection({
                                                    sourceType: uffSourceType,
                                                    shareUrl: uffShareUrl,
                                                    subPath: uffSubPath,
                                                    localPath: uffLocalPath,
                                                    domain: uffDomain,
                                                    username: uffUsername,
                                                    ...(uffPassword ? { password: uffPassword } : {}),
                                                });
                                                setUffTestResult(res);
                                            } catch (err: any) {
                                                onError(err?.message || 'Connection test failed');
                                            } finally {
                                                setUffTesting(false);
                                            }
                                        }}
                                        data-testid="uff-ext-test-btn"
                                    >
                                        {uffTesting ? 'Testing...' : 'Test Connection'}
                                    </Button>
                                    <Button
                                        type="submit"
                                        variant="contained"
                                        disabled={uffSaving}
                                        data-testid="uff-ext-save-btn"
                                    >
                                        {uffSaving ? 'Saving...' : 'Save & Apply'}
                                    </Button>
                                </Stack>
                            </Stack>
                        </Box>
                    </CardContent>
                </Card>
            </Grid>
        </Grid>
    );
}
