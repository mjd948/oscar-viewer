"use client";

/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    MenuItem,
    Paper,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import {
    fetchSiteDiagramState,
    SiteDiagramLanePin,
    SiteDiagramStateResponse,
    updateSiteDiagramBounds,
    uploadSiteDiagramFile,
} from '@/lib/data/oscar/AdminApi';

export interface AdminSiteDiagramPanelProps {
    copy: Record<string, string>;
    onDataChanged?: () => void;
}

export default function AdminSiteDiagramPanel({
    copy,
    onDataChanged,
}: AdminSiteDiagramPanelProps) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [state, setState] = useState<SiteDiagramStateResponse | null>(null);

    const [lowerLat, setLowerLat] = useState('');
    const [lowerLon, setLowerLon] = useState('');
    const [upperLat, setUpperLat] = useState('');
    const [upperLon, setUpperLon] = useState('');
    const [pins, setPins] = useState<SiteDiagramLanePin[]>([]);
    const [selectedLaneId, setSelectedLaneId] = useState('');

    const hydrate = useCallback((res: SiteDiagramStateResponse) => {
        setState(res);
        setLowerLat(res.lowerLeftBound ? String(res.lowerLeftBound.lat) : '');
        setLowerLon(res.lowerLeftBound ? String(res.lowerLeftBound.lon) : '');
        setUpperLat(res.upperRightBound ? String(res.upperRightBound.lat) : '');
        setUpperLon(res.upperRightBound ? String(res.upperRightBound.lon) : '');
        setPins(res.lanePins ?? []);
        setSelectedLaneId((prev) => prev || res.lanePins?.[0]?.laneId || '');
    }, []);

    const load = useCallback(
        async (signal?: AbortSignal) => {
            setLoading(true);
            setError(null);
            try {
                const res = await fetchSiteDiagramState(signal);
                hydrate(res);
            } catch (err) {
                if ((err as Error)?.name !== 'AbortError') {
                    setError((err as Error)?.message || copy.loadError);
                }
            } finally {
                setLoading(false);
            }
        },
        [hydrate, copy.loadError]
    );

    useEffect(() => {
        const controller = new AbortController();
        load(controller.signal);
        return () => controller.abort();
    }, [load]);

    const parseBounds = () => {
        const llLat = parseFloat(lowerLat);
        const llLon = parseFloat(lowerLon);
        const urLat = parseFloat(upperLat);
        const urLon = parseFloat(upperLon);
        if (
            !Number.isFinite(llLat) ||
            !Number.isFinite(llLon) ||
            !Number.isFinite(urLat) ||
            !Number.isFinite(urLon)
        ) {
            return null;
        }
        return { llLat, llLon, urLat, urLon };
    };

    const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            const b = parseBounds();
            const res = await uploadSiteDiagramFile(
                file,
                b
                    ? { lowerLat: b.llLat, lowerLon: b.llLon, upperLat: b.urLat, upperLon: b.urLon }
                    : undefined
            );
            hydrate(res);
            setNotice(copy.siteDiagramUploadedNotice);
            onDataChanged?.();
        } catch (err) {
            setError((err as Error)?.message || copy.saveError);
        } finally {
            setBusy(false);
        }
    };

    const handleSaveBoundsAndPins = async () => {
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            const b = parseBounds();
            const validPins = pins
                .filter((p) => p.lat != null && p.lon != null && Number.isFinite(p.lat) && Number.isFinite(p.lon))
                .map((p) => ({
                    laneId: p.laneId,
                    lat: p.lat as number,
                    lon: p.lon as number,
                    alt: p.alt ?? 0,
                }));
            const res = await updateSiteDiagramBounds({
                lowerLeftBound: b ? { lat: b.llLat, lon: b.llLon } : undefined,
                upperRightBound: b ? { lat: b.urLat, lon: b.urLon } : undefined,
                lanePins: validPins,
            });
            hydrate(res);
            setNotice(copy.savedNotice);
            onDataChanged?.();
        } catch (err) {
            setError((err as Error)?.message || copy.saveError);
        } finally {
            setBusy(false);
        }
    };

    const handleCanvasClick = (event: React.MouseEvent<HTMLDivElement>) => {
        if (!selectedLaneId) return;
        const b = parseBounds();
        if (!b || b.llLat >= b.urLat || b.llLon >= b.urLon) {
            setError(copy.siteDiagramBoundsInvalid);
            return;
        }
        const rect = event.currentTarget.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        const relX = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
        const relY = Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height));
        const lon = Number((b.llLon + relX * (b.urLon - b.llLon)).toFixed(6));
        const lat = Number((b.urLat - relY * (b.urLat - b.llLat)).toFixed(6));
        setPins((prev) =>
            prev.map((pin) => (pin.laneId === selectedLaneId ? { ...pin, lat, lon } : pin))
        );
    };

    const bounds = parseBounds();
    const selectedPin = pins.find((p) => p.laneId === selectedLaneId) ?? null;
    const placedPinCount = pins.filter((p) => p.lat != null && p.lon != null).length;

    const updateSelectedPinCoord = (axis: 'lat' | 'lon', raw: string) => {
        if (!selectedLaneId) return;
        const parsed = raw.trim() === '' ? null : parseFloat(raw);
        if (parsed !== null && !Number.isFinite(parsed)) return;
        setPins((prev) =>
            prev.map((pin) => (pin.laneId === selectedLaneId ? { ...pin, [axis]: parsed } : pin))
        );
    };

    return (
        <Stack spacing={2} data-testid="admin-site-diagram-panel">
            <Paper variant="outlined" sx={{ p: 1.5 }}>
                <Stack
                    direction="row"
                    sx={{
                        justifyContent: "space-between",
                        alignItems: "center",
                        flexWrap: "wrap",
                        gap: 1
                    }}>
                    <Typography variant="subtitle1" sx={{
                        fontWeight: 700
                    }}>
                        {copy.siteDiagramHeading}
                    </Typography>
                    <Stack direction="row" spacing={1} useFlexGap sx={{
                        flexWrap: "wrap"
                    }}>
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            startIcon={<UploadFileRoundedIcon aria-hidden="true" />}
                            onClick={() => fileInputRef.current?.click()}
                            disabled={busy}
                            data-testid="admin-site-diagram-upload-btn"
                        >
                            {copy.uploadSiteDiagram}
                        </Button>
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept=".png,.jpg,.jpeg,image/png,image/jpeg"
                            hidden
                            onChange={handleUpload}
                            data-testid="admin-site-diagram-upload-input"
                        />
                        <Button
                            type="button"
                            size="small"
                            variant="text"
                            startIcon={<RefreshRoundedIcon aria-hidden="true" />}
                            onClick={() => load()}
                            disabled={loading || busy}
                        >
                            {copy.refresh}
                        </Button>
                        <Button
                            type="button"
                            size="small"
                            variant="contained"
                            startIcon={<SaveRoundedIcon aria-hidden="true" />}
                            onClick={handleSaveBoundsAndPins}
                            disabled={busy}
                            data-testid="admin-site-diagram-save-btn"
                        >
                            {copy.saveAndApply}
                        </Button>
                    </Stack>
                </Stack>
            </Paper>

            {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}
            {notice && <Alert severity="success" onClose={() => setNotice(null)}>{notice}</Alert>}

            {loading ? (
                <Stack
                    direction="row"
                    spacing={1.5}
                    sx={{
                        alignItems: "center",
                        py: 4
                    }}>
                    <CircularProgress size={24} />
                    <Typography variant="body2">{copy.loading}</Typography>
                </Stack>
            ) : (
                <>
                    <Paper variant="outlined" sx={{ p: 2 }}>
                        <Typography
                            variant="subtitle2"
                            sx={{
                                fontWeight: 700,
                                mb: 1.25
                            }}>
                            {copy.siteDiagramBoundsHeading}
                        </Typography>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} useFlexGap sx={{
                            flexWrap: "wrap"
                        }}>
                            <TextField
                                size="small"
                                type="number"
                                label={copy.lowerLeftLat}
                                value={lowerLat}
                                onChange={(e) => setLowerLat(e.target.value)}
                                slotProps={{
                                    htmlInput: { step: 'any', 'data-testid': 'site-diagram-ll-lat' }
                                }}
                            />
                            <TextField
                                size="small"
                                type="number"
                                label={copy.lowerLeftLon}
                                value={lowerLon}
                                onChange={(e) => setLowerLon(e.target.value)}
                                slotProps={{
                                    htmlInput: { step: 'any', 'data-testid': 'site-diagram-ll-lon' }
                                }}
                            />
                            <TextField
                                size="small"
                                type="number"
                                label={copy.upperRightLat}
                                value={upperLat}
                                onChange={(e) => setUpperLat(e.target.value)}
                                slotProps={{
                                    htmlInput: { step: 'any', 'data-testid': 'site-diagram-ur-lat' }
                                }}
                            />
                            <TextField
                                size="small"
                                type="number"
                                label={copy.upperRightLon}
                                value={upperLon}
                                onChange={(e) => setUpperLon(e.target.value)}
                                slotProps={{
                                    htmlInput: { step: 'any', 'data-testid': 'site-diagram-ur-lon' }
                                }}
                            />
                        </Stack>
                    </Paper>

                    <Paper variant="outlined" sx={{ p: 2 }}>
                        <Stack spacing={1.5}>
                            <Stack
                                direction={{ xs: 'column', sm: 'row' }}
                                spacing={1.25}
                                sx={{
                                    alignItems: { xs: 'stretch', sm: 'center' },
                                    justifyContent: "space-between"
                                }}>
                                <Stack
                                    direction="row"
                                    spacing={1}
                                    useFlexGap
                                    sx={{
                                        alignItems: "center",
                                        flexWrap: "wrap"
                                    }}>
                                    <Typography variant="subtitle2" sx={{
                                        fontWeight: 700
                                    }}>
                                        {copy.placeLanePinHint}
                                    </Typography>
                                    <Chip
                                        size="small"
                                        variant="outlined"
                                        label={(copy.pinsPlacedCount || '{placed} / {total}')
                                            .replace('{placed}', String(placedPinCount))
                                            .replace('{total}', String(pins.length))}
                                        data-testid="site-diagram-pins-count"
                                    />
                                </Stack>
                                {pins.length > 0 && (
                                    <TextField
                                        select
                                        size="small"
                                        label={copy.selectLaneToPlace}
                                        value={selectedLaneId}
                                        onChange={(e) => setSelectedLaneId(e.target.value)}
                                        sx={{ minInlineSize: 220 }}
                                        slotProps={{
                                            htmlInput: { 'data-testid': 'site-diagram-lane-select' }
                                        }}
                                    >
                                        {pins.map((p) => (
                                            <MenuItem key={p.laneId} value={p.laneId}>
                                                {p.name}
                                            </MenuItem>
                                        ))}
                                    </TextField>
                                )}
                            </Stack>

                            {selectedPin && (
                                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25} sx={{
                                    alignItems: { xs: 'stretch', sm: 'center' }
                                }}>
                                    <TextField
                                        size="small"
                                        type="number"
                                        label={copy.selectedPinLat || `${selectedPin.name} Lat`}
                                        value={selectedPin.lat != null ? String(selectedPin.lat) : ''}
                                        onChange={(e) => updateSelectedPinCoord('lat', e.target.value)}
                                        slotProps={{
                                            htmlInput: { step: 'any', 'data-testid': 'site-diagram-pin-lat' }
                                        }}
                                    />
                                    <TextField
                                        size="small"
                                        type="number"
                                        label={copy.selectedPinLon || `${selectedPin.name} Lon`}
                                        value={selectedPin.lon != null ? String(selectedPin.lon) : ''}
                                        onChange={(e) => updateSelectedPinCoord('lon', e.target.value)}
                                        slotProps={{
                                            htmlInput: { step: 'any', 'data-testid': 'site-diagram-pin-lon' }
                                        }}
                                    />
                                </Stack>
                            )}

                            {state?.imageUrl ? (
                                <Box>
                                    <div
                                        className="oscar-site-diagram-canvas"
                                        onClick={handleCanvasClick}
                                        data-testid="site-diagram-image-canvas"
                                    >
                                        {/* eslint-disable-next-line @next/next/no-img-element */}
                                        <img src={state.imageUrl} alt={copy.siteDiagramHeading} />
                                        {bounds &&
                                            bounds.llLat < bounds.urLat &&
                                            bounds.llLon < bounds.urLon &&
                                            pins
                                                .filter((p) => p.lat != null && p.lon != null)
                                                .map((p) => {
                                                    const leftPct =
                                                        (((p.lon as number) - bounds.llLon) /
                                                            (bounds.urLon - bounds.llLon)) *
                                                        100;
                                                    const topPct =
                                                        ((bounds.urLat - (p.lat as number)) /
                                                            (bounds.urLat - bounds.llLat)) *
                                                        100;
                                                    return (
                                                        <span
                                                            key={p.laneId}
                                                            className={`oscar-site-diagram-pin${p.laneId === selectedLaneId ? ' is-selected' : ''}`}
                                                            style={{
                                                                left: `${Math.max(0, Math.min(100, leftPct))}%`,
                                                                top: `${Math.max(0, Math.min(100, topPct))}%`,
                                                            }}
                                                        >
                                                            {p.name}
                                                        </span>
                                                    );
                                                })}
                                    </div>
                                </Box>
                            ) : (
                                <Alert severity="info">{copy.noSiteDiagramUploaded}</Alert>
                            )}
                        </Stack>
                    </Paper>
                </>
            )}
        </Stack>
    );
}
