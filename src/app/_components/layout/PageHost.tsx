"use client";

/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import React, {useContext, useMemo, useState} from "react";
import {
    Layout,
    ResponsiveGridLayout,
    ResponsiveLayouts,
    useContainerWidth,
    verticalCompactor,
} from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import {Box, Button, Paper, Stack, Typography} from "@mui/material";
import Link from "next/link";
import {useSelector} from "react-redux";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {useAppDispatch} from "@/lib/state/Hooks";
import {
    LayoutItem,
    PageConfig,
    RGL_BREAKPOINTS,
    RGL_COLS,
    RGL_ROW_HEIGHT,
    RGLBreakpoint,
    WIDGET_SIZES,
    WidgetInstance,
} from "@/lib/layout/PageConfigTypes";
import {
    removeWidget,
    selectEditModePageId,
    selectPageById,
    updateLayouts,
} from "@/lib/state/PageLayoutSlice";
import {WIDGET_REGISTRY} from "./WidgetRegistry";
import WidgetFrame from "./WidgetFrame";
import WidgetErrorBoundary from "./WidgetErrorBoundary";
import WidgetConfigDialog from "./WidgetConfigDialog";
import {useLanguage} from "@/app/contexts/LanguageContext";

interface PageHostProps {
    pageId: string;
}

interface PageGridProps {
    pageId: string;
    page: PageConfig;
    editMode: boolean;
    onConfigureWidget: (widgetId: string) => void;
    onRemoveWidget: (widgetId: string) => void;
    onLayoutsChanged: (layouts: Partial<Record<RGLBreakpoint, LayoutItem[]>>) => void;
}

function PageGrid({
    page,
    editMode,
    onConfigureWidget,
    onRemoveWidget,
    onLayoutsChanged,
}: PageGridProps) {
    const {t} = useLanguage();
    const {width, containerRef, mounted} = useContainerWidth({
        measureBeforeMount: true,
        initialWidth: 1280,
    });

    const widgetTypeById = useMemo(() => {
        const map = new Map<string, WidgetInstance['type']>();
        page.widgets.forEach((w) => map.set(w.id, w.type));
        return map;
    }, [page.widgets]);

    const layouts: ResponsiveLayouts<RGLBreakpoint> = useMemo(() => {
        const result: Partial<Record<RGLBreakpoint, LayoutItem[]>> = {};
        (['lg', 'md', 'sm'] as RGLBreakpoint[]).forEach((bp) => {
            const cols = RGL_COLS[bp];
            result[bp] = (page.layouts?.[bp] ?? []).map((item: LayoutItem) => {
                const type = widgetTypeById.get(item.i);
                const sizes = type ? WIDGET_SIZES[type] : undefined;
                return sizes
                    ? {...item, minW: Math.min(sizes.minSize.w, cols), minH: sizes.minSize.h}
                    : {...item};
            });
        });
        return result;
    }, [page.layouts, widgetTypeById]);

    const dragConfig = useMemo(
        () => ({enabled: editMode, handle: '.widget-drag-handle'}),
        [editMode],
    );
    const resizeConfig = useMemo(
        () => ({enabled: editMode}),
        [editMode],
    );

    return (
        <Box ref={containerRef} sx={{width: '100%'}} data-testid="custom-dashboard-host">
            {mounted && (
                <ResponsiveGridLayout
                    className="layout"
                    width={width}
                    layouts={layouts}
                    breakpoints={RGL_BREAKPOINTS}
                    cols={RGL_COLS}
                    rowHeight={RGL_ROW_HEIGHT}
                    margin={[8, 8]}
                    containerPadding={[0, 0]}
                    dragConfig={dragConfig}
                    resizeConfig={resizeConfig}
                    compactor={verticalCompactor}
                    onLayoutChange={(_current: Layout, allLayouts: ResponsiveLayouts<string>) => {
                        if (!editMode) return;
                        const normalized: Partial<Record<RGLBreakpoint, LayoutItem[]>> = {};
                        (['lg', 'md', 'sm'] as RGLBreakpoint[]).forEach((bp) => {
                            const items = allLayouts[bp];
                            if (!items) return;
                            normalized[bp] = items.map((item) => ({
                                i: item.i,
                                x: item.x,
                                y: item.y,
                                w: item.w,
                                h: item.h,
                                ...(item.minW !== undefined ? {minW: item.minW} : {}),
                                ...(item.minH !== undefined ? {minH: item.minH} : {}),
                                ...(item.static !== undefined ? {static: item.static} : {}),
                            }));
                        });
                        onLayoutsChanged(normalized);
                    }}
                >
                    {page.widgets.map((widget: WidgetInstance) => {
                        const entry = WIDGET_REGISTRY[widget.type];
                        return (
                            <div key={widget.id}>
                                <WidgetFrame
                                    widget={widget}
                                    editMode={editMode}
                                    onConfigure={() => onConfigureWidget(widget.id)}
                                    onRemove={() => onRemoveWidget(widget.id)}
                                >
                                    <WidgetErrorBoundary widgetName={widget.title ?? widget.type}>
                                        {entry ? (
                                            <entry.component page={page} widget={widget}/>
                                        ) : (
                                            <Box sx={{p: 2}}>
                                                <Typography variant="body2" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    {t('unknownWidgetType')}: {widget.type}
                                                </Typography>
                                            </Box>
                                        )}
                                    </WidgetErrorBoundary>
                                </WidgetFrame>
                            </div>
                        );
                    })}
                </ResponsiveGridLayout>
            )}

            {page.widgets.length === 0 && (
                <Paper variant="outlined" sx={{p: 4, textAlign: 'center', mt: 2}}>
                    <Typography sx={{
                        color: "text.secondary"
                    }}>{t('emptyPageHint')}</Typography>
                </Paper>
            )}
        </Box>
    );
}

/** Renders one configurable dashboard page on a responsive 12-column grid. */
export default function PageHost({pageId}: PageHostProps) {
    const dispatch = useAppDispatch();
    const {t} = useLanguage();
    const {scopedHref} = useContext(DataSourceContext);
    const page: PageConfig | undefined = useSelector(selectPageById(pageId));
    const editModePageId = useSelector(selectEditModePageId);
    const editMode = editModePageId === pageId;

    const [configWidgetId, setConfigWidgetId] = useState<string | null>(null);

    if (!page) {
        return (
            <Box sx={{display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: 2}}>
                <Typography variant="h6">{t('pageNotFound')}</Typography>
                <Stack direction="row" spacing={1.5}>
                    <Link href={scopedHref('/dashboards')} passHref>
                        <Button variant="contained">{t('customDashboards')}</Button>
                    </Link>
                    <Link href={scopedHref('/')} passHref>
                        <Button variant="outlined">{t('dashboard')}</Button>
                    </Link>
                </Stack>
            </Box>
        );
    }

    const configWidget = configWidgetId
        ? page.widgets.find((w) => w.id === configWidgetId) ?? null
        : null;

    return (
        <>
            <PageGrid
                pageId={pageId}
                page={page}
                editMode={editMode}
                onConfigureWidget={(widgetId) => setConfigWidgetId(widgetId)}
                onRemoveWidget={(widgetId) => dispatch(removeWidget({pageId, widgetId}))}
                onLayoutsChanged={(allLayouts) => dispatch(updateLayouts({pageId, layouts: allLayouts}))}
            />

            <WidgetConfigDialog
                page={page}
                widget={configWidget}
                onClose={() => setConfigWidgetId(null)}
            />
        </>
    );
}
