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
    Checkbox,
    Divider,
    FormControlLabel,
    Grid,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import {
    OfflineMapsAdminStatus,
    RuntimeExtensionsFullStatus,
    submitRuntimeExtensionAction,
} from '@/lib/data/oscar/RuntimeExtensionsApi';
import {
    ExtensionUploadHandler,
    ExtUiCopy,
    PendingConfirmAction,
} from '@/app/_components/extensions/extensionTypes';
import { formatBytes } from '@/app/_components/extensions/extensionFormatters';
import {
    ExtensionDropzone,
    ExtensionSourceChip,
    FilenameDisplay,
} from '@/app/_components/extensions/ExtensionPanelShared';

export interface MapsExtensionPanelProps {
    baseId: string;
    copy: ExtUiCopy;
    maps: OfflineMapsAdminStatus;
    uploading: boolean;
    onStatusChange: (status: RuntimeExtensionsFullStatus) => void;
    onUploadFile: ExtensionUploadHandler;
    onOpenConfirmDialog: (action: PendingConfirmAction) => void;
}

export default function MapsExtensionPanel({
    baseId,
    copy,
    maps,
    uploading,
    onStatusChange,
    onUploadFile,
    onOpenConfirmDialog,
}: MapsExtensionPanelProps) {
    const [mapDisplayName, setMapDisplayName] = React.useState('');
    const [mapDefaultChecked, setMapDefaultChecked] = React.useState(true);

    const handleUpload = (file: File | null | undefined) => {
        const extra: Record<string, string> = {};
        if (mapDisplayName.trim()) {
            extra.displayName = mapDisplayName.trim();
        }
        extra.defaultBasemap = mapDefaultChecked ? 'true' : 'false';
        return onUploadFile('maps', file, extra, () => setMapDisplayName(''));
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
                                Active Basemap Configuration
                            </Typography>
                            <ExtensionSourceChip copy={copy} customActive={maps.customActive} />
                        </Stack>
                        <Divider sx={{ mb: 1.5 }} />
                        <Stack spacing={1}>
                            <Typography variant="body2">
                                <strong>Active Display Name:</strong> {maps.displayName}
                            </Typography>
                            {maps.customActive && maps.header && (
                                <>
                                    <Typography variant="body2">
                                        <strong>Archive File:</strong>{' '}
                                        <FilenameDisplay value={maps.activeFileName} /> (
                                        {formatBytes(maps.sizeBytes)})
                                    </Typography>
                                    <Typography variant="body2">
                                        <strong>PMTiles v3 Format:</strong>{' '}
                                        <code>{maps.header.tileType.toUpperCase()}</code> (compression:{' '}
                                        <code>{maps.header.tileCompression}</code>, zoom{' '}
                                        {maps.header.minZoom}–{maps.header.maxZoom})
                                    </Typography>
                                    <Typography variant="body2">
                                        <strong>Geographic Bounds:</strong> [{maps.header.minLat.toFixed(3)},{' '}
                                        {maps.header.minLon.toFixed(3)}] to [
                                        {maps.header.maxLat.toFixed(3)},{' '}
                                        {maps.header.maxLon.toFixed(3)}]
                                    </Typography>
                                    <FormControlLabel
                                        control={
                                            <Checkbox
                                                checked={maps.defaultBasemap}
                                                onChange={(e) =>
                                                    void submitRuntimeExtensionAction('maps', {
                                                        action: 'set-default',
                                                        defaultBasemap: e.target.checked,
                                                    }).then(onStatusChange)
                                                }
                                            />
                                        }
                                        label="Use as default basemap on Map view (prevents outbound internet tile requests on air-gapped networks)"
                                    />
                                </>
                            )}
                        </Stack>

                        {maps.customActive && (
                            <Box sx={{ mt: 2 }}>
                                <Button
                                    variant="outlined"
                                    color="warning"
                                    size="small"
                                    type="button"
                                    startIcon={<RestartAltRoundedIcon />}
                                    onClick={() =>
                                        onOpenConfirmDialog({
                                            domain: 'maps',
                                            payload: { action: 'reset' },
                                            title: copy.confirmResetTitle,
                                            body: copy.confirmResetBody,
                                            confirmLabel: copy.confirmResetAction,
                                        })
                                    }
                                    data-testid="ext-maps-reset-btn"
                                >
                                    {copy.resetToDefaultBtn}
                                </Button>
                            </Box>
                        )}

                        {maps.storedPacks?.length > 0 && (
                            <Box sx={{ mt: 2.5 }}>
                                <Typography variant="subtitle2" component="h3" sx={{ mb: 1 }}>
                                    Stored Regional Archives (/var/lib/oscar/extensions/maps-storage/)
                                </Typography>
                                <table className="oscar-ext-table">
                                    <caption className="visually-hidden">Stored PMTiles archives</caption>
                                    <thead>
                                        <tr>
                                            <th scope="col">File</th>
                                            <th scope="col">Size</th>
                                            <th scope="col">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {maps.storedPacks.map((pack) => {
                                            const isCurrent =
                                                maps.customActive &&
                                                maps.activeFileName === pack.fileName;
                                            return (
                                                <tr key={pack.fileName}>
                                                    <td>
                                                        <FilenameDisplay value={pack.fileName} />
                                                    </td>
                                                    <td>{formatBytes(pack.sizeBytes)}</td>
                                                    <td>
                                                        <Stack direction="row" spacing={1}>
                                                            {!isCurrent && (
                                                                <Button
                                                                    size="small"
                                                                    type="button"
                                                                    onClick={() =>
                                                                        void submitRuntimeExtensionAction(
                                                                            'maps',
                                                                            {
                                                                                action: 'activate',
                                                                                fileName: pack.fileName,
                                                                            }
                                                                        ).then(onStatusChange)
                                                                    }
                                                                >
                                                                    Activate
                                                                </Button>
                                                            )}
                                                            <Button
                                                                size="small"
                                                                color="error"
                                                                type="button"
                                                                aria-label={`Delete ${pack.fileName}`}
                                                                onClick={() =>
                                                                    onOpenConfirmDialog({
                                                                        domain: 'maps',
                                                                        payload: {
                                                                            action: 'delete-pack',
                                                                            fileName: pack.fileName,
                                                                        },
                                                                        title: `Delete ${pack.fileName}?`,
                                                                        body: 'This permanently deletes the .pmtiles file from /var/lib/oscar/extensions/maps-storage/.',
                                                                        confirmLabel: 'Delete Archive',
                                                                    })
                                                                }
                                                            >
                                                                Delete
                                                            </Button>
                                                        </Stack>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </Box>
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
                            Upload Offline Regional .pmtiles Basemap
                        </Typography>
                        <Stack spacing={1.5} sx={{ mb: 1.5 }}>
                            <TextField
                                size="small"
                                label="Optional Layer Display Name (e.g. Balkans Corridor Vector)"
                                value={mapDisplayName}
                                onChange={(e) => setMapDisplayName(e.target.value)}
                                fullWidth
                            />
                            <FormControlLabel
                                control={
                                    <Checkbox
                                        checked={mapDefaultChecked}
                                        onChange={(e) => setMapDefaultChecked(e.target.checked)}
                                    />
                                }
                                label="Make active default basemap immediately upon upload"
                            />
                        </Stack>
                        <ExtensionDropzone
                            baseId={baseId}
                            domain="maps"
                            accept=".pmtiles"
                            hintText="Drop a PMTiles v3 (.pmtiles) vector (MVT) or raster (PNG/JPEG/WEBP) regional archive up to 2000 MiB."
                            uploadBtnLabel={copy.uploadBtn}
                            uploading={uploading}
                            onSelectFile={handleUpload}
                        />
                        <details className="oscar-ext-details">
                            <summary>How to Extract a Regional .pmtiles File for Your Portal</summary>
                            <Typography variant="body2" sx={{ mt: 1 }}>
                                On any internet-connected staging laptop, slice any bounding box (<code>minLon,minLat,maxLon,maxLat</code>) into a single portable <code>.pmtiles</code> file using the official Protomaps CLI, then upload it here:
                            </Typography>
                            <pre className="oscar-ext-codeblock" tabIndex={0} role="region" aria-label="pmtiles extract command">
                                <code>{`pmtiles extract https://build.protomaps.com/20260101.pmtiles \\
  portal-region.pmtiles \\
  --bbox=-85.50,35.00,-83.00,36.80 --maxzoom=15`}</code>
                            </pre>
                        </details>
                    </CardContent>
                </Card>
            </Grid>
        </Grid>
    );
}
