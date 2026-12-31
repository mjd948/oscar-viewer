"use client";

/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Divider, Stack, Typography } from '@mui/material';
import AdminDialog from './AdminDialog';
import {
    AdminModuleReadmeResponse,
    fetchAdminModuleReadme,
} from '@/lib/data/oscar/AdminApi';
import { isSupportedLocale } from '@/lib/i18n/localeRegistry';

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

const README_LOCALE_LINK_RE = /^(?:\.\/)?README(?:_([a-z]{2,3}))?\.md(?:#.*)?$/i;
const TABLE_SEPARATOR_RE = /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?\s*$/;
const HR_RE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const ORDERED_LIST_RE = /^\s*\d+\.\s+(.+)$/;
const UNORDERED_LIST_RE = /^\s*[-*+]\s+(.+)$/;
const BLOCKQUOTE_RE = /^\s*>\s?(.*)$/;

function parseTableCells(line: string): string[] {
    let trimmed = line.trim();
    if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
    if (trimmed.endsWith('|')) trimmed = trimmed.slice(0, -1);
    const cells: string[] = [];
    let current = '';
    for (let i = 0; i < trimmed.length; i++) {
        if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
            current += '|';
            i++;
            continue;
        }
        if (trimmed[i] === '|') {
            cells.push(current.trim());
            current = '';
            continue;
        }
        current += trimmed[i];
    }
    cells.push(current.trim());
    return cells;
}

function isTableStart(lines: string[], index: number): boolean {
    if (index + 1 >= lines.length) return false;
    const header = lines[index];
    const sep = lines[index + 1];
    if (!header.includes('|') || !sep.includes('-')) return false;
    return TABLE_SEPARATOR_RE.test(sep);
}

const INLINE_TOKEN_RE_SOURCE =
    '(`[^`]+`|\\[[^\\]]+\\]\\([^)\\s]+\\)|\\*\\*\\*[^*]+?\\*\\*\\*|\\*\\*[^*]+?\\*\\*|(?<!\\*)\\*[^*\\s][^*]*?\\*(?!\\*))';

function renderInlineMarkdown(
    text: string,
    onSelectLocale?: (targetLocale: string) => void,
    keyPrefix = 'in',
    depth = 0,
): React.ReactNode[] {
    if (!text || depth > 8) {
        return text ? [<React.Fragment key={`${keyPrefix}-plain`}>{text}</React.Fragment>] : [];
    }
    const nodes: React.ReactNode[] = [];
    let lastIndex = 0;
    let tokenIdx = 0;
    const tokenRe = new RegExp(INLINE_TOKEN_RE_SOURCE, 'g');
    let match: RegExpExecArray | null;

    while ((match = tokenRe.exec(text)) !== null) {
        if (match[0].length === 0) {
            tokenRe.lastIndex++;
            continue;
        }
        if (match.index > lastIndex) {
            nodes.push(
                <React.Fragment key={`${keyPrefix}-t-${tokenIdx++}`}>
                    {text.slice(lastIndex, match.index)}
                </React.Fragment>,
            );
        }
        const token = match[0];
        const key = `${keyPrefix}-${tokenIdx++}`;

        if (token.startsWith('`') && token.endsWith('`') && token.length >= 2) {
            nodes.push(
                <Box
                    key={key}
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
                    {token.slice(1, -1)}
                </Box>,
            );
        } else if (token.startsWith('[')) {
            const linkMatch = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
            if (linkMatch) {
                const label = linkMatch[1];
                const href = linkMatch[2].trim();
                const readmeMatch = README_LOCALE_LINK_RE.exec(href);
                if (readmeMatch) {
                    const targetLocale = (readmeMatch[1] ?? 'en').toLowerCase();
                    if (onSelectLocale && isSupportedLocale(targetLocale)) {
                        nodes.push(
                            <Box
                                key={key}
                                component="button"
                                type="button"
                                onClick={() => onSelectLocale(targetLocale)}
                                data-testid={`readme-locale-link-${targetLocale}`}
                                sx={{
                                    display: 'inline',
                                    p: 0,
                                    m: 0,
                                    border: 0,
                                    background: 'none',
                                    color: 'var(--oscar-link-color, #1976d2)',
                                    textDecoration: 'underline',
                                    font: 'inherit',
                                    cursor: 'pointer',
                                    '&:focus-visible': {
                                        outline: '2px solid',
                                        outlineColor: 'primary.main',
                                        outlineOffset: '2px',
                                        borderRadius: '2px',
                                    },
                                }}
                            >
                                {renderInlineMarkdown(label, onSelectLocale, `${key}-l`, depth + 1)}
                            </Box>,
                        );
                    } else {
                        nodes.push(
                            <React.Fragment key={key}>
                                {renderInlineMarkdown(label, onSelectLocale, `${key}-l`, depth + 1)}
                            </React.Fragment>,
                        );
                    }
                } else if (/^https:\/\//i.test(href)) {
                    nodes.push(
                        <Box
                            key={key}
                            component="a"
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            sx={{
                                color: 'var(--oscar-link-color, #1976d2)',
                                textDecoration: 'underline',
                            }}
                        >
                            {renderInlineMarkdown(label, onSelectLocale, `${key}-a`, depth + 1)}
                        </Box>,
                    );
                } else {
                    // Reject javascript:, data:, http:, and non-README relative links safely as plain text.
                    nodes.push(
                        <React.Fragment key={key}>
                            {renderInlineMarkdown(label, onSelectLocale, `${key}-p`, depth + 1)}
                        </React.Fragment>,
                    );
                }
            } else {
                nodes.push(<React.Fragment key={key}>{token}</React.Fragment>);
            }
        } else if (token.startsWith('***') && token.endsWith('***') && token.length > 6) {
            nodes.push(
                <strong key={key}>
                    <em>{renderInlineMarkdown(token.slice(3, -3), onSelectLocale, `${key}-bi`, depth + 1)}</em>
                </strong>,
            );
        } else if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
            nodes.push(
                <strong key={key}>
                    {renderInlineMarkdown(token.slice(2, -2), onSelectLocale, `${key}-b`, depth + 1)}
                </strong>,
            );
        } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
            nodes.push(
                <em key={key}>
                    {renderInlineMarkdown(token.slice(1, -1), onSelectLocale, `${key}-i`, depth + 1)}
                </em>,
            );
        } else {
            nodes.push(<React.Fragment key={key}>{token}</React.Fragment>);
        }

        lastIndex = match.index + token.length;
    }

    if (lastIndex < text.length) {
        nodes.push(
            <React.Fragment key={`${keyPrefix}-tail`}>
                {text.slice(lastIndex)}
            </React.Fragment>,
        );
    }

    return nodes;
}

export function SafeMarkdownBlocks({
    markdown,
    onSelectLocale,
}: {
    markdown: string;
    onSelectLocale?: (targetLocale: string) => void;
}) {
    const lines = markdown.replace(/\r\n/g, '\n').split('\n');
    const blocks: React.ReactNode[] = [];
    let i = 0;

    while (i < lines.length) {
        const line = lines[i];
        const trimmed = line.trim();
        if (!trimmed) {
            i++;
            continue;
        }
        if (trimmed.startsWith('```')) {
            const codeLines: string[] = [];
            i++;
            while (i < lines.length && !lines[i].trim().startsWith('```')) {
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
        if (HR_RE.test(trimmed)) {
            blocks.push(<Divider key={`hr-${i}`} sx={{ my: 1.25 }} />);
            i++;
            continue;
        }
        const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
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
                    {renderInlineMarkdown(headingMatch[2], onSelectLocale, `h-${i}`)}
                </Typography>
            );
            i++;
            continue;
        }
        if (isTableStart(lines, i)) {
            const headerCells = parseTableCells(lines[i]);
            i += 2; // skip header and separator rows
            const bodyRows: string[][] = [];
            while (
                i < lines.length &&
                lines[i].trim() !== '' &&
                lines[i].includes('|') &&
                !lines[i].trim().startsWith('```')
            ) {
                bodyRows.push(parseTableCells(lines[i]));
                i++;
            }
            blocks.push(
                <Box
                    key={`tbl-${i}`}
                    sx={{
                        overflowX: 'auto',
                        my: 1,
                        border: 1,
                        borderColor: 'divider',
                        borderRadius: 1,
                    }}
                >
                    <Box
                        component="table"
                        sx={{
                            width: '100%',
                            borderCollapse: 'collapse',
                            fontSize: '0.84rem',
                            '& th, & td': {
                                px: 1.25,
                                py: 0.75,
                                textAlign: 'start',
                                borderBottom: '1px solid',
                                borderColor: 'divider',
                                verticalAlign: 'top',
                            },
                            '& thead th': {
                                fontWeight: 700,
                                bgcolor: 'action.hover',
                            },
                            '& tbody tr:last-of-type td': {
                                borderBottom: 0,
                            },
                        }}
                    >
                        <thead>
                            <tr>
                                {headerCells.map((cell, cellIdx) => (
                                    <th key={cellIdx} scope="col">
                                        {renderInlineMarkdown(cell, onSelectLocale, `th-${i}-${cellIdx}`)}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody>
                            {bodyRows.map((row, rowIdx) => (
                                <tr key={rowIdx}>
                                    {headerCells.map((_, cellIdx) => (
                                        <td key={cellIdx}>
                                            {renderInlineMarkdown(row[cellIdx] ?? '', onSelectLocale, `td-${i}-${rowIdx}-${cellIdx}`)}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </Box>
                </Box>,
            );
            continue;
        }
        if (BLOCKQUOTE_RE.test(line)) {
            const quoteLines: string[] = [];
            while (i < lines.length && BLOCKQUOTE_RE.test(lines[i])) {
                const m = BLOCKQUOTE_RE.exec(lines[i]);
                quoteLines.push(m ? m[1] : '');
                i++;
            }
            blocks.push(
                <Box
                    key={`bq-${i}`}
                    component="blockquote"
                    sx={{
                        m: 0,
                        my: 1,
                        px: 1.5,
                        py: 0.75,
                        borderInlineStart: 3,
                        borderColor: 'primary.main',
                        bgcolor: 'action.hover',
                        borderRadius: 0.75,
                    }}
                >
                    <Typography variant="body2" sx={{ lineHeight: 1.55 }}>
                        {renderInlineMarkdown(quoteLines.join(' ').trim(), onSelectLocale, `bq-${i}`)}
                    </Typography>
                </Box>,
            );
            continue;
        }
        if (UNORDERED_LIST_RE.test(line)) {
            const items: string[] = [];
            while (i < lines.length && UNORDERED_LIST_RE.test(lines[i])) {
                const m = UNORDERED_LIST_RE.exec(lines[i]);
                if (m) items.push(m[1]);
                i++;
            }
            blocks.push(
                <Box key={`ul-${i}`} component="ul" sx={{ my: 0.75, ps: 2.5 }}>
                    {items.map((item, idx) => (
                        <li key={idx}>
                            <Typography variant="body2" component="span">
                                {renderInlineMarkdown(item, onSelectLocale, `ul-${i}-${idx}`)}
                            </Typography>
                        </li>
                    ))}
                </Box>
            );
            continue;
        }
        if (ORDERED_LIST_RE.test(line)) {
            const items: string[] = [];
            while (i < lines.length && ORDERED_LIST_RE.test(lines[i])) {
                const m = ORDERED_LIST_RE.exec(lines[i]);
                if (m) items.push(m[1]);
                i++;
            }
            blocks.push(
                <Box key={`ol-${i}`} component="ol" sx={{ my: 0.75, ps: 2.5 }}>
                    {items.map((item, idx) => (
                        <li key={idx}>
                            <Typography variant="body2" component="span">
                                {renderInlineMarkdown(item, onSelectLocale, `ol-${i}-${idx}`)}
                            </Typography>
                        </li>
                    ))}
                </Box>
            );
            continue;
        }
        const paraLines: string[] = [trimmed];
        i++;
        while (i < lines.length) {
            const nextRaw = lines[i];
            const nextTrim = nextRaw.trim();
            if (
                !nextTrim ||
                nextTrim.startsWith('```') ||
                HR_RE.test(nextTrim) ||
                /^(#{1,6})\s+/.test(nextTrim) ||
                BLOCKQUOTE_RE.test(nextRaw) ||
                UNORDERED_LIST_RE.test(nextRaw) ||
                ORDERED_LIST_RE.test(nextRaw) ||
                isTableStart(lines, i)
            ) {
                break;
            }
            paraLines.push(nextTrim);
            i++;
        }
        blocks.push(
            <Typography key={`p-${i}`} variant="body2" sx={{ mb: 0.75, lineHeight: 1.55 }}>
                {renderInlineMarkdown(paraLines.join(' '), onSelectLocale, `p-${i}`)}
            </Typography>
        );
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
    const [activeLocale, setActiveLocale] = useState(locale);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [readme, setReadme] = useState<AdminModuleReadmeResponse | null>(null);

    useEffect(() => {
        if (open) {
            setActiveLocale(locale);
        }
    }, [open, locale, moduleId]);

    useEffect(() => {
        if (!open || !moduleId) {
            return;
        }
        const controller = new AbortController();
        setLoading(true);
        setError(null);
        fetchAdminModuleReadme(moduleId, activeLocale, controller.signal)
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
    }, [open, moduleId, activeLocale, labels.unavailable]);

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
                    <SafeMarkdownBlocks
                        markdown={readme.markdown}
                        onSelectLocale={setActiveLocale}
                    />
                </Box>
            )}
        </AdminDialog>
    );
}
