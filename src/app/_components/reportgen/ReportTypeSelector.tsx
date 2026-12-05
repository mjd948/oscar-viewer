"use client";

import {FormControl, InputLabel, MenuItem, Select, SelectChangeEvent} from '@mui/material';
import {useState} from "react";
import {useLanguage} from '@/app/contexts/LanguageContext';

export const reportTypes: ReadonlyArray<{labelKey: string; value: string; testId?: string}> = [
    {
        labelKey: "rdsSiteReport",
        value: "RDS_SITE",
    },
    {
        labelKey: "laneReport",
        value: "LANE",
    },
    {
        labelKey: "adjudicationReport",
        value: "ADJUDICATION",
    },
    {
        labelKey: "adjudicationDetailsReport",
        value: "ADJUDICATION_DETAILS",
    },
    {
        labelKey: "vehicleIncidentReport",
        value: "VEHICLE_INCIDENT",
    },
    {
        labelKey: "eventReport",
        value: "EVENT",
    },
    {
        labelKey: "subsystemHealthReport",
        value: "SUBSYSTEM_HEALTH",
        testId: "report-type-subsystem-health",
    },
];

export default function ReportTypeSelect(props: {
    onSelect: (value: string) => void,
    report: string | null
}) {
    const {t} = useLanguage();


    const handleChange = (event: SelectChangeEvent) => {
        const val = event.target.value;
        props.onSelect(val)
    };

    return (
        <FormControl size="small" fullWidth>
            <InputLabel id="label">{t('reportType')}</InputLabel>
            <Select
                variant="outlined"
                id="label"
                label={t('reportType')}
                value= {props.report || ""}
                onChange={handleChange}
                MenuProps={{
                    MenuListProps: {
                        style: {
                            maxHeight: 300
                        }
                    }
                }}
                autoWidth
                style={{minWidth: "8em"}}
                sx={{
                    color: "text.primary",
                    "& .MuiOutlinedInput-notchedOutline": {
                        borderColor: "inherit",
                    },
                    "&.MuiOutlinedInput-notchedOutline": {border: 1},
                    "&.MuiOutlinedInput-root:hover .MuiOutlinedInput-notchedOutline":
                        {
                            border: 2,
                            borderRadius: "10px"
                        },
                    "&.MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline":
                        {
                            border: 2,
                        },
                }}
            >

                {
                    reportTypes.map((item) => (
                        <MenuItem
                            key={item.value}
                            value={item.value}
                            data-testid={item.testId}
                        >
                            {t(item.labelKey)}
                        </MenuItem>
                    ))
                }
            </Select>
        </FormControl>
    );
}
