"use client";

/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import React from "react";
import DashboardRoundedIcon from "@mui/icons-material/DashboardRounded";
import WarningRoundedIcon from "@mui/icons-material/WarningRounded";
import LocationOnRoundedIcon from "@mui/icons-material/LocationOnRounded";
import MediationIcon from "@mui/icons-material/Mediation";
import InsertChartIcon from "@mui/icons-material/InsertChart";
import TableRowsRoundedIcon from "@mui/icons-material/TableRowsRounded";
import VideocamRoundedIcon from "@mui/icons-material/VideocamRounded";
import GridViewRoundedIcon from "@mui/icons-material/GridViewRounded";
import PublicRoundedIcon from "@mui/icons-material/PublicRounded";
import StarRoundedIcon from "@mui/icons-material/StarRounded";
import BoltRoundedIcon from "@mui/icons-material/BoltRounded";
import ShieldRoundedIcon from "@mui/icons-material/ShieldRounded";
import DirectionsCarRoundedIcon from "@mui/icons-material/DirectionsCarRounded";
import HealthAndSafetyRoundedIcon from "@mui/icons-material/HealthAndSafetyRounded";
import SummarizeRoundedIcon from "@mui/icons-material/SummarizeRounded";
import QrCodeScannerRoundedIcon from "@mui/icons-material/QrCodeScannerRounded";

/** Curated icon set for custom dashboards (navigation drawer + Add Page dialog). */
export const PAGE_ICONS: Record<string, React.ReactNode> = {
    dashboard: <DashboardRoundedIcon/>,
    warning: <WarningRoundedIcon/>,
    map: <LocationOnRoundedIcon/>,
    mediation: <MediationIcon/>,
    chart: <InsertChartIcon/>,
    grid: <GridViewRoundedIcon/>,
    video: <VideocamRoundedIcon/>,
    table: <TableRowsRoundedIcon/>,
    globe: <PublicRoundedIcon/>,
    star: <StarRoundedIcon/>,
    bolt: <BoltRoundedIcon/>,
    shield: <ShieldRoundedIcon/>,
    lane: <DirectionsCarRoundedIcon/>,
    health: <HealthAndSafetyRoundedIcon/>,
    report: <SummarizeRoundedIcon/>,
    transfer: <QrCodeScannerRoundedIcon/>,
};

export function getPageIcon(iconKey: string | undefined): React.ReactNode {
    return PAGE_ICONS[iconKey ?? ''] ?? <GridViewRoundedIcon/>;
}
