"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from "react";
import type {
    BackfillControlAction,
    DiagnosticDomain,
    SubsystemDiagnosticsResponse,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import FleetHealthMatrixHeatmap from "../FleetHealthMatrixHeatmap";
import MobileHealthStrip from "../MobileHealthStrip";
import HostHardwareHealthCard from "../HostHardwareHealthCard";
import AssessmentRulesPanel from "../AssessmentRulesPanel";
import {HistoricalBackfillFooter} from "../HistoricalBackfillBanner";

export interface DiagnosticsDomainPanelsProps {
    data: SubsystemDiagnosticsResponse;
    domain: DiagnosticDomain;
    isIssuesOnly: boolean;
    compact: boolean;
    isAdmin: boolean;
    backfillActionPending: boolean;
    backfillActionError: string | null;
    onBackfillControlAction?: (action: BackfillControlAction) => void;
}

export function DiagnosticsDomainPanels({
    data,
    domain,
    isIssuesOnly,
    compact,
    isAdmin,
    backfillActionPending,
    backfillActionError,
    onBackfillControlAction,
}: DiagnosticsDomainPanelsProps) {
    const showFleetMatrix = !isIssuesOnly && !compact && (domain === "ALL" || domain === "SENSORS");
    const showMobileStrip = !isIssuesOnly && !compact && (domain === "ALL" || domain === "SENSORS");
    const showHostCard = !isIssuesOnly && !compact && (domain === "ALL" || domain === "HOST");
    const showRulesPanel = !isIssuesOnly && !compact;
    const showBackfillFooter = !isIssuesOnly;

    return (
        <>
            {showFleetMatrix && (
                <FleetHealthMatrixHeatmap matrix={data.fleetMatrix}/>
            )}

            {showMobileStrip && (
                <MobileHealthStrip units={data.mobileUnits ?? []}/>
            )}

            {showHostCard && (
                <HostHardwareHealthCard snapshot={data.hostSnapshot}/>
            )}

            {showRulesPanel && (
                <AssessmentRulesPanel advisors={data.advisors ?? []}/>
            )}

            {showBackfillFooter && (
                <HistoricalBackfillFooter
                    backfill={data.backfill}
                    isAdmin={isAdmin}
                    actionPending={backfillActionPending}
                    actionError={backfillActionError}
                    onControlAction={onBackfillControlAction}
                />
            )}
        </>
    );
}
