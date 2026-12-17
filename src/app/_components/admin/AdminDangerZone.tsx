"use client";

/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import GppMaybeRoundedIcon from '@mui/icons-material/GppMaybeRounded';

export interface AdminCautionBannerProps {
    severity?: 'warning' | 'critical';
    title: string;
    description: string;
    testId?: string;
}

/**
 * GitHub-inspired caution callout displayed above sensitive operational or
 * infrastructure configuration forms so administrators understand downstream
 * operational impact before modifying settings.
 */
export function AdminCautionBanner({
    severity = 'warning',
    title,
    description,
    testId,
}: AdminCautionBannerProps) {
    const isCritical = severity === 'critical';
    return (
        <Box
            role="note"
            className={`oscar-caution-banner${isCritical ? ' is-critical' : ''}`}
            data-testid={testId}
        >
            <Stack direction="row" spacing={1.25} sx={{
                alignItems: "flex-start"
            }}>
                {isCritical ? (
                    <GppMaybeRoundedIcon
                        color="error"
                        fontSize="small"
                        sx={{ mt: 0.2, flexShrink: 0 }}
                        aria-hidden="true"
                    />
                ) : (
                    <WarningAmberRoundedIcon
                        color="warning"
                        fontSize="small"
                        sx={{ mt: 0.2, flexShrink: 0 }}
                        aria-hidden="true"
                    />
                )}
                <Box sx={{ minInlineSize: 0 }}>
                    <Typography
                        variant="subtitle2"
                        color={isCritical ? 'error.main' : 'warning.main'}
                        sx={{
                            fontWeight: 700
                        }}
                    >
                        {title}
                    </Typography>
                    <Typography
                        variant="body2"
                        sx={{
                            color: "text.secondary",
                            mt: 0.25
                        }}>
                        {description}
                    </Typography>
                </Box>
            </Stack>
        </Box>
    );
}

export interface DangerZoneActionItem {
    id: string;
    title: string;
    description: string;
    buttonLabel: string;
    onAction: () => void;
    disabled?: boolean;
    testId?: string;
}

export interface AdminDangerZoneProps {
    heading: string;
    subtitle?: string;
    items: DangerZoneActionItem[];
    testId?: string;
}

/**
 * GitHub-style bordered "Danger Zone" container grouping destructive or
 * high-impact administrative actions (stopping or retiring lanes, deleting
 * modules, or removing privileged accounts) apart from routine edits.
 */
export function AdminDangerZone({
    heading,
    subtitle,
    items,
    testId = 'admin-danger-zone',
}: AdminDangerZoneProps) {
    if (!items || items.length === 0) {
        return null;
    }
    return (
        <Box component="section" className="oscar-danger-zone" data-testid={testId}>
            <Box className="oscar-danger-zone-header">
                <GppMaybeRoundedIcon color="error" fontSize="small" aria-hidden="true" />
                <Box sx={{ minInlineSize: 0 }}>
                    <Typography
                        variant="subtitle2"
                        sx={{
                            fontWeight: 700,
                            color: "error.main"
                        }}>
                        {heading}
                    </Typography>
                    {subtitle && (
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                display: "block"
                            }}>
                            {subtitle}
                        </Typography>
                    )}
                </Box>
            </Box>
            {items.map((item) => (
                <Box key={item.id} className="oscar-danger-zone-row">
                    <Box sx={{ flex: '1 1 240px', minInlineSize: 0 }}>
                        <Typography variant="body2" sx={{
                            fontWeight: 700
                        }}>
                            {item.title}
                        </Typography>
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                display: "block"
                            }}>
                            {item.description}
                        </Typography>
                    </Box>
                    <Button
                        type="button"
                        size="small"
                        variant="outlined"
                        color="error"
                        disabled={item.disabled}
                        onClick={item.onAction}
                        data-testid={item.testId}
                        sx={{ flexShrink: 0 }}
                    >
                        {item.buttonLabel}
                    </Button>
                </Box>
            ))}
        </Box>
    );
}
