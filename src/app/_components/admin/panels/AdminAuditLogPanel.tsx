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
    MenuItem,
    Paper,
    Stack,
    TextField,
    Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import ExpandLessRoundedIcon from '@mui/icons-material/ExpandLessRounded';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import {
    AdminAuditLogEntry,
    AdminAuditLogResponse,
    downloadAdminAuditLog,
    fetchAdminAuditLog,
} from '@/lib/data/oscar/AdminApi';

export interface AdminAuditLogPanelProps {
    copy: Record<string, string>;
}

const AUDIT_CATEGORIES = [
    '',
    'lane',
    'mobile_detector',
    'service',
    'module',
    'site_diagram',
    'user',
    'token',
    'security',
    'extension',
    'sop',
    'webrelay',
    'host_admin',
    'update',
    'sandbox',
];

function formatBytesCompact(bytes: number): string {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

function outcomeColor(outcome: string): 'success' | 'warning' | 'error' | 'default' {
    if (outcome === 'success') return 'success';
    if (outcome === 'warning' || outcome === 'denied') return 'warning';
    if (outcome === 'error') return 'error';
    return 'default';
}

/**
 * Read-only viewer for the bounded, append-only JSONL administrative settings
 * audit log (`/sensorhub/oscar/admin/audit-log`). Zero background polling: loads
 * on tab open and on explicit Refresh or filter changes.
 */
export default function AdminAuditLogPanel({ copy }: AdminAuditLogPanelProps) {
    const [loading, setLoading] = useState(true);
    const [exporting, setExporting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [data, setData] = useState<AdminAuditLogResponse | null>(null);
    const [category, setCategory] = useState('');
    const [search, setSearch] = useState('');
    const [appliedSearch, setAppliedSearch] = useState('');
    const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

    const loadAuditLog = useCallback(
        async (signal?: AbortSignal) => {
            setLoading(true);
            setError(null);
            try {
                const res = await fetchAdminAuditLog(
                    {
                        limit: 200,
                        category: category || undefined,
                        q: appliedSearch.trim() || undefined,
                    },
                    signal
                );
                setData(res);
            } catch (err) {
                if ((err as Error)?.name !== 'AbortError') {
                    setError((err as Error)?.message || copy.loadError);
                }
            } finally {
                setLoading(false);
            }
        },
        [category, appliedSearch, copy.loadError]
    );

    useEffect(() => {
        const controller = new AbortController();
        void loadAuditLog(controller.signal);
        return () => controller.abort();
    }, [loadAuditLog]);

    const handleDownload = async (format: 'json' | 'csv') => {
        setExporting(true);
        setError(null);
        setNotice(null);
        try {
            const filename = await downloadAdminAuditLog(format, {
                limit: 500,
                category: category || undefined,
                q: appliedSearch.trim() || undefined,
            });
            setNotice((copy.auditExportedNotice || 'Downloaded {file}').replace('{file}', filename));
        } catch (err) {
            setError((err as Error)?.message || copy.loadError);
        } finally {
            setExporting(false);
        }
    };

    const toggleExpand = (id: string) => {
        setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const entries: AdminAuditLogEntry[] = data?.entries ?? [];

    return (
        <Stack spacing={2} data-testid="admin-audit-log-panel">
            <Paper variant="outlined" sx={{ p: 1.5 }}>
                <Stack spacing={1.5}>
                    <Stack
                        direction={{ xs: 'column', md: 'row' }}
                        spacing={1.25}
                        sx={{
                            alignItems: { xs: 'stretch', md: 'center' },
                            justifyContent: "space-between"
                        }}>
                        <Box>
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
                                    {copy.auditHeading || 'Settings Audit Log'}
                                </Typography>
                                <Chip
                                    size="small"
                                    variant="outlined"
                                    color="info"
                                    icon={<LockRoundedIcon fontSize="small" aria-hidden="true" />}
                                    label={copy.auditAppendOnlyBadge || 'Append-only (redacted)'}
                                    data-testid="admin-audit-append-only-badge"
                                />
                                {data && (
                                    <Chip
                                        size="small"
                                        variant="outlined"
                                        label={`${formatBytesCompact(data.totalDiskBytes)} / ${formatBytesCompact(data.maxTotalBytes)}`}
                                        data-testid="admin-audit-disk-badge"
                                    />
                                )}
                            </Stack>
                            <Typography
                                variant="body2"
                                sx={{
                                    color: "text.secondary",
                                    mt: 0.25
                                }}>
                                {copy.auditSubtitle ||
                                    'Bounded local history of configuration, lane, user, and host-administration changes. Secrets and passwords are never recorded.'}
                            </Typography>
                        </Box>
                        <Stack direction="row" spacing={1} useFlexGap sx={{
                            flexWrap: "wrap"
                        }}>
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                startIcon={<DownloadRoundedIcon aria-hidden="true" />}
                                disabled={exporting || loading}
                                onClick={() => handleDownload('csv')}
                                data-testid="admin-audit-export-csv"
                            >
                                {copy.auditExportCsv || 'Export CSV'}
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                startIcon={<DownloadRoundedIcon aria-hidden="true" />}
                                disabled={exporting || loading}
                                onClick={() => handleDownload('json')}
                                data-testid="admin-audit-export-json"
                            >
                                {copy.auditExportJson || 'Export JSON'}
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                variant="text"
                                startIcon={<RefreshRoundedIcon aria-hidden="true" />}
                                disabled={loading}
                                onClick={() => loadAuditLog()}
                                data-testid="admin-audit-refresh"
                            >
                                {copy.refresh}
                            </Button>
                        </Stack>
                    </Stack>

                    <Stack
                        direction={{ xs: 'column', sm: 'row' }}
                        spacing={1.25}
                        sx={{
                            alignItems: { xs: 'stretch', sm: 'center' }
                        }}
                    >
                        <TextField
                            select
                            size="small"
                            label={copy.auditFilterCategory || 'Category'}
                            value={category}
                            onChange={(e) => setCategory(e.target.value)}
                            sx={{ minInlineSize: 190 }}
                            slotProps={{
                                htmlInput: { 'data-testid': 'admin-audit-category-filter' }
                            }}
                        >
                            {AUDIT_CATEGORIES.map((cat) => (
                                <MenuItem key={cat || 'all'} value={cat}>
                                    {cat === '' ? copy.allCategories || 'All categories' : cat}
                                </MenuItem>
                            ))}
                        </TextField>
                        <TextField
                            size="small"
                            fullWidth
                            label={copy.searchPlaceholder || 'Search'}
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    setAppliedSearch(search);
                                }
                            }}
                            slotProps={{
                                htmlInput: { 'data-testid': 'admin-audit-search-input' }
                            }}
                        />
                        <Button
                            type="button"
                            size="small"
                            variant="contained"
                            onClick={() => setAppliedSearch(search)}
                            disabled={loading}
                            data-testid="admin-audit-search-apply"
                        >
                            {copy.auditApplyFilter || 'Filter'}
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
                <Alert severity="success" onClose={() => setNotice(null)}>
                    {notice}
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
            ) : entries.length === 0 ? (
                <Alert severity="info" data-testid="admin-audit-empty">
                    {copy.auditEmpty || 'No matching settings audit entries found.'}
                </Alert>
            ) : (
                <div className="oscar-admin-table-wrap">
                    <table className="oscar-admin-table" data-testid="admin-audit-table">
                        <caption>
                            {(copy.auditTableCaption || 'Showing {returned} of {matched} matching events')
                                .replace('{returned}', String(data?.returned ?? entries.length))
                                .replace('{matched}', String(data?.totalMatched ?? entries.length))}
                        </caption>
                        <thead>
                            <tr>
                                <th scope="col">{copy.auditColTime || 'Timestamp (UTC)'}</th>
                                <th scope="col">{copy.auditColActor || 'Actor'}</th>
                                <th scope="col">{copy.auditColCategory || 'Category / Action'}</th>
                                <th scope="col">{copy.auditColTarget || 'Target'}</th>
                                <th scope="col">{copy.auditColOutcome || 'Outcome'}</th>
                                <th scope="col">{copy.auditColSummary || 'Summary & Changes'}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {entries.map((entry) => {
                                const hasDiffs = Array.isArray(entry.changes) && entry.changes.length > 0;
                                const expanded = Boolean(expandedIds[entry.id]);
                                return (
                                    <tr key={entry.id} data-testid={`admin-audit-row-${entry.id}`}>
                                        <td style={{ whiteSpace: 'nowrap' }}>
                                            <code>{entry.ts}</code>
                                        </td>
                                        <td>
                                            <Typography variant="body2" sx={{
                                                fontWeight: 600
                                            }}>
                                                {entry.actor}
                                            </Typography>
                                            <Typography
                                                variant="caption"
                                                sx={{
                                                    color: "text.secondary",
                                                    display: "block"
                                                }}>
                                                {entry.authMode}
                                                {entry.clientIp ? ` · ${entry.clientIp}` : ''}
                                            </Typography>
                                        </td>
                                        <td>
                                            <Stack direction="row" spacing={0.5} useFlexGap sx={{
                                                flexWrap: "wrap"
                                            }}>
                                                <Chip size="small" label={entry.category} variant="outlined" />
                                                <Chip size="small" label={entry.action} />
                                            </Stack>
                                        </td>
                                        <td>
                                            <Typography variant="body2" sx={{
                                                fontWeight: 600
                                            }}>
                                                {entry.targetName || entry.targetId || '-'}
                                            </Typography>
                                            {entry.targetType && (
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        color: "text.secondary",
                                                        display: "block"
                                                    }}>
                                                    {entry.targetType}
                                                </Typography>
                                            )}
                                        </td>
                                        <td>
                                            <Chip
                                                size="small"
                                                color={outcomeColor(entry.outcome)}
                                                label={
                                                    entry.httpStatus > 0
                                                        ? `${entry.outcome} (${entry.httpStatus})`
                                                        : entry.outcome
                                                }
                                                data-testid={`admin-audit-outcome-${entry.id}`}
                                            />
                                        </td>
                                        <td>
                                            <Typography variant="body2">{entry.summary || '-'}</Typography>
                                            {hasDiffs && (
                                                <Box sx={{ mt: 0.5 }}>
                                                    <Button
                                                        type="button"
                                                        size="small"
                                                        variant="text"
                                                        onClick={() => toggleExpand(entry.id)}
                                                        endIcon={
                                                            expanded ? (
                                                                <ExpandLessRoundedIcon fontSize="small" aria-hidden="true" />
                                                            ) : (
                                                                <ExpandMoreRoundedIcon fontSize="small" aria-hidden="true" />
                                                            )
                                                        }
                                                        data-testid={`admin-audit-diff-toggle-${entry.id}`}
                                                    >
                                                        {(copy.auditViewDiff || '{count} changed field(s)').replace(
                                                            '{count}',
                                                            String(entry.changes.length)
                                                        )}
                                                    </Button>
                                                    {expanded && (
                                                        <table
                                                            className="oscar-audit-diff-table"
                                                            data-testid={`admin-audit-diff-table-${entry.id}`}
                                                        >
                                                            <thead>
                                                                <tr>
                                                                    <th scope="col">{copy.auditDiffField || 'Field'}</th>
                                                                    <th scope="col">{copy.auditDiffBefore || 'Before'}</th>
                                                                    <th scope="col">{copy.auditDiffAfter || 'After'}</th>
                                                                </tr>
                                                            </thead>
                                                            <tbody>
                                                                {entry.changes.map((ch, idx) => (
                                                                    <tr key={`${entry.id}-${ch.field}-${idx}`}>
                                                                        <td>
                                                                            <code>{ch.field}</code>
                                                                        </td>
                                                                        <td>
                                                                            <code>{ch.before || '—'}</code>
                                                                        </td>
                                                                        <td>
                                                                            <code>{ch.after || '—'}</code>
                                                                        </td>
                                                                    </tr>
                                                                ))}
                                                            </tbody>
                                                        </table>
                                                    )}
                                                </Box>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </Stack>
    );
}
