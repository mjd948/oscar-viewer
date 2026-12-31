"use client";

/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import React from "react";
import {Box, IconButton, Paper, Tooltip, Typography} from "@mui/material";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import DragIndicatorRoundedIcon from "@mui/icons-material/DragIndicatorRounded";
import {AlarmStatsVisualization, AlarmStatsWidgetConfig, WidgetInstance} from "@/lib/layout/PageConfigTypes";
import {WIDGET_REGISTRY} from "./WidgetRegistry";
import {useLanguage} from "@/app/contexts/LanguageContext";

export const WIDGET_HEADER_HEIGHT = 28;

const ALARM_STATS_VIZ_TITLE_KEYS: Record<AlarmStatsVisualization, string> = {
    'rate-trend': 'vizRateTrend',
    'adjudication-time': 'vizAdjudicationTime',
    'lane-comparison': 'vizLaneComparison',
    'lane-stack': 'vizLaneStack',
    'time-profile': 'vizTimeProfile',
};

export function resolveDefaultWidgetTitleKey(widget: WidgetInstance): string {
    if (widget.type === 'alarm-stats') {
        const viz = (widget.config as AlarmStatsWidgetConfig | undefined)?.visualization;
        if (viz && viz in ALARM_STATS_VIZ_TITLE_KEYS) {
            return ALARM_STATS_VIZ_TITLE_KEYS[viz];
        }
    }
    return WIDGET_REGISTRY[widget.type]?.titleKey ?? widget.type;
}

interface WidgetFrameProps {
    widget: WidgetInstance;
    editMode: boolean;
    onConfigure: () => void;
    onRemove: () => void;
    children: React.ReactNode;
}

/**
 * Frame surrounding every custom dashboard widget: title bar (drag handle in edit
 * mode), settings gear, and remove button.
 */
export default function WidgetFrame({widget, editMode, onConfigure, onRemove, children}: WidgetFrameProps) {
    const {t} = useLanguage();
    const entry = WIDGET_REGISTRY[widget.type];
    const title = widget.title || t(resolveDefaultWidgetTitleKey(widget));

    return (
        <Paper
            variant="outlined"
            data-testid={`widget-${widget.type}`}
            sx={{height: '100%', width: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', p: 0}}
        >
            <Box
                className={editMode ? 'widget-drag-handle' : undefined}
                sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 0.5,
                    px: 1,
                    py: 0.25,
                    borderBottom: 1,
                    borderColor: 'divider',
                    cursor: editMode ? 'move' : 'default',
                    userSelect: 'none',
                    minHeight: WIDGET_HEADER_HEIGHT,
                    flexShrink: 0,
                }}
            >
                {editMode && <DragIndicatorRoundedIcon fontSize="small" color="disabled"/>}
                <Box sx={{color: 'text.secondary', display: 'flex', alignItems: 'center', '& svg': {fontSize: 18}}}>
                    {entry?.icon}
                </Box>
                <Typography variant="subtitle2" sx={{flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap'}}>
                    {title}
                </Typography>
                {editMode && (
                    <>
                        <Tooltip title={t('widgetSettings')}>
                            <IconButton
                                size="small"
                                onClick={onConfigure}
                                onMouseDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                            >
                                <SettingsRoundedIcon fontSize="inherit"/>
                            </IconButton>
                        </Tooltip>
                        <Tooltip title={t('removeWidget')}>
                            <IconButton
                                size="small"
                                onClick={onRemove}
                                onMouseDown={(e) => e.stopPropagation()}
                                onTouchStart={(e) => e.stopPropagation()}
                            >
                                <CloseRoundedIcon fontSize="inherit"/>
                            </IconButton>
                        </Tooltip>
                    </>
                )}
            </Box>
            <Box sx={{flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', p: 0.25}}>
                {children}
            </Box>
        </Paper>
    );
}
