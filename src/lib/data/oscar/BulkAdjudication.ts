import ObservationFilter from "osh-js/source/core/consysapi/observation/ObservationFilter";
import ControlStream from "osh-js/source/core/consysapi/controlstream/ControlStream";
import {LaneMapEntry} from "@/lib/data/oscar/LaneCollection";
import {EventTableData} from "@/lib/data/oscar/TableHelpers";
import {AdjudicationCode} from "@/lib/data/oscar/adjudication/models/AdjudicationConstants";
import {generateAdjudicationCommandJSON, sendCommand} from "@/lib/data/oscar/OSCARCommands";
import {buildEventBoundedPhenomenonTime} from "@/lib/data/oscar/EventLookup";
import {isAdjudicationControlStream, isOccupancyDataStream} from "@/lib/data/oscar/Utilities";
import {
    appendAdjudicationProvenance,
    createAdjudicationBatchId,
    parseAdjudicationProvenance,
} from "@/lib/data/oscar/adjudication/AdjudicationMetadata";

export interface BulkAdjudicationValues {
    adjudicationCode: AdjudicationCode;
    feedback: string;
    secondaryInspectionStatus: string;
    vehicleId: string;
    dwellSec?: number;
}

export interface BulkAdjudicationOutcome {
    event: EventTableData;
    ok: boolean;
    error?: string;
}

export interface BulkAdjudicationOptions {
    signal?: AbortSignal;
    commandTimeoutMs?: number;
    batchId?: string;
    batchSize?: number;
}

export interface RunWithConcurrencyOptions<T, R> {
    signal?: AbortSignal;
    onAbortedItem?: (item: T, index: number) => R;
}

export async function runWithConcurrency<T, R>(
    items: T[],
    concurrency: number,
    worker: (item: T, index: number) => Promise<R>,
    onProgress?: (complete: number, total: number) => void,
    options?: RunWithConcurrencyOptions<T, R>,
): Promise<R[]> {
    const results = new Array<R>(items.length);
    let cursor = 0;
    let complete = 0;
    const workerCount = Math.max(1, Math.min(Math.floor(concurrency) || 1, items.length));

    const consume = async () => {
        while (true) {
            if (options?.signal?.aborted) return;
            if (cursor >= items.length) return;
            const index = cursor++;
            results[index] = await worker(items[index], index);
            complete += 1;
            onProgress?.(complete, items.length);
        }
    };

    await Promise.all(Array.from({length: workerCount}, consume));
    if (cursor < items.length) {
        if (options?.onAbortedItem) {
            for (let index = cursor; index < items.length; index += 1) {
                results[index] = options.onAbortedItem(items[index], index);
            }
        } else {
            results.length = cursor;
        }
    }
    return results;
}

export const BULK_ADJUDICATION_CONCURRENCY = 8;
export const DEFAULT_BULK_COMMAND_TIMEOUT_MS = 30_000;

const MAX_BULK_FAILURE_REASON_LENGTH = 80;

export function normalizeBulkFailureReason(error?: string): string {
    const normalized = (error ?? "").replace(/\s+/g, " ").trim();
    if (!normalized) return "unknown";
    if (normalized.length <= MAX_BULK_FAILURE_REASON_LENGTH) return normalized;
    return `${normalized.slice(0, MAX_BULK_FAILURE_REASON_LENGTH - 1)}…`;
}

export function summarizeBulkFailureReasons(
    outcomes: ReadonlyArray<Pick<BulkAdjudicationOutcome, "ok" | "error">>,
): Record<string, number> | undefined {
    const counts: Record<string, number> = {};
    let hasFailures = false;
    for (const outcome of outcomes) {
        if (outcome.ok) continue;
        const label = normalizeBulkFailureReason(outcome.error);
        counts[label] = (counts[label] ?? 0) + 1;
        hasFailures = true;
    }
    return hasFailures ? counts : undefined;
}

class BulkAdjudicationAbortError extends Error {
    constructor() {
        super("aborted");
        this.name = "AbortError";
    }
}

function awaitWithSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
    if (!signal) {
        return promise;
    }
    if (signal.aborted) {
        promise.catch(() => {});
        return Promise.reject(new BulkAdjudicationAbortError());
    }
    return new Promise<T>((resolve, reject) => {
        const onAbort = () => {
            promise.catch(() => {});
            reject(new BulkAdjudicationAbortError());
        };
        signal.addEventListener("abort", onAbort, {once: true});
        promise.then(
            value => {
                signal.removeEventListener("abort", onAbort);
                resolve(value);
            },
            error => {
                signal.removeEventListener("abort", onAbort);
                reject(error);
            },
        );
    });
}

interface BulkAdjudicationIndex {
    lanesByNodeAndName: Map<string, LaneMapEntry>;
    controlStreamsByNode: Map<any, Promise<any[]>>;
}

function laneLookupKey(nodeKey: string, laneName: string): string {
    return `${nodeKey}\u001f${laneName}`;
}

function buildBulkAdjudicationIndex(laneMap: Map<string, LaneMapEntry>): BulkAdjudicationIndex {
    const lanesByNodeAndName = new Map<string, LaneMapEntry>();
    for (const lane of laneMap.values()) {
        if (lane.parentNode?.name) {
            lanesByNodeAndName.set(laneLookupKey(lane.parentNode.name, lane.laneName), lane);
        }
        if (lane.parentNode?.id) {
            lanesByNodeAndName.set(laneLookupKey(lane.parentNode.id, lane.laneName), lane);
        }
    }
    return {
        lanesByNodeAndName,
        controlStreamsByNode: new Map(),
    };
}

function findLaneForEvent(
    laneMap: Map<string, LaneMapEntry>,
    event: EventTableData,
    index?: BulkAdjudicationIndex,
): LaneMapEntry | undefined {
    if (index) {
        return index.lanesByNodeAndName.get(laneLookupKey(event.parentNode, event.laneId));
    }
    return Array.from(laneMap.values()).find(lane =>
        lane.laneName === event.laneId &&
        (lane.parentNode.name === event.parentNode || lane.parentNode.id === event.parentNode));
}

async function resolveControlStreamsForLane(
    lane: LaneMapEntry,
    index?: BulkAdjudicationIndex,
): Promise<any[]> {
    if (lane.controlStreams.length > 0) {
        return lane.controlStreams;
    }
    if (!index) {
        return lane.parentNode.fetchNodeControlStreams();
    }
    let pending = index.controlStreamsByNode.get(lane.parentNode);
    if (!pending) {
        pending = Promise.resolve(lane.parentNode.fetchNodeControlStreams()).catch(err => {
            index.controlStreamsByNode.delete(lane.parentNode);
            throw err;
        });
        index.controlStreamsByNode.set(lane.parentNode, pending);
    }
    return pending;
}

async function adjudicateOneEventInternal(
    event: EventTableData,
    laneMap: Map<string, LaneMapEntry>,
    values: BulkAdjudicationValues,
    index?: BulkAdjudicationIndex,
    options?: BulkAdjudicationOptions,
): Promise<BulkAdjudicationOutcome> {
    const externalSignal = options?.signal;
    try {
        if (externalSignal?.aborted) {
            return {event, ok: false, error: "aborted"};
        }
        if (event.status === "None")
            return {event, ok: false, error: "notAlarm"};
        if (event.adjudicatedIds?.length > 0)
            return {event, ok: false, error: "alreadyAdjudicated"};

        const lane = findLaneForEvent(laneMap, event, index);
        if (!lane) return {event, ok: false, error: "laneUnavailable"};

        const dataStream = lane.datastreams.find((stream: any) => stream.properties.id === event.dataStreamId)
            ?? lane.datastreams.find((stream: any) => isOccupancyDataStream(stream));
        if (!dataStream) return {event, ok: false, error: "occupancyStreamMissing"};

        const streams = await awaitWithSignal(resolveControlStreamsForLane(lane, index), externalSignal);
        if (externalSignal?.aborted) {
            return {event, ok: false, error: "aborted"};
        }
        const controlStream = streams.find((stream: typeof ControlStream) => isAdjudicationControlStream(stream));
        if (!controlStream) return {event, ok: false, error: "controlStreamMissing"};

        let observationId = event.occupancyObsId;
        if (!observationId) {
            const boundedPhenomenonTime = buildEventBoundedPhenomenonTime(event.startTime, event.endTime);
            const query: any = await awaitWithSignal<any>(
                Promise.resolve(dataStream.searchObservations(new ObservationFilter({
                    ...(boundedPhenomenonTime ? {phenomenonTime: boundedPhenomenonTime} : {}),
                    filter: `startTime='${event.startTime}' AND endTime='${event.endTime}'`,
                }), 1)),
                externalSignal,
            );
            const observations: any[] = await awaitWithSignal<any[]>(
                Promise.resolve(query.nextPage()),
                externalSignal,
            );
            if (externalSignal?.aborted) {
                return {event, ok: false, error: "aborted"};
            }
            observationId = observations[0]?.id;
            if (!observationId) return {event, ok: false, error: "observationNotFound"};
            event.setOccupancyObsId(observationId);
        }

        if (externalSignal?.aborted) {
            return {event, ok: false, error: "aborted"};
        }

        const rawTimeoutMs = options?.commandTimeoutMs ?? DEFAULT_BULK_COMMAND_TIMEOUT_MS;
        const timeoutMs = Number.isFinite(rawTimeoutMs) && rawTimeoutMs > 0
            ? rawTimeoutMs
            : DEFAULT_BULK_COMMAND_TIMEOUT_MS;

        const combinedController = new AbortController();
        let abortCause: "aborted" | "timeout" | null = null;
        const onExternalAbort = () => {
            if (abortCause === null) abortCause = "aborted";
            combinedController.abort(externalSignal?.reason);
        };
        if (externalSignal) {
            externalSignal.addEventListener("abort", onExternalAbort, {once: true});
        }
        const timeoutId = setTimeout(() => {
            if (abortCause === null) abortCause = "timeout";
            combinedController.abort();
        }, timeoutMs);

        let response: Response;
        try {
            response = await sendCommand(
                lane.parentNode,
                controlStream.properties.id,
                generateAdjudicationCommandJSON(
                    values.feedback,
                    values.adjudicationCode,
                    [],
                    values.secondaryInspectionStatus,
                    [],
                    observationId,
                    values.vehicleId,
                ),
                {signal: combinedController.signal},
            );
        } catch (commandError) {
            if (abortCause === "aborted" || externalSignal?.aborted) {
                return {event, ok: false, error: "aborted"};
            }
            if (abortCause === "timeout") {
                return {event, ok: false, error: "timeout"};
            }
            throw commandError;
        } finally {
            clearTimeout(timeoutId);
            if (externalSignal) {
                externalSignal.removeEventListener("abort", onExternalAbort);
            }
        }

        if (!response.ok) return {event, ok: false, error: `http:${response.status}`};
        return {event, ok: true};
    } catch (error) {
        if (externalSignal?.aborted) {
            return {event, ok: false, error: "aborted"};
        }
        return {event, ok: false, error: error instanceof Error ? error.message : String(error)};
    }
}

function withBulkProvenanceValues(
    values: BulkAdjudicationValues,
    batchSize: number,
    options?: BulkAdjudicationOptions,
): BulkAdjudicationValues {
    const existing = parseAdjudicationProvenance(values.feedback ?? "");
    if (existing.provenance?.mode === "BULK_UI" && existing.provenance.batchId) {
        return values;
    }
    const batchId = options?.batchId ?? createAdjudicationBatchId();
    const resolvedBatchSize = Math.max(1, Math.floor(options?.batchSize ?? batchSize));
    const feedback = appendAdjudicationProvenance(values.feedback ?? "", {
        mode: "BULK_UI",
        batchId,
        batchSize: resolvedBatchSize,
        ...(typeof values.dwellSec === "number" && Number.isFinite(values.dwellSec) && values.dwellSec >= 0
            ? {dwellSec: Math.round(values.dwellSec)}
            : {}),
    });
    return {
        ...values,
        feedback,
    };
}

export async function adjudicateOneEvent(
    event: EventTableData,
    laneMap: Map<string, LaneMapEntry>,
    values: BulkAdjudicationValues,
    options?: BulkAdjudicationOptions,
): Promise<BulkAdjudicationOutcome> {
    const stampedValues = withBulkProvenanceValues(values, 1, options);
    return adjudicateOneEventInternal(event, laneMap, stampedValues, undefined, options);
}

export async function adjudicateEvents(
    events: EventTableData[],
    laneMap: Map<string, LaneMapEntry>,
    values: BulkAdjudicationValues,
    onProgress?: (complete: number, total: number) => void,
    options?: BulkAdjudicationOptions,
): Promise<BulkAdjudicationOutcome[]> {
    const index = buildBulkAdjudicationIndex(laneMap);
    const stampedValues = withBulkProvenanceValues(values, events.length, options);
    return runWithConcurrency(
        events,
        BULK_ADJUDICATION_CONCURRENCY,
        event => adjudicateOneEventInternal(event, laneMap, stampedValues, index, options),
        onProgress,
        {
            signal: options?.signal,
            onAbortedItem: event => ({event, ok: false, error: "aborted"}),
        },
    );
}
