"use client";

import {FormControl, InputLabel, MenuItem, Select, SelectChangeEvent} from '@mui/material';
import {useEffect, useState} from "react";
import {useLanguage} from '@/app/contexts/LanguageContext';
import {getCachedSessionInfo, subscribeSessionInfo} from '@/lib/data/oscar/AuthSessionApi';

export interface ReportTypeOption {
    labelKey: string;
    value: string;
    testId?: string;
    adminOnly?: boolean;
}

export const reportTypes: ReadonlyArray<ReportTypeOption> = [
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
    {
        labelKey: "operationalAnalyticsReport",
        value: "OPERATIONAL_ANALYTICS",
        testId: "report-type-operational-analytics",
    },
    {
        labelKey: "operatorAssessmentReport",
        value: "OPERATOR_ASSESSMENT",
        testId: "report-type-operator-assessment",
        adminOnly: true,
    },
];

export default function ReportTypeSelect(props: {
    onSelect: (value: string) => void,
    report: string | null,
    isAdmin?: boolean,
}) {
    const {t} = useLanguage();
    const [sessionIsAdmin, setSessionIsAdmin] = useState<boolean>(() => Boolean(getCachedSessionInfo()?.isAdmin));

    useEffect(() => {
        if (props.isAdmin !== undefined) return;
        setSessionIsAdmin(Boolean(getCachedSessionInfo()?.isAdmin));
        return subscribeSessionInfo((sess) => {
            setSessionIsAdmin(Boolean(sess?.isAdmin));
        });
    }, [props.isAdmin]);

    const effectiveIsAdmin = props.isAdmin !== undefined ? props.isAdmin : sessionIsAdmin;
    const visibleReportTypes = reportTypes.filter(
        (item) => !item.adminOnly || effectiveIsAdmin || item.value === props.report,
    );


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
                    slotProps: {
                        list: {
                            style: {
                                maxHeight: 300
                            }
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
                    visibleReportTypes.map((item) => (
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
