"use client";

import {Box, Grid, Paper, Stack, Typography} from "@mui/material";
import dynamic from "next/dynamic";
import {useContext, useEffect, useMemo, useRef, useState} from "react";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {useLanguage} from "@/app/contexts/LanguageContext";
import SuspenseLoad from "@/app/_components/SuspenseLoad";
import {PlatformIconBadge} from "@/app/_components/common/PlatformIcons";
import {scheduleIdleHlsPrefetch} from "@/lib/media/HlsModuleLoader";

const FALLBACK_MAP_HEIGHT = "max(360px, calc(100dvh - 156px))";

export default function MapViewPage() {
    const { t } = useLanguage();
    const dataSourceCtx = useContext(DataSourceContext);
    const discoverySettled = dataSourceCtx ? dataSourceCtx.laneMapReady : true;
    const mapHostRef = useRef<HTMLDivElement | null>(null);
    const [mapHeight, setMapHeight] = useState<string>(FALLBACK_MAP_HEIGHT);

    useEffect(() => {
        if (!discoverySettled)
            return;
        return scheduleIdleHlsPrefetch();
    }, [discoverySettled]);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const measure = () => {
            const el = mapHostRef.current;
            if (!el) return;
            const top = el.getBoundingClientRect().top;
            if (!Number.isFinite(top)) return;
            // Reserve 24px for Paper bottom padding + page gutter so active alarm/UPS banners
            // above the map never push the map bottom below a 1366x768 laptop viewport.
            const available = Math.max(360, Math.floor(window.innerHeight - top - 24));
            setMapHeight(`${available}px`);
        };
        measure();
        window.addEventListener("resize", measure);
        const observer = typeof ResizeObserver !== "undefined"
            ? new ResizeObserver(measure)
            : null;
        if (observer && document.body) {
            observer.observe(document.body);
        }
        return () => {
            window.removeEventListener("resize", measure);
            observer?.disconnect();
        };
    }, []);

    const Map = useMemo(() => dynamic(
        () => import('@/app/_components/maps/MapComponent'),
        {
            loading: () => <SuspenseLoad />,
            ssr: false
        }
    ),[]);

    return (
        <Grid container spacing={2} sx={{
            width: "100%"
        }}>
            <Grid size={12}>
                <Stack direction="row" spacing={1.25} sx={{
                    alignItems: "center"
                }}>
                    <PlatformIconBadge iconKey="map" size="header" />
                    <Typography variant="h4">
                        { t('map') }
                    </Typography>
                </Stack>
            </Grid>
            <Grid sx={{ gap: 2, minWidth: 0 }} size={12}>
                <Paper variant='outlined' sx={{ padding: 1 }}>
                    <Box ref={mapHostRef} data-testid="map-page-viewport-host" sx={{width: "100%"}}>
                        <Map height={mapHeight}/>
                    </Box>
                </Paper>
            </Grid>
        </Grid>
    );
}


