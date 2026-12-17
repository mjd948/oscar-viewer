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
    Divider,
    Grid,
    Stack,
    Typography,
} from '@mui/material';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import { TrustedCertsExtensionStatus } from '@/lib/data/oscar/RuntimeExtensionsApi';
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

export interface CaExtensionPanelProps {
    baseId: string;
    copy: ExtUiCopy;
    trustedCerts: TrustedCertsExtensionStatus;
    uploading: boolean;
    onUploadFile: ExtensionUploadHandler;
    onOpenConfirmDialog: (action: PendingConfirmAction) => void;
}

export default function CaExtensionPanel({
    baseId,
    copy,
    trustedCerts,
    uploading,
    onUploadFile,
    onOpenConfirmDialog,
}: CaExtensionPanelProps) {
    return (
        <Grid container spacing={3}>
            <Grid
                size={{
                    xs: 12,
                    md: 7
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
                                Composite TLS Truststore Status
                            </Typography>
                            <ExtensionSourceChip copy={copy} customActive={trustedCerts.customActive} />
                        </Stack>
                        <Divider sx={{ mb: 1.5 }} />
                        <Typography variant="body2" sx={{ mb: 1 }}>
                            <strong>System JVM Root Issuers:</strong>{' '}
                            {trustedCerts.systemTrustedIssuerCount} |{' '}
                            <strong>Custom Enterprise Certificates:</strong>{' '}
                            {trustedCerts.customCertificateCount}
                        </Typography>

                        {trustedCerts.customCertificates?.length > 0 && (
                            <table className="oscar-ext-table">
                                <caption className="visually-hidden">Uploaded custom X.509 CA certificates</caption>
                                <thead>
                                    <tr>
                                        <th scope="col">File</th>
                                        <th scope="col">Subject</th>
                                        <th scope="col">Expires</th>
                                        <th scope="col">Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {trustedCerts.customCertificates.map((cert) => (
                                        <tr key={cert.sha256Fingerprint}>
                                            <td>
                                                <FilenameDisplay value={cert.fileName} />
                                            </td>
                                            <td>{cert.subject}</td>
                                            <td>{cert.notAfter.slice(0, 10)}</td>
                                            <td>
                                                <Button
                                                    size="small"
                                                    color="error"
                                                    type="button"
                                                    startIcon={<DeleteOutlineRoundedIcon />}
                                                    aria-label={`Remove certificate ${cert.fileName}`}
                                                    onClick={() =>
                                                        onOpenConfirmDialog({
                                                            domain: 'trusted-certs',
                                                            payload: {
                                                                action: 'delete-cert',
                                                                fileName: cert.fileName,
                                                            },
                                                            title: `Remove ${cert.fileName}?`,
                                                            body: 'This removes the certificate from OSCAR’s composite TLS truststore.',
                                                            confirmLabel: 'Remove Certificate',
                                                        })
                                                    }
                                                >
                                                    Remove
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}

                        {trustedCerts.customActive && (
                            <Box sx={{ mt: 2 }}>
                                <Button
                                    variant="outlined"
                                    color="warning"
                                    size="small"
                                    type="button"
                                    startIcon={<RestartAltRoundedIcon />}
                                    onClick={() =>
                                        onOpenConfirmDialog({
                                            domain: 'trusted-certs',
                                            payload: { action: 'reset' },
                                            title: copy.confirmResetTitle,
                                            body: copy.confirmResetBody,
                                            confirmLabel: copy.confirmResetAction,
                                        })
                                    }
                                >
                                    {copy.resetToDefaultBtn}
                                </Button>
                            </Box>
                        )}
                    </CardContent>
                </Card>
            </Grid>
            <Grid
                size={{
                    xs: 12,
                    md: 5
                }}>
                <Card variant="outlined">
                    <CardContent>
                        <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>
                            Upload Enterprise Root / Intermediate CA
                        </Typography>
                        <ExtensionDropzone
                            baseId={baseId}
                            domain="trusted-certs"
                            accept=".pem,.crt,.cer"
                            hintText="Drop public X.509 CA certificates (.pem, .crt, .cer) for internal OIDC, WebID, or federated nodes. Files containing PRIVATE KEY blocks are rejected automatically."
                            uploadBtnLabel={copy.uploadBtn}
                            uploading={uploading}
                            onSelectFile={(file) => onUploadFile('trusted-certs', file)}
                        />
                    </CardContent>
                </Card>
            </Grid>
        </Grid>
    );
}
