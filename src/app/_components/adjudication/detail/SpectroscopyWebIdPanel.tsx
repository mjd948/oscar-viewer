"use client";

/*
 * Copyright (c) 2024. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from "react";
import {Grid, Paper} from "@mui/material";
import {INode} from "@/lib/data/osh/Node";
import {EventTableData} from "@/lib/data/oscar/TableHelpers";
import AdjudicationData from "@/lib/data/oscar/adjudication/Adjudication";
import WebIdAnalysisResult from "@/lib/data/oscar/adjudication/WebId";
import {CanonicalIsotopeKey} from "@/lib/data/oscar/adjudication/IsotopeMapping";
import N42Detail from "@/app/_components/n42/N42Detail";
import WebIdAnalysis from "../WebIdAnalysis";
import EmlAnalysisCard from "../EmlAnalysisCard";
import AdjudicationLog from "../AdjudicationLog";

export interface SpectroscopyWebIdPanelProps {
    event: EventTableData;
    occupancyObsIdOverride: string | undefined;
    refreshNonce: number;
    n42FallbackNode: INode | null;
    logNode: INode | undefined;
    n42AttachmentPaths: string[];
    onApplyDeviceIsotopes: (deviceIsotopes: CanonicalIsotopeKey[]) => void;
    onWebIdResults: (results: WebIdAnalysisResult[]) => void;
    loggedAdjudications: AdjudicationData[];
    shouldFetchLogs: boolean;
    onFetchLogsComplete: () => void;
    onAdjudicationsChange: (adjudications: AdjudicationData[]) => void;
    onAdjudicationsLoadingChange?: (loading: boolean) => void;
}

export function SpectroscopyWebIdPanel({
    event,
    occupancyObsIdOverride,
    refreshNonce,
    n42FallbackNode,
    logNode,
    n42AttachmentPaths,
    onApplyDeviceIsotopes,
    onWebIdResults,
    loggedAdjudications,
    shouldFetchLogs,
    onFetchLogsComplete,
    onAdjudicationsChange,
    onAdjudicationsLoadingChange,
}: SpectroscopyWebIdPanelProps) {
    return (
        <Paper variant="outlined" sx={{p: 2}}>
            <Grid container spacing={2} sx={{width: "100%"}}>
                {/* N42 Detail */}
                <Grid size={12}>
                    <N42Detail
                        event={event}
                        occupancyObsIdOverride={occupancyObsIdOverride}
                        refreshNonce={refreshNonce}
                        node={n42FallbackNode}
                        attachmentPaths={n42AttachmentPaths}
                        onApplyDeviceIsotopes={onApplyDeviceIsotopes}
                    />
                </Grid>
                {/* WebID Results */}
                <Grid size={12}>
                    <WebIdAnalysis
                        event={event}
                        occupancyObsIdOverride={occupancyObsIdOverride}
                        refreshNonce={refreshNonce}
                        onWebIdResults={onWebIdResults}
                    />
                </Grid>
                {/* EML Analysis */}
                <Grid size={12}>
                    <EmlAnalysisCard
                        event={event}
                        adjudications={loggedAdjudications}
                    />
                </Grid>
                {/* Adj Log */}
                <Grid size={12}>
                    <AdjudicationLog
                        event={event}
                        node={logNode}
                        shouldFetch={shouldFetchLogs}
                        onFetchComplete={onFetchLogsComplete}
                        onAdjudicationsChange={onAdjudicationsChange}
                        onLoadingChange={onAdjudicationsLoadingChange}
                    />
                </Grid>
            </Grid>
        </Paper>
    );
}
