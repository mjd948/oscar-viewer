"use client";

import React from "react";
import {Alert, Snackbar} from "@mui/material";
import dynamic from "next/dynamic";

import {LaneMapEntry} from "@/lib/data/oscar/LaneCollection";
import {INode} from "@/lib/data/osh/Node";
import {UffSearchMatch} from "@/lib/data/oscar/CargoUffApi";
import {EventFilterGroup} from "@/lib/data/oscar/EventFilter";
import {BulkAdjudicationValues} from "@/lib/data/oscar/BulkAdjudication";
import {EventLogQueryCriteria, SavedEventQueryBookmark} from "@/lib/data/oscar/SavedEventQueries";
import VehiclePassComparisonDialog from "@/app/_components/vehicle/VehiclePassComparisonDialog";
import NestedEventFilterDialog from "@/app/_components/event-table/NestedEventFilterDialog";
import SavedQueriesPopover from "@/app/_components/event-table/SavedQueriesPopover";
import BulkAdjudicationDialog, {BulkAdjudicationSummary} from "@/app/_components/event-table/BulkAdjudicationDialog";
import {ComparisonDialogState} from "@/app/_components/event-table/eventTableHelpers";

const CargoUffViewerDialog = dynamic(
    () => import("@/app/_components/uff/CargoUffViewerDialog"),
    {ssr: false},
);

export interface EventTableDialogsProps {
    comparisonDialogState: ComparisonDialogState | null;
    onCloseComparisonDialog: () => void;
    stableLaneMap: Map<string, LaneMapEntry>;
    federatedNodesForSearch: any[] | undefined;
    activeViewKey: string | null;
    activeVehicleStartTimeIso: string | null;
    onAdjudicationComplete: () => void;

    eventLogUffViewerUuid: string | null;
    onCloseUffViewer: () => void;
    onSelectUffUuid?: (uffUuid: string) => void;
    uffCorrelatedMatches?: readonly UffSearchMatch[];
    primaryEventLogNode: INode | null;
    firstVehicleFilteredObsId: string | null;

    filterDialogOpen: boolean;
    filter: EventFilterGroup;
    nodeOptions: string[];
    laneOptions: string[];
    adjudicationCodeOptions: Array<{value: string; label: string}>;
    onCloseFilterDialog: () => void;
    onApplyFilter: (filter: EventFilterGroup) => void;

    isEventLog: boolean;
    savedQueriesAnchorEl: HTMLElement | null;
    hasActiveQuery: boolean;
    defaultBookmarkName: string;
    savedBookmarks: SavedEventQueryBookmark[];
    onCloseSavedQueries: () => void;
    onApplyBookmark: (criteria: EventLogQueryCriteria) => void;
    onSaveBookmark: (name: string) => void;
    onDeleteBookmark: (id: string) => void;

    bulkDialogNodes: INode[];
    bulkDialogOpen: boolean;
    selectedCount: number;
    selectedNeutronCount: number;
    allFilteredSelected: boolean;
    vehicleSearchTruncated: boolean;
    onCloseBulkDialog: () => void;
    onBulkSubmit: (
        values: BulkAdjudicationValues,
        retryFailures: boolean,
        onProgress: (complete: number, total: number) => void,
        signal?: AbortSignal,
    ) => Promise<BulkAdjudicationSummary>;

    bulkSelectionError: boolean;
    onCloseBulkSelectionError: () => void;

    t: (key: string, values?: Record<string, unknown>) => string;
}

export default function EventTableDialogs({
    comparisonDialogState,
    onCloseComparisonDialog,
    stableLaneMap,
    federatedNodesForSearch,
    activeViewKey,
    activeVehicleStartTimeIso,
    onAdjudicationComplete,
    eventLogUffViewerUuid,
    onCloseUffViewer,
    onSelectUffUuid,
    uffCorrelatedMatches,
    primaryEventLogNode,
    firstVehicleFilteredObsId,
    filterDialogOpen,
    filter,
    nodeOptions,
    laneOptions,
    adjudicationCodeOptions,
    onCloseFilterDialog,
    onApplyFilter,
    isEventLog,
    savedQueriesAnchorEl,
    hasActiveQuery,
    defaultBookmarkName,
    savedBookmarks,
    onCloseSavedQueries,
    onApplyBookmark,
    onSaveBookmark,
    onDeleteBookmark,
    bulkDialogNodes,
    bulkDialogOpen,
    selectedCount,
    selectedNeutronCount,
    allFilteredSelected,
    vehicleSearchTruncated,
    onCloseBulkDialog,
    onBulkSubmit,
    bulkSelectionError,
    onCloseBulkSelectionError,
    t,
}: EventTableDialogsProps) {
    return (
        <>
            {comparisonDialogState && (
                <VehiclePassComparisonDialog
                    open={Boolean(comparisonDialogState)}
                    onClose={onCloseComparisonDialog}
                    vehicleId={comparisonDialogState.vehicleId}
                    matchMode={comparisonDialogState.matchMode}
                    laneMap={stableLaneMap}
                    nodes={federatedNodesForSearch}
                    activeViewKey={activeViewKey}
                    startTimeIso={comparisonDialogState.initialResult ? activeVehicleStartTimeIso : null}
                    initialResult={comparisonDialogState.initialResult ?? null}
                    highlightOccupancyObsId={comparisonDialogState.highlightObsId ?? null}
                    onAdjudicationComplete={onAdjudicationComplete}
                />
            )}
            {eventLogUffViewerUuid && (
                <CargoUffViewerDialog
                    open={Boolean(eventLogUffViewerUuid)}
                    onClose={onCloseUffViewer}
                    uffUuid={eventLogUffViewerUuid}
                    node={primaryEventLogNode}
                    occupancyObsId={firstVehicleFilteredObsId}
                    correlatedMatches={uffCorrelatedMatches}
                    onSelectUffUuid={onSelectUffUuid}
                />
            )}
            <NestedEventFilterDialog
                open={filterDialogOpen}
                filter={filter}
                nodeOptions={nodeOptions}
                laneOptions={laneOptions}
                adjudicationCodeOptions={adjudicationCodeOptions}
                t={t}
                onClose={onCloseFilterDialog}
                onApply={onApplyFilter}
            />
            {isEventLog && (
                <SavedQueriesPopover
                    anchorEl={savedQueriesAnchorEl}
                    hasActiveQuery={hasActiveQuery}
                    defaultBookmarkName={defaultBookmarkName}
                    bookmarks={savedBookmarks}
                    onClose={onCloseSavedQueries}
                    onApplyBookmark={onApplyBookmark}
                    onSaveBookmark={onSaveBookmark}
                    onDeleteBookmark={onDeleteBookmark}
                />
            )}
            <BulkAdjudicationDialog
                nodes={bulkDialogNodes}
                open={bulkDialogOpen}
                count={selectedCount}
                neutronCount={selectedNeutronCount}
                allFiltered={allFilteredSelected}
                vehicleSearchTruncated={vehicleSearchTruncated}
                t={t}
                onClose={onCloseBulkDialog}
                onSubmit={onBulkSubmit}
            />
            <Snackbar open={bulkSelectionError} autoHideDuration={6000} onClose={onCloseBulkSelectionError}>
                <Alert severity="error" onClose={onCloseBulkSelectionError}>
                    {t("bulkSelectionLoadFailed")}
                </Alert>
            </Snackbar>
        </>
    );
}
