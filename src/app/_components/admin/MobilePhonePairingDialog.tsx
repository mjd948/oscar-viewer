"use client";

/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import QRCode from 'qrcode';
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    FormControl,
    InputLabel,
    MenuItem,
    Select,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from '@mui/material';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import QrCode2RoundedIcon from '@mui/icons-material/QrCode2Rounded';
import AdminDialog from './AdminDialog';
import {
    adminCreateMobileToken,
    adminListMobileTokens,
    adminRevokeMobileToken,
    adminSetMobileTokenEnabled,
    MobilePairingPayload,
    MobileTokenSummary,
} from '@/lib/data/oscar/AuthSessionApi';

export interface MobilePhonePairingDialogProps {
    open: boolean;
    laneKey: string;
    laneName: string;
    locale: string;
    onClose: () => void;
    onTokensChanged?: () => void;
}

function formatEpoch(ms: number, locale: string): string {
    if (!ms || ms <= 0) return 'Never';
    try {
        return new Date(ms).toLocaleString(locale || undefined);
    } catch {
        return new Date(ms).toISOString();
    }
}

export default function MobilePhonePairingDialog({
    open,
    laneKey,
    laneName,
    locale,
    onClose,
    onTokensChanged,
}: MobilePhonePairingDialogProps) {
    const [loading, setLoading] = React.useState(false);
    const [busy, setBusy] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);
    const [copiedNotice, setCopiedNotice] = React.useState<string | null>(null);
    const [tokens, setTokens] = React.useState<MobileTokenSummary[]>([]);
    const [label, setLabel] = React.useState('');
    const [expiresInDays, setExpiresInDays] = React.useState<number>(90);
    const [minted, setMinted] = React.useState<{
        token: string;
        record: MobileTokenSummary;
        pairingPayload: MobilePairingPayload;
        qrDataUrl: string | null;
    } | null>(null);

    const loadTokens = React.useCallback(async () => {
        if (!laneKey) return;
        setLoading(true);
        setError(null);
        try {
            const res = await adminListMobileTokens();
            const filtered = (res.mobileTokens ?? []).filter((t) => t.laneKey === laneKey);
            setTokens(filtered);
        } catch (err) {
            setError((err as Error)?.message || 'Unable to load phone upload tokens.');
        } finally {
            setLoading(false);
        }
    }, [laneKey]);

    React.useEffect(() => {
        if (open) {
            setMinted(null);
            setCopiedNotice(null);
            setError(null);
            setLabel(`${laneName || laneKey} Phone`);
            void loadTokens();
        }
    }, [open, laneKey, laneName, loadTokens]);

    const copyText = async (text: string, what: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setCopiedNotice(`Copied ${what} to clipboard.`);
        } catch {
            setError('Clipboard access unavailable in this browser context.');
        }
    };

    const handleMint = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!label.trim()) return;
        setBusy(true);
        setError(null);
        setCopiedNotice(null);
        try {
            const created = await adminCreateMobileToken({
                label: label.trim(),
                laneKey,
                expiresInDays,
            });
            const payloadJson = JSON.stringify(created.pairingPayload);
            let qrDataUrl: string | null = null;
            try {
                qrDataUrl = await QRCode.toDataURL(payloadJson, {
                    errorCorrectionLevel: 'M',
                    width: 224,
                    margin: 2,
                });
            } catch {
                qrDataUrl = null;
            }
            setMinted({
                token: created.token,
                record: created.record,
                pairingPayload: created.pairingPayload,
                qrDataUrl,
            });
            await loadTokens();
            onTokensChanged?.();
        } catch (err) {
            setError((err as Error)?.message || 'Failed to generate device upload token.');
        } finally {
            setBusy(false);
        }
    };

    const handleToggle = async (tok: MobileTokenSummary) => {
        setBusy(true);
        setError(null);
        try {
            await adminSetMobileTokenEnabled(tok.id, !tok.enabled);
            await loadTokens();
            onTokensChanged?.();
        } catch (err) {
            setError((err as Error)?.message || 'Failed to update token state.');
        } finally {
            setBusy(false);
        }
    };

    const handleRevoke = async (tok: MobileTokenSummary) => {
        setBusy(true);
        setError(null);
        try {
            await adminRevokeMobileToken(tok.id);
            if (minted?.record.id === tok.id) {
                setMinted(null);
            }
            await loadTokens();
            onTokensChanged?.();
        } catch (err) {
            setError((err as Error)?.message || 'Failed to revoke token.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <AdminDialog
            open={open}
            title={`Pair OSCAR-MIKE Phone — ${laneName || laneKey}`}
            onClose={onClose}
            testId="admin-mobile-pair-dialog"
            closeAriaLabel="Close"
            footer={
                <Button type="button" variant="contained" onClick={onClose} data-testid="admin-mobile-pair-done">
                    Done
                </Button>
            }
        >
            <Stack spacing={2}>
                <Alert severity="info">
                    Generate a lane-bound <code>oscar_mob_*</code> device upload token for lane{' '}
                    <code>{laneKey}</code>. This token is strictly stateless, scoped only to{' '}
                    <code>/sensorhub/buckets/mobile/{laneKey}</code>, and can be revoked instantly.
                </Alert>

                {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}
                {copiedNotice && <Alert severity="success" onClose={() => setCopiedNotice(null)}>{copiedNotice}</Alert>}

                <Box component="form" onSubmit={handleMint}>
                    <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1.25}
                        useFlexGap
                        sx={{ alignItems: { xs: 'stretch', sm: 'center' }, flexWrap: { sm: 'wrap' } }}
                    >
                        <TextField
                            required
                            size="small"
                            label="Device Label"
                            value={label}
                            onChange={(e) => setLabel(e.target.value)}
                            disabled={busy}
                            sx={{ flex: '1 1 180px', minWidth: 0 }}
                            slotProps={{ htmlInput: { maxLength: 80, 'data-testid': 'mobile-pair-label-input' } }}
                        />
                        <FormControl size="small" sx={{ minWidth: 124, flexShrink: 0 }}>
                            <InputLabel id="mobile-pair-expiry-label">Expiry</InputLabel>
                            <Select
                                labelId="mobile-pair-expiry-label"
                                label="Expiry"
                                value={expiresInDays}
                                onChange={(e) => setExpiresInDays(Number(e.target.value))}
                                disabled={busy}
                            >
                                <MenuItem value={30}>30 days</MenuItem>
                                <MenuItem value={90}>90 days</MenuItem>
                                <MenuItem value={365}>365 days</MenuItem>
                                <MenuItem value={0}>Never</MenuItem>
                            </Select>
                        </FormControl>
                        <Button
                            type="submit"
                            variant="contained"
                            disabled={busy || !label.trim()}
                            startIcon={<QrCode2RoundedIcon fontSize="small" />}
                            sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}
                            data-testid="mobile-pair-mint-btn"
                        >
                            Generate QR &amp; Token
                        </Button>
                    </Stack>
                </Box>

                {minted && (
                    <Box
                        data-testid="mobile-pair-qr-card"
                        sx={{
                            p: 2,
                            border: 1,
                            borderColor: 'success.main',
                            borderRadius: 1.5,
                            bgcolor: 'action.hover',
                        }}
                    >
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: 'center' }}>
                            {minted.qrDataUrl && (
                                <Box
                                    component="img"
                                    src={minted.qrDataUrl}
                                    alt={`Pairing QR code for phone lane ${laneKey}`}
                                    data-testid="mobile-pair-qr-img"
                                    sx={{
                                        width: 196,
                                        height: 196,
                                        borderRadius: 1,
                                        bgcolor: '#ffffff',
                                        p: 0.75,
                                        border: 1,
                                        borderColor: 'divider',
                                    }}
                                />
                            )}
                            <Stack spacing={1} sx={{ flex: 1, minWidth: 0 }}>
                                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                    Shown once — scan in OSCAR-MIKE or copy now
                                </Typography>
                                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                                    Raw device token (<code>Bearer</code>):
                                </Typography>
                                <Box
                                    component="code"
                                    data-testid="mobile-pair-raw-token"
                                    sx={{
                                        display: 'block',
                                        p: 1,
                                        borderRadius: 1,
                                        bgcolor: 'background.paper',
                                        wordBreak: 'break-all',
                                        fontSize: '0.8rem',
                                    }}
                                >
                                    {minted.token}
                                </Box>
                                {minted.pairingPayload.spkiSha256 && (
                                    <Typography variant="caption" sx={{ color: 'text.secondary', wordBreak: 'break-all' }}>
                                        TLS SPKI Pin: <code>{minted.pairingPayload.spkiSha256}</code>
                                    </Typography>
                                )}
                                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap', pt: 0.5 }}>
                                    <Button
                                        type="button"
                                        size="small"
                                        variant="outlined"
                                        startIcon={<ContentCopyRoundedIcon fontSize="small" />}
                                        onClick={() => copyText(minted.token, 'device token')}
                                    >
                                        Copy Token
                                    </Button>
                                    <Button
                                        type="button"
                                        size="small"
                                        variant="outlined"
                                        startIcon={<ContentCopyRoundedIcon fontSize="small" />}
                                        onClick={() => copyText(JSON.stringify(minted.pairingPayload), 'pairing JSON')}
                                    >
                                        Copy Pairing JSON
                                    </Button>
                                </Stack>
                            </Stack>
                        </Stack>
                    </Box>
                )}

                <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                        Active Tokens for Lane <code>{laneKey}</code> ({tokens.length})
                    </Typography>
                    {loading ? (
                        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', py: 1 }}>
                            <CircularProgress size={18} />
                            <Typography variant="body2">Loading tokens…</Typography>
                        </Stack>
                    ) : tokens.length === 0 ? (
                        <Alert severity="warning" data-testid="mobile-pair-no-tokens-warning">
                            No active device tokens for this lane. Uploads are blocked (HTTP 403) unless a token is paired or an allowed local user is explicitly configured.
                        </Alert>
                    ) : (
                        <Box sx={{ overflowX: 'auto', border: 1, borderColor: 'divider', borderRadius: 1 }}>
                            <Table
                                size="small"
                                sx={{
                                    '& th, & td': {
                                        px: 1,
                                        py: 0.75,
                                        fontSize: '0.8rem',
                                        whiteSpace: 'nowrap',
                                    },
                                }}
                            >
                                <TableHead>
                                    <TableRow>
                                        <TableCell>Label</TableCell>
                                        <TableCell>Prefix</TableCell>
                                        <TableCell>Status</TableCell>
                                        <TableCell>Last Used</TableCell>
                                        <TableCell align="right">Actions</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {tokens.map((tok) => (
                                        <TableRow key={tok.id}>
                                            <TableCell sx={{ fontWeight: 600, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                {tok.label}
                                            </TableCell>
                                            <TableCell><code>{tok.tokenPrefix}</code></TableCell>
                                            <TableCell>
                                                <Chip
                                                    size="small"
                                                    color={tok.enabled ? 'success' : 'default'}
                                                    label={tok.enabled ? 'Enabled' : 'Disabled'}
                                                    sx={{ height: 22, fontSize: '0.72rem' }}
                                                />
                                            </TableCell>
                                            <TableCell>{formatEpoch(tok.lastUsedAt, locale)}</TableCell>
                                            <TableCell align="right">
                                                <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                                                    <Button
                                                        type="button"
                                                        size="small"
                                                        variant="text"
                                                        disabled={busy}
                                                        onClick={() => handleToggle(tok)}
                                                        sx={{ minWidth: 0, px: 0.75, fontSize: '0.76rem', textTransform: 'none' }}
                                                    >
                                                        {tok.enabled ? 'Disable' : 'Enable'}
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="small"
                                                        color="error"
                                                        variant="text"
                                                        disabled={busy}
                                                        onClick={() => handleRevoke(tok)}
                                                        sx={{ minWidth: 0, px: 0.75, fontSize: '0.76rem', textTransform: 'none' }}
                                                    >
                                                        Revoke
                                                    </Button>
                                                </Stack>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </Box>
                    )}
                </Box>
            </Stack>
        </AdminDialog>
    );
}
