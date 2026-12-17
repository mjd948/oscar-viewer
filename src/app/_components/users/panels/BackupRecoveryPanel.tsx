"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import Link from 'next/link';
import {
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Grid,
    Stack,
    Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import SystemUpdateAltRoundedIcon from '@mui/icons-material/SystemUpdateAltRounded';
import { AdminOverviewResponse } from '@/lib/data/oscar/AuthSessionApi';
import { UsersUiCopy } from '@/app/_components/users/usersAccessTypes';

export interface BackupRecoveryPanelProps {
    copy: UsersUiCopy;
    recovery: AdminOverviewResponse['recovery'];
    onDownloadRecoveryChecklist: () => void;
    onOpenSystemUpdateTab: () => void;
}

export default function BackupRecoveryPanel({
    copy,
    recovery,
    onDownloadRecoveryChecklist,
    onOpenSystemUpdateTab,
}: BackupRecoveryPanelProps) {
    return (
        <Stack spacing={2.5}>
            <Box>
                <Typography variant="h6">{copy.recoveryHeader}</Typography>
                <Typography variant="body2" sx={{
                    color: "text.secondary"
                }}>
                    {copy.recoverySubheader}
                </Typography>
            </Box>

            <Stack direction="row" spacing={1.5} useFlexGap sx={{
                flexWrap: "wrap"
            }}>
                <Chip
                    color={recovery.identityStorePersisted ? 'success' : 'warning'}
                    label="Persistent Sessions & Passkeys (.moduledata/oscar-identity.json)"
                />
                <Chip
                    color="success"
                    variant="outlined"
                    label={`Backup Coverage: ${recovery.includedInBackupArchive}`}
                />
            </Stack>

            <Grid container spacing={2}>
                <Grid
                    size={{
                        xs: 12,
                        md: 4
                    }}>
                    <Card variant="outlined" sx={{ height: '100%' }}>
                        <CardContent>
                            <Typography variant="subtitle1" gutterBottom sx={{
                                fontWeight: 700
                            }}>
                                1. Out-of-the-Box Install
                            </Typography>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>
                                Run <code>oscar init</code> once. Your initial Administrator password is PBKDF2-hashed into OSCAR state and scrubbed from plaintext disk automatically. Add operators, Passkeys, or temporary passwords right here in Users &amp; Access.
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid
                    size={{
                        xs: 12,
                        md: 4
                    }}>
                    <Card variant="outlined" sx={{ height: '100%' }}>
                        <CardContent>
                            <Typography variant="subtitle1" gutterBottom sx={{
                                fontWeight: 700
                            }}>
                                2. One-Command Encrypted Backup
                            </Typography>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>
                                Run <code>oscar backup</code>. Every user account, role, gate assignment, Passkey public key, Federation Token, TLS certificate, and encrypted Zero-Trust WireGuard tunnel state &amp; config (<code>remote-access/</code>) is encrypted and checksum-verified together.
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
                <Grid
                    size={{
                        xs: 12,
                        md: 4
                    }}>
                    <Card variant="outlined" sx={{ height: '100%' }}>
                        <CardContent>
                            <Typography variant="subtitle1" gutterBottom sx={{
                                fontWeight: 700
                            }}>
                                3. Drop-In Hardware Replacement
                            </Typography>
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>
                                If a server PC fails, extract <code>oscar-4.3.0.zip</code> on replacement hardware, supply <code>backup-key.txt</code>, and run <code>oscar restore</code>. All users, Passkeys, alarms, and the Zero-Trust WireGuard tunnel come back online automatically.
                            </Typography>
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            <Stack direction="row" spacing={1.5} useFlexGap sx={{
                flexWrap: "wrap"
            }}>
                <Button
                    variant="contained"
                    startIcon={<DownloadRoundedIcon />}
                    onClick={onDownloadRecoveryChecklist}
                >
                    {copy.downloadChecklistBtn}
                </Button>
                <Button
                    component={Link}
                    href="/usb-backups"
                    variant="outlined"
                    startIcon={<OpenInNewRoundedIcon />}
                >
                    USB NVMe Backups
                </Button>
                <Button
                    variant="outlined"
                    startIcon={<SystemUpdateAltRoundedIcon />}
                    onClick={onOpenSystemUpdateTab}
                    data-testid="recovery-open-system-update-btn"
                >
                    {copy.tabs.systemUpdate}
                </Button>
            </Stack>
        </Stack>
    );
}
