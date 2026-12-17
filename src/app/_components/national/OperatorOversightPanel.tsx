"use client";

import React, {useCallback, useEffect, useMemo, useRef, useState} from "react";
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    FormControl,
    InputAdornment,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TableSortLabel,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
    Typography,
} from "@mui/material";
import AssessmentRoundedIcon from "@mui/icons-material/AssessmentRounded";
import CloudSyncRoundedIcon from "@mui/icons-material/CloudSyncRounded";
import ErrorOutlineRoundedIcon from "@mui/icons-material/ErrorOutlineRounded";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import VerifiedUserRoundedIcon from "@mui/icons-material/VerifiedUserRounded";
import WarningAmberRoundedIcon from "@mui/icons-material/WarningAmberRounded";
import WbCloudyRoundedIcon from "@mui/icons-material/WbCloudyRounded";
import {INode} from "@/lib/data/osh/Node";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import {
    fetchOperatorAssessmentSafe,
    OperatorAccountStatus,
    OperatorAssessmentErrorCode,
    OperatorAssessmentPayload,
    OperatorAssessmentRow,
    OperatorAttentionFlag,
    OperatorBulkBatchRecord,
    triggerOperatorAssessmentBackfill,
} from "@/lib/data/oscar/OperatorAssessmentApi";
import {
    EML_NON_THREAT_CODE,
    EXTENDED_OCCUPANCY_GAMMA_CODE,
} from "@/lib/data/oscar/adjudication/models/AdjudicationConstants";

export type OperatorOversightRange = "7d" | "30d" | "90d" | "1y" | "all";
export type OperatorStatusFilter = "ALL" | "ACTIVE" | "INACTIVE_HISTORICAL" | "AUTOMATED" | "FLAGGED";

type OperatorSortField =
    | "username"
    | "totalActions"
    | "initialTriageCount"
    | "bulkRatioPct"
    | "latencyP50Sec"
    | "avgDwellSec"
    | "secondaryInspectionRatePct"
    | "distinctCodeCount"
    | "attentionFlags";

interface PortAssessmentEntry {
    nodeKey: string;
    node: INode | null;
    siteName: string;
    ok: boolean;
    status: number | null;
    errorCode?: OperatorAssessmentErrorCode;
    errorMessage?: string;
    payload: OperatorAssessmentPayload | null;
}

export interface OperatorOversightPanelProps {
    nodes?: readonly INode[];
    node?: INode | null;
    laneUidsByNodeId?: ReadonlyMap<string, readonly string[]>;
    defaultRange?: OperatorOversightRange;
    reportHref?: string;
    timeoutMs?: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function computeOversightWindow(
    range: OperatorOversightRange,
    now: Date = new Date(),
): {start: string; end: string} {
    const end = now.toISOString();
    switch (range) {
        case "7d":
            return {start: new Date(now.getTime() - 7 * DAY_MS).toISOString(), end};
        case "30d":
            return {start: new Date(now.getTime() - 30 * DAY_MS).toISOString(), end};
        case "90d":
            return {start: new Date(now.getTime() - 90 * DAY_MS).toISOString(), end};
        case "1y":
            return {start: new Date(now.getTime() - 365 * DAY_MS).toISOString(), end};
        case "all":
        default:
            return {start: new Date(0).toISOString(), end};
    }
}

export function formatDurationSeconds(
    seconds: number | null | undefined,
    naLabel: string,
): string {
    if (typeof seconds !== "number" || !Number.isFinite(seconds) || seconds < 0) {
        return naLabel;
    }
    if (seconds < 60) {
        if (seconds > 0 && seconds < 10 && Math.abs(seconds - Math.round(seconds)) >= 0.05) {
            return `${seconds.toFixed(1)}s`;
        }
        return `${Math.round(seconds)}s`;
    }
    if (seconds < 3600) {
        const mins = Math.floor(seconds / 60);
        const remSec = Math.round(seconds % 60);
        return remSec > 0 ? `${mins}m ${remSec}s` : `${mins}m`;
    }
    if (seconds < 86400) {
        const hrs = Math.floor(seconds / 3600);
        const remMins = Math.floor((seconds % 3600) / 60);
        return remMins > 0 ? `${hrs}h ${remMins}m` : `${hrs}h`;
    }
    const days = Math.floor(seconds / 86400);
    const remHrs = Math.floor((seconds % 86400) / 3600);
    return remHrs > 0 ? `${days}d ${remHrs}h` : `${days}d`;
}

function getAccountStatusChipMeta(
    status: OperatorAccountStatus,
    t: (key: string, values?: Record<string, unknown>) => string,
): {label: string; color: "success" | "default" | "info" | "warning"; testId: string} {
    switch (status) {
        case "ACTIVE":
            return {label: t("oversightStatusActive"), color: "success", testId: "operator-status-active"};
        case "INACTIVE_HISTORICAL":
            return {label: t("oversightStatusHistorical"), color: "default", testId: "operator-status-historical"};
        case "AUTOMATED":
            return {label: t("oversightStatusAutomated"), color: "info", testId: "operator-status-automated"};
        case "UNATTRIBUTED":
        default:
            return {label: t("oversightStatusUnattributed"), color: "warning", testId: "operator-status-unattributed"};
    }
}

function getAttentionFlagMeta(
    flag: OperatorAttentionFlag,
    t: (key: string, values?: Record<string, unknown>) => string,
): {label: string; color: "error" | "warning" | "info"} {
    switch (flag) {
        case "NEUTRON_BULK_CLEARANCE":
            return {label: t("oversightFlagNeutronBulk"), color: "error"};
        case "HIGH_BULK_RATIO":
            return {label: t("oversightFlagHighBulkRatio"), color: "warning"};
        case "HIGH_LATENCY":
            return {label: t("oversightFlagHighLatency"), color: "warning"};
        case "SINGLE_CODE_DOMINANCE":
            return {label: t("oversightFlagSingleCodeDominance"), color: "info"};
        case "RAPID_BURST_CLUSTER":
            return {label: t("oversightFlagRapidBurst"), color: "warning"};
        default:
            return {label: String(flag), color: "warning"};
    }
}

function getPortErrorLabel(
    errorCode: OperatorAssessmentErrorCode | undefined,
    t: (key: string, values?: Record<string, unknown>) => string,
): string {
    switch (errorCode) {
        case "unsupported":
            return t("oversightPortUnsupported");
        case "forbidden":
        case "unauthorized":
            return t("oversightPortUnauthorized");
        case "timeout":
            return t("oversightPortTimeout");
        default:
            return t("oversightPortUnreachable");
    }
}

function formatDispositionCodeLabel(
    code: number | null | undefined,
    fallbackLabel: string | null | undefined,
    t: (key: string, values?: Record<string, unknown>) => string,
): string {
    if (code === null || code === undefined) {
        return fallbackLabel || "—";
    }
    if (code === EML_NON_THREAT_CODE || code === EXTENDED_OCCUPANCY_GAMMA_CODE || (code >= 1 && code <= 11)) {
        const key = `adjudicationCode.${code}`;
        const translated = t(key);
        if (translated && translated !== key) {
            return translated;
        }
    }
    if (fallbackLabel) {
        return t("customAdjudicationCodeLabel", {code, label: fallbackLabel});
    }
    return t("customAdjudicationCodeFallback", {code});
}

function compareNullableNumbers(a: number | null, b: number | null): number {
    if (a === null && b === null) return 0;
    if (a === null) return -1;
    if (b === null) return 1;
    return a - b;
}

export default function OperatorOversightPanel({
    nodes,
    node = null,
    laneUidsByNodeId,
    defaultRange = "30d",
    reportHref = "/report?reportType=OPERATOR_ASSESSMENT",
    timeoutMs,
}: OperatorOversightPanelProps) {
    const {language, t} = useLanguage();
    const locale = getIntlLocale(language);

    const isMultiPort = Array.isArray(nodes) && nodes.length > 0;
    const [range, setRange] = useState<OperatorOversightRange>(defaultRange);
    const [loading, setLoading] = useState<boolean>(true);
    const [portEntries, setPortEntries] = useState<PortAssessmentEntry[]>([]);
    const [selectedPortKey, setSelectedPortKey] = useState<string>("");
    const [searchQuery, setSearchQuery] = useState<string>("");
    const [statusFilter, setStatusFilter] = useState<OperatorStatusFilter>("ALL");
    const [sortField, setSortField] = useState<OperatorSortField>("totalActions");
    const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
    const [backfillBusy, setBackfillBusy] = useState<boolean>(false);
    const [backfillNotice, setBackfillNotice] = useState<{severity: "info" | "success" | "error"; text: string} | null>(null);

    const abortRef = useRef<AbortController | null>(null);
    const requestGenRef = useRef<number>(0);

    const loadAssessment = useCallback(async (targetRange: OperatorOversightRange) => {
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;
        const gen = ++requestGenRef.current;

        setLoading(true);
        setBackfillNotice(null);
        const {start, end} = computeOversightWindow(targetRange);

        try {
            if (isMultiPort && nodes) {
                const settled = await Promise.allSettled(
                    nodes.map(async (candidate, index): Promise<PortAssessmentEntry> => {
                        const nodeKey = candidate.id || candidate.name || `node-${index}`;
                        const laneUIDs = laneUidsByNodeId?.get(candidate.id) ?? undefined;
                        const result = await fetchOperatorAssessmentSafe(candidate, {
                            start,
                            end,
                            laneUIDs,
                            includeBatches: true,
                            signal: controller.signal,
                            timeoutMs,
                        });
                        if (result.ok && result.payload) {
                            return {
                                nodeKey,
                                node: candidate,
                                siteName: result.payload.siteName || candidate.name || nodeKey,
                                ok: true,
                                status: result.status,
                                payload: result.payload,
                            };
                        }
                        return {
                            nodeKey,
                            node: candidate,
                            siteName: candidate.name || nodeKey,
                            ok: false,
                            status: result.status,
                            errorCode: result.errorCode,
                            errorMessage: result.errorMessage,
                            payload: null,
                        };
                    }),
                );

                if (controller.signal.aborted || gen !== requestGenRef.current) return;

                const nextEntries: PortAssessmentEntry[] = settled.map((item, idx): PortAssessmentEntry => {
                    if (item.status === "fulfilled") {
                        return item.value;
                    }
                    const fallbackNode = nodes[idx];
                    const nodeKey = fallbackNode?.id || fallbackNode?.name || `node-${idx}`;
                    return {
                        nodeKey,
                        node: fallbackNode ?? null,
                        siteName: fallbackNode?.name || nodeKey,
                        ok: false,
                        status: null,
                        errorCode: "network",
                        errorMessage: String(item.reason ?? "Request failed"),
                        payload: null,
                    };
                });

                setPortEntries(nextEntries);
                setSelectedPortKey((prev) => {
                    if (prev && nextEntries.some((entry) => entry.nodeKey === prev && entry.ok)) {
                        return prev;
                    }
                    const firstHealthy = nextEntries.find((entry) => entry.ok);
                    return firstHealthy?.nodeKey ?? nextEntries[0]?.nodeKey ?? "";
                });
            } else {
                const laneUIDs = node?.id ? laneUidsByNodeId?.get(node.id) : undefined;
                const result = await fetchOperatorAssessmentSafe(node, {
                    start,
                    end,
                    laneUIDs,
                    includeBatches: true,
                    signal: controller.signal,
                    timeoutMs,
                });
                if (controller.signal.aborted || gen !== requestGenRef.current) return;

                const singleKey = node?.id || "local";
                const entry: PortAssessmentEntry = result.ok && result.payload
                    ? {
                        nodeKey: singleKey,
                        node,
                        siteName: result.payload.siteName || node?.name || t("oversightLocalSite"),
                        ok: true,
                        status: result.status,
                        payload: result.payload,
                    }
                    : {
                        nodeKey: singleKey,
                        node,
                        siteName: node?.name || t("oversightLocalSite"),
                        ok: false,
                        status: result.status,
                        errorCode: result.errorCode,
                        errorMessage: result.errorMessage,
                        payload: null,
                    };
                setPortEntries([entry]);
                setSelectedPortKey(singleKey);
            }
        } finally {
            if (!controller.signal.aborted && gen === requestGenRef.current) {
                setLoading(false);
            }
        }
    }, [isMultiPort, laneUidsByNodeId, node, nodes, t, timeoutMs]);

    useEffect(() => {
        void loadAssessment(range);
        return () => {
            abortRef.current?.abort();
        };
    }, [loadAssessment, range]);

    const activeEntry = useMemo<PortAssessmentEntry | null>(() => {
        if (portEntries.length === 0) return null;
        return portEntries.find((entry) => entry.nodeKey === selectedPortKey)
            ?? portEntries.find((entry) => entry.ok)
            ?? portEntries[0];
    }, [portEntries, selectedPortKey]);

    const activePayload = activeEntry?.payload ?? null;
    const naLabel = t("oversightNotAvailable");

    const handleTriggerBackfill = async () => {
        if (backfillBusy) return;
        setBackfillBusy(true);
        setBackfillNotice(null);
        try {
            const targetNode = activeEntry?.node ?? node ?? null;
            const res = await triggerOperatorAssessmentBackfill(targetNode, {timeoutMs});
            if (res.ok) {
                setBackfillNotice({
                    severity: "success",
                    text: t("oversightBackfillTriggered"),
                });
                void loadAssessment(range);
            } else {
                setBackfillNotice({
                    severity: "error",
                    text: t("oversightBackfillFailed", {reason: res.error ?? "unknown"}),
                });
            }
        } finally {
            setBackfillBusy(false);
        }
    };

    const handleSort = (field: OperatorSortField) => {
        if (sortField === field) {
            setSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
        } else {
            setSortField(field);
            setSortDir(field === "username" ? "asc" : "desc");
        }
    };

    const filteredAndSortedOperators = useMemo<OperatorAssessmentRow[]>(() => {
        if (!activePayload) return [];
        const needle = searchQuery.trim().toLowerCase();
        const filtered = activePayload.operators.filter((op) => {
            if (statusFilter === "FLAGGED" && op.attentionFlags.length === 0) return false;
            if (statusFilter === "ACTIVE" && op.accountStatus !== "ACTIVE") return false;
            if (statusFilter === "INACTIVE_HISTORICAL" && op.accountStatus !== "INACTIVE_HISTORICAL") return false;
            if (statusFilter === "AUTOMATED" && op.accountStatus !== "AUTOMATED") return false;
            if (needle.length > 0) {
                const hay = `${op.username} ${op.displayName ?? ""}`.toLowerCase();
                if (!hay.includes(needle)) return false;
            }
            return true;
        });

        const dir = sortDir === "asc" ? 1 : -1;
        return [...filtered].sort((a, b) => {
            switch (sortField) {
                case "username":
                    return a.username.localeCompare(b.username) * dir;
                case "totalActions":
                    return (a.totalActions - b.totalActions) * dir;
                case "initialTriageCount":
                    return (a.initialTriageCount - b.initialTriageCount) * dir;
                case "bulkRatioPct":
                    return (a.bulkRatioPct - b.bulkRatioPct) * dir;
                case "latencyP50Sec":
                    return compareNullableNumbers(a.latencyP50Sec, b.latencyP50Sec) * dir;
                case "avgDwellSec":
                    return compareNullableNumbers(a.avgDwellSec, b.avgDwellSec) * dir;
                case "secondaryInspectionRatePct":
                    return (a.secondaryInspectionRatePct - b.secondaryInspectionRatePct) * dir;
                case "distinctCodeCount":
                    return (a.distinctCodeCount - b.distinctCodeCount) * dir;
                case "attentionFlags":
                    return (a.attentionFlags.length - b.attentionFlags.length) * dir;
                default:
                    return 0;
            }
        });
    }, [activePayload, searchQuery, sortDir, sortField, statusFilter]);

    const formatTimestamp = (iso: string | null | undefined): string => {
        if (!iso) return "—";
        const parsed = Date.parse(iso);
        if (!Number.isFinite(parsed)) return iso;
        return new Date(parsed).toLocaleString(locale, {
            year: "numeric",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
        });
    };

    const healthyPortCount = portEntries.filter((entry) => entry.ok).length;

    return (
        <Stack spacing={2.5} data-testid="operator-oversight-panel">
            {/* HEADER & QUERY TOOLBAR */}
            <Paper variant="outlined" sx={{p: 2, borderRadius: 2}}>
                <Stack
                    direction={{xs: "column", lg: "row"}}
                    spacing={2}
                    sx={{
                        justifyContent: "space-between",
                        alignItems: {xs: "stretch", lg: "center"}
                    }}>
                    <Box sx={{minInlineSize: 0}}>
                        <Stack direction="row" spacing={1} sx={{
                            alignItems: "center"
                        }}>
                            <AssessmentRoundedIcon color="primary" fontSize="small" aria-hidden="true"/>
                            <Typography variant="h6" sx={{
                                fontWeight: 700
                            }}>
                                {t("oversightTitle")}
                            </Typography>
                        </Stack>
                        <Typography
                            variant="body2"
                            sx={{
                                color: "text.secondary",
                                mt: 0.25
                            }}>
                            {t("oversightSubtitle")}
                        </Typography>
                    </Box>

                    <Stack
                        direction={{xs: "column", sm: "row"}}
                        spacing={1.25}
                        useFlexGap
                        sx={{
                            alignItems: {xs: "stretch", sm: "center"},
                            flexWrap: "wrap"
                        }}>
                        <ToggleButtonGroup
                            size="small"
                            exclusive
                            value={range}
                            onChange={(_event, next: OperatorOversightRange | null) => {
                                if (next) setRange(next);
                            }}
                            aria-label={t("oversightRangeLabel")}
                            data-testid="oversight-range-selector"
                        >
                            <ToggleButton value="7d" data-testid="oversight-range-7d">{t("oversightRange7d")}</ToggleButton>
                            <ToggleButton value="30d" data-testid="oversight-range-30d">{t("oversightRange30d")}</ToggleButton>
                            <ToggleButton value="90d" data-testid="oversight-range-90d">{t("oversightRange90d")}</ToggleButton>
                            <ToggleButton value="1y" data-testid="oversight-range-1y">{t("oversightRange1y")}</ToggleButton>
                            <ToggleButton value="all" data-testid="oversight-range-all">{t("oversightRangeAll")}</ToggleButton>
                        </ToggleButtonGroup>

                        <Button
                            variant="contained"
                            size="small"
                            startIcon={loading ? <CircularProgress size={16} color="inherit"/> : <RefreshRoundedIcon/>}
                            disabled={loading}
                            onClick={() => void loadAssessment(range)}
                            data-testid="oversight-refresh-btn"
                            sx={{textTransform: "none", minBlockSize: 36}}
                        >
                            {loading ? t("oversightRefreshing") : t("oversightRunQuery")}
                        </Button>

                        <Button
                            component="a"
                            href={reportHref}
                            variant="outlined"
                            size="small"
                            endIcon={<OpenInNewRoundedIcon fontSize="small"/>}
                            data-testid="oversight-export-report-btn"
                            sx={{textTransform: "none", minBlockSize: 36}}
                        >
                            {t("oversightExportReportBtn")}
                        </Button>
                    </Stack>
                </Stack>
            </Paper>

            {/* MULTI-PORT COMPARISON TABLE (NATIONAL VIEW FEDERATED MODE) */}
            {isMultiPort && (
                <Paper variant="outlined" sx={{borderRadius: 2, overflow: "hidden"}} data-testid="oversight-port-comparison-table">
                    <Box sx={{px: 2, py: 1.5, borderBottom: 1, borderColor: "divider", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 1}}>
                        <Box>
                            <Typography variant="subtitle1" sx={{
                                fontWeight: 700
                            }}>
                                {t("oversightMultiPortTitle")}
                            </Typography>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("oversightMultiPortSubtitle", {ready: healthyPortCount, total: portEntries.length})}
                            </Typography>
                        </Box>
                    </Box>

                    <TableContainer sx={{overflowX: "auto"}}>
                        <Table size="small" aria-label={t("oversightMultiPortTitle")}>
                            <TableHead>
                                <TableRow>
                                    <TableCell>{t("oversightColSite")}</TableCell>
                                    <TableCell align="right">{t("oversightColTotalActions")}</TableCell>
                                    <TableCell align="right">{t("oversightColUniqueAlarms")}</TableCell>
                                    <TableCell align="right">{t("oversightColBulkPct")}</TableCell>
                                    <TableCell align="right">{t("oversightColLatencyP50P90")}</TableCell>
                                    <TableCell align="right">{t("oversightColNeutronBulk")}</TableCell>
                                    <TableCell align="right">{t("oversightColFlaggedOps")}</TableCell>
                                    <TableCell align="right">{t("oversightColInspect")}</TableCell>
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {portEntries.map((entry) => {
                                    const isSelected = entry.nodeKey === activeEntry?.nodeKey;
                                    const sum = entry.payload?.summary;
                                    return (
                                        <TableRow
                                            key={entry.nodeKey}
                                            hover={entry.ok}
                                            selected={isSelected}
                                            onClick={() => {
                                                if (entry.ok) setSelectedPortKey(entry.nodeKey);
                                            }}
                                            data-testid={`oversight-port-row-${entry.nodeKey}`}
                                            sx={{
                                                cursor: entry.ok ? "pointer" : "default",
                                                "& td": {fontVariantNumeric: "tabular-nums"},
                                            }}
                                        >
                                            <TableCell>
                                                <Stack
                                                    direction="row"
                                                    spacing={1}
                                                    useFlexGap
                                                    sx={{
                                                        alignItems: "center",
                                                        flexWrap: "wrap"
                                                    }}>
                                                    <Typography variant="body2" sx={{
                                                        fontWeight: isSelected ? 700 : 500
                                                    }}>
                                                        {entry.siteName}
                                                    </Typography>
                                                    {!entry.ok && (
                                                        <Tooltip title={entry.errorMessage ?? ""} arrow>
                                                            <Chip
                                                                size="small"
                                                                color={entry.errorCode === "unsupported" ? "default" : "warning"}
                                                                variant="outlined"
                                                                icon={<ErrorOutlineRoundedIcon fontSize="small"/>}
                                                                label={getPortErrorLabel(entry.errorCode, t)}
                                                                data-testid="oversight-port-error-badge"
                                                            />
                                                        </Tooltip>
                                                    )}
                                                </Stack>
                                            </TableCell>
                                            <TableCell align="right">
                                                {sum ? sum.totalActions.toLocaleString(locale) : "—"}
                                            </TableCell>
                                            <TableCell align="right">
                                                {sum ? sum.uniqueAlarmsTouched.toLocaleString(locale) : "—"}
                                            </TableCell>
                                            <TableCell align="right">
                                                {sum ? `${sum.siteBulkRatioPct.toFixed(1)}%` : "—"}
                                            </TableCell>
                                            <TableCell align="right">
                                                {sum
                                                    ? `${formatDurationSeconds(sum.latencyP50Sec, naLabel)} / ${formatDurationSeconds(sum.latencyP90Sec, naLabel)}`
                                                    : "—"}
                                            </TableCell>
                                            <TableCell align="right">
                                                {sum ? (
                                                    sum.totalNeutronBulkCount > 0 ? (
                                                        <Chip
                                                            size="small"
                                                            color="error"
                                                            label={String(sum.totalNeutronBulkCount)}
                                                            sx={{fontWeight: 700, height: 22}}
                                                        />
                                                    ) : (
                                                        "0"
                                                    )
                                                ) : "—"}
                                            </TableCell>
                                            <TableCell align="right">
                                                {sum ? (
                                                    <Chip
                                                        size="small"
                                                        color={sum.flaggedOperatorCount > 0 ? "warning" : "success"}
                                                        variant={sum.flaggedOperatorCount > 0 ? "filled" : "outlined"}
                                                        label={String(sum.flaggedOperatorCount)}
                                                        sx={{fontWeight: 700, height: 22}}
                                                    />
                                                ) : "—"}
                                            </TableCell>
                                            <TableCell align="right">
                                                {entry.ok ? (
                                                    <Button
                                                        size="small"
                                                        variant={isSelected ? "contained" : "outlined"}
                                                        onClick={(ev) => {
                                                            ev.stopPropagation();
                                                            setSelectedPortKey(entry.nodeKey);
                                                        }}
                                                        data-testid={`oversight-inspect-port-${entry.nodeKey}`}
                                                        sx={{textTransform: "none"}}
                                                    >
                                                        {isSelected ? t("oversightInspecting") : t("oversightViewDetails")}
                                                    </Button>
                                                ) : (
                                                    <Typography variant="caption" sx={{
                                                        color: "text.disabled"
                                                    }}>—</Typography>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Paper>
            )}

            {/* ERROR / LOADING STATES FOR ACTIVE PORT */}
            {loading && !activePayload && (
                <Paper variant="outlined" sx={{p: 4, borderRadius: 2, textAlign: "center"}}>
                    <Stack spacing={1.5} sx={{
                        alignItems: "center"
                    }}>
                        <CircularProgress size={28}/>
                        <Typography variant="body2" sx={{
                            color: "text.secondary"
                        }}>
                            {t("oversightLoading")}
                        </Typography>
                    </Stack>
                </Paper>
            )}

            {!loading && activeEntry && !activeEntry.ok && (
                <Alert severity={activeEntry.errorCode === "unsupported" ? "info" : "warning"} data-testid="oversight-error-alert">
                    {activeEntry.errorCode === "unsupported"
                        ? t("oversightErrorUnsupported")
                        : activeEntry.errorCode === "forbidden" || activeEntry.errorCode === "unauthorized"
                            ? t("oversightErrorForbidden")
                            : t("oversightErrorGeneric", {site: activeEntry.siteName})}
                </Alert>
            )}

            {/* BACKFILL STATUS NOTICE (OPTIONAL) */}
            {backfillNotice && (
                <Alert severity={backfillNotice.severity} onClose={() => setBackfillNotice(null)}>
                    {backfillNotice.text}
                </Alert>
            )}

            {activePayload?.backfill && activePayload.backfill.state !== "COMPLETED" && (
                <Alert
                    severity={activePayload.backfill.state === "FAILED" ? "warning" : "info"}
                    data-testid="oversight-backfill-banner"
                    action={
                        activePayload.backfill.state !== "RUNNING" ? (
                            <Button
                                color="inherit"
                                size="small"
                                startIcon={<CloudSyncRoundedIcon fontSize="small"/>}
                                disabled={backfillBusy}
                                onClick={handleTriggerBackfill}
                                data-testid="oversight-backfill-btn"
                                sx={{textTransform: "none"}}
                            >
                                {t("oversightSyncBackfillBtn")}
                            </Button>
                        ) : undefined
                    }
                >
                    {activePayload.backfill.state === "RUNNING"
                        ? t("oversightBackfillRunning", {
                            processed: activePayload.backfill.processedRecords,
                            months: activePayload.backfill.processedMonths,
                            totalMonths: activePayload.backfill.totalMonthsDiscovered,
                        })
                        : activePayload.backfill.state === "FAILED"
                            ? t("oversightBackfillErrorBanner", {error: activePayload.backfill.lastError ?? ""})
                            : t("oversightBackfillIdleBanner")}
                </Alert>
            )}

            {/* ACTIVE PORT DETAILS: KPI STRIP + OPERATORS SCORECARD + RECENT BULK BATCHES */}
            {activePayload && (
                <>
                    {isMultiPort && (
                        <Stack
                            direction="row"
                            spacing={1}
                            useFlexGap
                            sx={{
                                alignItems: "center",
                                flexWrap: "wrap"
                            }}>
                            <Typography variant="subtitle1" data-testid="oversight-active-site-heading" sx={{
                                fontWeight: 700
                            }}>
                                {t("oversightInspectingSiteHeading", {site: activePayload.siteName || activeEntry?.siteName || ""})}
                            </Typography>
                            <Chip
                                size="small"
                                variant="outlined"
                                label={`${activePayload.summary.operatorCount} ${t("oversightOperatorsChip")}`}
                            />
                        </Stack>
                    )}

                    {/* KPI STRIP */}
                    <Box
                        data-testid="oversight-kpi-strip"
                        sx={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(185px, 1fr))",
                            gap: 1.5,
                        }}
                    >
                        <Paper variant="outlined" sx={{p: 1.75, borderRadius: 2}}>
                            <Typography
                                variant="caption"
                                sx={{
                                    color: "text.secondary",
                                    fontWeight: 600
                                }}>
                                {t("oversightKpiTotalActions")}
                            </Typography>
                            <Typography
                                variant="h5"
                                data-testid="kpi-total-actions"
                                sx={{
                                    fontWeight: 700,
                                    fontVariantNumeric: "tabular-nums",
                                    mt: 0.25
                                }}>
                                {activePayload.summary.totalActions.toLocaleString(locale)}
                            </Typography>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("oversightKpiOperatorsSub", {
                                    human: activePayload.summary.humanOperatorCount,
                                    historical: activePayload.summary.inactiveHistoricalOperatorCount,
                                })}
                            </Typography>
                        </Paper>

                        <Paper variant="outlined" sx={{p: 1.75, borderRadius: 2}}>
                            <Typography
                                variant="caption"
                                sx={{
                                    color: "text.secondary",
                                    fontWeight: 600
                                }}>
                                {t("oversightKpiUniqueAlarms")}
                            </Typography>
                            <Typography
                                variant="h5"
                                data-testid="kpi-unique-alarms"
                                sx={{
                                    fontWeight: 700,
                                    fontVariantNumeric: "tabular-nums",
                                    mt: 0.25
                                }}>
                                {activePayload.summary.uniqueAlarmsTouched.toLocaleString(locale)}
                            </Typography>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("oversightKpiOverturnSub", {
                                    revisions: activePayload.summary.totalDispositionRevisions,
                                    pct: activePayload.summary.siteOverturnRatePct.toFixed(1),
                                })}
                            </Typography>
                        </Paper>

                        <Paper variant="outlined" sx={{p: 1.75, borderRadius: 2}}>
                            <Typography
                                variant="caption"
                                sx={{
                                    color: "text.secondary",
                                    fontWeight: 600
                                }}>
                                {t("oversightKpiInitialVsReAdj")}
                            </Typography>
                            <Typography
                                variant="h5"
                                data-testid="kpi-initial-vs-readj"
                                sx={{
                                    fontWeight: 700,
                                    fontVariantNumeric: "tabular-nums",
                                    mt: 0.25
                                }}>
                                {activePayload.summary.totalInitialTriages.toLocaleString(locale)} / {activePayload.summary.totalReAdjudications.toLocaleString(locale)}
                            </Typography>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("oversightKpiSecondarySub", {
                                    requested: activePayload.summary.totalSecondaryRequested,
                                    completed: activePayload.summary.totalSecondaryCompleted,
                                })}
                            </Typography>
                        </Paper>

                        <Paper variant="outlined" sx={{p: 1.75, borderRadius: 2}}>
                            <Typography
                                variant="caption"
                                sx={{
                                    color: "text.secondary",
                                    fontWeight: 600
                                }}>
                                {t("oversightKpiBulkRatio")}
                            </Typography>
                            <Typography
                                variant="h5"
                                data-testid="kpi-bulk-ratio"
                                sx={{
                                    fontWeight: 700,
                                    fontVariantNumeric: "tabular-nums",
                                    mt: 0.25
                                }}>
                                {activePayload.summary.siteBulkRatioPct.toFixed(1)}%
                            </Typography>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("oversightKpiBulkContextSub", {
                                    bulk: activePayload.summary.totalBulkActions,
                                    context: activePayload.summary.faultOrWeatherContextBulkCount,
                                })}
                            </Typography>
                        </Paper>

                        <Paper variant="outlined" sx={{p: 1.75, borderRadius: 2}}>
                            <Typography
                                variant="caption"
                                sx={{
                                    color: "text.secondary",
                                    fontWeight: 600
                                }}>
                                {t("oversightKpiLatencyP50P90")}
                            </Typography>
                            <Typography
                                variant="h5"
                                data-testid="kpi-latency"
                                sx={{
                                    fontWeight: 700,
                                    fontVariantNumeric: "tabular-nums",
                                    mt: 0.25
                                }}>
                                {formatDurationSeconds(activePayload.summary.latencyP50Sec, naLabel)} / {formatDurationSeconds(activePayload.summary.latencyP90Sec, naLabel)}
                            </Typography>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("oversightKpiLatencySub", {samples: activePayload.summary.initialLatencySamples})}
                            </Typography>
                        </Paper>

                        <Paper
                            variant="outlined"
                            sx={{
                                p: 1.75,
                                borderRadius: 2,
                                borderColor: activePayload.summary.totalNeutronBulkCount > 0 ? "error.main" : "divider",
                            }}
                        >
                            <Typography
                                variant="caption"
                                sx={{
                                    color: "text.secondary",
                                    fontWeight: 600
                                }}>
                                {t("oversightKpiNeutronBulk")}
                            </Typography>
                            <Typography
                                variant="h5"
                                color={activePayload.summary.totalNeutronBulkCount > 0 ? "error.main" : "text.primary"}
                                data-testid="kpi-neutron-bulk"
                                sx={{
                                    fontWeight: 700,
                                    fontVariantNumeric: "tabular-nums",
                                    mt: 0.25
                                }}>
                                {activePayload.summary.totalNeutronBulkCount.toLocaleString(locale)}
                            </Typography>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("oversightKpiNeutronSub", {
                                    total: activePayload.summary.totalNeutronActions,
                                    bursts: activePayload.summary.rapidBurstClusterCount,
                                })}
                            </Typography>
                        </Paper>
                    </Box>

                    {/* PER-OPERATOR SCORECARD TABLE */}
                    <Paper variant="outlined" sx={{borderRadius: 2, overflow: "hidden"}} data-testid="oversight-operators-table">
                        <Stack
                            direction={{xs: "column", sm: "row"}}
                            spacing={1.5}
                            sx={{
                                justifyContent: "space-between",
                                alignItems: {xs: "stretch", sm: "center"},
                                p: 2,
                                borderBottom: 1,
                                borderColor: "divider"
                            }}>
                            <Box>
                                <Typography variant="subtitle1" sx={{
                                    fontWeight: 700
                                }}>
                                    {t("oversightOperatorsTableTitle")}
                                </Typography>
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t("oversightOperatorsTableSubtitle")}
                                </Typography>
                            </Box>
                            <Stack direction={{xs: "column", sm: "row"}} spacing={1.25} sx={{
                                alignItems: {xs: "stretch", sm: "center"}
                            }}>
                                <TextField
                                    size="small"
                                    placeholder={t("oversightSearchOperatorPlaceholder")}
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    sx={{minWidth: 200}}
                                    slotProps={{
                                        input: {
                                            startAdornment: (
                                                <InputAdornment position="start">
                                                    <SearchRoundedIcon fontSize="small"/>
                                                </InputAdornment>
                                            ),
                                        },

                                        htmlInput: {"data-testid": "oversight-operator-search"}
                                    }} />
                                <FormControl size="small" sx={{minWidth: 160}}>
                                    <InputLabel id="oversight-status-filter-label">
                                        {t("oversightFilterStatusLabel")}
                                    </InputLabel>
                                    <Select
                                        labelId="oversight-status-filter-label"
                                        label={t("oversightFilterStatusLabel")}
                                        value={statusFilter}
                                        onChange={(e) => setStatusFilter(e.target.value as OperatorStatusFilter)}
                                        data-testid="oversight-operator-filter"
                                    >
                                        <MenuItem value="ALL">{t("oversightFilterAll")}</MenuItem>
                                        <MenuItem value="FLAGGED">{t("oversightFilterFlagged")}</MenuItem>
                                        <MenuItem value="ACTIVE">{t("oversightStatusActive")}</MenuItem>
                                        <MenuItem value="INACTIVE_HISTORICAL">{t("oversightStatusHistorical")}</MenuItem>
                                        <MenuItem value="AUTOMATED">{t("oversightStatusAutomated")}</MenuItem>
                                    </Select>
                                </FormControl>
                            </Stack>
                        </Stack>

                        <TableContainer sx={{overflowX: "auto"}}>
                            <Table size="small" aria-label={t("oversightOperatorsTableTitle")}>
                                <TableHead>
                                    <TableRow>
                                        <TableCell sortDirection={sortField === "username" ? sortDir : false}>
                                            <TableSortLabel
                                                active={sortField === "username"}
                                                direction={sortField === "username" ? sortDir : "asc"}
                                                onClick={() => handleSort("username")}
                                            >
                                                {t("oversightColOperator")}
                                            </TableSortLabel>
                                        </TableCell>
                                        <TableCell align="right" sortDirection={sortField === "totalActions" ? sortDir : false}>
                                            <TableSortLabel
                                                active={sortField === "totalActions"}
                                                direction={sortField === "totalActions" ? sortDir : "desc"}
                                                onClick={() => handleSort("totalActions")}
                                            >
                                                {t("oversightColActionsAlarms")}
                                            </TableSortLabel>
                                        </TableCell>
                                        <TableCell align="right" sortDirection={sortField === "initialTriageCount" ? sortDir : false}>
                                            <TableSortLabel
                                                active={sortField === "initialTriageCount"}
                                                direction={sortField === "initialTriageCount" ? sortDir : "desc"}
                                                onClick={() => handleSort("initialTriageCount")}
                                            >
                                                {t("oversightColInitialReAdj")}
                                            </TableSortLabel>
                                        </TableCell>
                                        <TableCell align="right" sortDirection={sortField === "bulkRatioPct" ? sortDir : false}>
                                            <TableSortLabel
                                                active={sortField === "bulkRatioPct"}
                                                direction={sortField === "bulkRatioPct" ? sortDir : "desc"}
                                                onClick={() => handleSort("bulkRatioPct")}
                                            >
                                                {t("oversightColBulkSplit")}
                                            </TableSortLabel>
                                        </TableCell>
                                        <TableCell align="right" sortDirection={sortField === "latencyP50Sec" ? sortDir : false}>
                                            <TableSortLabel
                                                active={sortField === "latencyP50Sec"}
                                                direction={sortField === "latencyP50Sec" ? sortDir : "desc"}
                                                onClick={() => handleSort("latencyP50Sec")}
                                            >
                                                {t("oversightColLatencyP50P90")}
                                            </TableSortLabel>
                                        </TableCell>
                                        <TableCell align="right" sortDirection={sortField === "avgDwellSec" ? sortDir : false}>
                                            <TableSortLabel
                                                active={sortField === "avgDwellSec"}
                                                direction={sortField === "avgDwellSec" ? sortDir : "desc"}
                                                onClick={() => handleSort("avgDwellSec")}
                                            >
                                                {t("oversightColMeanDwell")}
                                            </TableSortLabel>
                                        </TableCell>
                                        <TableCell align="right" sortDirection={sortField === "secondaryInspectionRatePct" ? sortDir : false}>
                                            <TableSortLabel
                                                active={sortField === "secondaryInspectionRatePct"}
                                                direction={sortField === "secondaryInspectionRatePct" ? sortDir : "desc"}
                                                onClick={() => handleSort("secondaryInspectionRatePct")}
                                            >
                                                {t("oversightColCommentSecondary")}
                                            </TableSortLabel>
                                        </TableCell>
                                        <TableCell align="right" sortDirection={sortField === "distinctCodeCount" ? sortDir : false}>
                                            <TableSortLabel
                                                active={sortField === "distinctCodeCount"}
                                                direction={sortField === "distinctCodeCount" ? sortDir : "desc"}
                                                onClick={() => handleSort("distinctCodeCount")}
                                            >
                                                {t("oversightColDistinctCodes")}
                                            </TableSortLabel>
                                        </TableCell>
                                        <TableCell sortDirection={sortField === "attentionFlags" ? sortDir : false}>
                                            <TableSortLabel
                                                active={sortField === "attentionFlags"}
                                                direction={sortField === "attentionFlags" ? sortDir : "desc"}
                                                onClick={() => handleSort("attentionFlags")}
                                            >
                                                {t("oversightColAttentionFlags")}
                                            </TableSortLabel>
                                        </TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {filteredAndSortedOperators.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={9} align="center" sx={{py: 3}}>
                                                <Typography variant="body2" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    {t("oversightNoOperators")}
                                                </Typography>
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredAndSortedOperators.map((op) => {
                                            const statusMeta = getAccountStatusChipMeta(op.accountStatus, t);
                                            const dwellDisplay = op.observedDwellSamples > 0 && op.avgDwellSec !== null
                                                ? formatDurationSeconds(op.avgDwellSec, naLabel)
                                                : naLabel;
                                            const flagDetailByCode = new Map(
                                                op.attentionFlagDetails.map((detail) => [detail.code, detail]),
                                            );
                                            return (
                                                <TableRow
                                                    key={op.username}
                                                    hover
                                                    data-testid={`oversight-operator-row-${op.username}`}
                                                    sx={{"& td": {fontVariantNumeric: "tabular-nums"}}}
                                                >
                                                    <TableCell>
                                                        <Stack
                                                            direction="row"
                                                            spacing={0.75}
                                                            useFlexGap
                                                            sx={{
                                                                alignItems: "center",
                                                                flexWrap: "wrap"
                                                            }}>
                                                            <Typography variant="body2" sx={{
                                                                fontWeight: 600
                                                            }}>
                                                                {op.username}
                                                            </Typography>
                                                            <Chip
                                                                size="small"
                                                                variant="outlined"
                                                                color={statusMeta.color}
                                                                label={statusMeta.label}
                                                                data-testid={statusMeta.testId}
                                                                sx={{height: 20, fontSize: "0.7rem"}}
                                                            />
                                                        </Stack>
                                                        {op.displayName && op.displayName !== op.username && (
                                                            <Typography
                                                                variant="caption"
                                                                sx={{
                                                                    color: "text.secondary",
                                                                    display: "block"
                                                                }}>
                                                                {op.displayName}
                                                            </Typography>
                                                        )}
                                                    </TableCell>
                                                    <TableCell align="right">
                                                        <Typography variant="body2" sx={{
                                                            fontWeight: 600
                                                        }}>
                                                            {op.totalActions.toLocaleString(locale)}
                                                        </Typography>
                                                        <Typography
                                                            variant="caption"
                                                            sx={{
                                                                color: "text.secondary",
                                                                display: "block"
                                                            }}>
                                                            {op.uniqueAlarmsTouched.toLocaleString(locale)} {t("oversightAlarmsShort")}
                                                        </Typography>
                                                    </TableCell>
                                                    <TableCell align="right">
                                                        <Typography variant="body2">
                                                            {op.initialTriageCount} / {op.reAdjudicationCount}
                                                        </Typography>
                                                        <Typography
                                                            variant="caption"
                                                            sx={{
                                                                color: "text.secondary",
                                                                display: "block"
                                                            }}>
                                                            {t("oversightRevisionsOverturnShort", {
                                                                revisions: op.dispositionRevisionCount,
                                                                pct: op.overturnRatePct.toFixed(1),
                                                            })}
                                                        </Typography>
                                                    </TableCell>
                                                    <TableCell align="right">
                                                        <Typography
                                                            variant="body2"
                                                            color={op.bulkRatioPct >= 50 ? "warning.main" : "text.primary"}
                                                            sx={{
                                                                fontWeight: op.bulkRatioPct >= 50 ? 700 : 500
                                                            }}
                                                        >
                                                            {op.bulkRatioPct.toFixed(1)}%
                                                        </Typography>
                                                        <Typography
                                                            variant="caption"
                                                            sx={{
                                                                color: "text.secondary",
                                                                display: "block"
                                                            }}>
                                                            {op.bulkActionCount} / {op.singleActionCount}
                                                        </Typography>
                                                    </TableCell>
                                                    <TableCell align="right">
                                                        <Typography variant="body2">
                                                            {formatDurationSeconds(op.latencyP50Sec, naLabel)}
                                                        </Typography>
                                                        <Typography
                                                            variant="caption"
                                                            sx={{
                                                                color: "text.secondary",
                                                                display: "block"
                                                            }}>
                                                            P90: {formatDurationSeconds(op.latencyP90Sec, naLabel)}
                                                        </Typography>
                                                    </TableCell>
                                                    <TableCell align="right" data-testid={`oversight-dwell-${op.username}`}>
                                                        <Typography variant="body2">
                                                            {dwellDisplay}
                                                        </Typography>
                                                        {op.observedDwellSamples > 0 && (
                                                            <Typography
                                                                variant="caption"
                                                                sx={{
                                                                    color: "text.secondary",
                                                                    display: "block"
                                                                }}>
                                                                n={op.observedDwellSamples}
                                                            </Typography>
                                                        )}
                                                    </TableCell>
                                                    <TableCell align="right">
                                                        <Typography variant="body2">
                                                            {op.commentRatePct !== null ? `${op.commentRatePct.toFixed(0)}%` : "—"} / {op.secondaryInspectionRatePct.toFixed(0)}%
                                                        </Typography>
                                                    </TableCell>
                                                    <TableCell align="right">
                                                        <Typography variant="body2">
                                                            {op.distinctCodeCount}
                                                        </Typography>
                                                        {op.dominantCode !== null && (
                                                            <Typography
                                                                variant="caption"
                                                                sx={{
                                                                    color: "text.secondary",
                                                                    display: "block"
                                                                }}>
                                                                #{op.dominantCode} ({op.dominantCodeSharePct.toFixed(0)}%)
                                                            </Typography>
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        {op.attentionFlags.length === 0 ? (
                                                            <Chip
                                                                size="small"
                                                                variant="outlined"
                                                                color="success"
                                                                icon={<VerifiedUserRoundedIcon fontSize="small"/>}
                                                                label={t("oversightNoFlags")}
                                                                sx={{height: 22, fontSize: "0.72rem"}}
                                                            />
                                                        ) : (
                                                            <Stack direction="row" spacing={0.5} useFlexGap sx={{
                                                                flexWrap: "wrap"
                                                            }}>
                                                                {op.attentionFlags.map((flag) => {
                                                                    const meta = getAttentionFlagMeta(flag, t);
                                                                    const detail = flagDetailByCode.get(flag);
                                                                    const chip = (
                                                                        <Chip
                                                                            key={flag}
                                                                            size="small"
                                                                            color={meta.color}
                                                                            variant={meta.color === "error" ? "filled" : "outlined"}
                                                                            label={meta.label}
                                                                            data-testid={`oversight-flag-${flag}`}
                                                                            sx={{height: 22, fontSize: "0.7rem", fontWeight: 600}}
                                                                        />
                                                                    );
                                                                    return detail?.summary ? (
                                                                        <Tooltip key={flag} title={detail.summary} arrow>
                                                                            {chip}
                                                                        </Tooltip>
                                                                    ) : chip;
                                                                })}
                                                            </Stack>
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })
                                    )}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Paper>

                    {/* RECENT BULK & RAPID-BURST BATCHES TABLE */}
                    <Paper variant="outlined" sx={{borderRadius: 2, overflow: "hidden"}} data-testid="oversight-batches-table">
                        <Box sx={{p: 2, borderBottom: 1, borderColor: "divider"}}>
                            <Typography variant="subtitle1" sx={{
                                fontWeight: 700
                            }}>
                                {t("oversightBatchesTableTitle")}
                            </Typography>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("oversightBatchesTableSubtitle")}
                            </Typography>
                        </Box>

                        <TableContainer sx={{overflowX: "auto"}}>
                            <Table size="small" aria-label={t("oversightBatchesTableTitle")}>
                                <TableHead>
                                    <TableRow>
                                        <TableCell>{t("timestamp")}</TableCell>
                                        <TableCell>{t("oversightColOperator")}</TableCell>
                                        <TableCell align="right">{t("oversightColBatchCount")}</TableCell>
                                        <TableCell>{t("adjudicationCode")}</TableCell>
                                        <TableCell align="center">{t("oversightColNeutron")}</TableCell>
                                        <TableCell>{t("oversightColLanes")}</TableCell>
                                        <TableCell>{t("oversightColContext")}</TableCell>
                                        <TableCell>{t("oversightColCommentSummary")}</TableCell>
                                    </TableRow>
                                </TableHead>
                                <TableBody>
                                    {activePayload.recentBulkBatches.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={8} align="center" sx={{py: 3}}>
                                                <Typography variant="body2" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    {t("oversightNoBatches")}
                                                </Typography>
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        activePayload.recentBulkBatches.map((batch: OperatorBulkBatchRecord) => {
                                            const lanesText = batch.laneNames.length > 0
                                                ? batch.laneNames.join(", ")
                                                : "—";
                                            const contextTooltip = batch.overlappingContextSummary
                                                || (batch.overlappingContextCodes.length > 0
                                                    ? batch.overlappingContextCodes.join(", ")
                                                    : t("oversightBatchContextTooltip"));
                                            return (
                                                <TableRow
                                                    key={batch.batchId}
                                                    hover
                                                    data-testid={`oversight-batch-row-${batch.batchId}`}
                                                    sx={{"& td": {fontVariantNumeric: "tabular-nums"}}}
                                                >
                                                    <TableCell sx={{whiteSpace: "nowrap"}}>
                                                        <Typography variant="body2">
                                                            {formatTimestamp(batch.startedAt)}
                                                        </Typography>
                                                        {batch.durationSec > 0 && (
                                                            <Typography
                                                                variant="caption"
                                                                sx={{
                                                                    color: "text.secondary",
                                                                    display: "block"
                                                                }}>
                                                                {formatDurationSeconds(batch.durationSec, naLabel)}
                                                            </Typography>
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        <Stack
                                                            direction="row"
                                                            spacing={0.75}
                                                            useFlexGap
                                                            sx={{
                                                                alignItems: "center",
                                                                flexWrap: "wrap"
                                                            }}>
                                                            <Typography variant="body2" sx={{
                                                                fontWeight: 600
                                                            }}>
                                                                {batch.username}
                                                            </Typography>
                                                            {batch.rapidBurstDetected && (
                                                                <Chip
                                                                    size="small"
                                                                    color="warning"
                                                                    variant="outlined"
                                                                    label={t("oversightBatchRapidBurstChip")}
                                                                    sx={{height: 20, fontSize: "0.68rem"}}
                                                                />
                                                            )}
                                                        </Stack>
                                                    </TableCell>
                                                    <TableCell align="right">
                                                        <Typography variant="body2" sx={{
                                                            fontWeight: 700
                                                        }}>
                                                            {batch.eventCount}
                                                        </Typography>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Typography variant="body2">
                                                            {formatDispositionCodeLabel(batch.primaryCode, batch.primaryCodeLabel, t)}
                                                        </Typography>
                                                    </TableCell>
                                                    <TableCell align="center">
                                                        {batch.neutronAlarmCount > 0 ? (
                                                            <Chip
                                                                size="small"
                                                                color="error"
                                                                icon={<WarningAmberRoundedIcon fontSize="small"/>}
                                                                label={t("oversightBatchNeutronBadge", {count: batch.neutronAlarmCount})}
                                                                data-testid="batch-neutron-badge"
                                                                sx={{fontWeight: 700, height: 22}}
                                                            />
                                                        ) : (
                                                            <Typography variant="body2" sx={{
                                                                color: "text.secondary"
                                                            }}>0</Typography>
                                                        )}
                                                    </TableCell>
                                                    <TableCell sx={{maxWidth: 180}}>
                                                        <Tooltip title={lanesText} arrow>
                                                            <Typography variant="body2" noWrap>
                                                                {lanesText}
                                                            </Typography>
                                                        </Tooltip>
                                                    </TableCell>
                                                    <TableCell>
                                                        {batch.overlappingFaultOrWeatherContext ? (
                                                            <Tooltip title={contextTooltip} arrow>
                                                                <Chip
                                                                    size="small"
                                                                    color="info"
                                                                    variant="filled"
                                                                    icon={<WbCloudyRoundedIcon fontSize="small"/>}
                                                                    label={t("oversightBatchContextBadge")}
                                                                    data-testid="batch-context-badge"
                                                                    sx={{fontWeight: 600, height: 22}}
                                                                />
                                                            </Tooltip>
                                                        ) : (
                                                            <Chip
                                                                size="small"
                                                                variant="outlined"
                                                                label={t("oversightBatchNoContextBadge")}
                                                                data-testid="batch-no-context-badge"
                                                                sx={{height: 22, fontSize: "0.72rem", color: "text.secondary"}}
                                                            />
                                                        )}
                                                    </TableCell>
                                                    <TableCell sx={{maxWidth: 260}}>
                                                        <Typography variant="body2" color={batch.commentSummary ? "text.primary" : "text.secondary"}>
                                                            {batch.commentSummary || "—"}
                                                        </Typography>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })
                                    )}
                                </TableBody>
                            </Table>
                        </TableContainer>
                    </Paper>
                </>
            )}
        </Stack>
    );
}
