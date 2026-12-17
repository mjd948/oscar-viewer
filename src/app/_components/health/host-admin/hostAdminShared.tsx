"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import {
    Alert,
    Box,
    ButtonBase,
    Chip,
    Collapse,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import ExpandLessRoundedIcon from '@mui/icons-material/ExpandLessRounded';
import type {
    HostAdminTaskResult,
    HostAdminTaskState,
} from '@/lib/data/oscar/HostAdminApi';

export type HostAdminSectionId = 'ups' | 'tls' | 'archive' | 'host' | 'discover' | 'remote';

export const ALL_HOST_ADMIN_SECTIONS: HostAdminSectionId[] = [
    'ups',
    'tls',
    'archive',
    'host',
    'discover',
    'remote',
];

export type HostAdminTranslateFn = (key: string, params?: Record<string, string | number>) => string;

export type HostAdminRunActionFn = (
    action: string,
    params?: Record<string, unknown>,
) => Promise<HostAdminTaskResult | null>;

export interface HostAdminRunningTask {
    action: string;
    requestId?: string;
    state: HostAdminTaskState;
    cancellable?: boolean;
    summary?: string;
}

export interface PendingConfirmRequest {
    title: string;
    body: string;
    confirmLabel: string;
    confirmColor?: 'primary' | 'warning' | 'error';
    requiredConfirmText?: string;
    onConfirm: () => Promise<void>;
}

export interface CreatedHoldSummary {
    holdId: string;
    storeKey: string;
    idScope: number;
    generation: string;
    reason: string;
}

export function formatUtcTimestamp(raw: string | null | undefined, intlLocale: string): string {
    if (!raw) return '—';
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    try {
        return new Intl.DateTimeFormat(intlLocale, {
            dateStyle: 'medium',
            timeStyle: 'short',
        }).format(parsed);
    } catch {
        return raw;
    }
}

export function translateHostAdminTaskState(
    state: HostAdminTaskState,
    t: HostAdminTranslateFn,
): string {
    switch (state) {
        case 'QUEUED':
            return t('hostAdminStateQueued');
        case 'WAITING_FOR_IDLE':
            return t('hostAdminStateWaitingForIdle');
        case 'RUNNING':
            return t('hostAdminStateRunning');
        case 'SUCCEEDED':
            return t('hostAdminStateSucceeded');
        case 'FAILED':
            return t('hostAdminStateFailed');
        case 'CANCELLED':
            return t('hostAdminStateCancelled');
        default:
            return state;
    }
}

export interface CollapsibleSectionProps {
    id: string;
    testId: string;
    title: string;
    description: string;
    icon: React.ReactNode;
    expanded: boolean;
    onToggle: () => void;
    statusChip?: React.ReactNode;
    children: React.ReactNode;
}

export function CollapsibleAdminSection({
    id,
    testId,
    title,
    description,
    icon,
    expanded,
    onToggle,
    statusChip,
    children,
}: CollapsibleSectionProps) {
    const contentId = `${id}-content`;
    return (
        <Paper
            variant="outlined"
            data-testid={testId}
            sx={{ borderRadius: 1.5, overflow: 'hidden' }}
        >
            <Typography component="h3" variant="subtitle1" sx={{ m: 0 }}>
                <ButtonBase
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={contentId}
                    onClick={onToggle}
                    data-testid={`${testId}-toggle`}
                    sx={{
                        inlineSize: '100%',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        px: 2,
                        py: 1.35,
                        textAlign: 'left',
                        gap: 1.5,
                        minBlockSize: 48,
                        '&:hover': { bgcolor: 'action.hover' },
                        '&:focus-visible': {
                            outline: '2px solid',
                            outlineColor: 'primary.main',
                            outlineOffset: '-2px',
                        },
                    }}
                >
                    <Stack
                        direction="row"
                        spacing={1.25}
                        sx={{
                            alignItems: "center",
                            minInlineSize: 0
                        }}>
                        {icon}
                        <Box sx={{ minInlineSize: 0 }}>
                            <Typography
                                component="span"
                                variant="subtitle2"
                                sx={{
                                    fontWeight: 700,
                                    display: "block"
                                }}>
                                {title}
                            </Typography>
                            <Typography
                                component="span"
                                variant="caption"
                                sx={{
                                    color: "text.secondary",
                                    display: "block"
                                }}>
                                {description}
                            </Typography>
                        </Box>
                    </Stack>
                    <Stack
                        direction="row"
                        spacing={1}
                        sx={{
                            alignItems: "center",
                            flexShrink: 0
                        }}>
                        {statusChip}
                        {expanded
                            ? <ExpandLessRoundedIcon fontSize="small" aria-hidden="true" />
                            : <ExpandMoreRoundedIcon fontSize="small" aria-hidden="true" />}
                    </Stack>
                </ButtonBase>
            </Typography>
            <Collapse in={expanded}>
                <Box
                    id={contentId}
                    sx={{
                        p: 2,
                        pt: 1.75,
                        borderTop: '1px solid',
                        borderColor: 'divider',
                    }}
                >
                    {children}
                </Box>
            </Collapse>
        </Paper>
    );
}

export interface HostAdminResultOutputBoxProps {
    result: HostAdminTaskResult | undefined;
    testId: string;
    t: HostAdminTranslateFn;
    collapsible?: boolean;
}

export function HostAdminResultOutputBox({
    result,
    testId,
    t,
    collapsible = false,
}: HostAdminResultOutputBoxProps) {
    if (!result) return null;
    const output = result.redactedOutput || result.summary || '';
    const tone: 'success' | 'error' | 'info' =
        result.state === 'SUCCEEDED' ? 'success' : result.state === 'FAILED' ? 'error' : 'info';

    return (
        <Box sx={{ mt: 1.5 }} data-testid={testId}>
            <Alert
                severity={tone}
                variant="outlined"
                role={tone === 'error' ? 'alert' : 'status'}
                sx={{ mb: output ? 1 : 0 }}
            >
                <Stack
                    direction="row"
                    spacing={1}
                    useFlexGap
                    sx={{
                        alignItems: "center",
                        flexWrap: "wrap"
                    }}>
                    <Typography variant="body2" component="span" sx={{
                        fontWeight: 700
                    }}>
                        {result.action}
                    </Typography>
                    <Chip
                        size="small"
                        color={tone === 'info' ? 'default' : tone}
                        label={translateHostAdminTaskState(result.state, t)}
                    />
                    {result.summary && (
                        <Typography variant="body2" component="span">
                            {result.summary}
                        </Typography>
                    )}
                </Stack>
            </Alert>
            {output && (
                collapsible ? (
                    <details className="oscar-host-admin-details">
                        <summary>{t('hostAdminShowRawOutput')}</summary>
                        <pre
                            className="oscar-host-admin-pre"
                            tabIndex={0}
                            role="region"
                            aria-label={t('hostAdminOutputLabel')}
                            style={{ marginTop: 8 }}
                        >
                            {output}
                        </pre>
                    </details>
                ) : (
                    <pre
                        className="oscar-host-admin-pre"
                        tabIndex={0}
                        role="region"
                        aria-label={t('hostAdminOutputLabel')}
                    >
                        {output}
                    </pre>
                )
            )}
        </Box>
    );
}
