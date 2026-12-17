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
    Chip,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from '@mui/material';
import KeyRoundedIcon from '@mui/icons-material/KeyRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import { Locale } from '@/app/contexts/LanguageContext';
import {
    changeOwnPassword,
    deleteMyPasskey,
    isExternalSsoAuthSource,
    OscarSessionInfo,
    PasskeyItem,
    PasskeyListResponse,
    registerNewPasskey,
    renameMyPasskey,
} from '@/lib/data/oscar/AuthSessionApi';
import { TlsCertificateTrustCard } from '@/app/_components/users/TlsCertificateTrustCard';
import {
    formatDateTime,
    UsersBanner,
    UsersUiCopy,
} from '@/app/_components/users/usersAccessTypes';

export interface MyAccountPasskeysPanelProps {
    locale: Locale;
    copy: UsersUiCopy;
    session: OscarSessionInfo | null;
    isExternalSsoAccount: boolean;
    rpSupported: boolean;
    passkeySupported: boolean;
    passkeyData: PasskeyListResponse | null;
    onPasskeyDataChange: React.Dispatch<React.SetStateAction<PasskeyListResponse | null>>;
    validExternalConsoleUrl: string | null;
    showPasswords: boolean;
    onToggleShowPasswords: () => void;
    onSetBanner: (banner: UsersBanner | null) => void;
    onRefreshSession?: () => Promise<void> | void;
}

export default function MyAccountPasskeysPanel({
    locale,
    copy,
    session,
    isExternalSsoAccount,
    rpSupported,
    passkeySupported,
    passkeyData,
    onPasskeyDataChange,
    validExternalConsoleUrl,
    showPasswords,
    onToggleShowPasswords,
    onSetBanner,
    onRefreshSession,
}: MyAccountPasskeysPanelProps) {
    const [newPasskeyName, setNewPasskeyName] = React.useState('');
    const [registeringPasskey, setRegisteringPasskey] = React.useState(false);
    const [passkeyNotice, setPasskeyNotice] = React.useState<UsersBanner | null>(null);
    const [renameTarget, setRenameTarget] = React.useState<{ id: string; name: string } | null>(null);
    const [deletePasskeyTarget, setDeletePasskeyTarget] = React.useState<PasskeyItem | null>(null);

    // Self-service password state
    const [currentPassword, setCurrentPassword] = React.useState('');
    const [newPassword, setNewPassword] = React.useState('');
    const [confirmPassword, setConfirmPassword] = React.useState('');

    const handleRegisterPasskey = async () => {
        onSetBanner(null);
        setPasskeyNotice(null);
        setRegisteringPasskey(true);
        try {
            const result = await registerNewPasskey(newPasskeyName);
            if (result.status === 'already_exists') {
                setPasskeyNotice({ severity: 'info', text: copy.passkeyAlreadyExists });
            } else if (result.status === 'blocked') {
                setPasskeyNotice({ severity: 'warning', text: copy.passkeyBlockedGuidance });
            } else if (result.status === 'registered' && result.list) {
                onPasskeyDataChange(result.list);
                setNewPasskeyName('');
                setPasskeyNotice({ severity: 'success', text: copy.passkeyAddedSuccess });
                onSetBanner({ severity: 'success', text: copy.passkeyAddedSuccess });
                await onRefreshSession?.();
            }
        } catch (err: any) {
            const msg = err?.message || 'Passkey registration failed.';
            setPasskeyNotice({ severity: 'error', text: msg });
            onSetBanner({ severity: 'error', text: msg });
        } finally {
            setRegisteringPasskey(false);
        }
    };

    const handleConfirmRenamePasskey = async () => {
        if (!renameTarget) return;
        try {
            const updated = await renameMyPasskey(renameTarget.id, renameTarget.name);
            onPasskeyDataChange(updated);
            setRenameTarget(null);
        } catch (err: any) {
            onSetBanner({ severity: 'error', text: err?.message || 'Rename failed.' });
        }
    };

    const handleConfirmDeletePasskey = async () => {
        if (!deletePasskeyTarget) return;
        try {
            const updated = await deleteMyPasskey(deletePasskeyTarget.id);
            onPasskeyDataChange(updated);
            setDeletePasskeyTarget(null);
            await onRefreshSession?.();
        } catch (err: any) {
            onSetBanner({ severity: 'error', text: err?.message || 'Delete failed.' });
        }
    };

    const handlePasswordSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        onSetBanner(null);
        if (isExternalSsoAuthSource(session?.authSource)) {
            onSetBanner({ severity: 'info', text: copy.ssoManagedPasswordDesc });
            return;
        }
        if (!currentPassword) {
            onSetBanner({ severity: 'error', text: copy.currentPasswordRequiredError });
            return;
        }
        if (newPassword !== confirmPassword) {
            onSetBanner({ severity: 'error', text: copy.passwordMismatchError });
            return;
        }
        try {
            await changeOwnPassword(currentPassword, newPassword);
            setCurrentPassword('');
            setNewPassword('');
            setConfirmPassword('');
            onSetBanner({ severity: 'success', text: copy.passwordUpdatedSuccess });
        } catch (err: any) {
            onSetBanner({ severity: 'error', text: err?.message || 'Password update failed.' });
        }
    };

    return (
        <>
            <Stack spacing={3}>
                {session && (
                    <Card variant="outlined">
                        <CardContent>
                            <Typography variant="h6" gutterBottom>
                                {copy.accountSummaryTitle}
                            </Typography>
                            <Stack
                                direction="row"
                                spacing={1.5}
                                useFlexGap
                                sx={{
                                    flexWrap: "wrap",
                                    alignItems: "center"
                                }}>
                                <Chip label={`${session.displayName} (@${session.username})`} color="primary" />
                                <Chip
                                    label={copy.roles[session.primaryRole]?.label || session.primaryRole}
                                    variant="outlined"
                                />
                                <Chip
                                    color="success"
                                    variant="outlined"
                                    label={
                                        session.idleTimeoutSeconds === 0 && session.absoluteTimeoutSeconds === 0
                                            ? copy.staySignedInBadge
                                            : copy.timedSessionBadge(
                                                Math.round(session.idleTimeoutSeconds / 60),
                                                Math.round(session.absoluteTimeoutSeconds / 3600),
                                            )
                                    }
                                />
                                <Chip
                                    variant="outlined"
                                    label={
                                        session.allowedViews.length === 0
                                            ? copy.allGatesScope
                                            : `${copy.scopedGatesLabel}: ${session.allowedViews.join(', ')}`
                                    }
                                />
                                {isExternalSsoAccount && (
                                    <Chip
                                        color="info"
                                        variant="outlined"
                                        label={copy.ssoAccountBadge}
                                        data-testid="account-sso-source-badge"
                                    />
                                )}
                            </Stack>
                        </CardContent>
                    </Card>
                )}

                {/* Passkey Registration & List */}
                <Card variant="outlined">
                    <CardContent>
                        <Stack spacing={2}>
                            <Box>
                                <Typography id="my-passkeys-heading" variant="h6">
                                    {copy.passkeysTitle}
                                </Typography>
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>
                                    {copy.passkeysSubtitle}
                                </Typography>
                            </Box>

                            {!rpSupported && (
                                <Alert severity="warning">{copy.passkeyIpWarning}</Alert>
                            )}

                            {passkeySupported && rpSupported && (
                                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{
                                    alignItems: { sm: 'center' }
                                }}>
                                    <TextField
                                        size="small"
                                        label={copy.passkeyNicknameLabel}
                                        value={newPasskeyName}
                                        onChange={(e) => setNewPasskeyName(e.target.value)}
                                        sx={{ flex: 1 }}
                                        slotProps={{
                                            htmlInput: { maxLength: 64 }
                                        }}
                                    />
                                    <Button
                                        variant="contained"
                                        startIcon={<KeyRoundedIcon />}
                                        disabled={registeringPasskey}
                                        onClick={handleRegisterPasskey}
                                        data-testid="add-passkey-btn"
                                    >
                                        {copy.addPasskeyBtn}
                                    </Button>
                                </Stack>
                            )}

                            {passkeyNotice && (
                                <Alert
                                    severity={passkeyNotice.severity}
                                    onClose={() => setPasskeyNotice(null)}
                                    data-testid="passkey-inline-alert"
                                >
                                    {passkeyNotice.text}
                                </Alert>
                            )}

                            <TlsCertificateTrustCard
                                locale={locale}
                                compact
                                testIdPrefix="passkey-tls-cert"
                            />

                            {(!passkeyData || passkeyData.passkeys.length === 0) ? (
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>
                                    {copy.noPasskeysYet}
                                </Typography>
                            ) : (
                                <Box
                                    tabIndex={0}
                                    role="region"
                                    aria-labelledby="my-passkeys-heading"
                                    sx={{ overflowX: 'auto', border: 1, borderColor: 'divider', borderRadius: 1 }}
                                >
                                    <Table size="small">
                                        <TableHead>
                                            <TableRow>
                                                <TableCell>{copy.colName}</TableCell>
                                                <TableCell>{copy.colType}</TableCell>
                                                <TableCell>{copy.colCreated}</TableCell>
                                                <TableCell>{copy.colLastUsed}</TableCell>
                                                <TableCell align="right">{copy.colActions}</TableCell>
                                            </TableRow>
                                        </TableHead>
                                        <TableBody>
                                            {passkeyData.passkeys.map((pk) => (
                                                <TableRow key={pk.id}>
                                                    <TableCell sx={{ fontWeight: 600 }}>{pk.name}</TableCell>
                                                    <TableCell>
                                                        <Stack direction="row" spacing={1} sx={{
                                                            alignItems: "center"
                                                        }}>
                                                            <span>{pk.authenticatorLabel}</span>
                                                            <Chip
                                                                size="small"
                                                                variant="outlined"
                                                                label={pk.backupState ? copy.syncedBadge : copy.deviceBoundBadge}
                                                            />
                                                        </Stack>
                                                    </TableCell>
                                                    <TableCell>{formatDateTime(pk.createdAt, locale)}</TableCell>
                                                    <TableCell>{formatDateTime(pk.lastUsedAt, locale)}</TableCell>
                                                    <TableCell align="right">
                                                        <Stack direction="row" spacing={1} sx={{
                                                            justifyContent: "flex-end"
                                                        }}>
                                                            <Button
                                                                size="small"
                                                                startIcon={<EditRoundedIcon fontSize="small" />}
                                                                onClick={() => setRenameTarget({ id: pk.id, name: pk.name })}
                                                            >
                                                                {copy.renameBtn}
                                                            </Button>
                                                            <Button
                                                                size="small"
                                                                color="error"
                                                                startIcon={<DeleteOutlineRoundedIcon fontSize="small" />}
                                                                onClick={() => setDeletePasskeyTarget(pk)}
                                                            >
                                                                {copy.removeBtn}
                                                            </Button>
                                                        </Stack>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </Box>
                            )}
                        </Stack>
                    </CardContent>
                </Card>

                {/* Self-Service Password Change (Local accounts only; disabled for OIDC/Tunnel SSO) */}
                {isExternalSsoAccount ? (
                    <Card variant="outlined" data-testid="sso-managed-password-notice">
                        <CardContent>
                            <Stack spacing={1.5} sx={{ maxWidth: 680 }}>
                                <Typography variant="h6">{copy.ssoManagedPasswordTitle}</Typography>
                                <Alert severity="info">
                                    {copy.ssoManagedPasswordDesc}
                                </Alert>
                                {validExternalConsoleUrl && (
                                    <Box>
                                        <Button
                                            component="a"
                                            href={validExternalConsoleUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            variant="outlined"
                                            size="small"
                                            endIcon={<OpenInNewRoundedIcon fontSize="small" aria-hidden="true" />}
                                        >
                                            {copy.openExternalSsoConsoleBtn}
                                        </Button>
                                    </Box>
                                )}
                            </Stack>
                        </CardContent>
                    </Card>
                ) : (
                    <Card variant="outlined" data-testid="local-password-change-card">
                        <CardContent>
                            <Box component="form" onSubmit={handlePasswordSubmit}>
                                <Stack spacing={2} sx={{ maxWidth: 540 }}>
                                    <Box>
                                        <Typography variant="h6">{copy.changePasswordTitle}</Typography>
                                        <Typography variant="body2" sx={{
                                            color: "text.secondary"
                                        }}>
                                            {copy.changePasswordDesc}
                                        </Typography>
                                    </Box>
                                    <TextField
                                        required
                                        type={showPasswords ? 'text' : 'password'}
                                        label={copy.currentPasswordLabel}
                                        value={currentPassword}
                                        onChange={(e) => setCurrentPassword(e.target.value)}
                                        autoComplete="current-password"
                                        slotProps={{
                                            htmlInput: {
                                                spellCheck: false,
                                                autoCorrect: 'off',
                                                autoCapitalize: 'none',
                                                'data-testid': 'current-password-input',
                                            }
                                        }}
                                    />
                                    <TextField
                                        required
                                        type={showPasswords ? 'text' : 'password'}
                                        label={copy.newPasswordLabel}
                                        value={newPassword}
                                        onChange={(e) => setNewPassword(e.target.value)}
                                        autoComplete="new-password"
                                        slotProps={{
                                            htmlInput: {
                                                minLength: 14,
                                                maxLength: 512,
                                                spellCheck: false,
                                                autoCorrect: 'off',
                                                autoCapitalize: 'none',
                                                'data-testid': 'new-password-input',
                                            }
                                        }}
                                    />
                                    <TextField
                                        required
                                        type={showPasswords ? 'text' : 'password'}
                                        label={copy.confirmPasswordLabel}
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        autoComplete="new-password"
                                        slotProps={{
                                            htmlInput: {
                                                minLength: 14,
                                                maxLength: 512,
                                                spellCheck: false,
                                                autoCorrect: 'off',
                                                autoCapitalize: 'none',
                                                'data-testid': 'confirm-password-input',
                                            }
                                        }}
                                    />
                                    <Stack direction="row" spacing={1.5}>
                                        <Button type="submit" variant="contained" data-testid="update-password-btn">
                                            {copy.updatePasswordBtn}
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outlined"
                                            aria-pressed={showPasswords}
                                            onClick={onToggleShowPasswords}
                                        >
                                            {showPasswords ? copy.hideLabel : copy.showLabel}
                                        </Button>
                                    </Stack>
                                </Stack>
                            </Box>
                        </CardContent>
                    </Card>
                )}
            </Stack>

            {/* Rename Passkey Dialog */}
            <Dialog open={Boolean(renameTarget)} onClose={() => setRenameTarget(null)} maxWidth="xs" fullWidth>
                <DialogTitle>{copy.renameBtn}</DialogTitle>
                <DialogContent>
                    <TextField
                        autoFocus
                        fullWidth
                        margin="dense"
                        label={copy.colName}
                        value={renameTarget?.name || ''}
                        onChange={(e) => setRenameTarget((prev) => (prev ? { ...prev, name: e.target.value } : null))}
                        slotProps={{
                            htmlInput: { maxLength: 64 }
                        }}
                    />
                </DialogContent>
                <DialogActions>
                    <Button onClick={() => setRenameTarget(null)}>{copy.cancelBtn}</Button>
                    <Button variant="contained" onClick={handleConfirmRenamePasskey}>{copy.saveBtn}</Button>
                </DialogActions>
            </Dialog>

            {/* Delete Passkey Confirmation (Safe Cancel Focused) */}
            <Dialog open={Boolean(deletePasskeyTarget)} onClose={() => setDeletePasskeyTarget(null)} maxWidth="xs" fullWidth>
                <DialogTitle>{copy.confirmDeletePasskeyTitle}</DialogTitle>
                <DialogContent>
                    <Typography variant="body2">
                        {deletePasskeyTarget ? copy.confirmDeletePasskeyBody(deletePasskeyTarget.name) : ''}
                    </Typography>
                </DialogContent>
                <DialogActions>
                    <Button autoFocus variant="outlined" onClick={() => setDeletePasskeyTarget(null)}>
                        {copy.cancelBtn}
                    </Button>
                    <Button color="error" variant="contained" onClick={handleConfirmDeletePasskey}>
                        {copy.removeBtn}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
}
