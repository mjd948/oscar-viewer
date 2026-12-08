"use client";

import React from "react";
import {Box, Tooltip} from "@mui/material";
import {GridActionsCellItem, gridClasses, GridColDef} from "@mui/x-data-grid";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";

import {EventTableData, sortEventsByAlarmPriority} from "@/lib/data/oscar/TableHelpers";
import {
    extractLatestAdjudicationCode,
    hasEmlNonThreatMarker,
    hasExtendedOccupancyGammaMarker,
} from "@/lib/data/oscar/adjudication/EmlMetadata";
import {formatOccupancyStatus} from "@/app/utils/LocaleUtils";
import {ComparisonDialogState} from "@/app/_components/event-table/eventTableHelpers";

export function renderCompactHeader(label: string) {
    const unitMatch = label.match(/^(.*?)\s*(\([^)]+\))$/);
    if (unitMatch) {
        return (
            <Box sx={{display: "flex", flexDirection: "column", lineHeight: 1.15, py: 0.25, minWidth: 0}}>
                <Box component="span" sx={{fontWeight: 600, fontSize: "0.78rem", whiteSpace: "nowrap"}}>
                    {unitMatch[1]}
                </Box>
                <Box component="span" sx={{fontSize: "0.68rem", color: "text.secondary", fontWeight: 500, whiteSpace: "nowrap"}}>
                    {unitMatch[2]}
                </Box>
            </Box>
        );
    }
    return (
        <Box
            component="span"
            sx={{
                fontWeight: 600,
                fontSize: "0.78rem",
                lineHeight: 1.15,
                whiteSpace: "normal",
                wordBreak: "normal",
                overflowWrap: "normal",
            }}
        >
            {label}
        </Box>
    );
}

export function renderCompactTimestamp(rawValue: unknown, locale: string) {
    if (!rawValue) return null;
    const date = rawValue instanceof Date ? rawValue : new Date(String(rawValue));
    if (Number.isNaN(date.getTime())) return String(rawValue);
    return (
        <Box sx={{display: "flex", flexDirection: "column", justifyContent: "center", py: 0.25, minWidth: 0, fontVariantNumeric: "tabular-nums"}}>
            <Box component="span" className="alarm-cell-primary" sx={{fontWeight: 500, fontSize: "0.81rem", lineHeight: 1.2, whiteSpace: "nowrap"}}>
                {date.toLocaleTimeString(locale)}
            </Box>
            <Box component="span" sx={{fontSize: "0.71rem", color: "text.secondary", lineHeight: 1.15, whiteSpace: "nowrap"}}>
                {date.toLocaleDateString(locale)}
            </Box>
        </Box>
    );
}

export interface BuildEventTableColumnsArgs {
    t: (key: string, values?: Record<string, unknown>) => string;
    locale: string;
    isClientPagedMode: boolean;
    isRowUnread: (row: EventTableData) => boolean;
    formatAdjudicationCodeLabel: (code: number) => string;
    onOpenVehicleCompare: (state: ComparisonDialogState) => void;
    onPreviewEvent: (event: EventTableData, navigate?: boolean) => void;
}

export function buildEventTableColumns({
    t,
    locale,
    isClientPagedMode,
    isRowUnread,
    formatAdjudicationCodeLabel,
    onOpenVehicleCompare,
    onPreviewEvent,
}: BuildEventTableColumnsArgs): GridColDef<EventTableData>[] {
    return [
        {
            field: "laneId",
            headerName: t("laneId"),
            minWidth: 76,
            flex: 0.7,
            sortable: isClientPagedMode,
            renderHeader: () => renderCompactHeader(t("laneId")),
            renderCell: params => {
                const unread = isRowUnread(params.row);
                return (
                    <Box sx={{display: "flex", flexDirection: "column", justifyContent: "center", py: 0.5, minWidth: 0}}>
                        <Box sx={{display: "flex", alignItems: "center", gap: 0.65, minWidth: 0}}>
                            {unread && (
                                <>
                                    <Box
                                        component="span"
                                        className="unread-alarm-dot"
                                        aria-hidden="true"
                                        sx={{
                                            width: 8,
                                            height: 8,
                                            borderRadius: "50%",
                                            bgcolor: "primary.main",
                                            border: "1px solid transparent",
                                            flexShrink: 0,
                                        }}
                                    />
                                    <Box component="span" className="visually-hidden">
                                        {`${t("unreadAlarm")} `}
                                    </Box>
                                </>
                            )}
                            <Box component="span" className="alarm-cell-primary" sx={{fontWeight: 600, fontSize: "0.83rem", lineHeight: 1.2, overflow: "hidden", textOverflow: "ellipsis"}}>
                                {params.row.laneId}
                            </Box>
                        </Box>
                        <Box component="span" sx={{fontSize: "0.71rem", color: "text.secondary", lineHeight: 1.15, overflow: "hidden", textOverflow: "ellipsis"}}>
                            {params.row.parentNode}
                        </Box>
                    </Box>
                );
            },
        },
        {
            field: "occupancyCount",
            headerName: t("occupancyId"),
            minWidth: 78,
            flex: 0.58,
            sortable: isClientPagedMode,
            renderHeader: () => renderCompactHeader(t("occupancyId")),
            renderCell: params => (
                <Box component="span" className="alarm-cell-primary" sx={{fontVariantNumeric: "tabular-nums", fontWeight: 600, fontSize: "0.83rem"}}>
                    {params.value}
                </Box>
            ),
        },
        {
            field: "startTime",
            headerName: t("startTime"),
            minWidth: 88,
            flex: 0.78,
            type: "dateTime",
            sortable: isClientPagedMode,
            renderHeader: () => renderCompactHeader(t("startTime")),
            valueGetter: value => new Date(value),
            valueFormatter: value => new Date(value).toLocaleString(locale),
            renderCell: params => renderCompactTimestamp(params.value ?? params.row.startTime, locale),
        },
        {
            field: "endTime",
            headerName: t("endTime"),
            minWidth: 88,
            flex: 0.78,
            type: "dateTime",
            sortable: isClientPagedMode,
            renderHeader: () => renderCompactHeader(t("endTime")),
            valueGetter: value => new Date(value),
            valueFormatter: value => new Date(value).toLocaleString(locale),
            renderCell: params => renderCompactTimestamp(params.value ?? params.row.endTime, locale),
        },
        {
            field: "maxGamma",
            headerName: t("maxGamma"),
            minWidth: 90,
            flex: 0.68,
            sortable: isClientPagedMode,
            renderHeader: () => renderCompactHeader(t("maxGamma")),
            renderCell: params => (
                <Box component="span" className="alarm-cell-primary" sx={{fontVariantNumeric: "tabular-nums", fontWeight: 600, fontSize: "0.83rem"}}>
                    {params.value}
                </Box>
            ),
        },
        {
            field: "maxNeutron",
            headerName: t("maxNeutron"),
            minWidth: 96,
            flex: 0.72,
            sortable: isClientPagedMode,
            renderHeader: () => renderCompactHeader(t("maxNeutron")),
            renderCell: params => (
                <Box component="span" className="alarm-cell-primary" sx={{fontVariantNumeric: "tabular-nums", fontWeight: 600, fontSize: "0.83rem"}}>
                    {params.value}
                </Box>
            ),
        },
        {
            field: "status",
            headerName: t("status"),
            minWidth: 126,
            flex: 0.98,
            sortable: isClientPagedMode,
            renderHeader: () => renderCompactHeader(t("status")),
            valueFormatter: (value: string) => formatOccupancyStatus(value, t),
            renderCell: params => {
                const rawStatus = String(params.value ?? "None");
                const isGamma = rawStatus === "Gamma";
                const isNeutron = rawStatus === "Neutron";
                const isGammaNeutron = rawStatus === "Gamma & Neutron" || (rawStatus !== "None" && !isGamma && !isNeutron);
                return (
                    <Box
                        component="span"
                        className="status-pill"
                        sx={{
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            px: 1.15,
                            py: 0.35,
                            borderRadius: "999px",
                            fontSize: "0.75rem",
                            fontWeight: 600,
                            lineHeight: 1.2,
                            letterSpacing: "0.01em",
                            whiteSpace: "nowrap",
                            maxWidth: "100%",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            ...(isGamma && {
                                bgcolor: "error.main",
                                color: "error.contrastText",
                            }),
                            ...(isNeutron && {
                                bgcolor: "info.main",
                                color: "info.contrastText",
                            }),
                            ...(isGammaNeutron && {
                                bgcolor: "secondary.main",
                                color: "secondary.contrastText",
                            }),
                            ...(!isGamma && !isNeutron && !isGammaNeutron && {
                                bgcolor: "action.hover",
                                color: "text.secondary",
                                border: "1px solid",
                                borderColor: "divider",
                            }),
                        }}
                    >
                        {params.formattedValue ?? formatOccupancyStatus(rawStatus, t)}
                    </Box>
                );
            },
            sortComparator: (_left, _right, leftCellParams, rightCellParams) =>
                sortEventsByAlarmPriority(
                    leftCellParams.api.getRow(leftCellParams.id),
                    rightCellParams.api.getRow(rightCellParams.id),
                ),
        },
        {
            field: "adjudicatedIds",
            headerName: t("adjudicated"),
            minWidth: 86,
            flex: 0.65,
            sortable: isClientPagedMode,
            renderHeader: () => renderCompactHeader(t("adjudicated")),
            valueFormatter: (value: any) => hasEmlNonThreatMarker(value)
                ? t("emlNonThreat")
                : hasExtendedOccupancyGammaMarker(value)
                    ? "Code 9998"
                    : (value?.length > 0 ? t("yes") : t("no")),
            renderCell: params => {
                const isAuto = hasEmlNonThreatMarker(params.value) || hasExtendedOccupancyGammaMarker(params.value);
                const isYes = !isAuto && (params.value?.length ?? 0) > 0;
                return (
                    <Box
                        component="span"
                        sx={{
                            fontSize: "0.8rem",
                            fontWeight: isAuto || isYes ? 600 : 400,
                            color: isAuto ? "info.main" : isYes ? "success.main" : "text.secondary",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                        }}
                    >
                        {params.formattedValue}
                    </Box>
                );
            },
        },
        {
            field: "adjudicationCode",
            headerName: t("adjudicationCode"),
            minWidth: 132,
            flex: 1.05,
            sortable: isClientPagedMode,
            renderHeader: () => renderCompactHeader(t("adjudicationCode")),
            valueGetter: (_value, row) => extractLatestAdjudicationCode(row.adjudicatedIds),
            valueFormatter: (value: number | null) => value === null || value === undefined ? "—" : formatAdjudicationCodeLabel(value),
        },
        {
            field: "vehicleId",
            headerName: t("vehicleId"),
            minWidth: 124,
            flex: 0.9,
            sortable: false,
            filterable: false,
            renderHeader: () => renderCompactHeader(t("vehicleId")),
            valueGetter: (_value, row) => row.vehicleId ?? "",
            renderCell: params => {
                const value = params.row.vehicleId;
                if (!value) {
                    return (
                        <Box component="span" sx={{color: "text.secondary", fontSize: "0.8rem"}}>
                            —
                        </Box>
                    );
                }
                const label = params.row.vehicleIdFromOcr ? `${value} (${t("ocrShort")})` : value;
                const tooltipTitle = params.row.vehicleIdFromOcr
                    ? `${t("ocrTablePendingHint")} — ${t("vehicleCompareTooltip")}`
                    : t("vehicleCompareTooltip");
                return (
                    <Tooltip title={tooltipTitle} arrow enterTouchDelay={0}>
                        <Box
                            component="button"
                            type="button"
                            aria-label={t("vehicleCompareActionLabel", {vehicleId: value})}
                            data-testid="event-row-vehicle-id-btn"
                            onClick={event => {
                                event.stopPropagation();
                                onOpenVehicleCompare({
                                    vehicleId: value,
                                    matchMode: "equals",
                                    highlightObsId: params.row.occupancyObsId,
                                });
                            }}
                            sx={{
                                appearance: "none",
                                background: "none",
                                border: "1px solid transparent",
                                borderRadius: 1,
                                px: 0.5,
                                py: 0.25,
                                cursor: "pointer",
                                fontFamily: "monospace",
                                fontStyle: params.row.vehicleIdFromOcr ? "italic" : "normal",
                                fontWeight: params.row.vehicleIdFromOcr ? 500 : 600,
                                fontSize: "0.8rem",
                                color: params.row.vehicleIdFromOcr ? "text.secondary" : "primary.main",
                                textDecoration: "underline",
                                textDecorationStyle: "dotted",
                                textUnderlineOffset: "2px",
                                minInlineSize: 0,
                                maxWidth: "100%",
                                whiteSpace: "nowrap",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                "&:hover": {
                                    bgcolor: "action.hover",
                                    borderColor: "divider",
                                },
                                "&:focus-visible": {
                                    outline: "2px solid",
                                    outlineColor: "primary.main",
                                    outlineOffset: "1px",
                                },
                            }}
                        >
                            {label}
                        </Box>
                    </Tooltip>
                );
            },
        },
        {
            field: "Menu",
            headerName: "",
            type: "actions",
            width: 40,
            minWidth: 40,
            maxWidth: 40,
            sortable: false,
            filterable: false,
            disableColumnMenu: true,
            getActions: params => [
                <GridActionsCellItem
                    key="details"
                    icon={<VisibilityRoundedIcon />}
                    label={t("details")}
                    onClick={() => onPreviewEvent(params.row, true)}
                    showInMenu
                />,
            ],
        },
    ];
}

export const EVENT_TABLE_GRID_SX = {
    [`.${gridClasses.row}.preview-row`]: {
        boxShadow: "inset 3px 0 0 #1976d2",
        "@media (forced-colors: active)": {
            outline: "2px solid Highlight",
            outlineOffset: "-2px",
        },
    },
    [`.${gridClasses.row}.unread-alarm-row`]: {
        fontWeight: 700,
    },
    [`.${gridClasses.row}.unread-alarm-row .alarm-cell-primary`]: {
        fontWeight: 700,
    },
    [`.${gridClasses.row}.read-alarm-row`]: {
        fontWeight: 400,
    },
    [`.${gridClasses.row}.read-alarm-row .alarm-cell-primary`]: {
        fontWeight: 400,
    },
    [`& .unread-alarm-dot`]: {
        "@media (forced-colors: active)": {
            backgroundColor: "Highlight",
            borderColor: "Highlight",
        },
    },
    [`& .${gridClasses.columnHeader}, & .${gridClasses.cell}`]: {px: 0.75},
    [`& .${gridClasses.cell}`]: {display: "flex", alignItems: "center"},
    [`& .${gridClasses.columnHeaderTitleContainer}`]: {flex: 1, minWidth: 0, overflow: "visible"},
    [`& .${gridClasses.columnHeaderTitleContainerContent}`]: {overflow: "visible", minWidth: 0},
    [`& .${gridClasses.menuIcon}`]: {
        display: "none",
        width: 0,
        mr: 0,
    },
    [`& .${gridClasses.columnHeader}:hover .${gridClasses.menuIcon}, & .${gridClasses.menuOpen}`]: {
        display: "flex",
        width: "auto",
        visibility: "visible",
    },
    [`& .${gridClasses.iconButtonContainer}`]: {
        display: "none",
        width: 0,
    },
    [`& .${gridClasses.columnHeader}:hover .${gridClasses.iconButtonContainer}, & .${gridClasses.columnHeader}--sorted .${gridClasses.iconButtonContainer}`]: {
        display: "flex",
        width: "auto",
        visibility: "visible",
    },
    [`& .${gridClasses.actionsCell}`]: {
        gridGap: 0,
    },
    [`& [data-field="Menu"]`]: {
        px: 0,
        justifyContent: "center",
        overflow: "hidden",
    },
    [`& .${gridClasses.cellCheckbox}, & .${gridClasses.columnHeaderCheckbox}`]: {
        px: 0.5,
    },
    border: "none",
} as const;
