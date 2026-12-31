/*
 * Copyright (c) 2024. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import ObservationFilter from "osh-js/source/core/consysapi/observation/ObservationFilter";
import ControlStream from "osh-js/source/core/consysapi/controlstream/ControlStream";
import {randomUUID} from "osh-js/source/core/utils/Utils";
import {resolveFetchCredentials} from "@/lib/data/osh/FetchCredentials";
import {INode} from "@/lib/data/osh/Node";
import {applyLocalAdjudicationToEvent, EventTableData} from "@/lib/data/oscar/TableHelpers";
import AdjudicationData from "@/lib/data/oscar/adjudication/Adjudication";
import {IVehicleOcrResult} from "@/lib/data/oscar/adjudication/VehicleOcr";
import {isSpectroscopicFilePath} from "@/lib/data/oscar/adjudication/IsotopeMapping";
import {LaneMapEntry} from "@/lib/data/oscar/LaneCollection";
import {buildEventBoundedPhenomenonTime} from "@/lib/data/oscar/EventLookup";
import {isAdjudicationControlStream} from "@/lib/data/oscar/Utilities";
import {generateAdjudicationCommandJSON, sendCommand} from "@/lib/data/oscar/OSCARCommands";
import {
    appendAdjudicationProvenance,
    computeDwellSeconds,
} from "@/lib/data/oscar/adjudication/AdjudicationMetadata";

export interface AdjudicationDetailProps {
    event: EventTableData;
    ocrInitialResults?: readonly IVehicleOcrResult[];
    ocrFetchImpl?: typeof fetch;
    onLoggedAdjudicationsChange?: (entries: AdjudicationData[]) => void;
    onLoggedAdjudicationsLoadingChange?: (loading: boolean) => void;
    onAdjudicationSubmitted?: (updatedEvent: EventTableData, submittedAdjudication: AdjudicationData) => void;
    adjudicationFormRef?: React.RefObject<HTMLDivElement | null>;
}

export interface FileWithWebId {
    file: File;
    webIdEnabled: boolean;
    detectorResponseFunction: string;
    spectrumType: string;
    synthesizeBackground: boolean;
    serverPath?: string;
}

// qr code auto true = webIdEnabled
export interface ScannedDataWithWebId {
    text: string;
    webIdEnabled: boolean;
    detectorResponseFunction: string;
    spectrumType: string;
    synthesizeBackground: boolean;
    serverPath?: string;
}

export interface UffStatusState {
    indexing: boolean;
    truncated: boolean;
    indexedCount?: number;
    discoveredTotal?: number;
    maxIndexedFiles?: number;
    lastError: string;
    totalMatches?: number;
    resultsTruncated: boolean;
}

export interface UffViewerTarget {
    open: boolean;
    uffUuid?: string | null;
    bucketKey?: string | null;
    localFile?: File | null;
}

export type AdjudicationTranslateFn = (key: string, params?: Record<string, string | number>) => string;
export type AdjudicationNotifyFn = (message: string, status: "success" | "error" | "info") => void;

export function inferSpectrumTypeFromFileName(fileName: string): "foreground" | "background" {
    const lower = (fileName || "").toLowerCase();
    if (lower.includes("background") || /(?:^|[\s_.-])(bkg|bg)(?:$|[\s_.-])/.test(lower)) {
        return "background";
    }
    return "foreground";
}

export function isSpectroscopicFileName(fileName: string): boolean {
    return isSpectroscopicFilePath(fileName);
}

export function cloneAdjudicationData(previous: AdjudicationData): AdjudicationData {
    return Object.assign(
        Object.create(Object.getPrototypeOf(previous)),
        previous,
    ) as AdjudicationData;
}

export function createFilesForQRCode(qrCodeData: ScannedDataWithWebId[]): FileWithWebId[] {
    const newFiles: FileWithWebId[] = [];
    const options = {type: "text/plain;charset=utf-8"};

    qrCodeData.forEach((code) => {
        const fileName = "foreground-" + randomUUID() + ".txt";
        const file = new File([code.text], fileName, options);
        newFiles.push({
            file,
            webIdEnabled: true,
            detectorResponseFunction: code.detectorResponseFunction,
            spectrumType: code.spectrumType ? code.spectrumType : "foreground",
            synthesizeBackground: code.synthesizeBackground,
        });
    });

    return newFiles;
}

export function toggleFileWebIdSelection(
    prevFiles: FileWithWebId[],
    fileIndex: number,
    enabled: boolean,
): FileWithWebId[] {
    const hasExplicitBg = prevFiles.some(
        (f, idx) =>
            idx !== fileIndex
            && (f.webIdEnabled || enabled)
            && (f.spectrumType || inferSpectrumTypeFromFileName(f.file.name)) === "background",
    );
    return prevFiles.map((fileData, idx) => {
        if (idx !== fileIndex) {
            if (enabled && inferSpectrumTypeFromFileName(prevFiles[fileIndex].file.name) === "background" && fileData.spectrumType === "foreground") {
                return {...fileData, synthesizeBackground: false};
            }
            return fileData;
        }
        const nextType = fileData.spectrumType || inferSpectrumTypeFromFileName(fileData.file.name);
        const nextDrf = fileData.detectorResponseFunction || "auto";
        const nextSynth = enabled && nextType === "foreground" && !hasExplicitBg
            ? (fileData.spectrumType === "" ? true : fileData.synthesizeBackground)
            : false;
        return {
            ...fileData,
            webIdEnabled: enabled,
            detectorResponseFunction: nextDrf,
            spectrumType: nextType,
            synthesizeBackground: nextSynth,
        };
    });
}

export async function lookupEventOccupancyObsId(
    currLaneEntry: LaneMapEntry,
    event: EventTableData,
): Promise<string> {
    const ds = currLaneEntry.datastreams.find((candidate: any) => candidate.properties.id == event.dataStreamId);
    if (!ds) return "";
    try {
        const boundedPhenomenonTime = buildEventBoundedPhenomenonTime(event.startTime, event.endTime);
        const query = await ds.searchObservations(
            new ObservationFilter({
                ...(boundedPhenomenonTime ? {phenomenonTime: boundedPhenomenonTime} : {}),
                filter: `startTime='${event.startTime}' AND endTime='${event.endTime}'`,
            }),
            1,
        );
        const occupancyObservation = await query.nextPage();
        return occupancyObservation?.[0]?.id ?? "";
    } catch {
        return "";
    }
}

export interface UploadAdjudicationFilesParams {
    filePaths: FileWithWebId[];
    node: INode | null | undefined;
    laneId: string;
    laneUid: string | undefined;
    effectiveOccupancyObsId: string;
    t: AdjudicationTranslateFn;
    onNotify: AdjudicationNotifyFn;
}

export async function uploadAdjudicationFiles({
    filePaths,
    node,
    laneId,
    laneUid,
    effectiveOccupancyObsId,
    t,
    onNotify,
}: UploadAdjudicationFilesParams): Promise<string[] | undefined> {
    if (!node || !node.address) {
        onNotify(t("eventLaneUnavailable", {lane: laneId}), "error");
        return;
    }

    const resolvedPathsByItem = new Map<FileWithWebId, string>();
    const webIdFiles = filePaths.filter((f) => f.webIdEnabled);
    const foregroundFile = webIdFiles.find((f) => f.spectrumType === "foreground");
    const backgroundFile = webIdFiles.find((f) => f.spectrumType === "background");
    const hasPair = Boolean(foregroundFile && backgroundFile);

    const pairedFiles = hasPair && foregroundFile && backgroundFile
        ? new Set<FileWithWebId>([foregroundFile, backgroundFile])
        : new Set<FileWithWebId>();

    if (hasPair && foregroundFile && backgroundFile) {
        const drf = foregroundFile.detectorResponseFunction || backgroundFile.detectorResponseFunction || "auto";
        const endpoint = `https://${node.address}:${node.port}${node.oshPathRoot}${node.bucketsEndpoint}/adjudication?occupancyObsId=${encodeURIComponent(effectiveOccupancyObsId)}&laneUid=${encodeURIComponent(laneUid ?? "")}&webIdEnabled=${foregroundFile.webIdEnabled}&drf=${encodeURIComponent(drf)}`;
        const url = new URL(endpoint);

        const formData = new FormData();
        formData.append("foreground", foregroundFile.file);
        formData.append("background", backgroundFile.file);

        const uploadHeaders = node.getBasicAuthHeader();
        const response = await fetch(url, {
            method: "POST",
            headers: uploadHeaders,
            mode: "cors",
            credentials: resolveFetchCredentials(url, uploadHeaders),
            body: formData,
        });
        if (!response.ok) {
            console.error("Failed uploading paired WebID files:", response);
            onNotify(t("pairedWebIdUploadFailed"), "error");
            return;
        }

        const filesNames: string[] = await response.json();
        if (filesNames[0]) resolvedPathsByItem.set(foregroundFile, filesNames[0]);
        if (filesNames[1]) resolvedPathsByItem.set(backgroundFile, filesNames[1]);
    }

    for (const fileData of filePaths) {
        if (pairedFiles.has(fileData)) continue;

        const drf = fileData.detectorResponseFunction || "auto";
        let queryPath = `adjudication?occupancyObsId=${encodeURIComponent(effectiveOccupancyObsId)}&laneUid=${encodeURIComponent(laneUid ?? "")}&webIdEnabled=${fileData.webIdEnabled}`;
        if (fileData.webIdEnabled) {
            queryPath += `&drf=${encodeURIComponent(drf)}&synthesizeBackground=${Boolean(fileData.synthesizeBackground)}`;
        }

        const endpoint = `https://${node.address}:${node.port}${node.oshPathRoot}${node.bucketsEndpoint}/${queryPath}`;
        const url = new URL(endpoint);

        const formData = new FormData();
        formData.append("foreground", fileData.file);

        const uploadHeaders = node.getBasicAuthHeader();
        const response = await fetch(url, {
            method: "POST",
            headers: uploadHeaders,
            mode: "cors",
            credentials: resolveFetchCredentials(url, uploadHeaders),
            body: formData,
        });
        if (!response.ok) {
            console.error("Failed uploading file:", fileData.file.name, response);
            onNotify(t("fileUploadFailed", {file: fileData.file.name}), "error");
            return;
        }

        onNotify(t("fileUploadSuccessful", {file: fileData.file.name}), "success");

        const filesNames: string[] = await response.json();
        if (filesNames[0]) {
            resolvedPathsByItem.set(fileData, filesNames[0]);
        }
    }

    return filePaths
        .map((item) => resolvedPathsByItem.get(item))
        .filter((p): p is string => Boolean(p));
}

export async function inspectLocalUffCandidates(
    uffFiles: File[],
    onDetectedVehicleId: (id: string) => void,
    onEmbeddedN42File: (n42File: File) => void,
): Promise<void> {
    if (uffFiles.length === 0) return;
    try {
        const {parseLocalUffFile} = await import("@/lib/data/oscar/UffClientArchive");
        for (const uffFile of uffFiles) {
            const parsed = await parseLocalUffFile(uffFile);
            const detectedId = parsed.metadata.allDisplayVehicleIds[0];
            if (detectedId) {
                onDetectedVehicleId(detectedId);
            }
            if (parsed.embeddedN42File) {
                onEmbeddedN42File(parsed.embeddedN42File);
            }
        }
    } catch (err) {
        console.warn("Unable to inspect local .uff package metadata:", err);
    }
}

export interface SubmitAdjudicationCommandParams {
    event: EventTableData;
    currLaneEntry: LaneMapEntry | undefined;
    laneUid: string | undefined;
    adjData: AdjudicationData;
    uploadedFiles: FileWithWebId[];
    scannedData: ScannedDataWithWebId[];
    eventOpenedAtMs: number;
    t: AdjudicationTranslateFn;
    onNotify: AdjudicationNotifyFn;
    onScheduleSpectroscopicRefresh: (includeAsyncWebIdFollowUp: boolean) => void;
}

export async function executeAdjudicationCommand({
    event,
    currLaneEntry,
    laneUid,
    adjData,
    uploadedFiles,
    scannedData,
    eventOpenedAtMs,
    t,
    onNotify,
    onScheduleSpectroscopicRefresh,
}: SubmitAdjudicationCommandParams): Promise<EventTableData | null> {
    if (!currLaneEntry) {
        onNotify(t("eventLaneUnavailable", {lane: event.laneId}), "error");
        return null;
    }

    const ds = currLaneEntry.datastreams.find((item: any) => item.properties.id == event.dataStreamId);
    let streams = currLaneEntry.controlStreams;
    if (streams.length === 0) {
        const laneSystemIds = new Set(currLaneEntry.systems.map((system: any) => system.properties.id));
        const nodeControlStreams = (await currLaneEntry.parentNode.fetchNodeControlStreams()) ?? [];
        streams = nodeControlStreams.filter((stream: typeof ControlStream) =>
            laneSystemIds.has(stream.properties["system@id"]),
        );
    }
    const adjControlStream = streams.find((stream: typeof ControlStream) => isAdjudicationControlStream(stream));
    if (!adjControlStream) {
        onNotify(t("adjudicationControlStreamMissing"), "error");
        return null;
    }

    if (!adjData.occupancyObsId) {
        const boundedPhenomenonTime = buildEventBoundedPhenomenonTime(event.startTime, event.endTime);
        const query = await ds.searchObservations(
            new ObservationFilter({
                ...(boundedPhenomenonTime ? {phenomenonTime: boundedPhenomenonTime} : {}),
                filter: `startTime='${event.startTime}' AND endTime='${event.endTime}'`,
            }),
            1,
        );
        const occupancyObservation = await query.nextPage();
        if (!occupancyObservation || occupancyObservation.length === 0) {
            onNotify(t("observationNotFound"), "error");
            return null;
        }
        adjData.setOccupancyObsId(occupancyObservation[0].id);
    }

    const alreadyUploaded = uploadedFiles.filter((f) => f.serverPath);
    const needsUpload = [
        ...uploadedFiles.filter((f) => !f.serverPath),
        ...createFilesForQRCode(scannedData.filter((d) => !d.serverPath)),
    ];
    const newFileNames = needsUpload.length > 0
        ? await uploadAdjudicationFiles({
            filePaths: needsUpload,
            node: currLaneEntry.parentNode,
            laneId: event?.laneId ?? "",
            laneUid,
            effectiveOccupancyObsId: adjData.occupancyObsId || "",
            t,
            onNotify,
        })
        : [];
    if (needsUpload.length > 0 && (!newFileNames || newFileNames.length === 0)) {
        return null;
    }
    if (needsUpload.length > 0) {
        onScheduleSpectroscopicRefresh(needsUpload.some((item) => item.webIdEnabled));
    }

    const allFiles = [
        ...alreadyUploaded.map((f) => f.serverPath!),
        ...scannedData.filter((d) => d.serverPath).map((d) => d.serverPath!),
        ...(newFileNames || []),
    ];
    const feedbackWithProvenance = appendAdjudicationProvenance(adjData.feedback ?? "", {
        mode: "EVENT_DETAILS",
        dwellSec: computeDwellSeconds(eventOpenedAtMs),
    });

    const response = await sendCommand(
        currLaneEntry.parentNode,
        adjControlStream.properties.id,
        generateAdjudicationCommandJSON(
            feedbackWithProvenance,
            adjData.adjudicationCode,
            adjData.isotopes,
            adjData.secondaryInspectionStatus,
            allFiles,
            adjData.occupancyObsId,
            adjData.vehicleId,
        ),
    );
    if (!response.ok) {
        onNotify(t("adjudicationSubmitFailed"), "error");
        return null;
    }

    return applyLocalAdjudicationToEvent(event, adjData);
}

export interface SubmitWebIdEvidenceResult {
    uploadedPathsByIndex: Map<number, string>;
    scannedPathsByIndex: Map<number, string>;
    hasAsyncWebId: boolean;
}

export async function executeWebIdEvidenceUpload({
    event,
    currLaneEntry,
    laneUid,
    existingOccupancyObsId,
    uploadedFiles,
    scannedData,
    t,
    onNotify,
    onResolvedOccupancyObsId,
}: {
    event: EventTableData;
    currLaneEntry: LaneMapEntry | undefined;
    laneUid: string | undefined;
    existingOccupancyObsId: string;
    uploadedFiles: FileWithWebId[];
    scannedData: ScannedDataWithWebId[];
    t: AdjudicationTranslateFn;
    onNotify: AdjudicationNotifyFn;
    onResolvedOccupancyObsId: (resolvedId: string) => void;
}): Promise<SubmitWebIdEvidenceResult | null> {
    if (!currLaneEntry) {
        onNotify(t("eventLaneUnavailable", {lane: event.laneId}), "error");
        return null;
    }

    let resolvedOccupancyObsId = existingOccupancyObsId;
    if (!resolvedOccupancyObsId) {
        resolvedOccupancyObsId = await lookupEventOccupancyObsId(currLaneEntry, event);
        if (resolvedOccupancyObsId) {
            onResolvedOccupancyObsId(resolvedOccupancyObsId);
        }
    }

    const webIdFileIndices: number[] = [];
    const webIdFilesToUpload: FileWithWebId[] = [];
    uploadedFiles.forEach((f, idx) => {
        if (!f.serverPath && (f.webIdEnabled || isSpectroscopicFileName(f.file.name))) {
            webIdFileIndices.push(idx);
            webIdFilesToUpload.push(f);
        }
    });

    const qrIndices: number[] = [];
    const qrToConvert: ScannedDataWithWebId[] = [];
    scannedData.forEach((d, idx) => {
        if (d.webIdEnabled && !d.serverPath) {
            qrIndices.push(idx);
            qrToConvert.push(d);
        }
    });

    const allToUpload = [...webIdFilesToUpload, ...createFilesForQRCode(qrToConvert)];
    if (allToUpload.length === 0) {
        onNotify(t("noNewWebIdFiles"), "info");
        return null;
    }

    const serverPaths = await uploadAdjudicationFiles({
        filePaths: allToUpload,
        node: currLaneEntry.parentNode,
        laneId: event?.laneId ?? "",
        laneUid,
        effectiveOccupancyObsId: resolvedOccupancyObsId,
        t,
        onNotify,
    });
    if (!serverPaths || serverPaths.length === 0) return null;

    let pathIdx = 0;
    const uploadedPathsByIndex = new Map<number, string>();
    for (const idx of webIdFileIndices) {
        if (pathIdx < serverPaths.length) {
            uploadedPathsByIndex.set(idx, serverPaths[pathIdx++]);
        }
    }
    const scannedPathsByIndex = new Map<number, string>();
    for (const idx of qrIndices) {
        if (pathIdx < serverPaths.length) {
            scannedPathsByIndex.set(idx, serverPaths[pathIdx++]);
        }
    }

    return {
        uploadedPathsByIndex,
        scannedPathsByIndex,
        hasAsyncWebId: allToUpload.some((item) => item.webIdEnabled),
    };
}
