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
    Checkbox,
    Divider,
    FormControlLabel,
    Grid,
    Stack,
    Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import {
    downloadExtensionArtifact,
    RuntimeExtensionsFullStatus,
    SpectroscopyExtensionStatus,
    submitRuntimeExtensionAction,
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

export interface SpectroscopyExtensionPanelProps {
    baseId: string;
    copy: ExtUiCopy;
    spectroscopy: SpectroscopyExtensionStatus;
    syncVersion: number;
    uploading: boolean;
    onStatusChange: (status: RuntimeExtensionsFullStatus) => void;
    onUploadFile: ExtensionUploadHandler;
    onOpenConfirmDialog: (action: PendingConfirmAction) => void;
}

export default function SpectroscopyExtensionPanel({
    baseId,
    copy,
    spectroscopy,
    syncVersion,
    uploading,
    onStatusChange,
    onUploadFile,
    onOpenConfirmDialog,
}: SpectroscopyExtensionPanelProps) {
    const [specMode, setSpecMode] = React.useState<'fallback' | 'override'>(() =>
        spectroscopy.executionMode === 'override' ? 'override' : 'fallback'
    );

    const latestExecutionModeRef = React.useRef(spectroscopy.executionMode);
    latestExecutionModeRef.current = spectroscopy.executionMode;

    React.useEffect(() => {
        if (latestExecutionModeRef.current === 'override') {
            setSpecMode('override');
        } else {
            setSpecMode('fallback');
        }
    }, [syncVersion]);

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
                                Active Secondary Spectroscopy Engine
                            </Typography>
                            <ExtensionSourceChip copy={copy} customActive={spectroscopy.customActive} />
                        </Stack>
                        <Divider sx={{ mb: 1.5 }} />
                        <Stack spacing={1}>
                            <Typography variant="body2">
                                <strong>Active Classifier / Endpoint:</strong> {spectroscopy.algorithmId}
                            </Typography>
                            <Typography variant="body2">
                                <strong>Package:</strong> <FilenameDisplay value={spectroscopy.fileName} />
                            </Typography>
                            <Typography variant="body2">
                                <strong>Execution Mode:</strong>{' '}
                                <code>{spectroscopy.executionMode}</code>
                            </Typography>
                            {spectroscopy.isotopeCount > 0 && (
                                <Typography variant="body2">
                                    <strong>Configured Photopeak Isotopes:</strong>{' '}
                                    {spectroscopy.isotopeCount}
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
                                        '/templates/isotope-library.json',
                                        'oscar-isotope-library-template.json'
                                    )
                                }
                            >
                                Download Isotope Library Template (.json)
                            </Button>
                            {spectroscopy.customActive && (
                                <>
                                    <Button
                                        variant="outlined"
                                        size="small"
                                        type="button"
                                        onClick={() => {
                                            const next =
                                                spectroscopy.executionMode === 'override'
                                                    ? 'fallback'
                                                    : 'override';
                                            void submitRuntimeExtensionAction('spectroscopy', {
                                                action: 'set-mode',
                                                executionMode: next,
                                            }).then(onStatusChange);
                                        }}
                                    >
                                        Switch Mode to{' '}
                                        {spectroscopy.executionMode === 'override'
                                            ? 'Fallback'
                                            : 'Always Override'}
                                    </Button>
                                    <Button
                                        variant="outlined"
                                        color="warning"
                                        size="small"
                                        type="button"
                                        startIcon={<RestartAltRoundedIcon />}
                                        onClick={() =>
                                            onOpenConfirmDialog({
                                                domain: 'spectroscopy',
                                                payload: { action: 'reset' },
                                                title: copy.confirmResetTitle,
                                                body: copy.confirmResetBody,
                                                confirmLabel: copy.confirmResetAction,
                                            })
                                        }
                                    >
                                        {copy.resetToDefaultBtn}
                                    </Button>
                                </>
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
                            Upload Isotope Library or Nuclide Classifier SPI
                        </Typography>
                        <FormControlLabel
                            sx={{ mb: 1 }}
                            control={
                                <Checkbox
                                    checked={specMode === 'override'}
                                    onChange={(e) =>
                                        setSpecMode(e.target.checked ? 'override' : 'fallback')
                                    }
                                />
                            }
                            label="Always run locally in Override Mode (recommended for air-gapped portals without external WebID)"
                        />
                        <ExtensionDropzone
                            baseId={baseId}
                            domain="spectroscopy"
                            accept=".json,.zip,.tar.gz,.tgz,.tar,.jar"
                            hintText="Drop an isotope-library.json photopeak pack or a SpectroscopyIdentificationAlgorithm .jar archive."
                            uploadBtnLabel={copy.uploadBtn}
                            uploading={uploading}
                            onSelectFile={(file) =>
                                onUploadFile('spectroscopy', file, { executionMode: specMode })
                            }
                        />
                    </CardContent>
                </Card>
            </Grid>
        </Grid>
    );
}
