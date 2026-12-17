"use client";

import React from "react";
import {Box, Chip, Stack, Typography} from "@mui/material";

export interface EventTableAlarmHeaderProps {
    supportsSortByTimeToggle: boolean;
    ackStatusMessage: string;
    isAlarmTable: boolean;
    isWidgetMode: boolean;
    tableRowCount: number;
    locale: string;
    t: (key: string, values?: Record<string, unknown>) => string;
}

export default function EventTableAlarmHeader({
    supportsSortByTimeToggle,
    ackStatusMessage,
    isAlarmTable,
    isWidgetMode,
    tableRowCount,
    locale,
    t,
}: EventTableAlarmHeaderProps) {
    return (
        <>
            {supportsSortByTimeToggle && (
                <Box
                    role="status"
                    aria-live="polite"
                    aria-atomic="true"
                    className="visually-hidden"
                    data-testid="alarm-acknowledge-status"
                >
                    {ackStatusMessage}
                </Box>
            )}
            {isAlarmTable && !isWidgetMode && (
                <Stack
                    direction="row"
                    spacing={1}
                    data-testid="dashboard-alarm-table-title"
                    sx={{
                        alignItems: "center",
                        justifyContent: "space-between",
                        px: 1.5,
                        py: 1,
                        borderBottom: "1px solid",
                        borderColor: "divider"
                    }}>
                    <Stack direction="row" spacing={1} sx={{
                        alignItems: "center"
                    }}>
                        <Typography variant="h6" component="h2">
                            {t("unadjudicatedAlarmsTitle")}
                        </Typography>
                        <Chip
                            size="small"
                            color={tableRowCount > 0 ? "error" : "default"}
                            variant={tableRowCount > 0 ? "filled" : "outlined"}
                            label={tableRowCount.toLocaleString(locale)}
                            data-testid="dashboard-alarm-table-count"
                            sx={{fontWeight: 700, fontVariantNumeric: "tabular-nums"}}
                        />
                    </Stack>
                </Stack>
            )}
        </>
    );
}
