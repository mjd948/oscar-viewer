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
import ExpandLessRoundedIcon from '@mui/icons-material/ExpandLessRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import StopRoundedIcon from '@mui/icons-material/StopRounded';
import AdminDialog, { AdminDialogSelect } from '../AdminDialog';
import { AdminCautionBanner, AdminDangerZone } from '../AdminDangerZone';
import ModuleReadmeDrawer from '../ModuleReadmeDrawer';
import SchemaDrivenConfigForm, { SchemaFormLabels } from '../SchemaDrivenConfigForm';
import {
    AdminModuleDetail,
    AdminModuleSummary,
    AdminModuleTypeItem,
    AdminSanitizedConfig,
    AdminSubsystemSummary,
    createAdminModule,
    deleteAdminModule,
    fetchAdminModuleDetail,
    fetchAdminModules,
    fetchAdminModuleTypes,
    runAdminModuleLifecycle,
    updateAdminModuleConfig,
} from '@/lib/data/oscar/AdminApi';

export interface AdminModulesCatalogPanelProps {
    locale: string;
    copy: Record<string, string>;
    schemaLabels: SchemaFormLabels;
    readmeLabels: {
        title: string;
        loading: string;
        unavailable: string;
        close: string;
    };
    onDataChanged?: () => void;
}

export default function AdminModulesCatalogPanel({
    locale,
    copy,
    schemaLabels,
    readmeLabels,
    onDataChanged,
}: AdminModulesCatalogPanelProps) {
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [modules, setModules] = useState<AdminModuleSummary[]>([]);
    const [search, setSearch] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');

    // Edit config dialog
    const [editingDetail, setEditingDetail] = useState<AdminModuleDetail | null>(null);
    const [editDraft, setEditDraft] = useState<AdminSanitizedConfig | null>(null);
    const [editDirty, setEditDirty] = useState(false);

    // Add module dialog
    const [addOpen, setAddOpen] = useState(false);
    const [moduleTypes, setModuleTypes] = useState<AdminModuleTypeItem[]>([]);
    const [selectedTypeClass, setSelectedTypeClass] = useState('');
    const [newModuleName, setNewModuleName] = useState('');

    // Delete, README & expanded subsystem rows
    const [deleteTarget, setDeleteTarget] = useState<AdminModuleSummary | null>(null);
    const [deleteConfirmText, setDeleteConfirmText] = useState('');
    const [readmeTarget, setReadmeTarget] = useState<{ id: string; name: string } | null>(null);
    const [expandedSubsystems, setExpandedSubsystems] = useState<Record<string, boolean>>({});

    const toggleSubsystemsRow = (modId: string) => {
        setExpandedSubsystems((prev) => ({ ...prev, [modId]: !prev[modId] }));
    };

    const loadModules = useCallback(
        async (signal?: AbortSignal) => {
            setLoading(true);
            setError(null);
            try {
                const res = await fetchAdminModules(locale, signal);
                setModules(res.modules ?? []);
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
        loadModules(controller.signal);
        return () => controller.abort();
    }, [loadModules]);

    const categories = useMemo(() => {
        return Array.from(new Set(modules.map((m) => m.category))).sort();
    }, [modules]);

    const filteredModules = useMemo(() => {
        const q = search.trim().toLowerCase();
        return modules.filter((m) => {
            if (categoryFilter && m.category !== categoryFilter) return false;
            if (!q) return true;
            return (
                m.name.toLowerCase().includes(q) ||
                m.localizedTypeName.toLowerCase().includes(q) ||
                m.moduleClass.toLowerCase().includes(q) ||
                m.category.toLowerCase().includes(q)
            );
        });
    }, [modules, search, categoryFilter]);

    const openAddDialog = async () => {
        setBusy(true);
        setError(null);
        try {
            const res = await fetchAdminModuleTypes(locale);
            setModuleTypes(res.types ?? []);
            setSelectedTypeClass(res.types?.[0]?.moduleClass ?? '');
            setNewModuleName('');
            setAddOpen(true);
        } catch (err) {
            setError((err as Error)?.message || copy.loadError);
        } finally {
            setBusy(false);
        }
    };

    const handleCreateModule = async () => {
        if (!selectedTypeClass) return;
        setBusy(true);
        setError(null);
        try {
            await createAdminModule(
                {
                    moduleClass: selectedTypeClass,
                    name: newModuleName.trim(),
                    autoStart: false,
                },
                locale
            );
            setAddOpen(false);
            setNotice(copy.moduleCreatedNotice);
            await loadModules();
            onDataChanged?.();
        } catch (err) {
            setError((err as Error)?.message || copy.saveError);
        } finally {
            setBusy(false);
        }
    };

    const openEditById = async (moduleId: string) => {
        setBusy(true);
        setError(null);
        try {
            const detail = await fetchAdminModuleDetail(moduleId, locale);
            setEditingDetail(detail);
            setEditDraft(detail.config);
            setEditDirty(false);
        } catch (err) {
            setError((err as Error)?.message || copy.loadError);
        } finally {
            setBusy(false);
        }
    };

    const openEditModule = (mod: AdminModuleSummary) => openEditById(mod.id);

    const handleSaveModule = async () => {
        if (!editingDetail || !editDraft) return;
        setBusy(true);
        setError(null);
        try {
            await updateAdminModuleConfig(editingDetail.id, editDraft, true, locale);
            setEditingDetail(null);
            setEditDraft(null);
            setEditDirty(false);
            setNotice(copy.savedNotice);
            await loadModules();
            onDataChanged?.();
        } catch (err) {
            setError((err as Error)?.message || copy.saveError);
        } finally {
            setBusy(false);
        }
    };

    const handleLifecycleById = async (moduleId: string, action: 'start' | 'stop' | 'restart') => {
        setBusy(true);
        setError(null);
        try {
            await runAdminModuleLifecycle(moduleId, action, locale);
            setNotice(copy.lifecycleUpdatedNotice);
            await loadModules();
            onDataChanged?.();
        } catch (err) {
            setError((err as Error)?.message || copy.lifecycleError);
        } finally {
            setBusy(false);
        }
    };

    const handleLifecycle = (mod: AdminModuleSummary, action: 'start' | 'stop' | 'restart') =>
        handleLifecycleById(mod.id, action);

    const handleDelete = async () => {
        if (!deleteTarget) return;
        setBusy(true);
        setError(null);
        try {
            await deleteAdminModule(deleteTarget.id);
            setDeleteTarget(null);
            setDeleteConfirmText('');
            setNotice(copy.deletedNotice);
            await loadModules();
            onDataChanged?.();
        } catch (err) {
            setError((err as Error)?.message || copy.deleteError);
        } finally {
            setBusy(false);
        }
    };

    return (
        <Stack spacing={2} data-testid="admin-modules-panel">
            <AdminCautionBanner
                severity="warning"
                title={copy.cautionAllModulesTitle || 'Caution: Advanced Module Catalog'}
                description={
                    copy.cautionAllModulesBody ||
                    'This catalog exposes underlying HTTP, database, and driver modules. Prefer the Lanes, Mobile Detectors, and OSCAR Service tabs for routine changes; every modification here is recorded in the Settings Audit Log.'
                }
                testId="admin-modules-caution-banner"
            />
            <Paper variant="outlined" sx={{ p: 1.5 }}>
                <Stack
                    direction={{ xs: 'column', md: 'row' }}
                    spacing={1.25}
                    sx={{
                        justifyContent: "space-between",
                        alignItems: { xs: 'stretch', md: 'center' }
                    }}>
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{
                        flex: 1
                    }}>
                        <TextField
                            size="small"
                            placeholder={copy.searchModulesPlaceholder}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            sx={{ minInlineSize: 220 }}
                            slotProps={{
                                htmlInput: { 'data-testid': 'admin-modules-search' }
                            }}
                        />
                        <TextField
                            select
                            size="small"
                            label={copy.filterByCategory}
                            value={categoryFilter}
                            onChange={(e) => setCategoryFilter(e.target.value)}
                            sx={{ minInlineSize: 170 }}
                            slotProps={{
                                htmlInput: { 'data-testid': 'admin-modules-category-filter' }
                            }}
                        >
                            <MenuItem value="">{copy.allCategories}</MenuItem>
                            {categories.map((c) => (
                                <MenuItem key={c} value={c}>
                                    {c}
                                </MenuItem>
                            ))}
                        </TextField>
                    </Stack>
                    <Stack direction="row" spacing={1}>
                        <Button
                            type="button"
                            size="small"
                            variant="contained"
                            startIcon={<AddRoundedIcon aria-hidden="true" />}
                            onClick={openAddDialog}
                            disabled={busy}
                            data-testid="admin-add-module-btn"
                        >
                            {copy.addModule}
                        </Button>
                        <Button
                            type="button"
                            size="small"
                            variant="text"
                            startIcon={<RefreshRoundedIcon aria-hidden="true" />}
                            onClick={() => loadModules()}
                            disabled={loading || busy}
                        >
                            {copy.refresh}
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
                <div className="oscar-admin-table-wrap">
                    <table className="oscar-admin-table" data-testid="admin-modules-table">
                        <caption>
                            {copy.modulesTableCaption} ({filteredModules.length})
                        </caption>
                        <thead>
                            <tr>
                                <th scope="col">{copy.colName}</th>
                                <th scope="col">{copy.colCategory}</th>
                                <th scope="col">{copy.colType}</th>
                                <th scope="col">{copy.colState}</th>
                                <th scope="col">{copy.colActions}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredModules.map((mod) => {
                                const childList: AdminSubsystemSummary[] = mod.subsystems ?? [];
                                const isExpanded = Boolean(expandedSubsystems[mod.id]);
                                return (
                                    <React.Fragment key={mod.id}>
                                        <tr data-testid={`admin-module-row-${mod.id}`}>
                                            <td>
                                                <Stack
                                                    direction="row"
                                                    spacing={0.75}
                                                    useFlexGap
                                                    sx={{
                                                        alignItems: "center",
                                                        flexWrap: "wrap"
                                                    }}>
                                                    <Typography variant="body2" sx={{
                                                        fontWeight: 700
                                                    }}>
                                                        {mod.name}
                                                    </Typography>
                                                    {childList.length > 0 && (
                                                        <Button
                                                            type="button"
                                                            size="small"
                                                            variant="text"
                                                            endIcon={
                                                                isExpanded ? (
                                                                    <ExpandLessRoundedIcon fontSize="small" aria-hidden="true" />
                                                                ) : (
                                                                    <ExpandMoreRoundedIcon fontSize="small" aria-hidden="true" />
                                                                )
                                                            }
                                                            onClick={() => toggleSubsystemsRow(mod.id)}
                                                            data-testid={`admin-module-subsystems-toggle-${mod.id}`}
                                                            sx={{ minBlockSize: 28, px: 0.75, textTransform: 'none' }}
                                                        >
                                                            {(copy.subsystemsLabel || 'Subsystems ({count})').replace(
                                                                '{count}',
                                                                String(childList.length)
                                                            )}
                                                        </Button>
                                                    )}
                                                </Stack>
                                                {mod.lastError && (
                                                    <Typography variant="caption" color="error" sx={{
                                                        display: "block"
                                                    }}>
                                                        {mod.lastError}
                                                    </Typography>
                                                )}
                                            </td>
                                            <td>
                                                <Chip size="small" variant="outlined" label={mod.category} />
                                            </td>
                                            <td>
                                                <Typography variant="body2">{mod.localizedTypeName}</Typography>
                                                <code>{mod.moduleClass.split('.').pop()}</code>
                                            </td>
                                            <td>
                                                <Chip
                                                    size="small"
                                                    color={
                                                        mod.lastError
                                                            ? 'error'
                                                            : mod.started
                                                              ? 'success'
                                                              : 'default'
                                                    }
                                                    label={mod.state}
                                                />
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
                                                        onClick={() => openEditModule(mod)}
                                                        disabled={busy}
                                                        data-testid={`admin-module-edit-${mod.id}`}
                                                    >
                                                        {mod.isProtectedSecurityModule ? copy.inspect : copy.configure}
                                                    </Button>
                                                    {mod.hasReadme && (
                                                        <Button
                                                            type="button"
                                                            size="small"
                                                            variant="text"
                                                            startIcon={<MenuBookRoundedIcon fontSize="small" aria-hidden="true" />}
                                                            onClick={() =>
                                                                setReadmeTarget({ id: mod.id, name: mod.name })
                                                            }
                                                            data-testid={`admin-module-readme-${mod.id}`}
                                                        >
                                                            {copy.docs}
                                                        </Button>
                                                    )}
                                                    {!mod.started ? (
                                                        <Button
                                                            type="button"
                                                            size="small"
                                                            variant="text"
                                                            color="success"
                                                            startIcon={<PlayArrowRoundedIcon fontSize="small" aria-hidden="true" />}
                                                            onClick={() => handleLifecycle(mod, 'start')}
                                                            disabled={busy}
                                                            data-testid={`admin-module-start-${mod.id}`}
                                                        >
                                                            {copy.start}
                                                        </Button>
                                                    ) : (
                                                        <>
                                                            {mod.canStop && (
                                                                <Button
                                                                    type="button"
                                                                    size="small"
                                                                    variant="text"
                                                                    color="warning"
                                                                    startIcon={<StopRoundedIcon fontSize="small" aria-hidden="true" />}
                                                                    onClick={() => handleLifecycle(mod, 'stop')}
                                                                    disabled={busy}
                                                                    data-testid={`admin-module-stop-${mod.id}`}
                                                                >
                                                                    {copy.stop}
                                                                </Button>
                                                            )}
                                                            {(mod.canStop || mod.category === 'oscar') && (
                                                                <Button
                                                                    type="button"
                                                                    size="small"
                                                                    variant="text"
                                                                    startIcon={<RestartAltRoundedIcon fontSize="small" aria-hidden="true" />}
                                                                    onClick={() => handleLifecycle(mod, 'restart')}
                                                                    disabled={busy}
                                                                    data-testid={`admin-module-restart-${mod.id}`}
                                                                >
                                                                    {copy.restart}
                                                                </Button>
                                                            )}
                                                        </>
                                                    )}
                                                    {mod.canDelete && (
                                                        <Button
                                                            type="button"
                                                            size="small"
                                                            variant="text"
                                                            color="error"
                                                            startIcon={<DeleteOutlineRoundedIcon fontSize="small" aria-hidden="true" />}
                                                            onClick={() => setDeleteTarget(mod)}
                                                            disabled={busy}
                                                            data-testid={`admin-module-delete-${mod.id}`}
                                                        >
                                                            {copy.delete}
                                                        </Button>
                                                    )}
                                                </Stack>
                                            </td>
                                        </tr>
                                        {isExpanded &&
                                            childList.map((sub) => (
                                                <tr
                                                    key={`${mod.id}-sub-${sub.id}`}
                                                    data-testid={`admin-subsystem-row-${sub.id}`}
                                                >
                                                    <td style={{ paddingInlineStart: '2rem' }}>
                                                        <Typography variant="body2" sx={{
                                                            fontWeight: 600
                                                        }}>
                                                            ↳ {sub.name || sub.memberKey}
                                                        </Typography>
                                                        {sub.lastError && (
                                                            <Typography variant="caption" color="error" sx={{
                                                                display: "block"
                                                            }}>
                                                                {sub.lastError}
                                                            </Typography>
                                                        )}
                                                    </td>
                                                    <td>
                                                        <Chip size="small" variant="outlined" label="subsystem" />
                                                    </td>
                                                    <td>
                                                        <code>{sub.moduleClass.split('.').pop()}</code>
                                                    </td>
                                                    <td>
                                                        <Chip
                                                            size="small"
                                                            color={
                                                                sub.lastError
                                                                    ? 'error'
                                                                    : sub.started
                                                                      ? 'success'
                                                                      : 'default'
                                                            }
                                                            label={sub.state}
                                                        />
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
                                                                onClick={() => openEditById(sub.id)}
                                                                disabled={busy}
                                                                data-testid={`admin-subsystem-edit-${sub.id}`}
                                                            >
                                                                {copy.configure}
                                                            </Button>
                                                            {!sub.started ? (
                                                                <Button
                                                                    type="button"
                                                                    size="small"
                                                                    variant="text"
                                                                    color="success"
                                                                    startIcon={<PlayArrowRoundedIcon fontSize="small" aria-hidden="true" />}
                                                                    onClick={() => handleLifecycleById(sub.id, 'start')}
                                                                    disabled={busy}
                                                                    data-testid={`admin-subsystem-start-${sub.id}`}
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
                                                                        onClick={() => handleLifecycleById(sub.id, 'stop')}
                                                                        disabled={busy}
                                                                        data-testid={`admin-subsystem-stop-${sub.id}`}
                                                                    >
                                                                        {copy.stop}
                                                                    </Button>
                                                                    <Button
                                                                        type="button"
                                                                        size="small"
                                                                        variant="text"
                                                                        startIcon={<RestartAltRoundedIcon fontSize="small" aria-hidden="true" />}
                                                                        onClick={() => handleLifecycleById(sub.id, 'restart')}
                                                                        disabled={busy}
                                                                        data-testid={`admin-subsystem-restart-${sub.id}`}
                                                                    >
                                                                        {copy.restart}
                                                                    </Button>
                                                                </>
                                                            )}
                                                        </Stack>
                                                    </td>
                                                </tr>
                                            ))}
                                    </React.Fragment>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Configure Module Dialog */}
            <AdminDialog
                open={Boolean(editingDetail && editDraft)}
                title={editingDetail ? `${editingDetail.name} (${editingDetail.localizedTypeName})` : ''}
                dirty={editDirty}
                confirmDiscardMessage={copy.confirmDiscardChanges}
                onClose={() => {
                    setEditingDetail(null);
                    setEditDraft(null);
                    setEditDirty(false);
                }}
                testId="admin-module-edit-dialog"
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
                        {!editingDetail?.readOnly && (
                            <Button
                                type="button"
                                variant="contained"
                                disabled={busy}
                                onClick={handleSaveModule}
                                data-testid="admin-module-save-btn"
                            >
                                {copy.saveAndApply}
                            </Button>
                        )}
                    </>
                }
            >
                {editingDetail && editDraft && (
                    <Stack spacing={2}>
                        {editingDetail.cautionTier === 'infrastructure' && (
                            <AdminCautionBanner
                                severity="critical"
                                title={copy.cautionInfraTitle || 'Caution: Core Infrastructure Module'}
                                description={
                                    copy.cautionInfraBody ||
                                    'Misconfiguring HTTP, storage, or database infrastructure modules can disrupt operator access or stop data collection. Filesystem and port bindings are locked on the server.'
                                }
                                testId="admin-module-caution-banner"
                            />
                        )}
                        {editingDetail.cautionTier === 'service' && (
                            <AdminCautionBanner
                                severity="warning"
                                title={copy.cautionServiceTitle || 'Caution: Shared System Service'}
                                description={
                                    copy.cautionServiceBody ||
                                    'Changes to shared system services affect all lanes and operators on this node and are recorded in the Settings Audit Log.'
                                }
                                testId="admin-module-caution-banner"
                            />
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
                            }}
                        />
                        {(editingDetail.canStop || editingDetail.canDelete) && (
                            <AdminDangerZone
                                heading={copy.dangerZoneHeading || 'Danger Zone'}
                                subtitle={
                                    copy.dangerZoneModuleSubtitle ||
                                    'High-impact module lifecycle actions are logged to the Settings Audit Log.'
                                }
                                testId="admin-module-danger-zone"
                                items={[
                                    ...(editingDetail.canStop && editingDetail.started
                                        ? [
                                              {
                                                  id: 'stop',
                                                  title: copy.dangerStopModuleTitle || 'Stop this module',
                                                  description:
                                                      copy.dangerStopModuleDesc ||
                                                      'Stops live execution immediately until manually started again.',
                                                  buttonLabel: copy.stop,
                                                  disabled: busy,
                                                  testId: 'admin-module-danger-stop-btn',
                                                  onAction: () => {
                                                      const id = editingDetail.id;
                                                      setEditingDetail(null);
                                                      setEditDraft(null);
                                                      setEditDirty(false);
                                                      void handleLifecycleById(id, 'stop');
                                                  },
                                              },
                                          ]
                                        : []),
                                    ...(editingDetail.canDelete
                                        ? [
                                              {
                                                  id: 'delete',
                                                  title: copy.dangerDeleteModuleTitle || 'Delete this module',
                                                  description:
                                                      copy.dangerDeleteModuleDesc ||
                                                      'Removes this module from live configuration. Historical database records remain intact.',
                                                  buttonLabel: copy.delete,
                                                  disabled: busy,
                                                  testId: 'admin-module-danger-delete-btn',
                                                  onAction: () => {
                                                      const target = editingDetail;
                                                      setEditingDetail(null);
                                                      setEditDraft(null);
                                                      setEditDirty(false);
                                                      setDeleteConfirmText('');
                                                      setDeleteTarget(target);
                                                  },
                                              },
                                          ]
                                        : []),
                                ]}
                            />
                        )}
                    </Stack>
                )}
            </AdminDialog>

            {/* Add New Module Dialog */}
            <AdminDialog
                open={addOpen}
                title={copy.addModule}
                onClose={() => setAddOpen(false)}
                testId="admin-module-create-dialog"
                closeAriaLabel={copy.cancel}
                footer={
                    <>
                        <Button type="button" variant="outlined" onClick={() => setAddOpen(false)}>
                            {copy.cancel}
                        </Button>
                        <Button
                            type="button"
                            variant="contained"
                            disabled={busy || !selectedTypeClass}
                            onClick={handleCreateModule}
                            data-testid="admin-module-create-submit"
                        >
                            {copy.create}
                        </Button>
                    </>
                }
            >
                <Stack spacing={1.5}>
                    <AdminDialogSelect
                        fullWidth
                        size="small"
                        label={copy.colType}
                        value={selectedTypeClass}
                        onChange={(e) => setSelectedTypeClass(e.target.value)}
                        slotProps={{ htmlInput: { 'data-testid': 'admin-module-type-select' } }}
                    >
                        {moduleTypes.map((t) => (
                            <MenuItem key={t.moduleClass} value={t.moduleClass}>
                                {t.name} ({t.category})
                            </MenuItem>
                        ))}
                    </AdminDialogSelect>
                    <TextField
                        fullWidth
                        size="small"
                        label={copy.colName}
                        value={newModuleName}
                        onChange={(e) => setNewModuleName(e.target.value)}
                        slotProps={{
                            htmlInput: { 'data-testid': 'admin-module-create-name' }
                        }}
                    />
                </Stack>
            </AdminDialog>

            {/* Delete Confirm Dialog */}
            <AdminDialog
                open={Boolean(deleteTarget)}
                title={copy.confirmDeleteTitle}
                onClose={() => {
                    setDeleteTarget(null);
                    setDeleteConfirmText('');
                }}
                testId="admin-module-delete-dialog"
                closeAriaLabel={copy.cancel}
                footer={
                    <>
                        <Button
                            type="button"
                            variant="outlined"
                            autoFocus
                            onClick={() => {
                                setDeleteTarget(null);
                                setDeleteConfirmText('');
                            }}
                        >
                            {copy.cancel}
                        </Button>
                        <Button
                            type="button"
                            variant="contained"
                            color="error"
                            disabled={
                                busy ||
                                Boolean(
                                    deleteTarget &&
                                        deleteTarget.cautionTier &&
                                        deleteTarget.cautionTier !== 'none' &&
                                        deleteConfirmText.trim() !== deleteTarget.name
                                )
                            }
                            onClick={handleDelete}
                            data-testid="admin-module-delete-confirm"
                        >
                            {copy.delete}
                        </Button>
                    </>
                }
            >
                <Stack spacing={1.5}>
                    <AdminCautionBanner
                        severity="critical"
                        title={copy.dangerZoneHeading || 'Danger Zone'}
                        description={copy.confirmDeleteModuleBody.replace('{name}', deleteTarget?.name ?? '')}
                        testId="admin-module-delete-caution"
                    />
                    {deleteTarget && deleteTarget.cautionTier && deleteTarget.cautionTier !== 'none' && (
                        <TextField
                            fullWidth
                            size="small"
                            label={(copy.dangerTypeToConfirmLabel || 'Type "{name}" to confirm').replace(
                                '{name}',
                                deleteTarget.name
                            )}
                            value={deleteConfirmText}
                            onChange={(e) => setDeleteConfirmText(e.target.value)}
                            slotProps={{
                                htmlInput: { 'data-testid': 'admin-module-delete-confirm-input' }
                            }}
                        />
                    )}
                </Stack>
            </AdminDialog>

            <ModuleReadmeDrawer
                open={Boolean(readmeTarget)}
                moduleId={readmeTarget?.id ?? null}
                moduleName={readmeTarget?.name}
                locale={locale}
                onClose={() => setReadmeTarget(null)}
                labels={readmeLabels}
            />
        </Stack>
    );
}
