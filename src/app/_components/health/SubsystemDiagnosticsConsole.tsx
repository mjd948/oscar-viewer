"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from "react";
import {
    Alert,
    Box,
    Button,
    Checkbox,
    Chip,
    FormControlLabel,
    Paper,
    Stack,
    Switch,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
    Typography,
} from "@mui/material";
import OverflowTabs from "@/app/_components/common/OverflowTabs";
import BuildCircleRounded from "@mui/icons-material/BuildCircleRounded";
import PrivacyTipRounded from "@mui/icons-material/PrivacyTipRounded";
import QrCode2Rounded from "@mui/icons-material/QrCode2Rounded";
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import UnfoldLessRounded from "@mui/icons-material/UnfoldLessRounded";
import UnfoldMoreRounded from "@mui/icons-material/UnfoldMoreRounded";
import WaterDropRounded from "@mui/icons-material/WaterDropRounded";
import {
    type DiagnosticDomain,
    MAX_BULK_ACK_BATCH_SIZE,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {formatWeatherNotice} from "@/lib/data/oscar/diagnosticsI18n";
import CorrelatedOutageCard from "./CorrelatedOutageCard";
import HistoricalBackfillBanner from "./HistoricalBackfillBanner";
import "./SubsystemDiagnosticsConsole.css";
import {
    type DiagnosticsGroupMode,
    type DiagnosticsSectionMode,
    isIndicatorOpenOnHealth,
    type SubsystemDiagnosticsConsoleProps,
} from "./diagnostics/diagnosticsShared";
import {useDiagnosticsConsoleState} from "./diagnostics/useDiagnosticsConsoleState";
import {DiagnosticsBulkActionBar} from "./diagnostics/DiagnosticsBulkActionBar";
import {DiagnosticsIndicatorList} from "./diagnostics/DiagnosticsIndicatorRow";
import {DiagnosticsServiceHistorySection} from "./diagnostics/DiagnosticsServiceHistorySection";
import {DiagnosticsDomainPanels} from "./diagnostics/DiagnosticsDomainPanels";
import {DiagnosticsTriageDialogs} from "./diagnostics/DiagnosticsTriageDialogs";

export type {
    DiagnosticsGroupMode,
    DiagnosticsSectionMode,
    SubsystemDiagnosticsConsoleProps,
};
export {isIndicatorOpenOnHealth};

export default function SubsystemDiagnosticsConsole(props: SubsystemDiagnosticsConsoleProps) {
    const {
        isAdmin = false,
        canAcknowledge = false,
        compact = false,
        sectionMode = "full",
        hideBackfillBanner = false,
        laneFilter = null,
        onClearLaneFilter,
    } = props;

    const isIssuesOnly = sectionMode === "issues";
    const state = useDiagnosticsConsoleState(props);
    const {data, t, language} = state;

    if (!data) {
        return null;
    }

    const weatherNotice = formatWeatherNotice(data.activeWeatherNotice, t, language);
    const correlatedGroups = !state.normalizedLaneFilter && (state.domain === "ALL" || state.domain === "NETWORK")
        ? (data.correlatedOutageGroups ?? [])
        : [];
    const showBackfillBanner = !hideBackfillBanner;

    return (
        <Box component="section" data-testid="diagnostics-console">
            <Paper variant="outlined" sx={{p: compact ? 1.5 : 2}}>
                <Stack spacing={2}>
                    {/* Header row */}
                    <Stack
                        direction={{xs: "column", md: "row"}}
                        spacing={1.25}
                        useFlexGap
                        sx={{
                            alignItems: {xs: "flex-start", md: "center"},
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                        }}>
                        <Stack direction="row" spacing={1} sx={{alignItems: "center"}}>
                            <BuildCircleRounded color="primary" aria-hidden="true"/>
                            <Box>
                                <Typography variant={compact ? "subtitle1" : "h6"} component="h2" sx={{fontWeight: 700}}>
                                    {t("diagConsoleTitle")}
                                </Typography>
                                <Typography variant="caption" sx={{color: "text.secondary"}}>
                                    {t("diagConsoleSubtitle", {days: data.windowDays ?? 30})}
                                </Typography>
                            </Box>
                        </Stack>

                        <Stack
                            direction="row"
                            spacing={1}
                            useFlexGap
                            sx={{alignItems: "center", flexWrap: "wrap"}}>
                            <FormControlLabel
                                control={
                                    <Switch
                                        size="small"
                                        checked={state.includeDismissed}
                                        onChange={(_e, checked) => state.setIncludeDismissed(checked)}
                                        slotProps={{input: {"aria-label": t("diagIncludeDismissedLabel")}}}
                                    />
                                }
                                label={
                                    <Typography variant="caption" sx={{color: "text.secondary"}}>
                                        {t("diagIncludeDismissedLabel")}
                                    </Typography>
                                }
                                data-testid="diagnostics-include-dismissed-toggle"
                                sx={{mr: 0.5}}
                            />

                            {state.showRefreshButton && (
                                <Button
                                    type="button"
                                    size="small"
                                    variant="text"
                                    startIcon={<RefreshRounded fontSize="small" aria-hidden="true"/>}
                                    disabled={state.isRefreshing}
                                    onClick={state.handleRefreshClick}
                                    sx={{textTransform: "none"}}
                                >
                                    {t("refresh")}
                                </Button>
                            )}

                            {!compact && (
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    startIcon={<QrCode2Rounded fontSize="small" aria-hidden="true"/>}
                                    onClick={() => state.openHandoffDialog(false)}
                                    data-testid="open-maintenance-handoff-btn"
                                    sx={{textTransform: "none"}}
                                >
                                    {t("diagHandoffOpenBtn")}
                                </Button>
                            )}

                            {isAdmin && (
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    startIcon={<PrivacyTipRounded fontSize="small" aria-hidden="true"/>}
                                    onClick={() => state.setExportDialogOpen(true)}
                                    data-testid="diagnostics-open-fleet-export-btn"
                                    sx={{textTransform: "none"}}
                                >
                                    {t("diagOpenFleetExportBtn")}
                                </Button>
                            )}
                        </Stack>
                    </Stack>

                    {/* Domain Tabs (single row with modern overflow menu, constant weight) */}
                    <OverflowTabs<DiagnosticDomain>
                        items={[
                            {
                                value: "ALL",
                                label: `${t("diagDomainAll")} (${state.domainCounts.ALL})`,
                                testId: "diagnostics-tab-ALL",
                            },
                            {
                                value: "SENSORS",
                                label: `${t("diagDomainSensors")} (${state.domainCounts.SENSORS})`,
                                testId: "diagnostics-tab-SENSORS",
                            },
                            {
                                value: "NETWORK",
                                label: `${t("diagDomainNetwork")} (${state.domainCounts.NETWORK})`,
                                testId: "diagnostics-tab-NETWORK",
                            },
                            {
                                value: "HOST",
                                label: `${t("diagDomainHost")} (${state.domainCounts.HOST})`,
                                testId: "diagnostics-tab-HOST",
                            },
                        ]}
                        value={state.domain}
                        onChange={state.handleDomainChange}
                        ariaLabel={t("diagDomainTabsAria")}
                        tablistTestId="diagnostics-domain-tabs"
                        moreButtonTestId="diagnostics-tabs-more-btn"
                        moreMenuTestId="diagnostics-tabs-more-menu"
                        moreItemTestIdPrefix="diagnostics-more-item"
                        size="compact"
                        recheckKey={`${language}-${state.domainCounts.ALL}-${state.domainCounts.SENSORS}-${state.domainCounts.NETWORK}-${state.domainCounts.HOST}`}
                    />

                    {/* Historical rollup backfill progress banner (RUNNING / PAUSED / FAILED) */}
                    {showBackfillBanner && (
                        <HistoricalBackfillBanner
                            backfill={data.backfill}
                            isAdmin={isAdmin}
                            compact={compact}
                            actionPending={state.internalHook.backfillActionPending}
                            actionError={state.internalHook.backfillActionError}
                            onControlAction={isAdmin ? state.internalHook.handleBackfillAction : undefined}
                        />
                    )}

                    {/* Active lane filter chip + Group By + Expand/Collapse all toolbar */}
                    {(Boolean(laneFilter) || state.visibleIndicators.length > 0) && (
                        <Stack
                            direction={{xs: "column", sm: "row"}}
                            spacing={1}
                            useFlexGap
                            sx={{
                                alignItems: {xs: "flex-start", sm: "center"},
                                justifyContent: "space-between",
                                flexWrap: "wrap",
                            }}>
                            <Stack direction="row" spacing={1} useFlexGap sx={{alignItems: "center", flexWrap: "wrap"}}>
                                {laneFilter && (
                                    <Chip
                                        size="small"
                                        color="primary"
                                        variant="outlined"
                                        label={t("healthFilteredToLane", {lane: laneFilter})}
                                        onDelete={onClearLaneFilter}
                                        data-testid="diagnostics-lane-filter-chip"
                                        sx={{fontWeight: 600}}
                                    />
                                )}
                                {state.visibleIndicators.length > 0 && canAcknowledge && (
                                    <Tooltip
                                        title={state.visibleExceedsCap ? t("diagBulkMaxBatchNotice", {max: MAX_BULK_ACK_BATCH_SIZE}) : ""}
                                        disableHoverListener={!state.visibleExceedsCap}
                                        disableFocusListener={!state.visibleExceedsCap}
                                        disableTouchListener={!state.visibleExceedsCap}
                                        arrow
                                    >
                                        <FormControlLabel
                                            control={
                                                <Checkbox
                                                    size="small"
                                                    checked={state.allSelectableVisibleSelected}
                                                    indeterminate={state.someVisibleSelected}
                                                    onChange={state.toggleSelectAllVisible}
                                                    sx={{p: 0.5, "@media (pointer: coarse)": {p: 1}}}
                                                    slotProps={{
                                                        input: {
                                                            ref: (el) => {
                                                                if (el) {
                                                                    el.indeterminate = state.someVisibleSelected;
                                                                }
                                                            },
                                                        },
                                                    }}
                                                />
                                            }
                                            label={
                                                <Typography variant="caption" sx={{color: "text.secondary", fontWeight: 600}}>
                                                    {state.visibleExceedsCap
                                                        ? t("diagBulkSelectAllVisibleCapped", {max: MAX_BULK_ACK_BATCH_SIZE})
                                                        : t("diagBulkSelectAllVisible")}
                                                </Typography>
                                            }
                                            data-testid="diagnostics-select-all-visible"
                                            sx={{ml: 0, mr: 0.5, minBlockSize: 28, "@media (pointer: coarse)": {minBlockSize: 44}}}
                                        />
                                    </Tooltip>
                                )}
                                {state.visibleIndicators.length > 0 && !compact && (
                                    <Stack direction="row" spacing={0.75} sx={{alignItems: "center"}}>
                                        <Typography variant="caption" sx={{color: "text.secondary", fontWeight: 600}}>
                                            {t("diagGroupByLabel")}:
                                        </Typography>
                                        <ToggleButtonGroup
                                            size="small"
                                            exclusive
                                            value={state.effectiveGroupMode}
                                            aria-label={t("diagGroupByLabel")}
                                            data-testid="diagnostics-group-mode"
                                            onChange={(_e, nextMode: DiagnosticsGroupMode | null) => {
                                                if (nextMode) {
                                                    state.setUserGroupMode(nextMode);
                                                }
                                            }}
                                        >
                                            <ToggleButton value="flat" data-testid="diagnostics-group-flat" sx={{py: 0.25, px: 1, textTransform: "none", minBlockSize: 28}}>
                                                {t("diagGroupFlat")}
                                            </ToggleButton>
                                            <ToggleButton value="by_type" data-testid="diagnostics-group-by-type" sx={{py: 0.25, px: 1, textTransform: "none", minBlockSize: 28}}>
                                                {t("diagGroupByType")}
                                            </ToggleButton>
                                            <ToggleButton value="by_lane" data-testid="diagnostics-group-by-lane" sx={{py: 0.25, px: 1, textTransform: "none", minBlockSize: 28}}>
                                                {t("diagGroupByLane")}
                                            </ToggleButton>
                                        </ToggleButtonGroup>
                                    </Stack>
                                )}
                            </Stack>

                            {state.visibleIndicators.length > 0 && (
                                <Button
                                    type="button"
                                    size="small"
                                    variant="text"
                                    aria-expanded={state.allVisibleExpanded}
                                    startIcon={
                                        state.allVisibleExpanded
                                            ? <UnfoldLessRounded fontSize="small" aria-hidden="true"/>
                                            : <UnfoldMoreRounded fontSize="small" aria-hidden="true"/>
                                    }
                                    onClick={state.handleToggleExpandAll}
                                    data-testid="diagnostics-toggle-expand-all"
                                    sx={{textTransform: "none", minBlockSize: 28, "@media (pointer: coarse)": {minBlockSize: 44}}}
                                >
                                    {state.allVisibleExpanded ? t("diagCollapseAll") : t("diagExpandAll")}
                                </Button>
                            )}
                        </Stack>
                    )}

                    {/* Informational weather context notice */}
                    {weatherNotice && (
                        <Alert
                            severity="info"
                            icon={<WaterDropRounded fontSize="small" aria-hidden="true"/>}
                            data-testid="diagnostics-weather-notice"
                        >
                            <Stack spacing={0.25}>
                                {weatherNotice.title && (
                                    <Typography variant="subtitle2" sx={{fontWeight: 700}}>
                                        {weatherNotice.title}
                                    </Typography>
                                )}
                                <Typography variant="body2">{weatherNotice.body}</Typography>
                                <Typography variant="caption" sx={{color: "text.secondary"}}>
                                    {weatherNotice.impact || t("diagWeatherSecondaryReminder")}
                                </Typography>
                            </Stack>
                        </Alert>
                    )}

                    {/* Correlated multi-lane outage group cards */}
                    {correlatedGroups.length > 0 && (
                        <CorrelatedOutageCard groups={correlatedGroups}/>
                    )}

                    {/* Bulk outcome alert + contextual sticky bulk action toolbar */}
                    <DiagnosticsBulkActionBar
                        showBulkBar={state.showBulkBar}
                        selectedCount={state.selectedCount}
                        isSelectionAtCap={state.isSelectionAtCap}
                        bulkFeedback={state.bulkFeedback}
                        onClearBulkFeedback={() => state.setBulkFeedback(null)}
                        onOpenBulkDialog={state.openBulkDialog}
                        onOpenHandoffSelected={() => state.openHandoffDialog(true)}
                        onClearSelection={state.clearSelection}
                        t={t}
                    />

                    {/* Active/filtered compact expandable DTC triage rows or uncluttered nominal state */}
                    <DiagnosticsIndicatorList
                        visibleIndicators={state.visibleIndicators}
                        groupedIndicators={state.groupedIndicators}
                        effectiveGroupMode={state.effectiveGroupMode}
                        correlatedGroupCount={correlatedGroups.length}
                        laneFilter={laneFilter}
                        onClearLaneFilter={onClearLaneFilter}
                        language={language}
                        intlLocale={state.intlLocale}
                        t={t}
                        advisorNames={state.advisorNames}
                        scopedHref={state.scopedHref}
                        isIssuesOnly={isIssuesOnly}
                        compact={compact}
                        canAcknowledge={canAcknowledge}
                        selectedIds={state.selectedIds}
                        isSelectionAtCap={state.isSelectionAtCap}
                        isIndicatorExpanded={state.isIndicatorExpanded}
                        onToggleIndicatorOpen={state.setIndicatorExpanded}
                        isGroupExpanded={state.isGroupExpanded}
                        onToggleGroupOpen={state.setGroupExpanded}
                        onToggleIndicatorSelection={state.toggleIndicatorSelection}
                        onToggleGroupSelection={state.toggleGroupSelection}
                        verificationByIndicatorId={state.verificationByIndicatorId}
                        onOpenAckDialog={state.openAckDialog}
                    />

                    {/* Recent Maintenance Service Log & Post-Maintenance Verification */}
                    {!compact && (
                        <DiagnosticsServiceHistorySection
                            visibleServiceAnnotations={state.visibleServiceAnnotations}
                            indicatorById={state.indicatorById}
                            canAcknowledge={canAcknowledge}
                            intlLocale={state.intlLocale}
                            t={t}
                            onOpenAckDialog={state.openAckDialog}
                        />
                    )}

                    {/* Fleet matrix, mobile strip, host card, rules panel, and backfill footer (full mode) */}
                    <DiagnosticsDomainPanels
                        data={data}
                        domain={state.domain}
                        isIssuesOnly={isIssuesOnly}
                        compact={compact}
                        isAdmin={isAdmin}
                        backfillActionPending={state.internalHook.backfillActionPending}
                        backfillActionError={state.internalHook.backfillActionError}
                        onBackfillControlAction={isAdmin ? state.internalHook.handleBackfillAction : undefined}
                    />
                </Stack>
            </Paper>

            {!state.isExternallyControlled && (
                <div
                    className="oscar-backfill-sr-only"
                    role="status"
                    aria-live="polite"
                    data-testid="subsystem-health-backfill-live-status"
                >
                    {state.internalHook.backfillStatusAnnouncement}
                </div>
            )}

            <div
                className="oscar-backfill-sr-only"
                role="status"
                aria-live="polite"
                data-testid="diagnostics-bulk-live-status"
            >
                {state.bulkLiveAnnouncement}
            </div>

            <DiagnosticsTriageDialogs
                t={t}
                isAdmin={isAdmin}
                canAcknowledge={canAcknowledge}
                effectiveViewKey={state.effectiveViewKey}
                ackTarget={state.ackTarget}
                ackAction={state.ackAction}
                onAckActionChange={state.setAckAction}
                ackNote={state.ackNote}
                onAckNoteChange={state.setAckNote}
                ackCreateAnnotation={state.ackCreateAnnotation}
                onAckCreateAnnotationChange={state.setAckCreateAnnotation}
                ackServiceCategory={state.ackServiceCategory}
                onAckServiceCategoryChange={state.setAckServiceCategory}
                ackSubmitting={state.ackSubmitting}
                ackError={state.ackError}
                onCloseAckDialog={state.closeAckDialog}
                onSubmitAck={state.handleAckSubmit}
                bulkDialogOpen={state.bulkDialogOpen}
                selectedIndicators={state.selectedIndicators}
                bulkAction={state.bulkAction}
                onBulkActionChange={state.setBulkAction}
                bulkNote={state.bulkNote}
                onBulkNoteChange={state.setBulkNote}
                bulkCreateAnnotation={state.bulkCreateAnnotation}
                onBulkCreateAnnotationChange={state.setBulkCreateAnnotation}
                bulkServiceCategory={state.bulkServiceCategory}
                onBulkServiceCategoryChange={state.setBulkServiceCategory}
                bulkSubmitting={state.bulkSubmitting}
                bulkError={state.bulkError}
                onCloseBulkDialog={state.closeBulkDialog}
                onSubmitBulk={state.handleBulkSubmit}
                exportDialogOpen={state.exportDialogOpen}
                onCloseExportDialog={() => state.setExportDialogOpen(false)}
                handoffDialogOpen={state.handoffDialogOpen}
                handoffDefaultSelected={state.handoffDefaultSelected}
                onCloseHandoffDialog={() => state.setHandoffDialogOpen(false)}
                onHandoffImported={state.triggerRefresh}
            />
        </Box>
    );
}
