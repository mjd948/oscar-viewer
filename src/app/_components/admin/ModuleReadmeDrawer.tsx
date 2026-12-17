"use client";

/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import AdminDialog from './AdminDialog';
import {
    AdminModuleReadmeResponse,
    fetchAdminModuleReadme,
} from '@/lib/data/oscar/AdminApi';

export interface ModuleReadmeDrawerProps {
    open: boolean;
    moduleId: string | null;
    moduleName?: string;
    locale: string;
    onClose: () => void;
    labels: {
        title: string;
        loading: string;
        unavailable: string;
        close: string;
    };
}

function renderInlineCode(text: string): React.ReactNode[] {
    const parts = text.split(/(`[^`]+`)/g);
    return parts.map((part, idx) => {
        if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
            return (
                <Box
                    key={idx}
                    component="code"
                    sx={{
                        px: 0.5,
                        py: 0.1,
                        borderRadius: 0.75,
                        bgcolor: 'action.hover',
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                        fontSize: '0.85em',
                    }}
                >
                    {part.slice(1, -1)}
                </Box>
            );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
}

function SafeMarkdownBlocks({ markdown }: { markdown: string }) {
    const lines = markdown.replace(/\r\n/g, '\n').split('\n');
    const blocks: React.ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
        const line = lines[i];
        if (!line.trim()) {
            i++;
            continue;
        }
        if (line.startsWith('```')) {
            const codeLines: string[] = [];
            i++;
            while (i < lines.length && !lines[i].startsWith('```')) {
                codeLines.push(lines[i]);
                i++;
            }
            i++;
            blocks.push(
                <Box
                    key={`code-${i}`}
                    component="pre"
                    sx={{
                        p: 1.5,
                        borderRadius: 1,
                        bgcolor: 'action.hover',
                        overflowX: 'auto',
                        fontSize: '0.8rem',
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                    }}
                >
                    {codeLines.join('\n')}
                </Box>
            );
            continue;
        }
        const headingMatch = line.match(/^(#{1,4})\s+(.+)$/);
        if (headingMatch) {
            const level = headingMatch[1].length;
            const variant = level === 1 ? 'h6' : level === 2 ? 'subtitle1' : 'subtitle2';
            blocks.push(
                <Typography
                    key={`h-${i}`}
                    variant={variant}
                    sx={{
                        fontWeight: 700,
                        mt: 1.5,
                        mb: 0.5
                    }}>
                    {renderInlineCode(headingMatch[2])}
                </Typography>
            );
            i++;
            continue;
        }
        if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
            const items: string[] = [];
            while (i < lines.length && (lines[i].trim().startsWith('- ') || lines[i].trim().startsWith('* '))) {
                items.push(lines[i].trim().slice(2));
                i++;
            }
            blocks.push(
                <Box key={`ul-${i}`} component="ul" sx={{ my: 0.75, ps: 2.5 }}>
                    {items.map((item, idx) => (
                        <li key={idx}>
                            <Typography variant="body2" component="span">
                                {renderInlineCode(item)}
                            </Typography>
                        </li>
                    ))}
                </Box>
            );
            continue;
        }
        blocks.push(
            <Typography key={`p-${i}`} variant="body2" sx={{ mb: 0.75, lineHeight: 1.55 }}>
                {renderInlineCode(line)}
            </Typography>
        );
        i++;
    }

    return <Stack spacing={0.25}>{blocks}</Stack>;
}

export default function ModuleReadmeDrawer({
    open,
    moduleId,
    moduleName,
    locale,
    onClose,
    labels,
}: ModuleReadmeDrawerProps) {
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [readme, setReadme] = useState<AdminModuleReadmeResponse | null>(null);

    useEffect(() => {
        if (!open || !moduleId) {
            return;
        }
        const controller = new AbortController();
        setLoading(true);
        setError(null);
        fetchAdminModuleReadme(moduleId, locale, controller.signal)
            .then((res) => {
                setReadme(res);
            })
            .catch((err) => {
                if ((err as Error)?.name !== 'AbortError') {
                    setError((err as Error)?.message || labels.unavailable);
                }
            })
            .finally(() => {
                setLoading(false);
            });
        return () => controller.abort();
    }, [open, moduleId, locale, labels.unavailable]);

    return (
        <AdminDialog
            open={open}
            title={`${labels.title}${moduleName ? ` — ${moduleName}` : ''}`}
            onClose={onClose}
            testId="admin-module-readme-dialog"
            closeAriaLabel={labels.close}
            footer={
                <Button type="button" variant="contained" onClick={onClose}>
                    {labels.close}
                </Button>
            }
        >
            {loading && (
                <Stack
                    direction="row"
                    spacing={1.5}
                    sx={{
                        alignItems: "center",
                        py: 3
                    }}>
                    <CircularProgress size={22} />
                    <Typography variant="body2">{labels.loading}</Typography>
                </Stack>
            )}
            {!loading && error && <Alert severity="error">{error}</Alert>}
            {!loading && !error && readme && !readme.available && (
                <Alert severity="info">{labels.unavailable}</Alert>
            )}
            {!loading && !error && readme?.available && (
                <Box dir={readme.dir} lang={readme.lang} data-testid="admin-module-readme-content">
                    <SafeMarkdownBlocks markdown={readme.markdown} />
                </Box>
            )}
        </AdminDialog>
    );
}
