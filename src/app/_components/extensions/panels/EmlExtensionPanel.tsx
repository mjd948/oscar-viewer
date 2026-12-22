"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import {
    Box,
    Button,
    Card,
    CardContent,
    Chip,
    Divider,
    Grid,
    Stack,
    Typography,
} from '@mui/material';
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import GppMaybeRoundedIcon from '@mui/icons-material/GppMaybeRounded';
import { EmlExtensionStatus } from '@/lib/data/oscar/RuntimeExtensionsApi';
import {
    ExtensionUploadHandler,
    ExtUiCopy,
    PendingConfirmAction,
} from '@/app/_components/extensions/extensionTypes';
import {
    ExtensionDropzone,
    ExtensionSourceChip,
    FilenameDisplay,
} from '@/app/_components/extensions/ExtensionPanelShared';

export interface EmlExtensionPanelProps {
    baseId: string;
    copy: ExtUiCopy;
    eml: EmlExtensionStatus;
    uploading: boolean;
    onUploadFile: ExtensionUploadHandler;
    onOpenConfirmDialog: (action: PendingConfirmAction) => void;
}

export type EmlVerificationCopy = Partial<
    Pick<
        ExtUiCopy,
        | 'emlVerificationEd25519'
        | 'emlVerificationAllowlist'
        | 'emlVerificationSignedJar'
        | 'emlVerificationSignedJarUnpinned'
        | 'emlVerificationAdminTrust'
    >
>;

export function resolveEmlVerificationBadge(
    mode?: string,
    trustedCertPinned?: boolean,
    copy?: EmlVerificationCopy,
): {
    label: string;
    color: 'success' | 'info' | 'warning';
    verified: boolean;
} {
    switch ((mode || '').trim().toLowerCase()) {
        case 'ed25519-signed':
            return {
                label: copy?.emlVerificationEd25519 || 'Verified (Ed25519)',
                color: 'success',
                verified: true,
            };
        case 'sha256-allowlist':
            return {
                label: copy?.emlVerificationAllowlist || 'Verified (Allowlist)',
                color: 'success',
                verified: true,
            };
        case 'jar-signed':
            if (trustedCertPinned === true) {
                return {
                    label: copy?.emlVerificationSignedJar || 'Verified (Signed JAR)',
                    color: 'info',
                    verified: true,
                };
            }
            return {
                label: copy?.emlVerificationSignedJarUnpinned || 'Signed JAR (Unpinned)',
                color: 'warning',
                verified: false,
            };
        default:
            return {
                label: copy?.emlVerificationAdminTrust || 'Unpinned (Admin Trust)',
                color: 'warning',
                verified: false,
            };
    }
}

export default function EmlExtensionPanel({
    baseId,
    copy,
    eml,
    uploading,
    onUploadFile,
    onOpenConfirmDialog,
}: EmlExtensionPanelProps) {
    const [copiedSha, setCopiedSha] = React.useState(false);
    const sha256 = (eml.archiveSha256 || eml.sha256 || '').trim();
    const badge = resolveEmlVerificationBadge(eml.verificationMode, eml.trustedCertPinned, copy);

    const handleCopySha = async () => {
        if (!sha256) return;
        try {
            await navigator.clipboard.writeText(sha256);
            setCopiedSha(true);
            window.setTimeout(() => setCopiedSha(false), 2000);
        } catch {
            // ignore clipboard unavailable
        }
    };

    return (
        <Grid container spacing={3}>
            <Grid
                size={{
                    xs: 12,
                    md: 6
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
                                EML Alarm Assessment Runtime
                            </Typography>
                            <ExtensionSourceChip copy={copy} customActive={eml.loaded} optionalUnloaded={!eml.loaded} />
                        </Stack>
                        <Divider sx={{ mb: 1.5 }} />
                        {eml.loaded ? (
                            <Stack spacing={1}>
                                <Typography variant="body2">
                                    <strong>Archive:</strong> <FilenameDisplay value={eml.fileName} />
                                </Typography>
                                <Typography variant="body2">
                                    <strong>Version:</strong> {eml.versionId}
                                </Typography>
                                <Typography variant="body2">
                                    <strong>Collimated / Uncollimated Models:</strong>{' '}
                                    {eml.collimatedModelId} / {eml.uncollimatedModelId}
                                </Typography>
                                <Stack direction="row" spacing={1} useFlexGap sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                                    <Typography variant="body2" component="span">
                                        <strong>Verification:</strong>
                                    </Typography>
                                    <Chip
                                        size="small"
                                        color={badge.color}
                                        icon={badge.verified ? <VerifiedUserRoundedIcon fontSize="small" /> : <GppMaybeRoundedIcon fontSize="small" />}
                                        label={badge.label}
                                        data-testid="eml-verification-badge"
                                    />
                                </Stack>
                                {sha256 && (
                                    <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
                                        <Typography variant="body2" component="span">
                                            <strong>SHA-256:</strong>
                                        </Typography>
                                        <Box
                                            component="code"
                                            title={sha256}
                                            data-testid="eml-sha256-value"
                                            sx={{
                                                fontSize: '0.75rem',
                                                px: 0.75,
                                                py: 0.25,
                                                borderRadius: 0.75,
                                                bgcolor: 'action.hover',
                                                wordBreak: 'break-all',
                                            }}
                                        >
                                            {sha256.length > 24 ? `${sha256.slice(0, 16)}…${sha256.slice(-8)}` : sha256}
                                        </Box>
                                        <Button
                                            type="button"
                                            size="small"
                                            variant="text"
                                            startIcon={<ContentCopyRoundedIcon fontSize="small" />}
                                            onClick={handleCopySha}
                                        >
                                            {copiedSha ? 'Copied' : 'Copy'}
                                        </Button>
                                    </Stack>
                                )}
                                <Box sx={{ mt: 1.5 }}>
                                    <Button
                                        variant="outlined"
                                        color="warning"
                                        size="small"
                                        type="button"
                                        startIcon={<RestartAltRoundedIcon />}
                                        onClick={() =>
                                            onOpenConfirmDialog({
                                                domain: 'eml',
                                                payload: { action: 'unload' },
                                                title: 'Unload EML Plugin?',
                                                body: 'Lanes with EML enabled will fail closed so all primary-scan alarms remain active for human operator adjudication.',
                                                confirmLabel: 'Unload Plugin',
                                            })
                                        }
                                    >
                                        Unload EML Plugin
                                    </Button>
                                </Box>
                            </Stack>
                        ) : (
                            <Stack spacing={1}>
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>
                                    No external EML alarm assessment archive is currently loaded. Unlike OCR and Maps (which ship unrestricted defaults), EML models are export-controlled and optional—when unloaded, all Rapiscan occupancy alarms remain active on the Dashboard for operator review.
                                </Typography>
                                {(eml.ed25519Enforced || eml.allowlistEnforced || eml.unsignedJarsDisabled) && (
                                    <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: 'wrap' }}>
                                        {eml.ed25519Enforced && (
                                            <Chip size="small" color="success" variant="outlined" label="Ed25519 Signature Required" />
                                        )}
                                        {eml.allowlistEnforced && (
                                            <Chip size="small" color="success" variant="outlined" label="SHA-256 Allowlist Enforced" />
                                        )}
                                        {eml.unsignedJarsDisabled && (
                                            <Chip size="small" color="info" variant="outlined" label="Unsigned JARs Blocked" />
                                        )}
                                    </Stack>
                                )}
                            </Stack>
                        )}
                    </CardContent>
                </Card>
            </Grid>
            <Grid
                size={{
                    xs: 12,
                    md: 6
                }}>
                <Card variant="outlined">
                    <CardContent>
                        <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>
                            Upload EML Plugin Archive (.jar / .zip / .tar.gz)
                        </Typography>
                        <ExtensionDropzone
                            baseId={baseId}
                            domain="eml"
                            accept=".jar,.zip,.tar.gz,.tgz,.tar"
                            hintText="Drop an LLNL ERNIE VM-250 bundle or standalone EmlAlarmAssessmentAlgorithm SPI .jar."
                            uploadBtnLabel={copy.uploadBtn}
                            uploading={uploading}
                            onSelectFile={(file) => onUploadFile('eml', file)}
                        />
                    </CardContent>
                </Card>
            </Grid>
        </Grid>
    );
}
