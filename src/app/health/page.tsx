"use client";

import React, {useCallback, useContext, useEffect, useId, useMemo, useState} from "react";
import {SearchParamsContext} from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    IconButton,
    InputAdornment,
    Paper,
    Snackbar,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TextField,
    Tooltip,
    Typography,
} from "@mui/material";
import OverflowTabs from "@/app/_components/common/OverflowTabs";
import BatteryAlertRounded from "@mui/icons-material/BatteryAlertRounded";
import BuildCircleRounded from "@mui/icons-material/BuildCircleRounded";
import CampaignRounded from "@mui/icons-material/CampaignRounded";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import ClearRounded from "@mui/icons-material/ClearRounded";
import CompareArrowsRounded from "@mui/icons-material/CompareArrowsRounded";
import DnsRounded from "@mui/icons-material/DnsRounded";
import DownloadRounded from "@mui/icons-material/DownloadRounded";
import ErrorRounded from "@mui/icons-material/ErrorRounded";
import ExpandLessRounded from "@mui/icons-material/ExpandLessRounded";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import AccountTreeRounded from "@mui/icons-material/AccountTreeRounded";
import GridViewRounded from "@mui/icons-material/GridViewRounded";
import LockRounded from "@mui/icons-material/LockRounded";
import MonitorHeartRounded from "@mui/icons-material/MonitorHeartRounded";
import OpenInNewRounded from "@mui/icons-material/OpenInNewRounded";
import PowerOffRounded from "@mui/icons-material/PowerOffRounded";
import RadioButtonUncheckedRounded from "@mui/icons-material/RadioButtonUncheckedRounded";
import SearchRounded from "@mui/icons-material/SearchRounded";
import VideocamRounded from "@mui/icons-material/VideocamRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";

import {useLanguage} from "@/app/contexts/LanguageContext";
import {useUpsStatusContext} from "@/app/contexts/UpsStatusContext";
import {downloadSiteReference} from "@/lib/data/oscar/AdminApi";
import {classifyDiagnosticTarget} from "@/lib/data/oscar/diagnosticsI18n";
import {exportSupportBundle} from "@/lib/data/oscar/SupportDiagnostics";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import LaneWebRelayDialog from "@/app/_components/webrelay/LaneWebRelayDialog";
import GatewayTlsStatusBanner from "@/app/_components/health/GatewayTlsStatusBanner";
import UpsStatusPanel, {
    getUpsOperatorMessage,
    getUpsStatusLabel,
} from "@/app/_components/health/UpsStatusPanel";
import SubsystemDiagnosticsConsole, {
    isIndicatorOpenOnHealth,
} from "@/app/_components/health/SubsystemDiagnosticsConsole";
import FleetHealthMatrixHeatmap from "@/app/_components/health/FleetHealthMatrixHeatmap";
import MobileHealthStrip from "@/app/_components/health/MobileHealthStrip";
import HostHardwareHealthCard from "@/app/_components/health/HostHardwareHealthCard";
import StorageMaintenanceHealthCard from "@/app/_components/health/StorageMaintenanceHealthCard";
import HostAdminConsole from "@/app/_components/health/HostAdminConsole";
import HistoricalBackfillBanner, {
    HistoricalBackfillFooter,
} from "@/app/_components/health/HistoricalBackfillBanner";
import AssessmentRulesPanel from "@/app/_components/health/AssessmentRulesPanel";
import FleetBenchmarkPanel from "@/app/_components/national/FleetBenchmarkPanel";
import {useSubsystemDiagnostics} from "@/app/_components/health/useSubsystemDiagnostics";
import {
    getCachedSessionInfo,
    subscribeSessionInfo,
    type OscarSessionInfo,
} from "@/lib/data/oscar/AuthSessionApi";
import {
    fetchGatewayTlsStatusSafe,
    type GatewayTlsStatus,
} from "@/lib/data/oscar/GatewayTlsApi";
import {
    fetchUpsStatusSafe,
    isUpsCriticalState,
    OSCAR_UPS_STATUS_REFRESH_EVENT,
    type UpsPowerStatus,
} from "@/lib/data/oscar/UpsStatusApi";
import {
    OSCAR_SANDBOX_TELEMETRY_EVENT,
} from "@/lib/data/oscar/TrainingSandboxApi";
import type {DiagnosticSeverity} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {
    DEFAULT_OCCUPANCY_THRESHOLD_MINUTES,
    deriveLaneHealthRows,
    formatHealthDuration,
    summarizeLaneHealth,
    useLaneHealth,
    type ComponentHealth,
    type ConnectionState,
    type TelemetryState,
} from "@/lib/data/oscar/useLaneHealth";

type HealthTabId = "live" | "issues" | "fleet" | "infrastructure";
type LiveLaneFilter = "all" | "attention" | "healthy" | "faulted" | "disconnected" | "unknown" | "maintenance";

interface LaneMaintenanceSummary {
    total: number;
    critical: number;
    maintenance: number;
    advisory: number;
    deferred: number;
    active: number;
    highestSeverity: DiagnosticSeverity;
}

const VALID_HEALTH_TABS = new Set<HealthTabId>(["live", "issues", "fleet", "infrastructure"]);

function parseHealthTabValue(raw: string | null | undefined): HealthTabId | null {
    const normalized = raw?.trim().toLowerCase() ?? "";
    return VALID_HEALTH_TABS.has(normalized as HealthTabId) ? (normalized as HealthTabId) : null;
}

function parseHealthTabFromLocation(): HealthTabId {
    if (typeof window === "undefined") {
        return "live";
    }
    try {
        const parsed = parseHealthTabValue(new URLSearchParams(window.location.search).get("tab"));
        if (parsed) {
            return parsed;
        }
    } catch {
        // Ignore malformed URLs in embedded harnesses
    }
    return "live";
}

function writeHealthTabToLocation(tab: HealthTabId): void {
    if (typeof window === "undefined") {
        return;
    }
    try {
        const url = new URL(window.location.href);
        url.searchParams.set("tab", tab);
        window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
    } catch {
        // Ignore history restrictions in embedded test harnesses
    }
}

function StatusIndicator({component, labels}: {
    component: ComponentHealth;
    labels: Record<ConnectionState, string>;
}) {
    const color = component.state === "online" ? "success.main" : component.state === "offline" ? "error.main" : "text.disabled";
    const text = labels[component.state];

    return (
        <Tooltip title={`${component.label}: ${text}`}>
            <Chip
                size="small"
                variant="outlined"
                icon={<Box component="span" sx={{width: 9, height: 9, borderRadius: "50%", bgcolor: color}}/>}
                label={`${component.label} · ${text}`}
                sx={{
                    borderColor: component.state === "unknown" ? "divider" : color,
                    "& .MuiChip-icon": {ml: 1},
                }}
            />
        </Tooltip>
    );
}

function FaultIndicator({label, state, faultText, clearText, unknownText}: {
    label: string;
    state: TelemetryState;
    faultText: string;
    clearText: string;
    unknownText: string;
}) {
    const active = state === "active";
    const unknown = state === "unknown";
    return (
        <Chip
            size="small"
            color={active ? "error" : "default"}
            variant={active ? "filled" : "outlined"}
            icon={active ? <ErrorRounded/> : unknown ? <RadioButtonUncheckedRounded/> : <CheckCircleRounded/>}
            label={`${label}: ${active ? faultText : unknown ? unknownText : clearText}`}
            sx={{fontWeight: active ? 700 : 400, opacity: unknown ? 0.72 : 1}}
        />
    );
}

export default function HealthPage() {
    const {language, t} = useLanguage();
    const intlLocale = getIntlLocale(language);
    const dataSourceCtx = useContext(DataSourceContext);
    const nextSearchParams = useContext(SearchParamsContext);
    const upsCtx = useUpsStatusContext();
    const activeViewKey = dataSourceCtx?.activeViewKey ?? null;
    const contextSession = dataSourceCtx?.currentSession ?? null;
    const tabIdPrefix = useId();

    const [now, setNow] = useState(Date.now());
    const [cachedSession, setCachedSession] = useState<OscarSessionInfo | null>(() => getCachedSessionInfo());
    const effectiveSession = cachedSession ?? contextSession;
    const sessionIsAdmin = Boolean(effectiveSession?.isAdmin);
    const webRelayLabels = useMemo(
        () => ({
            primary: t("webrelayChipPrimary"),
            ancillary: t("webrelayChipAncillary"),
        }),
        [t],
    );
    const {
        lanes,
        isLoading,
        thresholdMinutes,
        webRelayByLane,
        applyWebRelayEntries,
        webRelayIsAdmin,
    } = useLaneHealth({
        pollWebRelaysForAdmin: sessionIsAdmin,
        webRelayLabels,
    });

    const isAdmin = Boolean(sessionIsAdmin || webRelayIsAdmin);
    const canAcknowledge = Boolean(effectiveSession?.isAdmin || effectiveSession?.canAdjudicate || webRelayIsAdmin);
    const hasSession = Boolean(effectiveSession);

    const nextTabParam = nextSearchParams?.get("tab") ?? null;
    const [activeTab, setActiveTab] = useState<HealthTabId>(
        () => parseHealthTabValue(nextTabParam) ?? parseHealthTabFromLocation(),
    );
    const [liveFilter, setLiveFilter] = useState<LiveLaneFilter>("all");
    const [liveSearch, setLiveSearch] = useState("");
    const [issuesLaneFilter, setIssuesLaneFilter] = useState<string | null>(null);
    const [includeDismissed, setIncludeDismissed] = useState(false);

    const [webRelayDialogOpen, setWebRelayDialogOpen] = useState(false);
    const [webRelayDialogLane, setWebRelayDialogLane] = useState<string | undefined>(undefined);
    const [fleetBenchmarkExpanded, setFleetBenchmarkExpanded] = useState(false);
    const [gatewayTlsStatus, setGatewayTlsStatus] = useState<GatewayTlsStatus | null>(null);
    const [localUpsStatus, setLocalUpsStatus] = useState<UpsPowerStatus | null>(null);
    const [exportingSiteRef, setExportingSiteRef] = useState(false);
    const [exportingSupportBundle, setExportingSupportBundle] = useState(false);
    const [siteRefFeedback, setSiteRefFeedback] = useState<{severity: "success" | "warning" | "error"; message: string} | null>(null);

    const upsStatus = upsCtx.provided ? upsCtx.upsStatus : localUpsStatus;

    // Single shared GET /sensorhub/oscar/diagnostics/subsystems request feeding posture strip + all 4 tabs
    const {
        data: diagnosticsData,
        setData: setDiagnosticsData,
        isRefreshing: diagnosticsRefreshing,
        refresh: refreshDiagnostics,
        backfillActionPending,
        backfillActionError,
        backfillStatusAnnouncement,
        handleBackfillAction,
    } = useSubsystemDiagnostics({
        enabled: hasSession,
        domain: "ALL",
        view: activeViewKey,
        includeDismissed,
        windowDays: 30,
        isAdmin,
    });

    const selectHealthTab = useCallback((nextTab: HealthTabId) => {
        setActiveTab(nextTab);
        writeHealthTabToLocation(nextTab);
    }, []);

    const jumpToLaneIssues = useCallback((laneName: string) => {
        setIssuesLaneFilter(laneName);
        selectHealthTab("issues");
    }, [selectHealthTab]);

    useEffect(() => {
        const parsedFromRouter = parseHealthTabValue(nextTabParam);
        if (parsedFromRouter) {
            setActiveTab(parsedFromRouter);
            return;
        }
        const parsedFromLocation = parseHealthTabValue(
            typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("tab") : null,
        );
        if (parsedFromLocation) {
            setActiveTab(parsedFromLocation);
        }
    }, [nextTabParam]);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const onPopState = () => {
            setActiveTab(parseHealthTabFromLocation());
        };
        window.addEventListener("popstate", onPopState);
        return () => window.removeEventListener("popstate", onPopState);
    }, []);

    const refreshGatewayTlsNow = useCallback(() => {
        if (!hasSession) return;
        void fetchGatewayTlsStatusSafe().then((payload) => {
            if (payload) {
                setGatewayTlsStatus(payload);
            }
        });
    }, [hasSession]);

    const refreshUpsStatusNow = useCallback(() => {
        if (upsCtx.provided) {
            upsCtx.refreshUpsStatusNow();
            return;
        }
        if (!hasSession) return;
        void fetchUpsStatusSafe().then((payload) => {
            setLocalUpsStatus(payload);
        });
    }, [hasSession, upsCtx]);

    useEffect(() => {
        if (!hasSession) {
            setGatewayTlsStatus(null);
            return;
        }
        let active = true;
        const controller = new AbortController();
        const pollTls = async () => {
            const payload = await fetchGatewayTlsStatusSafe({signal: controller.signal});
            if (active && payload) {
                setGatewayTlsStatus(payload);
            }
        };
        void pollTls();
        const interval = window.setInterval(() => {
            void pollTls();
        }, 15 * 60 * 1000);
        return () => {
            active = false;
            controller.abort();
            window.clearInterval(interval);
        };
    }, [hasSession]);

    // Fallback local UPS poller ONLY when mounted standalone without Navbar's UpsStatusContext
    useEffect(() => {
        if (upsCtx.provided) {
            return;
        }
        if (!hasSession) {
            setLocalUpsStatus(null);
            return;
        }
        let active = true;
        let inFlightController: AbortController | null = null;
        const pollUps = async () => {
            if (typeof document !== "undefined" && document.visibilityState === "hidden") {
                return;
            }
            inFlightController?.abort();
            const controller = new AbortController();
            inFlightController = controller;
            const payload = await fetchUpsStatusSafe({signal: controller.signal});
            if (active && !controller.signal.aborted) {
                setLocalUpsStatus(payload);
            }
        };
        void pollUps();
        const interval = window.setInterval(() => {
            void pollUps();
        }, 15_000);
        const onVisibilityChange = () => {
            if (document.visibilityState === "visible") {
                void pollUps();
            }
        };
        const onImmediateRefresh = () => {
            void pollUps();
        };
        if (typeof document !== "undefined") {
            document.addEventListener("visibilitychange", onVisibilityChange);
        }
        if (typeof window !== "undefined") {
            window.addEventListener(OSCAR_SANDBOX_TELEMETRY_EVENT, onImmediateRefresh);
            window.addEventListener(OSCAR_UPS_STATUS_REFRESH_EVENT, onImmediateRefresh);
        }
        return () => {
            active = false;
            inFlightController?.abort();
            window.clearInterval(interval);
            if (typeof document !== "undefined") {
                document.removeEventListener("visibilitychange", onVisibilityChange);
            }
            if (typeof window !== "undefined") {
                window.removeEventListener(OSCAR_SANDBOX_TELEMETRY_EVENT, onImmediateRefresh);
                window.removeEventListener(OSCAR_UPS_STATUS_REFRESH_EVENT, onImmediateRefresh);
            }
        };
    }, [hasSession, upsCtx.provided]);

    const hasOccupiedLane = useMemo(
        () => lanes.some((lane) => lane.occupancyState === "occupied"),
        [lanes],
    );

    useEffect(() => {
        if (activeTab !== "live" || !hasOccupiedLane) {
            return;
        }
        setNow(Date.now());
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => window.clearInterval(timer);
    }, [activeTab, hasOccupiedLane]);

    useEffect(() => {
        setCachedSession(getCachedSessionInfo());
        return subscribeSessionInfo((sess) => {
            setCachedSession(sess);
        });
    }, []);

    const laneRows = useMemo(
        () => deriveLaneHealthRows(lanes, now, thresholdMinutes),
        [lanes, now, thresholdMinutes],
    );
    const summary = useMemo(() => summarizeLaneHealth(laneRows), [laneRows]);

    // Open maintenance indicators summary + per-lane lookup
    const openIndicators = useMemo(
        () => (diagnosticsData?.indicators ?? []).filter((ind) => isIndicatorOpenOnHealth(ind.state)),
        [diagnosticsData?.indicators],
    );

    const issuesPosture = useMemo(() => {
        let critical = 0;
        let maintenance = 0;
        let advisory = 0;
        let deferred = 0;
        for (const ind of openIndicators) {
            if (ind.state === "DEFERRED_MAINTENANCE") {
                deferred += 1;
            }
            if (ind.severity === "CRITICAL") {
                critical += 1;
            } else if (ind.severity === "MAINTENANCE") {
                maintenance += 1;
            } else {
                advisory += 1;
            }
        }
        return {
            total: openIndicators.length,
            critical,
            maintenance,
            advisory,
            deferred,
        };
    }, [openIndicators]);

    const maintenanceByLaneKey = useMemo(() => {
        const map = new Map<string, LaneMaintenanceSummary>();
        const rank: Record<DiagnosticSeverity, number> = {CRITICAL: 3, MAINTENANCE: 2, ADVISORY: 1};
        for (const ind of openIndicators) {
            const key = String(ind.targetLabel ?? "").trim().toLowerCase();
            if (!key) continue;
            let entry = map.get(key);
            if (!entry) {
                entry = {
                    total: 0,
                    critical: 0,
                    maintenance: 0,
                    advisory: 0,
                    deferred: 0,
                    active: 0,
                    highestSeverity: ind.severity,
                };
                map.set(key, entry);
            }
            entry.total += 1;
            if (ind.severity === "CRITICAL") entry.critical += 1;
            else if (ind.severity === "MAINTENANCE") entry.maintenance += 1;
            else entry.advisory += 1;
            if (ind.state === "DEFERRED_MAINTENANCE") entry.deferred += 1;
            else entry.active += 1;
            if ((rank[ind.severity] ?? 0) > (rank[entry.highestSeverity] ?? 0)) {
                entry.highestSeverity = ind.severity;
            }
        }
        return map;
    }, [openIndicators]);

    const getLaneMaintenance = useCallback(
        (laneName: string): LaneMaintenanceSummary | null =>
            maintenanceByLaneKey.get(laneName.trim().toLowerCase()) ?? null,
        [maintenanceByLaneKey],
    );

    const filterCounts = useMemo(() => {
        let attention = 0;
        let healthy = 0;
        let maintenanceLanes = 0;
        let onlineCount = 0;
        for (const lane of laneRows) {
            const hasMaint = (getLaneMaintenance(lane.laneName)?.total ?? 0) > 0;
            if (hasMaint) maintenanceLanes += 1;
            if (lane.hasFault || lane.hasOfflineComponent || hasMaint) attention += 1;
            if (!lane.hasFault && !lane.hasOfflineComponent && !lane.hasUnknownTelemetry && !hasMaint) {
                healthy += 1;
            }
            if (!lane.hasOfflineComponent && lane.rpm.state === "online") onlineCount += 1;
        }
        return {attention, healthy, maintenanceLanes, onlineCount};
    }, [getLaneMaintenance, laneRows]);

    const filteredLaneRows = useMemo(() => {
        const query = liveSearch.trim().toLowerCase();
        return laneRows.filter((lane) => {
            const hasMaint = (getLaneMaintenance(lane.laneName)?.total ?? 0) > 0;
            switch (liveFilter) {
                case "attention":
                    if (!lane.hasFault && !lane.hasOfflineComponent && !hasMaint) return false;
                    break;
                case "healthy":
                    if (lane.hasFault || lane.hasOfflineComponent || lane.hasUnknownTelemetry || hasMaint) return false;
                    break;
                case "faulted":
                    if (!lane.hasFault) return false;
                    break;
                case "disconnected":
                    if (!lane.hasOfflineComponent) return false;
                    break;
                case "unknown":
                    if (!lane.hasUnknownTelemetry) return false;
                    break;
                case "maintenance":
                    if (!hasMaint) return false;
                    break;
                default:
                    break;
            }
            if (query) {
                const haystack = `${lane.laneName} ${lane.nodeName}`.toLowerCase();
                if (!haystack.includes(query)) return false;
            }
            return true;
        });
    }, [getLaneMaintenance, laneRows, liveFilter, liveSearch]);

    const thresholdSummaryLabel = useMemo(() => {
        const thresholds = Array.from(new Set(
            laneRows.map((lane) => lane.extendedOccupancyThresholdMinutes ?? DEFAULT_OCCUPANCY_THRESHOLD_MINUTES),
        )).sort((a, b) => a - b);
        if (thresholds.length === 0) {
            return `${DEFAULT_OCCUPANCY_THRESHOLD_MINUTES} ${t("minutes")}`;
        }
        if (thresholds.length === 1) {
            return `${thresholds[0]} ${t("minutes")}`;
        }
        return `${thresholds[0]}–${thresholds[thresholds.length - 1]} ${t("minutes")}`;
    }, [laneRows, t]);

    const openWebRelayForLane = (laneName?: string) => {
        setWebRelayDialogLane(laneName);
        setWebRelayDialogOpen(true);
    };

    const toggleLiveFilter = (target: LiveLaneFilter) => {
        setLiveFilter((prev) => (prev === target && target !== "all" ? "all" : target));
    };

    // Urgent-only callouts above tabs
    const isTlsExpiringOrExpired = Boolean(
        gatewayTlsStatus?.available
        && (gatewayTlsStatus.status === "WARNING"
            || gatewayTlsStatus.status === "CRITICAL"
            || gatewayTlsStatus.status === "EXPIRED"),
    );
    const isUpsOnBattery = Boolean(
        upsStatus?.configured
        && (upsStatus.onBattery
            || upsStatus.status === "ON_BATTERY"
            || upsStatus.status === "LOW_BATTERY"
            || upsStatus.status === "SHUTTING_DOWN"),
    );
    const isBackfillBannerActive = Boolean(
        diagnosticsData?.backfill
        && (diagnosticsData.backfill.state === "RUNNING"
            || diagnosticsData.backfill.state === "PAUSED"
            || diagnosticsData.backfill.state === "FAILED"),
    );

    const matrixCounts = useMemo(() => {
        const matrixRows = diagnosticsData?.fleetMatrix?.rows;
        if (!Array.isArray(matrixRows)) {
            return null;
        }
        let lanes = 0;
        let mobile = 0;
        let hosts = 0;
        for (const row of matrixRows) {
            const dest = classifyDiagnosticTarget({
                targetUid: row.targetUid,
                targetLabel: row.label,
                domain: row.domain,
                equipmentFamily: row.equipmentFamily,
            });
            if (dest === "fleet") mobile += 1;
            else if (dest === "infrastructure") hosts += 1;
            else if (dest === "lane") lanes += 1;
        }
        return {lanes, mobile, hosts};
    }, [diagnosticsData?.fleetMatrix?.rows]);

    const mobileUnitCount = Math.max(
        diagnosticsData?.mobileUnits?.length ?? 0,
        laneRows.filter((lane) => lane.mobile).length,
        matrixCounts?.mobile ?? 0,
    );
    const fleetLaneCount =
        matrixCounts !== null ? matrixCounts.lanes : laneRows.filter((lane) => !lane.mobile).length;
    const hostSnapshot = diagnosticsData?.hostSnapshot ?? null;
    const fleetHostCount =
        matrixCounts && matrixCounts.hosts > 0
            ? matrixCounts.hosts
            : (hostSnapshot?.available ? 1 : 0);
    const hasFleetContent = Boolean(
        (diagnosticsData?.fleetMatrix?.rows?.length ?? 0) > 0
        || (diagnosticsData?.mobileUnits?.length ?? 0) > 0,
    );

    const healthTabItems = useMemo(
        () => [
            {
                id: `${tabIdPrefix}-tab-live`,
                value: "live" as HealthTabId,
                label: t("healthTabLive"),
                testId: "health-tab-live",
            },
            {
                id: `${tabIdPrefix}-tab-issues`,
                value: "issues" as HealthTabId,
                label: `${t("healthTabIssues")} (${issuesPosture.total})`,
                testId: "health-tab-issues",
            },
            {
                id: `${tabIdPrefix}-tab-fleet`,
                value: "fleet" as HealthTabId,
                label: t("healthTabFleet"),
                testId: "health-tab-fleet",
            },
            {
                id: `${tabIdPrefix}-tab-infrastructure`,
                value: "infrastructure" as HealthTabId,
                label: t("healthTabInfrastructure"),
                testId: "health-tab-infrastructure",
            },
        ],
        [issuesPosture.total, t, tabIdPrefix],
    );

    const handleHealthTabChange = useCallback(
        (next: HealthTabId) => {
            selectHealthTab(next);
        },
        [selectHealthTab],
    );

    const postureCardSx = (selected: boolean) => (({
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "space-between",
        textAlign: "left",
        gap: 0.5,
        px: 1.5,
        py: 1,
        borderRadius: 1.5,
        border: "1px solid",
        borderColor: selected ? "primary.main" : "divider",
        borderBottomWidth: selected ? 3 : 1,
        bgcolor: "background.paper",
        color: "text.primary",
        cursor: "pointer",
        width: "100%",
        minBlockSize: 64,
        fontFamily: "inherit",
        transition: "border-color 0.15s ease",

        "&:hover": {
            borderColor: "primary.main",
        },

        "&:focus-visible": {
            outline: "2px solid",
            outlineColor: "primary.main",
            outlineOffset: "2px",
        },

        "@media (forced-colors: active)": {
            borderColor: selected ? "Highlight" : "ButtonText",
        }
    }) as const);

    const filterPillSx = (active: boolean, tone: "default" | "success" | "error" | "warning" | "info") => {
        const toneColor = tone === "default" ? "primary" : tone;
        return {
            borderRadius: "999px",
            textTransform: "none",
            fontWeight: 600,
            px: 1.25,
            py: 0.25,
            minBlockSize: 30,
            minInlineSize: 30,
            lineHeight: 1.3,
            whiteSpace: "nowrap",
            "@media (pointer: coarse)": {
                minBlockSize: 44,
                px: 1.5,
            },
            ...(active
                ? {
                    boxShadow: "inset 0 0 0 1px currentColor",
                    "@media (forced-colors: active)": {
                        bgcolor: "Highlight",
                        color: "HighlightText",
                        borderColor: "Highlight",
                    },
                }
                : {
                    borderColor: tone === "default" ? "divider" : `${toneColor}.main`,
                }),
        } as const;
    };

    const renderLaneMaintenanceCell = (laneName: string) => {
        const maint = getLaneMaintenance(laneName);
        if (!maint || maint.total === 0) {
            return (
                <Stack direction="row" spacing={0.5} sx={{
                    alignItems: "center"
                }}>
                    <CheckCircleRounded sx={{fontSize: 16, color: "success.main"}} aria-hidden="true"/>
                    <Typography variant="caption" sx={{
                        color: "text.secondary"
                    }}>
                        {t("diagStateNominal")}
                    </Typography>
                </Stack>
            );
        }

        const allDeferred = maint.active === 0 && maint.deferred > 0;
        const severityLabel = maint.highestSeverity === "CRITICAL"
            ? t("diagSeverityCritical")
            : maint.highestSeverity === "MAINTENANCE"
                ? t("diagSeverityMaintenance")
                : t("diagSeverityAdvisory");
        const badgeLabel = allDeferred
            ? t("healthLaneMaintPending", {count: maint.deferred})
            : t("healthLaneMaintBadge", {count: maint.total, severity: severityLabel});
        const badgeColor: "error" | "warning" | "info" = allDeferred
            ? "info"
            : maint.highestSeverity === "CRITICAL"
                ? "error"
                : maint.highestSeverity === "MAINTENANCE"
                    ? "warning"
                    : "info";

        return (
            <Button
                type="button"
                size="small"
                variant={allDeferred ? "outlined" : "contained"}
                color={badgeColor}
                onClick={() => jumpToLaneIssues(laneName)}
                aria-label={t("healthLaneMaintAria", {count: maint.total, lane: laneName})}
                data-testid={`health-lane-maint-${laneName}`}
                sx={{
                    textTransform: "none",
                    fontWeight: 700,
                    borderRadius: "999px",
                    px: 1.1,
                    py: 0.25,
                    minBlockSize: 28,
                    minInlineSize: 28,
                    whiteSpace: "nowrap",
                    "@media (pointer: coarse)": {
                        minBlockSize: 44,
                    },
                }}
            >
                {badgeLabel}
            </Button>
        );
    };

    const tlsPostureChip = (() => {
        if (!gatewayTlsStatus?.available) return null;
        const days = Math.max(0, Math.floor(gatewayTlsStatus.daysRemaining ?? 0));
        if (gatewayTlsStatus.status === "EXPIRED") {
            return {label: t("healthPostureTlsExpired"), color: "error" as const};
        }
        if (gatewayTlsStatus.status === "WARNING" || gatewayTlsStatus.status === "CRITICAL") {
            return {label: t("healthPostureTlsExpiring", {days}), color: gatewayTlsStatus.status === "CRITICAL" ? "error" as const : "warning" as const};
        }
        return {label: t("healthPostureTlsValid", {days}), color: "success" as const};
    })();

    const upsPostureChip = (() => {
        if (!upsStatus || !upsStatus.configured) {
            return {label: t("healthPostureUpsUnconfigured"), color: "default" as const};
        }
        if (upsStatus.status === "SHUTTING_DOWN" || upsStatus.shutdownInProgress) {
            return {label: t("healthPostureUpsShuttingDown"), color: "error" as const};
        }
        if (upsStatus.status === "LOW_BATTERY" || upsStatus.lowBattery) {
            return {label: t("healthPostureUpsLowBattery"), color: "error" as const};
        }
        if (isUpsOnBattery) {
            return {label: t("healthPostureUpsOnBattery"), color: isUpsCriticalState(upsStatus) ? "error" as const : "warning" as const};
        }
        if (upsStatus.status === "ONLINE") {
            return {label: t("healthPostureUpsOnline"), color: "success" as const};
        }
        return {label: getUpsStatusLabel(upsStatus, t), color: "warning" as const};
    })();

    const tlsValidExpiryDate = gatewayTlsStatus?.notAfter
        ? new Date(gatewayTlsStatus.notAfter).toLocaleDateString(intlLocale, {
            year: "numeric",
            month: "short",
            day: "numeric",
        })
        : "";

    return (
        <Stack spacing={1.75} sx={{pb: 2, minInlineSize: 0}}>
            {/* Page Header */}
            <Stack
                direction={{xs: "column", md: "row"}}
                spacing={1.5}
                sx={{
                    justifyContent: "space-between",
                    alignItems: {xs: "stretch", md: "center"}
                }}>
                <Stack direction="row" spacing={1.5} sx={{
                    alignItems: "center"
                }}>
                    <MonitorHeartRounded color="primary" sx={{fontSize: 34}} aria-hidden="true"/>
                    <Box>
                        <Typography variant="h4" component="h1">{t("stateOfHealth")}</Typography>
                        <Typography variant="body2" sx={{
                            color: "text.secondary"
                        }}>{t("healthDescription")}</Typography>
                    </Box>
                </Stack>
                <Stack
                    direction="row"
                    spacing={1.25}
                    useFlexGap
                    sx={{
                        alignItems: "center",
                        flexWrap: "wrap"
                    }}>
                    <Button
                        type="button"
                        variant="outlined"
                        size="small"
                        disabled={exportingSupportBundle}
                        startIcon={
                            exportingSupportBundle
                                ? <CircularProgress size={14} color="inherit" aria-hidden="true"/>
                                : <DownloadRounded aria-hidden="true"/>
                        }
                        onClick={() => {
                            setExportingSupportBundle(true);
                            const uniqueNodes: any[] = [];
                            const seenNodeIds = new Set<string>();
                            dataSourceCtx?.laneMapRef?.current?.forEach((entry: any) => {
                                const node = entry?.parentNode;
                                const key = node?.id ?? node?.address;
                                if (node && key && !seenNodeIds.has(String(key))) {
                                    seenNodeIds.add(String(key));
                                    uniqueNodes.push(node);
                                }
                            });
                            void exportSupportBundle({
                                nodes: uniqueNodes,
                                route: "/health/",
                                stateSummary: {
                                    configuredNodeCount: uniqueNodes.length,
                                    activeViewKey: activeViewKey ?? null,
                                    viewError: dataSourceCtx?.viewError ?? null,
                                    authenticatedUserPresent: hasSession,
                                },
                            })
                                .then((result) => {
                                    setSiteRefFeedback({
                                        severity: result.backendIncluded ? "success" : "warning",
                                        message: result.backendIncluded
                                            ? t("supportBundleExportSuccess", {file: result.fileName})
                                            : t("supportBundleExportFallback", {file: result.fileName}),
                                    });
                                })
                                .catch(() => {
                                    setSiteRefFeedback({
                                        severity: "error",
                                        message: t("supportBundleExportError"),
                                    });
                                })
                                .finally(() => {
                                    setExportingSupportBundle(false);
                                });
                        }}
                        data-testid="health-export-support-bundle-btn"
                    >
                        {t("exportSupportBundle")}
                    </Button>
                    {isAdmin && (
                        <Button
                            type="button"
                            variant="outlined"
                            size="small"
                            disabled={exportingSiteRef}
                            startIcon={
                                exportingSiteRef
                                    ? <CircularProgress size={14} color="inherit" aria-hidden="true"/>
                                    : <AccountTreeRounded aria-hidden="true"/>
                            }
                            onClick={() => {
                                setExportingSiteRef(true);
                                void downloadSiteReference("html", language)
                                    .then(() => {
                                        setSiteRefFeedback({
                                            severity: "success",
                                            message: t("siteReferenceExportSuccess"),
                                        });
                                    })
                                    .catch(() => {
                                        setSiteRefFeedback({
                                            severity: "error",
                                            message: t("siteReferenceExportError"),
                                        });
                                    })
                                    .finally(() => {
                                        setExportingSiteRef(false);
                                    });
                            }}
                            data-testid="health-export-site-reference-btn"
                        >
                            {t("exportSiteReference")}
                        </Button>
                    )}
                    {isAdmin && laneRows.length > 0 && (
                        <Button
                            type="button"
                            variant="outlined"
                            size="small"
                            startIcon={<CampaignRounded aria-hidden="true"/>}
                            onClick={() => openWebRelayForLane(laneRows[0]?.laneName)}
                            data-testid="webrelay-open-header-btn"
                        >
                            {t("webrelayHeaderButton")}
                        </Button>
                    )}
                    <Paper variant="outlined" sx={{px: 1.5, py: 1}} data-testid="health-threshold-summary">
                        <Stack direction="row" spacing={1.25} sx={{
                            alignItems: "center"
                        }}>
                            <Box>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        display: "block"
                                    }}>
                                    {t("extendedOccupancyThreshold")}
                                </Typography>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.primary",
                                        fontWeight: 500
                                    }}>
                                    {t("configuredInAdminPerLane")}
                                </Typography>
                            </Box>
                            <Chip
                                size="small"
                                color="primary"
                                variant="outlined"
                                label={thresholdSummaryLabel}
                                sx={{fontWeight: 600}}
                            />
                        </Stack>
                    </Paper>
                </Stack>
            </Stack>

            {/* Urgent-only top callouts above the tabs */}
            {isTlsExpiringOrExpired && (
                <GatewayTlsStatusBanner status={gatewayTlsStatus}/>
            )}

            {isUpsOnBattery && upsStatus && !upsCtx.globalUpsBannerActive && (
                <Alert
                    severity={isUpsCriticalState(upsStatus) ? "error" : "warning"}
                    variant="outlined"
                    role="alert"
                    icon={
                        isUpsCriticalState(upsStatus)
                            ? <PowerOffRounded fontSize="small" aria-hidden="true"/>
                            : <BatteryAlertRounded fontSize="small" aria-hidden="true"/>
                    }
                    action={
                        <Button
                            type="button"
                            size="small"
                            color="inherit"
                            variant="outlined"
                            onClick={() => selectHealthTab("infrastructure")}
                            sx={{textTransform: "none", whiteSpace: "nowrap"}}
                        >
                            {t("healthUrgentUpsAction")}
                        </Button>
                    }
                    data-testid="health-urgent-ups-banner"
                >
                    <Typography variant="body2" component="span" sx={{
                        fontWeight: 700
                    }}>
                        {`${t("upsPowerBackup")}: ${getUpsStatusLabel(upsStatus, t)}`}
                    </Typography>
                    <Typography variant="body2" component="span">
                        {` — ${getUpsOperatorMessage(upsStatus, t)}`}
                    </Typography>
                </Alert>
            )}

            {isBackfillBannerActive && (
                <HistoricalBackfillBanner
                    backfill={diagnosticsData?.backfill}
                    isAdmin={isAdmin}
                    actionPending={backfillActionPending}
                    actionError={backfillActionError}
                    onControlAction={isAdmin ? handleBackfillAction : undefined}
                />
            )}

            {/* Compact Single-Row Site Posture Strip (< 12% viewport height) */}
            <Box
                component="section"
                aria-label={t("healthPostureAria")}
                data-testid="health-posture-strip"
                sx={{
                    display: "grid",
                    gridTemplateColumns: {
                        xs: "1fr",
                        sm: "repeat(2, minmax(0, 1fr))",
                        lg: "repeat(4, minmax(0, 1fr))",
                    },
                    gap: 1,
                }}
            >
                <Box
                    component="button"
                    type="button"
                    onClick={() => selectHealthTab("live")}
                    data-testid="health-posture-live"
                    sx={postureCardSx(activeTab === "live")}
                >
                    <Stack direction="row" spacing={0.75} sx={{
                        alignItems: "center"
                    }}>
                        <MonitorHeartRounded fontSize="small" color={summary.faulted > 0 ? "error" : "primary"} aria-hidden="true"/>
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                fontWeight: 700
                            }}>
                            {t("healthPostureLiveTitle")}
                        </Typography>
                    </Stack>
                    <Stack
                        direction="row"
                        spacing={0.75}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
                        <Typography
                            variant="body2"
                            sx={{
                                fontWeight: 700,
                                fontVariantNumeric: "tabular-nums"
                            }}>
                            {t("healthPostureLiveOnline", {online: filterCounts.onlineCount, total: laneRows.length})}
                        </Typography>
                        {summary.faulted > 0 && (
                            <Chip
                                size="small"
                                color="error"
                                label={t("healthPostureLiveFaults", {count: summary.faulted})}
                                sx={{height: 20, fontSize: "0.7rem", fontWeight: 700}}
                            />
                        )}
                        {summary.disconnected > 0 && (
                            <Chip
                                size="small"
                                color="warning"
                                variant="outlined"
                                label={t("healthPostureLiveOffline", {count: summary.disconnected})}
                                sx={{height: 20, fontSize: "0.7rem", fontWeight: 600}}
                            />
                        )}
                    </Stack>
                </Box>

                <Box
                    component="button"
                    type="button"
                    onClick={() => selectHealthTab("issues")}
                    data-testid="health-posture-issues"
                    sx={postureCardSx(activeTab === "issues")}
                >
                    <Stack direction="row" spacing={0.75} sx={{
                        alignItems: "center"
                    }}>
                        <BuildCircleRounded
                            fontSize="small"
                            color={issuesPosture.critical > 0 ? "error" : issuesPosture.total > 0 ? "warning" : "success"}
                            aria-hidden="true"
                        />
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                fontWeight: 700
                            }}>
                            {t("healthPostureIssuesTitle")}
                        </Typography>
                    </Stack>
                    <Stack
                        direction="row"
                        spacing={0.5}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
                        {issuesPosture.total === 0 ? (
                            <Typography
                                variant="body2"
                                sx={{
                                    fontWeight: 700,
                                    color: "success.main"
                                }}>
                                {t("diagStateNominal")}
                            </Typography>
                        ) : (
                            <>
                                {issuesPosture.critical > 0 && (
                                    <Chip
                                        size="small"
                                        color="error"
                                        label={`${issuesPosture.critical} ${t("diagSeverityCritical")}`}
                                        sx={{height: 20, fontSize: "0.7rem", fontWeight: 700}}
                                    />
                                )}
                                {issuesPosture.maintenance > 0 && (
                                    <Chip
                                        size="small"
                                        color="warning"
                                        label={`${issuesPosture.maintenance} ${t("diagSeverityMaintenance")}`}
                                        sx={{height: 20, fontSize: "0.7rem", fontWeight: 700}}
                                    />
                                )}
                                {issuesPosture.advisory > 0 && (
                                    <Chip
                                        size="small"
                                        color="info"
                                        variant="outlined"
                                        label={`${issuesPosture.advisory} ${t("diagSeverityAdvisory")}`}
                                        sx={{height: 20, fontSize: "0.7rem", fontWeight: 600}}
                                    />
                                )}
                                {issuesPosture.deferred > 0 && (
                                    <Chip
                                        size="small"
                                        color="info"
                                        variant="outlined"
                                        label={t("healthPostureIssuesPending", {count: issuesPosture.deferred})}
                                        sx={{height: 20, fontSize: "0.7rem"}}
                                    />
                                )}
                            </>
                        )}
                    </Stack>
                </Box>

                <Box
                    component="button"
                    type="button"
                    onClick={() => selectHealthTab("fleet")}
                    data-testid="health-posture-fleet"
                    sx={postureCardSx(activeTab === "fleet")}
                >
                    <Stack direction="row" spacing={0.75} sx={{
                        alignItems: "center"
                    }}>
                        <GridViewRounded fontSize="small" color="primary" aria-hidden="true"/>
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                fontWeight: 700
                            }}>
                            {t("healthPostureFleetTitle")}
                        </Typography>
                    </Stack>
                    <Stack
                        direction="row"
                        spacing={0.75}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
                        <Typography
                            variant="body2"
                            sx={{
                                fontWeight: 700,
                                fontVariantNumeric: "tabular-nums"
                            }}>
                            {t("healthPostureFleetLanes", {count: fleetLaneCount})}
                        </Typography>
                        <Chip
                            size="small"
                            variant="outlined"
                            label={t("healthPostureFleetMobile", {count: mobileUnitCount})}
                            sx={{height: 20, fontSize: "0.7rem"}}
                        />
                        {fleetHostCount > 0 && (
                            <Chip
                                size="small"
                                variant="outlined"
                                label={t("healthPostureFleetHost", {count: fleetHostCount})}
                                data-testid="health-posture-fleet-host-chip"
                                sx={{height: 20, fontSize: "0.7rem"}}
                            />
                        )}
                    </Stack>
                </Box>

                <Box
                    component="button"
                    type="button"
                    onClick={() => selectHealthTab("infrastructure")}
                    data-testid="health-posture-infrastructure"
                    sx={postureCardSx(activeTab === "infrastructure")}
                >
                    <Stack direction="row" spacing={0.75} sx={{
                        alignItems: "center"
                    }}>
                        <DnsRounded
                            fontSize="small"
                            color={
                                diagnosticsData?.storageMaintenance?.overallStatus === "DEGRADED"
                                    ? "error"
                                    : (isTlsExpiringOrExpired
                                        || isUpsOnBattery
                                        || diagnosticsData?.storageMaintenance?.overallStatus === "WARNING")
                                        ? "warning"
                                        : "primary"
                            }
                            aria-hidden="true"
                        />
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                fontWeight: 700
                            }}>
                            {t("healthPostureInfraTitle")}
                        </Typography>
                    </Stack>
                    <Stack
                        direction="row"
                        spacing={0.5}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
                        {tlsPostureChip && (
                            <Chip
                                size="small"
                                color={tlsPostureChip.color}
                                variant={tlsPostureChip.color === "success" ? "outlined" : "filled"}
                                label={tlsPostureChip.label}
                                sx={{height: 20, fontSize: "0.7rem", fontWeight: 600}}
                            />
                        )}
                        <Chip
                            size="small"
                            color={upsPostureChip.color}
                            variant={upsPostureChip.color === "error" || upsPostureChip.color === "warning" ? "filled" : "outlined"}
                            label={upsPostureChip.label}
                            sx={{height: 20, fontSize: "0.7rem", fontWeight: 600}}
                        />
                        {typeof hostSnapshot?.diskUsedPct === "number" && (
                            <Chip
                                size="small"
                                variant="outlined"
                                label={t("healthPostureDiskPct", {pct: hostSnapshot.diskUsedPct.toFixed(1)})}
                                data-testid="health-posture-archive-disk-chip"
                                sx={{height: 20, fontSize: "0.7rem"}}
                            />
                        )}
                        {typeof hostSnapshot?.ntpMaxOffsetMs === "number" && (
                            <Chip
                                size="small"
                                variant="outlined"
                                color={Math.abs(hostSnapshot.ntpMaxOffsetMs) > 500 ? "warning" : "default"}
                                label={t("healthPostureNtpMs", {ms: hostSnapshot.ntpMaxOffsetMs.toFixed(0)})}
                                sx={{height: 20, fontSize: "0.7rem"}}
                            />
                        )}
                        {typeof hostSnapshot?.inodeUsedPct === "number" && hostSnapshot.inodeUsedPct >= 80 && (
                            <Chip
                                size="small"
                                variant="filled"
                                color="warning"
                                label={t("healthPostureInodesPct", {pct: Math.round(hostSnapshot.inodeUsedPct)})}
                                data-testid="health-posture-inodes-chip"
                                sx={{height: 20, fontSize: "0.7rem", fontWeight: 600}}
                            />
                        )}
                        {hostSnapshot?.backupVerifyPassed === false && (
                            <Chip
                                size="small"
                                variant="filled"
                                color="warning"
                                label={t("diagHostBackupBadgeFailed")}
                                data-testid="health-posture-backup-verify-chip"
                                sx={{height: 20, fontSize: "0.7rem", fontWeight: 600}}
                            />
                        )}
                        {diagnosticsData?.storageMaintenance && diagnosticsData.storageMaintenance.overallStatus !== "OK" && (
                            <Chip
                                size="small"
                                variant="filled"
                                color={diagnosticsData.storageMaintenance.overallStatus === "DEGRADED" ? "error" : "warning"}
                                label={diagnosticsData.storageMaintenance.overallStatus === "DEGRADED"
                                    ? t("storageMaintPostureDegraded")
                                    : t("storageMaintPostureWarning")}
                                data-testid="health-posture-storage-maint-chip"
                                sx={{height: 20, fontSize: "0.7rem", fontWeight: 600}}
                            />
                        )}
                    </Stack>
                </Box>
            </Box>

            {diagnosticsData?.storageMaintenance?.overallStatus === "DEGRADED" && activeTab !== "infrastructure" && (
                <Alert
                    severity="warning"
                    data-testid="health-storage-maintenance-banner"
                    action={(
                        <Button
                            type="button"
                            size="small"
                            color="inherit"
                            onClick={() => selectHealthTab("infrastructure")}
                            sx={{textTransform: "none"}}
                        >
                            {t("storageMaintInspectAction")}
                        </Button>
                    )}
                >
                    {t("storageMaintDegradedBanner")}
                </Alert>
            )}

            {/* Single-Row URL-Synced 4-Tab Bar with modern overflow menu (modern-web-guidance: tabs Strategy 2 + menu) */}
            <OverflowTabs<HealthTabId>
                items={healthTabItems}
                value={activeTab}
                onChange={handleHealthTabChange}
                ariaLabel={t("healthTabsAria")}
                tablistTestId="health-page-tabs"
                moreButtonTestId="health-tabs-more-btn"
                moreMenuTestId="health-tabs-more-menu"
                moreItemTestIdPrefix="health-more-item"
                recheckKey={`${language}-${issuesPosture.total}`}
            />

            {/* Tab 1: Live Lanes */}
            {activeTab === "live" && (
                <Box
                    role="tabpanel"
                    id={`${tabIdPrefix}-panel-live`}
                    aria-labelledby={`${tabIdPrefix}-tab-live`}
                    data-testid="health-panel-live"
                >
                    <Stack spacing={1.5}>
                        {/* Clickable status filter ovals + labeled lane search */}
                        <Stack
                            direction={{xs: "column", lg: "row"}}
                            spacing={1.25}
                            sx={{
                                alignItems: {xs: "stretch", lg: "center"},
                                justifyContent: "space-between"
                            }}>
                            <Stack
                                direction="row"
                                spacing={0.75}
                                useFlexGap
                                role="group"
                                aria-label={t("healthFilterGroupAria")}
                                sx={{
                                    flexWrap: "wrap"
                                }}
                            >
                                <Button
                                    type="button"
                                    size="small"
                                    variant={liveFilter === "all" ? "contained" : "outlined"}
                                    color="primary"
                                    aria-pressed={liveFilter === "all"}
                                    onClick={() => toggleLiveFilter("all")}
                                    data-testid="health-filter-all"
                                    sx={filterPillSx(liveFilter === "all", "default")}
                                >
                                    {`${t("totalLanes")}: ${laneRows.length}`}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    variant={liveFilter === "attention" ? "contained" : "outlined"}
                                    color={filterCounts.attention > 0 ? "warning" : "inherit"}
                                    aria-pressed={liveFilter === "attention"}
                                    onClick={() => toggleLiveFilter("attention")}
                                    data-testid="health-filter-attention"
                                    sx={filterPillSx(liveFilter === "attention", filterCounts.attention > 0 ? "warning" : "default")}
                                >
                                    {`${t("healthFilterNeedsAttention")}: ${filterCounts.attention}`}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    variant={liveFilter === "healthy" ? "contained" : "outlined"}
                                    color="success"
                                    aria-pressed={liveFilter === "healthy"}
                                    onClick={() => toggleLiveFilter("healthy")}
                                    data-testid="health-filter-healthy"
                                    sx={filterPillSx(liveFilter === "healthy", "success")}
                                >
                                    {`${t("healthyLanes")}: ${filterCounts.healthy}`}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    variant={liveFilter === "faulted" ? "contained" : "outlined"}
                                    color="error"
                                    aria-pressed={liveFilter === "faulted"}
                                    onClick={() => toggleLiveFilter("faulted")}
                                    data-testid="health-filter-faulted"
                                    sx={filterPillSx(liveFilter === "faulted", "error")}
                                >
                                    {`${t("lanesWithFaults")}: ${summary.faulted}`}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    variant={liveFilter === "disconnected" ? "contained" : "outlined"}
                                    color="warning"
                                    aria-pressed={liveFilter === "disconnected"}
                                    onClick={() => toggleLiveFilter("disconnected")}
                                    data-testid="health-filter-disconnected"
                                    sx={filterPillSx(liveFilter === "disconnected", "warning")}
                                >
                                    {`${t("lanesWithDisconnections")}: ${summary.disconnected}`}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    variant={liveFilter === "unknown" ? "contained" : "outlined"}
                                    color="inherit"
                                    aria-pressed={liveFilter === "unknown"}
                                    onClick={() => toggleLiveFilter("unknown")}
                                    data-testid="health-filter-unknown"
                                    sx={filterPillSx(liveFilter === "unknown", "default")}
                                >
                                    {`${t("lanesAwaitingTelemetry")}: ${summary.unknown}`}
                                </Button>
                                <Button
                                    type="button"
                                    size="small"
                                    variant={liveFilter === "maintenance" ? "contained" : "outlined"}
                                    color="info"
                                    aria-pressed={liveFilter === "maintenance"}
                                    onClick={() => toggleLiveFilter("maintenance")}
                                    data-testid="health-filter-maintenance"
                                    sx={filterPillSx(liveFilter === "maintenance", "info")}
                                >
                                    {`${t("healthFilterMaintenanceIssues")}: ${filterCounts.maintenanceLanes}`}
                                </Button>
                            </Stack>

                            <TextField
                                size="small"
                                label={t("healthSearchLanesLabel")}
                                placeholder={t("healthSearchLanesPlaceholder")}
                                value={liveSearch}
                                onChange={(event) => setLiveSearch(event.target.value)}
                                sx={{minWidth: {xs: "100%", lg: 250}, flexShrink: 0}}
                                slotProps={{
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <SearchRounded fontSize="small" color="action" aria-hidden="true"/>
                                            </InputAdornment>
                                        ),
                                        endAdornment: liveSearch ? (
                                            <InputAdornment position="end">
                                                <IconButton
                                                    size="small"
                                                    aria-label={t("healthClearSearch")}
                                                    onClick={() => setLiveSearch("")}
                                                    edge="end"
                                                >
                                                    <ClearRounded fontSize="small"/>
                                                </IconButton>
                                            </InputAdornment>
                                        ) : undefined,
                                    },

                                    htmlInput: {"data-testid": "health-live-search"}
                                }} />
                        </Stack>

                        {isLoading && laneRows.length === 0 ? (
                            <Paper variant="outlined" sx={{p: 6, textAlign: "center"}}>
                                <CircularProgress size={30}/>
                                <Typography
                                    sx={{
                                        color: "text.secondary",
                                        mt: 2
                                    }}>{t("loadingLaneHealth")}</Typography>
                            </Paper>
                        ) : laneRows.length === 0 ? (
                            <Alert severity="info">{t("noLanesAvailable")}</Alert>
                        ) : filteredLaneRows.length === 0 ? (
                            <Paper variant="outlined" sx={{p: 3, textAlign: "center"}} data-testid="health-live-filtered-empty">
                                <Stack spacing={1.25} sx={{
                                    alignItems: "center"
                                }}>
                                    <Typography variant="body2" sx={{
                                        color: "text.secondary"
                                    }}>
                                        {t("healthNoMatchingLanes")}
                                    </Typography>
                                    <Button
                                        type="button"
                                        size="small"
                                        variant="outlined"
                                        onClick={() => {
                                            setLiveFilter("all");
                                            setLiveSearch("");
                                        }}
                                        sx={{textTransform: "none"}}
                                    >
                                        {t("healthResetFilters")}
                                    </Button>
                                </Stack>
                            </Paper>
                        ) : (
                            <TableContainer
                                component={Paper}
                                variant="outlined"
                                tabIndex={0}
                                role="region"
                                aria-label={t("healthLiveLanesTableAria")}
                                data-testid="health-live-table-region"
                                sx={{
                                    maxInlineSize: "100%",
                                    maxBlockSize: "min(68vh, 720px)",
                                    overflow: "auto",
                                    "&:focus-visible": {
                                        outline: "2px solid",
                                        outlineColor: "primary.main",
                                        outlineOffset: "2px",
                                    },
                                }}
                            >
                                <Table stickyHeader aria-label={t("stateOfHealth")} sx={{minWidth: 1140}}>
                                    <TableHead>
                                        <TableRow sx={{"& th": {whiteSpace: "nowrap", fontWeight: 700}}}>
                                            <TableCell component="th" scope="col">{t("lane")}</TableCell>
                                            <TableCell component="th" scope="col">{t("connections")}</TableCell>
                                            <TableCell component="th" scope="col">{t("faultStatus")}</TableCell>
                                            <TableCell component="th" scope="col">{t("healthMaintenanceColumn")}</TableCell>
                                            <TableCell component="th" scope="col">{t("currentOccupancy")}</TableCell>
                                            <TableCell component="th" scope="col">{t("lastUpdate")}</TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {filteredLaneRows.map((lane) => (
                                            <TableRow
                                                key={lane.laneName}
                                                data-testid={`health-lane-${lane.laneName}`}
                                                sx={{
                                                    bgcolor: lane.hasFault ? "rgba(211, 47, 47, 0.055)" : lane.hasOfflineComponent ? "rgba(237, 108, 2, 0.05)" : undefined,
                                                    "&:last-child td, &:last-child th": {borderBottom: 0},
                                                }}
                                            >
                                                <TableCell component="th" scope="row" sx={{verticalAlign: "top", minWidth: 165}}>
                                                    <Stack direction="row" spacing={1} sx={{
                                                        alignItems: "center"
                                                    }}>
                                                        {lane.hasFault
                                                            ? <ErrorRounded color="error" aria-hidden="true"/>
                                                            : lane.hasOfflineComponent
                                                                ? <RadioButtonUncheckedRounded color="warning" aria-hidden="true"/>
                                                                : lane.hasUnknownTelemetry
                                                                    ? <RadioButtonUncheckedRounded sx={{color: "text.disabled"}} aria-hidden="true"/>
                                                                    : <CheckCircleRounded color="success" aria-hidden="true"/>}
                                                        <Box>
                                                            <Typography sx={{
                                                                fontWeight: 700
                                                            }}>{lane.laneName}</Typography>
                                                            <Typography variant="caption" sx={{
                                                                color: "text.secondary"
                                                            }}>{lane.nodeName}</Typography>
                                                        </Box>
                                                    </Stack>
                                                </TableCell>
                                                <TableCell sx={{verticalAlign: "top", minWidth: 230}}>
                                                    <Stack spacing={0.75} sx={{
                                                        alignItems: "flex-start"
                                                    }}>
                                                        <StatusIndicator
                                                            component={{...lane.rpm, label: `RPM (${lane.rpm.label})`}}
                                                            labels={{online: t("online"), offline: t("offline"), unknown: t("waiting")}}
                                                        />
                                                        {lane.cameras.length > 0 ? lane.cameras.map((camera) => (
                                                            <StatusIndicator
                                                                key={camera.id}
                                                                component={camera}
                                                                labels={{online: t("online"), offline: t("offline"), unknown: t("waiting")}}
                                                            />
                                                        )) : (
                                                            <Chip size="small" variant="outlined" icon={<VideocamRounded/>} label={t("noCameras")}/>
                                                        )}
                                                        {(lane.webRelays ?? []).map((relay) => (
                                                            <StatusIndicator
                                                                key={relay.id}
                                                                component={relay}
                                                                labels={{online: t("online"), offline: t("offline"), unknown: t("waiting")}}
                                                            />
                                                        ))}
                                                        {isAdmin && !lane.mobile && (
                                                            <Button
                                                                type="button"
                                                                size="small"
                                                                variant="text"
                                                                startIcon={<CampaignRounded fontSize="small" aria-hidden="true"/>}
                                                                aria-label={`${t("webrelayRowAction")} — ${lane.laneName}`}
                                                                onClick={() => openWebRelayForLane(lane.laneName)}
                                                                data-testid={`webrelay-open-lane-${lane.laneName}`}
                                                                sx={{textTransform: "none", py: 0.25, px: 0.75, minHeight: 26}}
                                                            >
                                                                {t("webrelayRowAction")}
                                                            </Button>
                                                        )}
                                                    </Stack>
                                                </TableCell>
                                                <TableCell sx={{verticalAlign: "top", minWidth: 360}}>
                                                    {lane.mobile ? (
                                                        <Typography variant="body2" data-testid={`health-mobile-faults-${lane.laneName}`} sx={{
                                                            color: "text.secondary"
                                                        }}>
                                                            {t("mobileFaultsNotMonitored")}
                                                        </Typography>
                                                    ) : (
                                                        <Stack
                                                            direction="row"
                                                            sx={{
                                                                gap: 0.75,
                                                                flexWrap: "wrap"
                                                            }}>
                                                            {(lane.monitoredFaults == null || lane.monitoredFaults.includes("gammaHigh")) && (
                                                                <FaultIndicator label={t("gammaHigh")} state={lane.faults.gammaHigh} faultText={t("fault")} clearText={t("clear")} unknownText={t("unknown")}/>
                                                            )}
                                                            {(lane.monitoredFaults == null || lane.monitoredFaults.includes("gammaLow")) && (
                                                                <FaultIndicator label={t("gammaLow")} state={lane.faults.gammaLow} faultText={t("fault")} clearText={t("clear")} unknownText={t("unknown")}/>
                                                            )}
                                                            {(lane.monitoredFaults == null || lane.monitoredFaults.includes("neutronHigh")) && (
                                                                <FaultIndicator label={t("neutronHigh")} state={lane.faults.neutronHigh} faultText={t("fault")} clearText={t("clear")} unknownText={t("unknown")}/>
                                                            )}
                                                            {(lane.monitoredFaults == null || lane.monitoredFaults.includes("tamper")) && (
                                                                <FaultIndicator label={t("tamper")} state={lane.faults.tamper} faultText={t("fault")} clearText={t("clear")} unknownText={t("unknown")}/>
                                                            )}
                                                            <FaultIndicator label={t("extendedOccupancy")} state={lane.extendedOccupancy} faultText={t("fault")} clearText={t("clear")} unknownText={t("unknown")}/>
                                                        </Stack>
                                                    )}
                                                </TableCell>
                                                <TableCell sx={{verticalAlign: "top", minWidth: 140}}>
                                                    {renderLaneMaintenanceCell(lane.laneName)}
                                                </TableCell>
                                                <TableCell sx={{verticalAlign: "top", minWidth: 145}}>
                                                    {lane.occupancyState === "unknown" ? (
                                                        <Typography variant="body2" sx={{
                                                            color: "text.secondary"
                                                        }}>{t("waitingForTelemetry")}</Typography>
                                                    ) : lane.occupancyState === "clear" ? (
                                                        <Stack spacing={0.25}>
                                                            <Typography variant="body2" sx={{
                                                                color: "text.secondary"
                                                            }}>{t("notOccupied")}</Typography>
                                                            <Typography variant="caption" sx={{
                                                                color: "text.disabled"
                                                            }}>
                                                                {`${t("threshold")}: ${lane.extendedOccupancyThresholdMinutes ?? DEFAULT_OCCUPANCY_THRESHOLD_MINUTES} ${t("minutes")}`}
                                                            </Typography>
                                                        </Stack>
                                                    ) : lane.occupancyStartedAt == null ? (
                                                        <Stack spacing={0.5}>
                                                            <Typography variant="body2" sx={{
                                                                color: "text.secondary"
                                                            }}>{t("waitingForTelemetry")}</Typography>
                                                            <Typography variant="caption" sx={{
                                                                color: "text.secondary"
                                                            }}>{t("occupancyInProgress")}</Typography>
                                                        </Stack>
                                                    ) : (
                                                        <Stack spacing={0.5}>
                                                            <Typography color={lane.extendedOccupancy === "active" ? "error.main" : "text.primary"} sx={{
                                                                fontWeight: 700
                                                            }}>
                                                                {formatHealthDuration(lane.occupancyDuration)}
                                                            </Typography>
                                                            <Typography variant="caption" sx={{
                                                                color: "text.secondary"
                                                            }}>{t("occupancyInProgress")}</Typography>
                                                            <Typography variant="caption" sx={{
                                                                color: "text.disabled"
                                                            }}>
                                                                {`${t("threshold")}: ${lane.extendedOccupancyThresholdMinutes ?? DEFAULT_OCCUPANCY_THRESHOLD_MINUTES} ${t("minutes")}`}
                                                            </Typography>
                                                        </Stack>
                                                    )}
                                                </TableCell>
                                                <TableCell sx={{verticalAlign: "top", whiteSpace: "nowrap"}}>
                                                    <Typography variant="body2" sx={{
                                                        color: "text.secondary"
                                                    }}>
                                                        {lane.lastUpdatedAt ? new Date(lane.lastUpdatedAt).toLocaleTimeString(intlLocale) : t("waitingForTelemetry")}
                                                    </Typography>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        )}
                    </Stack>
                </Box>
            )}

            {/* Tab 2: Maintenance Issues (N) */}
            {activeTab === "issues" && (
                <Box
                    role="tabpanel"
                    id={`${tabIdPrefix}-panel-issues`}
                    aria-labelledby={`${tabIdPrefix}-tab-issues`}
                    data-testid="health-panel-issues"
                >
                    {diagnosticsData ? (
                        <SubsystemDiagnosticsConsole
                            sectionMode="issues"
                            controlledData={diagnosticsData}
                            onControlledDataChange={setDiagnosticsData}
                            includeDismissed={includeDismissed}
                            onIncludeDismissedChange={setIncludeDismissed}
                            onRequestRefresh={refreshDiagnostics}
                            externalRefreshing={diagnosticsRefreshing}
                            enabled={false}
                            isAdmin={isAdmin}
                            canAcknowledge={canAcknowledge}
                            hideBackfillBanner
                            laneFilter={issuesLaneFilter}
                            onClearLaneFilter={() => setIssuesLaneFilter(null)}
                        />
                    ) : (
                        <Alert severity="info" data-testid="health-issues-unavailable">
                            {t("healthIssuesUnavailable")}
                        </Alert>
                    )}
                </Box>
            )}

            {/* Tab 3: Fleet Matrix & Mobile */}
            {activeTab === "fleet" && (
                <Box
                    role="tabpanel"
                    id={`${tabIdPrefix}-panel-fleet`}
                    aria-labelledby={`${tabIdPrefix}-tab-fleet`}
                    data-testid="health-panel-fleet"
                >
                    <Stack spacing={2}>
                        {hasFleetContent ? (
                            <>
                                <FleetHealthMatrixHeatmap
                                    matrix={diagnosticsData?.fleetMatrix}
                                    onSelectLaneIssues={jumpToLaneIssues}
                                />
                                <MobileHealthStrip units={diagnosticsData?.mobileUnits ?? []}/>
                            </>
                        ) : (
                            <Alert severity="info" data-testid="health-fleet-empty">
                                {t("healthFleetEmpty")}
                            </Alert>
                        )}

                        {isAdmin && (
                            <Paper
                                variant="outlined"
                                sx={{p: 1.75, borderRadius: 2}}
                                data-testid="health-fleet-benchmark-section"
                            >
                                <Stack spacing={1.5}>
                                    <Stack
                                        direction={{xs: "column", sm: "row"}}
                                        spacing={1.25}
                                        useFlexGap
                                        sx={{
                                            alignItems: {xs: "flex-start", sm: "center"},
                                            justifyContent: "space-between",
                                            flexWrap: "wrap"
                                        }}>
                                        <Stack direction="row" spacing={1} sx={{
                                            alignItems: "center"
                                        }}>
                                            <CompareArrowsRounded color="primary" fontSize="small" aria-hidden="true"/>
                                            <Box>
                                                <Typography variant="subtitle2" component="h3" sx={{
                                                    fontWeight: 700
                                                }}>
                                                    {t("benchmarkPanelTitle")}
                                                </Typography>
                                                <Typography variant="caption" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    {t("benchmarkHealthLauncherSubtitle")}
                                                </Typography>
                                            </Box>
                                        </Stack>
                                        <Stack
                                            direction="row"
                                            spacing={1}
                                            useFlexGap
                                            sx={{
                                                alignItems: "center",
                                                flexWrap: "wrap"
                                            }}>
                                            <Button
                                                type="button"
                                                size="small"
                                                variant="outlined"
                                                aria-expanded={fleetBenchmarkExpanded}
                                                endIcon={fleetBenchmarkExpanded
                                                    ? <ExpandLessRounded fontSize="small" aria-hidden="true"/>
                                                    : <ExpandMoreRounded fontSize="small" aria-hidden="true"/>}
                                                onClick={() => setFleetBenchmarkExpanded((prev) => !prev)}
                                                data-testid="health-fleet-toggle-benchmark-btn"
                                                sx={{textTransform: "none"}}
                                            >
                                                {fleetBenchmarkExpanded
                                                    ? t("benchmarkHideInlineBtn")
                                                    : t("benchmarkOpenInlineBtn")}
                                            </Button>
                                            <Button
                                                component="a"
                                                href={dataSourceCtx?.scopedHref
                                                    ? dataSourceCtx.scopedHref("/national-view?tab=benchmark")
                                                    : "/national-view?tab=benchmark"}
                                                size="small"
                                                variant="text"
                                                endIcon={<OpenInNewRounded fontSize="small" aria-hidden="true"/>}
                                                data-testid="health-fleet-open-national-benchmark-btn"
                                                sx={{textTransform: "none"}}
                                            >
                                                {t("benchmarkOpenInNationalBtn")}
                                            </Button>
                                        </Stack>
                                    </Stack>

                                    {fleetBenchmarkExpanded && (
                                        <FleetBenchmarkPanel
                                            compact
                                            nationalBenchmarkHref={dataSourceCtx?.scopedHref
                                                ? dataSourceCtx.scopedHref("/national-view?tab=benchmark")
                                                : "/national-view?tab=benchmark"}
                                        />
                                    )}
                                </Stack>
                            </Paper>
                        )}
                    </Stack>
                </Box>
            )}

            {/* Tab 4: Host, Power & Rules */}
            {activeTab === "infrastructure" && (
                <Box
                    role="tabpanel"
                    id={`${tabIdPrefix}-panel-infrastructure`}
                    aria-labelledby={`${tabIdPrefix}-tab-infrastructure`}
                    data-testid="health-panel-infrastructure"
                >
                    <Stack spacing={2}>
                        <HostHardwareHealthCard snapshot={hostSnapshot}/>

                        <StorageMaintenanceHealthCard snapshot={diagnosticsData?.storageMaintenance}/>

                        {upsStatus?.configured ? (
                            <UpsStatusPanel status={upsStatus}/>
                        ) : (
                            <Paper variant="outlined" sx={{p: 1.5}} data-testid="health-infra-ups-unconfigured">
                                <Stack direction="row" spacing={1} sx={{
                                    alignItems: "center"
                                }}>
                                    <WarningAmberRounded fontSize="small" color="disabled" aria-hidden="true"/>
                                    <Typography variant="body2" sx={{
                                        color: "text.secondary"
                                    }}>
                                        {t("healthInfraUpsNotConfigured")}
                                    </Typography>
                                </Stack>
                            </Paper>
                        )}

                        {!isTlsExpiringOrExpired && gatewayTlsStatus?.available && gatewayTlsStatus.status === "OK" && (
                            <Paper variant="outlined" sx={{p: 1.5}} data-testid="health-infra-tls-ok">
                                <Stack direction="row" spacing={1} sx={{
                                    alignItems: "center"
                                }}>
                                    <LockRounded fontSize="small" color="success" aria-hidden="true"/>
                                    <Box>
                                        <Typography variant="subtitle2" sx={{
                                            fontWeight: 700
                                        }}>
                                            {t("healthInfraTlsCardTitle")}
                                        </Typography>
                                        <Typography variant="body2" sx={{
                                            color: "text.secondary"
                                        }}>
                                            {tlsValidExpiryDate
                                                ? t("healthInfraTlsValidSummary", {
                                                    days: Math.max(0, Math.floor(gatewayTlsStatus.daysRemaining ?? 0)),
                                                    date: tlsValidExpiryDate,
                                                })
                                                : t("healthInfraTlsValidNoDate", {
                                                    days: Math.max(0, Math.floor(gatewayTlsStatus.daysRemaining ?? 0)),
                                                })}
                                        </Typography>
                                    </Box>
                                </Stack>
                            </Paper>
                        )}

                        {isAdmin && (
                            <HostAdminConsole
                                gatewayTlsStatus={gatewayTlsStatus}
                                upsStatus={upsStatus}
                                hostSnapshot={diagnosticsData?.hostSnapshot}
                                onTlsRefreshed={refreshGatewayTlsNow}
                                onUpsUpdated={refreshUpsStatusNow}
                            />
                        )}

                        <HistoricalBackfillFooter
                            backfill={diagnosticsData?.backfill}
                            isAdmin={isAdmin}
                            actionPending={backfillActionPending}
                            actionError={backfillActionError}
                            onControlAction={isAdmin ? handleBackfillAction : undefined}
                        />

                        <Box data-testid="diagnostics-rules-panel">
                            <AssessmentRulesPanel advisors={diagnosticsData?.advisors ?? []}/>
                        </Box>
                    </Stack>
                </Box>
            )}

            <div
                className="oscar-backfill-sr-only"
                role="status"
                aria-live="polite"
                data-testid="subsystem-health-backfill-live-status"
            >
                {backfillStatusAnnouncement}
            </div>

            {isAdmin && (
                <LaneWebRelayDialog
                    open={webRelayDialogOpen}
                    initialLaneNameOrUid={webRelayDialogLane}
                    onClose={() => setWebRelayDialogOpen(false)}
                    onUpdated={applyWebRelayEntries}
                />
            )}

            <Snackbar
                open={Boolean(siteRefFeedback)}
                autoHideDuration={4500}
                onClose={() => setSiteRefFeedback(null)}
                anchorOrigin={{vertical: "bottom", horizontal: "center"}}
            >
                <Alert
                    severity={siteRefFeedback?.severity ?? "info"}
                    onClose={() => setSiteRefFeedback(null)}
                    data-testid="health-site-reference-toast"
                >
                    {siteRefFeedback?.message ?? ""}
                </Alert>
            </Snackbar>
        </Stack>
    );
}
