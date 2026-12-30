"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {useContext, useEffect, useMemo, useState} from "react";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {
    acknowledgeDiagnosticIndicator,
    acknowledgeSubsystemsBatch,
    type DiagnosticAckAction,
    type DiagnosticDomain,
    type DiagnosticIndicator,
    MAX_BULK_ACK_BATCH_SIZE,
    type PostMaintenanceVerification,
    type ServiceAnnotation,
    type ServiceAnnotationCategory,
    type SubsystemDiagnosticsResponse,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {formatDtcTitle, formatTargetLabel} from "@/lib/data/oscar/diagnosticsI18n";
import {dispatchTrainingInteraction} from "@/lib/data/oscar/training/interactions";
import {useSubsystemDiagnostics} from "../useSubsystemDiagnostics";
import {
    type DiagnosticsGroupMode,
    type DiagnosticsIndicatorGroup,
    highestSeverity,
    isIndicatorOpenOnHealth,
    SEVERITY_RANK,
    type SubsystemDiagnosticsConsoleProps,
} from "./diagnosticsShared";

export function useDiagnosticsConsoleState({
    initialData,
    controlledData,
    onControlledDataChange,
    includeDismissed: controlledIncludeDismissed,
    onIncludeDismissedChange,
    onRequestRefresh,
    externalRefreshing = false,
    enabled = true,
    isAdmin = false,
    canAcknowledge = false,
    activeViewKey: propViewKey,
    laneFilter = null,
}: SubsystemDiagnosticsConsoleProps) {
    const {language, t} = useLanguage();
    const intlLocale = getIntlLocale(language);
    const dataSourceCtx = useContext(DataSourceContext);
    const effectiveViewKey = propViewKey !== undefined ? propViewKey : (dataSourceCtx?.activeViewKey ?? null);
    const scopedHref = dataSourceCtx?.scopedHref ?? ((path: string) => path);

    const isExternallyControlled = controlledData !== undefined;

    const [domain, setDomain] = useState<DiagnosticDomain>("ALL");
    const [localIncludeDismissed, setLocalIncludeDismissed] = useState(false);
    const includeDismissed = controlledIncludeDismissed !== undefined
        ? controlledIncludeDismissed
        : localIncludeDismissed;
    const setIncludeDismissed = (checked: boolean) => {
        if (onIncludeDismissedChange) {
            onIncludeDismissedChange(checked);
        } else {
            setLocalIncludeDismissed(checked);
        }
    };

    const [exportDialogOpen, setExportDialogOpen] = useState(false);
    const [handoffDialogOpen, setHandoffDialogOpen] = useState(false);
    const [handoffDefaultSelected, setHandoffDefaultSelected] = useState(false);

    const openHandoffDialog = (defaultSelected: boolean) => {
        setHandoffDefaultSelected(defaultSelected);
        setHandoffDialogOpen(true);
        dispatchTrainingInteraction({type: "health-triage-action"});
    };

    // Grouping & disclosure state for compact triage rows
    const [userGroupMode, setUserGroupMode] = useState<DiagnosticsGroupMode | null>(null);
    const [openIndicatorOverrides, setOpenIndicatorOverrides] = useState<Record<string, boolean>>({});
    const [openGroupOverrides, setOpenGroupOverrides] = useState<Record<string, boolean>>({});

    // Bulk selection & confirmation dialog state (operator/admin RBAC only)
    const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
    const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
    const [bulkAction, setBulkAction] = useState<DiagnosticAckAction>("DEFER_FOR_MAINTENANCE");
    const [bulkNote, setBulkNote] = useState("");
    const [bulkCreateAnnotation, setBulkCreateAnnotation] = useState(false);
    const [bulkServiceCategory, setBulkServiceCategory] = useState<ServiceAnnotationCategory>("CALIBRATION");
    const [bulkSubmitting, setBulkSubmitting] = useState(false);
    const [bulkError, setBulkError] = useState<string | null>(null);
    const [bulkFeedback, setBulkFeedback] = useState<{severity: "success" | "warning"; message: string} | null>(null);
    const [bulkLiveAnnouncement, setBulkLiveAnnouncement] = useState("");

    // Acknowledge / Snooze / Resolve dialog state
    const [ackTarget, setAckTarget] = useState<DiagnosticIndicator | null>(null);
    const [ackAction, setAckAction] = useState<DiagnosticAckAction>("SNOOZE_7D");
    const [ackNote, setAckNote] = useState("");
    const [ackCreateAnnotation, setAckCreateAnnotation] = useState(false);
    const [ackServiceCategory, setAckServiceCategory] = useState<ServiceAnnotationCategory>("CALIBRATION");
    const [ackSubmitting, setAckSubmitting] = useState(false);
    const [ackError, setAckError] = useState<string | null>(null);

    const internalHook = useSubsystemDiagnostics({
        enabled: !isExternallyControlled && enabled,
        domain: "ALL",
        view: effectiveViewKey,
        includeDismissed,
        windowDays: 30,
        isAdmin,
        initialData: isExternallyControlled ? controlledData : initialData,
    });

    const data = isExternallyControlled ? controlledData : internalHook.data;
    const isRefreshing = isExternallyControlled ? externalRefreshing : internalHook.isRefreshing;
    const hasControlledInitial = initialData !== undefined;

    const applyDataUpdate = (updater: (prev: SubsystemDiagnosticsResponse) => SubsystemDiagnosticsResponse) => {
        if (isExternallyControlled) {
            if (controlledData && onControlledDataChange) {
                onControlledDataChange(updater(controlledData));
            }
            return;
        }
        internalHook.setData((prev) => (prev ? updater(prev) : prev));
    };

    const advisorNames = useMemo(() => {
        const map = new Map<string, string>();
        for (const adv of data?.advisors ?? []) {
            map.set(adv.advisorId, adv.displayName);
        }
        return map;
    }, [data?.advisors]);

    const allIndicators = useMemo(() => data?.indicators ?? [], [data?.indicators]);

    const normalizedLaneFilter = laneFilter?.trim().toLowerCase() ?? "";

    const laneScopedIndicators = useMemo(() => {
        if (!normalizedLaneFilter) {
            return allIndicators;
        }
        return allIndicators.filter((ind) => {
            const label = String(ind.targetLabel ?? "").trim().toLowerCase();
            const uid = String(ind.targetUid ?? "").trim().toLowerCase();
            return label === normalizedLaneFilter || uid === normalizedLaneFilter;
        });
    }, [allIndicators, normalizedLaneFilter]);

    const visibleIndicators = useMemo(() => {
        return laneScopedIndicators.filter((ind) => {
            if (!includeDismissed && !isIndicatorOpenOnHealth(ind.state)) {
                return false;
            }
            if (domain !== "ALL" && String(ind.domain).toUpperCase() !== domain) {
                return false;
            }
            return true;
        });
    }, [domain, includeDismissed, laneScopedIndicators]);

    const domainCounts = useMemo(() => {
        const openList = laneScopedIndicators.filter((ind) => includeDismissed || isIndicatorOpenOnHealth(ind.state));
        return {
            ALL: openList.length,
            SENSORS: openList.filter((i) => String(i.domain).toUpperCase() === "SENSORS").length,
            NETWORK: openList.filter((i) => String(i.domain).toUpperCase() === "NETWORK").length,
            HOST: openList.filter((i) => String(i.domain).toUpperCase() === "HOST").length,
        };
    }, [includeDismissed, laneScopedIndicators]);

    // Auto-default to "By Issue Type" when >= 6 indicators share a DTC code, otherwise "Flat".
    const autoGroupMode: DiagnosticsGroupMode = useMemo(() => {
        if (visibleIndicators.length < 6) {
            return "flat";
        }
        const uniqueCodes = new Set(visibleIndicators.map((ind) => ind.dtcCode));
        return uniqueCodes.size < visibleIndicators.length ? "by_type" : "flat";
    }, [visibleIndicators]);

    const effectiveGroupMode: DiagnosticsGroupMode = userGroupMode ?? autoGroupMode;

    const groupedIndicators = useMemo<DiagnosticsIndicatorGroup[]>(() => {
        if (effectiveGroupMode === "flat") {
            return [];
        }
        const map = new Map<string, DiagnosticsIndicatorGroup>();
        for (const ind of visibleIndicators) {
            const key = effectiveGroupMode === "by_type" ? ind.dtcCode : (ind.targetLabel || ind.targetUid);
            const label = effectiveGroupMode === "by_type"
                ? formatDtcTitle(ind.dtcCode, t)
                : formatTargetLabel(ind.targetUid, ind.targetLabel, t);
            let bucket = map.get(key);
            if (!bucket) {
                bucket = {key, label, items: []};
                map.set(key, bucket);
            }
            bucket.items.push(ind);
        }
        return Array.from(map.values()).sort((a, b) => {
            const sevDiff = (SEVERITY_RANK[highestSeverity(b.items)] ?? 0) - (SEVERITY_RANK[highestSeverity(a.items)] ?? 0);
            if (sevDiff !== 0) return sevDiff;
            if (b.items.length !== a.items.length) return b.items.length - a.items.length;
            return a.label.localeCompare(b.label, intlLocale, {numeric: true});
        });
    }, [effectiveGroupMode, intlLocale, t, visibleIndicators]);

    const visibleIndicatorIdSet = useMemo(
        () => new Set(visibleIndicators.map((ind) => ind.indicatorId)),
        [visibleIndicators],
    );

    const selectedIndicators = useMemo(
        () => visibleIndicators.filter((ind) => selectedIds.has(ind.indicatorId)),
        [visibleIndicators, selectedIds],
    );

    const selectableVisibleIds = useMemo(
        () => visibleIndicators.slice(0, MAX_BULK_ACK_BATCH_SIZE).map((ind) => ind.indicatorId),
        [visibleIndicators],
    );

    const selectedCount = selectedIndicators.length;
    const isSelectionAtCap = selectedCount >= MAX_BULK_ACK_BATCH_SIZE;
    const visibleExceedsCap = visibleIndicators.length > MAX_BULK_ACK_BATCH_SIZE;
    const allSelectableVisibleSelected =
        selectableVisibleIds.length > 0 && selectedCount >= selectableVisibleIds.length;
    const someVisibleSelected = selectedCount > 0 && !allSelectableVisibleSelected;
    const showBulkBar = Boolean(data) && canAcknowledge && selectedCount > 0;

    // Auto-prune any selected IDs that disappear after live refresh, filter change, or single-row update
    useEffect(() => {
        setSelectedIds((prev) => {
            if (prev.size === 0) return prev;
            let changed = false;
            const next = new Set<string>();
            for (const id of prev) {
                if (visibleIndicatorIdSet.has(id)) {
                    next.add(id);
                } else {
                    changed = true;
                }
            }
            return changed ? next : prev;
        });
    }, [visibleIndicatorIdSet]);

    // Clear selection and close bulk dialog if operator/admin permission is revoked
    useEffect(() => {
        if (!canAcknowledge) {
            setSelectedIds((prev) => (prev.size > 0 ? new Set() : prev));
            setBulkDialogOpen(false);
        }
    }, [canAcknowledge]);

    const defaultRowExpanded = visibleIndicators.length <= 3;

    const isIndicatorExpanded = (indicatorId: string): boolean =>
        indicatorId in openIndicatorOverrides
            ? openIndicatorOverrides[indicatorId]
            : defaultRowExpanded;

    const setIndicatorExpanded = (indicatorId: string, nextOpen: boolean) => {
        setOpenIndicatorOverrides((prev) => ({
            ...prev,
            [indicatorId]: nextOpen,
        }));
    };

    const isGroupExpanded = (groupKey: string): boolean =>
        groupKey in openGroupOverrides
            ? openGroupOverrides[groupKey]
            : true;

    const setGroupExpanded = (groupKey: string, nextOpen: boolean) => {
        setOpenGroupOverrides((prev) => ({
            ...prev,
            [groupKey]: nextOpen,
        }));
    };

    const allGroupsOpen = effectiveGroupMode === "flat"
        || groupedIndicators.every((group) => isGroupExpanded(group.key));
    const allVisibleExpanded = visibleIndicators.length > 0
        && allGroupsOpen
        && visibleIndicators.every((ind) => isIndicatorExpanded(ind.indicatorId));

    const handleToggleExpandAll = () => {
        const nextOpen = !allVisibleExpanded;
        setOpenIndicatorOverrides((prev) => {
            const next = {...prev};
            for (const ind of visibleIndicators) {
                next[ind.indicatorId] = nextOpen;
            }
            return next;
        });
        if (effectiveGroupMode !== "flat") {
            setOpenGroupOverrides((prev) => {
                const next = {...prev};
                for (const group of groupedIndicators) {
                    next[group.key] = true;
                }
                return next;
            });
        }
    };

    const {verificationByIndicatorId, indicatorById} = useMemo(() => {
        const verMap = new Map<string, PostMaintenanceVerification>();
        const indMap = new Map<string, DiagnosticIndicator>();
        for (const ind of data?.indicators ?? []) {
            indMap.set(ind.indicatorId, ind);
        }
        for (const ann of data?.serviceAnnotations ?? []) {
            if (!ann?.verification || !Array.isArray(ann.linkedIndicatorIds)) {
                continue;
            }
            for (const indId of ann.linkedIndicatorIds) {
                if (!verMap.has(indId)) {
                    verMap.set(indId, ann.verification);
                }
            }
        }
        return {verificationByIndicatorId: verMap, indicatorById: indMap};
    }, [data?.indicators, data?.serviceAnnotations]);

    const visibleServiceAnnotations: ServiceAnnotation[] = useMemo(() => {
        return (data?.serviceAnnotations ?? []).filter((ann) => {
            if (!laneFilter) {
                return true;
            }
            const normalizedFilter = laneFilter.trim().toLowerCase();
            return (
                String(ann.targetLabel ?? "").trim().toLowerCase() === normalizedFilter
                || String(ann.targetUid ?? "").trim().toLowerCase() === normalizedFilter
            );
        });
    }, [data?.serviceAnnotations, laneFilter]);

    const openAckDialog = (
        indicator: DiagnosticIndicator,
        overrideAction?: DiagnosticAckAction,
        overrideNote?: string,
    ) => {
        setAckTarget(indicator);
        setAckAction(
            overrideAction
            ?? (indicator.state === "ACTIVE"
                ? "SNOOZE_7D"
                : indicator.state === "DEFERRED_MAINTENANCE"
                    ? "RESOLVE"
                    : "REOPEN"),
        );
        setAckNote(overrideNote ?? indicator.ack?.note ?? "");
        setAckCreateAnnotation(false);
        setAckServiceCategory("CALIBRATION");
        setAckError(null);
    };

    const closeAckDialog = () => {
        if (ackSubmitting) return;
        setAckTarget(null);
        setAckError(null);
    };

    const toggleIndicatorSelection = (indicatorId: string) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(indicatorId)) {
                next.delete(indicatorId);
            } else if (next.size < MAX_BULK_ACK_BATCH_SIZE) {
                next.add(indicatorId);
            }
            return next;
        });
    };

    const toggleGroupSelection = (groupItems: DiagnosticIndicator[]) => {
        const groupIds = groupItems.map((item) => item.indicatorId);
        setSelectedIds((prev) => {
            const selectedInGroup = groupIds.filter((id) => prev.has(id)).length;
            const allSelected = groupIds.length > 0 && selectedInGroup === groupIds.length;
            const shouldDeselect = allSelected || (selectedInGroup > 0 && prev.size >= MAX_BULK_ACK_BATCH_SIZE);
            const next = new Set(prev);
            if (shouldDeselect) {
                for (const id of groupIds) {
                    next.delete(id);
                }
            } else {
                for (const id of groupIds) {
                    if (next.size >= MAX_BULK_ACK_BATCH_SIZE) break;
                    next.add(id);
                }
            }
            return next;
        });
    };

    const toggleSelectAllVisible = () => {
        if (allSelectableVisibleSelected) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(selectableVisibleIds));
        }
    };

    const clearSelection = () => {
        setSelectedIds(new Set());
    };

    const openBulkDialog = (initialAction: DiagnosticAckAction) => {
        if (selectedIndicators.length === 0) return;
        setBulkAction(initialAction);
        setBulkNote("");
        setBulkCreateAnnotation(false);
        setBulkServiceCategory("CALIBRATION");
        setBulkError(null);
        setBulkDialogOpen(true);
    };

    const closeBulkDialog = () => {
        if (bulkSubmitting) return;
        setBulkDialogOpen(false);
        setBulkError(null);
    };

    const triggerRefresh = () => {
        if (isExternallyControlled) {
            void onRequestRefresh?.();
        } else if (!hasControlledInitial) {
            void internalHook.refresh();
        }
    };

    const handleBulkSubmit = async () => {
        const targetIds = selectedIndicators
            .map((ind) => ind.indicatorId)
            .slice(0, MAX_BULK_ACK_BATCH_SIZE);
        if (targetIds.length === 0) return;
        setBulkSubmitting(true);
        setBulkError(null);
        try {
            const result = await acknowledgeSubsystemsBatch({
                indicatorIds: targetIds,
                action: bulkAction,
                note: bulkNote.trim() || undefined,
                createServiceAnnotation: bulkCreateAnnotation,
                serviceCategory: bulkCreateAnnotation ? bulkServiceCategory : undefined,
            });
            applyDataUpdate((prev) => {
                const byId = new Map(result.indicators.map((ind) => [ind.indicatorId, ind]));
                const notFoundSet = new Set(result.notFoundIds ?? []);
                const updatedIndicators = prev.indicators
                    .filter((ind) => !notFoundSet.has(ind.indicatorId))
                    .map((ind) => byId.get(ind.indicatorId) ?? ind);
                const existingAnnIds = new Set((prev.serviceAnnotations ?? []).map((a) => a.annotationId));
                const newAnnotations = (result.serviceAnnotations ?? []).filter((a) => !existingAnnIds.has(a.annotationId));
                const updatedAnnotations = newAnnotations.length > 0
                    ? [...newAnnotations, ...(prev.serviceAnnotations ?? [])]
                    : prev.serviceAnnotations;
                return {
                    ...prev,
                    indicators: updatedIndicators,
                    serviceAnnotations: updatedAnnotations,
                };
            });
            setSelectedIds(new Set());
            setBulkDialogOpen(false);
            dispatchTrainingInteraction({type: "health-triage-action"});
            const summaryMessage = result.notFoundCount > 0
                ? t("diagBulkFeedbackPartial", {
                    updated: result.updatedCount,
                    requested: result.requestedCount,
                    notFound: result.notFoundCount,
                })
                : t("diagBulkFeedbackSuccess", {
                    updated: result.updatedCount,
                    requested: result.requestedCount,
                });
            setBulkFeedback({
                severity: result.notFoundCount > 0 ? "warning" : "success",
                message: summaryMessage,
            });
            setBulkLiveAnnouncement(summaryMessage);
            triggerRefresh();
        } catch (err) {
            setBulkError(err instanceof Error ? err.message : t("diagBulkSubmitFailed"));
        } finally {
            setBulkSubmitting(false);
        }
    };

    const handleAckSubmit = async () => {
        if (!ackTarget) return;
        setAckSubmitting(true);
        setAckError(null);
        try {
            const result = await acknowledgeDiagnosticIndicator(ackTarget.indicatorId, {
                action: ackAction,
                note: ackNote.trim() || undefined,
                createServiceAnnotation: ackCreateAnnotation,
                serviceCategory: ackCreateAnnotation ? ackServiceCategory : undefined,
            });
            applyDataUpdate((prev) => {
                const updatedIndicators = prev.indicators.map((ind) =>
                    ind.indicatorId === ackTarget.indicatorId ? result.indicator : ind,
                );
                const updatedAnnotations = result.serviceAnnotation
                    ? [result.serviceAnnotation, ...(prev.serviceAnnotations ?? [])]
                    : prev.serviceAnnotations;
                return {
                    ...prev,
                    indicators: updatedIndicators,
                    serviceAnnotations: updatedAnnotations,
                };
            });
            setAckTarget(null);
            dispatchTrainingInteraction({type: "health-triage-action"});
        } catch (err) {
            setAckError(err instanceof Error ? err.message : t("diagAckSubmitFailed"));
        } finally {
            setAckSubmitting(false);
        }
    };

    const showRefreshButton = isExternallyControlled ? Boolean(onRequestRefresh) : !hasControlledInitial;
    const handleRefreshClick = () => {
        if (isExternallyControlled) {
            void onRequestRefresh?.();
        } else {
            void internalHook.refresh();
        }
    };

    const handleDomainChange = (val: DiagnosticDomain) => {
        setDomain(val);
        setSelectedIds(new Set());
    };

    return {
        language,
        t,
        intlLocale,
        effectiveViewKey,
        scopedHref,
        isExternallyControlled,
        data,
        isRefreshing,
        internalHook,
        domain,
        handleDomainChange,
        includeDismissed,
        setIncludeDismissed,
        exportDialogOpen,
        setExportDialogOpen,
        handoffDialogOpen,
        setHandoffDialogOpen,
        handoffDefaultSelected,
        openHandoffDialog,
        effectiveGroupMode,
        setUserGroupMode,
        advisorNames,
        normalizedLaneFilter,
        visibleIndicators,
        domainCounts,
        groupedIndicators,
        selectedIds,
        selectedIndicators,
        selectedCount,
        isSelectionAtCap,
        visibleExceedsCap,
        allSelectableVisibleSelected,
        someVisibleSelected,
        showBulkBar,
        isIndicatorExpanded,
        setIndicatorExpanded,
        isGroupExpanded,
        setGroupExpanded,
        allVisibleExpanded,
        handleToggleExpandAll,
        verificationByIndicatorId,
        indicatorById,
        visibleServiceAnnotations,
        openAckDialog,
        closeAckDialog,
        ackTarget,
        ackAction,
        setAckAction,
        ackNote,
        setAckNote,
        ackCreateAnnotation,
        setAckCreateAnnotation,
        ackServiceCategory,
        setAckServiceCategory,
        ackSubmitting,
        ackError,
        handleAckSubmit,
        toggleIndicatorSelection,
        toggleGroupSelection,
        toggleSelectAllVisible,
        clearSelection,
        openBulkDialog,
        closeBulkDialog,
        bulkDialogOpen,
        bulkAction,
        setBulkAction,
        bulkNote,
        setBulkNote,
        bulkCreateAnnotation,
        setBulkCreateAnnotation,
        bulkServiceCategory,
        setBulkServiceCategory,
        bulkSubmitting,
        bulkError,
        bulkFeedback,
        setBulkFeedback,
        bulkLiveAnnouncement,
        handleBulkSubmit,
        showRefreshButton,
        handleRefreshClick,
        triggerRefresh,
    };
}
