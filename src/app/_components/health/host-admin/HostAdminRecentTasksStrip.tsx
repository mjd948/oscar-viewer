"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import {
    Box,
    Button,
    ButtonBase,
    Chip,
    Collapse,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import ExpandLessRoundedIcon from '@mui/icons-material/ExpandLessRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import {
    fetchHostAdminTaskResult,
    type HostAdminTaskResult,
    type HostAdminTaskSummary,
} from '@/lib/data/oscar/HostAdminApi';
import {
    formatUtcTimestamp,
    HostAdminResultOutputBox,
    type HostAdminTranslateFn,
    translateHostAdminTaskState,
} from '@/app/_components/health/host-admin/hostAdminShared';

export interface HostAdminRecentTasksStripProps {
    idPrefix: string;
    intlLocale: string;
    t: HostAdminTranslateFn;
    tableHeaderBg: string;
    recentTasks: HostAdminTaskSummary[];
    onError: (message: string | null) => void;
}

export default function HostAdminRecentTasksStrip({
    idPrefix,
    intlLocale,
    t,
    tableHeaderBg,
    recentTasks,
    onError,
}: HostAdminRecentTasksStripProps) {
    const [recentTasksOpen, setRecentTasksOpen] = React.useState<boolean>(false);
    const [inspectedResult, setInspectedResult] = React.useState<HostAdminTaskResult | null>(null);

    const handleInspectRecentTask = async (requestId: string) => {
        onError(null);
        try {
            const detail = await fetchHostAdminTaskResult(requestId);
            setInspectedResult(detail);
        } catch (err: unknown) {
            onError(
                t('hostAdminErrGeneric', {
                    error: (err as Error)?.message || 'HTTP error',
                })
            );
        }
    };

    return (
        <Paper variant="outlined" sx={{ borderRadius: 1.5, overflow: 'hidden' }} data-testid="host-admin-recent-tasks">
            <Typography component="h3" variant="subtitle2" sx={{ m: 0 }}>
                <ButtonBase
                    type="button"
                    aria-expanded={recentTasksOpen}
                    aria-controls={`${idPrefix}-recent-tasks-panel`}
                    onClick={() => setRecentTasksOpen((prev) => !prev)}
                    data-testid="host-admin-recent-tasks-toggle"
                    sx={{
                        inlineSize: '100%',
                        justifyContent: 'space-between',
                        px: 2,
                        py: 1.1,
                        textAlign: 'left',
                        minBlockSize: 44,
                        '&:hover': { bgcolor: 'action.hover' },
                        '&:focus-visible': {
                            outline: '2px solid',
                            outlineColor: 'primary.main',
                            outlineOffset: '-2px',
                        },
                    }}
                >
                    <Stack direction="row" spacing={1} sx={{
                        alignItems: "center"
                    }}>
                        <HistoryRoundedIcon fontSize="small" color="action" aria-hidden="true" />
                        <Typography component="span" variant="subtitle2" sx={{
                            fontWeight: 700
                        }}>
                            {t('hostAdminRecentTasksTitle', { count: recentTasks.length })}
                        </Typography>
                    </Stack>
                    {recentTasksOpen
                        ? <ExpandLessRoundedIcon fontSize="small" aria-hidden="true" />
                        : <ExpandMoreRoundedIcon fontSize="small" aria-hidden="true" />}
                </ButtonBase>
            </Typography>
            <Collapse in={recentTasksOpen}>
                <Box
                    id={`${idPrefix}-recent-tasks-panel`}
                    sx={{ p: 1.75, borderTop: '1px solid', borderColor: 'divider' }}
                >
                    {recentTasks.length === 0 ? (
                        <Typography variant="body2" sx={{
                            color: "text.secondary"
                        }}>
                            {t('hostAdminRecentEmpty')}
                        </Typography>
                    ) : (
                        <div
                            className="oscar-host-admin-table-wrap"
                            tabIndex={0}
                            role="region"
                            aria-label={t('hostAdminRecentTasksTableLabel')}
                        >
                            <table className="oscar-host-admin-table">
                                <thead>
                                    <tr style={{ backgroundColor: tableHeaderBg }}>
                                        <th scope="col">{t('hostAdminRecentColAction')}</th>
                                        <th scope="col">{t('hostAdminRecentColState')}</th>
                                        <th scope="col">{t('hostAdminRecentColActor')}</th>
                                        <th scope="col">{t('hostAdminRecentColTime')}</th>
                                        <th scope="col">{t('hostAdminRecentColExit')}</th>
                                        <th scope="col">{t('hostAdminRecentColSummary')}</th>
                                        <th scope="col">{t('hostAdminRecentColInspect')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {recentTasks.map((task) => (
                                        <tr key={task.requestId}>
                                            <td style={{ fontFamily: 'monospace' }}>{task.action}</td>
                                            <td>
                                                <Chip
                                                    size="small"
                                                    color={
                                                        task.state === 'SUCCEEDED'
                                                            ? 'success'
                                                            : task.state === 'FAILED'
                                                                ? 'error'
                                                                : 'info'
                                                    }
                                                    label={translateHostAdminTaskState(task.state, t)}
                                                />
                                            </td>
                                            <td>{task.requestedBy || '—'}</td>
                                            <td>
                                                {formatUtcTimestamp(
                                                    task.completedAtUtc || task.startedAtUtc || task.requestedAtUtc,
                                                    intlLocale
                                                )}
                                            </td>
                                            <td>{task.exitCode ?? '—'}</td>
                                            <td>{task.summary || '—'}</td>
                                            <td>
                                                <Button
                                                    type="button"
                                                    size="small"
                                                    variant="text"
                                                    onClick={() => void handleInspectRecentTask(task.requestId)}
                                                >
                                                    {t('hostAdminRecentViewOutputBtn')}
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                    <HostAdminResultOutputBox
                        result={inspectedResult ?? undefined}
                        testId="host-admin-inspected-task-result"
                        t={t}
                    />
                </Box>
            </Collapse>
        </Paper>
    );
}
