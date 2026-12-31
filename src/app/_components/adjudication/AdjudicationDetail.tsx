/*
 * Copyright (c) 2024.  Botts Innovative Research, Inc.
 * All Rights Reserved
 */

"use client";

import React, {ChangeEvent, useCallback, useContext, useEffect, useMemo, useRef, useState} from "react";
import dynamic from "next/dynamic";
import {SelectChangeEvent, SnackbarCloseReason, Stack} from "@mui/material";
import {useSelector} from "react-redux";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {INode} from "@/lib/data/osh/Node";
import {isCargoUffAttachmentPath} from "@/lib/data/oscar/CargoUffApi";
import AdjudicationData from "@/lib/data/oscar/adjudication/Adjudication";
import {AdjudicationCode, AdjudicationCodes} from "@/lib/data/oscar/adjudication/models/AdjudicationConstants";
import WebIdAnalysisResult from "@/lib/data/oscar/adjudication/WebId";
import {IVehicleOcrResult, selectAutoFillCandidate} from "@/lib/data/oscar/adjudication/VehicleOcr";
import {
    CanonicalIsotopeKey,
    normalizeIsotopeListForSelect,
    selectHighestConfidenceIsotopesFromWebIdEntry,
    selectHighestConfidenceWebIdResult,
} from "@/lib/data/oscar/adjudication/IsotopeMapping";
import {markSessionCachedEventAdjudicated} from "@/lib/data/oscar/SavedEventQueries";
import {
    dismissAlarmBannerEvent,
    setAdjudicatedEventId,
    setSelectedEvent,
} from "@/lib/state/EventDataSlice";
import {setEventData} from "@/lib/state/EventDetailsSlice";
import {setEventPreviewData} from "@/lib/state/EventPreviewSlice";
import {useAppDispatch} from "@/lib/state/Hooks";
import {RootState} from "@/lib/state/Store";
import {selectLaneMap} from "@/lib/state/OSCARLaneSlice";
import {selectNodes} from "@/lib/state/OSHSlice";
import {broadcastLocalAdjudication} from "@/app/_components/event-table/useAdjudicationSync";
import {dispatchTrainingInteraction} from "@/lib/data/oscar/training/interactions";
import VehiclePassComparisonDialog from "@/app/_components/vehicle/VehiclePassComparisonDialog";
import {
    AdjudicationDetailProps,
    cloneAdjudicationData,
    executeAdjudicationCommand,
    executeWebIdEvidenceUpload,
    FileWithWebId,
    inferSpectrumTypeFromFileName,
    inspectLocalUffCandidates,
    isSpectroscopicFileName,
    ScannedDataWithWebId,
    toggleFileWebIdSelection,
} from "./detail/adjudicationDetailTypes";
import {useVehiclePassCorrelation} from "./detail/useVehiclePassCorrelation";
import {useCargoUffCorrelation} from "./detail/useCargoUffCorrelation";
import {SpectroscopyWebIdPanel} from "./detail/SpectroscopyWebIdPanel";
import {EvidenceCollectionPanel} from "./detail/EvidenceCollectionPanel";
import {MediaOcrCorrelationPanel} from "./detail/MediaOcrCorrelationPanel";
import {AdjudicationSubmissionForm} from "./detail/AdjudicationSubmissionForm";

const CargoUffViewerDialog = dynamic(() => import("@/app/_components/uff/CargoUffViewerDialog"), {ssr: false});
const CargoUffSmbPickerDialog = dynamic(() => import("@/app/_components/uff/CargoUffSmbPickerDialog"), {ssr: false});

export default function AdjudicationDetail(props: AdjudicationDetailProps) {
    const {language, t} = useLanguage();
    const dispatch = useAppDispatch();

    const [uploadedFiles, setUploadedFiles] = useState<FileWithWebId[]>([]);
    const [scannedData, setScannedData] = useState<ScannedDataWithWebId[]>([]);
    const [adjudicationCode, setAdjudicationCode] = useState(AdjudicationCodes.codes[0]);
    const [isotope, setIsotope] = useState<string[]>([]);
    const [secondaryInspection, setSecondaryInspection] = useState("");
    const [secondaryInspectionManuallySet, setSecondaryInspectionManuallySet] = useState(false);
    const secondaryInspectionManuallySetRef = useRef(false);
    secondaryInspectionManuallySetRef.current = secondaryInspectionManuallySet;

    const [vehicleId, setVehicleId] = useState<string>("");
    const [vehicleIdTouched, setVehicleIdTouched] = useState<boolean>(false);
    const [vehicleIdAutoFilled, setVehicleIdAutoFilled] = useState<boolean>(false);
    const [ocrResults, setOcrResults] = useState<IVehicleOcrResult[]>([]);
    const [feedback, setFeedback] = useState<string>("");
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const eventOpenedAtRef = useRef<number>(Date.now());

    const [openQrDialog, setOpenQrDialog] = useState(false);
    const [openConfirmDialog, setOpenConfirmDialog] = useState(false);
    const [adjSnackMsg, setAdjSnackMsg] = useState("");
    const [colorStatus, setColorStatus] = useState("");
    const [openSnack, setOpenSnack] = useState(false);
    const [shouldFetchLogs, setShouldFetchLogs] = useState<boolean>(false);
    const [loggedAdjudications, setLoggedAdjudications] = useState<AdjudicationData[]>([]);
    const [webIdResults, setWebIdResults] = useState<WebIdAnalysisResult[]>([]);
    const [selectedWebIdResultId, setSelectedWebIdResultId] = useState<string[]>([]);
    const [isSubmittingWebId, setIsSubmittingWebId] = useState(false);
    const [spectroscopicRefreshNonce, setSpectroscopicRefreshNonce] = useState(0);
    const spectroscopicTimersRef = useRef<number[]>([]);

    const onLoggedAdjudicationsChangeRef = useRef(props.onLoggedAdjudicationsChange);
    onLoggedAdjudicationsChangeRef.current = props.onLoggedAdjudicationsChange;
    const handleLoggedAdjudicationsChange = useCallback((entries: AdjudicationData[]) => {
        setLoggedAdjudications(entries);
        onLoggedAdjudicationsChangeRef.current?.(entries);
    }, []);
    const notify = useCallback((message: string, status: "success" | "error" | "info") => {
        setAdjSnackMsg(message);
        setColorStatus(status);
        setOpenSnack(true);
    }, []);

    useEffect(() => {
        eventOpenedAtRef.current = Date.now();
    }, [props.event?.occupancyObsId, props.event?.laneId, props.event?.startTime, props.event?.endTime, props.event?.occupancyCount]);

    useEffect(() => () => {
        spectroscopicTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
        spectroscopicTimersRef.current = [];
    }, []);

    const scheduleSpectroscopicRefresh = useCallback((includeAsyncWebIdFollowUp: boolean) => {
        setSpectroscopicRefreshNonce((prev) => prev + 1);
        if (!includeAsyncWebIdFollowUp || typeof window === "undefined") return;
        for (const delayMs of [1500, 3500, 7000]) {
            spectroscopicTimersRef.current.push(window.setTimeout(() => setSpectroscopicRefreshNonce((prev) => prev + 1), delayMs));
        }
    }, []);

    const {laneMapRef, activeViewKey, currentSession} = useContext(DataSourceContext);
    const isReadOnlyViewer = Boolean(currentSession?.isReadOnly);
    const laneMap = useSelector((state: RootState) => selectLaneMap(state));
    const configuredNodes = useSelector(selectNodes);
    const laneUid = laneMap.get(props.event?.laneId)?.laneSystem?.properties?.properties?.uid;
    const effectiveLaneMap = laneMapRef?.current && laneMapRef.current.size > 0 ? laneMapRef.current : laneMap;
    const eventParentNode: INode | null = effectiveLaneMap.get(props.event?.laneId)?.parentNode ?? null;

    const federatedNodesForSearch = useMemo(() => {
        if (configuredNodes.length === 0 || !effectiveLaneMap || effectiveLaneMap.size === 0) return undefined;
        const configuredIds = new Set(configuredNodes.map((node: INode) => node?.id).filter(Boolean));
        return Array.from(effectiveLaneMap.values()).some((lane) => Boolean(lane?.parentNode?.id && configuredIds.has(lane.parentNode.id)))
            ? configuredNodes
            : undefined;
    }, [configuredNodes, effectiveLaneMap]);

    const adjudication = props.event
        ? new AdjudicationData(new Date().toISOString(), props.event.occupancyCount, props.event.occupancyObsId)
        : null;
    const [adjData, setAdjData] = useState<AdjudicationData>(adjudication);

    const updateAdjData = useCallback((mutate: (copy: AdjudicationData) => void) => {
        setAdjData((previous) => {
            if (!previous) return previous;
            const updated = cloneAdjudicationData(previous);
            mutate(updated);
            return updated;
        });
    }, []);

    // Key per-occupancy reset on laneId|occupancyCount|startTime rather than occupancyObsId
    // so live-event UUID resolution does not clear operator-entered Vehicle ID input.
    const eventIdentityKey = `${props.event?.laneId ?? ""}|${props.event?.occupancyCount ?? ""}|${props.event?.startTime ?? ""}`;
    const [syncedEventIdentityKey, setSyncedEventIdentityKey] = useState<string>(eventIdentityKey);
    if (syncedEventIdentityKey !== eventIdentityKey) {
        setSyncedEventIdentityKey(eventIdentityKey);
        setVehicleId("");
        setVehicleIdTouched(false);
        setVehicleIdAutoFilled(false);
        setSecondaryInspection("");
        setSecondaryInspectionManuallySet(false);
        setOcrResults([]);
        setAdjData(
            props.event
                ? new AdjudicationData(new Date().toISOString(), props.event.occupancyCount, props.event.occupancyObsId)
                : null,
        );
    }

    useEffect(() => {
        if (vehicleIdTouched || vehicleId.trim().length > 0) return;
        let priorVehicleId = "";
        for (let idx = loggedAdjudications.length - 1; idx >= 0; idx -= 1) {
            const candidate = loggedAdjudications[idx]?.vehicleId?.trim() ?? "";
            if (candidate.length > 0) {
                priorVehicleId = candidate;
                break;
            }
        }
        if (!priorVehicleId && props.event?.vehicleId && !props.event.vehicleIdFromOcr) {
            priorVehicleId = props.event.vehicleId.trim();
        }
        if (priorVehicleId) {
            setVehicleId(priorVehicleId);
            setVehicleIdAutoFilled(false);
            updateAdjData((u) => u.setVehicleId(priorVehicleId));
            return;
        }
        const candidate = selectAutoFillCandidate(ocrResults);
        if (!candidate) return;
        setVehicleId(candidate.value);
        setVehicleIdAutoFilled(true);
        updateAdjData((u) => u.setVehicleId(candidate.value));
    }, [loggedAdjudications, ocrResults, props.event?.vehicleId, props.event?.vehicleIdFromOcr, updateAdjData, vehicleId, vehicleIdTouched]);

    useEffect(() => {
        const occupancyObsId = props.event.occupancyObsId;
        if (!occupancyObsId) return;
        setAdjData((previous) => {
            if (!previous || previous.occupancyObsId === occupancyObsId) return previous;
            const updated = cloneAdjudicationData(previous);
            updated.setOccupancyObsId(occupancyObsId);
            return updated;
        });
    }, [props.event.occupancyObsId]);

    const syncAutoSecondaryInspection = useCallback((
        nextFiles: readonly FileWithWebId[],
        nextScanned: readonly ScannedDataWithWebId[],
    ) => {
        if (secondaryInspectionManuallySetRef.current) return;
        const hasSpectroscopic =
            nextFiles.some((f) => f.webIdEnabled || isSpectroscopicFileName(f.file.name) || isCargoUffAttachmentPath(f.file.name))
            || nextScanned.length > 0
            || webIdResults.length > 0;
        const nextStatus = hasSpectroscopic ? "COMPLETED" : "";
        setSecondaryInspection((prev) => (prev === nextStatus ? prev : nextStatus));
        setAdjData((previous) => {
            if (!previous || previous.secondaryInspectionStatus === nextStatus) return previous;
            const updated = cloneAdjudicationData(previous);
            updated.secondaryInspectionStatus = nextStatus;
            return updated;
        });
    }, [webIdResults.length]);

    const handleOcrSelect = useCallback((selected: string) => {
        setVehicleId(selected);
        setVehicleIdTouched(true);
        setVehicleIdAutoFilled(false);
        updateAdjData((u) => u.setVehicleId(selected));
    }, [updateAdjData]);

    const vehicleCorrelation = useVehiclePassCorrelation({
        event: props.event,
        vehicleId,
        vehicleIdTouched,
        loggedAdjudications,
        ocrResults,
        effectiveLaneMap,
        federatedNodesForSearch,
        activeViewKey,
        ocrFetchImpl: props.ocrFetchImpl,
        eventIdentityKey,
    });

    const uffCorrelation = useCargoUffCorrelation({
        eventParentNode,
        eventStartTime: props.event?.startTime,
        effectiveCorrelationVehicleId: vehicleCorrelation.effectiveCorrelationVehicleId,
        relatedSearchNonce: vehicleCorrelation.relatedSearchNonce,
        ocrFetchImpl: props.ocrFetchImpl,
        uploadedFiles,
        setUploadedFiles,
        scannedData,
        syncAutoSecondaryInspection,
        vehicleId,
        onApplyVehicleId: handleOcrSelect,
        t,
        onNotify: notify,
    });

    const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
        if (e.target.files === null) return;
        const files = Array.from(e.target.files);
        const batchHasBg = files.some((f) => inferSpectrumTypeFromFileName(f.name) === "background")
            || uploadedFiles.some((f) => f.spectrumType === "background");
        const nextFiles = [
            ...uploadedFiles,
            ...files.map((file) => {
                const inferredType = inferSpectrumTypeFromFileName(file.name);
                return {
                    file,
                    webIdEnabled: isSpectroscopicFileName(file.name),
                    detectorResponseFunction: "auto",
                    spectrumType: inferredType,
                    synthesizeBackground: inferredType === "foreground" && !batchHasBg,
                };
            }),
        ];
        setUploadedFiles(nextFiles);
        syncAutoSecondaryInspection(nextFiles, scannedData);
        e.target.value = "";

        const uffCandidates = files.filter((f) => f.name.toLowerCase().endsWith(".uff"));
        void inspectLocalUffCandidates(
            uffCandidates,
            (detectedId) => {
                setVehicleId((prev) => {
                    if (prev.trim().length > 0) return prev;
                    updateAdjData((u) => u.setVehicleId(detectedId));
                    return detectedId;
                });
            },
            (n42File) => {
                setUploadedFiles((prev) => {
                    if (prev.some((item) => item.file.name === n42File.name)) return prev;
                    const appended: FileWithWebId[] = [
                        ...prev,
                        {
                            file: n42File,
                            webIdEnabled: true,
                            detectorResponseFunction: "auto",
                            spectrumType: "foreground",
                            synthesizeBackground: !prev.some((item) => item.spectrumType === "background"),
                        },
                    ];
                    syncAutoSecondaryInspection(appended, scannedData);
                    return appended;
                });
            },
        );
    };

    const handleIsotopeSelect = (value: string[]) => {
        adjData.isotopes = value;
        setIsotope(value);
        setAdjData(adjData);
    };

    const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
        const {name, value} = e.target;
        if (name === "vehicleId") {
            setVehicleId(value);
            setVehicleIdTouched(true);
            setVehicleIdAutoFilled(false);
            updateAdjData((u) => u.setVehicleId(value));
            return;
        }
        if (name === "notes") {
            setFeedback(value);
            if (adjData) adjData.feedback = value;
        }
        setAdjData(adjData);
    };

    const resetForm = () => {
        setVehicleId("");
        setVehicleIdTouched(true);
        setVehicleIdAutoFilled(false);
        setAdjData(adjudication);
        setUploadedFiles([]);
        setScannedData([]);
        setSecondaryInspection("");
        setSecondaryInspectionManuallySet(false);
        secondaryInspectionManuallySetRef.current = false;
        setIsotope([]);
        setAdjudicationCode(AdjudicationCodes.codes[0]);
        setFeedback("");
        setWebIdResults([]);
        setSelectedWebIdResultId([]);
    };

    const confirmAndSubmitAdjudication = async () => {
        setOpenConfirmDialog(false);
        adjData.setTime(new Date().toISOString());
        adjData.setFilePaths(uploadedFiles.map((f) => f.file.name));
        try {
            const updatedEvent = await executeAdjudicationCommand({
                event: props.event,
                currLaneEntry: laneMapRef.current.get(props.event.laneId),
                laneUid,
                adjData,
                uploadedFiles,
                scannedData,
                eventOpenedAtMs: eventOpenedAtRef.current,
                t,
                onNotify: notify,
                onScheduleSpectroscopicRefresh: scheduleSpectroscopicRefresh,
            });
            if (!updatedEvent) return;
            markSessionCachedEventAdjudicated(adjData.occupancyObsId, adjData.adjudicationCode?.code);
            notify(t("adjudicationSuccessful", {occupancyId: props.event.occupancyCount}), "success");
            const submittedSnapshot = cloneAdjudicationData(adjData);
            if (!submittedSnapshot.secondaryInspectionStatus) {
                submittedSnapshot.secondaryInspectionStatus = "NONE";
            }
            dispatch(setSelectedEvent(updatedEvent));
            dispatch(setEventData(updatedEvent));
            dispatch(setEventPreviewData(updatedEvent));
            dispatch(setAdjudicatedEventId(updatedEvent.id));
            dispatch(dismissAlarmBannerEvent(adjData.occupancyObsId || String(updatedEvent.id)));
            props.onAdjudicationSubmitted?.(updatedEvent, submittedSnapshot);
            broadcastLocalAdjudication(adjData.occupancyObsId, {
                laneName: props.event.laneId,
                laneUid: laneUid ?? null,
            });
            dispatchTrainingInteraction({type: "adjudication-submitted"});
            setShouldFetchLogs(true);
            vehicleCorrelation.bumpRelatedSearch();
            eventOpenedAtRef.current = Date.now();
            resetForm();
        } catch {
            notify(t("adjudicationSubmitFailed"), "error");
        }
    };

    const submitToWebId = async () => {
        setIsSubmittingWebId(true);
        try {
            const res = await executeWebIdEvidenceUpload({
                event: props.event,
                currLaneEntry: laneMapRef.current.get(props.event.laneId),
                laneUid,
                existingOccupancyObsId: adjData?.occupancyObsId || props.event.occupancyObsId || "",
                uploadedFiles,
                scannedData,
                t,
                onNotify: notify,
                onResolvedOccupancyObsId: (resolved) => updateAdjData((u) => u.setOccupancyObsId(resolved)),
            });
            if (!res) return;
            setUploadedFiles((prev) => prev.map((f, i) => (res.uploadedPathsByIndex.has(i) ? {...f, serverPath: res.uploadedPathsByIndex.get(i)} : f)));
            setScannedData((prev) => prev.map((d, i) => (res.scannedPathsByIndex.has(i) ? {...d, serverPath: res.scannedPathsByIndex.get(i)} : d)));
            scheduleSpectroscopicRefresh(res.hasAsyncWebId);
            notify(t("webIdSubmitSuccessful"), "success");
        } catch {
            notify(t("webIdSubmitFailed"), "error");
        } finally {
            setIsSubmittingWebId(false);
        }
    };

    const handleWebIdResults = useCallback((results: WebIdAnalysisResult[]) => {
        setWebIdResults(results);
        setSelectedWebIdResultId((prev) => {
            const validPrev = prev.filter((id) => results.some((r) => r.id === id));
            if (validPrev.length > 0) return validPrev;
            const {bestResult} = selectHighestConfidenceWebIdResult(results);
            return bestResult?.id ? [bestResult.id] : [];
        });
    }, []);

    const applySelectedWebIdResult = () => {
        if (selectedWebIdResultId.length === 0) return;
        const collected: string[] = [];
        for (const result of webIdResults.filter((r) => selectedWebIdResultId.includes(r.id))) {
            const topEntry = selectHighestConfidenceIsotopesFromWebIdEntry(result);
            if (topEntry.canonicalIsotopes.length > 0) collected.push(...topEntry.canonicalIsotopes);
            else if (Array.isArray(result.isotopes)) result.isotopes.forEach((iso) => collected.push(iso.name));
        }
        const normalized = normalizeIsotopeListForSelect(collected);
        if (normalized.length > 0) handleIsotopeSelect(normalized);
    };

    const handleApplyDeviceIsotopes = useCallback((deviceIsotopes: CanonicalIsotopeKey[]) => {
        if (deviceIsotopes.length > 0) handleIsotopeSelect([...deviceIsotopes]);
    }, [adjData]);

    const n42FallbackNode = useMemo<INode | null>(() => {
        if (eventParentNode) return eventParentNode;
        const targetNodeRef = props.event?.parentNode;
        if (targetNodeRef) {
            const matched = configuredNodes.find((n: INode) => n?.id === targetNodeRef || n?.name === targetNodeRef);
            if (matched) return matched;
        }
        return configuredNodes.length === 1 ? configuredNodes[0] : null;
    }, [eventParentNode, configuredNodes, props.event?.parentNode]);

    const n42AttachmentPaths = useMemo<string[]>(() => {
        const paths: string[] = [];
        for (const adj of loggedAdjudications) {
            for (const fp of adj?.filePaths ?? []) {
                if (typeof fp === "string" && fp.trim().length > 0) paths.push(fp.trim());
            }
        }
        for (const item of uploadedFiles) {
            if (typeof item?.serverPath === "string" && item.serverPath.trim().length > 0) paths.push(item.serverPath.trim());
        }
        return Array.from(new Set(paths));
    }, [loggedAdjudications, uploadedFiles]);

    return (
        <Stack spacing={2}>
            <SpectroscopyWebIdPanel
                event={props.event}
                occupancyObsIdOverride={adjData?.occupancyObsId || props.event.occupancyObsId}
                refreshNonce={spectroscopicRefreshNonce}
                n42FallbackNode={n42FallbackNode}
                logNode={laneMapRef?.current?.get(props.event.laneId)?.parentNode ?? n42FallbackNode ?? undefined}
                n42AttachmentPaths={n42AttachmentPaths}
                onApplyDeviceIsotopes={handleApplyDeviceIsotopes}
                onWebIdResults={handleWebIdResults}
                loggedAdjudications={loggedAdjudications}
                shouldFetchLogs={shouldFetchLogs}
                onFetchLogsComplete={() => setShouldFetchLogs(false)}
                onAdjudicationsChange={handleLoggedAdjudicationsChange}
                onAdjudicationsLoadingChange={props.onLoggedAdjudicationsLoadingChange}
            />

            <EvidenceCollectionPanel
                t={t}
                uploadedFiles={uploadedFiles}
                scannedData={scannedData}
                fileInputRef={fileInputRef}
                uffEnabled={uffCorrelation.uffEnabled}
                isReadOnlyViewer={isReadOnlyViewer}
                isSubmittingWebId={isSubmittingWebId}
                openQrDialog={openQrDialog}
                onOpenQrDialog={() => setOpenQrDialog(true)}
                onCloseQrDialog={() => setOpenQrDialog(false)}
                onQrScanned={(text) => {
                    setScannedData((prev) => {
                        if (prev.some((item) => item.text === text)) return prev;
                        const next: ScannedDataWithWebId[] = [
                            ...prev,
                            {text, detectorResponseFunction: "", spectrumType: "", webIdEnabled: true, synthesizeBackground: false},
                        ];
                        syncAutoSecondaryInspection(uploadedFiles, next);
                        return next;
                    });
                }}
                onClearAllScanned={() => {
                    setScannedData([]);
                    syncAutoSecondaryInspection(uploadedFiles, []);
                }}
                onCameraInitError={(msg) => {
                    setAdjSnackMsg(msg);
                    setOpenSnack(true);
                }}
                onCameraStartError={(msg) => notify(msg, "error")}
                onFileUpload={handleFileUpload}
                onFileDelete={(fileIndex) => {
                    setUploadedFiles((prev) => {
                        const nextFiles = prev.filter((_, i) => i !== fileIndex);
                        syncAutoSecondaryInspection(nextFiles, scannedData);
                        return nextFiles;
                    });
                }}
                onWebIdAnalysisChange={(fileIndex) => (event) => {
                    setUploadedFiles((prevFiles) => {
                        const nextFiles = toggleFileWebIdSelection(prevFiles, fileIndex, event.target.checked);
                        syncAutoSecondaryInspection(nextFiles, scannedData);
                        return nextFiles;
                    });
                }}
                onDrfSelectionChange={(fileIndex) => (value) =>
                    setUploadedFiles((prev) => prev.map((f, idx) => (idx === fileIndex ? {...f, detectorResponseFunction: value} : f)))
                }
                onSpectrumTypeChange={(fileIndex) => (value) =>
                    setUploadedFiles((prev) => prev.map((f, idx) => (idx === fileIndex ? {...f, spectrumType: value} : f)))
                }
                onSynthesizeBackgroundChange={(fileIndex) => (e) =>
                    setUploadedFiles((prev) => prev.map((f, idx) => (idx === fileIndex ? {...f, synthesizeBackground: e.target.checked} : f)))
                }
                onQrWebIdAnalysisChange={(fileIndex) => (e) =>
                    setScannedData((prev) => prev.map((d, idx) => (idx === fileIndex ? {...d, webIdEnabled: e.target.checked} : d)))
                }
                onScannedDrfChange={(index) => (value) =>
                    setScannedData((prev) => prev.map((d, idx) => (idx === index ? {...d, detectorResponseFunction: value} : d)))
                }
                onScannedSpectrumTypeChange={(index) => (value) =>
                    setScannedData((prev) => prev.map((d, idx) => (idx === index ? {...d, spectrumType: value} : d)))
                }
                onScannedSynthesizeBackgroundChange={(fileIndex) => (e) =>
                    setScannedData((prev) => prev.map((d, idx) => (idx === fileIndex ? {...d, synthesizeBackground: e.target.checked} : d)))
                }
                onScannedDelete={(index) => {
                    setScannedData((prev) => {
                        const nextScanned = prev.filter((_, i) => i !== index);
                        syncAutoSecondaryInspection(uploadedFiles, nextScanned);
                        return nextScanned;
                    });
                }}
                onInspectUffTarget={uffCorrelation.setViewerTarget}
                onOpenUffPicker={() => uffCorrelation.setOpenUffPicker(true)}
                onSubmitToWebId={() => void submitToWebId()}
            />

            <MediaOcrCorrelationPanel
                language={language}
                t={t}
                showRelatedPassesBanner={vehicleCorrelation.showRelatedPassesBanner}
                relatedVehicleResult={vehicleCorrelation.relatedVehicleResult}
                effectiveCorrelationVehicleId={vehicleCorrelation.effectiveCorrelationVehicleId}
                onOpenVehicleComparison={() => vehicleCorrelation.setOpenVehicleComparison(true)}
                uffEnabled={uffCorrelation.uffEnabled}
                uffStatus={uffCorrelation.uffStatus}
                correlatedUffMatches={uffCorrelation.correlatedUffMatches}
                isReadOnlyViewer={isReadOnlyViewer}
                linkingUffUuid={uffCorrelation.linkingUffUuid}
                onOpenUffViewer={uffCorrelation.setViewerTarget}
                onLinkUff={(uuid) => void uffCorrelation.handleLinkSmbUffToAdjudication(uuid)}
            />

            <div ref={props.adjudicationFormRef}>
            <AdjudicationSubmissionForm
                event={props.event}
                language={language}
                t={t}
                adjData={adjData}
                vehicleId={vehicleId}
                vehicleIdAutoFilled={vehicleIdAutoFilled}
                effectiveCorrelationVehicleId={vehicleCorrelation.effectiveCorrelationVehicleId}
                onOpenVehicleComparison={() => vehicleCorrelation.setOpenVehicleComparison(true)}
                onOcrResults={setOcrResults}
                onOcrSelect={handleOcrSelect}
                ocrInitialResults={props.ocrInitialResults}
                ocrFetchImpl={props.ocrFetchImpl}
                adjudicationCode={adjudicationCode}
                onAdjudicationSelect={(value: AdjudicationCode) => {
                    adjData.adjudicationCode = value;
                    setAdjData(adjData);
                    setAdjudicationCode(value);
                }}
                adjudicationSelectNodes={[laneMapRef.current.get(props.event.laneId)?.parentNode].filter(Boolean)}
                isotope={isotope}
                onIsotopeSelect={handleIsotopeSelect}
                webIdResults={webIdResults}
                selectedWebIdResultId={selectedWebIdResultId}
                onEvidenceSelection={(event: SelectChangeEvent<string[]>) => setSelectedWebIdResultId(event.target.value as string[])}
                onApplySelectedWebIdResult={applySelectedWebIdResult}
                feedback={feedback}
                onFieldChange={handleChange}
                isReadOnlyViewer={isReadOnlyViewer}
                secondaryInspection={secondaryInspection}
                onInspectionSelect={(value: string) => {
                    setSecondaryInspectionManuallySet(true);
                    secondaryInspectionManuallySetRef.current = true;
                    adjData.secondaryInspectionStatus = value;
                    setSecondaryInspection(value);
                    setAdjData(adjData);
                }}
                onRequestSubmit={() => {
                    if (!adjData.adjudicationCode || adjData.adjudicationCode === AdjudicationCodes.codes[0]) {
                        notify(t("selectValidAdjudicationCode"), "error");
                        return;
                    }
                    setOpenConfirmDialog(true);
                }}
                openConfirmDialog={openConfirmDialog}
                onCloseConfirmDialog={() => setOpenConfirmDialog(false)}
                onConfirmSubmit={() => void confirmAndSubmitAdjudication()}
                uploadedFiles={uploadedFiles}
                scannedData={scannedData}
                openSnack={openSnack}
                onCloseSnack={(_event: React.SyntheticEvent | Event, reason?: SnackbarCloseReason) => {
                    if (reason !== "clickaway") setOpenSnack(false);
                }}
                adjSnackMsg={adjSnackMsg}
                colorStatus={colorStatus}
            />
            </div>

            {vehicleCorrelation.openVehicleComparison && vehicleCorrelation.effectiveCorrelationVehicleId && (
                <VehiclePassComparisonDialog
                    open={vehicleCorrelation.openVehicleComparison}
                    onClose={() => vehicleCorrelation.setOpenVehicleComparison(false)}
                    vehicleId={vehicleCorrelation.effectiveCorrelationVehicleId}
                    matchMode="equals"
                    laneMap={effectiveLaneMap}
                    nodes={federatedNodesForSearch}
                    activeViewKey={activeViewKey}
                    startTimeIso={vehicleCorrelation.relatedVehicleStartTimeIso}
                    initialResult={vehicleCorrelation.relatedVehicleResult}
                    highlightOccupancyObsId={props.event?.occupancyObsId ?? null}
                    onAdjudicationComplete={() => {
                        setShouldFetchLogs(true);
                        vehicleCorrelation.bumpRelatedSearch();
                    }}
                    fetchImpl={props.ocrFetchImpl}
                />
            )}
            {uffCorrelation.openUffPicker && (
                <CargoUffSmbPickerDialog
                    open={uffCorrelation.openUffPicker}
                    onClose={() => uffCorrelation.setOpenUffPicker(false)}
                    node={eventParentNode}
                    alarmTimestampIso={props.event?.startTime ?? null}
                    initialVehicleId={vehicleCorrelation.effectiveCorrelationVehicleId || null}
                    onInspectUff={(uuid) => uffCorrelation.setViewerTarget({open: true, uffUuid: uuid})}
                    onLinkUff={(uuid) => uffCorrelation.handleLinkSmbUffToAdjudication(uuid)}
                    linkingUuid={uffCorrelation.linkingUffUuid}
                />
            )}
            {uffCorrelation.viewerTarget.open && (
                <CargoUffViewerDialog
                    open={uffCorrelation.viewerTarget.open}
                    onClose={() => uffCorrelation.setViewerTarget({open: false})}
                    uffUuid={uffCorrelation.viewerTarget.uffUuid ?? null}
                    bucketKey={uffCorrelation.viewerTarget.bucketKey ?? null}
                    localFile={uffCorrelation.viewerTarget.localFile ?? null}
                    node={eventParentNode}
                    occupancyObsId={props.event?.occupancyObsId ?? null}
                    onApplyVehicleId={!isReadOnlyViewer ? (selected) => handleOcrSelect(selected) : undefined}
                    onLinkToAdjudication={
                        !isReadOnlyViewer && uffCorrelation.viewerTarget.uffUuid
                            ? async (uuid) => {
                                  await uffCorrelation.handleLinkSmbUffToAdjudication(uuid);
                                  uffCorrelation.setViewerTarget({open: false});
                              }
                            : undefined
                    }
                    linkingAdjudication={Boolean(uffCorrelation.linkingUffUuid)}
                    correlatedMatches={uffCorrelation.correlatedUffMatches}
                    onSelectUffUuid={(uuid) => uffCorrelation.setViewerTarget({open: true, uffUuid: uuid})}
                />
            )}
        </Stack>
    );
}
