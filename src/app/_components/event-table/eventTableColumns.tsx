"use client";

import React from "react";
import {Box, Tooltip} from "@mui/material";
import {GridActionsCellItem, gridClasses, GridColDef} from "@mui/x-data-grid";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import VisibilityRoundedIcon from "@mui/icons-material/VisibilityRounded";

import {EventTableData, sortEventsByAlarmPriority} from "@/lib/data/oscar/TableHelpers";
import {
    extractLatestAdjudicationCode,
    hasEmlNonThreatMarker,
    hasExtendedOccupancyGammaMarker,
} from "@/lib/data/oscar/adjudication/EmlMetadata";
import {formatOccupancyStatus} from "@/app/utils/LocaleUtils";
import {ComparisonDialogState} from "@/app/_components/event-table/eventTableHelpers";

const compactHeaderStackSx = {display: "flex", flexDirection: "column", lineHeight: 1.15, py: 0.25, minWidth: 0, maxWidth: "100%", overflow: "hidden"} as const;
const compactHeaderTitleSx = {
    fontWeight: 600,
    fontSize: "0.78rem",
    lineHeight: 1.2,
    whiteSpace: "normal",
    overflowWrap: "anywhere",
} as const;
const compactHeaderUnitSx = {fontSize: "0.68rem", color: "text.secondary", fontWeight: 500, whiteSpace: "nowrap"} as const;
const compactHeaderWrapSx = {
    fontWeight: 600,
    fontSize: "0.78rem",
    lineHeight: 1.2,
    whiteSpace: "normal",
    wordBreak: "normal",
    overflowWrap: "anywhere",
} as const;

const compactTimestampStackSx = {
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    py: 0.25,
    minWidth: 0,
    fontVariantNumeric: "tabular-nums",
} as const;
const compactTimestampPrimarySx = {fontWeight: 500, fontSize: "0.81rem", lineHeight: 1.2, whiteSpace: "nowrap"} as const;
const compactTimestampSecondarySx = {fontSize: "0.71rem", color: "text.secondary", lineHeight: 1.15, whiteSpace: "nowrap"} as const;

const laneCellStackSx = {display: "flex", flexDirection: "column", justifyContent: "center", py: 0.5, minWidth: 0} as const;
const laneCellTitleRowSx = {display: "flex", alignItems: "center", gap: 0.65, minWidth: 0} as const;
const unreadAlarmDotSx = {
    width: 8,
    height: 8,
    borderRadius: "50%",
    bgcolor: "primary.main",
    border: "1px solid transparent",
    flexShrink: 0,
} as const;
const laneCellPrimarySx = {fontWeight: 600, fontSize: "0.83rem", lineHeight: 1.2, overflow: "hidden", textOverflow: "ellipsis"} as const;
const laneCellNodeSx = {fontSize: "0.71rem", color: "text.secondary", lineHeight: 1.15, overflow: "hidden", textOverflow: "ellipsis"} as const;
const numericCellSx = {fontVariantNumeric: "tabular-nums", fontWeight: 600, fontSize: "0.83rem"} as const;

const statusPillBaseSx = {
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
} as const;
const statusPillGammaSx = {...statusPillBaseSx, bgcolor: "error.main", color: "error.contrastText"} as const;
const statusPillNeutronSx = {...statusPillBaseSx, bgcolor: "info.main", color: "info.contrastText"} as const;
const statusPillGammaNeutronSx = {...statusPillBaseSx, bgcolor: "secondary.main", color: "secondary.contrastText"} as const;
const statusPillNoneSx = {
    ...statusPillBaseSx,
    bgcolor: "action.hover",
    color: "text.secondary",
    border: "1px solid",
    borderColor: "divider",
} as const;

const adjudicatedBaseSx = {
    fontSize: "0.8rem",
    whiteSpace: "nowrap",
    overflow: "hidden",
    textOverflow: "ellipsis",
} as const;
const adjudicatedAutoSx = {...adjudicatedBaseSx, fontWeight: 600, color: "info.main"} as const;
const adjudicatedYesSx = {...adjudicatedBaseSx, fontWeight: 600, color: "success.main"} as const;
const adjudicatedNoSx = {...adjudicatedBaseSx, fontWeight: 400, color: "text.secondary"} as const;

const emptyVehicleIdSx = {color: "text.secondary", fontSize: "0.8rem"} as const;
const vehicleIdBtnBaseSx = {
    appearance: "none",
    background: "none",
    border: "1px solid transparent",
    borderRadius: 1,
    px: 0.5,
    py: 0.25,
    cursor: "pointer",
    fontFamily: "monospace",
    fontSize: "0.8rem",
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
} as const;
const vehicleIdBtnOcrSx = {...vehicleIdBtnBaseSx, fontStyle: "italic", fontWeight: 500, color: "text.secondary"} as const;
const vehicleIdBtnConfirmedSx = {...vehicleIdBtnBaseSx, fontStyle: "normal", fontWeight: 600, color: "primary.main"} as const;

export function renderCompactHeader(label: string) {
    const unitMatch = label.match(/^(.*?)\s*(\([^)]+\))$/);
    if (unitMatch) {
        return (
            <Box sx={compactHeaderStackSx}>
                <Box component="span" sx={compactHeaderTitleSx}>
                    {unitMatch[1]}
                </Box>
                <Box component="span" sx={compactHeaderUnitSx}>
                    {unitMatch[2]}
                </Box>
            </Box>
        );
    }
    return (
        <Box component="span" sx={compactHeaderWrapSx}>
            {label}
        </Box>
    );
}

export function renderCompactTimestamp(rawValue: unknown, locale: string) {
    if (!rawValue) return null;
    const date = rawValue instanceof Date ? rawValue : new Date(String(rawValue));
    if (Number.isNaN(date.getTime())) return String(rawValue);
    return (
        <Box sx={compactTimestampStackSx}>
            <Box component="span" className="alarm-cell-primary" sx={compactTimestampPrimarySx}>
                {date.toLocaleTimeString(locale)}
            </Box>
            <Box component="span" sx={compactTimestampSecondarySx}>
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
            minWidth: 96,
            flex: 0.9,
            sortable: isClientPagedMode,
            renderHeader: () => renderCompactHeader(t("laneId")),
            renderCell: params => {
                const unread = isRowUnread(params.row);
                return (
                    <Box sx={laneCellStackSx}>
                        <Box sx={laneCellTitleRowSx}>
                            {unread && (
                                <>
                                    <Box
                                        component="span"
                                        className="unread-alarm-dot"
                                        aria-hidden="true"
                                        sx={unreadAlarmDotSx}
                                    />
                                    <Box component="span" className="visually-hidden">
                                        {`${t("unreadAlarm")} `}
                                    </Box>
                                </>
                            )}
                            <Box component="span" className="alarm-cell-primary" sx={laneCellPrimarySx}>
                                {params.row.laneId}
                            </Box>
                        </Box>
                        <Box component="span" sx={laneCellNodeSx}>
                            {params.row.parentNode}
                        </Box>
                    </Box>
                );
            },
        },
        {
            field: "occupancyCount",
            headerName: t("occupancyId"),
            minWidth: 84,
            flex: 0.65,
            sortable: isClientPagedMode,
            renderHeader: () => renderCompactHeader(t("occupancyId")),
            renderCell: params => (
                <Box component="span" className="alarm-cell-primary" sx={numericCellSx}>
                    {params.value}
                </Box>
            ),
        },
        {
            field: "startTime",
            headerName: t("startTime"),
            minWidth: 92,
            flex: 0.85,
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
            minWidth: 92,
            flex: 0.85,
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
            minWidth: 88,
            flex: 0.72,
            sortable: isClientPagedMode,
            renderHeader: () => renderCompactHeader(t("maxGamma")),
            renderCell: params => (
                <Box component="span" className="alarm-cell-primary" sx={numericCellSx}>
                    {params.value}
                </Box>
            ),
        },
        {
            field: "maxNeutron",
            headerName: t("maxNeutron"),
            minWidth: 94,
            flex: 0.76,
            sortable: isClientPagedMode,
            renderHeader: () => renderCompactHeader(t("maxNeutron")),
            renderCell: params => (
                <Box component="span" className="alarm-cell-primary" sx={numericCellSx}>
                    {params.value}
                </Box>
            ),
        },
        {
            field: "status",
            headerName: t("status"),
            minWidth: 108,
            flex: 1.0,
            sortable: isClientPagedMode,
            renderHeader: () => renderCompactHeader(t("status")),
            valueFormatter: (value: string) => formatOccupancyStatus(value, t),
            renderCell: params => {
                const rawStatus = String(params.value ?? "None");
                const isGamma = rawStatus === "Gamma";
                const isNeutron = rawStatus === "Neutron";
                const isGammaNeutron = rawStatus === "Gamma & Neutron" || (rawStatus !== "None" && !isGamma && !isNeutron);
                const pillSx = isGamma
                    ? statusPillGammaSx
                    : isNeutron
                        ? statusPillNeutronSx
                        : isGammaNeutron
                            ? statusPillGammaNeutronSx
                            : statusPillNoneSx;
                return (
                    <Box component="span" className="status-pill" sx={pillSx}>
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
                        sx={isAuto ? adjudicatedAutoSx : isYes ? adjudicatedYesSx : adjudicatedNoSx}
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
                        <Box component="span" sx={emptyVehicleIdSx}>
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
                            sx={params.row.vehicleIdFromOcr ? vehicleIdBtnOcrSx : vehicleIdBtnConfirmedSx}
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
            width: 72,
            minWidth: 72,
            maxWidth: 76,
            sortable: false,
            filterable: false,
            disableColumnMenu: true,
            getActions: params => [
                <GridActionsCellItem
                    key="open-details"
                    icon={<OpenInNewRoundedIcon fontSize="small" />}
                    label={t("openEventDetails")}
                    onClick={() => onPreviewEvent(params.row, true)}
                    showInMenu={false}
                    data-testid="event-row-open-details-btn"
                />,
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
    [`& .${gridClasses.columnHeaderTitleContainer}`]: {flex: 1, minWidth: 0, overflow: "hidden"},
    [`& .${gridClasses.columnHeaderTitleContainerContent}`]: {overflow: "hidden", minWidth: 0, maxWidth: "100%"},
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
