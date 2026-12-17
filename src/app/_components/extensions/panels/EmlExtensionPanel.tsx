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
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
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

export default function EmlExtensionPanel({
    baseId,
    copy,
    eml,
    uploading,
    onUploadFile,
    onOpenConfirmDialog,
}: EmlExtensionPanelProps) {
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
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>
                                No external EML alarm assessment archive is currently loaded. Unlike OCR and Maps (which ship unrestricted defaults), EML models are export-controlled and optional—when unloaded, all Rapiscan occupancy alarms remain active on the Dashboard for operator review.
                            </Typography>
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
