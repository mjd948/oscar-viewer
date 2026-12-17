"use client";

/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    Divider,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import PrintRoundedIcon from '@mui/icons-material/PrintRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import {
    downloadSiteReference,
    fetchSiteReferenceHtml,
    fetchSiteReferenceJson,
    SiteReferenceDocument,
} from '@/lib/data/oscar/AdminApi';

export interface SiteReferencePanelProps {
    locale: string;
    copy: Record<string, string>;
}

function statusChipColor(status: string | null | undefined): 'success' | 'warning' | 'error' | 'default' {
    const u = (status ?? '').toUpperCase();
    if (u.includes('OK') || u.includes('ONLINE') || u.includes('STREAM') || u.includes('START') || u.includes('HEALTHY')) {
        return 'success';
    }
    if (u.includes('FAULT') || u.includes('ERROR') || u.includes('CRIT') || u.includes('EXPIRED')) {
        return 'error';
    }
    if (u.includes('WARN') || u.includes('STALE') || u.includes('OFFLINE') || u.includes('BATTERY')) {
        return 'warning';
    }
    return 'default';
}

function formatBytes(bytes: number | null | undefined): string {
    if (bytes == null || bytes < 0) return '-';
    const gib = bytes / (1024 * 1024 * 1024);
    if (gib >= 1) return `${gib.toFixed(1)} GiB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;
}

export default function SiteReferencePanel({ locale, copy }: SiteReferencePanelProps) {
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [doc, setDoc] = useState<SiteReferenceDocument | null>(null);

    const loadDoc = useCallback(
        async (signal?: AbortSignal) => {
            setLoading(true);
            setError(null);
            try {
                const res = await fetchSiteReferenceJson(locale, signal);
                setDoc(res);
            } catch (err) {
                if ((err as Error)?.name !== 'AbortError') {
                    setError((err as Error)?.message || copy.loadError);
                }
            } finally {
                setLoading(false);
            }
        },
        [locale, copy.loadError]
    );

    useEffect(() => {
        const controller = new AbortController();
        loadDoc(controller.signal);
        return () => controller.abort();
    }, [loadDoc]);

    const handleDownload = async (format: 'html' | 'json') => {
        setExporting(true);
        setError(null);
        setNotice(null);
        try {
            const filename = await downloadSiteReference(format, locale);
            setNotice(copy.siteRefDownloadedNotice.replace('{file}', filename));
        } catch (err) {
            setError((err as Error)?.message || copy.siteRefExportError);
        } finally {
            setExporting(false);
        }
    };

    const handlePrint = async () => {
        setExporting(true);
        setError(null);
        try {
            const { html } = await fetchSiteReferenceHtml(locale, false);
            const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const win = window.open(url, '_blank', 'noopener,noreferrer');
            if (!win) {
                await downloadSiteReference('html', locale);
            } else {
                win.addEventListener(
                    'load',
                    () => {
                        win.print();
                    },
                    { once: true }
                );
            }
            setTimeout(() => URL.revokeObjectURL(url), 60_000);
        } catch (err) {
            setError((err as Error)?.message || copy.siteRefExportError);
        } finally {
            setExporting(false);
        }
    };

    if (loading) {
        return (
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
        );
    }

    if (error && !doc) {
        return (
            <Alert severity="error" data-testid="admin-siteref-error">
                {error}
            </Alert>
        );
    }

    if (!doc) return null;

    const l1 = doc.level1Overview;
    const l3 = doc.level3DeviceInventory;
    const l4 = doc.level4Infrastructure;

    return (
        <Stack spacing={2.25} data-testid="admin-siteref-panel">
            {/* Export Toolbar */}
            <Paper variant="outlined" sx={{ p: 1.5 }}>
                <Stack
                    direction={{ xs: 'column', md: 'row' }}
                    spacing={1.25}
                    sx={{
                        justifyContent: "space-between",
                        alignItems: { xs: 'stretch', md: 'center' }
                    }}>
                    <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
                        <Chip
                            size="small"
                            color={doc.redactionVerification.verifiedZeroSecrets ? 'success' : 'error'}
                            icon={<VerifiedUserRoundedIcon fontSize="small" aria-hidden="true" />}
                            label={copy.zeroSecretsVerifiedBadge}
                            data-testid="siteref-zero-secrets-badge"
                        />
                        <Typography variant="caption" sx={{
                            color: "text.secondary"
                        }}>
                            OSCAR {l1.oscarVersion} &middot; {l1.deploymentModeDetail}
                        </Typography>
                    </Stack>

                    <Stack direction="row" spacing={1} useFlexGap sx={{
                        flexWrap: "wrap"
                    }}>
                        <Button
                            type="button"
                            size="small"
                            variant="contained"
                            startIcon={<PrintRoundedIcon aria-hidden="true" />}
                            disabled={exporting}
                            onClick={handlePrint}
                            data-testid="siteref-print-pdf-btn"
                        >
                            {copy.printPdf}
                        </Button>
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            startIcon={<DownloadRoundedIcon aria-hidden="true" />}
                            disabled={exporting}
                            onClick={() => handleDownload('html')}
                            data-testid="siteref-download-html-btn"
                        >
                            {copy.downloadHtml}
                        </Button>
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            startIcon={<DownloadRoundedIcon aria-hidden="true" />}
                            disabled={exporting}
                            onClick={() => handleDownload('json')}
                            data-testid="siteref-download-json-btn"
                        >
                            {copy.downloadJson}
                        </Button>
                        <Button
                            type="button"
                            size="small"
                            variant="text"
                            startIcon={<RefreshRoundedIcon aria-hidden="true" />}
                            disabled={loading || exporting}
                            onClick={() => loadDoc()}
                        >
                            {copy.refresh}
                        </Button>
                    </Stack>
                </Stack>
            </Paper>

            {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}
            {notice && <Alert severity="success" onClose={() => setNotice(null)}>{notice}</Alert>}

            {/* LEVEL 1: Site & Executive Overview */}
            <Paper variant="outlined" sx={{ p: 2 }} data-testid="siteref-level-1">
                <Typography variant="h6" component="h2" gutterBottom sx={{
                    fontWeight: 700
                }}>
                    1. {copy.siterefLevel1Title}
                </Typography>
                <Typography
                    variant="body2"
                    sx={{
                        color: "text.secondary",
                        mb: 1.5
                    }}>
                    {l1.siteName} ({l1.nodeId || 'OSCAR'}) &middot; {copy.generatedAt}: {doc.generatedAt}
                </Typography>
                <Stack
                    direction="row"
                    spacing={1}
                    useFlexGap
                    sx={{
                        flexWrap: "wrap",
                        mb: 1.5
                    }}>
                    <Chip label={`${copy.kpiLanes}: ${l1.assetCounts.lanes}`} color="primary" variant="outlined" />
                    <Chip label={`${copy.kpiRpms}: ${l1.assetCounts.rpms}`} variant="outlined" />
                    <Chip label={`${copy.kpiCameras}: ${l1.assetCounts.cameras}`} variant="outlined" />
                    <Chip
                        label={`${copy.colWebRelay}: ${l1.assetCounts.webRelaysEnabled}/${l1.assetCounts.webRelaysTotal}`}
                        variant="outlined"
                    />
                    <Chip label={`${copy.kpiMobile}: ${l1.assetCounts.mobileDetectors}`} variant="outlined" />
                    <Chip label={`${copy.kpiCargoUff}: ${l1.assetCounts.cargoUffShares}`} variant="outlined" />
                    <Chip
                        label={`${copy.kpiAccounts}: ${l1.assetCounts.accountsTotal}`}
                        variant="outlined"
                    />
                    <Chip
                        label={`${copy.overallStatus}: ${l1.healthPosture.overallStatus}`}
                        color={statusChipColor(l1.healthPosture.overallStatus)}
                    />
                </Stack>

                {/* Auto-generated SVG Site Topology Diagram (strictly server-sanitized XML) */}
                {l1.topologySvg && (
                    <Box
                        className="oscar-siteref-svg-container"
                        data-testid="siteref-topology-svg"
                        sx={{ mt: 1.5, overflowX: 'auto' }}
                        dangerouslySetInnerHTML={{ __html: l1.topologySvg }}
                    />
                )}
            </Paper>

            {/* LEVEL 2: Operational Views / Gates & Lanes */}
            <Paper variant="outlined" sx={{ p: 2 }} data-testid="siteref-level-2">
                <Typography variant="h6" component="h2" gutterBottom sx={{
                    fontWeight: 700
                }}>
                    2. {copy.siterefLevel2Title}
                </Typography>
                {doc.level2OperationalViews.length === 0 ? (
                    <Alert severity="info">{copy.noLanes}</Alert>
                ) : (
                    <Stack spacing={2}>
                        {doc.level2OperationalViews.map((group) => (
                            <div key={group.viewKey} className="oscar-admin-table-wrap">
                                <table className="oscar-admin-table">
                                    <caption>
                                        {group.viewKey} ({group.laneCount} {copy.kpiLanes}, {group.cameraCount}{' '}
                                        {copy.kpiCameras})
                                    </caption>
                                    <thead>
                                        <tr>
                                            <th scope="col">{copy.colLane}</th>
                                            <th scope="col">{copy.colRpm}</th>
                                            <th scope="col">{copy.colEndpoint}</th>
                                            <th scope="col">{copy.colCameras}</th>
                                            <th scope="col">{copy.colWebRelay}</th>
                                            <th scope="col">{copy.colOcrEml}</th>
                                            <th scope="col">{copy.colState}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {group.lanes.map((lane) => (
                                            <tr key={`${group.viewKey}-${lane.laneId}`}>
                                                <td>
                                                    <strong>{lane.laneName}</strong>
                                                </td>
                                                <td>{lane.rpmType}</td>
                                                <td>
                                                    <code>{lane.rpmEndpoint}</code>
                                                </td>
                                                <td>
                                                    {lane.cameraCount}
                                                    {lane.cameraSummary ? ` (${lane.cameraSummary})` : ''}
                                                </td>
                                                <td>{lane.webRelayEnabled ? lane.webRelayMode : '-'}</td>
                                                <td>
                                                    {[
                                                        lane.ocrEnabled ? 'OCR' : null,
                                                        lane.emlEnabled ? 'EML' : null,
                                                    ]
                                                        .filter(Boolean)
                                                        .join(', ') || '-'}
                                                </td>
                                                <td>
                                                    <Chip
                                                        size="small"
                                                        color={statusChipColor(lane.operationalHealth)}
                                                        label={lane.operationalHealth}
                                                    />
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        ))}
                    </Stack>
                )}
            </Paper>

            {/* LEVEL 3: Detailed Network, Sensor & Peripheral Device Inventory */}
            <Paper variant="outlined" sx={{ p: 2 }} data-testid="siteref-level-3">
                <Typography variant="h6" component="h2" gutterBottom sx={{
                    fontWeight: 700
                }}>
                    3. {copy.siterefLevel3Title}
                </Typography>
                <Stack spacing={2}>
                    {/* 3.1 RPMs */}
                    <div className="oscar-admin-table-wrap">
                        <table className="oscar-admin-table" data-testid="siteref-rpms-table">
                            <caption>
                                3.1 {copy.kpiRpms} ({l3.rpms.length})
                            </caption>
                            <thead>
                                <tr>
                                    <th scope="col">{copy.colLane}</th>
                                    <th scope="col">{copy.colType}</th>
                                    <th scope="col">{copy.colEndpoint}</th>
                                    <th scope="col">{copy.colProtocol}</th>
                                    <th scope="col">{copy.colState}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {l3.rpms.map((r) => (
                                    <tr key={`${r.laneId}-${r.moduleId}`}>
                                        <td>
                                            <strong>{r.laneName}</strong>
                                        </td>
                                        <td>
                                            {r.model} ({r.driver})
                                        </td>
                                        <td>
                                            <code>
                                                {r.host ? `${r.host}${r.port ? `:${r.port}` : ''}` : '-'}
                                            </code>
                                        </td>
                                        <td>{r.protocol}</td>
                                        <td>
                                            <Chip
                                                size="small"
                                                color={statusChipColor(r.liveStatus)}
                                                label={r.liveStatus}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* 3.2 Cameras */}
                    <div className="oscar-admin-table-wrap">
                        <table className="oscar-admin-table" data-testid="siteref-cameras-table">
                            <caption>
                                3.2 {copy.kpiCameras} ({l3.cameras.length})
                            </caption>
                            <thead>
                                <tr>
                                    <th scope="col">{copy.colName}</th>
                                    <th scope="col">{copy.colLane}</th>
                                    <th scope="col">{copy.colSanitizedUrl}</th>
                                    <th scope="col">{copy.colAuth}</th>
                                    <th scope="col">{copy.colRelay}</th>
                                    <th scope="col">{copy.colCodecFps}</th>
                                    <th scope="col">{copy.colState}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {l3.cameras.map((c) => (
                                    <tr key={c.cameraId}>
                                        <td>
                                            <strong>{c.cameraName}</strong>
                                        </td>
                                        <td>{c.parentLaneName}</td>
                                        <td>
                                            <code>{c.sanitizedStreamUrl || '-'}</code>
                                        </td>
                                        <td>{c.authConfigured ? copy.configured : copy.none}</td>
                                        <td>
                                            <code>{c.mediaMtxRelayPath || '-'}</code>
                                        </td>
                                        <td>
                                            {[
                                                c.liveCodec,
                                                c.liveResolution,
                                                c.liveFps ? `${c.liveFps.toFixed(1)} fps` : null,
                                            ]
                                                .filter(Boolean)
                                                .join(' ') || '-'}
                                        </td>
                                        <td>
                                            <Chip
                                                size="small"
                                                color={statusChipColor(c.streamingHealth)}
                                                label={c.streamingHealth}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* 3.3 WebRelays, 3.4 Mobile, 3.5 Cargo UFF, 3.6 Generic Modules */}
                    {l3.webRelays.length > 0 && (
                        <div className="oscar-admin-table-wrap">
                            <table className="oscar-admin-table" data-testid="siteref-webrelays-table">
                                <caption>
                                    3.3 {copy.colWebRelay} ({l3.webRelays.length})
                                </caption>
                                <thead>
                                    <tr>
                                        <th scope="col">{copy.colLane}</th>
                                        <th scope="col">{copy.colMode}</th>
                                        <th scope="col">{copy.colEndpoint}</th>
                                        <th scope="col">{copy.colAuth}</th>
                                        <th scope="col">{copy.colState}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {l3.webRelays.map((w) => (
                                        <tr key={w.laneId}>
                                            <td>
                                                <strong>{w.laneName}</strong>
                                            </td>
                                            <td>{w.mode}</td>
                                            <td>
                                                <code>
                                                    {w.primaryHost}:{w.primaryPort}
                                                </code>
                                            </td>
                                            <td>{w.authConfigured ? copy.configured : copy.none}</td>
                                            <td>
                                                <Chip
                                                    size="small"
                                                    color={
                                                        !w.enabled
                                                            ? 'default'
                                                            : w.primaryReachable
                                                              ? 'success'
                                                              : 'warning'
                                                    }
                                                    label={
                                                        !w.enabled
                                                            ? copy.disabled
                                                            : w.primaryReachable
                                                              ? 'ONLINE'
                                                              : 'OFFLINE'
                                                    }
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {l3.cargoUffShares.length > 0 && (
                        <div className="oscar-admin-table-wrap">
                            <table className="oscar-admin-table" data-testid="siteref-uff-table">
                                <caption>
                                    3.5 {copy.kpiCargoUff} ({l3.cargoUffShares.length})
                                </caption>
                                <thead>
                                    <tr>
                                        <th scope="col">{copy.colProtocol}</th>
                                        <th scope="col">{copy.colSanitizedUrl}</th>
                                        <th scope="col">{copy.colAuth}</th>
                                        <th scope="col">{copy.colState}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {l3.cargoUffShares.map((u, idx) => (
                                        <tr key={idx}>
                                            <td>{u.protocol}</td>
                                            <td>
                                                <code>
                                                    {u.sanitizedSharePath}
                                                    {u.subPath ? ` / ${u.subPath}` : ''}
                                                </code>
                                            </td>
                                            <td>{u.authConfigured ? copy.configured : copy.none}</td>
                                            <td>
                                                <Chip
                                                    size="small"
                                                    color={statusChipColor(u.indexHealth)}
                                                    label={u.indexHealth}
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <div className="oscar-admin-table-wrap">
                        <table className="oscar-admin-table" data-testid="siteref-generic-modules-table">
                            <caption>
                                3.6 {copy.genericModulesCaption} ({l3.genericSensorsAndModules.length})
                            </caption>
                            <thead>
                                <tr>
                                    <th scope="col">{copy.colName}</th>
                                    <th scope="col">{copy.colCategory}</th>
                                    <th scope="col">{copy.colType}</th>
                                    <th scope="col">{copy.colEndpoint}</th>
                                    <th scope="col">{copy.colState}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {l3.genericSensorsAndModules.map((m) => (
                                    <tr key={m.moduleId}>
                                        <td>
                                            <strong>{m.name}</strong>
                                        </td>
                                        <td>{m.category}</td>
                                        <td>
                                            <code>{m.moduleClass.split('.').pop()}</code>
                                        </td>
                                        <td>
                                            <code>{m.sanitizedEndpoints.join(', ') || '-'}</code>
                                        </td>
                                        <td>
                                            <Chip
                                                size="small"
                                                color={statusChipColor(m.state)}
                                                label={m.state}
                                            />
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </Stack>
            </Paper>

            {/* LEVEL 4: Infrastructure, Storage, Port Matrix & Accounts */}
            <Paper variant="outlined" sx={{ p: 2 }} data-testid="siteref-level-4">
                <Typography variant="h6" component="h2" gutterBottom sx={{
                    fontWeight: 700
                }}>
                    4. {copy.siterefLevel4Title}
                </Typography>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2 }}>
                    <Paper variant="outlined" sx={{ p: 1.5, flex: 1 }}>
                        <Typography variant="subtitle2" gutterBottom sx={{
                            fontWeight: 700
                        }}>
                            {copy.hostEnvironmentTitle}
                        </Typography>
                        <Typography variant="body2">
                            {l4.host.osPrettyName} ({l4.host.architecture}) &middot; {l4.host.runtimeMode}
                        </Typography>
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                display: "block"
                            }}>
                            CPU: {l4.host.cpuModel || '-'} ({l4.host.cpuCores ?? '-'} cores) &middot; RAM:{' '}
                            {formatBytes(l4.host.memoryTotalBytes)} &middot; /dev/shm:{' '}
                            {formatBytes(l4.host.shmBytes)}
                        </Typography>
                    </Paper>
                    <Paper variant="outlined" sx={{ p: 1.5, flex: 1 }}>
                        <Typography variant="subtitle2" gutterBottom sx={{
                            fontWeight: 700
                        }}>
                            {copy.storageProtectionTitle}
                        </Typography>
                        <Typography variant="body2">
                            {l4.storage.databaseEngine} / {l4.storage.storageMode}
                        </Typography>
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                display: "block"
                            }}>
                            Backup: {l4.storage.usbBackupStatus} &middot; UPS: {l4.storage.upsStatus} &middot; TLS:{' '}
                            {l4.storage.tlsStatus}
                            {l4.storage.tlsDaysRemaining != null ? ` (${l4.storage.tlsDaysRemaining}d)` : ''}
                        </Typography>
                    </Paper>
                </Stack>

                <div className="oscar-admin-table-wrap">
                    <table className="oscar-admin-table" data-testid="siteref-ports-table">
                        <caption>4.3 {copy.portBoundaryTitle}</caption>
                        <thead>
                            <tr>
                                <th scope="col">{copy.colService}</th>
                                <th scope="col">{copy.colPort}</th>
                                <th scope="col">{copy.colProtocol}</th>
                                <th scope="col">{copy.colDirection}</th>
                                <th scope="col">{copy.colBoundary}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {l4.portBoundaryMatrix.map((p, idx) => (
                                <tr key={`${p.service}-${p.port}-${idx}`}>
                                    <td>
                                        <strong>{p.service}</strong>
                                    </td>
                                    <td>
                                        <code>{p.port}</code>
                                    </td>
                                    <td>{p.protocol}</td>
                                    <td>{p.direction}</td>
                                    <td>{p.networkBoundary}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <Divider sx={{ my: 2 }} />

                <div className="oscar-admin-table-wrap">
                    <table className="oscar-admin-table" data-testid="siteref-accounts-table">
                        <caption>
                            4.4 {copy.accountsRosterTitle} ({l4.accounts.length})
                        </caption>
                        <thead>
                            <tr>
                                <th scope="col">{copy.colUsername}</th>
                                <th scope="col">{copy.colName}</th>
                                <th scope="col">{copy.colRoles}</th>
                                <th scope="col">{copy.colType}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {l4.accounts.map((a) => (
                                <tr key={a.username}>
                                    <td>
                                        <code>{a.username}</code>
                                    </td>
                                    <td>{a.displayName || '-'}</td>
                                    <td>{a.roles.join(', ') || '-'}</td>
                                    <td>{a.accountType}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </Paper>
        </Stack>
    );
}
