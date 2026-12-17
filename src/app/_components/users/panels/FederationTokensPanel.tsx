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
import { Locale } from '@/app/contexts/LanguageContext';
import {
    adminCreateFederationToken,
    adminRevokeFederationToken,
    FederationTokenSummary,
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

    const handleCreateFedToken = async (e: React.FormEvent) => {
        e.preventDefault();
        onSetBanner(null);
        try {
            const created = await adminCreateFederationToken({
                label: fedLabel,
                role: fedRole,
                expiresInDays: fedExpiresDays,
            });
            setOneTimeFedToken({ label: created.record.label, token: created.token });
            setFedLabel('');
            await onReloadAll();
        } catch (err: any) {
            onSetBanner({ severity: 'error', text: err?.message || 'Could not create federation token.' });
        }
    };

    const handleConfirmRevokeToken = async () => {
        if (!revokeTokenTarget) return;
        try {
            await adminRevokeFederationToken(revokeTokenTarget.id);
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
        </>
    );
}
