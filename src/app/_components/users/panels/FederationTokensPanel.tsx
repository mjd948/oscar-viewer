"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import Link from 'next/link';
import {
    Alert,
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    Grid,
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
import CloudRoundedIcon from '@mui/icons-material/CloudRounded';
import QrCode2RoundedIcon from '@mui/icons-material/QrCode2Rounded';
import QRCode from 'qrcode';
import { Locale } from '@/app/contexts/LanguageContext';
import {
    adminCreateFederationToken,
    adminCreateMobileToken,
    adminRevokeFederationToken,
    adminRevokeMobileToken,
    adminSetMobileTokenEnabled,
    FederationTokenSummary,
    MobilePairingPayload,
    MobileTokenSummary,
} from '@/lib/data/oscar/AuthSessionApi';
import {
    formatDateTime,
    OneTimeFedToken,
    UsersBanner,
    UsersUiCopy,
} from '@/app/_components/users/usersAccessTypes';

export interface FederationTokensPanelProps {
    locale: Locale;
    copy: UsersUiCopy;
    federationTokens: FederationTokenSummary[];
    mobileTokens?: MobileTokenSummary[];
    scopedHref: (path: string) => string;
    oneTimeFedToken: OneTimeFedToken | null;
    setOneTimeFedToken: React.Dispatch<React.SetStateAction<OneTimeFedToken | null>>;
    onCopyText: (text: string) => void;
    onSetBanner: (banner: UsersBanner | null) => void;
    onReloadAll: () => Promise<void>;
}

export default function FederationTokensPanel({
    locale,
    copy,
    federationTokens,
    mobileTokens = [],
    scopedHref,
    oneTimeFedToken,
    setOneTimeFedToken,
    onCopyText,
    onSetBanner,
    onReloadAll,
}: FederationTokensPanelProps) {
    const [fedLabel, setFedLabel] = React.useState('');
    const [fedRole, setFedRole] = React.useState<'viewer' | 'operator'>('viewer');
    const [fedExpiresDays, setFedExpiresDays] = React.useState<number>(0);
    const [revokeTokenTarget, setRevokeTokenTarget] = React.useState<FederationTokenSummary | null>(null);

    const [mobLabel, setMobLabel] = React.useState('');
    const [mobLaneKey, setMobLaneKey] = React.useState('');
    const [mobExpiresDays, setMobExpiresDays] = React.useState<number>(90);
    const [oneTimeMobToken, setOneTimeMobToken] = React.useState<{
        id?: string;
        label: string;
        token: string;
        pairingPayload: MobilePairingPayload;
        qrDataUrl: string | null;
    } | null>(null);
    const [revokeMobTarget, setRevokeMobTarget] = React.useState<MobileTokenSummary | null>(null);

    const handleCreateMobToken = async (e: React.FormEvent) => {
        e.preventDefault();
        onSetBanner(null);
        try {
            const created = await adminCreateMobileToken({
                label: mobLabel.trim(),
                laneKey: mobLaneKey.trim(),
                expiresInDays: mobExpiresDays,
            });
            let qrDataUrl: string | null = null;
            try {
                qrDataUrl = await QRCode.toDataURL(JSON.stringify(created.pairingPayload), {
                    errorCorrectionLevel: 'M',
                    width: 196,
                    margin: 2,
                });
            } catch {
                qrDataUrl = null;
            }
            setOneTimeMobToken({
                id: created.record.id,
                label: created.record.label,
                token: created.token,
                pairingPayload: created.pairingPayload,
                qrDataUrl,
            });
            setMobLabel('');
            setMobLaneKey('');
            await onReloadAll();
        } catch (err: any) {
            onSetBanner({ severity: 'error', text: err?.message || 'Could not create mobile upload token.' });
        }
    };

    const handleToggleMobToken = async (tok: MobileTokenSummary) => {
        try {
            await adminSetMobileTokenEnabled(tok.id, !tok.enabled);
            await onReloadAll();
        } catch (err: any) {
            onSetBanner({ severity: 'error', text: err?.message || 'Could not update mobile upload token.' });
        }
    };

    const handleConfirmRevokeMobToken = async () => {
        if (!revokeMobTarget) return;
        const revoked = revokeMobTarget;
        try {
            await adminRevokeMobileToken(revoked.id);
            setOneTimeMobToken((prev) => {
                if (!prev) return null;
                if (
                    (prev.id && prev.id === revoked.id) ||
                    (revoked.tokenPrefix && prev.token.startsWith(revoked.tokenPrefix)) ||
                    prev.label === revoked.label
                ) {
                    return null;
                }
                return prev;
            });
            setRevokeMobTarget(null);
            await onReloadAll();
        } catch (err: any) {
            onSetBanner({ severity: 'error', text: err?.message || 'Could not revoke mobile upload token.' });
        }
    };

    const handleCreateFedToken = async (e: React.FormEvent) => {
        e.preventDefault();
        onSetBanner(null);
        try {
            const created = await adminCreateFederationToken({
                label: fedLabel,
                role: fedRole,
                expiresInDays: fedExpiresDays,
            });
            setOneTimeFedToken({ id: created.record.id, label: created.record.label, token: created.token });
            setFedLabel('');
            await onReloadAll();
        } catch (err: any) {
            onSetBanner({ severity: 'error', text: err?.message || 'Could not create federation token.' });
        }
    };

    const handleConfirmRevokeToken = async () => {
        if (!revokeTokenTarget) return;
        const revoked = revokeTokenTarget;
        try {
            await adminRevokeFederationToken(revoked.id);
            setOneTimeFedToken((prev) => {
                if (!prev) return null;
                if (
                    (prev.id && prev.id === revoked.id) ||
                    (revoked.tokenPrefix && prev.token.startsWith(revoked.tokenPrefix)) ||
                    prev.label === revoked.label
                ) {
                    return null;
                }
                return prev;
            });
            setRevokeTokenTarget(null);
            await onReloadAll();
        } catch (err: any) {
            onSetBanner({ severity: 'error', text: err?.message || 'Could not revoke token.' });
        }
    };

    return (
        <>
            <Stack spacing={3}>
                <Box>
                    <Typography id="fed-tokens-heading" variant="h6">
                        {copy.fedHeader}
                    </Typography>
                    <Typography variant="body2" sx={{
                        color: "text.secondary"
                    }}>
                        {copy.fedSubheader}
                    </Typography>
                </Box>

                <Alert
                    severity="info"
                    data-testid="fed-token-how-to-use-card"
                    action={
                        <Button
                            component={Link}
                            href={scopedHref('/servers?auth=bearer')}
                            color="inherit"
                            size="small"
                            variant="outlined"
                            startIcon={<CloudRoundedIcon fontSize="small" />}
                            data-testid="open-servers-federation-btn"
                            sx={{ whiteSpace: 'nowrap' }}
                        >
                            {copy.openServersFedBtn}
                        </Button>
                    }
                >
                    <Typography variant="subtitle2" gutterBottom sx={{
                        fontWeight: 700
                    }}>
                        {copy.fedWhereToUseTitle}
                    </Typography>
                    <Typography variant="body2">
                        {copy.fedWhereToUseBody}
                    </Typography>
                </Alert>

                <Card variant="outlined">
                    <CardContent>
                        <Box component="form" onSubmit={handleCreateFedToken}>
                            <Grid container spacing={2} sx={{
                                alignItems: "center"
                            }}>
                                <Grid
                                    size={{
                                        xs: 12,
                                        md: 5
                                    }}>
                                    <TextField
                                        required
                                        fullWidth
                                        size="small"
                                        label={copy.fedLabelInput}
                                        value={fedLabel}
                                        onChange={(e) => setFedLabel(e.target.value)}
                                        slotProps={{
                                            htmlInput: { maxLength: 80 }
                                        }}
                                    />
                                </Grid>
                                <Grid
                                    size={{
                                        xs: 12,
                                        sm: 6,
                                        md: 3
                                    }}>
                                    <FormControl fullWidth size="small">
                                        <InputLabel id="fed-role-label">{copy.fedScopeInput}</InputLabel>
                                        <Select
                                            labelId="fed-role-label"
                                            label={copy.fedScopeInput}
                                            value={fedRole}
                                            onChange={(e) => setFedRole(e.target.value as 'viewer' | 'operator')}
                                        >
                                            <MenuItem value="viewer">{copy.roles.viewer.label}</MenuItem>
                                            <MenuItem value="operator">{copy.roles.operator.label}</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                                <Grid
                                    size={{
                                        xs: 12,
                                        sm: 6,
                                        md: 2
                                    }}>
                                    <FormControl fullWidth size="small">
                                        <InputLabel id="fed-exp-label">{copy.fedExpiryInput}</InputLabel>
                                        <Select
                                            labelId="fed-exp-label"
                                            label={copy.fedExpiryInput}
                                            value={fedExpiresDays}
                                            onChange={(e) => setFedExpiresDays(Number(e.target.value))}
                                        >
                                            <MenuItem value={0}>{copy.fedNeverExpires}</MenuItem>
                                            <MenuItem value={90}>{copy.fed90Days}</MenuItem>
                                            <MenuItem value={365}>{copy.fed365Days}</MenuItem>
                                        </Select>
                                    </FormControl>
                                </Grid>
                                <Grid
                                    size={{
                                        xs: 12,
                                        md: 2
                                    }}>
                                    <Button type="submit" variant="contained" fullWidth>
                                        {copy.mintFedTokenBtn}
                                    </Button>
                                </Grid>
                            </Grid>
                        </Box>
                    </CardContent>
                </Card>

                {oneTimeFedToken && (
                    <Alert
                        severity="success"
                        onClose={() => setOneTimeFedToken(null)}
                        action={
                            <Button
                                color="inherit"
                                size="small"
                                startIcon={<ContentCopyRoundedIcon fontSize="small" />}
                                onClick={() => onCopyText(oneTimeFedToken.token)}
                            >
                                {copy.copyBtn}
                            </Button>
                        }
                    >
                        <Typography variant="subtitle2" sx={{
                            fontWeight: 700
                        }}>
                            {copy.newFedTokenTitle} ({oneTimeFedToken.label})
                        </Typography>
                        <Box component="code" sx={{ display: 'block', my: 0.75, p: 1, bgcolor: 'action.hover', borderRadius: 1, wordBreak: 'break-all' }}>
                            {oneTimeFedToken.token}
                        </Box>
                        <Typography variant="body2">{copy.newFedTokenHint}</Typography>
                        <Box sx={{ mt: 1 }}>
                            <Button
                                component={Link}
                                href={scopedHref('/servers?auth=bearer')}
                                size="small"
                                variant="outlined"
                                color="inherit"
                                startIcon={<CloudRoundedIcon fontSize="small" />}
                                data-testid="new-fed-token-open-servers-btn"
                            >
                                {copy.openServersFedBtn}
                            </Button>
                        </Box>
                    </Alert>
                )}

                {federationTokens.length === 0 ? (
                    <Typography variant="body2" sx={{
                        color: "text.secondary"
                    }}>
                        {copy.noFedTokens}
                    </Typography>
                ) : (
                    <Box
                        tabIndex={0}
                        role="region"
                        aria-labelledby="fed-tokens-heading"
                        sx={{ overflowX: 'auto', border: 1, borderColor: 'divider', borderRadius: 1 }}
                    >
                        <Table size="small">
                            <TableHead>
                                <TableRow>
                                    <TableCell>{copy.colName}</TableCell>
                                    <TableCell>{copy.colRole}</TableCell>
                                    <TableCell>Token ID</TableCell>
                                    <TableCell>{copy.colCreated}</TableCell>
                                    <TableCell>{copy.colLastUsed}</TableCell>
                                    <TableCell align="right">{copy.colActions}</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {federationTokens.map((tok) => (
                                    <TableRow key={tok.id}>
                                        <TableCell sx={{ fontWeight: 600 }}>{tok.label}</TableCell>
                                        <TableCell>
                                            <Chip size="small" variant="outlined" label={copy.roles[tok.role]?.label || tok.role} />
                                        </TableCell>
                                        <TableCell><code>{tok.tokenPrefix}</code></TableCell>
                                        <TableCell>{formatDateTime(tok.createdAt, locale)}</TableCell>
                                        <TableCell>{formatDateTime(tok.lastUsedAt, locale)}</TableCell>
                                        <TableCell align="right">
                                            <Button
                                                size="small"
                                                color="error"
                                                onClick={() => setRevokeTokenTarget(tok)}
                                            >
                                                {copy.revokeBtn}
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </Box>
                )}

                <Box sx={{ pt: 2, borderTop: 1, borderColor: 'divider' }} data-testid="mobile-device-tokens-section">
                    <Typography id="mob-tokens-heading" variant="h6">
                        OSCAR-MIKE Mobile Upload Tokens (<code>oscar_mob_*</code>)
                    </Typography>
                    <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
                        Stateless, lane-bound device tokens for OSCAR-MIKE phones. Each token authorizes uploads only to its exact <code>/sensorhub/buckets/mobile/&lt;laneKey&gt;</code> path and can be disabled or revoked immediately.
                    </Typography>

                    <Card variant="outlined" sx={{ mb: 2 }}>
                        <CardContent>
                            <Box component="form" onSubmit={handleCreateMobToken}>
                                <Grid container spacing={2} sx={{ alignItems: 'center' }}>
                                    <Grid size={{ xs: 12, md: 4 }}>
                                        <TextField
                                            required
                                            fullWidth
                                            size="small"
                                            label="Device Label"
                                            value={mobLabel}
                                            onChange={(e) => setMobLabel(e.target.value)}
                                            slotProps={{ htmlInput: { maxLength: 80, 'data-testid': 'users-mob-label-input' } }}
                                        />
                                    </Grid>
                                    <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                                        <TextField
                                            required
                                            fullWidth
                                            size="small"
                                            label="Phone Lane Key"
                                            placeholder="MIKE-01"
                                            value={mobLaneKey}
                                            onChange={(e) => setMobLaneKey(e.target.value)}
                                            slotProps={{ htmlInput: { maxLength: 64, 'data-testid': 'users-mob-lane-input' } }}
                                        />
                                    </Grid>
                                    <Grid size={{ xs: 12, sm: 6, md: 2 }}>
                                        <FormControl fullWidth size="small">
                                            <InputLabel id="mob-exp-label">{copy.fedExpiryInput}</InputLabel>
                                            <Select
                                                labelId="mob-exp-label"
                                                label={copy.fedExpiryInput}
                                                value={mobExpiresDays}
                                                onChange={(e) => setMobExpiresDays(Number(e.target.value))}
                                            >
                                                <MenuItem value={30}>30 days</MenuItem>
                                                <MenuItem value={90}>{copy.fed90Days}</MenuItem>
                                                <MenuItem value={365}>{copy.fed365Days}</MenuItem>
                                                <MenuItem value={0}>{copy.fedNeverExpires}</MenuItem>
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                    <Grid size={{ xs: 12, md: 3 }}>
                                        <Button
                                            type="submit"
                                            variant="contained"
                                            fullWidth
                                            startIcon={<QrCode2RoundedIcon fontSize="small" />}
                                            data-testid="users-mob-mint-btn"
                                        >
                                            Generate Device Token
                                        </Button>
                                    </Grid>
                                </Grid>
                            </Box>
                        </CardContent>
                    </Card>

                    {oneTimeMobToken && (
                        <Alert
                            severity="success"
                            onClose={() => setOneTimeMobToken(null)}
                            sx={{ mb: 2 }}
                            data-testid="users-mob-created-alert"
                        >
                            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: 'center' }}>
                                {oneTimeMobToken.qrDataUrl && (
                                    <Box
                                        component="img"
                                        src={oneTimeMobToken.qrDataUrl}
                                        alt={`Pairing QR for ${oneTimeMobToken.pairingPayload.lane}`}
                                        sx={{ width: 160, height: 160, bgcolor: '#fff', p: 0.5, borderRadius: 1 }}
                                    />
                                )}
                                <Stack spacing={0.75} sx={{ minWidth: 0 }}>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                        Phone Token Created ({oneTimeMobToken.label}) — Lane <code>{oneTimeMobToken.pairingPayload.lane}</code>
                                    </Typography>
                                    <Box component="code" sx={{ display: 'block', p: 1, bgcolor: 'action.hover', borderRadius: 1, wordBreak: 'break-all' }}>
                                        {oneTimeMobToken.token}
                                    </Box>
                                    <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            color="inherit"
                                            startIcon={<ContentCopyRoundedIcon fontSize="small" />}
                                            onClick={() => onCopyText(oneTimeMobToken.token)}
                                        >
                                            {copy.copyBtn} Token
                                        </Button>
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            color="inherit"
                                            startIcon={<ContentCopyRoundedIcon fontSize="small" />}
                                            onClick={() => onCopyText(JSON.stringify(oneTimeMobToken.pairingPayload))}
                                        >
                                            {copy.copyBtn} Pairing JSON
                                        </Button>
                                    </Stack>
                                </Stack>
                            </Stack>
                        </Alert>
                    )}

                    {mobileTokens.length === 0 ? (
                        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                            No mobile device upload tokens have been issued yet.
                        </Typography>
                    ) : (
                        <Box
                            tabIndex={0}
                            role="region"
                            aria-labelledby="mob-tokens-heading"
                            sx={{ overflowX: 'auto', border: 1, borderColor: 'divider', borderRadius: 1 }}
                        >
                            <Table size="small">
                                <TableHead>
                                    <TableRow>
                                        <TableCell>{copy.colName}</TableCell>
                                        <TableCell>Lane Key</TableCell>
                                        <TableCell>Token ID</TableCell>
                                        <TableCell>Status</TableCell>
                                        <TableCell>{copy.colLastUsed}</TableCell>
                                        <TableCell align="right">{copy.colActions}</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {mobileTokens.map((tok) => (
                                        <TableRow key={tok.id}>
                                            <TableCell sx={{ fontWeight: 600 }}>{tok.label}</TableCell>
                                            <TableCell><code>{tok.laneKey}</code></TableCell>
                                            <TableCell><code>{tok.tokenPrefix}</code></TableCell>
                                            <TableCell>
                                                <Chip
                                                    size="small"
                                                    color={tok.enabled ? 'success' : 'default'}
                                                    label={tok.enabled ? 'Enabled' : 'Disabled'}
                                                />
                                            </TableCell>
                                            <TableCell>{formatDateTime(tok.lastUsedAt, locale)}</TableCell>
                                            <TableCell align="right">
                                                <Stack direction="row" spacing={0.5} useFlexGap sx={{ justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                                                    <Button size="small" onClick={() => handleToggleMobToken(tok)}>
                                                        {tok.enabled ? 'Disable' : 'Enable'}
                                                    </Button>
                                                    <Button size="small" color="error" onClick={() => setRevokeMobTarget(tok)}>
                                                        {copy.revokeBtn}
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

            {/* Revoke Federation Token Confirmation (Safe Cancel Focused) */}
            <Dialog open={Boolean(revokeTokenTarget)} onClose={() => setRevokeTokenTarget(null)} maxWidth="xs" fullWidth>
                <DialogTitle>{copy.confirmRevokeTokenTitle}</DialogTitle>
                <DialogContent>
                    <Typography variant="body2">
                        {revokeTokenTarget ? copy.confirmRevokeTokenBody(revokeTokenTarget.label) : ''}
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button autoFocus variant="outlined" onClick={() => setRevokeTokenTarget(null)}>
                        {copy.cancelBtn}
                    </Button>
                    <Button color="error" variant="contained" onClick={handleConfirmRevokeToken}>
                        {copy.revokeBtn}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Revoke Mobile Token Confirmation */}
            <Dialog open={Boolean(revokeMobTarget)} onClose={() => setRevokeMobTarget(null)} maxWidth="xs" fullWidth>
                <DialogTitle>Revoke Mobile Upload Token?</DialogTitle>
                <DialogContent>
                    <Typography variant="body2">
                        {revokeMobTarget
                            ? `Revoking "${revokeMobTarget.label}" will immediately block uploads to lane ${revokeMobTarget.laneKey} using this token.`
                            : ''}
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button autoFocus variant="outlined" onClick={() => setRevokeMobTarget(null)}>
                        {copy.cancelBtn}
                    </Button>
                    <Button color="error" variant="contained" onClick={handleConfirmRevokeMobToken}>
                        {copy.revokeBtn}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
}
