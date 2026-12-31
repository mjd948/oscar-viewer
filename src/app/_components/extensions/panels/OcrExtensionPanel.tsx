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
import { renderTextWithIconsAndCode } from '@/app/_components/common/PlatformIcons';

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
    const activeCardTitle = copy.ocrActiveCardTitle || 'Active OCR Engine & Plate Rules';
    const engineLabel = copy.ocrEngineLabel || 'Engine';
    const packageLabel = copy.ocrPackageLabel || 'Package';
    const plateRulesLabel = copy.ocrPlateRulesLabel || 'Plate Filter Rules';
    const fastRoiLabel = copy.ocrFastRoiLabel || 'Fast Oriented ROI + PARSeq Pass';
    const fastRoiEnabled = copy.ocrFastRoiEnabled || 'Enabled';
    const fastRoiStandardOnly = copy.ocrFastRoiStandardOnly || 'Standard DBNet Only';
    const activeModelFilesLabel = copy.ocrActiveModelFilesLabel || 'Active Model Files';
    const downloadStarterPackBtn = copy.ocrDownloadStarterPackBtn || 'Download Starter Pack (.zip)';
    const uploadCardTitle = copy.ocrUploadCardTitle || 'Upload Compliant OCR Model Pack or SPI Engine';
    const uploadHint =
        copy.ocrUploadHint ||
        'Drop a Data-Only ONNX + plate-rules.json pack (.zip/.tar.gz), standalone plate-rules.json, or an OcrEngine SPI .jar (max 256 MiB).';
    const specSummary = copy.ocrSpecSummary || 'Compliant OCR Model & Rule Pack Specification';
    const specBody =
        copy.ocrSpecBody ||
        'Include `manifest.json`, optional regional `plate-rules.json` (Unicode Cyrillic/Greek/Arabic or numeric plates), and ONNX weights (`det.onnx`, `rec.onnx`, `dict.txt`). Omitted ONNX files automatically inherit OSCAR’s shipped models when `inheritBuiltinModels: true`.';
    const specExampleAria = copy.ocrSpecExampleAria || 'OCR plate-rules.json example';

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
                            spacing={1}
                            useFlexGap
                            sx={{
                                justifyContent: "space-between",
                                alignItems: "center",
                                flexWrap: "wrap",
                                mb: 1.5
                            }}>
                            <Typography variant="h6" component="h2">
                                {activeCardTitle}
                            </Typography>
                            <ExtensionSourceChip copy={copy} customActive={ocr.customActive} />
                        </Stack>
                        <Divider sx={{ mb: 1.5 }} />
                        <Stack spacing={1}>
                            <Typography variant="body2">
                                <strong>{engineLabel}:</strong>{' '}
                                <bdi dir="ltr">{ocr.engineId} (v{ocr.versionId})</bdi>
                            </Typography>
                            <Typography variant="body2">
                                <strong>{packageLabel}:</strong>{' '}
                                <bdi dir="ltr"><FilenameDisplay value={ocr.fileName} /></bdi>
                            </Typography>
                            <Typography variant="body2">
                                <strong>{plateRulesLabel}:</strong>{' '}
                                <bdi>{ocr.plateRuleDescription}</bdi>{' '}
                                <bdi dir="ltr">(<code>{ocr.plateRuleSetId}</code>)</bdi>
                            </Typography>
                            <Typography variant="body2">
                                <strong>{fastRoiLabel}:</strong>{' '}
                                {ocr.fastRoiSupported ? fastRoiEnabled : fastRoiStandardOnly}
                            </Typography>
                            {ocr.modelFiles?.length > 0 && (
                                <Typography variant="body2">
                                    <strong>{activeModelFilesLabel}:</strong>{' '}
                                    <bdi dir="ltr"><code>{ocr.modelFiles.join(', ')}</code></bdi>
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
                                {downloadStarterPackBtn}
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
                            {uploadCardTitle}
                        </Typography>
                        <ExtensionDropzone
                            baseId={baseId}
                            domain="ocr"
                            accept=".zip,.tar.gz,.tgz,.tar,.jar,.json"
                            hintText={uploadHint}
                            uploadBtnLabel={copy.uploadBtn}
                            uploading={uploading}
                            onSelectFile={(file) => onUploadFile('ocr', file)}
                        />
                        <details className="oscar-ext-details">
                            <summary>{specSummary}</summary>
                            <Typography variant="body2" sx={{ mt: 1 }}>
                                {renderTextWithIconsAndCode(specBody)}
                            </Typography>
                            <pre className="oscar-ext-codeblock" dir="ltr" tabIndex={0} role="region" aria-label={specExampleAria}>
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
