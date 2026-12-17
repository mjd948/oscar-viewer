"use client";

import {Grid, Paper, Typography} from "@mui/material";
import dynamic from "next/dynamic";
import {useMemo} from "react";
import { EventPreview } from "../_components/event-preview/EventPreview";
import {useLanguage} from '@/app/contexts/LanguageContext';

export default function QuickViewPage() {
    const {t} = useLanguage();

    return (
        <Grid container spacing={2} sx={{
            width: "100%"
        }}>
            <Grid size={12}>
                <Typography variant="h4">{t('map')}</Typography>
            </Grid>
            <Grid sx={{ gap: 2, minWidth: 0 }} size={12}>
                <Paper variant='outlined' sx={{ flexGrow: 1, padding: 2, overflow: "hidden" }}>
                    <EventPreview />
                </Paper>
            </Grid>
        </Grid>
    );
}

