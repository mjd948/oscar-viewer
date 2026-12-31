"use client";

/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import CampaignRoundedIcon from '@mui/icons-material/CampaignRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded';
import AdminDialog, { AdminDialogSelect } from '../AdminDialog';
import { AdminCautionBanner, AdminDangerZone } from '../AdminDangerZone';
import SchemaDrivenConfigForm, { SchemaFormLabels } from '../SchemaDrivenConfigForm';
import LaneWebRelayDialog from '@/app/_components/webrelay/LaneWebRelayDialog';
import type { LaneWebRelayStatusEntry } from '@/lib/data/oscar/WebRelayApi';
import {
    AdminNoticeState,
    buildLaneActionNotice,
    isCameraStopped,
    isLaneTransitional,
    isParentModuleStopped,
    isTransitionalState,
    normalizeErrorText,
    resolveCameraConnectionChip,
    resolveDeviceConnectionChip,
    resolveLaneEffectiveState,
    truncateText,
    useBoundedTransitionalRefresh,
} from './adminDeviceStatusHelpers';
import {
    AdminLaneSummary,
    AdminModuleDetail,
    AdminSanitizedConfig,
    createAdminLane,
    deleteAdminLane,
    exportLanesSpreadsheetCsv,
    fetchAdminLanes,
    fetchAdminModuleDetail,
    importLanesSpreadsheetCsv,
    previewLanesSpreadsheetCsv,
    runAdminModuleLifecycle,
    SpreadsheetPreviewResponse,
    triggerBlobDownload,
    updateAdminLane,
} from '@/lib/data/oscar/AdminApi';
import { dispatchTrainingInteraction } from '@/lib/data/oscar/training/interactions';

export interface AdminLanesPanelProps {
    locale: string;
    copy: Record<string, string>;
    schemaLabels: SchemaFormLabels;
    onDataChanged?: () => void;
}

export default function AdminLanesPanel({
    locale,
    copy,
    schemaLabels,
    onDataChanged,
}: AdminLanesPanelProps) {
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<AdminNoticeState | null>(null);
    const [lanes, setLanes] = useState<AdminLaneSummary[]>([]);
    const [views, setViews] = useState<string[]>([]);
    const [search, setSearch] = useState('');
    const [viewFilter, setViewFilter] = useState('');
    const [refreshGeneration, setRefreshGeneration] = useState(0);

    // Edit modal state (schema-driven with secret masking/preservation)
    const [editingDetail, setEditingDetail] = useState<AdminModuleDetail | null>(null);
    const [editDraft, setEditDraft] = useState<AdminSanitizedConfig | null>(null);
    const [editDirty, setEditDirty] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);

    // Create lane modal state
    const [createOpen, setCreateOpen] = useState(false);
    const [createError, setCreateError] = useState<string | null>(null);
    const [newLaneName, setNewLaneName] = useState('');
    const [newLaneUid, setNewLaneUid] = useState('');
    const [newRpmType, setNewRpmType] = useState('RAPISCAN');
    const [newRpmHost, setNewRpmHost] = useState('');
    const [newRpmPort, setNewRpmPort] = useState('1601');
    const [newViewsCsv, setNewViewsCsv] = useState('');

    // Delete confirm dialog state
    const [deleteTarget, setDeleteTarget] = useState<AdminLaneSummary | null>(null);

    // WebRelay dialog state
    const [webRelayLane, setWebRelayLane] = useState<string | null>(null);

    // CSV preview/import dialog state
    const csvFileInputRef = useRef<HTMLInputElement | null>(null);
    const [csvFilename, setCsvFilename] = useState('');
    const [csvRawText, setCsvRawText] = useState('');
    const [csvPreview, setCsvPreview] = useState<SpreadsheetPreviewResponse | null>(null);

    const loadLanes = useCallback(
        async (signal?: AbortSignal, options?: { silent?: boolean }): Promise<AdminLaneSummary[] | null> => {
            const silent = Boolean(options?.silent);
            if (!silent) {
                setLoading(true);
                setError(null);
            }
            try {
                const res = await fetchAdminLanes(locale, signal);
                const nextLanes = res.lanes ?? [];
                setLanes(nextLanes);
                setViews(res.operationalViews ?? []);
                if (!silent) {
                    setRefreshGeneration((g) => g + 1);
                }
                return nextLanes;
            } catch (err) {
                if ((err as Error)?.name !== 'AbortError' && !silent) {
                    setError((err as Error)?.message || copy.loadError);
                }
                return null;
            } finally {
                if (!silent) {
                    setLoading(false);
                }
            }
        },
        [locale, copy.loadError]
    );

    useEffect(() => {
        const controller = new AbortController();
        void loadLanes(controller.signal);
        return () => controller.abort();
    }, [loadLanes]);

    const hasTransitionalLane = useMemo(
        () => lanes.some((lane) => isLaneTransitional(lane)),
        [lanes]
    );

    const refreshTransitionalLanes = useCallback(
        (signal: AbortSignal) => loadLanes(signal, { silent: true }),
        [loadLanes]
    );

    useBoundedTransitionalRefresh(
        hasTransitionalLane,
        refreshTransitionalLanes,
        refreshGeneration
    );

    const filteredLanes = useMemo(() => {
        const q = search.trim().toLowerCase();
        return lanes.filter((lane) => {
            if (viewFilter && !(lane.operationalViewKeys ?? []).includes(viewFilter)) {
                return false;
            }
            if (!q) return true;
            return (
                lane.name.toLowerCase().includes(q) ||
                lane.uniqueID.toLowerCase().includes(q) ||
                lane.rpm.remoteHost.toLowerCase().includes(q) ||
                lane.rpm.type.toLowerCase().includes(q)
            );
        });
    }, [lanes, search, viewFilter]);

    const openEditLane = async (lane: AdminLaneSummary) => {
        setBusy(true);
        setError(null);
        setEditError(null);
        try {
            const detail = await fetchAdminModuleDetail(lane.id, locale);
            setEditingDetail(detail);
            setEditDraft(detail.config);
            setEditDirty(false);
            dispatchTrainingInteraction({ type: 'eml-ocr-inspected' });
        } catch (err) {
            setError((err as Error)?.message || copy.loadError);
        } finally {
            setBusy(false);
        }
    };

    const handleSaveLane = async () => {
        if (!editingDetail || !editDraft) return;
        setBusy(true);
        setError(null);
        setEditError(null);
        try {
            const saved = await updateAdminLane(editingDetail.id, editDraft, true, locale);
            const savedId = editingDetail.id;
            setEditingDetail(null);
            setEditDraft(null);
            setEditDirty(false);
            setEditError(null);
            const refreshed = await loadLanes();
            const latestLane = refreshed?.find((l) => l.id === savedId);
            setNotice(buildLaneActionNotice(latestLane, saved, copy.savedNotice, copy));
            onDataChanged?.();
        } catch (err) {
            setEditError((err as Error)?.message || copy.saveError);
        } finally {
            setBusy(false);
        }
    };

    const handleCreateLane = async () => {
        if (!newLaneName.trim()) {
            setCreateError(copy.laneNameRequired);
            return;
        }
        setBusy(true);
        setCreateError(null);
        try {
            const rpmClassMap: Record<string, string> = {
                RAPISCAN: 'com.botts.impl.system.lane.config.RapiscanRPMConfig',
                ASPECT: 'com.botts.impl.system.lane.config.AspectRPMConfig',
                RS350: 'com.botts.impl.system.lane.config.RS350RPMConfig',
            };
            const parsedPort = parseInt(newRpmPort, 10);
            const operationalViewKeys = newViewsCsv
                .split(',')
                .map((s) => s.trim().toLowerCase())
                .filter(Boolean);
            const trimmedUid = newLaneUid.trim();
            const configPayload: Record<string, unknown> = {
                ...(trimmedUid ? { uniqueID: trimmedUid } : {}),
                operationalViewKeys,
                laneOptionsConfig: newRpmHost.trim()
                    ? {
                          rpmConfig: {
                              objClass: rpmClassMap[newRpmType] ?? rpmClassMap.RAPISCAN,
                              remoteHost: newRpmHost.trim(),
                              remotePort: Number.isFinite(parsedPort) ? parsedPort : 1601,
                          },
                          ffmpegConfig: [],
                      }
                    : undefined,
            };
            const created = await createAdminLane(
                { name: newLaneName.trim(), autoStart: true, config: configPayload },
                locale
            );
            setCreateOpen(false);
            setCreateError(null);
            setNewLaneName('');
            setNewLaneUid('');
            setNewRpmHost('');
            setNewViewsCsv('');
            const refreshed = await loadLanes();
            const latestLane = refreshed?.find((l) => l.id === created?.id);
            setNotice(buildLaneActionNotice(latestLane, created, copy.laneCreatedNotice, copy));
            onDataChanged?.();
        } catch (err) {
            setCreateError((err as Error)?.message || copy.saveError);
        } finally {
            setBusy(false);
        }
    };

    const handleWebRelayClose = useCallback(() => {
        setWebRelayLane(null);
    }, []);

    const handleWebRelayUpdated = useCallback(
        (nextLanes: LaneWebRelayStatusEntry[], mutated?: boolean) => {
            setLanes((prev) =>
                prev.map((lane) => {
                    const matched = nextLanes.find(
                        (entry) =>
                            entry.laneUid === lane.uniqueID ||
                            entry.laneName === lane.name
                    );
                    if (!matched) return lane;
                    return {
                        ...lane,
                        webRelay: {
                            ...lane.webRelay,
                            enabled: matched.enabled,
                            mode: matched.mode,
                            primaryHost: matched.primaryHost,
                            primaryPort: matched.primaryPort,
                            ancillaryEnabled: matched.ancillaryEnabled,
                            ancillaryHost: matched.ancillaryHost,
                            ancillaryPort: matched.ancillaryPort,
                            hasPassword: matched.passwordConfigured,
                            alarmPulseSeconds: matched.alarmPulseSeconds,
                            suppressExtendedOccupancyGamma: matched.suppressExtendedOccupancyGamma,
                            soundOnNeutronAlarm: matched.soundOnNeutronAlarm,
                            primaryReachable: matched.primaryOnline,
                            primaryLatencyMs: matched.primaryState?.latencyMs ?? lane.webRelay?.primaryLatencyMs ?? null,
                            manualLatchActive: matched.manualLatchActive,
                            lastActionSummary: matched.lastActionSummary,
                        },
                    };
                })
            );
            if (mutated) {
                void loadLanes(undefined, { silent: true });
                onDataChanged?.();
            }
        },
        [loadLanes, onDataChanged]
    );

    const handleDeleteLane = async () => {
        if (!deleteTarget) return;
        setBusy(true);
        setError(null);
        try {
            await deleteAdminLane(deleteTarget.id);
            setDeleteTarget(null);
            setNotice({ severity: 'success', message: copy.deletedNotice });
            await loadLanes();
            onDataChanged?.();
        } catch (err) {
            setError((err as Error)?.message || copy.deleteError);
        } finally {
            setBusy(false);
        }
    };

    const handleLaneLifecycle = async (lane: AdminLaneSummary, action: 'start' | 'stop' | 'restart') => {
        setBusy(true);
        setError(null);
        try {
            const updated = await runAdminModuleLifecycle(lane.id, action, locale);
            const defaultMsg =
                action === 'restart' ? copy.restartedNotice : copy.lifecycleUpdatedNotice;
            const refreshed = await loadLanes();
            const latestLane = refreshed?.find((l) => l.id === lane.id);
            setNotice(
                buildLaneActionNotice(
                    latestLane,
                    updated as Partial<AdminLaneSummary>,
                    defaultMsg,
                    copy,
                    action === 'stop'
                )
            );
            onDataChanged?.();
        } catch (err) {
            setError((err as Error)?.message || copy.lifecycleError);
        } finally {
            setBusy(false);
        }
    };

    const handleExportCsv = async () => {
        setBusy(true);
        setError(null);
        try {
            const { blob, filename } = await exportLanesSpreadsheetCsv();
            triggerBlobDownload(blob, filename);
            setNotice({ severity: 'success', message: copy.csvExportedNotice });
        } catch (err) {
            setError((err as Error)?.message || copy.csvError);
        } finally {
            setBusy(false);
        }
    };

    const handleCsvFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        setBusy(true);
        setError(null);
        try {
            const text = await file.text();
            const preview = await previewLanesSpreadsheetCsv(text);
            setCsvFilename(file.name);
            setCsvRawText(text);
            setCsvPreview(preview);
        } catch (err) {
            setError((err as Error)?.message || copy.csvError);
        } finally {
            setBusy(false);
        }
    };

    const handleConfirmCsvImport = async () => {
        if (!csvRawText) return;
        setBusy(true);
        setError(null);
        try {
            await importLanesSpreadsheetCsv(csvFilename || 'config.csv', csvRawText);
            dispatchTrainingInteraction({ type: 'csv-imported' });
            setCsvPreview(null);
            setCsvRawText('');
            setNotice({ severity: 'success', message: copy.csvImportedNotice });
            await loadLanes();
            onDataChanged?.();
        } catch (err) {
            setError((err as Error)?.message || copy.csvError);
        } finally {
            setBusy(false);
        }
    };

    return (
        <Stack spacing={2} data-testid="admin-lanes-panel">
            {/* Toolbar */}
            <Paper variant="outlined" sx={{ p: 1.5 }}>
                <Stack
                    direction={{ xs: 'column', md: 'row' }}
                    spacing={1.25}
                    sx={{
                        alignItems: { xs: 'stretch', md: 'center' },
                        justifyContent: "space-between"
                    }}>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{
                        flex: 1
                    }}>
                        <TextField
                            size="small"
                            placeholder={copy.searchLanesPlaceholder}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            sx={{ minInlineSize: 220 }}
                            slotProps={{
                                htmlInput: { 'data-testid': 'admin-lanes-search' }
                            }}
                        />
                        {views.length > 0 && (
                            <TextField
                                select
                                size="small"
                                label={copy.filterByView}
                                value={viewFilter}
                                onChange={(e) => setViewFilter(e.target.value)}
                                sx={{ minInlineSize: 170 }}
                                slotProps={{
                                    htmlInput: { 'data-testid': 'admin-lanes-view-filter' }
                                }}
                            >
                                <MenuItem value="">{copy.allViews}</MenuItem>
                                {views.map((v) => (
                                    <MenuItem key={v} value={v}>
                                        {v}
                                    </MenuItem>
                                ))}
                            </TextField>
                        )}
                    </Stack>

                    <Stack direction="row" spacing={1} useFlexGap sx={{
                        flexWrap: "wrap"
                    }}>
                        <Button
                            type="button"
                            variant="contained"
                            size="small"
                            startIcon={<AddRoundedIcon aria-hidden="true" />}
                            onClick={() => {
                                setCreateError(null);
                                setCreateOpen(true);
                            }}
                            disabled={busy}
                            data-testid="admin-add-lane-btn"
                        >
                            {copy.addLane}
                        </Button>
                        <Button
                            type="button"
                            variant="outlined"
                            size="small"
                            startIcon={<DownloadRoundedIcon aria-hidden="true" />}
                            onClick={handleExportCsv}
                            disabled={busy || lanes.length === 0}
                            data-testid="admin-export-csv-btn"
                        >
                            {copy.exportCsv}
                        </Button>
                        <Button
                            type="button"
                            variant="outlined"
                            size="small"
                            startIcon={<UploadFileRoundedIcon aria-hidden="true" />}
                            onClick={() => csvFileInputRef.current?.click()}
                            disabled={busy}
                            data-testid="admin-import-csv-btn"
                        >
                            {copy.importCsv}
                        </Button>
                        <input
                            ref={csvFileInputRef}
                            type="file"
                            accept=".csv,text/csv"
                            hidden
                            onChange={handleCsvFileSelected}
                            data-testid="admin-import-csv-input"
                        />
                        <Button
                            type="button"
                            variant="text"
                            size="small"
                            startIcon={<RefreshRoundedIcon aria-hidden="true" />}
                            onClick={() => loadLanes()}
                            disabled={loading || busy}
                            data-testid="admin-lanes-refresh-btn"
                        >
                            {copy.refresh}
                        </Button>
                    </Stack>
                </Stack>
            </Paper>

            {error && (
                <Alert severity="error" onClose={() => setError(null)} data-testid="admin-lanes-error">
                    {error}
                </Alert>
            )}
            {notice && (
                <Alert
                    severity={notice.severity}
                    onClose={() => setNotice(null)}
                    data-testid="admin-lanes-notice"
                >
                    {notice.message}
                </Alert>
            )}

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
            ) : filteredLanes.length === 0 ? (
                <Alert severity="info" data-testid="admin-lanes-empty">
                    {copy.noLanes}
                </Alert>
            ) : (
                <div className="oscar-admin-table-wrap">
                    <table className="oscar-admin-table" data-testid="admin-lanes-table">
                        <caption>
                            {copy.lanesTableCaption} ({filteredLanes.length})
                        </caption>
                        <thead>
                            <tr>
                                <th scope="col">{copy.colLane}</th>
                                <th scope="col">{copy.colViews}</th>
                                <th scope="col">{copy.colRpm}</th>
                                <th scope="col">{copy.colCameras}</th>
                                <th scope="col">{copy.colWebRelay}</th>
                                <th scope="col">{copy.colOcrEml}</th>
                                <th scope="col">{copy.colState}</th>
                                <th scope="col">{copy.colActions}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredLanes.map((lane) => {
                                const laneStopped = isParentModuleStopped(
                                    lane.started,
                                    lane.state
                                );
                                const rpmChip = resolveDeviceConnectionChip(
                                    lane.rpm,
                                    lane.started,
                                    copy,
                                    lane.state
                                );
                                const rpmError =
                                    laneStopped || isTransitionalState(lane.rpm?.state)
                                        ? ''
                                        : normalizeErrorText(lane.rpm?.lastError);
                                const rpmStatusMessage = laneStopped
                                    ? ''
                                    : normalizeErrorText(lane.rpm?.statusMessage);
                                const effectiveState = resolveLaneEffectiveState(lane, copy);
                                const displayedCameras = (lane.cameras ?? []).filter(
                                    (cam, idx) =>
                                        idx < 2 ||
                                        cam.connected === false ||
                                        isTransitionalState(cam.state) ||
                                        Boolean(normalizeErrorText(cam.lastError))
                                );
                                return (
                                <tr key={lane.id} data-testid={`admin-lane-row-${lane.id}`}>
                                    <td>
                                        <Typography variant="body2" sx={{
                                            fontWeight: 700
                                        }}>
                                            {lane.name}
                                        </Typography>
                                        <code dir="ltr" style={{ unicodeBidi: 'isolate' }}>{lane.uniqueID}</code>
                                    </td>
                                    <td>
                                        <Stack direction="row" spacing={0.5} useFlexGap sx={{
                                            flexWrap: "wrap"
                                        }}>
                                            {(lane.operationalViewKeys ?? []).length > 0 ? (
                                                lane.operationalViewKeys.map((v) => (
                                                    <Chip key={v} label={v} size="small" variant="outlined" />
                                                ))
                                            ) : (
                                                <Typography variant="caption" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    -
                                                </Typography>
                                            )}
                                        </Stack>
                                    </td>
                                    <td>
                                        <Stack
                                            direction="row"
                                            spacing={0.5}
                                            useFlexGap
                                            sx={{ alignItems: 'center', flexWrap: 'wrap' }}
                                        >
                                            <Typography variant="body2" sx={{
                                                fontWeight: 600
                                            }}>
                                                {lane.rpm.type}
                                            </Typography>
                                            {rpmChip && (
                                                <Chip
                                                    size="small"
                                                    color={rpmChip.color}
                                                    variant={rpmChip.color === 'success' ? 'outlined' : 'filled'}
                                                    label={rpmChip.label}
                                                    data-testid={`admin-lane-rpm-status-${lane.id}`}
                                                />
                                            )}
                                        </Stack>
                                        <code dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                                            {lane.rpm.remoteHost
                                                ? `${lane.rpm.remoteHost}${lane.rpm.remotePort ? `:${lane.rpm.remotePort}` : ''}`
                                                : '-'}
                                        </code>
                                        {rpmError ? (
                                            <Typography
                                                variant="caption"
                                                color="error"
                                                dir="ltr"
                                                title={rpmError}
                                                sx={{
                                                    display: 'block',
                                                    unicodeBidi: 'isolate',
                                                    wordBreak: 'break-word',
                                                    mt: 0.25,
                                                }}
                                                data-testid={`admin-lane-rpm-error-${lane.id}`}
                                            >
                                                {truncateText(rpmError)}
                                            </Typography>
                                        ) : rpmStatusMessage && lane.rpm?.connected !== true ? (
                                            <Typography
                                                variant="caption"
                                                dir="ltr"
                                                title={rpmStatusMessage}
                                                sx={{
                                                    display: 'block',
                                                    color: 'text.secondary',
                                                    unicodeBidi: 'isolate',
                                                    wordBreak: 'break-word',
                                                    mt: 0.25,
                                                }}
                                            >
                                                {truncateText(rpmStatusMessage)}
                                            </Typography>
                                        ) : null}
                                    </td>
                                    <td>
                                        <Typography variant="body2" sx={{
                                            fontWeight: 600
                                        }}>
                                            {lane.cameras.length}
                                        </Typography>
                                        {displayedCameras.map((cam) => {
                                            const camChip = resolveCameraConnectionChip(
                                                cam,
                                                lane.started,
                                                copy
                                            );
                                            const camStopped = isCameraStopped(cam, lane.started);
                                            const camError =
                                                camStopped || isTransitionalState(cam.state)
                                                    ? ''
                                                    : normalizeErrorText(cam.lastError);
                                            const camStatusMsg = camStopped
                                                ? ''
                                                : normalizeErrorText(cam.statusMessage);
                                            return (
                                                <Box key={cam.index} sx={{ mt: 0.25 }}>
                                                    <Stack
                                                        direction="row"
                                                        spacing={0.5}
                                                        useFlexGap
                                                        sx={{ alignItems: 'center', flexWrap: 'wrap' }}
                                                    >
                                                        <code dir="ltr" style={{ unicodeBidi: 'isolate' }}>
                                                            {cam.type}
                                                            {cam.liveCodec ? ` (${cam.liveCodec})` : ''}
                                                        </code>
                                                        {camChip && (
                                                            <Chip
                                                                size="small"
                                                                color={camChip.color}
                                                                label={camChip.label}
                                                                data-testid={`admin-lane-cam-status-${lane.id}-${cam.index}`}
                                                            />
                                                        )}
                                                    </Stack>
                                                    {camError ? (
                                                        <Typography
                                                            variant="caption"
                                                            color="error"
                                                            dir="ltr"
                                                            title={camError}
                                                            sx={{
                                                                display: 'block',
                                                                unicodeBidi: 'isolate',
                                                                wordBreak: 'break-word',
                                                            }}
                                                            data-testid={`admin-lane-cam-error-${lane.id}-${cam.index}`}
                                                        >
                                                            {truncateText(camError)}
                                                        </Typography>
                                                    ) : cam.connected === false && camStatusMsg ? (
                                                        <Typography
                                                            variant="caption"
                                                            dir="ltr"
                                                            title={camStatusMsg}
                                                            sx={{
                                                                display: 'block',
                                                                color: 'text.secondary',
                                                                unicodeBidi: 'isolate',
                                                                wordBreak: 'break-word',
                                                            }}
                                                        >
                                                            {truncateText(camStatusMsg)}
                                                        </Typography>
                                                    ) : null}
                                                </Box>
                                            );
                                        })}
                                    </td>
                                    <td>
                                        <Chip
                                            size="small"
                                            color={
                                                !lane.webRelay.enabled
                                                    ? 'default'
                                                    : lane.webRelay.primaryReachable
                                                      ? 'success'
                                                      : 'warning'
                                            }
                                            label={lane.webRelay.enabled ? lane.webRelay.mode : copy.disabled}
                                        />
                                    </td>
                                    <td>
                                        <Stack direction="row" spacing={0.5} useFlexGap sx={{
                                            flexWrap: "wrap"
                                        }}>
                                            {Boolean(lane.ocrConfig?.enabled) && (
                                                <Chip size="small" color="info" label="OCR" />
                                            )}
                                            {lane.rpm.emlEnabled && (
                                                <Chip size="small" color="secondary" label="EML" />
                                            )}
                                            {!lane.ocrConfig?.enabled && !lane.rpm.emlEnabled && (
                                                <Typography variant="caption" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    -
                                                </Typography>
                                            )}
                                        </Stack>
                                    </td>
                                    <td>
                                        <Chip
                                            size="small"
                                            color={effectiveState.color}
                                            label={effectiveState.label}
                                            data-testid={`admin-lane-state-${lane.id}`}
                                        />
                                        {effectiveState.errorCaption ? (
                                            <Typography
                                                variant="caption"
                                                color="error"
                                                dir="ltr"
                                                title={effectiveState.errorCaption}
                                                sx={{
                                                    display: 'block',
                                                    unicodeBidi: 'isolate',
                                                    wordBreak: 'break-word',
                                                    mt: 0.25,
                                                }}
                                                data-testid={`admin-lane-state-error-${lane.id}`}
                                            >
                                                {truncateText(effectiveState.errorCaption)}
                                            </Typography>
                                        ) : effectiveState.statusCaption ? (
                                            <Typography
                                                variant="caption"
                                                dir="ltr"
                                                title={effectiveState.statusCaption}
                                                sx={{
                                                    display: 'block',
                                                    color: 'text.secondary',
                                                    unicodeBidi: 'isolate',
                                                    wordBreak: 'break-word',
                                                    mt: 0.25,
                                                }}
                                            >
                                                {truncateText(effectiveState.statusCaption)}
                                            </Typography>
                                        ) : null}
                                    </td>
                                    <td>
                                        <Stack direction="row" spacing={0.5} useFlexGap sx={{
                                            flexWrap: "wrap"
                                        }}>
                                            <Button
                                                type="button"
                                                size="small"
                                                variant="outlined"
                                                startIcon={<EditRoundedIcon fontSize="small" aria-hidden="true" />}
                                                onClick={() => openEditLane(lane)}
                                                disabled={busy}
                                                data-testid={`admin-lane-edit-${lane.id}`}
                                            >
                                                {copy.edit}
                                            </Button>
                                            <Button
                                                type="button"
                                                size="small"
                                                variant="outlined"
                                                startIcon={<CampaignRoundedIcon fontSize="small" aria-hidden="true" />}
                                                onClick={() => setWebRelayLane(lane.name || lane.uniqueID)}
                                                disabled={busy}
                                                data-testid={`admin-lane-webrelay-${lane.id}`}
                                            >
                                                {copy.colWebRelay}
                                            </Button>
                                            {!lane.started ? (
                                                <Button
                                                    type="button"
                                                    size="small"
                                                    variant="text"
                                                    color="success"
                                                    startIcon={<PlayArrowRoundedIcon fontSize="small" aria-hidden="true" />}
                                                    onClick={() => handleLaneLifecycle(lane, 'start')}
                                                    disabled={busy}
                                                    data-testid={`admin-lane-start-${lane.id}`}
                                                >
                                                    {copy.start}
                                                </Button>
                                            ) : (
                                                <>
                                                    <Button
                                                        type="button"
                                                        size="small"
                                                        variant="text"
                                                        color="warning"
                                                        startIcon={<StopRoundedIcon fontSize="small" aria-hidden="true" />}
                                                        onClick={() => handleLaneLifecycle(lane, 'stop')}
                                                        disabled={busy}
                                                        data-testid={`admin-lane-stop-${lane.id}`}
                                                    >
                                                        {copy.stop}
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="small"
                                                        variant="text"
                                                        startIcon={<RestartAltRoundedIcon fontSize="small" aria-hidden="true" />}
                                                        onClick={() => handleLaneLifecycle(lane, 'restart')}
                                                        disabled={busy}
                                                        data-testid={`admin-lane-restart-${lane.id}`}
                                                    >
                                                        {copy.restart}
                                                    </Button>
                                                </>
                                            )}
                                            <Button
                                                type="button"
                                                size="small"
                                                color="error"
                                                variant="text"
                                                startIcon={<DeleteOutlineRoundedIcon fontSize="small" aria-hidden="true" />}
                                                onClick={() => setDeleteTarget(lane)}
                                                disabled={busy}
                                                data-testid={`admin-lane-delete-${lane.id}`}
                                            >
                                                {copy.delete}
                                            </Button>
                                        </Stack>
                                    </td>
                                </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Edit Lane Dialog */}
            <AdminDialog
                open={Boolean(editingDetail && editDraft)}
                title={editingDetail ? `${copy.editLaneTitle}: ${editingDetail.name}` : ''}
                dirty={editDirty}
                confirmDiscardMessage={copy.confirmDiscardChanges}
                onClose={() => {
                    setEditingDetail(null);
                    setEditDraft(null);
                    setEditDirty(false);
                    setEditError(null);
                }}
                testId="admin-lane-edit-dialog"
                closeAriaLabel={copy.cancel}
                footer={
                    <>
                        <Button
                            type="button"
                            variant="outlined"
                            onClick={() => {
                                setEditingDetail(null);
                                setEditDraft(null);
                                setEditDirty(false);
                                setEditError(null);
                            }}
                        >
                            {copy.cancel}
                        </Button>
                        <Button
                            type="button"
                            variant="contained"
                            disabled={busy}
                            onClick={handleSaveLane}
                            data-testid="admin-lane-save-btn"
                        >
                            {copy.saveAndApply}
                        </Button>
                    </>
                }
            >
                {editingDetail && editDraft && (() => {
                    const editAutoDeleteEnabled = Boolean(
                        (editDraft as Record<string, unknown>)?.autoDelete
                    );
                    return (
                    <Stack spacing={2}>
                        {editError && (
                            <Alert
                                severity="error"
                                role="alert"
                                onClose={() => setEditError(null)}
                                data-testid="admin-lane-edit-error"
                            >
                                {editError}
                            </Alert>
                        )}
                        <SchemaDrivenConfigForm
                            schema={editingDetail.schema}
                            value={editDraft}
                            disabled={busy}
                            lockedFields={editingDetail.lockedFields}
                            labels={schemaLabels}
                            onChange={(next) => {
                                setEditDraft(next);
                                setEditDirty(true);
                                if (editError) setEditError(null);
                            }}
                        />
                        {editingDetail.canDelete && (
                            <AdminDangerZone
                                heading={copy.dangerZoneHeading || 'Danger Zone'}
                                subtitle={
                                    editAutoDeleteEnabled
                                        ? (copy.dangerZoneLaneAutoDeleteSubtitle ||
                                            'Delete Data on Lane Removal is ENABLED — removing this lane will permanently delete its stored lane data. Turn it off first if you want to preserve historical records.')
                                        : (copy.dangerZoneLaneSubtitle ||
                                            'Retiring a lane removes it from the live Map, Dashboard, and Status of Health while preserving all historical Event Log, alarm, N42, and report records.')
                                }
                                testId="admin-lane-danger-zone"
                                items={[
                                    {
                                        id: 'retire-lane',
                                        title: copy.dangerRetireLaneTitle || 'Retire and delete this lane',
                                        description: editAutoDeleteEnabled
                                            ? (copy.dangerRetireLaneAutoDeleteDesc ||
                                                'Delete Data on Lane Removal is ENABLED for this lane. Removing it will permanently delete stored lane data — turn off that option and save first to preserve historical records.')
                                            : (copy.dangerRetireLaneDesc ||
                                                'Stops live ingestion and removes this lane from active maps and health panels. Historical events remain searchable in the Event Log and Reports.'),
                                        buttonLabel: copy.delete,
                                        disabled: busy,
                                        testId: 'admin-lane-danger-delete-btn',
                                        onAction: () => {
                                            const matched =
                                                lanes.find((l) => l.id === editingDetail.id) ??
                                                ({
                                                    id: editingDetail.id,
                                                    name: editingDetail.name,
                                                    autoDelete: editAutoDeleteEnabled,
                                                } as AdminLaneSummary);
                                            setEditingDetail(null);
                                            setEditDraft(null);
                                            setEditDirty(false);
                                            setEditError(null);
                                            setDeleteTarget({
                                                ...matched,
                                                autoDelete: matched.autoDelete ?? editAutoDeleteEnabled,
                                            });
                                        },
                                    },
                                ]}
                            />
                        )}
                    </Stack>
                    );
                })()}
            </AdminDialog>

            {/* Create Lane Dialog */}
            <AdminDialog
                open={createOpen}
                title={copy.addLane}
                dirty={Boolean(newLaneName || newRpmHost)}
                confirmDiscardMessage={copy.confirmDiscardChanges}
                onClose={() => {
                    setCreateOpen(false);
                    setCreateError(null);
                }}
                testId="admin-lane-create-dialog"
                closeAriaLabel={copy.cancel}
                footer={
                    <>
                        <Button
                            type="button"
                            variant="outlined"
                            onClick={() => {
                                setCreateOpen(false);
                                setCreateError(null);
                            }}
                        >
                            {copy.cancel}
                        </Button>
                        <Button
                            type="button"
                            variant="contained"
                            disabled={busy}
                            onClick={handleCreateLane}
                            data-testid="admin-lane-create-submit"
                        >
                            {copy.create}
                        </Button>
                    </>
                }
            >
                <Stack spacing={1.75}>
                    {createError && (
                        <Alert
                            severity="error"
                            role="alert"
                            onClose={() => setCreateError(null)}
                            data-testid="admin-lane-create-error"
                        >
                            {createError}
                        </Alert>
                    )}
                    <TextField
                        fullWidth
                        size="small"
                        required
                        error={Boolean(createError && !newLaneName.trim())}
                        label={copy.colLane}
                        value={newLaneName}
                        onChange={(e) => {
                            setNewLaneName(e.target.value);
                            if (createError) setCreateError(null);
                        }}
                        slotProps={{
                            htmlInput: { 'data-testid': 'admin-lane-create-name' }
                        }}
                    />
                    <TextField
                        fullWidth
                        size="small"
                        label={copy.uniqueIdOptionalLabel || 'Unique ID (optional)'}
                        placeholder={copy.uniqueIdOptionalPlaceholder || 'Auto-generated if left blank'}
                        value={newLaneUid}
                        onChange={(e) => {
                            setNewLaneUid(e.target.value);
                            if (createError) setCreateError(null);
                        }}
                        slotProps={{
                            htmlInput: { 'data-testid': 'admin-lane-create-uid' }
                        }}
                    />
                    <AdminDialogSelect
                        fullWidth
                        size="small"
                        label={copy.colRpm}
                        value={newRpmType}
                        onChange={(e) => {
                            setNewRpmType(e.target.value);
                            if (createError) setCreateError(null);
                        }}
                        slotProps={{ htmlInput: { 'data-testid': 'admin-lane-create-rpm-type' } }}
                    >
                        <MenuItem value="RAPISCAN">Rapiscan RPM</MenuItem>
                        <MenuItem value="ASPECT">Aspect RPM (Modbus TCP)</MenuItem>
                        <MenuItem value="RS350">RS-350</MenuItem>
                    </AdminDialogSelect>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                        <TextField
                            fullWidth
                            size="small"
                            label={copy.rpmHostLabel}
                            value={newRpmHost}
                            onChange={(e) => {
                                setNewRpmHost(e.target.value);
                                if (createError) setCreateError(null);
                            }}
                            slotProps={{
                                htmlInput: { 'data-testid': 'admin-lane-create-rpm-host' }
                            }}
                        />
                        <TextField
                            size="small"
                            type="number"
                            label={copy.rpmPortLabel}
                            value={newRpmPort}
                            onChange={(e) => {
                                setNewRpmPort(e.target.value);
                                if (createError) setCreateError(null);
                            }}
                            sx={{ minInlineSize: 130 }}
                            slotProps={{
                                htmlInput: { 'data-testid': 'admin-lane-create-rpm-port' }
                            }}
                        />
                    </Stack>
                    <TextField
                        fullWidth
                        size="small"
                        label={copy.operationalViewsCsvLabel}
                        placeholder="east-gate, truck-lane"
                        value={newViewsCsv}
                        onChange={(e) => {
                            setNewViewsCsv(e.target.value);
                            if (createError) setCreateError(null);
                        }}
                        slotProps={{
                            htmlInput: { 'data-testid': 'admin-lane-create-views' }
                        }}
                    />
                </Stack>
            </AdminDialog>

            {/* Destructive Delete Confirm Dialog (Cancel focused by default per Modern Web Guidance) */}
            <AdminDialog
                open={Boolean(deleteTarget)}
                title={copy.confirmDeleteTitle}
                onClose={() => setDeleteTarget(null)}
                testId="admin-lane-delete-dialog"
                closeAriaLabel={copy.cancel}
                footer={
                    <>
                        <Button
                            type="button"
                            variant="outlined"
                            autoFocus
                            onClick={() => setDeleteTarget(null)}
                        >
                            {copy.cancel}
                        </Button>
                        <Button
                            type="button"
                            variant="contained"
                            color="error"
                            disabled={busy}
                            onClick={handleDeleteLane}
                            data-testid="admin-lane-delete-confirm"
                        >
                            {copy.delete}
                        </Button>
                    </>
                }
            >
                <Stack spacing={1.25}>
                    <AdminCautionBanner
                        severity="critical"
                        title={copy.dangerZoneHeading || 'Danger Zone'}
                        description={copy.confirmDeleteLaneBody.replace('{name}', deleteTarget?.name ?? '')}
                        testId="admin-lane-delete-caution"
                    />
                    {deleteTarget?.autoDelete ? (
                        <Alert
                            severity="error"
                            role="alert"
                            data-testid="admin-lane-delete-autodelete-warning"
                        >
                            {copy.retireLaneAutoDeleteWarning ||
                                'Delete Data on Lane Removal is ENABLED — removing this lane will permanently delete its stored lane data. Turn it off first if you want to preserve historical records.'}
                        </Alert>
                    ) : (
                        <Typography variant="caption" sx={{
                            color: "text.secondary"
                        }}>
                            {copy.retireLaneHistoryNote ||
                                'Historical records (occupancies, alarms, N42 spectra, and reports) remain preserved in the Event Log, while the retired lane is hidden from the live Map and Status of Health.'}
                        </Typography>
                    )}
                </Stack>
            </AdminDialog>

            {/* CSV Dry-Run Preview & Import Dialog */}
            <AdminDialog
                open={Boolean(csvPreview)}
                title={copy.csvPreviewTitle}
                onClose={() => setCsvPreview(null)}
                testId="admin-csv-preview-dialog"
                closeAriaLabel={copy.cancel}
                footer={
                    <>
                        <Button type="button" variant="outlined" onClick={() => setCsvPreview(null)}>
                            {copy.cancel}
                        </Button>
                        <Button
                            type="button"
                            variant="contained"
                            disabled={busy || !csvPreview?.valid}
                            onClick={handleConfirmCsvImport}
                            data-testid="admin-csv-import-confirm"
                        >
                            {copy.applyCsvImport}
                        </Button>
                    </>
                }
            >
                {csvPreview && (
                    <Stack spacing={1.5}>
                        <AdminCautionBanner
                            severity="warning"
                            title={copy.cautionCsvImportTitle || 'Caution: Bulk Lane Import'}
                            description={
                                copy.cautionCsvImportBody ||
                                'Review all proposed lanes and retention changes carefully before confirming. This import updates live configuration and is recorded in the Settings Audit Log.'
                            }
                            testId="admin-csv-caution-banner"
                        />
                        <Alert severity="info">
                            {copy.csvPreviewSummary
                                .replace('{total}', String(csvPreview.totalRows))
                                .replace('{newCount}', String(csvPreview.newLaneCount))
                                .replace('{skipCount}', String(csvPreview.skippedLaneCount))}
                        </Alert>
                        {csvPreview.newLanes.length > 0 && (
                            <div className="oscar-admin-table-wrap">
                                <table className="oscar-admin-table">
                                    <caption>{copy.csvNewLanesCaption}</caption>
                                    <thead>
                                        <tr>
                                            <th scope="col">{copy.colLane}</th>
                                            <th scope="col">{copy.colRpm}</th>
                                            <th scope="col">{copy.colCameras}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {csvPreview.newLanes.map((l) => (
                                            <tr key={l.uniqueID}>
                                                <td>{l.name}</td>
                                                <td>
                                                    {l.rpmType} ({l.rpmHost || '-'})
                                                </td>
                                                <td>{l.cameraCount}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                        {csvPreview.retentionChanges.length > 0 && (
                            <div className="oscar-admin-table-wrap">
                                <table className="oscar-admin-table">
                                    <caption>{copy.csvRetentionChangesCaption}</caption>
                                    <thead>
                                        <tr>
                                            <th scope="col">Setting</th>
                                            <th scope="col">Current</th>
                                            <th scope="col">Proposed</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {csvPreview.retentionChanges.map((ch) => (
                                            <tr key={ch.field}>
                                                <td>
                                                    <code>{ch.field}</code>
                                                </td>
                                                <td>{String(ch.current ?? '-')}</td>
                                                <td>{String(ch.proposed ?? '-')}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </Stack>
                )}
            </AdminDialog>

            {/* Reuse existing LaneWebRelayDialog cleanly */}
            <LaneWebRelayDialog
                open={Boolean(webRelayLane)}
                initialLaneNameOrUid={webRelayLane ?? undefined}
                onClose={handleWebRelayClose}
                onUpdated={handleWebRelayUpdated}
            />
        </Stack>
    );
}
