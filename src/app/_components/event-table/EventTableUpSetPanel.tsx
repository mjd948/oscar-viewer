"use client";

import React from "react";
import {Alert, Box, Button, CircularProgress, Stack, Typography} from "@mui/material";

import UpSetPlot from "@/app/_components/common/UpSetPlot";
import {UpSetCoOccurrencePayload, UpSetFilterSelection} from "@/lib/data/oscar/adjudication/IsotopeMapping";
import {UpSetFetchState} from "@/app/_components/event-table/eventTableHelpers";

export interface EventTableUpSetPanelProps {
    upSetExpanded: boolean;
    upSetSummaryLoading: boolean;
    upSetFetchState: UpSetFetchState;
    isVehicleSearchMode: boolean;
    eventLogUpSetData: UpSetCoOccurrencePayload | null;
    selectedUpSetFilter: UpSetFilterSelection | null;
    locale: string;
    t: (key: string, values?: Record<string, unknown>) => string;
    onToggleExpanded: (nextOpen: boolean) => void;
    onRetry: () => void;
    onSelectFilter: (nextFilter: UpSetFilterSelection | null) => void;
}

export default function EventTableUpSetPanel({
    upSetExpanded,
    upSetSummaryLoading,
    upSetFetchState,
    isVehicleSearchMode,
    eventLogUpSetData,
    selectedUpSetFilter,
    locale,
    t,
    onToggleExpanded,
    onRetry,
    onSelectFilter,
}: EventTableUpSetPanelProps) {
    return (
        <Box
            component="details"
            open={upSetExpanded}
            onToggle={event => {
                if (event.target !== event.currentTarget) return;
                const nextOpen = (event.currentTarget as HTMLDetailsElement).open;
                onToggleExpanded(nextOpen);
            }}
            data-testid="event-log-upset-section"
            sx={{
                mb: 1,
                px: 1.25,
                py: 0.75,
                borderRadius: 1,
                border: "1px solid",
                borderColor: "divider",
                bgcolor: "background.paper",
                "& > summary": {
                    cursor: "pointer",
                    fontWeight: 600,
                    fontSize: "0.875rem",
                    py: 0.5,
                    userSelect: "none",
                },
            }}
        >
            <summary data-testid="event-log-upset-summary">
                <Box component="span">{t("eventLogUpSetSummaryToggle")}</Box>
                {!upSetExpanded && (
                    <Box
                        component="span"
                        sx={{ml: 1, fontWeight: 400, fontSize: "0.8rem", color: "text.secondary"}}
                    >
                        — {t("eventLogUpSetExpandHint")}
                    </Box>
                )}
            </summary>
            {upSetExpanded && (
                <Box sx={{pt: 1}}>
                    {upSetSummaryLoading ? (
                        <Stack
                            direction="row"
                            spacing={1.25}
                            data-testid="event-log-upset-loading"
                            sx={{
                                alignItems: "center",
                                py: 1.5
                            }}>
                            <CircularProgress size={16} />
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>
                                {t("eventLogUpSetLoading")}
                            </Typography>
                        </Stack>
                    ) : upSetFetchState.error ? (
                        <Alert
                            severity="error"
                            action={
                                <Button
                                    type="button"
                                    color="inherit"
                                    size="small"
                                    onClick={onRetry}
                                >
                                    {t("retry")}
                                </Button>
                            }
                        >
                            {t("eventQueryLoadFailed")}
                        </Alert>
                    ) : !eventLogUpSetData || eventLogUpSetData.totalOccupancies === 0 ? (
                        <Typography
                            variant="body2"
                            data-testid="event-log-upset-empty"
                            sx={{
                                color: "text.secondary",
                                py: 1
                            }}>
                            {t("eventLogUpSetNoAlarms")}
                        </Typography>
                    ) : (
                        <Stack spacing={0.75}>
                            {!isVehicleSearchMode && upSetFetchState.capped && (
                                <Typography
                                    variant="caption"
                                    data-testid="event-log-upset-capped-note"
                                    sx={{
                                        color: "text.secondary"
                                    }}
                                >
                                    {t("eventLogUpSetCappedNote", {
                                        sampled: upSetFetchState.events.length.toLocaleString(locale),
                                        total: upSetFetchState.totalAlarmCount.toLocaleString(locale),
                                    })}
                                </Typography>
                            )}
                            <UpSetPlot
                                data={eventLogUpSetData}
                                selectedFilter={selectedUpSetFilter}
                                onSelectFilter={onSelectFilter}
                                testId="event-log-upset-plot"
                            />
                        </Stack>
                    )}
                </Box>
            )}
        </Box>
    );
}
