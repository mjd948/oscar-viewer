"use client";

import {Box, Table, TableBody, TableCell, TableContainer, TableRow, Typography} from "@mui/material";
import {useSelector} from "react-redux";
import React, {useContext, useEffect, useState} from "react";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import ObservationFilter from "osh-js/source/core/consysapi/observation/ObservationFilter";
import {selectEventData, selectSpeed} from "@/lib/state/EventDetailsSlice";
import {EventTableData} from "@/lib/data/oscar/TableHelpers";
import {isSpeedDataStream} from "@/lib/data/oscar/Utilities";
import {useLanguage} from '@/app/contexts/LanguageContext';


export default function MiscTable({
    eventData: eventDataProp,
    currentTime,
}: {
    eventData?: EventTableData;
    currentTime?: string;
}) {
    const {t} = useLanguage();

    const savedSpeed = useSelector(selectSpeed);
    const selectedEventData = useSelector(selectEventData);
    const eventData = eventDataProp ?? selectedEventData;
    const laneMapRef = useContext(DataSourceContext).laneMapRef;
    const [speedVal, setSpeedval] = useState<string>(savedSpeed || "N/A");

    useEffect(() => {
        let active = true;
        setSpeedval("N/A");
        if (!eventData || !laneMapRef.current) return;
        const checkForSpeed = async () => {
            const lme = laneMapRef.current.get(eventData.laneId);
            if (!lme) {
                console.warn("Cannot load speed: lane entry is unavailable:", eventData.laneId);
                return;
            }

            const speedDS = lme.datastreams.find(ds => isSpeedDataStream(ds));
            if (!speedDS || !eventData.startTime || !eventData.endTime) return;

            try {
                const initialRes = await speedDS.searchObservations(
                    new ObservationFilter({ phenomenonTime: `${eventData.startTime}/${eventData.endTime}` }),
                    1,
                );

                const speedArr = await initialRes.nextPage();
                const speed = speedArr?.[0]?.result?.speedKPH ?? "N/A";

                if (active) setSpeedval(speed);
            } catch (error) {
                console.error("Failed to load event speed:", error);
            }
        };
        void checkForSpeed();
        return () => { active = false; };
    }, [eventData, currentTime, laneMapRef]);

    return (
        <Box sx={{
            minHeight: 260,
            height: 'auto',
            width: '100%',
            display: 'flex',
            flexDirection: 'column',
            minInlineSize: 0,
            '@media print': { height: 'auto', overflow: 'visible' },
        }}>
            <Typography variant="h5" sx={{ p: 1, pb: 0, textWrap: 'balance' }}>
                {t('occupancyOverview')}
            </Typography>
            <TableContainer
                role="region"
                aria-label={t('eventMeasurements')}
                tabIndex={0}
                sx={{ maxInlineSize: '100%', overflowX: 'auto', '@media print': { overflow: 'visible' } }}
            >
                <Table
                    aria-label={t('eventMeasurements')}
                    sx={{
                        minWidth: 0,
                        width: '100%',
                        '& td': { overflowWrap: 'anywhere' },
                        '& td:last-of-type': { textAlign: 'end', whiteSpace: 'nowrap', fontWeight: 600, fontVariantNumeric: 'tabular-nums' },
                        '@media print': { minWidth: 0 },
                    }}
                >
                    <TableBody>
                        <TableRow>
                            <TableCell>{t('maxGammaCountRate')}</TableCell>
                            <TableCell>{eventData?.maxGamma}</TableCell>
                        </TableRow>
                        <TableRow>
                            <TableCell>{t('neutronBackgroundCountRate')}</TableCell>
                            <TableCell>{eventData?.neutronBackground}</TableCell>
                        </TableRow>
                        <TableRow>
                            <TableCell>{t('maxNeutronCountRate')}</TableCell>
                            <TableCell>{eventData?.maxNeutron}</TableCell>
                        </TableRow>
                        <TableRow>
                            <TableCell>{t('speedKph')}</TableCell>
                            <TableCell>{speedVal}</TableCell>
                        </TableRow>
                    </TableBody>
                </Table>
            </TableContainer>
        </Box>
    );
}
