"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from "react";
import {
    Box,
    Button,
    Checkbox,
    Chip,
    Divider,
    Stack,
    Tooltip,
    Typography,
    useTheme,
} from "@mui/material";
import BuildCircleRounded from "@mui/icons-material/BuildCircleRounded";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import ErrorRounded from "@mui/icons-material/ErrorRounded";
import ExtensionRounded from "@mui/icons-material/ExtensionRounded";
import InfoRounded from "@mui/icons-material/InfoRounded";
import OpenInNewRounded from "@mui/icons-material/OpenInNewRounded";
import TuneRounded from "@mui/icons-material/TuneRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import {
    type DiagnosticAckAction,
    type DiagnosticIndicator,
    type DiagnosticSeverity,
    type PostMaintenanceVerification,
    sanitizeTargetForTestId,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {
    classifyDiagnosticTarget,
    formatAckAction,
    formatAdvisorName,
    formatDiagnosticTimestamp,
    formatDtcTitle,
    formatEquipmentFamily,
    formatObservedTelemetry,
    formatReferenceTag,
    formatTargetLabel,
    resolveLocalizedGuidance,
} from "@/lib/data/oscar/diagnosticsI18n";
import PostMaintenanceVerificationPanel, {PostMaintenanceVerificationChip} from "../PostMaintenanceVerificationBadge";
import {IndicatorComparisonSparkline, MiniSummarySparkline} from "./DiagnosticsSparklines";
import {
    buildDrilldownHref,
    type DiagnosticsGroupMode,
    type DiagnosticsIndicatorGroup,
    type DiagnosticsTranslateFn,
    formatIndicatorStateLabel,
    getSeverityStyleMeta,
    highestSeverity,
} from "./diagnosticsShared";

function renderSeverityIcon(sev: DiagnosticSeverity) {
    switch (sev) {
        case "CRITICAL":
            return <ErrorRounded fontSize="small" aria-hidden="true"/>;
        case "MAINTENANCE":
            return <WarningAmberRounded fontSize="small" aria-hidden="true"/>;
        default:
            return <InfoRounded fontSize="small" aria-hidden="true"/>;
    }
}

export interface DiagnosticsIndicatorRowProps {
    indicator: DiagnosticIndicator;
    language: string;
    intlLocale: string;
    t: DiagnosticsTranslateFn;
    advisorNames: Map<string, string>;
    scopedHref: (path: string) => string;
    isIssuesOnly: boolean;
    compact: boolean;
    canAcknowledge: boolean;
    isOpen: boolean;
    onToggleOpen: (indicatorId: string, nextOpen: boolean) => void;
    isSelected: boolean;
    disableSelect: boolean;
    onToggleSelection: (indicatorId: string) => void;
    verification: PostMaintenanceVerification | null;
    onOpenAckDialog: (
        indicator: DiagnosticIndicator,
        overrideAction?: DiagnosticAckAction,
        overrideNote?: string,
    ) => void;
}

export function DiagnosticsIndicatorRow({
    indicator: ind,
    language,
    intlLocale,
    t,
    advisorNames,
    scopedHref,
    isIssuesOnly,
    compact,
    canAcknowledge,
    isOpen,
    onToggleOpen,
    isSelected,
    disableSelect,
    onToggleSelection,
    verification,
    onOpenAckDialog,
}: DiagnosticsIndicatorRowProps) {
    const theme = useTheme();
    const sev = getSeverityStyleMeta(ind.severity, t, theme);
    const sevIcon = renderSeverityIcon(ind.severity);
    const targetSlug = sanitizeTargetForTestId(ind.targetLabel || ind.targetUid);
    const issueTitle = formatDtcTitle(ind.dtcCode, t);
    const displayTarget = formatTargetLabel(ind.targetUid, ind.targetLabel, t);
    const observedText = formatObservedTelemetry(ind, t, language);
    const guidance = resolveLocalizedGuidance(ind, t, language);
    const equipmentLabel = formatEquipmentFamily(ind.equipmentFamily, t);
    const advisorLabel = ind.advisorId
        ? formatAdvisorName(ind.advisorId, advisorNames.get(ind.advisorId), t)
        : null;
    const targetDest = classifyDiagnosticTarget(ind);
    const isLaneScopedTarget = targetDest === "lane" && Boolean(ind.targetLabel);
    const laneFallbackLabel = !ind.drilldownLinks && isLaneScopedTarget
        ? ind.targetLabel
        : undefined;
    const laneHref = isLaneScopedTarget
        ? buildDrilldownHref(scopedHref, ind.drilldownLinks?.laneView, laneFallbackLabel)
        : null;
    const eventLogHref = isLaneScopedTarget
        ? buildDrilldownHref(scopedHref, ind.drilldownLinks?.eventLog)
        : null;
    const nonLaneHref = !isLaneScopedTarget && isIssuesOnly
        ? (targetDest === "infrastructure"
            ? scopedHref("/health?tab=infrastructure")
            : targetDest === "fleet"
                ? scopedHref("/health?tab=fleet")
                : null)
        : null;
    const nonLaneLabel = targetDest === "infrastructure"
        ? t("diagLinkHostAndPower")
        : targetDest === "fleet"
            ? t("diagLinkFleetAndMobile")
            : null;
    const trimmedRuleId = ind.ruleId?.trim() || "";
    const trimmedRuleVersion = ind.ruleVersion?.trim() || "";
    const ruleTagText = trimmedRuleId
        ? (trimmedRuleVersion ? `${trimmedRuleId}@${trimmedRuleVersion}` : trimmedRuleId)
        : null;

    const isActive = ind.state === "ACTIVE";
    const isDeferred = ind.state === "DEFERRED_MAINTENANCE";
    const canReopenFromVerification = Boolean(
        canAcknowledge && (ind.state === "RESOLVED" || ind.state === "DEFERRED_MAINTENANCE"),
    );

    const surfaceBg = isDeferred
        ? (theme.palette.mode === "dark" ? "rgba(41, 182, 246, 0.06)" : "rgba(2, 136, 209, 0.03)")
        : theme.palette.background.paper;
    const accentColor = isDeferred
        ? theme.palette.info.main
        : isActive
            ? sev.accentCss
            : theme.palette.divider;

    return (
        <details
            open={isOpen}
            onToggle={(event) => {
                if (event.target !== event.currentTarget) return;
                onToggleOpen(ind.indicatorId, event.currentTarget.open);
            }}
            className="oscar-dtc-details"
            data-selected={isSelected ? "true" : undefined}
            data-testid={`dtc-card-${ind.dtcCode}-${targetSlug}`}
            style={{
                "--dtc-border-color": isActive ? sev.accentCss : theme.palette.divider,
                "--dtc-accent-color": accentColor,
                "--dtc-divider-color": theme.palette.divider,
                "--dtc-surface-bg": surfaceBg,
                "--dtc-focus-color": theme.palette.primary.main,
                opacity: isActive ? 1 : isDeferred ? 0.94 : 0.84,
            } as React.CSSProperties}
        >
            <summary className="oscar-dtc-summary">
                {canAcknowledge && (
                    <Checkbox
                        size="small"
                        checked={isSelected}
                        disabled={disableSelect}
                        onClick={(event) => {
                            event.stopPropagation();
                        }}
                        onKeyDown={(event) => {
                            if (event.key === " " || event.key === "Enter") {
                                event.stopPropagation();
                            }
                        }}
                        onKeyUp={(event) => {
                            if (event.key === " ") {
                                event.stopPropagation();
                            }
                        }}
                        onChange={() => onToggleSelection(ind.indicatorId)}
                        data-testid={`dtc-select-${ind.dtcCode}-${targetSlug}`}
                        sx={{
                            p: 0.25,
                            flexShrink: 0,
                            "@media (pointer: coarse)": {
                                p: 1,
                            },
                        }}
                        slotProps={{
                            input: {
                                "aria-label": t("diagBulkSelectRowAria", {
                                    code: issueTitle,
                                    target: displayTarget,
                                }),
                            },
                        }}
                    />
                )}
                <Stack
                    direction="row"
                    spacing={0.85}
                    useFlexGap
                    sx={{
                        alignItems: "center",
                        flexWrap: "wrap",
                        flex: 1,
                        minInlineSize: 0,
                    }}>
                    <Chip
                        size="small"
                        color={sev.color}
                        variant={isActive ? "filled" : "outlined"}
                        icon={sevIcon}
                        label={sev.label}
                        sx={{fontWeight: 700, flexShrink: 0}}
                    />
                    <Typography
                        variant="subtitle2"
                        component="span"
                        sx={{
                            fontWeight: 700,
                            whiteSpace: "nowrap",
                            flexShrink: 0,
                        }}>
                        {displayTarget}
                    </Typography>
                    <Typography
                        variant="subtitle2"
                        component="span"
                        data-testid="dtc-issue-title"
                        sx={{
                            fontWeight: 700,
                            flexShrink: 0,
                        }}>
                        {`· ${issueTitle}`}
                    </Typography>
                    {!isActive && (
                        <Chip
                            size="small"
                            color={isDeferred ? "info" : "default"}
                            variant={isDeferred ? "outlined" : "filled"}
                            icon={isDeferred ? <BuildCircleRounded fontSize="small" aria-hidden="true"/> : undefined}
                            label={formatIndicatorStateLabel(ind.state, t)}
                            data-testid={isDeferred ? "dtc-state-deferred-maintenance" : undefined}
                            sx={isDeferred ? {fontWeight: 600, flexShrink: 0} : {flexShrink: 0}}
                        />
                    )}
                    {verification && (
                        <PostMaintenanceVerificationChip verification={verification}/>
                    )}
                    <Typography
                        variant="body2"
                        component="span"
                        sx={{
                            color: "text.secondary",
                            flex: "1 1 220px",
                            minInlineSize: 0,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                        }}>
                        {observedText}
                    </Typography>
                </Stack>

                <Stack
                    direction="row"
                    spacing={1}
                    sx={{
                        alignItems: "center",
                        flexShrink: 0,
                    }}>
                    {ind.sparkline && !isOpen && (
                        <MiniSummarySparkline sparkline={ind.sparkline}/>
                    )}
                    {canAcknowledge && (
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            startIcon={<TuneRounded fontSize="small" aria-hidden="true"/>}
                            onClick={(event) => {
                                event.preventDefault();
                                event.stopPropagation();
                                onOpenAckDialog(ind);
                            }}
                            onKeyDown={(event) => {
                                if (event.key === "Enter" || event.key === " ") {
                                    event.stopPropagation();
                                }
                            }}
                            data-testid="dtc-acknowledge-btn"
                            aria-label={`${t("diagAcknowledgeActionBtn")} — ${issueTitle} ${displayTarget}`}
                            sx={{
                                textTransform: "none",
                                whiteSpace: "nowrap",
                                minBlockSize: "28px",
                                minInlineSize: "28px",
                                py: 0.25,
                                px: 1,
                                "@media (pointer: coarse)": {
                                    minBlockSize: "44px",
                                },
                            }}
                        >
                            {t("diagAcknowledgeActionBtn")}
                        </Button>
                    )}
                </Stack>
            </summary>

            <div className="oscar-dtc-body">
                <Stack spacing={1.25}>
                    {/* Metadata, advisor/family chips, and full comparison sparkline */}
                    <Stack
                        direction={{xs: "column", md: "row"}}
                        spacing={1.25}
                        sx={{
                            justifyContent: "space-between",
                            alignItems: {xs: "flex-start", md: "flex-start"},
                        }}>
                        <Stack spacing={0.75} sx={{minInlineSize: 0, flexGrow: 1}}>
                            <Stack
                                direction="row"
                                spacing={0.75}
                                useFlexGap
                                sx={{
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                }}>
                                {equipmentLabel && (
                                    <Chip
                                        size="small"
                                        variant="outlined"
                                        label={equipmentLabel}
                                        data-testid="dtc-equipment-family"
                                    />
                                )}
                                {advisorLabel && (
                                    <Chip
                                        size="small"
                                        variant="outlined"
                                        color="primary"
                                        icon={<ExtensionRounded fontSize="small" aria-hidden="true"/>}
                                        label={advisorLabel}
                                        data-testid={`dtc-advisor-${ind.advisorId}`}
                                    />
                                )}
                            </Stack>

                            <Typography variant="caption" sx={{
                                color: "text.secondary",
                            }}>
                                {t("diagIndicatorMetaLine", {
                                    count: ind.occurrenceCount,
                                    days: ind.windowDays,
                                    first: formatDiagnosticTimestamp(ind.firstSeenAt, intlLocale),
                                    last: formatDiagnosticTimestamp(ind.lastSeenAt, intlLocale),
                                })}
                            </Typography>
                        </Stack>

                        {ind.sparkline && (
                            <IndicatorComparisonSparkline
                                sparkline={ind.sparkline}
                                targetLabel={ind.targetLabel}
                                laneLegend={displayTarget}
                                medianLegend={t("diagSiteMedianLabel")}
                                ariaLabel={t("diagSparklineAria", {
                                    target: displayTarget,
                                    code: issueTitle,
                                })}
                            />
                        )}
                    </Stack>

                    <Divider/>

                    {/* Evidence-First Structured Copy */}
                    <Stack spacing={1}>
                        <Box>
                            <Typography
                                variant="caption"
                                sx={{
                                    color: "text.secondary",
                                    fontWeight: 700,
                                    display: "block",
                                }}>
                                {t("diagObservedTelemetryHeading")}
                            </Typography>
                            <Typography variant="body2" data-testid="dtc-observed-telemetry">
                                {observedText}
                            </Typography>
                        </Box>

                        <Box>
                            <Typography
                                variant="caption"
                                sx={{
                                    color: "text.secondary",
                                    fontWeight: 700,
                                    display: "block",
                                }}>
                                {t("diagOperatorImpactHeading")}
                            </Typography>
                            <Typography variant="body2" data-testid="dtc-operator-impact">
                                {guidance.operatorImpact}
                            </Typography>
                        </Box>

                        {!compact && (
                            <Box
                                sx={{
                                    display: "grid",
                                    gridTemplateColumns: {xs: "1fr", md: "1fr 1fr"},
                                    gap: 1.5,
                                }}
                            >
                                {guidance.possibleCauses.length > 0 && (
                                    <Box>
                                        <Typography
                                            variant="caption"
                                            sx={{
                                                color: "text.secondary",
                                                fontWeight: 700,
                                                display: "block",
                                            }}>
                                            {t("diagPossibleCausesHeading")}
                                        </Typography>
                                        <Box component="ul" sx={{m: 0, mt: 0.5, pl: 2.25, typography: "body2"}} data-testid="dtc-possible-causes">
                                            {guidance.possibleCauses.map((cause, idx) => (
                                                <li key={idx}>{cause}</li>
                                            ))}
                                        </Box>
                                    </Box>
                                )}

                                {guidance.recommendedChecks.length > 0 && (
                                    <Box>
                                        <Typography
                                            variant="caption"
                                            sx={{
                                                color: "text.secondary",
                                                fontWeight: 700,
                                                display: "block",
                                            }}>
                                            {t("diagRecommendedChecksHeading")}
                                        </Typography>
                                        <Box component="ol" sx={{m: 0, mt: 0.5, pl: 2.25, typography: "body2"}} data-testid="dtc-recommended-checks">
                                            {guidance.recommendedChecks.map((check, idx) => (
                                                <li key={idx}>{check}</li>
                                            ))}
                                        </Box>
                                    </Box>
                                )}
                            </Box>
                        )}

                        {!compact && (guidance.reachbackNotes || (ind.referenceTags && ind.referenceTags.length > 0)) && (
                            <Box
                                sx={{
                                    p: 1,
                                    borderRadius: 1,
                                    bgcolor: "action.hover",
                                }}
                            >
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        fontWeight: 700,
                                        display: "block",
                                    }}>
                                    {t("diagReachbackNotesHeading")}
                                </Typography>
                                {guidance.reachbackNotes && (
                                    <Typography variant="body2" sx={{mt: 0.25}} data-testid="dtc-reachback-notes">
                                        {guidance.reachbackNotes}
                                    </Typography>
                                )}
                                {Array.isArray(ind.referenceTags) && ind.referenceTags.length > 0 && (
                                    <Stack
                                        direction="row"
                                        spacing={0.5}
                                        useFlexGap
                                        sx={{
                                            flexWrap: "wrap",
                                            mt: 0.75,
                                        }}>
                                        {ind.referenceTags.map((tag) => (
                                            <Chip
                                                key={tag}
                                                size="small"
                                                variant="outlined"
                                                label={formatReferenceTag(tag, t)}
                                                sx={{height: 22, fontSize: "0.72rem"}}
                                            />
                                        ))}
                                    </Stack>
                                )}
                            </Box>
                        )}

                        {ind.ack?.action && (
                            <Typography variant="caption" data-testid="dtc-ack-status-summary" sx={{
                                color: "text.secondary",
                            }}>
                                {t("diagAckStatusSummary", {
                                    action: formatAckAction(ind.ack.action, t),
                                    user: ind.ack.byUser || t("unknown"),
                                    note: ind.ack.note ? ` — ${ind.ack.note}` : "",
                                })}
                            </Typography>
                        )}

                        {verification && (
                            <PostMaintenanceVerificationPanel
                                verification={verification}
                                hideChip
                                compact={compact}
                                canReopen={canReopenFromVerification}
                                onReopen={() => onOpenAckDialog(ind, "REOPEN", verification.summary || undefined)}
                            />
                        )}

                        {/* Subtle technical reference footer for reachback engineers */}
                        <Stack
                            direction="row"
                            spacing={0.75}
                            useFlexGap
                            data-testid="dtc-technical-footer"
                            sx={{
                                alignItems: "center",
                                flexWrap: "wrap",
                                pt: 0.25,
                            }}>
                            <Chip
                                size="small"
                                variant="outlined"
                                label={`${t("diagTechnicalCodeLabel")}: ${ind.dtcCode}`}
                                data-testid="dtc-technical-code"
                                sx={{
                                    height: 20,
                                    fontSize: "0.68rem",
                                    fontFamily: "monospace",
                                    color: "text.secondary",
                                    borderColor: "divider",
                                    "& .MuiChip-label": {px: 0.75},
                                }}
                            />
                            {ruleTagText && (
                                <Tooltip
                                    title={t("diagRuleTagTooltip", {rule: ruleTagText})}
                                    arrow
                                >
                                    <Chip
                                        size="small"
                                        variant="outlined"
                                        label={ruleTagText}
                                        data-testid="dtc-rule-tag"
                                        sx={{
                                            height: 20,
                                            fontSize: "0.68rem",
                                            fontFamily: "monospace",
                                            color: "text.secondary",
                                            borderColor: "divider",
                                            "& .MuiChip-label": {px: 0.75},
                                        }}
                                    />
                                </Tooltip>
                            )}
                        </Stack>
                    </Stack>

                    {/* Footer links */}
                    {(laneHref || eventLogHref || (nonLaneHref && nonLaneLabel)) && (
                        <Stack
                            direction="row"
                            spacing={1}
                            useFlexGap
                            sx={{
                                alignItems: "center",
                                flexWrap: "wrap",
                                pt: 0.25,
                            }}>
                            {laneHref && (
                                <Button
                                    component="a"
                                    href={laneHref}
                                    size="small"
                                    variant="text"
                                    endIcon={<OpenInNewRounded fontSize="small" aria-hidden="true"/>}
                                    sx={{textTransform: "none"}}
                                >
                                    {t("diagInspectLaneTrends")}
                                </Button>
                            )}
                            {eventLogHref && (
                                <Button
                                    component="a"
                                    href={eventLogHref}
                                    size="small"
                                    variant="text"
                                    endIcon={<OpenInNewRounded fontSize="small" aria-hidden="true"/>}
                                    sx={{textTransform: "none"}}
                                >
                                    {t("diagOpenEventLog")}
                                </Button>
                            )}
                            {nonLaneHref && nonLaneLabel && (
                                <Button
                                    component="a"
                                    href={nonLaneHref}
                                    size="small"
                                    variant="text"
                                    endIcon={<OpenInNewRounded fontSize="small" aria-hidden="true"/>}
                                    sx={{textTransform: "none"}}
                                >
                                    {nonLaneLabel}
                                </Button>
                            )}
                        </Stack>
                    )}
                </Stack>
            </div>
        </details>
    );
}

export interface DiagnosticsIndicatorListProps {
    visibleIndicators: DiagnosticIndicator[];
    groupedIndicators: DiagnosticsIndicatorGroup[];
    effectiveGroupMode: DiagnosticsGroupMode;
    correlatedGroupCount: number;
    laneFilter: string | null;
    onClearLaneFilter?: () => void;
    language: string;
    intlLocale: string;
    t: DiagnosticsTranslateFn;
    advisorNames: Map<string, string>;
    scopedHref: (path: string) => string;
    isIssuesOnly: boolean;
    compact: boolean;
    canAcknowledge: boolean;
    selectedIds: Set<string>;
    isSelectionAtCap: boolean;
    isIndicatorExpanded: (indicatorId: string) => boolean;
    onToggleIndicatorOpen: (indicatorId: string, nextOpen: boolean) => void;
    isGroupExpanded: (groupKey: string) => boolean;
    onToggleGroupOpen: (groupKey: string, nextOpen: boolean) => void;
    onToggleIndicatorSelection: (indicatorId: string) => void;
    onToggleGroupSelection: (groupItems: DiagnosticIndicator[]) => void;
    verificationByIndicatorId: Map<string, PostMaintenanceVerification>;
    onOpenAckDialog: (
        indicator: DiagnosticIndicator,
        overrideAction?: DiagnosticAckAction,
        overrideNote?: string,
    ) => void;
}

export function DiagnosticsIndicatorList({
    visibleIndicators,
    groupedIndicators,
    effectiveGroupMode,
    correlatedGroupCount,
    laneFilter,
    onClearLaneFilter,
    language,
    intlLocale,
    t,
    advisorNames,
    scopedHref,
    isIssuesOnly,
    compact,
    canAcknowledge,
    selectedIds,
    isSelectionAtCap,
    isIndicatorExpanded,
    onToggleIndicatorOpen,
    isGroupExpanded,
    onToggleGroupOpen,
    onToggleIndicatorSelection,
    onToggleGroupSelection,
    verificationByIndicatorId,
    onOpenAckDialog,
}: DiagnosticsIndicatorListProps) {
    const theme = useTheme();

    const renderRow = (ind: DiagnosticIndicator) => {
        const isSelected = canAcknowledge && selectedIds.has(ind.indicatorId);
        const disableSelect = !isSelected && isSelectionAtCap;
        const verification = ind.postMaintenanceVerification ?? verificationByIndicatorId.get(ind.indicatorId) ?? null;
        return (
            <DiagnosticsIndicatorRow
                key={ind.indicatorId}
                indicator={ind}
                language={language}
                intlLocale={intlLocale}
                t={t}
                advisorNames={advisorNames}
                scopedHref={scopedHref}
                isIssuesOnly={isIssuesOnly}
                compact={compact}
                canAcknowledge={canAcknowledge}
                isOpen={isIndicatorExpanded(ind.indicatorId)}
                onToggleOpen={onToggleIndicatorOpen}
                isSelected={isSelected}
                disableSelect={disableSelect}
                onToggleSelection={onToggleIndicatorSelection}
                verification={verification}
                onOpenAckDialog={onOpenAckDialog}
            />
        );
    };

    if (visibleIndicators.length === 0) {
        if (laneFilter) {
            return (
                <Stack
                    direction={{xs: "column", sm: "row"}}
                    spacing={1.25}
                    data-testid="diagnostics-lane-filter-empty"
                    sx={{
                        alignItems: {xs: "flex-start", sm: "center"},
                        justifyContent: "space-between",
                        px: 1.75,
                        py: 1.25,
                        borderRadius: 1.5,
                        border: "1px solid",
                        borderColor: "divider",
                    }}>
                    <Typography variant="body2" sx={{
                        color: "text.secondary",
                    }}>
                        {t("healthNoIssuesForLane", {lane: laneFilter})}
                    </Typography>
                    {onClearLaneFilter && (
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            onClick={onClearLaneFilter}
                            sx={{textTransform: "none"}}
                        >
                            {t("healthClearLaneFilter")}
                        </Button>
                    )}
                </Stack>
            );
        }
        if (correlatedGroupCount > 0) {
            return null;
        }
        return (
            <Box
                data-testid="diagnostics-nominal-empty"
                sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.25,
                    px: 1.75,
                    py: 1.25,
                    borderRadius: 1.5,
                    border: "1px solid",
                    borderColor: "success.main",
                    bgcolor: (tTheme) =>
                        tTheme.palette.mode === "dark"
                            ? "rgba(46, 125, 50, 0.14)"
                            : "rgba(46, 125, 50, 0.06)",
                }}
            >
                <CheckCircleOutlineRounded color="success" aria-hidden="true"/>
                <Box>
                    <Typography variant="body2" sx={{
                        fontWeight: 700,
                    }}>
                        {t("diagNoActiveIndicatorsTitle")}
                    </Typography>
                    <Typography variant="caption" sx={{
                        color: "text.secondary",
                    }}>
                        {t("diagNoActiveIndicatorsSubtitle")}
                    </Typography>
                </Box>
            </Box>
        );
    }

    if (effectiveGroupMode === "flat") {
        return (
            <Stack spacing={1}>
                {visibleIndicators.map(renderRow)}
            </Stack>
        );
    }

    return (
        <Stack spacing={1.25}>
            {groupedIndicators.map((group) => {
                const topSeverity = highestSeverity(group.items);
                const groupSev = getSeverityStyleMeta(topSeverity, t, theme);
                const groupSevIcon = renderSeverityIcon(topSeverity);
                const groupSlug = sanitizeTargetForTestId(group.key);
                const selectedInGroup = canAcknowledge
                    ? group.items.filter((item) => selectedIds.has(item.indicatorId)).length
                    : 0;
                const allGroupSelected = group.items.length > 0 && selectedInGroup === group.items.length;
                const someGroupSelected = selectedInGroup > 0 && selectedInGroup < group.items.length;
                const disableGroupSelect = !allGroupSelected && selectedInGroup === 0 && isSelectionAtCap;
                const countLabel = effectiveGroupMode === "by_type"
                    ? t("diagGroupTargetsCount", {count: group.items.length})
                    : t("diagGroupIssuesCount", {count: group.items.length});
                return (
                    <details
                        key={group.key}
                        open={isGroupExpanded(group.key)}
                        onToggle={(event) => {
                            if (event.target !== event.currentTarget) return;
                            onToggleGroupOpen(group.key, event.currentTarget.open);
                        }}
                        className="oscar-dtc-group"
                        data-testid={`dtc-group-${groupSlug}`}
                        style={{
                            "--dtc-divider-color": theme.palette.divider,
                            "--dtc-group-bg": theme.palette.mode === "dark"
                                ? "rgba(255, 255, 255, 0.02)"
                                : "rgba(15, 23, 42, 0.018)",
                            "--dtc-focus-color": theme.palette.primary.main,
                        } as React.CSSProperties}
                    >
                        <summary className="oscar-dtc-group-summary">
                            {canAcknowledge && (
                                <Checkbox
                                    size="small"
                                    checked={allGroupSelected}
                                    indeterminate={someGroupSelected}
                                    disabled={disableGroupSelect}
                                    onClick={(event) => {
                                        event.stopPropagation();
                                    }}
                                    onKeyDown={(event) => {
                                        if (event.key === " " || event.key === "Enter") {
                                            event.stopPropagation();
                                        }
                                    }}
                                    onKeyUp={(event) => {
                                        if (event.key === " ") {
                                            event.stopPropagation();
                                        }
                                    }}
                                    onChange={() => onToggleGroupSelection(group.items)}
                                    data-testid={`dtc-group-select-${groupSlug}`}
                                    sx={{
                                        p: 0.25,
                                        flexShrink: 0,
                                        "@media (pointer: coarse)": {
                                            p: 1,
                                        },
                                    }}
                                    slotProps={{
                                        input: {
                                            "aria-label": t("diagBulkSelectGroupAria", {
                                                group: group.label,
                                                count: group.items.length,
                                            }),
                                            ref: (el) => {
                                                if (el) {
                                                    el.indeterminate = someGroupSelected;
                                                }
                                            },
                                        },
                                    }}
                                />
                            )}
                            <Chip
                                size="small"
                                color={groupSev.color}
                                variant="outlined"
                                icon={groupSevIcon}
                                label={groupSev.label}
                                sx={{fontWeight: 700}}
                            />
                            <Typography
                                component="span"
                                variant="subtitle2"
                                sx={{
                                    fontWeight: 700,
                                }}
                            >
                                {group.label}
                            </Typography>
                            <Typography component="span" variant="caption" sx={{
                                color: "text.secondary",
                            }}>
                                {`· ${countLabel}`}
                            </Typography>
                            {selectedInGroup > 0 && (
                                <Typography component="span" variant="caption" color="primary" sx={{
                                    fontWeight: 700,
                                }}>
                                    {`· ${t("diagBulkGroupSelectedCount", {selected: selectedInGroup})}`}
                                </Typography>
                            )}
                        </summary>
                        <div className="oscar-dtc-group-body">
                            <Stack spacing={1}>
                                {group.items.map(renderRow)}
                            </Stack>
                        </div>
                    </details>
                );
            })}
        </Stack>
    );
}
