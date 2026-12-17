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
    OcrExtensionStatus,
} from '@/lib/data/oscar/RuntimeExtensionsApi';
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

export interface OcrExtensionPanelProps {
    baseId: string;
    copy: ExtUiCopy;
    ocr: OcrExtensionStatus;
    uploading: boolean;
    onUploadFile: ExtensionUploadHandler;
    onOpenConfirmDialog: (action: PendingConfirmAction) => void;
}

export default function OcrExtensionPanel({
    baseId,
    copy,
    ocr,
    uploading,
    onUploadFile,
    onOpenConfirmDialog,
}: OcrExtensionPanelProps) {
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
                                Active OCR Engine &amp; Plate Rules
                            </Typography>
                            <ExtensionSourceChip copy={copy} customActive={ocr.customActive} />
                        </Stack>
                        <Divider sx={{ mb: 1.5 }} />
                        <Stack spacing={1}>
                            <Typography variant="body2">
                                <strong>Engine:</strong> {ocr.engineId} (v{ocr.versionId})
                            </Typography>
                            <Typography variant="body2">
                                <strong>Package:</strong> <FilenameDisplay value={ocr.fileName} />
                            </Typography>
                            <Typography variant="body2">
                                <strong>Plate Filter Rules:</strong> {ocr.plateRuleDescription} (<code>{ocr.plateRuleSetId}</code>)
                            </Typography>
                            <Typography variant="body2">
                                <strong>Fast Oriented ROI + PARSeq Pass:</strong>{' '}
                                {ocr.fastRoiSupported ? 'Enabled' : 'Standard DBNet Only'}
                            </Typography>
                            {ocr.modelFiles?.length > 0 && (
                                <Typography variant="body2">
                                    <strong>Active Model Files:</strong>{' '}
                                    <code>{ocr.modelFiles.join(', ')}</code>
                                </Typography>
                            )}
                        </Stack>
                        <Stack direction="row" spacing={1.5} sx={{ mt: 2, flexWrap: 'wrap', gap: 1 }}>
                            <Button
                                variant="outlined"
                                size="small"
                                type="button"
                                startIcon={<DownloadRoundedIcon />}
                                onClick={() =>
                                    void downloadExtensionArtifact(
                                        '/templates/ocr-pack.zip',
                                        'oscar-ocr-pack-template.zip'
                                    )
                                }
                                data-testid="ext-ocr-template-btn"
                            >
                                Download Starter Pack (.zip)
                            </Button>
                            {ocr.customActive && (
                                <Button
                                    variant="outlined"
                                    color="warning"
                                    size="small"
                                    type="button"
                                    startIcon={<RestartAltRoundedIcon />}
                                    onClick={() =>
                                        onOpenConfirmDialog({
                                            domain: 'ocr',
                                            payload: { action: 'reset' },
                                            title: copy.confirmResetTitle,
                                            body: copy.confirmResetBody,
                                            confirmLabel: copy.confirmResetAction,
                                        })
                                    }
                                    data-testid="ext-ocr-reset-btn"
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
                            Upload Compliant OCR Model Pack or SPI Engine
                        </Typography>
                        <ExtensionDropzone
                            baseId={baseId}
                            domain="ocr"
                            accept=".zip,.tar.gz,.tgz,.tar,.jar,.json"
                            hintText="Drop a Data-Only ONNX + plate-rules.json pack (.zip/.tar.gz), standalone plate-rules.json, or an OcrEngine SPI .jar (max 256 MiB)."
                            uploadBtnLabel={copy.uploadBtn}
                            uploading={uploading}
                            onSelectFile={(file) => onUploadFile('ocr', file)}
                        />
                        <details className="oscar-ext-details">
                            <summary>Compliant OCR Model &amp; Rule Pack Specification</summary>
                            <Typography variant="body2" sx={{ mt: 1 }}>
                                Include <code>manifest.json</code>, optional regional <code>plate-rules.json</code> (Unicode Cyrillic/Greek/Arabic or numeric plates), and ONNX weights (<code>det.onnx</code>, <code>rec.onnx</code>, <code>dict.txt</code>). Omitted ONNX files automatically inherit OSCAR’s shipped models when <code>inheritBuiltinModels: true</code>.
                            </Typography>
                            <pre className="oscar-ext-codeblock" tabIndex={0} role="region" aria-label="OCR plate-rules.json example">
                                <code>{`{
  "ruleSetId": "cyrillic-and-numeric-v1",
  "minLength": 5,
  "maxLength": 10,
  "asciiOnly": false,
  "requireLetter": false,
  "requireDigit": true
}`}</code>
                            </pre>
                        </details>
                    </CardContent>
                </Card>
            </Grid>
        </Grid>
    );
}
