"use client";

/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    Alert,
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
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import QrCode2RoundedIcon from '@mui/icons-material/QrCode2Rounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import AdminDialog, { AdminDialogSelect } from '../AdminDialog';
import { AdminCautionBanner, AdminDangerZone } from '../AdminDangerZone';
import MobilePhonePairingDialog from '../MobilePhonePairingDialog';
import SchemaDrivenConfigForm, { SchemaFormLabels } from '../SchemaDrivenConfigForm';
import {
    AdminNoticeState,
    buildMobileActionNotice,
    isMobileDetectorTransitional,
    isParentModuleStopped,
    isTransitionalState,
    normalizeErrorText,
    resolveDeviceConnectionChip,
    resolveMobileEffectiveState,
    truncateText,
    useBoundedTransitionalRefresh,
} from './adminDeviceStatusHelpers';
import {
    AdminMobileDetectorSummary,
    AdminModuleDetail,
    AdminSanitizedConfig,
    createMobileDetector,
    deleteMobileDetector,
    fetchAdminModuleDetail,
    fetchMobileDetectors,
    runAdminModuleLifecycle,
    updateMobileDetector,
} from '@/lib/data/oscar/AdminApi';

type MobileDetectorType = 'RS350' | 'OSCAR_MIKE_PHONE';

const DETECTOR_CONFIG_CLASSES: Record<MobileDetectorType, string> = {
    RS350: 'com.botts.impl.system.lane.config.RS350RPMConfig',
    // An OSCAR-MIKE phone dials in to this node, so it has no host or port.
    OSCAR_MIKE_PHONE: 'com.botts.impl.system.lane.config.PhoneRPMConfig',
};

export interface AdminMobileDetectorsPanelProps {
    locale: string;
    copy: Record<string, string>;
    schemaLabels: SchemaFormLabels;
    onDataChanged?: () => void;
}

export default function AdminMobileDetectorsPanel({
    locale,
    copy,
    schemaLabels,
    onDataChanged,
}: AdminMobileDetectorsPanelProps) {
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<AdminNoticeState | null>(null);
    const [detectors, setDetectors] = useState<AdminMobileDetectorSummary[]>([]);
    const [refreshGeneration, setRefreshGeneration] = useState(0);

    const [createOpen, setCreateOpen] = useState(false);
    const [newName, setNewName] = useState('');
    const [newType, setNewType] = useState<MobileDetectorType>('RS350');
    const [newHost, setNewHost] = useState('');
    const [newPort, setNewPort] = useState('8000');

    const [editingDetail, setEditingDetail] = useState<AdminModuleDetail | null>(null);
    const [editDraft, setEditDraft] = useState<AdminSanitizedConfig | null>(null);
    const [editDirty, setEditDirty] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<AdminMobileDetectorSummary | null>(null);
    const [pairingTarget, setPairingTarget] = useState<{ laneKey: string; laneName: string } | null>(null);

    const loadDetectors = useCallback(
        async (
            signal?: AbortSignal,
            options?: { silent?: boolean }
        ): Promise<AdminMobileDetectorSummary[] | null> => {
            const silent = Boolean(options?.silent);
            if (!silent) {
                setLoading(true);
                setError(null);
            }
            try {
                const res = await fetchMobileDetectors(locale, signal);
                const next = res.mobileDetectors ?? [];
                setDetectors(next);
                if (!silent) {
                    setRefreshGeneration((g) => g + 1);
                }
                return next;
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
        void loadDetectors(controller.signal);
        return () => controller.abort();
    }, [loadDetectors]);

    const hasTransitionalDetector = useMemo(
        () => detectors.some((det) => isMobileDetectorTransitional(det)),
        [detectors]
    );

    const refreshTransitionalDetectors = useCallback(
        (signal: AbortSignal) => loadDetectors(signal, { silent: true }),
        [loadDetectors]
    );

    useBoundedTransitionalRefresh(
        hasTransitionalDetector,
        refreshTransitionalDetectors,
        refreshGeneration
    );

    const handleCreate = async () => {
        if (!newName.trim()) {
            setError(copy.mobileNameRequired);
            return;
        }
        setBusy(true);
        setError(null);
        try {
            const isPhone = newType === 'OSCAR_MIKE_PHONE';
            const parsedPort = parseInt(newPort, 10);
            const created = await createMobileDetector(
                {
                    name: newName.trim(),
                    autoStart: true,
                    config: {
                        detectorConfig: isPhone
                            ? { objClass: DETECTOR_CONFIG_CLASSES[newType] }
                            : {
                                  objClass: DETECTOR_CONFIG_CLASSES[newType],
                                  remoteHost: newHost.trim(),
                                  remotePort: Number.isFinite(parsedPort) ? parsedPort : 8000,
                              },
                    },
                },
                locale
            );
            setCreateOpen(false);
            setNewName('');
            setNewHost('');
            const laneKey = created?.detector?.laneKey;
            const refreshed = await loadDetectors();
            const latestDet = refreshed?.find((d) => d.id === created?.id);
            if (isPhone && laneKey) {
                setNotice({
                    severity: 'success',
                    message: copy.mobilePhoneCreatedNotice.replace('{laneKey}', laneKey),
                });
            } else {
                setNotice(
                    buildMobileActionNotice(latestDet, created, copy.mobileCreatedNotice, copy)
                );
            }
            onDataChanged?.();
            if (isPhone && laneKey) {
                setPairingTarget({ laneKey, laneName: created?.name || laneKey });
            }
        } catch (err) {
            setError((err as Error)?.message || copy.saveError);
        } finally {
            setBusy(false);
        }
    };

    const openEdit = async (item: AdminMobileDetectorSummary) => {
        setBusy(true);
        setError(null);
        try {
            const detail = await fetchAdminModuleDetail(item.id, locale);
            setEditingDetail(detail);
            setEditDraft(detail.config);
            setEditDirty(false);
        } catch (err) {
            setError((err as Error)?.message || copy.loadError);
        } finally {
            setBusy(false);
        }
    };

    const handleSave = async () => {
        if (!editingDetail || !editDraft) return;
        setBusy(true);
        setError(null);
        try {
            const saved = await updateMobileDetector(editingDetail.id, editDraft, true, locale);
            const savedId = editingDetail.id;
            setEditingDetail(null);
            setEditDraft(null);
            setEditDirty(false);
            const refreshed = await loadDetectors();
            const latestDet = refreshed?.find((d) => d.id === savedId);
            setNotice(buildMobileActionNotice(latestDet, saved, copy.savedNotice, copy));
            onDataChanged?.();
        } catch (err) {
            setError((err as Error)?.message || copy.saveError);
        } finally {
            setBusy(false);
        }
    };

    const handleLifecycle = async (
        det: AdminMobileDetectorSummary,
        action: 'start' | 'stop' | 'restart'
    ) => {
        setBusy(true);
        setError(null);
        try {
            const updated = await runAdminModuleLifecycle(det.id, action, locale);
            const defaultMsg =
                action === 'restart' ? copy.restartedNotice : copy.lifecycleUpdatedNotice;
            const refreshed = await loadDetectors();
            const latestDet = refreshed?.find((d) => d.id === det.id);
            setNotice(
                buildMobileActionNotice(
                    latestDet,
                    updated as Partial<AdminMobileDetectorSummary>,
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

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setBusy(true);
        setError(null);
        try {
            await deleteMobileDetector(deleteTarget.id);
            setDeleteTarget(null);
            setNotice({ severity: 'success', message: copy.deletedNotice });
            await loadDetectors();
            onDataChanged?.();
        } catch (err) {
            setError((err as Error)?.message || copy.deleteError);
        } finally {
            setBusy(false);
        }
    };

    return (
        <Stack spacing={2} data-testid="admin-mobile-panel">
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
                        {copy.mobileHeading}
                    </Typography>
                    <Stack direction="row" spacing={1}>
                        <Button
                            type="button"
                            size="small"
                            variant="contained"
                            startIcon={<AddRoundedIcon aria-hidden="true" />}
                            onClick={() => setCreateOpen(true)}
                            disabled={busy}
                            data-testid="admin-add-mobile-btn"
                        >
                            {copy.addMobileDetector}
                        </Button>
                        <Button
                            type="button"
                            size="small"
                            variant="text"
                            startIcon={<RefreshRoundedIcon aria-hidden="true" />}
                            onClick={() => loadDetectors()}
                            disabled={loading || busy}
                        >
                            {copy.refresh}
                        </Button>
                    </Stack>
                </Stack>
            </Paper>

            {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}
            {notice && (
                <Alert
                    severity={notice.severity}
                    onClose={() => setNotice(null)}
                    data-testid="admin-mobile-notice"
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
            ) : detectors.length === 0 ? (
                <Alert severity="info">{copy.noMobileDetectors}</Alert>
            ) : (
                <div className="oscar-admin-table-wrap">
                    <table className="oscar-admin-table" data-testid="admin-mobile-table">
                        <caption>
                            {copy.mobileHeading} ({detectors.length})
                        </caption>
                        <thead>
                            <tr>
                                <th scope="col">{copy.colName}</th>
                                <th scope="col">{copy.colDetectorType}</th>
                                <th scope="col">{copy.colEndpoint}</th>
                                <th scope="col">{copy.colState}</th>
                                <th scope="col">{copy.colActions}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {detectors.map((det) => {
                                const isPhone = det.detector.type === 'OSCAR_MIKE_PHONE';
                                const detStopped = isParentModuleStopped(det.started, det.state);
                                const detConnChip = isPhone
                                    ? null
                                    : resolveDeviceConnectionChip(
                                          det.detector,
                                          det.started,
                                          copy,
                                          det.state
                                      );
                                const detSubError =
                                    isPhone ||
                                    detStopped ||
                                    isTransitionalState(det.detector?.state)
                                        ? ''
                                        : normalizeErrorText(det.detector?.lastError);
                                const detSubStatus =
                                    isPhone || detStopped
                                        ? ''
                                        : normalizeErrorText(det.detector?.statusMessage);
                                const effectiveState = resolveMobileEffectiveState(det, copy);
                                return (
                                <tr key={det.id} data-testid={`admin-mobile-row-${det.id}`}>
                                    <td>
                                        <Typography variant="body2" sx={{
                                            fontWeight: 700
                                        }}>
                                            {det.name}
                                        </Typography>
                                        <code dir="ltr" style={{ unicodeBidi: 'isolate' }}>{det.uniqueID}</code>
                                    </td>
                                    <td>
                                        <Stack
                                            direction="row"
                                            spacing={0.5}
                                            useFlexGap
                                            sx={{ alignItems: 'center', flexWrap: 'wrap' }}
                                        >
                                            <span>{det.detector.type}</span>
                                            {detConnChip && (
                                                <Chip
                                                    size="small"
                                                    color={detConnChip.color}
                                                    variant={detConnChip.color === 'success' ? 'outlined' : 'filled'}
                                                    label={detConnChip.label}
                                                    data-testid={`admin-mobile-conn-status-${det.id}`}
                                                />
                                            )}
                                        </Stack>
                                    </td>
                                    <td>
                                        <code dir="ltr" style={{ unicodeBidi: 'isolate' }} data-testid={`admin-mobile-endpoint-${det.id}`}>
                                            {det.detector.uploadPath
                                                ? det.detector.uploadPath
                                                : det.detector.remoteHost
                                                ? `${det.detector.remoteHost}${det.detector.remotePort ? `:${det.detector.remotePort}` : ''}`
                                                : '-'}
                                        </code>
                                        {detSubError ? (
                                            <Typography
                                                variant="caption"
                                                color="error"
                                                dir="ltr"
                                                title={detSubError}
                                                sx={{
                                                    display: 'block',
                                                    unicodeBidi: 'isolate',
                                                    wordBreak: 'break-word',
                                                    mt: 0.25,
                                                }}
                                                data-testid={`admin-mobile-endpoint-error-${det.id}`}
                                            >
                                                {truncateText(detSubError)}
                                            </Typography>
                                        ) : detSubStatus && det.detector?.connected !== true ? (
                                            <Typography
                                                variant="caption"
                                                dir="ltr"
                                                title={detSubStatus}
                                                sx={{
                                                    display: 'block',
                                                    color: 'text.secondary',
                                                    unicodeBidi: 'isolate',
                                                    wordBreak: 'break-word',
                                                    mt: 0.25,
                                                }}
                                            >
                                                {truncateText(detSubStatus)}
                                            </Typography>
                                        ) : null}
                                    </td>
                                    <td>
                                        <Stack direction="row" spacing={0.5} useFlexGap sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
                                            <Chip
                                                size="small"
                                                color={effectiveState.color}
                                                label={effectiveState.label}
                                                data-testid={`admin-mobile-state-${det.id}`}
                                            />
                                            {isPhone && (
                                                det.detector.paired ? (
                                                    <Chip
                                                        size="small"
                                                        variant="outlined"
                                                        color="success"
                                                        data-testid={`admin-mobile-paired-${det.id}`}
                                                        label={
                                                            (det.detector.activeTokenCount ?? 0) > 0
                                                                ? `Paired (${det.detector.activeTokenCount} token${det.detector.activeTokenCount === 1 ? '' : 's'})`
                                                                : 'Allowed user configured'
                                                        }
                                                    />
                                                ) : (
                                                    <Chip
                                                        size="small"
                                                        color="warning"
                                                        data-testid={`admin-mobile-unpaired-${det.id}`}
                                                        label="Unpaired — uploads blocked"
                                                    />
                                                )
                                            )}
                                        </Stack>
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
                                                data-testid={`admin-mobile-state-error-${det.id}`}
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
                                            {det.detector.type === 'OSCAR_MIKE_PHONE' && det.detector.laneKey && (
                                                <Button
                                                    type="button"
                                                    size="small"
                                                    variant={det.detector.paired ? 'outlined' : 'contained'}
                                                    color={det.detector.paired ? 'primary' : 'warning'}
                                                    startIcon={<QrCode2RoundedIcon fontSize="small" aria-hidden="true" />}
                                                    onClick={() =>
                                                        setPairingTarget({
                                                            laneKey: det.detector.laneKey!,
                                                            laneName: det.name,
                                                        })
                                                    }
                                                    disabled={busy}
                                                    data-testid={`admin-mobile-pair-${det.id}`}
                                                >
                                                    Pair Phone
                                                </Button>
                                            )}
                                            <Button
                                                type="button"
                                                size="small"
                                                variant="outlined"
                                                startIcon={<EditRoundedIcon fontSize="small" aria-hidden="true" />}
                                                onClick={() => openEdit(det)}
                                                disabled={busy}
                                                data-testid={`admin-mobile-edit-${det.id}`}
                                            >
                                                {copy.edit}
                                            </Button>
                                            {!det.started ? (
                                                <Button
                                                    type="button"
                                                    size="small"
                                                    variant="text"
                                                    color="success"
                                                    startIcon={<PlayArrowRoundedIcon fontSize="small" aria-hidden="true" />}
                                                    onClick={() => handleLifecycle(det, 'start')}
                                                    disabled={busy}
                                                    data-testid={`admin-mobile-start-${det.id}`}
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
                                                        onClick={() => handleLifecycle(det, 'stop')}
                                                        disabled={busy}
                                                        data-testid={`admin-mobile-stop-${det.id}`}
                                                    >
                                                        {copy.stop}
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="small"
                                                        variant="text"
                                                        startIcon={<RestartAltRoundedIcon fontSize="small" aria-hidden="true" />}
                                                        onClick={() => handleLifecycle(det, 'restart')}
                                                        disabled={busy}
                                                        data-testid={`admin-mobile-restart-${det.id}`}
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
                                                onClick={() => setDeleteTarget(det)}
                                                disabled={busy}
                                                data-testid={`admin-mobile-delete-${det.id}`}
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

            <AdminDialog
                open={createOpen}
                title={copy.addMobileDetector}
                dirty={Boolean(newName || newHost)}
                confirmDiscardMessage={copy.confirmDiscardChanges}
                onClose={() => setCreateOpen(false)}
                testId="admin-mobile-create-dialog"
                closeAriaLabel={copy.cancel}
                footer={
                    <>
                        <Button type="button" variant="outlined" onClick={() => setCreateOpen(false)}>
                            {copy.cancel}
                        </Button>
                        <Button
                            type="button"
                            variant="contained"
                            disabled={busy}
                            onClick={handleCreate}
                            data-testid="admin-mobile-create-submit"
                        >
                            {copy.create}
                        </Button>
                    </>
                }
            >
                <Stack spacing={1.5}>
                    <TextField
                        fullWidth
                        size="small"
                        required
                        label={copy.colName}
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        slotProps={{
                            htmlInput: { 'data-testid': 'admin-mobile-create-name' }
                        }}
                    />
                    <AdminDialogSelect
                        fullWidth
                        size="small"
                        label={copy.colDetectorType}
                        value={newType}
                        onChange={(e) => setNewType(e.target.value as MobileDetectorType)}
                        slotProps={{ htmlInput: { 'data-testid': 'admin-mobile-create-type' } }}
                    >
                        <MenuItem value="RS350">RS-350 Backpack</MenuItem>
                        <MenuItem value="OSCAR_MIKE_PHONE">{copy.detectorTypePhone}</MenuItem>
                    </AdminDialogSelect>
                    {newType === 'OSCAR_MIKE_PHONE' ? (
                        <Alert severity="info" data-testid="admin-mobile-create-phone-hint">
                            {copy.mobilePhoneHint}
                        </Alert>
                    ) : (
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
                            <TextField
                                fullWidth
                                size="small"
                                label={copy.rpmHostLabel}
                                value={newHost}
                                onChange={(e) => setNewHost(e.target.value)}
                                slotProps={{
                                    htmlInput: { 'data-testid': 'admin-mobile-create-host' }
                                }}
                            />
                            <TextField
                                size="small"
                                type="number"
                                label={copy.rpmPortLabel}
                                value={newPort}
                                onChange={(e) => setNewPort(e.target.value)}
                                sx={{ minInlineSize: 130 }}
                                slotProps={{
                                    htmlInput: { 'data-testid': 'admin-mobile-create-port' }
                                }}
                            />
                        </Stack>
                    )}
                </Stack>
            </AdminDialog>

            <AdminDialog
                open={Boolean(editingDetail && editDraft)}
                title={editingDetail ? `${copy.edit}: ${editingDetail.name}` : ''}
                dirty={editDirty}
                confirmDiscardMessage={copy.confirmDiscardChanges}
                onClose={() => {
                    setEditingDetail(null);
                    setEditDraft(null);
                    setEditDirty(false);
                }}
                testId="admin-mobile-edit-dialog"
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
                            }}
                        >
                            {copy.cancel}
                        </Button>
                        <Button
                            type="button"
                            variant="contained"
                            disabled={busy}
                            onClick={handleSave}
                            data-testid="admin-mobile-save-btn"
                        >
                            {copy.saveAndApply}
                        </Button>
                    </>
                }
            >
                {editingDetail && editDraft && (
                    <Stack spacing={2}>
                        <SchemaDrivenConfigForm
                            schema={editingDetail.schema}
                            value={editDraft}
                            disabled={busy}
                            lockedFields={editingDetail.lockedFields}
                            labels={schemaLabels}
                            onChange={(next) => {
                                setEditDraft(next);
                                setEditDirty(true);
                            }}
                        />
                        {editingDetail.canDelete && (
                            <AdminDangerZone
                                heading={copy.dangerZoneHeading || 'Danger Zone'}
                                subtitle={
                                    copy.dangerZoneLaneSubtitle ||
                                    'Retiring a detector removes it from the live Map and Status of Health while preserving all historical Event Log, alarm, N42, and report records.'
                                }
                                testId="admin-mobile-danger-zone"
                                items={[
                                    {
                                        id: 'retire-mobile',
                                        title: copy.dangerRetireMobileTitle || 'Retire and delete this mobile detector',
                                        description:
                                            copy.dangerRetireLaneDesc ||
                                            'Stops live ingestion and removes this unit from active maps and health panels. Historical events remain searchable in the Event Log and Reports.',
                                        buttonLabel: copy.delete,
                                        disabled: busy,
                                        testId: 'admin-mobile-danger-delete-btn',
                                        onAction: () => {
                                            const matched =
                                                detectors.find((d) => d.id === editingDetail.id) ??
                                                ({
                                                    id: editingDetail.id,
                                                    name: editingDetail.name,
                                                } as AdminMobileDetectorSummary);
                                            setEditingDetail(null);
                                            setEditDraft(null);
                                            setEditDirty(false);
                                            setDeleteTarget(matched);
                                        },
                                    },
                                ]}
                            />
                        )}
                    </Stack>
                )}
            </AdminDialog>

            <AdminDialog
                open={Boolean(deleteTarget)}
                title={copy.confirmDeleteTitle}
                onClose={() => setDeleteTarget(null)}
                testId="admin-mobile-delete-dialog"
                closeAriaLabel={copy.cancel}
                footer={
                    <>
                        <Button type="button" variant="outlined" autoFocus onClick={() => setDeleteTarget(null)}>
                            {copy.cancel}
                        </Button>
                        <Button
                            type="button"
                            variant="contained"
                            color="error"
                            disabled={busy}
                            onClick={handleDelete}
                            data-testid="admin-mobile-delete-confirm"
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
                        testId="admin-mobile-delete-caution"
                    />
                    <Typography variant="caption" sx={{
                        color: "text.secondary"
                    }}>
                        {copy.retireLaneHistoryNote ||
                            'Historical records (occupancies, alarms, N42 spectra, and reports) remain preserved in the Event Log, while the retired unit is hidden from the live Map and Status of Health.'}
                    </Typography>
                </Stack>
            </AdminDialog>

            <MobilePhonePairingDialog
                open={Boolean(pairingTarget)}
                laneKey={pairingTarget?.laneKey ?? ''}
                laneName={pairingTarget?.laneName ?? ''}
                locale={locale}
                onClose={() => setPairingTarget(null)}
                onTokensChanged={() => {
                    void loadDetectors();
                    onDataChanged?.();
                }}
            />
        </Stack>
    );
}
