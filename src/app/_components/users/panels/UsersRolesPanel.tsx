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
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    FormControl,
    FormControlLabel,
    InputLabel,
    MenuItem,
    Select,
    Stack,
    Switch,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableRow,
    TextField,
    Typography,
} from '@mui/material';
import PersonAddAlt1RoundedIcon from '@mui/icons-material/PersonAddAlt1Rounded';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import LockResetRoundedIcon from '@mui/icons-material/LockResetRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import GroupAddRoundedIcon from '@mui/icons-material/GroupAddRounded';
import QrCode2RoundedIcon from '@mui/icons-material/QrCode2Rounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import { Locale } from '@/app/contexts/LanguageContext';
import {
    adminCreateUser,
    adminDeleteUser,
    adminIssueUserInvite,
    adminResetUserPassword,
    adminRevokeUserSessions,
    adminUpdateUser,
    AdminUserSummary,
    EnrolledInviteCard,
    isExternalSsoAuthSource,
    OscarSessionInfo,
    OscarUserRoleId,
    PasskeyListResponse,
    syncClientUserDetails,
} from '@/lib/data/oscar/AuthSessionApi';
import {
    buildHubSectionUrl,
    formatDateTime,
    OneTimeTempPassword,
    UsersBanner,
    UsersUiCopy,
} from '@/app/_components/users/usersAccessTypes';

export interface UsersRolesPanelProps {
    locale: Locale;
    copy: UsersUiCopy;
    bulkCopy: { bulkBtn: string; qrInviteBtn: string };
    session: OscarSessionInfo | null;
    passkeyData: PasskeyListResponse | null;
    users: AdminUserSummary[];
    validExternalConsoleUrl: string | null;
    oneTimeTempPassword: OneTimeTempPassword | null;
    setOneTimeTempPassword: React.Dispatch<React.SetStateAction<OneTimeTempPassword | null>>;
    showPasswords: boolean;
    onOpenBulkEnroll: () => void;
    onOpenOnboardingPack: (cards: EnrolledInviteCard[]) => void;
    onCopyText: (text: string) => void;
    onSetBanner: (banner: UsersBanner | null) => void;
    onReloadAll: () => Promise<void>;
    onRefreshSession?: () => Promise<void> | void;
}

export default function UsersRolesPanel({
    locale,
    copy,
    bulkCopy,
    session,
    passkeyData,
    users,
    validExternalConsoleUrl,
    oneTimeTempPassword,
    setOneTimeTempPassword,
    showPasswords,
    onOpenBulkEnroll,
    onOpenOnboardingPack,
    onCopyText,
    onSetBanner,
    onReloadAll,
    onRefreshSession,
}: UsersRolesPanelProps) {
    // Create / Edit User Dialog
    const [userDialogOpen, setUserDialogOpen] = React.useState(false);
    const [editingUser, setEditingUser] = React.useState<AdminUserSummary | null>(null);
    const [formUsername, setFormUsername] = React.useState('');
    const [formDisplayName, setFormDisplayName] = React.useState('');
    const [formRole, setFormRole] = React.useState<OscarUserRoleId>('operator');
    const [formViewsText, setFormViewsText] = React.useState('');
    const [formAutoTempPw, setFormAutoTempPw] = React.useState(true);
    const [formExplicitPw, setFormExplicitPw] = React.useState('');
    const [formMustChangePw, setFormMustChangePw] = React.useState(true);
    const [deleteUserTarget, setDeleteUserTarget] = React.useState<AdminUserSummary | null>(null);
    const [deleteUserConfirmInput, setDeleteUserConfirmInput] = React.useState('');

    const openCreateUserDialog = () => {
        setEditingUser(null);
        setFormUsername('');
        setFormDisplayName('');
        setFormRole('operator');
        setFormViewsText('');
        setFormAutoTempPw(true);
        setFormExplicitPw('');
        setFormMustChangePw(true);
        setUserDialogOpen(true);
    };

    const openEditUserDialog = (u: AdminUserSummary) => {
        setEditingUser(u);
        setFormUsername(u.username);
        setFormDisplayName(u.displayName);
        setFormRole(u.role);
        setFormViewsText((u.allowedViews || []).join(', '));
        setUserDialogOpen(true);
    };

    const handleSaveUser = async (e: React.FormEvent) => {
        e.preventDefault();
        onSetBanner(null);
        // Neither an admin nor a phone upload account is scoped by operational views.
        const unscoped = formRole === 'admin' || formRole === 'mobile-ingest';
        const parsedViews = formViewsText
            .split(/[,\s;]+/)
            .map((v) => v.trim().toLowerCase())
            .filter(Boolean);

        try {
            if (editingUser) {
                const res = await adminUpdateUser(editingUser.username, {
                    displayName: formDisplayName,
                    role: formRole,
                    allowedViews: unscoped ? [] : parsedViews,
                });
                if (editingUser.username === session?.username && passkeyData?.rpIdSupported) {
                    void syncClientUserDetails(
                        passkeyData.rpId,
                        passkeyData.passkeyUserId,
                        res.user.username,
                        res.user.displayName,
                    );
                }
            } else {
                const res = await adminCreateUser({
                    username: formUsername.trim(),
                    displayName: formDisplayName.trim() || formUsername.trim(),
                    role: formRole,
                    allowedViews: unscoped ? [] : parsedViews,
                    password: formAutoTempPw ? undefined : formExplicitPw,
                    // A phone signs in from OSCAR-MIKE and cannot change its password there.
                    mustChangePassword: formRole === 'mobile-ingest' ? false : formAutoTempPw ? true : formMustChangePw,
                });
                if (res.temporaryPassword) {
                    // The web sign-in invite (QR) is no use to a phone: show just the password to type into the app.
                    const card: EnrolledInviteCard | undefined = res.inviteToken && formRole !== 'mobile-ingest'
                        ? {
                            user: res.user,
                            createdNew: true,
                            temporaryPassword: res.temporaryPassword,
                            inviteToken: res.inviteToken,
                            inviteExpiresAt: res.inviteExpiresAt || 0,
                        }
                        : undefined;
                    setOneTimeTempPassword({
                        username: res.user.username,
                        password: res.temporaryPassword,
                        card,
                        isPhoneAccount: formRole === 'mobile-ingest',
                    });
                }
            }
            setUserDialogOpen(false);
            await onReloadAll();
            await onRefreshSession?.();
        } catch (err: any) {
            onSetBanner({ severity: 'error', text: err?.message || 'Could not save user.' });
        }
    };

    const handleToggleUserEnabled = async (u: AdminUserSummary) => {
        try {
            await adminUpdateUser(u.username, { enabled: !u.enabled });
            await onReloadAll();
        } catch (err: any) {
            onSetBanner({ severity: 'error', text: err?.message || 'Could not update user status.' });
        }
    };

    const handleResetPassword = async (u: AdminUserSummary) => {
        try {
            const isPhone = u.role === 'mobile-ingest';
            const res = await adminResetUserPassword(u.username, { mustChangePassword: !isPhone });
            if (res.temporaryPassword) {
                const card: EnrolledInviteCard | undefined = res.inviteToken && !isPhone
                    ? {
                        user: res.user,
                        createdNew: false,
                        temporaryPassword: res.temporaryPassword,
                        inviteToken: res.inviteToken,
                        inviteExpiresAt: res.inviteExpiresAt || 0,
                    }
                    : undefined;
                setOneTimeTempPassword({
                    username: u.username,
                    password: res.temporaryPassword,
                    card,
                    isPhoneAccount: isPhone,
                });
            }
            await onReloadAll();
        } catch (err: any) {
            onSetBanner({ severity: 'error', text: err?.message || 'Password reset failed.' });
        }
    };

    const handleIssueQrInvite = async (u: AdminUserSummary) => {
        try {
            const res = await adminIssueUserInvite(u.username, 168);
            // A new invite revokes the user's earlier ones, including the one behind the
            // temporary-password banner's QR button, so point that button at the new invite.
            setOneTimeTempPassword((prev) =>
                prev?.card && prev.username === u.username
                    ? { ...prev, card: { ...prev.card, inviteToken: res.inviteToken, inviteExpiresAt: res.inviteExpiresAt } }
                    : prev,
            );
            onOpenOnboardingPack([
                {
                    user: res.user,
                    createdNew: false,
                    inviteToken: res.inviteToken,
                    inviteExpiresAt: res.inviteExpiresAt,
                },
            ]);
        } catch (err: any) {
            onSetBanner({ severity: 'error', text: err?.message || 'Could not issue QR invite.' });
        }
    };

    const handleRevokeSessions = async (u: AdminUserSummary) => {
        try {
            const res = await adminRevokeUserSessions(u.username);
            onSetBanner({ severity: 'success', text: `Signed out ${res.revokedSessions} session(s) for ${u.username}.` });
            await onReloadAll();
        } catch (err: any) {
            onSetBanner({ severity: 'error', text: err?.message || 'Could not revoke sessions.' });
        }
    };

    const handleConfirmDeleteUser = async () => {
        if (!deleteUserTarget) return;
        try {
            await adminDeleteUser(deleteUserTarget.username);
            setDeleteUserTarget(null);
            await onReloadAll();
        } catch (err: any) {
            onSetBanner({ severity: 'error', text: err?.message || 'Delete failed.' });
        }
    };

    return (
        <>
            <Stack spacing={2.5}>
                <Stack
                    direction={{ xs: 'column', sm: 'row' }}
                    spacing={1.5}
                    sx={{
                        justifyContent: "space-between",
                        alignItems: { sm: 'center' }
                    }}>
                    <Box>
                        <Typography id="users-table-heading" variant="h6">
                            {copy.usersHeader}
                        </Typography>
                        <Typography variant="body2" sx={{
                            color: "text.secondary"
                        }}>
                            {copy.usersSubheader}
                        </Typography>
                    </Box>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
                        {validExternalConsoleUrl && (
                            <Button
                                component="a"
                                href={buildHubSectionUrl(validExternalConsoleUrl, '#users')}
                                target="_blank"
                                rel="noopener noreferrer"
                                variant="outlined"
                                endIcon={<OpenInNewRoundedIcon fontSize="small" aria-hidden="true" />}
                                data-testid="open-external-sso-console-btn"
                            >
                                {copy.openExternalSsoConsoleBtn}
                            </Button>
                        )}
                        <Button
                            variant="outlined"
                            startIcon={<GroupAddRoundedIcon />}
                            onClick={onOpenBulkEnroll}
                            data-testid="bulk-enroll-button"
                        >
                            {bulkCopy.bulkBtn}
                        </Button>
                        <Button
                            variant="contained"
                            startIcon={<PersonAddAlt1RoundedIcon />}
                            onClick={openCreateUserDialog}
                            data-testid="add-user-button"
                        >
                            {copy.addUserBtn}
                        </Button>
                    </Stack>
                </Stack>

                {oneTimeTempPassword && (
                    <Alert
                        severity="warning"
                        onClose={() => setOneTimeTempPassword(null)}
                        action={
                            <Stack direction="row" spacing={1}>
                                {oneTimeTempPassword.card && (
                                    <Button
                                        color="inherit"
                                        size="small"
                                        startIcon={<QrCode2RoundedIcon fontSize="small" />}
                                        onClick={() => onOpenOnboardingPack([oneTimeTempPassword.card!])}
                                        data-testid="open-single-invite-qr-btn"
                                    >
                                        {bulkCopy.qrInviteBtn}
                                    </Button>
                                )}
                                <Button
                                    color="inherit"
                                    size="small"
                                    startIcon={<ContentCopyRoundedIcon fontSize="small" />}
                                    onClick={() => onCopyText(oneTimeTempPassword.password)}
                                >
                                    {copy.copyBtn}
                                </Button>
                            </Stack>
                        }
                    >
                        <Typography variant="subtitle2" sx={{
                            fontWeight: 700
                        }}>
                            {copy.tempPasswordTitle} ({oneTimeTempPassword.username}):{' '}
                            <Box component="code" sx={{ fontSize: '1rem', px: 1, py: 0.25, bgcolor: 'action.hover', borderRadius: 1 }}>
                                {oneTimeTempPassword.password}
                            </Box>
                        </Typography>
                        <Typography variant="body2">
                            {oneTimeTempPassword.isPhoneAccount ? copy.phoneAccountHint : copy.tempPasswordHint}
                        </Typography>
                    </Alert>
                )}

                <Box
                    tabIndex={0}
                    role="region"
                    aria-labelledby="users-table-heading"
                    sx={{ overflowX: 'auto', border: 1, borderColor: 'divider', borderRadius: 1 }}
                >
                    <Table size="small">
                        <TableHead>
                            <TableRow>
                                <TableCell>{copy.colUsername}</TableCell>
                                <TableCell>{copy.colRole}</TableCell>
                                <TableCell>{copy.colGateScope}</TableCell>
                                <TableCell>{copy.colStatus}</TableCell>
                                <TableCell>{copy.colSecurity}</TableCell>
                                <TableCell>{copy.colLastUsed}</TableCell>
                                <TableCell align="right">{copy.colActions}</TableCell>
                            </TableRow>
                        </TableHead>
                        <TableBody>
                            {users.map((u) => {
                                const uIsExternalSso = isExternalSsoAuthSource(u.authSource);
                                return (
                                    <TableRow key={u.username} hover>
                                        <TableCell>
                                            <Typography variant="body2" sx={{
                                                fontWeight: 600
                                            }}>
                                                {u.displayName}
                                            </Typography>
                                            <Typography variant="caption" sx={{
                                                color: "text.secondary"
                                            }}>
                                                @{u.username}
                                            </Typography>
                                        </TableCell>
                                        <TableCell>
                                            <Chip
                                                size="small"
                                                color={u.role === 'admin' ? 'primary' : u.role === 'operator' ? 'info' : 'default'}
                                                label={copy.roles[u.role]?.label || u.role}
                                            />
                                        </TableCell>
                                        <TableCell>
                                            {u.role === 'mobile-ingest' ? (
                                                <Typography variant="body2" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    —
                                                </Typography>
                                            ) : u.allowedViews.length === 0 ? (
                                                <Typography variant="body2" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    {copy.allGatesScope}
                                                </Typography>
                                            ) : (
                                                <Stack direction="row" spacing={0.5} useFlexGap sx={{
                                                    flexWrap: "wrap"
                                                }}>
                                                    {u.allowedViews.map((v) => (
                                                        <Chip key={v} size="small" variant="outlined" label={v} />
                                                    ))}
                                                </Stack>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Stack
                                                direction="row"
                                                spacing={0.5}
                                                useFlexGap
                                                sx={{
                                                    alignItems: "center",
                                                    flexWrap: "wrap"
                                                }}>
                                                <Switch
                                                    size="small"
                                                    checked={u.enabled}
                                                    disabled={u.username === session?.username}
                                                    onChange={() => handleToggleUserEnabled(u)}
                                                    slotProps={{
                                                        input: { 'aria-label': `${u.username} ${copy.statusActive}` }
                                                    }}
                                                />
                                                <Chip
                                                    size="small"
                                                    color={u.enabled ? 'success' : 'default'}
                                                    variant="outlined"
                                                    label={u.enabled ? copy.statusActive : copy.statusDisabled}
                                                />
                                                {uIsExternalSso && (
                                                    <Chip size="small" color="info" variant="outlined" label="SSO" />
                                                )}
                                                {u.mustChangePassword && !uIsExternalSso && (
                                                    <Chip size="small" color="warning" label={copy.statusMustChangePw} />
                                                )}
                                            </Stack>
                                        </TableCell>
                                        <TableCell>
                                            <Typography variant="body2">
                                                {u.passkeyCount} Passkey(s) · {u.activeSessions} Session(s)
                                            </Typography>
                                        </TableCell>
                                        <TableCell>{formatDateTime(u.lastLoginAt, locale)}</TableCell>
                                        <TableCell align="right">
                                            <Stack
                                                direction="row"
                                                spacing={0.5}
                                                useFlexGap
                                                sx={{
                                                    justifyContent: "flex-end",
                                                    flexWrap: "wrap",
                                                }}
                                            >
                                                {/* A web sign-in invite is no use to a phone upload account. */}
                                                {u.enabled && !uIsExternalSso && u.role !== 'mobile-ingest' && (
                                                    <Button
                                                        size="small"
                                                        startIcon={<QrCode2RoundedIcon fontSize="small" />}
                                                        onClick={() => handleIssueQrInvite(u)}
                                                        data-testid={`issue-qr-invite-${u.username}`}
                                                    >
                                                        {bulkCopy.qrInviteBtn}
                                                    </Button>
                                                )}
                                                <Button
                                                    size="small"
                                                    startIcon={<EditRoundedIcon fontSize="small" />}
                                                    onClick={() => openEditUserDialog(u)}
                                                >
                                                    {copy.editUserBtn}
                                                </Button>
                                                {!uIsExternalSso && (
                                                    <Button
                                                        size="small"
                                                        startIcon={<LockResetRoundedIcon fontSize="small" />}
                                                        onClick={() => handleResetPassword(u)}
                                                        data-testid={`reset-pw-${u.username}`}
                                                    >
                                                        {copy.resetPwBtn}
                                                    </Button>
                                                )}
                                                {u.activeSessions > 0 && (
                                                    <Button
                                                        size="small"
                                                        startIcon={<LogoutRoundedIcon fontSize="small" />}
                                                        onClick={() => handleRevokeSessions(u)}
                                                    >
                                                        {copy.signOutDevicesBtn}
                                                    </Button>
                                                )}
                                                {u.username !== session?.username && (
                                                    <Button
                                                        size="small"
                                                        color="error"
                                                        startIcon={<DeleteOutlineRoundedIcon fontSize="small" />}
                                                        onClick={() => setDeleteUserTarget(u)}
                                                    >
                                                        {copy.deleteBtn}
                                                    </Button>
                                                )}
                                            </Stack>
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </Box>
            </Stack>

            {/* Create / Edit User Dialog */}
            <Dialog open={userDialogOpen} onClose={() => setUserDialogOpen(false)} maxWidth="sm" fullWidth>
                <Box component="form" onSubmit={handleSaveUser}>
                    <DialogTitle>
                        {editingUser ? copy.editUserDialogTitle : copy.createUserDialogTitle}
                    </DialogTitle>
                    <DialogContent dividers>
                        <Stack spacing={2.5} sx={{ mt: 0.5 }}>
                            <TextField
                                required
                                disabled={Boolean(editingUser)}
                                label={copy.colUsername}
                                value={formUsername}
                                onChange={(e) => setFormUsername(e.target.value)}
                                slotProps={{
                                    htmlInput: { spellCheck: false, autoCapitalize: 'none', autoCorrect: 'off', maxLength: 64 }
                                }}
                            />
                            <TextField
                                label={copy.displayNameLabel}
                                value={formDisplayName}
                                onChange={(e) => setFormDisplayName(e.target.value)}
                                slotProps={{
                                    htmlInput: { maxLength: 128 }
                                }}
                            />
                            <FormControl fullWidth>
                                <InputLabel id="user-role-select-label">{copy.colRole}</InputLabel>
                                <Select
                                    labelId="user-role-select-label"
                                    label={copy.colRole}
                                    value={formRole}
                                    onChange={(e) => setFormRole(e.target.value as OscarUserRoleId)}
                                    inputProps={{ 'data-testid': 'user-role-select' }}
                                >
                                    {(['admin', 'operator', 'viewer', 'mobile-ingest'] as OscarUserRoleId[]).map((r) => (
                                        <MenuItem key={r} value={r}>
                                            <Box>
                                                <Typography variant="body2" sx={{
                                                    fontWeight: 600
                                                }}>
                                                    {copy.roles[r].label}
                                                </Typography>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        color: "text.secondary",
                                                        whiteSpace: 'normal',
                                                        display: 'block'
                                                    }}>
                                                    {copy.roles[r].desc}
                                                </Typography>
                                            </Box>
                                        </MenuItem>
                                    ))}
                                </Select>
                            </FormControl>

                            {formRole === 'mobile-ingest' && (
                                <Alert severity="info" data-testid="user-phone-account-hint">
                                    {copy.phoneAccountHint}
                                </Alert>
                            )}

                            {formRole !== 'admin' && formRole !== 'mobile-ingest' && (
                                <TextField
                                    label={copy.gateViewsInputLabel}
                                    helperText={copy.gateViewsHelper}
                                    value={formViewsText}
                                    onChange={(e) => setFormViewsText(e.target.value)}
                                    slotProps={{
                                        htmlInput: { spellCheck: false, autoCapitalize: 'none' }
                                    }}
                                />
                            )}

                            {!editingUser && (
                                <>
                                    <FormControlLabel
                                        control={
                                            <Checkbox
                                                checked={formAutoTempPw}
                                                onChange={(_e, checked) => setFormAutoTempPw(checked)}
                                            />
                                        }
                                        label={copy.autoGenerateTempPwLabel}
                                    />
                                    {!formAutoTempPw && (
                                        <>
                                            <TextField
                                                required
                                                type={showPasswords ? 'text' : 'password'}
                                                label={copy.initialPasswordLabel}
                                                value={formExplicitPw}
                                                onChange={(e) => setFormExplicitPw(e.target.value)}
                                                autoComplete="new-password"
                                                slotProps={{
                                                    htmlInput: { minLength: 14, maxLength: 512, spellCheck: false }
                                                }}
                                            />
                                            {formRole !== 'mobile-ingest' && (
                                                <FormControlLabel
                                                    control={
                                                        <Checkbox
                                                            checked={formMustChangePw}
                                                            onChange={(_e, checked) => setFormMustChangePw(checked)}
                                                        />
                                                    }
                                                    label={copy.requirePwChangeOnLoginLabel}
                                                />
                                            )}
                                        </>
                                    )}
                                </>
                            )}
                        </Stack>
                    </DialogContent>
                    <DialogActions>
                        <Button onClick={() => setUserDialogOpen(false)}>{copy.cancelBtn}</Button>
                        <Button type="submit" variant="contained">{copy.saveBtn}</Button>
                    </DialogActions>
                </Box>
            </Dialog>

            {/* Delete User Confirmation (Safe Cancel Focused) */}
            <Dialog
                open={Boolean(deleteUserTarget)}
                onClose={() => {
                    setDeleteUserTarget(null);
                    setDeleteUserConfirmInput('');
                }}
                maxWidth="xs"
                fullWidth
                data-testid="users-delete-confirm-dialog"
            >
                <DialogTitle>{copy.confirmDeleteUserTitle}</DialogTitle>
                <DialogContent>
                    <Stack spacing={1.5} sx={{ mt: 0.5 }}>
                        <Alert severity="error" variant="outlined" data-testid="users-delete-danger-alert">
                            {deleteUserTarget ? copy.confirmDeleteUserBody(deleteUserTarget.username) : ''}
                        </Alert>
                        {deleteUserTarget?.role === 'admin' && (
                            <TextField
                                fullWidth
                                size="small"
                                label={deleteUserTarget.username}
                                helperText={copy.confirmDeleteUserTitle}
                                value={deleteUserConfirmInput}
                                onChange={(e) => setDeleteUserConfirmInput(e.target.value)}
                                slotProps={{
                                    htmlInput: {
                                        'data-testid': 'users-delete-admin-confirm-input',
                                        spellCheck: false,
                                        autoCapitalize: 'none',
                                    }
                                }}
                            />
                        )}
                    </Stack>
                </DialogContent>
                <DialogActions>
                    <Button
                        autoFocus
                        variant="outlined"
                        onClick={() => {
                            setDeleteUserTarget(null);
                            setDeleteUserConfirmInput('');
                        }}
                    >
                        {copy.cancelBtn}
                    </Button>
                    <Button
                        color="error"
                        variant="contained"
                        disabled={
                            deleteUserTarget?.role === 'admin' &&
                            deleteUserConfirmInput.trim() !== deleteUserTarget.username
                        }
                        onClick={() => {
                            setDeleteUserConfirmInput('');
                            void handleConfirmDeleteUser();
                        }}
                        data-testid="users-delete-confirm-btn"
                    >
                        {copy.deleteBtn}
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    );
}
