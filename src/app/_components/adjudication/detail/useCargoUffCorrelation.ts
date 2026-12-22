"use client";

/*
 * Copyright (c) 2024. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {Dispatch, SetStateAction, useEffect, useState} from "react";
import {INode} from "@/lib/data/osh/Node";
import {
    fetchActiveCargoUffInfo,
    searchCargoUff,
    stageCargoUffForAdjudication,
    UffSearchMatch,
} from "@/lib/data/oscar/CargoUffApi";
import {normalizeVehicleId} from "@/lib/data/oscar/VehicleSearch";
import {
    AdjudicationTranslateFn,
    FileWithWebId,
    ScannedDataWithWebId,
    UffStatusState,
    UffViewerTarget,
} from "./adjudicationDetailTypes";

export interface UseCargoUffCorrelationParams {
    eventParentNode: INode | null;
    eventStartTime: string | undefined;
    effectiveCorrelationVehicleId: string;
    relatedSearchNonce: number;
    ocrFetchImpl?: typeof fetch;
    uploadedFiles: FileWithWebId[];
    setUploadedFiles: Dispatch<SetStateAction<FileWithWebId[]>>;
    scannedData: ScannedDataWithWebId[];
    syncAutoSecondaryInspection: (
        nextFiles: readonly FileWithWebId[],
        nextScanned: readonly ScannedDataWithWebId[],
    ) => void;
    vehicleId: string;
    onApplyVehicleId: (selected: string) => void;
    t: AdjudicationTranslateFn;
    onNotify: (message: string, status: "success" | "error" | "info") => void;
}

export function useCargoUffCorrelation({
    eventParentNode,
    eventStartTime,
    effectiveCorrelationVehicleId,
    relatedSearchNonce,
    ocrFetchImpl,
    uploadedFiles,
    setUploadedFiles,
    scannedData,
    syncAutoSecondaryInspection,
    vehicleId,
    onApplyVehicleId,
    t,
    onNotify,
}: UseCargoUffCorrelationParams) {
    const [uffEnabled, setUffEnabled] = useState<boolean>(false);
    const [uffStatus, setUffStatus] = useState<UffStatusState | null>(null);
    const [uffRequeryNonce, setUffRequeryNonce] = useState<number>(0);
    const [correlatedUffMatches, setCorrelatedUffMatches] = useState<UffSearchMatch[]>([]);
    const [openUffPicker, setOpenUffPicker] = useState<boolean>(false);
    const [linkingUffUuid, setLinkingUffUuid] = useState<string | null>(null);
    const [viewerTarget, setViewerTarget] = useState<UffViewerTarget>({open: false});

    useEffect(() => {
        let cancelled = false;
        void fetchActiveCargoUffInfo(eventParentNode, ocrFetchImpl)
            .then((info) => {
                if (cancelled) return;
                const enabled = Boolean(info.enabled);
                setUffEnabled(enabled);
                if (!enabled) {
                    setUffStatus(null);
                    return;
                }
                setUffStatus((prev) => ({
                    indexing: Boolean(info.indexing || info.refreshInProgress),
                    truncated: Boolean(info.truncated),
                    indexedCount: info.indexedCount ?? prev?.indexedCount,
                    discoveredTotal: info.discoveredTotal ?? prev?.discoveredTotal,
                    maxIndexedFiles: info.maxIndexedFiles ?? prev?.maxIndexedFiles,
                    lastError: info.lastError ?? "",
                    totalMatches: prev?.totalMatches,
                    resultsTruncated: prev?.resultsTruncated ?? false,
                }));
            })
            .catch(() => {
                if (!cancelled) {
                    setUffEnabled(false);
                    setUffStatus(null);
                }
            });
        return () => {
            cancelled = true;
        };
    }, [eventParentNode, ocrFetchImpl]);

    useEffect(() => {
        const normalized = normalizeVehicleId(effectiveCorrelationVehicleId);
        if (!uffEnabled || normalized.length < 3) {
            setCorrelatedUffMatches([]);
            if (uffEnabled) {
                setUffStatus((prev) => (prev ? {...prev, totalMatches: undefined, resultsTruncated: false} : prev));
            }
            return;
        }
        const ctrl = new AbortController();
        void searchCargoUff(
            {
                vehicleId: effectiveCorrelationVehicleId,
                nearTime: eventStartTime || undefined,
                windowMinutes: 0,
                fuzzy: true,
                limit: 5,
            },
            eventParentNode,
            ctrl.signal,
            ocrFetchImpl,
        )
            .then((res) => {
                if (!ctrl.signal.aborted) {
                    const nextMatches = res.matches ?? [];
                    setCorrelatedUffMatches(nextMatches);
                    setUffStatus((prev) => ({
                        indexing: Boolean(res.indexing || res.refreshInProgress),
                        truncated: Boolean(res.truncated),
                        indexedCount: res.totalIndexed ?? prev?.indexedCount,
                        discoveredTotal: res.discoveredTotal ?? prev?.discoveredTotal,
                        maxIndexedFiles: res.maxIndexedFiles ?? prev?.maxIndexedFiles,
                        lastError: res.lastError ?? "",
                        totalMatches: res.totalMatches,
                        resultsTruncated: Boolean(res.resultsTruncated),
                    }));
                }
            })
            .catch(() => {
                if (!ctrl.signal.aborted) {
                    setCorrelatedUffMatches([]);
                }
            });
        return () => ctrl.abort();
    }, [uffEnabled, effectiveCorrelationVehicleId, eventStartTime, eventParentNode, ocrFetchImpl, relatedSearchNonce, uffRequeryNonce]);

    useEffect(() => {
        if (!uffEnabled || !uffStatus?.indexing) return;
        let cancelled = false;
        const timerId = window.setInterval(() => {
            void fetchActiveCargoUffInfo(eventParentNode, ocrFetchImpl, {bypassCache: true})
                .then((info) => {
                    if (cancelled) return;
                    if (!info.enabled) {
                        setUffEnabled(false);
                        setUffStatus(null);
                        return;
                    }
                    const stillIndexing = Boolean(info.indexing || info.refreshInProgress);
                    setUffStatus((prev) => ({
                        indexing: stillIndexing,
                        truncated: Boolean(info.truncated),
                        indexedCount: info.indexedCount ?? prev?.indexedCount,
                        discoveredTotal: info.discoveredTotal ?? prev?.discoveredTotal,
                        maxIndexedFiles: info.maxIndexedFiles ?? prev?.maxIndexedFiles,
                        lastError: info.lastError ?? "",
                        totalMatches: prev?.totalMatches,
                        resultsTruncated: prev?.resultsTruncated ?? false,
                    }));
                    if (!stillIndexing) {
                        setUffRequeryNonce((n) => n + 1);
                    }
                })
                .catch(() => {
                    // Retain current status until next poll tick
                });
        }, 2500);
        return () => {
            cancelled = true;
            window.clearInterval(timerId);
        };
    }, [uffEnabled, uffStatus?.indexing, eventParentNode, ocrFetchImpl]);

    const handleLinkSmbUffToAdjudication = async (uffUuid: string) => {
        try {
            setLinkingUffUuid(uffUuid);
            const staged = await stageCargoUffForAdjudication(uffUuid, eventParentNode);
            const refFile = new File(["{}"], staged.referenceKey, {type: "application/json"});
            const additions: FileWithWebId[] = [
                {
                    file: refFile,
                    webIdEnabled: false,
                    detectorResponseFunction: "auto",
                    spectrumType: "foreground",
                    synthesizeBackground: false,
                    serverPath: staged.referenceUri,
                },
            ];
            if (staged.manifestUri) {
                const pdfName = staged.manifestUri.split("/").pop() || `uff-manifest-${uffUuid}.pdf`;
                additions.push({
                    file: new File([""], pdfName, {type: "application/pdf"}),
                    webIdEnabled: false,
                    detectorResponseFunction: "auto",
                    spectrumType: "foreground",
                    synthesizeBackground: false,
                    serverPath: staged.manifestUri,
                });
            }
            if (staged.n42ContentBase64 && staged.n42FileName) {
                const bin = Uint8Array.from(atob(staged.n42ContentBase64), (ch) => ch.charCodeAt(0));
                const n42File = new File([bin], staged.n42FileName, {type: "application/xml"});
                additions.push({
                    file: n42File,
                    webIdEnabled: true,
                    detectorResponseFunction: "auto",
                    spectrumType: "foreground",
                    synthesizeBackground: !uploadedFiles.some((item) => item.spectrumType === "background"),
                });
            }
            setUploadedFiles((prev) => {
                const existingNames = new Set(prev.map((p) => p.file.name));
                const next = [...prev, ...additions.filter((a) => !existingNames.has(a.file.name))];
                syncAutoSecondaryInspection(next, scannedData);
                return next;
            });

            const detectedId = staged.caseMetadata?.allDisplayVehicleIds?.[0];
            if (detectedId && !vehicleId.trim()) {
                onApplyVehicleId(detectedId);
            }
            setOpenUffPicker(false);
            onNotify(t("cargoUffLinkedToast", {id: uffUuid.slice(0, 8)}), "success");
        } catch (err: any) {
            onNotify(err?.message || t("cargoUffLinkFailedToast"), "error");
        } finally {
            setLinkingUffUuid(null);
        }
    };

    return {
        uffEnabled,
        uffStatus,
        correlatedUffMatches,
        openUffPicker,
        setOpenUffPicker,
        linkingUffUuid,
        viewerTarget,
        setViewerTarget,
        handleLinkSmbUffToAdjudication,
    };
}
