"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import {
    Button,
    Card,
    CardContent,
    Divider,
    Grid,
    Stack,
    Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import {
    downloadExtensionArtifact,
    PolicyPacksExtensionStatus,
} from '@/lib/data/oscar/RuntimeExtensionsApi';
import {
    ExtensionUploadHandler,
    ExtUiCopy,
    PendingConfirmAction,
} from '@/app/_components/extensions/extensionTypes';
import {
    ExtensionDropzone,
    ExtensionSourceChip,
} from '@/app/_components/extensions/ExtensionPanelShared';

export interface PolicyPackExtensionPanelProps {
    baseId: string;
    copy: ExtUiCopy;
    policyPacks: PolicyPacksExtensionStatus;
    uploading: boolean;
    onUploadFile: ExtensionUploadHandler;
    onOpenConfirmDialog: (action: PendingConfirmAction) => void;
}

export default function PolicyPackExtensionPanel({
    baseId,
    copy,
    policyPacks,
    uploading,
    onUploadFile,
    onOpenConfirmDialog,
}: PolicyPackExtensionPanelProps) {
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
                                Active Disposition Codes &amp; Policy
                            </Typography>
                            <ExtensionSourceChip copy={copy} customActive={policyPacks.customActive} />
                        </Stack>
                        <Divider sx={{ mb: 1.5 }} />
                        <Typography variant="body2" sx={{ mb: 1 }}>
                            <strong>Built-In Core:</strong> {policyPacks.builtinSummary}
                        </Typography>
                        {policyPacks.activePack && (
                            <Typography variant="body2" sx={{ mb: 1 }}>
                                <strong>Active Agency Pack:</strong>{' '}
                                {policyPacks.activePack.agencyName} (
                                <code>{policyPacks.activePack.packId}</code> v
                                {policyPacks.activePack.version})
                            </Typography>
                        )}
                        <Typography variant="body2" sx={{ mb: 1 }}>
                            <strong>Effective Custom Codes ({policyPacks.effectiveCustomCodes?.length ?? 0}):</strong>
                        </Typography>
                        {policyPacks.effectiveCustomCodes?.length > 0 && (
                            <ul>
                                {policyPacks.effectiveCustomCodes.map((c) => (
                                    <li key={c.code}>
                                        <code>Code {c.code}</code>: {c.label}
                                    </li>
                                ))}
                            </ul>
                        )}
                        <Stack direction="row" spacing={1.5} sx={{ mt: 2, flexWrap: 'wrap', gap: 1 }}>
                            <Button
                                variant="outlined"
                                size="small"
                                type="button"
                                startIcon={<DownloadRoundedIcon />}
                                onClick={() =>
                                    void downloadExtensionArtifact(
                                        '/templates/policy-pack.json',
                                        'oscar-policy-pack-template.json'
                                    )
                                }
                            >
                                Download Template (.json)
                            </Button>
                            <Button
                                variant="outlined"
                                size="small"
                                type="button"
                                startIcon={<DownloadRoundedIcon />}
                                onClick={() =>
                                    void downloadExtensionArtifact(
                                        '/policy-packs/export',
                                        'oscar-policy-pack.json'
                                    )
                                }
                            >
                                Export Active Policy (.json)
                            </Button>
                            {policyPacks.customActive && (
                                <Button
                                    variant="outlined"
                                    color="warning"
                                    size="small"
                                    type="button"
                                    startIcon={<RestartAltRoundedIcon />}
                                    onClick={() =>
                                        onOpenConfirmDialog({
                                            domain: 'policy-packs',
                                            payload: { action: 'reset' },
                                            title: copy.confirmResetTitle,
                                            body: copy.confirmResetBody,
                                            confirmLabel: copy.confirmResetAction,
                                        })
                                    }
                                >
                                    {copy.resetToDefaultBtn}
                                </Button>
                            )}
                        </Stack>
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
                            Upload Agency Adjudication Policy Pack
                        </Typography>
                        <ExtensionDropzone
                            baseId={baseId}
                            domain="policy-packs"
                            accept=".json,.zip"
                            hintText="Drop a schema-validated policy-pack.json (custom disposition codes > 11) to publish immediately across all Viewer clients and PDF/XLSX reports."
                            uploadBtnLabel={copy.uploadBtn}
                            uploading={uploading}
                            onSelectFile={(file) => onUploadFile('policy-packs', file)}
                        />
                    </CardContent>
                </Card>
            </Grid>
        </Grid>
    );
}
