"use client";

import {Grid, Paper, Stack, Typography} from "@mui/material";
import dynamic from "next/dynamic";
import {useContext, useEffect, useMemo} from "react";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {useLanguage} from "@/app/contexts/LanguageContext";
import SuspenseLoad from "@/app/_components/SuspenseLoad";
import {PlatformIconBadge} from "@/app/_components/common/PlatformIcons";
import {scheduleIdleHlsPrefetch} from "@/lib/media/HlsModuleLoader";

export default function MapViewPage() {
    const { t } = useLanguage();
    const dataSourceCtx = useContext(DataSourceContext);
    const discoverySettled = dataSourceCtx ? dataSourceCtx.laneMapReady : true;

    useEffect(() => {
        if (!discoverySettled)
            return;
        return scheduleIdleHlsPrefetch();
    }, [discoverySettled]);


    const Map = useMemo(() => dynamic(
        () => import('@/app/_components/maps/MapComponent'),
        {
            loading: () => <SuspenseLoad />,
            ssr: false
        }
    ),[])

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
                    <Map height="max(420px, calc(100vh - 156px))"/>
                </Paper>
            </Grid>
        </Grid>
    );
}


