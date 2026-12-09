/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import {EventType} from "osh-js/source/core/event/EventType";
import {
    acquireSharedConnection,
    findRealtimeDataSourceForStream,
    LaneMapEntry,
    type SharedConnectionLease,
} from "@/lib/data/oscar/LaneCollection";
import {removeRealtimeEventSubscription} from "@/lib/data/oscar/RealtimeEventNotification";
import {
    isConnectionDataStream,
    isD5RadiometricStatusDataStream,
    isGammaDataStream,
    isMobileGpsDataStream,
    isNeutronDataStream,
    isOccupancyDataStream,
    isTamperDataStream,
    isThresholdDataStream,
    isVehicleOcrDataStream,
} from "@/lib/data/oscar/Utilities";
import {LaneSelection} from "@/lib/layout/PageConfigTypes";

export type LaneStreamName =
    | 'connectionRT'
    | 'gammaRT'
    | 'neutronRT'
    | 'tamperRT'
    | 'gammaTrshldRT'
    | 'occRT'
    | 'locRT'
    | 'radStatusRT'
    | 'vehicleOcrRT';

export type LaneStreamHandler = (laneId: string, stream: LaneStreamName, message: any) => void;

export interface LaneStreamAcquireOptions {
    /** Lane IDs to subscribe and connect immediately before any deferred background lanes. */
    priorityLaneIds?: Iterable<string>;
    /** Delay (ms) before connecting non-priority lanes; canceled cleanly on release/re-acquire. */
    deferBackgroundMs?: number;
}

const STREAM_MATCHERS: Record<LaneStreamName, (datastream: any) => boolean> = {
    connectionRT: isConnectionDataStream,
    gammaRT: isGammaDataStream,
    neutronRT: isNeutronDataStream,
    tamperRT: isTamperDataStream,
    gammaTrshldRT: isThresholdDataStream,
    occRT: isOccupancyDataStream,
    locRT: isMobileGpsDataStream,
    radStatusRT: isD5RadiometricStatusDataStream,
    vehicleOcrRT: isVehicleOcrDataStream,
};

interface Binding {
    source: any;
    handler: (message: any) => void;
    lease: SharedConnectionLease;
}

interface BundleRecord {
    bindings: Binding[];
    deferTimer: ReturnType<typeof setTimeout> | null;
    released: boolean;
}

/**
 * Ref-counted handler bundles over shared realtime datasources for multi-lane widgets.
 */
class LaneStreamRegistryImpl {
    private bundles = new Map<string, BundleRecord>();

    activeBundleCount(): number {
        return this.bundles.size;
    }

    /** Register a handler bundle for the given lanes/streams; acquiring with an existing id replaces it. */
    acquire(
        bundleId: string,
        laneMap: Map<string, LaneMapEntry>,
        laneIds: string[],
        streams: LaneStreamName[],
        handler: LaneStreamHandler,
        options?: LaneStreamAcquireOptions,
    ) {
        this.release(bundleId);
        const record: BundleRecord = {
            bindings: [],
            deferTimer: null,
            released: false,
        };
        this.bundles.set(bundleId, record);

        const bindLanes = (targetLaneIds: string[]) => {
            if (record.released) return;
            for (const laneId of targetLaneIds) {
                const lane = laneMap.get(laneId);
                if (!lane) continue;
                for (const datastream of lane.datastreams ?? []) {
                    for (const stream of streams) {
                        if (!STREAM_MATCHERS[stream](datastream)) continue;
                        const source = findRealtimeDataSourceForStream(lane, datastream);
                        if (!source) continue;
                        if (source.properties?.mqttOpts) {
                            source.properties.mqttOpts.shared = true;
                        }
                        const bound = (message: any) => {
                            try {
                                handler(laneId, stream, message);
                            } catch (e) {
                                console.error(`[LaneStreamRegistry] handler error for ${laneId}/${stream}:`, e);
                            }
                        };
                        source.subscribe(bound, [EventType.DATA]);
                        const lease = acquireSharedConnection(source);
                        void lease.ready.catch((e) =>
                            console.warn(`[LaneStreamRegistry] connect failed for ${laneId}/${stream}:`, e)
                        );
                        record.bindings.push({source, handler: bound, lease});
                    }
                }
            }
        };

        const deferMs = options?.deferBackgroundMs ?? 0;
        if (deferMs > 0) {
            const prioritySet = new Set(options?.priorityLaneIds ?? []);
            const immediateIds: string[] = [];
            const deferredIds: string[] = [];
            for (const laneId of laneIds) {
                if (prioritySet.has(laneId)) {
                    immediateIds.push(laneId);
                } else {
                    deferredIds.push(laneId);
                }
            }
            bindLanes(immediateIds);
            if (deferredIds.length > 0) {
                record.deferTimer = setTimeout(() => {
                    record.deferTimer = null;
                    bindLanes(deferredIds);
                }, deferMs);
            }
            return;
        }

        bindLanes(laneIds);
    }

    /** Detach a bundle's handlers, cancel any deferred connect timer, and release its leases immediately. */
    release(bundleId: string) {
        const record = this.bundles.get(bundleId);
        if (!record) return;
        record.released = true;
        if (record.deferTimer !== null) {
            clearTimeout(record.deferTimer);
            record.deferTimer = null;
        }
        this.bundles.delete(bundleId);
        for (const {source, handler, lease} of record.bindings) {
            removeRealtimeEventSubscription(source, handler);
            void lease.release().catch((e) =>
                console.warn("[LaneStreamRegistry] disconnect failed:", e)
            );
        }
    }

    /** Release all registered bundles. */
    releaseAll() {
        for (const bundleId of [...this.bundles.keys()]) {
            this.release(bundleId);
        }
    }
}

export const LaneStreamRegistry = new LaneStreamRegistryImpl();

export function resolveLaneSelection(
    selection: LaneSelection | undefined,
    laneMap: Map<string, LaneMapEntry> | null | undefined,
): string[] {
    if (!laneMap || laneMap.size === 0) return [];
    if (!selection || selection.mode === 'all') return [...laneMap.keys()];
    if (selection.mode === 'include' && Array.isArray(selection.lanes)) {
        return selection.lanes.filter((l) => typeof l === 'string' && laneMap.has(l));
    }
    return [];
}
