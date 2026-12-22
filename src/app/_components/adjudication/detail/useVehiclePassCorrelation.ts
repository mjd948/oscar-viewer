"use client";

/*
 * Copyright (c) 2024. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {useEffect, useMemo, useRef, useState} from "react";
import {INode} from "@/lib/data/osh/Node";
import {LaneMapEntry} from "@/lib/data/oscar/LaneCollection";
import {EventTableData} from "@/lib/data/oscar/TableHelpers";
import AdjudicationData from "@/lib/data/oscar/adjudication/Adjudication";
import {IVehicleOcrResult, selectAutoFillCandidate} from "@/lib/data/oscar/adjudication/VehicleOcr";
import {
    FederatedVehicleSearchResult,
    normalizeVehicleId,
    searchVehiclePassesAcrossNodes,
    VEHICLE_SEARCH_WINDOW_MS,
} from "@/lib/data/oscar/VehicleSearch";

export interface UseVehiclePassCorrelationParams {
    event: EventTableData;
    vehicleId: string;
    vehicleIdTouched: boolean;
    loggedAdjudications: AdjudicationData[];
    ocrResults: IVehicleOcrResult[];
    effectiveLaneMap: Map<string, LaneMapEntry>;
    federatedNodesForSearch: INode[] | undefined;
    activeViewKey: string | null | undefined;
    ocrFetchImpl?: typeof fetch;
    eventIdentityKey: string;
}

export function useVehiclePassCorrelation({
    event,
    vehicleId,
    vehicleIdTouched,
    loggedAdjudications,
    ocrResults,
    effectiveLaneMap,
    federatedNodesForSearch,
    activeViewKey,
    ocrFetchImpl,
    eventIdentityKey,
}: UseVehiclePassCorrelationParams) {
    const [debouncedVehicleId, setDebouncedVehicleId] = useState<string>("");
    const [relatedVehicleResult, setRelatedVehicleResult] = useState<FederatedVehicleSearchResult | null>(null);
    const [relatedSearchNonce, setRelatedSearchNonce] = useState<number>(0);
    const [openVehicleComparison, setOpenVehicleComparison] = useState<boolean>(false);

    const [syncedKey, setSyncedKey] = useState<string>(eventIdentityKey);
    if (syncedKey !== eventIdentityKey) {
        setSyncedKey(eventIdentityKey);
        setDebouncedVehicleId("");
        setRelatedVehicleResult(null);
    }

    useEffect(() => {
        const trimmed = vehicleId.trim();
        if (!trimmed) {
            setDebouncedVehicleId("");
            return;
        }
        const timer = window.setTimeout(() => {
            setDebouncedVehicleId(trimmed);
        }, vehicleIdTouched ? 350 : 0);
        return () => window.clearTimeout(timer);
    }, [vehicleId, vehicleIdTouched]);

    const effectiveCorrelationVehicleId = useMemo(() => {
        if (normalizeVehicleId(debouncedVehicleId).length >= 3) {
            return debouncedVehicleId;
        }
        for (let idx = loggedAdjudications.length - 1; idx >= 0; idx -= 1) {
            const candidate = loggedAdjudications[idx]?.vehicleId?.trim() ?? "";
            if (normalizeVehicleId(candidate).length >= 3) {
                return candidate;
            }
        }
        const ocrCandidate = selectAutoFillCandidate(ocrResults)?.value ?? ocrResults[0]?.value ?? "";
        if (normalizeVehicleId(ocrCandidate).length >= 3) {
            return ocrCandidate;
        }
        const eventVehicleId = event?.vehicleId?.trim() ?? "";
        if (normalizeVehicleId(eventVehicleId).length >= 3) {
            return eventVehicleId;
        }
        return "";
    }, [debouncedVehicleId, loggedAdjudications, ocrResults, event?.vehicleId]);

    const relatedVehicleStartTimeIso = useMemo(
        () => new Date(Date.now() - VEHICLE_SEARCH_WINDOW_MS["30d"]).toISOString(),
        [effectiveCorrelationVehicleId, relatedSearchNonce],
    );

    const effectiveLaneMapRef = useRef(effectiveLaneMap);
    effectiveLaneMapRef.current = effectiveLaneMap;

    const effectiveLaneTopologyKey = useMemo(
        () => (effectiveLaneMap && effectiveLaneMap.size > 0
            ? Array.from(effectiveLaneMap.keys()).sort().join("\u001f")
            : ""),
        [effectiveLaneMap],
    );

    useEffect(() => {
        const normalized = normalizeVehicleId(effectiveCorrelationVehicleId);
        const currentLaneMap = effectiveLaneMapRef.current;
        if (normalized.length < 3 || !effectiveLaneTopologyKey || !currentLaneMap || currentLaneMap.size === 0) {
            setRelatedVehicleResult(null);
            return;
        }
        const controller = new AbortController();
        const runSearch = () => {
            const latestLaneMap = effectiveLaneMapRef.current;
            if (!latestLaneMap || latestLaneMap.size === 0 || controller.signal.aborted) return;
            void searchVehiclePassesAcrossNodes({
                laneMap: latestLaneMap,
                nodes: federatedNodesForSearch,
                vehicleId: effectiveCorrelationVehicleId,
                matchMode: "equals",
                activeViewKey,
                startTimeIso: relatedVehicleStartTimeIso,
                signal: controller.signal,
                fetchImpl: ocrFetchImpl,
            })
                .then((res) => {
                    if (!controller.signal.aborted) {
                        setRelatedVehicleResult(res);
                    }
                })
                .catch((): void => {
                    if (!controller.signal.aborted) {
                        setRelatedVehicleResult(null);
                    }
                });
        };
        if (ocrFetchImpl || typeof window === "undefined") {
            runSearch();
            return () => controller.abort();
        }
        const settleTimer = window.setTimeout(runSearch, 150);
        return () => {
            window.clearTimeout(settleTimer);
            controller.abort();
        };
    }, [
        activeViewKey,
        effectiveCorrelationVehicleId,
        effectiveLaneTopologyKey,
        federatedNodesForSearch,
        ocrFetchImpl,
        relatedVehicleStartTimeIso,
    ]);

    const showRelatedPassesBanner = useMemo(() => {
        if (!relatedVehicleResult || relatedVehicleResult.passes.length === 0) return false;
        if (relatedVehicleResult.passes.length > 1) return true;
        const onlyPass = relatedVehicleResult.passes[0];
        return (
            Boolean(event?.occupancyObsId && onlyPass.occupancyObsId !== event.occupancyObsId)
            || Boolean(event?.laneId && onlyPass.laneName !== event.laneId)
        );
    }, [event?.laneId, event?.occupancyObsId, relatedVehicleResult]);

    const bumpRelatedSearch = () => {
        setRelatedSearchNonce((previous) => previous + 1);
    };

    return {
        effectiveCorrelationVehicleId,
        relatedVehicleStartTimeIso,
        relatedVehicleResult,
        relatedSearchNonce,
        bumpRelatedSearch,
        showRelatedPassesBanner,
        openVehicleComparison,
        setOpenVehicleComparison,
    };
}
