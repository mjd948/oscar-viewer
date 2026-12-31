"use client";

import { Box, Grid, Paper, Stack, Typography } from '@mui/material';
import PreviewRoundedIcon from '@mui/icons-material/PreviewRounded';
import { useSelector } from "react-redux";
import {
    clearEventPreview,
    selectEventPreview,
    setSelectedRowId,
} from "@/lib/state/EventPreviewSlice";
import { EventPreview } from "@/app/_components/event-preview/EventPreview";
import MapComponent from '../maps/MapComponent';
import React, {useContext, useEffect, useState} from "react";
import SuspenseLoad from "@/app/_components/SuspenseLoad";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {useAppDispatch} from "@/lib/state/Hooks";
import {shouldClearUnavailablePreview} from "@/lib/data/oscar/PreviewAvailability";

export interface QuickViewProps {
    /**
     * When true (default), renders the site map while no event preview is selected.
     * Set to false inside custom dashboards that already include a dedicated Map widget
     * to avoid mounting a duplicate Leaflet map side by side.
     */
    showMapFallback?: boolean;
}

export default function QuickView({showMapFallback = true}: QuickViewProps = {}) {
    const eventPreview = useSelector(selectEventPreview);
    const dispatch = useAppDispatch();
    const {t} = useLanguage();
    const {laneMapReady, readyLaneNames} = useContext(DataSourceContext);
    const [isLoading, setIsLoading] = useState(true);
    const previewUnavailable = shouldClearUnavailablePreview(
        eventPreview,
        laneMapReady,
        readyLaneNames,
    );

    useEffect(() => {
        setIsLoading(false);
    }, []);

    useEffect(() => {
        if (!previewUnavailable)
            return;

        dispatch(clearEventPreview());
        dispatch(setSelectedRowId(null));
    }, [dispatch, previewUnavailable]);

    if (isLoading) {
        return (
            <Grid size={4}>
                <Paper variant='outlined' sx={{height: "100%"}}>
                    <SuspenseLoad />
                </Paper>
            </Grid>
        );
    }

    const hasPreview = Boolean(eventPreview.isOpen && eventPreview.eventData && !previewUnavailable);

    return (
        <Grid container sx={{
            width: "100%",
            height: !hasPreview && !showMapFallback ? "100%" : undefined,
        }}>
            {hasPreview ? (
                <EventPreview />
            ) : showMapFallback ? (
                <MapComponent/>
            ) : (
                <Box
                    data-testid="quick-view-empty-placeholder"
                    sx={{
                        width: "100%",
                        minHeight: 220,
                        height: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        p: 3,
                    }}
                >
                    <Stack spacing={1} sx={{alignItems: "center", maxWidth: 280, textAlign: "center"}}>
                        <PreviewRoundedIcon color="disabled" sx={{fontSize: 36}} aria-hidden="true"/>
                        <Typography variant="body2" color="text.secondary">
                            {t("quickViewSelectEventPlaceholder")}
                        </Typography>
                    </Stack>
                </Box>
            )}
        </Grid>
    );
}
