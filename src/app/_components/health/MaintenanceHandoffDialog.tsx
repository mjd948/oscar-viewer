"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {ChangeEvent, useCallback, useEffect, useId, useMemo, useRef, useState} from "react";
import {
    Alert,
    Box,
    Button,
    Checkbox,
    Chip,
    CircularProgress,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    FormControl,
    FormControlLabel,
    InputLabel,
    LinearProgress,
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
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
    Typography,
} from "@mui/material";
import OverflowTabs from "@/app/_components/common/OverflowTabs";
import CheckCircleRounded from "@mui/icons-material/CheckCircleRounded";
import CheckRounded from "@mui/icons-material/CheckRounded";
import ContentCopyRounded from "@mui/icons-material/ContentCopyRounded";
import DownloadRounded from "@mui/icons-material/DownloadRounded";
import KeyRounded from "@mui/icons-material/KeyRounded";
import NavigateBeforeRounded from "@mui/icons-material/NavigateBeforeRounded";
import NavigateNextRounded from "@mui/icons-material/NavigateNextRounded";
import PauseRounded from "@mui/icons-material/PauseRounded";
import PlayArrowRounded from "@mui/icons-material/PlayArrowRounded";
import PreviewRounded from "@mui/icons-material/PreviewRounded";
import QrCode2Rounded from "@mui/icons-material/QrCode2Rounded";
import QrCodeScannerRounded from "@mui/icons-material/QrCodeScannerRounded";
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import RestartAltRounded from "@mui/icons-material/RestartAltRounded";
import StopCircleRounded from "@mui/icons-material/StopCircleRounded";
import TableChartRounded from "@mui/icons-material/TableChartRounded";
import UploadFileRounded from "@mui/icons-material/UploadFileRounded";
import VerifiedUserRounded from "@mui/icons-material/VerifiedUserRounded";
import WarningAmberRounded from "@mui/icons-material/WarningAmberRounded";
import QrScanner from "qr-scanner";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import {INode} from "@/lib/data/osh/Node";
import {
    type AlarmQrRaster,
    computeViewportBoundedQrMaxPixels,
    renderAlarmQrRaster,
} from "@/lib/data/oscar/AlarmQrRaster";
import {
    formatAckAction,
    formatDiagnosticTimestamp,
    formatDtcTitle,
    formatTargetLabel,
} from "@/lib/data/oscar/diagnosticsI18n";
import {
    DEFAULT_QR_CYCLE_SPEED_MS,
    downloadHandoffPublicKeyPem,
    downloadMaintenanceHandoffFile,
    extractHandoffTargetsSummary,
    fetchMaintenanceHandoffQr,
    type FetchMaintenanceHandoffOptions,
    importMaintenanceServiceReceipt,
    type ImportServiceReceiptPayload,
    type MaintenanceHandoffQrResponse,
    type MaintenanceHandoffScopeMode,
    parseReceiptTextInput,
    QR_CYCLE_SPEED_OPTIONS,
    QrFrameCollector,
    type ReceiptImportEntryResult,
    type ReceiptImportResponse,
    SERVICE_RECEIPT_QR_PREFIX,
    type ServiceReceiptEntry,
    tryDecodeReceiptEntriesFromQrFrames,
} from "@/lib/data/oscar/MaintenanceHandoff";
import type {
    LiveQrScanner,
    LiveQrScannerOptions,
} from "@/app/_components/alarm-transfer/AlarmTransferImport";

type HandoffTab = "export" | "import";
type ScannerState = "idle" | "starting" | "scanning" | "error";

export interface MaintenanceHandoffDialogProps {
    open: boolean;
    onClose: () => void;
    initialTab?: HandoffTab;
    selectedIndicatorIds?: string[];
    defaultToSelectedScope?: boolean;
    activeViewKey?: string | null;
    canAcknowledge?: boolean;
    onImported?: (response: ReceiptImportResponse) => void | Promise<void>;
    node?: INode | null;
    createScanner?: (
        video: HTMLVideoElement,
        onDecode: (result: QrScanner.ScanResult) => void,
        options: LiveQrScannerOptions,
    ) => LiveQrScanner;
    listCameras?: (requestLabels?: boolean) => Promise<QrScanner.Camera[]>;
    getCameraPermissionState?: () => Promise<PermissionState | undefined>;
}

const LIVE_SCAN_SCALE = 0.875;

const defaultCreateScanner: NonNullable<MaintenanceHandoffDialogProps["createScanner"]> =
    (video, onDecode, options) => new QrScanner(video, onDecode, options);
const defaultListCameras: NonNullable<MaintenanceHandoffDialogProps["listCameras"]> =
    (requestLabels) => QrScanner.listCameras(requestLabels);
const defaultGetCameraPermissionState: NonNullable<MaintenanceHandoffDialogProps["getCameraPermissionState"]> = async () => {
    if (typeof navigator === "undefined" || !navigator.permissions?.query) return undefined;
    try {
        return (await navigator.permissions.query({name: "camera" as PermissionName})).state;
    } catch {
        return undefined;
    }
};

function calculateLiveScanRegion(video: HTMLVideoElement): QrScanner.ScanRegion {
    const size = Math.max(1, Math.round(Math.min(video.videoWidth, video.videoHeight) * LIVE_SCAN_SCALE));
    return {
        x: Math.round((video.videoWidth - size) / 2),
        y: Math.round((video.videoHeight - size) / 2),
        width: size,
        height: size,
    };
}

function isNoQrCodeResult(reason: Error | string): boolean {
    const message = reason instanceof Error ? reason.message : String(reason);
    return message === QrScanner.NO_QR_CODE_FOUND
        || message === `Scanner error: ${QrScanner.NO_QR_CODE_FOUND}`;
}

function isCameraPermissionDenied(reason: unknown): boolean {
    const name = reason instanceof DOMException ? reason.name : "";
    const message = reason instanceof Error ? reason.message : String(reason ?? "");
    return name === "NotAllowedError"
        || /notallowederror/i.test(message)
        || /permission\s+(?:was\s+)?denied/i.test(message);
}

function isGenericCameraNotFound(reason: unknown): boolean {
    const message = reason instanceof Error ? reason.message : String(reason ?? "");
    return message.trim().toLowerCase() === "camera not found.";
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
    const objectUrl = URL.createObjectURL(blob);
    try {
        const anchor = document.createElement("a");
        anchor.href = objectUrl;
        anchor.download = filename;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
}

async function copyTextToClipboard(text: string): Promise<boolean> {
    try {
        if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        // Fall through to legacy textarea copy fallback
    }
    try {
        const textarea = document.createElement("textarea");
        textarea.value = text;
        textarea.setAttribute("readonly", "");
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        const copied = document.execCommand("copy");
        document.body.removeChild(textarea);
        return copied;
    } catch {
        return false;
    }
}

function formatServiceCategoryLabel(
    category: string | null | undefined,
    t: (key: string, params?: Record<string, string | number>) => string,
): string {
    if (!category) return "—";
    switch (String(category).toUpperCase()) {
        case "CALIBRATION":
            return t("diagServiceCatCalibration");
        case "HARDWARE_REPLACE":
            return t("diagServiceCatHardwareReplace");
        case "CLEANING_ALIGNMENT":
            return t("diagServiceCatCleaningAlignment");
        case "NETWORK_FIX":
            return t("diagServiceCatNetworkFix");
        case "FIRMWARE_UPDATE":
            return t("diagServiceCatFirmwareUpdate");
        case "OTHER":
            return t("diagServiceCatOther");
        default:
            return category;
    }
}

function formatResolutionActionLabel(
    action: string | null | undefined,
    t: (key: string, params?: Record<string, string | number>) => string,
): string {
    if (!action) return "—";
    const upper = String(action).toUpperCase();
    if (upper === "NOTE_ONLY" || upper === "ANNOTATION_ONLY") {
        return t("diagHandoffActionNoteOnly");
    }
    return formatAckAction(upper, t);
}

function resolveImportStatusMeta(
    status: string | null | undefined,
    t: (key: string, params?: Record<string, string | number>) => string,
): {label: string; color: "success" | "warning" | "error" | "info" | "default"} {
    const upper = String(status ?? "").toUpperCase();
    switch (upper) {
        case "APPLIED":
        case "ANNOTATED_ONLY":
            return {label: t("diagHandoffStatusApplied"), color: "success"};
        case "WOULD_APPLY":
        case "WILL_APPLY":
        case "WILL_ANNOTATE_ONLY":
        case "READY":
        case "MATCHED":
            return {label: t("diagHandoffStatusWouldApply"), color: "success"};
        case "SKIPPED":
            return {label: t("diagHandoffStatusSkipped"), color: "warning"};
        case "NOT_FOUND":
        case "UNMATCHED_TARGET":
            return {label: t("diagHandoffStatusNotFound"), color: "warning"};
        case "ALREADY_RESOLVED":
        case "ALREADY_IMPORTED":
            return {label: t("diagHandoffStatusAlreadyResolved"), color: "info"};
        case "ERROR":
        case "INVALID":
        case "FAILED":
            return {label: t("diagHandoffStatusError"), color: "error"};
        default:
            return {label: status || "—", color: "default"};
    }
}

function shortKeyId(keyId: string | null | undefined, fingerprint: string | null | undefined): string {
    const trimmedKey = String(keyId ?? "").trim();
    if (trimmedKey) {
        return trimmedKey.length > 18 ? `${trimmedKey.slice(0, 16)}…` : trimmedKey;
    }
    const trimmedFp = String(fingerprint ?? "").trim();
    return trimmedFp ? trimmedFp.slice(0, 12) : "Ed25519";
}

interface ScanProgressState {
    received: number;
    total: number;
    msgId: string | null;
    missingParts: number[];
}

export default function MaintenanceHandoffDialog({
    open,
    onClose,
    initialTab = "export",
    selectedIndicatorIds = [],
    defaultToSelectedScope = false,
    activeViewKey = null,
    canAcknowledge = false,
    onImported,
    node = null,
    createScanner = defaultCreateScanner,
    listCameras = defaultListCameras,
    getCameraPermissionState = defaultGetCameraPermissionState,
}: MaintenanceHandoffDialogProps) {
    const {language, t} = useLanguage();
    const intlLocale = getIntlLocale(language);
    const titleId = useId();
    const scopeSelectId = useId();

    const selectedIdsKey = useMemo(
        () => JSON.stringify(selectedIndicatorIds),
        [selectedIndicatorIds],
    );
    const stableSelectedIds = useMemo<string[]>(
        () => JSON.parse(selectedIdsKey) as string[],
        [selectedIdsKey],
    );
    const hasSelectedIssues = stableSelectedIds.length > 0;

    // Tab & Export state
    const [activeTab, setActiveTab] = useState<HandoffTab>(initialTab);
    const [scopeMode, setScopeMode] = useState<MaintenanceHandoffScopeMode>(
        defaultToSelectedScope && hasSelectedIssues ? "selected" : "active_deferred",
    );
    const [includeHistory, setIncludeHistory] = useState(true);
    const [refreshEpoch, setRefreshEpoch] = useState(0);

    const [loadingExport, setLoadingExport] = useState(false);
    const [exportError, setExportError] = useState<string | null>(null);
    const [qrPackage, setQrPackage] = useState<MaintenanceHandoffQrResponse | null>(null);
    const [activeFrameIndex, setActiveFrameIndex] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const [cycleSpeedMs, setCycleSpeedMs] = useState<number>(DEFAULT_QR_CYCLE_SPEED_MS);
    const [qrRaster, setQrRaster] = useState<AlarmQrRaster | null>(null);
    const [qrRenderError, setQrRenderError] = useState<string | null>(null);
    const [downloadingKind, setDownloadingKind] = useState<"json" | "csv" | "pem" | null>(null);
    const [downloadError, setDownloadError] = useState<string | null>(null);
    const [copiedQr, setCopiedQr] = useState(false);

    // Import Receipt state
    const [pasteText, setPasteText] = useState("");
    const [importError, setImportError] = useState<string | null>(null);
    const [previewing, setPreviewing] = useState(false);
    const [applying, setApplying] = useState(false);
    const [pendingPayload, setPendingPayload] = useState<ImportServiceReceiptPayload | null>(null);
    const [localReceiptEntries, setLocalReceiptEntries] = useState<ServiceReceiptEntry[]>([]);
    const [previewResponse, setPreviewResponse] = useState<ReceiptImportResponse | null>(null);
    const [appliedResponse, setAppliedResponse] = useState<ReceiptImportResponse | null>(null);

    // Webcam Scanner state for Tab 2
    const videoRef = useRef<HTMLVideoElement>(null);
    const scannerRef = useRef<LiveQrScanner | null>(null);
    const streamRef = useRef<MediaStream | null>(null);
    const scannerStateRef = useRef<ScannerState>("idle");
    const scannerSessionRef = useRef(0);
    const mountedRef = useRef(true);
    const collectorRef = useRef<QrFrameCollector>(new QrFrameCollector(SERVICE_RECEIPT_QR_PREFIX));
    const receiptFileInputRef = useRef<HTMLInputElement>(null);

    const [scannerState, setScannerState] = useState<ScannerState>("idle");
    const [scannerError, setScannerError] = useState("");
    const [scannerNotice, setScannerNotice] = useState<{
        severity: "info" | "warning";
        text: string;
    } | null>(null);
    const [cameras, setCameras] = useState<QrScanner.Camera[]>([]);
    const [selectedCamera, setSelectedCamera] = useState("");
    const [scanProgress, setScanProgress] = useState<ScanProgressState>({
        received: 0,
        total: 0,
        msgId: null,
        missingParts: [],
    });

    const transitionScanner = useCallback((nextState: ScannerState) => {
        scannerStateRef.current = nextState;
        if (mountedRef.current) {
            setScannerState(nextState);
        }
    }, []);

    const destroyScanner = useCallback(() => {
        const video = videoRef.current;
        const stream = (video?.srcObject as MediaStream | null) ?? streamRef.current;
        const scanner = scannerRef.current;
        const overlay = scanner?.$overlay;
        scannerRef.current = null;
        if (scanner) {
            try {
                scanner.stop();
            } catch {
                // Best-effort cleanup
            }
            try {
                scanner.destroy();
            } catch {
                // Track cleanup below is mandatory
            }
        }
        try {
            (overlay?.getAnimations?.({subtree: true}) ?? []).forEach((anim) => anim.cancel());
        } catch {
            // Ignore animation cleanup failure
        }
        try {
            overlay?.remove();
        } catch {
            // Ignore overlay removal failure
        }
        if (stream && "getTracks" in stream) {
            stream.getTracks().forEach((track) => {
                try {
                    track.stop();
                } catch {
                    // Continue stopping remaining tracks
                }
            });
        }
        streamRef.current = null;
        if (video) {
            video.srcObject = null;
        }
    }, []);

    const stopScanner = useCallback(() => {
        scannerSessionRef.current += 1;
        destroyScanner();
        setScannerError("");
        transitionScanner("idle");
    }, [destroyScanner, transitionScanner]);

    // Sync initial open defaults synchronously on open transition to prevent double-fetching
    const [prevOpen, setPrevOpen] = useState(open);
    if (open !== prevOpen) {
        setPrevOpen(open);
        if (open) {
            setActiveTab(initialTab);
            setScopeMode(defaultToSelectedScope && hasSelectedIssues ? "selected" : "active_deferred");
            setActiveFrameIndex(0);
            setIsPaused(false);
            setDownloadError(null);
            setCopiedQr(false);
        }
    }

    useEffect(() => {
        if (!open) {
            stopScanner();
        }
    }, [open, stopScanner]);

    // Fall back from "selected" scope if selection becomes empty
    useEffect(() => {
        if (scopeMode === "selected" && !hasSelectedIssues) {
            setScopeMode("active_deferred");
        }
    }, [hasSelectedIssues, scopeMode]);

    // Stop camera scanner when leaving the import tab
    useEffect(() => {
        if (activeTab !== "import") {
            stopScanner();
        }
    }, [activeTab, stopScanner]);

    // Track mount lifecycle & tear down camera on unmount
    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            scannerSessionRef.current += 1;
            destroyScanner();
        };
    }, [destroyScanner]);

    const currentFetchOptions = useCallback((): FetchMaintenanceHandoffOptions => {
        if (scopeMode === "selected" && stableSelectedIds.length > 0) {
            return {
                indicatorIds: stableSelectedIds,
                view: activeViewKey,
                includeHistory,
                node,
            };
        }
        return {
            statuses: scopeMode === "active_only"
                ? ["ACTIVE"]
                : ["ACTIVE", "DEFERRED_MAINTENANCE"],
            view: activeViewKey,
            includeHistory,
            node,
        };
    }, [activeViewKey, includeHistory, node, scopeMode, stableSelectedIds]);

    // Load QR handoff package whenever open on Export tab or parameters change
    useEffect(() => {
        if (!open || activeTab !== "export") {
            return;
        }
        const controller = new AbortController();
        setLoadingExport(true);
        setExportError(null);
        setDownloadError(null);
        setCopiedQr(false);

        const options = currentFetchOptions();
        void fetchMaintenanceHandoffQr({...options, signal: controller.signal})
            .then((response) => {
                if (controller.signal.aborted) return;
                setQrPackage(response);
                setActiveFrameIndex(0);
            })
            .catch((err) => {
                if (controller.signal.aborted) return;
                setQrPackage(null);
                setQrRaster(null);
                setExportError(err instanceof Error ? err.message : t("diagHandoffLoadFailed"));
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoadingExport(false);
                }
            });

        return () => controller.abort();
    }, [activeTab, currentFetchOptions, open, refreshEpoch, selectedIdsKey, t]);

    const qrFrames = useMemo(() => qrPackage?.qrFrames ?? [], [qrPackage?.qrFrames]);
    const frameCount = qrFrames.length;
    const boundedFrameIndex = frameCount > 0 ? activeFrameIndex % frameCount : 0;
    const activeFrameText = frameCount > 0 ? qrFrames[boundedFrameIndex] : "";

    const [qrMaxDisplayPixels, setQrMaxDisplayPixels] = useState<number>(() =>
        computeViewportBoundedQrMaxPixels(),
    );

    useEffect(() => {
        if (!open || typeof window === "undefined") return;
        const updateCeiling = () => setQrMaxDisplayPixels(computeViewportBoundedQrMaxPixels());
        updateCeiling();
        window.addEventListener("resize", updateCeiling);
        return () => window.removeEventListener("resize", updateCeiling);
    }, [open]);

    // Render module-aligned QR raster for the currently displayed frame
    useEffect(() => {
        if (!open || activeTab !== "export" || !activeFrameText) {
            setQrRaster(null);
            setQrRenderError(null);
            return;
        }
        let cancelled = false;
        setQrRenderError(null);
        void renderAlarmQrRaster(activeFrameText, qrMaxDisplayPixels)
            .then((raster) => {
                if (!cancelled) {
                    setQrRaster(raster);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setQrRaster(null);
                    setQrRenderError(t("diagHandoffQrRenderFailed"));
                }
            });
        return () => {
            cancelled = true;
        };
    }, [activeFrameText, activeTab, open, qrMaxDisplayPixels, t]);

    // Multi-frame smooth auto-cycling timer
    useEffect(() => {
        if (!open || activeTab !== "export" || isPaused || frameCount <= 1) {
            return;
        }
        const timer = window.setInterval(() => {
            setActiveFrameIndex((prev) => (prev + 1) % frameCount);
        }, cycleSpeedMs);
        return () => window.clearInterval(timer);
    }, [activeTab, cycleSpeedMs, frameCount, isPaused, open]);

    const handlePrevFrame = () => {
        if (frameCount <= 1) return;
        setActiveFrameIndex((prev) => (prev - 1 + frameCount) % frameCount);
    };

    const handleNextFrame = () => {
        if (frameCount <= 1) return;
        setActiveFrameIndex((prev) => (prev + 1) % frameCount);
    };

    const handleDownloadFile = async (format: "json" | "csv") => {
        setDownloadingKind(format);
        setDownloadError(null);
        try {
            const {blob, filename} = await downloadMaintenanceHandoffFile(format, currentFetchOptions());
            triggerBrowserDownload(blob, filename);
        } catch (err) {
            setDownloadError(err instanceof Error ? err.message : t("diagHandoffDownloadFailed"));
        } finally {
            setDownloadingKind(null);
        }
    };

    const handleDownloadPublicKey = async () => {
        setDownloadingKind("pem");
        setDownloadError(null);
        try {
            const {blob, filename} = await downloadHandoffPublicKeyPem({node});
            triggerBrowserDownload(blob, filename);
        } catch (err) {
            setDownloadError(err instanceof Error ? err.message : t("diagHandoffDownloadFailed"));
        } finally {
            setDownloadingKind(null);
        }
    };

    const handleCopyQrFrames = async () => {
        if (qrFrames.length === 0) return;
        const ok = await copyTextToClipboard(qrFrames.join("\n"));
        if (ok) {
            setCopiedQr(true);
            window.setTimeout(() => {
                if (mountedRef.current) {
                    setCopiedQr(false);
                }
            }, 2500);
        }
    };

    // --- Tab 2: Import Service Receipt handlers ---

    const runDryRunPreview = useCallback(async (
        payload: ImportServiceReceiptPayload,
        localEntries: ServiceReceiptEntry[],
    ) => {
        setPreviewing(true);
        setImportError(null);
        setAppliedResponse(null);
        setPendingPayload(payload);
        setLocalReceiptEntries(localEntries);
        try {
            const response = await importMaintenanceServiceReceipt(
                {...payload, dryRun: true},
                {node},
            );
            if (!mountedRef.current) return;
            setPreviewResponse(response);
        } catch (err) {
            if (!mountedRef.current) return;
            setPreviewResponse(null);
            setImportError(err instanceof Error ? err.message : t("diagHandoffPreviewFailed"));
        } finally {
            if (mountedRef.current) {
                setPreviewing(false);
            }
        }
    }, [node, t]);

    const formatParseFailureMessage = useCallback((parsed: Extract<ReturnType<typeof parseReceiptTextInput>, {ok: false}>): string => {
        switch (parsed.errorCode) {
            case "empty":
                return t("diagHandoffParseErrorEmpty");
            case "invalid_json":
                return t("diagHandoffParseErrorJson", {detail: parsed.detail || "syntax error"});
            case "wrong_prefix_handoff":
                return t("diagHandoffParseErrorWrongPrefix");
            case "incomplete_frames":
                return t("diagHandoffParseErrorIncomplete", {
                    received: parsed.received ?? 0,
                    total: parsed.total ?? 0,
                    missing: (parsed.missingParts ?? []).join(", "),
                });
            default:
                return t("diagHandoffParseErrorFormat");
        }
    }, [t]);

    const handlePreviewText = useCallback(async (rawText: string) => {
        const parsed = parseReceiptTextInput(rawText);
        if (!parsed.ok) {
            const failure = parsed as Extract<ReturnType<typeof parseReceiptTextInput>, {ok: false}>;
            setPreviewResponse(null);
            setAppliedResponse(null);
            setPendingPayload(null);
            setImportError(formatParseFailureMessage(failure));
            return;
        }
        await runDryRunPreview(parsed.payload, parsed.localEntries);
    }, [formatParseFailureMessage, runDryRunPreview]);

    const handleReceiptFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file) return;
        stopScanner();
        try {
            const text = await file.text();
            setPasteText(text);
            await handlePreviewText(text);
        } catch (err) {
            setImportError(err instanceof Error ? err.message : t("diagHandoffPreviewFailed"));
        }
    };

    const handleConfirmApply = async () => {
        if (!pendingPayload || !previewResponse || previewResponse.alreadyImported) {
            return;
        }
        setApplying(true);
        setImportError(null);
        try {
            const response = await importMaintenanceServiceReceipt(
                {...pendingPayload, dryRun: false},
                {node},
            );
            if (!mountedRef.current) return;
            setAppliedResponse(response);
            setPreviewResponse(null);
            await onImported?.(response);
        } catch (err) {
            if (!mountedRef.current) return;
            setImportError(err instanceof Error ? err.message : t("diagHandoffApplyFailed"));
        } finally {
            if (mountedRef.current) {
                setApplying(false);
            }
        }
    };

    const handleResetImport = () => {
        stopScanner();
        collectorRef.current.reset();
        setScanProgress({received: 0, total: 0, msgId: null, missingParts: []});
        setScannerNotice(null);
        setPasteText("");
        setImportError(null);
        setPendingPayload(null);
        setLocalReceiptEntries([]);
        setPreviewResponse(null);
        setAppliedResponse(null);
    };

    // Webcam Scanner lifecycle for multi-frame OSCAR-SR:1: capture
    const startScanner = () => {
        if (scannerStateRef.current !== "idle" && scannerStateRef.current !== "error") return;
        collectorRef.current.reset();
        setScanProgress({received: 0, total: 0, msgId: null, missingParts: []});
        setScannerError("");
        setScannerNotice(null);
        setImportError(null);
        scannerSessionRef.current += 1;
        transitionScanner("starting");
    };

    const failScanner = useCallback((reason: unknown, fallback: string) => {
        scannerSessionRef.current += 1;
        destroyScanner();
        setScannerError(reason instanceof Error ? reason.message : String(reason || fallback));
        transitionScanner("error");
    }, [destroyScanner, transitionScanner]);

    useEffect(() => {
        if (scannerState !== "starting" || scannerRef.current) return;
        const session = scannerSessionRef.current;
        const frame = requestAnimationFrame(() => {
            const video = videoRef.current;
            if (!video || session !== scannerSessionRef.current) return;

            const bounds = video.getBoundingClientRect();
            if (getComputedStyle(video).display === "none" || bounds.width <= 0 || bounds.height <= 0) {
                failScanner(new Error(t("alarmQrCameraVideoUnavailable")), t("alarmQrCameraError"));
                return;
            }

            let scanner: LiveQrScanner;
            try {
                scanner = createScanner(
                    video,
                    (result) => {
                        if (scannerStateRef.current !== "scanning" || scannerRef.current !== scanner) {
                            return;
                        }
                        const collectRes = collectorRef.current.addFrame(result.data);
                        if (!collectRes.accepted) {
                            if (collectRes.status === "wrong_prefix") {
                                setScannerNotice({severity: "warning", text: t("diagHandoffScannerWrongPrefix")});
                            } else {
                                setScannerNotice({severity: "info", text: t("diagHandoffScannerInvalidFrame")});
                            }
                            return;
                        }

                        setScanProgress({
                            received: collectRes.receivedCount,
                            total: collectRes.total,
                            msgId: collectRes.msgId,
                            missingParts: collectRes.missingParts,
                        });

                        if (collectRes.status === "switched" && collectRes.msgId) {
                            setScannerNotice({
                                severity: "info",
                                text: t("diagHandoffScannerSwitched", {
                                    msgId: collectRes.msgId,
                                    received: collectRes.receivedCount,
                                    total: collectRes.total,
                                }),
                            });
                        } else if (collectRes.status === "added") {
                            setScannerNotice(null);
                        }

                        if (collectRes.isComplete) {
                            const ordered = collectorRef.current.getOrderedFrames();
                            scannerSessionRef.current += 1;
                            destroyScanner();
                            transitionScanner("idle");
                            setPasteText(ordered.join("\n"));
                            const decodedEntries = tryDecodeReceiptEntriesFromQrFrames(ordered);
                            void runDryRunPreview({qrFrames: ordered}, decodedEntries);
                        }
                    },
                    {
                        preferredCamera: selectedCamera || "environment",
                        calculateScanRegion: calculateLiveScanRegion,
                        maxScansPerSecond: 10,
                        highlightScanRegion: true,
                        highlightCodeOutline: true,
                        returnDetailedScanResult: true,
                        onDecodeError: (reason) => {
                            if (isNoQrCodeResult(reason)) return;
                            if (session === scannerSessionRef.current && scannerRef.current === scanner) {
                                failScanner(reason, t("alarmQrCameraError"));
                            }
                        },
                    },
                );
            } catch (reason) {
                failScanner(reason, t("alarmQrCameraError"));
                return;
            }
            scannerRef.current = scanner;

            void scanner.start().then(async () => {
                if (session !== scannerSessionRef.current || scannerRef.current !== scanner) {
                    scanner.destroy();
                    return;
                }
                streamRef.current = video.srcObject as MediaStream | null;
                transitionScanner("scanning");
                try {
                    const available = await listCameras(true);
                    if (session !== scannerSessionRef.current || scannerRef.current !== scanner) return;
                    setCameras(available);
                    if (!selectedCamera && available.length > 0) {
                        setSelectedCamera(available[0].id);
                    }
                } catch {
                    // Active camera still works when enumeration fails
                }
            }).catch(async (reason) => {
                if (session !== scannerSessionRef.current || scannerRef.current !== scanner) return;
                let permissionState: PermissionState | undefined;
                try {
                    permissionState = await getCameraPermissionState();
                } catch {
                    // Ignore unsupported Permissions API
                }
                if (session !== scannerSessionRef.current || scannerRef.current !== scanner) return;
                const message = isCameraPermissionDenied(reason) || permissionState === "denied"
                    ? t("alarmQrCameraPermissionDenied")
                    : isGenericCameraNotFound(reason)
                        ? t("alarmQrCameraUnavailable")
                        : reason;
                failScanner(message, t("alarmQrCameraError"));
            });
        });
        return () => cancelAnimationFrame(frame);
    }, [
        createScanner,
        destroyScanner,
        failScanner,
        getCameraPermissionState,
        listCameras,
        runDryRunPreview,
        scannerState,
        selectedCamera,
        t,
        transitionScanner,
    ]);

    const handleCameraChange = async (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const nextId = event.target.value;
        const scanner = scannerRef.current;
        if (!nextId || !scanner || scannerStateRef.current !== "scanning") return;
        setSelectedCamera(nextId);
        try {
            await scanner.setCamera(nextId);
        } catch (reason) {
            failScanner(reason, t("alarmQrCameraError"));
        }
    };

    const envelope = qrPackage?.envelope ?? null;
    const payload = envelope?.payload ?? null;
    const signature = envelope?.signature ?? null;
    const targetsSummary = useMemo(
        () => (payload ? extractHandoffTargetsSummary(payload) : {count: 0, labels: []}),
        [payload],
    );

    const videoVisible = scannerState === "starting" || scannerState === "scanning";
    const scannerStatusText = scannerState === "idle"
        ? t("diagHandoffScannerStatusIdle")
        : scannerState === "starting"
            ? t("diagHandoffScannerStatusStarting")
            : scannerState === "scanning"
                ? t("diagHandoffScannerStatusScanning")
                : t("diagHandoffScannerStatusError", {error: scannerError || t("alarmQrCameraError")});

    const renderReceiptEntriesTable = (
        entries: ReceiptImportEntryResult[],
        isAppliedView: boolean,
    ) => (
        <TableContainer
            component={Paper}
            variant="outlined"
            sx={{maxHeight: 300, overflow: "auto"}}
            data-testid={isAppliedView ? "handoff-applied-table" : "handoff-preview-table"}
        >
            <Table size="small" stickyHeader>
                <TableHead>
                    <TableRow sx={{"& th": {fontWeight: 700, whiteSpace: "nowrap"}}}>
                        <TableCell>{t("diagHandoffColTarget")}</TableCell>
                        <TableCell>{t("diagHandoffColIssue")}</TableCell>
                        <TableCell>{t("diagHandoffColAction")}</TableCell>
                        <TableCell>{t("diagHandoffColCategory")}</TableCell>
                        <TableCell>{t("diagHandoffColWorkPerformed")}</TableCell>
                        <TableCell>{isAppliedView ? t("diagHandoffColResultStatus") : t("diagHandoffColStatus")}</TableCell>
                    </TableRow>
                </TableHead>
                <TableBody>
                    {entries.map((entry) => {
                        const localEntry = localReceiptEntries[entry.index];
                        const targetDisplay = entry.targetLabel || entry.targetUid
                            ? formatTargetLabel(entry.targetUid || "", entry.targetLabel || "", t)
                            : "—";
                        const issueTitle = entry.dtcCode ? formatDtcTitle(entry.dtcCode, t) : "—";
                        const workPerformed =
                            entry.workPerformed
                            || localEntry?.workPerformed
                            || localEntry?.summary
                            || localEntry?.note
                            || entry.message
                            || "—";
                        const statusMeta = resolveImportStatusMeta(entry.status, t);
                        const showSeparateMessage = Boolean(entry.message && entry.message !== workPerformed);

                        return (
                            <TableRow
                                key={`${entry.index}-${entry.matchedIndicatorId ?? entry.dtcCode ?? "row"}`}
                                data-testid={`handoff-preview-row-${entry.index}`}
                            >
                                <TableCell sx={{whiteSpace: "nowrap", fontWeight: 600}}>
                                    {targetDisplay}
                                </TableCell>
                                <TableCell>
                                    <Typography variant="body2" sx={{
                                        fontWeight: 600
                                    }}>
                                        {issueTitle}
                                    </Typography>
                                    {entry.dtcCode && (
                                        <Typography
                                            variant="caption"
                                            sx={{
                                                color: "text.secondary",
                                                fontFamily: "monospace"
                                            }}>
                                            {entry.dtcCode}
                                        </Typography>
                                    )}
                                </TableCell>
                                <TableCell sx={{whiteSpace: "nowrap"}}>
                                    <Chip
                                        size="small"
                                        variant="outlined"
                                        color="primary"
                                        label={formatResolutionActionLabel(entry.resolutionAction, t)}
                                    />
                                </TableCell>
                                <TableCell sx={{whiteSpace: "nowrap"}}>
                                    {formatServiceCategoryLabel(entry.serviceCategory, t)}
                                </TableCell>
                                <TableCell sx={{maxWidth: 260}}>
                                    <Typography variant="body2" sx={{overflowWrap: "anywhere"}}>
                                        {workPerformed}
                                    </Typography>
                                </TableCell>
                                <TableCell>
                                    <Stack spacing={0.25} sx={{
                                        alignItems: "flex-start"
                                    }}>
                                        <Chip
                                            size="small"
                                            color={statusMeta.color}
                                            variant={statusMeta.color === "success" ? "filled" : "outlined"}
                                            label={statusMeta.label}
                                        />
                                        {showSeparateMessage && (
                                            <Typography variant="caption" sx={{
                                                color: "text.secondary"
                                            }}>
                                                {entry.message}
                                            </Typography>
                                        )}
                                    </Stack>
                                </TableCell>
                            </TableRow>
                        );
                    })}
                </TableBody>
            </Table>
        </TableContainer>
    );

    const nothingToApply = Boolean(
        previewResponse
        && previewResponse.appliedEntries === 0
        && previewResponse.indicatorsUpdated === 0
        && previewResponse.annotationsCreated === 0,
    );

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="md"
            fullWidth
            aria-labelledby={titleId}
            data-testid="maintenance-handoff-dialog"
        >
            <DialogTitle id={titleId} sx={{pb: 1}}>
                <Stack direction="row" spacing={1} sx={{
                    alignItems: "center"
                }}>
                    <QrCode2Rounded color="primary" aria-hidden="true"/>
                    <Box>
                        <Typography
                            variant="h6"
                            component="span"
                            sx={{
                                fontWeight: 700,
                                display: "block"
                            }}>
                            {t("diagHandoffDialogTitle")}
                        </Typography>
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                display: "block"
                            }}>
                            {t("diagHandoffDialogSubtitle")}
                        </Typography>
                    </Box>
                </Stack>
            </DialogTitle>

            <Box sx={{borderBottom: 1, borderColor: "divider", px: 3}}>
                <OverflowTabs<HandoffTab>
                    items={[
                        {
                            value: "export",
                            label: t("diagHandoffTabExport"),
                            testId: "handoff-tab-export",
                        },
                        {
                            value: "import",
                            label: t("diagHandoffTabImport"),
                            testId: "handoff-tab-import",
                        },
                    ]}
                    value={activeTab}
                    onChange={(next) => setActiveTab(next)}
                    ariaLabel={t("diagHandoffTabsAria")}
                    tablistTestId="maintenance-handoff-tabs"
                    moreButtonTestId="handoff-tabs-more-btn"
                    moreMenuTestId="handoff-tabs-more-menu"
                    moreItemTestIdPrefix="handoff-more-item"
                    size="compact"
                    bordered={false}
                    recheckKey={`${open}-${language}`}
                />
            </Box>

            <DialogContent dividers>
                {/* TAB 1: EXPORT HANDOFF (OSCAR -> NMT) */}
                {activeTab === "export" && (
                    <Stack spacing={2} data-testid="handoff-export-panel">
                        <Stack
                            direction={{xs: "column", sm: "row"}}
                            spacing={1.5}
                            sx={{
                                alignItems: {xs: "stretch", sm: "center"},
                                justifyContent: "space-between"
                            }}>
                            <FormControl size="small" sx={{minWidth: 250}}>
                                <InputLabel id={`${scopeSelectId}-label`}>
                                    {t("diagHandoffScopeLabel")}
                                </InputLabel>
                                <Select
                                    labelId={`${scopeSelectId}-label`}
                                    id={scopeSelectId}
                                    label={t("diagHandoffScopeLabel")}
                                    value={scopeMode}
                                    onChange={(e) => setScopeMode(e.target.value as MaintenanceHandoffScopeMode)}
                                    data-testid="handoff-scope-select"
                                >
                                    <MenuItem value="active_deferred" data-testid="handoff-scope-active-deferred">
                                        {t("diagHandoffScopeActiveDeferred")}
                                    </MenuItem>
                                    <MenuItem value="active_only" data-testid="handoff-scope-active-only">
                                        {t("diagHandoffScopeActiveOnly")}
                                    </MenuItem>
                                    <MenuItem
                                        value="selected"
                                        disabled={!hasSelectedIssues}
                                        data-testid="handoff-scope-selected"
                                    >
                                        {t("diagHandoffScopeSelected", {count: selectedIndicatorIds.length})}
                                    </MenuItem>
                                </Select>
                            </FormControl>

                            <Stack
                                direction="row"
                                spacing={1}
                                useFlexGap
                                sx={{
                                    alignItems: "center",
                                    flexWrap: "wrap"
                                }}>
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            size="small"
                                            checked={includeHistory}
                                            onChange={(e) => setIncludeHistory(e.target.checked)}
                                            data-testid="handoff-include-history-toggle"
                                        />
                                    }
                                    label={
                                        <Typography variant="body2" sx={{
                                            color: "text.secondary"
                                        }}>
                                            {t("diagHandoffIncludeHistory")}
                                        </Typography>
                                    }
                                    sx={{mr: 0}}
                                />
                                <Button
                                    type="button"
                                    size="small"
                                    variant="text"
                                    startIcon={<RefreshRounded fontSize="small" aria-hidden="true"/>}
                                    disabled={loadingExport}
                                    onClick={() => setRefreshEpoch((prev) => prev + 1)}
                                    data-testid="handoff-refresh-btn"
                                    sx={{textTransform: "none"}}
                                >
                                    {t("refresh")}
                                </Button>
                            </Stack>
                        </Stack>

                        {exportError && (
                            <Alert severity="error" role="alert" data-testid="handoff-export-error">
                                {exportError}
                            </Alert>
                        )}

                        {loadingExport ? (
                            <Stack
                                direction="row"
                                spacing={1.25}
                                sx={{
                                    alignItems: "center",
                                    justifyContent: "center",
                                    py: 4
                                }}>
                                <CircularProgress size={22} aria-label={t("diagHandoffLoadingPackage")}/>
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t("diagHandoffLoadingPackage")}
                                </Typography>
                            </Stack>
                        ) : qrPackage && payload && signature ? (
                            <Stack spacing={qrMaxDisplayPixels <= 340 ? 1 : 1.5}>
                                {/* Cryptographic verification + Sandbox + Summary badges */}
                                <Paper
                                    variant="outlined"
                                    sx={{p: qrMaxDisplayPixels <= 340 ? 1 : 1.5}}
                                    data-testid="handoff-summary-box"
                                >
                                    <Stack spacing={qrMaxDisplayPixels <= 340 ? 0.5 : 1}>
                                        <Stack
                                            direction="row"
                                            spacing={0.75}
                                            useFlexGap
                                            sx={{
                                                alignItems: "center",
                                                flexWrap: "wrap"
                                            }}>
                                            <Tooltip
                                                title={t("diagHandoffSignedTooltip", {
                                                    fingerprint: signature.keyFingerprintSha256,
                                                })}
                                                arrow
                                            >
                                                <Chip
                                                    size="small"
                                                    color="success"
                                                    variant="outlined"
                                                    icon={<VerifiedUserRounded fontSize="small" aria-hidden="true"/>}
                                                    label={t("diagHandoffSignedChip", {
                                                        keyId: shortKeyId(signature.keyId, signature.keyFingerprintSha256),
                                                    })}
                                                    data-testid="handoff-signed-chip"
                                                    sx={{fontWeight: 700}}
                                                />
                                            </Tooltip>

                                            {payload.sandboxMode === true && (
                                                <Chip
                                                    size="small"
                                                    color="warning"
                                                    variant="filled"
                                                    icon={<WarningAmberRounded fontSize="small" aria-hidden="true"/>}
                                                    label={t("diagHandoffSandboxBadge")}
                                                    data-testid="handoff-sandbox-badge"
                                                    sx={{fontWeight: 700}}
                                                />
                                            )}

                                            {payload.summary.critical > 0 && (
                                                <Chip
                                                    size="small"
                                                    color="error"
                                                    variant="filled"
                                                    label={`${payload.summary.critical} ${t("diagSeverityCritical")}`}
                                                    sx={{fontWeight: 700}}
                                                />
                                            )}
                                            {payload.summary.maintenance > 0 && (
                                                <Chip
                                                    size="small"
                                                    color="warning"
                                                    variant="filled"
                                                    label={`${payload.summary.maintenance} ${t("diagSeverityMaintenance")}`}
                                                    sx={{fontWeight: 700}}
                                                />
                                            )}
                                            {payload.summary.advisory > 0 && (
                                                <Chip
                                                    size="small"
                                                    color="info"
                                                    variant="outlined"
                                                    label={`${payload.summary.advisory} ${t("diagSeverityAdvisory")}`}
                                                    sx={{fontWeight: 600}}
                                                />
                                            )}
                                        </Stack>

                                        <Typography variant="subtitle2" sx={{
                                            fontWeight: 700
                                        }}>
                                            {t("diagHandoffSummaryCounts", {
                                                issues: payload.summary.totalIssues,
                                                targets: targetsSummary.count,
                                            })}
                                        </Typography>

                                        {targetsSummary.labels.length > 0 && (
                                            <Typography
                                                variant="body2"
                                                data-testid="handoff-summary-targets"
                                                sx={{
                                                    color: "text.secondary"
                                                }}
                                            >
                                                {t("diagHandoffSummaryTargetsList", {
                                                    targets: targetsSummary.labels.join(", "),
                                                })}
                                            </Typography>
                                        )}

                                        <Typography variant="caption" sx={{
                                            color: "text.secondary"
                                        }}>
                                            {t("diagHandoffIdMeta", {
                                                id: payload.handoffId,
                                                time: formatDiagnosticTimestamp(payload.generatedAt, intlLocale),
                                            })}
                                        </Typography>
                                    </Stack>
                                </Paper>

                                {payload.summary.totalIssues === 0 && (
                                    <Alert severity="info">
                                        {t("diagHandoffSummaryNoIssues")}
                                    </Alert>
                                )}

                                {/* Module-aligned QR Display & Multi-Frame Controls */}
                                {frameCount > 0 && (
                                    <Paper
                                        variant="outlined"
                                        sx={{p: qrMaxDisplayPixels <= 340 ? 1.25 : 2}}
                                        data-testid="handoff-qr-section"
                                    >
                                        <Stack spacing={qrMaxDisplayPixels <= 340 ? 1 : 1.5} sx={{
                                            alignItems: "center"
                                        }}>
                                            {qrRenderError ? (
                                                <Alert severity="warning" sx={{width: "100%"}}>
                                                    {qrRenderError}
                                                </Alert>
                                            ) : qrRaster ? (
                                                <Box
                                                    sx={{
                                                        width: "100%",
                                                        overflow: "auto",
                                                        display: "flex",
                                                        justifyContent: "safe center",
                                                    }}
                                                >
                                                    <Box
                                                        sx={{
                                                            p: 1,
                                                            bgcolor: "#ffffff",
                                                            borderRadius: 1.5,
                                                            border: "1px solid",
                                                            borderColor: "divider",
                                                            display: "inline-flex",
                                                        }}
                                                    >
                                                        <Box
                                                            component="img"
                                                            src={qrRaster.displayDataUrl}
                                                            alt={t("diagHandoffQrAlt", {
                                                                current: boundedFrameIndex + 1,
                                                                total: frameCount,
                                                            })}
                                                            data-testid="handoff-qr-image"
                                                            data-qr-frame-index={boundedFrameIndex}
                                                            data-qr-frame-count={frameCount}
                                                            data-qr-version={qrRaster.version}
                                                            data-qr-display-scale={qrRaster.displayModuleScale}
                                                            sx={{
                                                                display: "block",
                                                                flex: "0 0 auto",
                                                                width: `${qrRaster.displayPixelSize}px`,
                                                                height: `${qrRaster.displayPixelSize}px`,
                                                                maxWidth: "none",
                                                                imageRendering: "pixelated",
                                                            }}
                                                        />
                                                    </Box>
                                                </Box>
                                            ) : (
                                                <CircularProgress size={28}/>
                                            )}

                                            {frameCount > 1 && (
                                                <Stack
                                                    direction="row"
                                                    spacing={1}
                                                    useFlexGap
                                                    data-testid="handoff-qr-multiframe-controls"
                                                    sx={{
                                                        alignItems: "center",
                                                        justifyContent: "center",
                                                        flexWrap: "wrap"
                                                    }}>
                                                    <Button
                                                        type="button"
                                                        size="small"
                                                        variant="outlined"
                                                        startIcon={<NavigateBeforeRounded fontSize="small" aria-hidden="true"/>}
                                                        onClick={handlePrevFrame}
                                                        data-testid="handoff-qr-prev-btn"
                                                        sx={{textTransform: "none"}}
                                                    >
                                                        {t("diagHandoffQrPrevBtn")}
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="small"
                                                        variant="contained"
                                                        startIcon={
                                                            isPaused
                                                                ? <PlayArrowRounded fontSize="small" aria-hidden="true"/>
                                                                : <PauseRounded fontSize="small" aria-hidden="true"/>
                                                        }
                                                        aria-pressed={isPaused}
                                                        onClick={() => setIsPaused((prev) => !prev)}
                                                        data-testid="handoff-qr-play-pause-btn"
                                                        sx={{textTransform: "none"}}
                                                    >
                                                        {isPaused ? t("diagHandoffQrPlayBtn") : t("diagHandoffQrPauseBtn")}
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="small"
                                                        variant="outlined"
                                                        endIcon={<NavigateNextRounded fontSize="small" aria-hidden="true"/>}
                                                        onClick={handleNextFrame}
                                                        data-testid="handoff-qr-next-btn"
                                                        sx={{textTransform: "none"}}
                                                    >
                                                        {t("diagHandoffQrNextBtn")}
                                                    </Button>

                                                    <Chip
                                                        size="small"
                                                        color="primary"
                                                        variant="outlined"
                                                        label={t("diagHandoffQrFrameChip", {
                                                            current: boundedFrameIndex + 1,
                                                            total: frameCount,
                                                        })}
                                                        data-testid="handoff-qr-frame-chip"
                                                        sx={{fontWeight: 700, fontVariantNumeric: "tabular-nums"}}
                                                    />

                                                    <Stack direction="row" spacing={0.5} sx={{
                                                        alignItems: "center"
                                                    }}>
                                                        <Typography
                                                            variant="caption"
                                                            sx={{
                                                                color: "text.secondary",
                                                                fontWeight: 600
                                                            }}>
                                                            {`${t("diagHandoffQrSpeedLabel")}:`}
                                                        </Typography>
                                                        <ToggleButtonGroup
                                                            size="small"
                                                            exclusive
                                                            value={cycleSpeedMs}
                                                            aria-label={t("diagHandoffQrSpeedLabel")}
                                                            data-testid="handoff-qr-speed-group"
                                                            onChange={(_e, next: number | null) => {
                                                                if (next !== null) {
                                                                    setCycleSpeedMs(next);
                                                                }
                                                            }}
                                                        >
                                                            {QR_CYCLE_SPEED_OPTIONS.map((ms) => (
                                                                <ToggleButton
                                                                    key={ms}
                                                                    value={ms}
                                                                    data-testid={`handoff-qr-speed-${ms}`}
                                                                    sx={{py: 0.25, px: 0.9, textTransform: "none", fontSize: "0.75rem"}}
                                                                >
                                                                    {`${(ms / 1000).toFixed(1)}s`}
                                                                </ToggleButton>
                                                            ))}
                                                        </ToggleButtonGroup>
                                                    </Stack>
                                                </Stack>
                                            )}

                                            <Typography variant="caption" sx={{
                                                color: "text.secondary"
                                            }}>
                                                {t("diagHandoffQrPayloadMeta", {
                                                    frames: qrPackage.frameCount ?? frameCount,
                                                    chars: qrPackage.totalQrChars ?? qrFrames.join("").length,
                                                    compressed: qrPackage.compressedBytes ?? 0,
                                                })}
                                            </Typography>
                                        </Stack>
                                    </Paper>
                                )}
                            </Stack>
                        ) : null}

                        {downloadError && (
                            <Alert severity="error" role="alert" data-testid="handoff-download-error">
                                {downloadError}
                            </Alert>
                        )}

                        {/* One-Click Export Action Buttons */}
                        <Stack direction="row" spacing={1} useFlexGap sx={{
                            flexWrap: "wrap"
                        }}>
                            <Button
                                type="button"
                                size="small"
                                variant="contained"
                                startIcon={<DownloadRounded fontSize="small" aria-hidden="true"/>}
                                disabled={loadingExport || downloadingKind !== null}
                                onClick={() => void handleDownloadFile("json")}
                                data-testid="handoff-download-json-btn"
                                sx={{textTransform: "none"}}
                            >
                                {t("diagHandoffDownloadJsonBtn")}
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                startIcon={<TableChartRounded fontSize="small" aria-hidden="true"/>}
                                disabled={loadingExport || downloadingKind !== null}
                                onClick={() => void handleDownloadFile("csv")}
                                data-testid="handoff-download-csv-btn"
                                sx={{textTransform: "none"}}
                            >
                                {t("diagHandoffDownloadCsvBtn")}
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                startIcon={<KeyRounded fontSize="small" aria-hidden="true"/>}
                                disabled={downloadingKind !== null}
                                onClick={() => void handleDownloadPublicKey()}
                                data-testid="handoff-download-pem-btn"
                                sx={{textTransform: "none"}}
                            >
                                {t("diagHandoffDownloadPemBtn")}
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                color={copiedQr ? "success" : "primary"}
                                startIcon={
                                    copiedQr
                                        ? <CheckRounded fontSize="small" aria-hidden="true"/>
                                        : <ContentCopyRounded fontSize="small" aria-hidden="true"/>
                                }
                                disabled={frameCount === 0}
                                onClick={() => void handleCopyQrFrames()}
                                data-testid="handoff-copy-qr-btn"
                                sx={{textTransform: "none"}}
                            >
                                {copiedQr ? t("diagHandoffCopiedQr") : t("diagHandoffCopyQrBtn")}
                            </Button>
                        </Stack>
                    </Stack>
                )}

                {/* TAB 2: IMPORT SERVICE RECEIPT (NMT -> OSCAR) */}
                {activeTab === "import" && (
                    <Stack spacing={2} data-testid="handoff-import-panel">
                        {!canAcknowledge ? (
                            <Alert severity="info" data-testid="handoff-import-readonly-notice">
                                {t("diagHandoffImportReadOnlyNotice")}
                            </Alert>
                        ) : (
                            <>
                                <Alert severity="info">
                                    {t("diagHandoffImportIntro")}
                                </Alert>

                                {/* Input Modes 1 & 2: Webcam QR Scanner + File Upload */}
                                <Stack direction="row" spacing={1} useFlexGap sx={{
                                    flexWrap: "wrap"
                                }}>
                                    {scannerState === "idle" || scannerState === "error" ? (
                                        <Button
                                            type="button"
                                            size="small"
                                            variant="contained"
                                            startIcon={<QrCodeScannerRounded fontSize="small" aria-hidden="true"/>}
                                            disabled={previewing || applying}
                                            onClick={startScanner}
                                            data-testid="handoff-scanner-toggle-btn"
                                            sx={{textTransform: "none"}}
                                        >
                                            {t("diagHandoffScannerStartBtn")}
                                        </Button>
                                    ) : (
                                        <Button
                                            type="button"
                                            size="small"
                                            color="error"
                                            variant="outlined"
                                            startIcon={<StopCircleRounded fontSize="small" aria-hidden="true"/>}
                                            onClick={stopScanner}
                                            data-testid="handoff-scanner-toggle-btn"
                                            sx={{textTransform: "none"}}
                                        >
                                            {t("diagHandoffScannerStopBtn")}
                                        </Button>
                                    )}

                                    <Button
                                        type="button"
                                        size="small"
                                        variant="outlined"
                                        startIcon={<UploadFileRounded fontSize="small" aria-hidden="true"/>}
                                        disabled={previewing || applying}
                                        onClick={() => receiptFileInputRef.current?.click()}
                                        data-testid="handoff-upload-file-btn"
                                        sx={{textTransform: "none"}}
                                    >
                                        {t("diagHandoffUploadFileBtn")}
                                    </Button>

                                    {(pasteText || previewResponse || appliedResponse || importError) && (
                                        <Button
                                            type="button"
                                            size="small"
                                            variant="text"
                                            startIcon={<RestartAltRounded fontSize="small" aria-hidden="true"/>}
                                            disabled={previewing || applying}
                                            onClick={handleResetImport}
                                            data-testid="handoff-clear-import-btn"
                                            sx={{textTransform: "none"}}
                                        >
                                            {t("diagHandoffClearImportBtn")}
                                        </Button>
                                    )}
                                </Stack>

                                <input
                                    ref={receiptFileInputRef}
                                    type="file"
                                    hidden
                                    accept=".json,.txt,application/json,text/plain"
                                    onChange={(e) => void handleReceiptFileUpload(e)}
                                    data-testid="handoff-receipt-file-input"
                                />

                                {/* Live Webcam Viewport & Multi-Frame Collector Progress */}
                                <Box
                                    data-testid="handoff-scanner-preview"
                                    sx={{
                                        position: "relative",
                                        width: "100%",
                                        height: {xs: 220, sm: 300},
                                        maxHeight: 340,
                                        display: videoVisible ? "block" : "none",
                                        borderRadius: 1,
                                        overflow: "hidden",
                                    }}
                                >
                                    <Box
                                        component="video"
                                        ref={videoRef}
                                        muted
                                        playsInline
                                        data-testid="handoff-scanner-video"
                                        sx={{
                                            display: "block",
                                            width: "100%",
                                            height: "100%",
                                            objectFit: "contain",
                                            bgcolor: "black",
                                        }}
                                    />
                                </Box>

                                {(scannerState !== "idle" || scanProgress.total > 0) && (
                                    <Stack spacing={1}>
                                        <Alert
                                            severity={scannerState === "error" ? "error" : scannerState === "scanning" ? "success" : "info"}
                                            role={scannerState === "error" ? "alert" : "status"}
                                            aria-live={scannerState === "error" ? "assertive" : "polite"}
                                            data-testid="handoff-scanner-status"
                                        >
                                            {scannerStatusText}
                                        </Alert>

                                        {scanProgress.total > 0 && (
                                            <Box data-testid="handoff-scanner-progress">
                                                <Stack
                                                    direction="row"
                                                    sx={{
                                                        justifyContent: "space-between",
                                                        alignItems: "center",
                                                        mb: 0.5
                                                    }}>
                                                    <Typography variant="body2" sx={{
                                                        fontWeight: 700
                                                    }}>
                                                        {t("diagHandoffScannerProgress", {
                                                            received: scanProgress.received,
                                                            total: scanProgress.total,
                                                        })}
                                                    </Typography>
                                                    {scanProgress.missingParts.length > 0 && (
                                                        <Typography variant="caption" sx={{
                                                            color: "text.secondary"
                                                        }}>
                                                            {t("diagHandoffScannerMissingFrames", {
                                                                missing: scanProgress.missingParts.join(", "),
                                                            })}
                                                        </Typography>
                                                    )}
                                                </Stack>
                                                <LinearProgress
                                                    variant="determinate"
                                                    value={Math.round((scanProgress.received / Math.max(1, scanProgress.total)) * 100)}
                                                />
                                            </Box>
                                        )}

                                        {scannerNotice && (
                                            <Alert severity={scannerNotice.severity} data-testid="handoff-scanner-notice">
                                                {scannerNotice.text}
                                            </Alert>
                                        )}

                                        {videoVisible && cameras.length > 1 && (
                                            <TextField
                                                select
                                                size="small"
                                                label={t("alarmQrCameraSelector")}
                                                value={selectedCamera}
                                                onChange={(e) => void handleCameraChange(e)}
                                                disabled={scannerState !== "scanning"}
                                                slotProps={{
                                                    htmlInput: {"data-testid": "handoff-scanner-camera-select"},
                                                    select: {native: true}
                                                }}>
                                                {cameras.map((cam) => (
                                                    <option key={cam.id} value={cam.id}>
                                                        {cam.label || t("alarmQrUnknownCamera")}
                                                    </option>
                                                ))}
                                            </TextField>
                                        )}
                                    </Stack>
                                )}

                                <Divider>{t("or")}</Divider>

                                {/* Input Mode 3: Paste Receipt JSON or OSCAR-SR:1: QR Text */}
                                <Stack spacing={1.25}>
                                    <TextField
                                        multiline
                                        minRows={4}
                                        fullWidth
                                        size="small"
                                        label={t("diagHandoffPasteLabel")}
                                        placeholder={t("diagHandoffPastePlaceholder")}
                                        value={pasteText}
                                        onChange={(e) => setPasteText(e.target.value)}
                                        disabled={previewing || applying}
                                        slotProps={{
                                            htmlInput: {"data-testid": "handoff-receipt-paste-input"}
                                        }}
                                    />
                                    <Box>
                                        <Button
                                            type="button"
                                            size="small"
                                            variant="outlined"
                                            startIcon={<PreviewRounded fontSize="small" aria-hidden="true"/>}
                                            disabled={!pasteText.trim() || previewing || applying}
                                            onClick={() => void handlePreviewText(pasteText)}
                                            data-testid="handoff-preview-import-btn"
                                            sx={{textTransform: "none"}}
                                        >
                                            {previewing ? t("diagHandoffPreviewing") : t("diagHandoffPreviewBtn")}
                                        </Button>
                                    </Box>
                                </Stack>

                                {importError && (
                                    <Alert severity="error" role="alert" data-testid="handoff-import-error">
                                        {importError}
                                    </Alert>
                                )}

                                {/* Dry-Run Preview Panel */}
                                {previewResponse && !appliedResponse && (
                                    <Paper
                                        variant="outlined"
                                        sx={{p: 1.75}}
                                        data-testid="handoff-import-preview"
                                    >
                                        <Stack spacing={1.5}>
                                            <Box>
                                                <Typography variant="subtitle2" sx={{
                                                    fontWeight: 700
                                                }}>
                                                    {t("diagHandoffPreviewHeading")}
                                                </Typography>
                                                <Typography variant="body2" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    {t("diagHandoffReceiptMeta", {
                                                        receiptId: previewResponse.receiptId || "—",
                                                        source: previewResponse.sourceSystem || "NMT",
                                                        technician: previewResponse.technician || t("unknown"),
                                                    })}
                                                </Typography>
                                                {previewResponse.handoffId && (
                                                    <Typography
                                                        variant="caption"
                                                        sx={{
                                                            color: "text.secondary",
                                                            display: "block"
                                                        }}>
                                                        {t("diagHandoffHandoffLinkMeta", {handoffId: previewResponse.handoffId})}
                                                    </Typography>
                                                )}
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        color: "text.secondary",
                                                        display: "block",
                                                        mt: 0.25
                                                    }}>
                                                    {t("diagHandoffPreviewCounts", {
                                                        requested: previewResponse.requestedEntries,
                                                        applied: previewResponse.appliedEntries,
                                                        skipped: previewResponse.skippedEntries,
                                                        indicators: previewResponse.indicatorsUpdated,
                                                        annotations: previewResponse.annotationsCreated,
                                                    })}
                                                </Typography>
                                            </Box>

                                            {previewResponse.alreadyImported && (
                                                <Alert
                                                    severity="warning"
                                                    data-testid="handoff-already-imported-alert"
                                                >
                                                    <Typography variant="body2" sx={{
                                                        fontWeight: 600
                                                    }}>
                                                        {t("diagHandoffAlreadyImportedWarning", {
                                                            receiptId: previewResponse.receiptId || "—",
                                                        })}
                                                    </Typography>
                                                    {previewResponse.importedBy && previewResponse.importedAt && (
                                                        <Typography variant="caption" sx={{
                                                            display: "block"
                                                        }}>
                                                            {t("diagHandoffAlreadyImportedBy", {
                                                                user: previewResponse.importedBy,
                                                                time: formatDiagnosticTimestamp(previewResponse.importedAt, intlLocale),
                                                            })}
                                                        </Typography>
                                                    )}
                                                </Alert>
                                            )}

                                            {renderReceiptEntriesTable(previewResponse.results ?? [], false)}

                                            <Stack direction="row" spacing={1} sx={{
                                                justifyContent: "flex-end"
                                            }}>
                                                <Button
                                                    type="button"
                                                    variant="contained"
                                                    color="primary"
                                                    startIcon={<CheckCircleRounded fontSize="small" aria-hidden="true"/>}
                                                    disabled={previewResponse.alreadyImported || nothingToApply || applying}
                                                    onClick={() => void handleConfirmApply()}
                                                    data-testid="handoff-confirm-import-btn"
                                                    sx={{textTransform: "none"}}
                                                >
                                                    {applying
                                                        ? t("diagHandoffApplying")
                                                        : t("diagHandoffConfirmApplyBtn")}
                                                </Button>
                                            </Stack>
                                        </Stack>
                                    </Paper>
                                )}

                                {/* Applied Success Summary */}
                                {appliedResponse && (
                                    <Stack spacing={1.5} data-testid="handoff-import-success">
                                        <Alert severity="success">
                                            <Typography variant="subtitle2" sx={{
                                                fontWeight: 700
                                            }}>
                                                {t("diagHandoffApplySuccessTitle", {
                                                    receiptId: appliedResponse.receiptId || "—",
                                                })}
                                            </Typography>
                                            <Typography variant="body2">
                                                {t("diagHandoffApplySuccessSummary", {
                                                    applied: appliedResponse.appliedEntries,
                                                    requested: appliedResponse.requestedEntries,
                                                    indicators: appliedResponse.indicatorsUpdated,
                                                    annotations: appliedResponse.annotationsCreated,
                                                    skipped: appliedResponse.skippedEntries,
                                                })}
                                            </Typography>
                                        </Alert>

                                        {renderReceiptEntriesTable(appliedResponse.results ?? [], true)}

                                        <Box>
                                            <Button
                                                type="button"
                                                size="small"
                                                variant="outlined"
                                                startIcon={<RestartAltRounded fontSize="small" aria-hidden="true"/>}
                                                onClick={handleResetImport}
                                                data-testid="handoff-import-another-btn"
                                                sx={{textTransform: "none"}}
                                            >
                                                {t("diagHandoffImportAnotherBtn")}
                                            </Button>
                                        </Box>
                                    </Stack>
                                )}
                            </>
                        )}
                    </Stack>
                )}
            </DialogContent>

            <DialogActions>
                <Button type="button" onClick={onClose} data-testid="handoff-close-btn">
                    {t("close")}
                </Button>
            </DialogActions>
        </Dialog>
    );
}
