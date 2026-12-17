"use client";

/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
    Alert,
    Button,
    Chip,
    CircularProgress,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import CommuteRoundedIcon from '@mui/icons-material/CommuteRounded';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import MapRoundedIcon from '@mui/icons-material/MapRounded';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import Link from 'next/link';
import type { AdminTabKey } from '../AdminWorkspace';
import SchemaDrivenConfigForm, { SchemaFormLabels } from '../SchemaDrivenConfigForm';
import { AdminCautionBanner } from '../AdminDangerZone';
import ModuleReadmeDrawer from '../ModuleReadmeDrawer';
import {
    AdminModuleDetail,
    AdminSanitizedConfig,
    fetchOscarServiceDetail,
    updateOscarServiceConfig,
} from '@/lib/data/oscar/AdminApi';

export interface AdminOscarServicePanelProps {
    locale: string;
    copy: Record<string, string>;
    schemaLabels: SchemaFormLabels;
    readmeLabels: {
        title: string;
        loading: string;
        unavailable: string;
        close: string;
    };
    onNavigateTab?: (tab: AdminTabKey) => void;
    onDataChanged?: () => void;
}

export default function AdminOscarServicePanel({
    locale,
    copy,
    schemaLabels,
    readmeLabels,
    onNavigateTab,
    onDataChanged,
}: AdminOscarServicePanelProps) {
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [detail, setDetail] = useState<AdminModuleDetail | null>(null);
    const [draft, setDraft] = useState<AdminSanitizedConfig | null>(null);
    const [dirty, setDirty] = useState(false);
    const [readmeOpen, setReadmeOpen] = useState(false);

    const loadService = useCallback(
        async (signal?: AbortSignal) => {
            setLoading(true);
            setError(null);
            try {
                const res = await fetchOscarServiceDetail(locale, signal);
                setDetail(res);
                setDraft(res.config);
                setDirty(false);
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
        loadService(controller.signal);
        return () => controller.abort();
    }, [loadService]);

    const handleSave = async () => {
        if (!draft) return;
        setSaving(true);
        setError(null);
        setNotice(null);
        try {
            const updated = await updateOscarServiceConfig(draft, true, locale);
            setDetail(updated);
            setDraft(updated.config);
            setDirty(false);
            setNotice(copy.savedNotice);
            onDataChanged?.();
        } catch (err) {
            setError((err as Error)?.message || copy.saveError);
        } finally {
            setSaving(false);
        }
    };

    const emlActive = Boolean(detail?.emlStatus?.active || detail?.emlStatus?.loaded);
    const emlFileName =
        typeof detail?.emlStatus?.fileName === 'string' && detail.emlStatus.fileName.trim()
            ? detail.emlStatus.fileName.trim()
            : '';
    const emlVersionId =
        typeof detail?.emlStatus?.versionId === 'string' && detail.emlStatus.versionId.trim()
            ? `v${detail.emlStatus.versionId.trim()}`
            : '';
    const emlBadgeLabel = emlActive
        ? emlFileName
            ? `${copy.emlLoadedBadge}: ${emlFileName}${emlVersionId ? ` (${emlVersionId})` : ''}`
            : copy.emlLoadedBadge
        : copy.emlNotLoadedBadge;

    return (
        <Stack spacing={2} data-testid="admin-service-panel">
            <Paper variant="outlined" sx={{ p: 1.5 }}>
                <Stack
                    direction={{ xs: 'column', md: 'row' }}
                    spacing={1.25}
                    sx={{
                        alignItems: { xs: 'stretch', md: 'center' },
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
                        <Typography variant="subtitle1" sx={{
                            fontWeight: 700
                        }}>
                            {detail?.name || copy.oscarServiceHeading}
                        </Typography>
                        {detail && (
                            <Chip
                                size="small"
                                color={detail.started ? 'success' : 'warning'}
                                label={detail.state}
                            />
                        )}
                        <Chip
                            size="small"
                            variant="outlined"
                            color={emlActive ? 'success' : 'default'}
                            label={emlBadgeLabel}
                            data-testid="admin-service-eml-chip"
                        />
                    </Stack>
                    <Stack direction="row" spacing={1} useFlexGap sx={{
                        flexWrap: "wrap"
                    }}>
                        {onNavigateTab && (
                            <>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    startIcon={<CommuteRoundedIcon aria-hidden="true" />}
                                    onClick={() => onNavigateTab('lanes')}
                                    data-testid="admin-service-open-lanes-btn"
                                >
                                    {copy.tabLanes}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    startIcon={<MapRoundedIcon aria-hidden="true" />}
                                    onClick={() => onNavigateTab('siteDiagram')}
                                    data-testid="admin-service-open-sitediagram-btn"
                                >
                                    {copy.tabSiteDiagram}
                                </Button>
                            </>
                        )}
                        <Button
                            component={Link}
                            href="/extensions/"
                            size="small"
                            variant="outlined"
                            startIcon={<ExtensionRoundedIcon aria-hidden="true" />}
                            data-testid="admin-service-extensions-link"
                        >
                            {copy.manageExtensions}
                        </Button>
                        {detail?.hasReadme && (
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                startIcon={<MenuBookRoundedIcon aria-hidden="true" />}
                                onClick={() => setReadmeOpen(true)}
                                data-testid="admin-service-readme-btn"
                            >
                                {copy.viewManual}
                            </Button>
                        )}
                        <Button
                            type="button"
                            size="small"
                            variant="text"
                            startIcon={<RefreshRoundedIcon aria-hidden="true" />}
                            onClick={() => loadService()}
                            disabled={loading || saving}
                        >
                            {copy.refresh}
                        </Button>
                        <Button
                            type="button"
                            size="small"
                            variant="contained"
                            startIcon={<SaveRoundedIcon aria-hidden="true" />}
                            onClick={handleSave}
                            disabled={saving || !dirty}
                            data-testid="admin-service-save-btn"
                        >
                            {copy.saveAndApply}
                        </Button>
                    </Stack>
                </Stack>
            </Paper>

            {error && (
                <Alert severity="error" onClose={() => setError(null)}>
                    {error}
                </Alert>
            )}
            {notice && (
                <Alert severity="success" onClose={() => setNotice(null)} data-testid="admin-service-saved-alert">
                    {notice}
                </Alert>
            )}

            <AdminCautionBanner
                severity="warning"
                title={copy.cautionServiceTitle || 'Caution: Global OSCAR Service Settings'}
                description={
                    copy.cautionServiceBody ||
                    'Changes here affect storage retention, background purge schedules, EML calibration, and live operations across all lanes on this node. Every saved change is recorded in the Settings Audit Log.'
                }
                testId="admin-service-caution-banner"
            />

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
            ) : detail && draft ? (
                <Paper variant="outlined" sx={{ p: 2 }}>
                    <SchemaDrivenConfigForm
                        schema={detail.schema}
                        value={draft}
                        disabled={saving}
                        labels={schemaLabels}
                        onChange={(next) => {
                            setDraft(next);
                            setDirty(true);
                        }}
                    />
                </Paper>
            ) : null}

            <ModuleReadmeDrawer
                open={readmeOpen}
                moduleId={detail?.id ?? null}
                moduleName={detail?.name}
                locale={locale}
                onClose={() => setReadmeOpen(false)}
                labels={readmeLabels}
            />
        </Stack>
    );
}
