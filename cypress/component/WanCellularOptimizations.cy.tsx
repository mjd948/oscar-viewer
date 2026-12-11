import React, {useContext} from "react";
import {configureStore, Middleware} from "@reduxjs/toolkit";
import {Provider} from "react-redux";
import {ThemeProvider} from "@mui/material";
import {AppRouterContext} from "next/dist/shared/lib/app-router-context.shared-runtime";

import DataSourceProvider, {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import {getTheme} from "../../src/app/style/theme";
import GlobalAlarmStreamMonitor, {
    BACKGROUND_LANE_STREAM_DEFER_MS,
    isLaneViewPathname,
    resolveActiveLaneViewTarget,
} from "../../src/app/hooks/useGlobalAlarmStreamMonitor";
import EventTable from "../../src/app/_components/event-table/EventTable";
import LaneViewPage from "../../src/app/lane-view/page";
import {
    buildDiscoveryCacheKey,
    computeDiscoverySnapshotFingerprint,
    DISCOVERY_CACHE_PREFIX,
    DISCOVERY_CACHE_TTL_MS,
    type DiscoveryCacheStorageLike,
    invalidateDiscoveryMetadataCache,
    normalizeDiscoveryNodeEndpoint,
    type RawDiscoverySnapshot,
    readDiscoveryMetadataCache,
    resolveNodeAuthCacheIdentity,
    SWR_REVALIDATE_DELAY_MS,
    writeDiscoveryMetadataCache,
} from "../../src/lib/data/oscar/DiscoveryMetadataCache";
import {
    discoverLanesIncrementally,
    revalidateDiscoveredLanes,
} from "../../src/lib/data/oscar/LaneDiscovery";
import {LaneStreamRegistry} from "../../src/lib/data/oscar/streams/LaneStreamRegistry";
import {buildOperationalViewCatalog} from "../../src/lib/data/oscar/OperationalView";
import {inspectSameOriginAuthResponse} from "../../src/lib/data/oscar/TunnelSessionSelfHeal";
import {Node} from "../../src/lib/data/osh/Node";
import {
    ALARM_DEF,
    GAMMA_COUNT_DEF,
    HLS_VIDEO_DEF,
    NEUTRON_COUNT_DEF,
    OCCUPANCY_PILLAR_DEF,
    THRESHOLD_DEF,
} from "../../src/lib/data/Constants";
import oshReducer from "../../src/lib/state/OSHSlice";
import laneReducer, {setLaneMap} from "../../src/lib/state/OSCARLaneSlice";
import laneViewReducer, {setCurrentLane} from "../../src/lib/state/LaneViewSlice";
import eventLogReducer from "../../src/lib/state/EventDataSlice";
import eventPreviewReducer from "../../src/lib/state/EventPreviewSlice";
import eventDetailsReducer from "../../src/lib/state/EventDetailsSlice";
import oscarClientReducer from "../../src/lib/state/OSCARClientSlice";

function createRawLaneSnapshot(laneNumbers: number[]): RawDiscoverySnapshot {
    const systems: any[] = [
        {
            id: "sys-oscar-service",
            type: "Feature",
            properties: {
                uid: "urn:ornl:oscar:system:site-alpha",
                name: "Site Alpha",
                validTime: ["2026-01-01T00:00:00Z", "now"],
            },
        },
    ];
    const datastreams: any[] = [];
    const controlStreams: any[] = [];

    for (const num of laneNumbers) {
        const suffix = `lane${num}`;
        const laneName = `Lane${String(num).padStart(2, "0")}`;
        const laneSysId = `sys-lane-${num}`;
        const rpmSysId = `sys-rpm-${num}`;
        const camSysId = `sys-cam-${num}`;

        systems.push(
            {
                id: laneSysId,
                type: "Feature",
                properties: {
                    uid: `urn:osh:system:lane:${suffix}`,
                    name: laneName,
                },
            },
            {
                id: rpmSysId,
                type: "Feature",
                properties: {
                    uid: `urn:osh:rpm:${suffix}`,
                    name: `RPM ${laneName}`,
                },
            },
            {
                id: camSysId,
                type: "Feature",
                properties: {
                    uid: `urn:osh:ffmpeg:lane:${suffix}:1`,
                    name: `Camera ${laneName}`,
                },
            },
        );

        datastreams.push(
            {
                id: `ds-gamma-${num}`,
                name: `Gamma ${laneName}`,
                "system@id": rpmSysId,
                observedProperties: [{definition: ALARM_DEF}, {definition: GAMMA_COUNT_DEF}],
            },
            {
                id: `ds-occ-${num}`,
                name: `Occupancy ${laneName}`,
                "system@id": rpmSysId,
                observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
            },
        );

        controlStreams.push({
            id: `cs-video-${num}`,
            name: `Video Control ${laneName}`,
            "system@id": camSysId,
            controlledProperties: [{definition: HLS_VIDEO_DEF}],
        });
    }

    return {systems, datastreams, controlStreams};
}

function createFakeCollection(items: any[]) {
    let consumed = false;
    return {
        hasNext: () => !consumed,
        nextPage: async () => {
            consumed = true;
            return items;
        },
    };
}

function stubNodeLiveDiscoveryApis(node: Node, snapshotProvider: () => RawDiscoverySnapshot) {
    const counters = {systems: 0, datastreams: 0, controlStreams: 0};

    cy.stub(node.systemsApi, "searchSystems").callsFake(async () => {
        counters.systems += 1;
        const snap = snapshotProvider();
        return createFakeCollection(snap.systems.map((raw) => ({properties: raw})));
    });
    cy.stub(node.dataStreamsApi, "searchDataStreams").callsFake(async () => {
        counters.datastreams += 1;
        const snap = snapshotProvider();
        return createFakeCollection(snap.datastreams.map((raw) => ({
            properties: raw,
            networkProperties: {
                endpointUrl: node.getConnectedSystemsEndpoint(true),
                tls: true,
            },
        })));
    });
    cy.stub(node.controlStreamApi, "searchControlStreams").callsFake(async () => {
        counters.controlStreams += 1;
        const snap = snapshotProvider();
        return createFakeCollection(snap.controlStreams.map((raw) => ({
            properties: raw,
            networkProperties: {
                endpointUrl: node.getConnectedSystemsEndpoint(true),
                tls: true,
            },
        })));
    });

    return counters;
}

class MockMemoryStorage implements DiscoveryCacheStorageLike {
    map = new Map<string, string>();
    quotaLimitEntries: number | null = null;
    alwaysThrowQuota = false;

    get length(): number {
        return this.map.size;
    }

    key(index: number): string | null {
        return Array.from(this.map.keys())[index] ?? null;
    }

    getItem(key: string): string | null {
        return this.map.get(key) ?? null;
    }

    setItem(key: string, value: string): void {
        if (this.alwaysThrowQuota) {
            throw new DOMException("Storage quota exceeded", "QuotaExceededError");
        }
        if (this.quotaLimitEntries !== null && !this.map.has(key) && this.map.size >= this.quotaLimitEntries) {
            throw new DOMException("Storage quota exceeded", "QuotaExceededError");
        }
        this.map.set(key, value);
    }

    removeItem(key: string): void {
        this.map.delete(key);
    }
}

class MockRealtimeSource {
    properties: Record<string, any>;
    eventSubscriptionMap: Record<string, Array<(msg: any) => void>> = {};
    connectStub = cy.stub().resolves();
    disconnectStub = cy.stub().resolves();
    connect: () => Promise<any>;
    disconnect: () => Promise<any>;

    constructor(streamId: string) {
        this.properties = {
            resource: `/datastreams/${streamId}/observations`,
            mqttOpts: {shared: true},
        };
        this.connect = this.connectStub;
        this.disconnect = this.disconnectStub;
    }

    subscribe(handler: (msg: any) => void, events: string[]) {
        events.forEach((evt) => {
            this.eventSubscriptionMap[evt] = this.eventSubscriptionMap[evt] ?? [];
            this.eventSubscriptionMap[evt].push(handler);
        });
    }
}

function createMockRouter(): any {
    return {
        push: cy.stub(),
        replace: cy.stub(),
        prefetch: cy.stub(),
        back: cy.stub(),
        forward: cy.stub(),
        refresh: cy.stub(),
    };
}

function createMockLaneEntry(laneName: string, streamPrefix: string) {
    const gammaSource = new MockRealtimeSource(`gamma-${streamPrefix}`);
    const occSource = new MockRealtimeSource(`occ-${streamPrefix}`);
    const lane: any = {
        laneName,
        isRS350Backpack: false,
        parentNode: {
            id: "node-local",
            name: "Local Node",
            getConnectedSystemsEndpoint: () => "/sensorhub/api",
            getBasicAuthHeader: () => ({}),
            getObservationsApi: () => ({
                searchObservations: async () => ({
                    hasNext: () => false,
                    nextPage: async () => [],
                    fetchData: async () => [],
                }),
            }),
        },
        systems: [{properties: {id: `sys-rpm-${streamPrefix}`, properties: {uid: `urn:osh:rpm:${streamPrefix}`}}}],
        datastreams: [
            {
                properties: {
                    id: `gamma-${streamPrefix}`,
                    "system@id": `sys-rpm-${streamPrefix}`,
                    observedProperties: [{definition: ALARM_DEF}, {definition: GAMMA_COUNT_DEF}],
                },
            },
            {
                properties: {
                    id: `occ-${streamPrefix}`,
                    "system@id": `sys-rpm-${streamPrefix}`,
                    observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                },
            },
        ],
        datasourcesRealtime: [gammaSource, occSource],
        findDataStreamByObsProperty(obsProperty: string) {
            return this.datastreams.find((ds: any) =>
                ds.properties.observedProperties.some((p: any) => p.definition === obsProperty),
            );
        },
        lookupSystemIdFromDataStreamId: () => `sys-rpm-${streamPrefix}`,
    };
    return {lane, gammaSource, occSource};
}

function ProviderStatusProbe() {
    const ctx = useContext(DataSourceContext);
    return (
        <div>
            <span data-testid="swr-ready">{String(ctx?.laneMapReady ?? false)}</span>
            <span data-testid="swr-lanes">{Array.from(ctx?.readyLaneNames ?? []).sort().join(",")}</span>
        </div>
    );
}

describe("WAN cellular performance: sessionStorage SWR discovery cache", () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        localStorage.setItem("language", "en");
    });

    it("hydrates LaneMapEntry immediately from raw JSON cache without blocking on network", async () => {
        const storage = new MockMemoryStorage();
        const rawSnapshot = createRawLaneSnapshot([5, 6]);
        let currentNow = 1_700_000_000_000;

        const firstNode = new Node({
            id: "node-a",
            name: "Local Node",
            address: "node-a.example",
            port: 8443,
            authenticationMode: "session",
            isDefaultNode: true,
        });
        const firstCalls = stubNodeLiveDiscoveryApis(firstNode, () => rawSnapshot);

        const liveSnapshots: Map<string, any>[] = [];
        const liveResult = await discoverLanesIncrementally(
            [firstNode],
            (map) => liveSnapshots.push(map),
            null,
            {
                authIdentity: "operator1|",
                cacheOptions: {storage, now: () => currentNow, origin: "https://node-a.example:8443"},
            },
        );

        expect(liveResult.hydratedFromCache).to.equal(false);
        expect(liveResult.laneMap.has("Lane05")).to.equal(true);
        expect(liveResult.laneMap.has("Lane06")).to.equal(true);
        expect(firstCalls).to.deep.equal({systems: 1, datastreams: 1, controlStreams: 1});
        expect(storage.length).to.equal(1);

        // Verify raw JSON (not class instances) is stored.
        const cachedRawJson = storage.getItem(storage.key(0)!)!;
        const parsedEnvelope = JSON.parse(cachedRawJson);
        expect(parsedEnvelope.snapshot.systems).to.have.length(7);
        expect(parsedEnvelope.snapshot.datastreams).to.have.length(4);
        expect(parsedEnvelope.snapshot.controlStreams).to.have.length(2);

        // Reload: create a fresh Node whose network APIs hang forever (never resolve).
        currentNow += 60_000;
        const reloadNode = new Node({
            id: "node-a",
            name: "Local Node",
            address: "node-a.example",
            port: 8443,
            authenticationMode: "session",
            isDefaultNode: true,
        });
        const neverSystems = cy.stub(reloadNode.systemsApi, "searchSystems").returns(new Promise(() => {}));
        const neverDatastreams = cy.stub(reloadNode.dataStreamsApi, "searchDataStreams").returns(new Promise(() => {}));
        const neverControls = cy.stub(reloadNode.controlStreamApi, "searchControlStreams").returns(new Promise(() => {}));

        const cachedResult = await discoverLanesIncrementally(
            [reloadNode],
            () => {},
            null,
            {
                authIdentity: "operator1|",
                cacheOptions: {storage, now: () => currentNow, origin: "https://node-a.example:8443"},
            },
        );

        expect(cachedResult.hydratedFromCache).to.equal(true);
        expect(cachedResult.hydratedNodeIds.has("node-a")).to.equal(true);
        expect(neverSystems).not.to.have.been.called;
        expect(neverDatastreams).not.to.have.been.called;
        expect(neverControls).not.to.have.been.called;

        const lane05 = cachedResult.laneMap.get("Lane05")!;
        expect(lane05).to.exist;
        expect(lane05.systems).to.have.length(3);
        expect(lane05.datastreams).to.have.length(2);
        expect(lane05.controlStreams).to.have.length(1);
        expect(lane05.datasourcesRealtime).to.have.length(2);
        expect(reloadNode.serverNodeName).to.equal("Site Alpha");
        expect(reloadNode.getOscarServiceSystem()?.properties?.id).to.equal("sys-oscar-service");
    });

    it("enforces 5-minute TTL expiry, isolates keys across origin/endpoint/view/auth/version, and avoids storing raw secrets", () => {
        const storage = new MockMemoryStorage();
        const snap = createRawLaneSnapshot([1]);
        let nowMs = 2_000_000;

        const baseNode = {
            address: "Node-A.Example",
            port: 8443,
            oshPathRoot: "/sensorhub/",
            csAPIEndpoint: "/api/",
            authenticationMode: "session",
        };
        expect(normalizeDiscoveryNodeEndpoint(baseNode)).to.equal("https://node-a.example:8443/sensorhub/api");

        const keyBase = buildDiscoveryCacheKey({
            origin: "https://app.example:8443",
            nodeEndpoint: normalizeDiscoveryNodeEndpoint(baseNode),
            viewKey: null,
            authIdentityOrMode: resolveNodeAuthCacheIdentity(baseNode, "alice|"),
            appVersion: "4.3.6",
        });
        const keyOtherOrigin = buildDiscoveryCacheKey({
            origin: "https://other.example:8443",
            nodeEndpoint: normalizeDiscoveryNodeEndpoint(baseNode),
            viewKey: null,
            authIdentityOrMode: resolveNodeAuthCacheIdentity(baseNode, "alice|"),
            appVersion: "4.3.6",
        });
        const keyOtherNode = buildDiscoveryCacheKey({
            origin: "https://app.example:8443",
            nodeEndpoint: "https://node-b.example:8443/sensorhub/api",
            viewKey: null,
            authIdentityOrMode: resolveNodeAuthCacheIdentity(baseNode, "alice|"),
            appVersion: "4.3.6",
        });
        const keyOtherView = buildDiscoveryCacheKey({
            origin: "https://app.example:8443",
            nodeEndpoint: normalizeDiscoveryNodeEndpoint(baseNode),
            viewKey: "north-gate",
            authIdentityOrMode: resolveNodeAuthCacheIdentity(baseNode, "alice|"),
            appVersion: "4.3.6",
        });
        const keyOtherUser = buildDiscoveryCacheKey({
            origin: "https://app.example:8443",
            nodeEndpoint: normalizeDiscoveryNodeEndpoint(baseNode),
            viewKey: null,
            authIdentityOrMode: resolveNodeAuthCacheIdentity(baseNode, "bob|"),
            appVersion: "4.3.6",
        });
        const keyOtherVersion = buildDiscoveryCacheKey({
            origin: "https://app.example:8443",
            nodeEndpoint: normalizeDiscoveryNodeEndpoint(baseNode),
            viewKey: null,
            authIdentityOrMode: resolveNodeAuthCacheIdentity(baseNode, "alice|"),
            appVersion: "4.3.7",
        });

        const basicKey = buildDiscoveryCacheKey({
            origin: "https://app.example:8443",
            nodeEndpoint: normalizeDiscoveryNodeEndpoint(baseNode),
            viewKey: null,
            authIdentityOrMode: resolveNodeAuthCacheIdentity({
                authenticationMode: "basic",
                auth: {username: "ops-user", password: "SuperSecretPassword!"},
            }),
            appVersion: "4.3.6",
        });
        const bearerKey = buildDiscoveryCacheKey({
            origin: "https://app.example:8443",
            nodeEndpoint: normalizeDiscoveryNodeEndpoint(baseNode),
            viewKey: null,
            authIdentityOrMode: resolveNodeAuthCacheIdentity({
                authenticationMode: "bearer",
                auth: {token: "oscar_fed_12345678_topsecrettoken"},
            }),
            appVersion: "4.3.6",
        });

        // Every key dimension is isolated and no plaintext secret appears in any key.
        const distinctKeys = new Set([
            keyBase,
            keyOtherOrigin,
            keyOtherNode,
            keyOtherView,
            keyOtherUser,
            keyOtherVersion,
            basicKey,
            bearerKey,
        ]);
        expect(distinctKeys.size).to.equal(8);
        expect(basicKey).not.to.contain("SuperSecretPassword!");
        expect(bearerKey).not.to.contain("topsecrettoken");

        expect(DISCOVERY_CACHE_TTL_MS).to.equal(300_000);
        expect(writeDiscoveryMetadataCache(keyBase, snap, {storage, now: () => nowMs})).to.equal(true);
        expect(readDiscoveryMetadataCache(keyOtherVersion, {storage, now: () => nowMs})).to.equal(null);
        expect(readDiscoveryMetadataCache(keyOtherNode, {storage, now: () => nowMs})).to.equal(null);
        expect(readDiscoveryMetadataCache(keyOtherUser, {storage, now: () => nowMs})).to.equal(null);

        // Fresh just before TTL expiry (299,999 ms).
        nowMs += DISCOVERY_CACHE_TTL_MS - 1;
        expect(readDiscoveryMetadataCache(keyBase, {storage, now: () => nowMs})).to.not.equal(null);

        // Expired at exact TTL boundary (300,000 ms) -> bypasses & cleans up stale key.
        nowMs += 1;
        expect(readDiscoveryMetadataCache(keyBase, {storage, now: () => nowMs})).to.equal(null);
        expect(storage.getItem(keyBase)).to.equal(null);
    });

    it("invalidates selectively or globally, clears on 401/403, and fails open on QuotaExceededError or size cap", () => {
        const storage = new MockMemoryStorage();
        const snap = createRawLaneSnapshot([1]);
        storage.setItem("unrelated:key", "keep-me");

        const keyNodeA = buildDiscoveryCacheKey({
            origin: "https://app.example",
            nodeEndpoint: "https://node-a.example:8443/sensorhub/api",
            viewKey: null,
            authIdentityOrMode: "session:user1",
            appVersion: "4.3.6",
        });
        const keyNodeB = buildDiscoveryCacheKey({
            origin: "https://app.example",
            nodeEndpoint: "https://node-b.example:8443/sensorhub/api",
            viewKey: null,
            authIdentityOrMode: "session:user1",
            appVersion: "4.3.6",
        });

        writeDiscoveryMetadataCache(keyNodeA, snap, {storage, now: () => 10_000});
        writeDiscoveryMetadataCache(keyNodeB, snap, {storage, now: () => 10_000});
        expect(storage.length).to.equal(3);

        // Targeted node invalidation removes only Node A.
        invalidateDiscoveryMetadataCache({
            origin: "https://app.example",
            nodeEndpoint: "https://node-a.example:8443/sensorhub/api",
            storage,
        });
        expect(storage.getItem(keyNodeA)).to.equal(null);
        expect(storage.getItem(keyNodeB)).to.not.equal(null);
        expect(storage.getItem("unrelated:key")).to.equal("keep-me");

        // Global invalidation removes all discovery entries while preserving unrelated keys.
        invalidateDiscoveryMetadataCache({storage});
        expect(storage.getItem(keyNodeB)).to.equal(null);
        expect(storage.getItem("unrelated:key")).to.equal("keep-me");

        // Bounded size cap skips oversized entries safely.
        expect(
            writeDiscoveryMetadataCache(keyNodeA, snap, {storage, maxEntryChars: 50, now: () => 10_000}),
        ).to.equal(false);
        expect(storage.getItem(keyNodeA)).to.equal(null);

        // QuotaExceededError evicts older discovery entries and retries once.
        const boundedStorage = new MockMemoryStorage();
        boundedStorage.quotaLimitEntries = 1;
        expect(writeDiscoveryMetadataCache(keyNodeA, snap, {storage: boundedStorage, now: () => 10_000})).to.equal(true);
        expect(writeDiscoveryMetadataCache(keyNodeB, snap, {storage: boundedStorage, now: () => 10_500})).to.equal(true);
        expect(boundedStorage.getItem(keyNodeA)).to.equal(null);
        expect(boundedStorage.getItem(keyNodeB)).to.not.equal(null);

        // Hard QuotaExceededError fails open cleanly without throwing.
        const fullStorage = new MockMemoryStorage();
        fullStorage.alwaysThrowQuota = true;
        expect(writeDiscoveryMetadataCache(keyNodeA, snap, {storage: fullStorage, now: () => 10_000})).to.equal(false);

        // SSR (null storage) fails open cleanly.
        expect(writeDiscoveryMetadataCache(keyNodeA, snap, {storage: null})).to.equal(false);
        expect(readDiscoveryMetadataCache(keyNodeA, {storage: null})).to.equal(null);

        // 401/403 from TunnelSessionSelfHeal clears real window.sessionStorage discovery entries.
        const realKey = buildDiscoveryCacheKey({
            origin: window.location.origin,
            nodeEndpoint: `${window.location.origin}/sensorhub/api`,
            viewKey: null,
            authIdentityOrMode: "session:user1",
            appVersion: "4.3.6",
        });
        writeDiscoveryMetadataCache(realKey, snap);
        expect(sessionStorage.getItem(realKey)).to.not.equal(null);
        inspectSameOriginAuthResponse({
            input: "/sensorhub/api/systems",
            response: {status: 403, ok: false, headers: new Headers()},
            currentOrigin: window.location.origin,
            currentPathname: "/lane-view/",
            reloadFn: () => {},
        });
        expect(sessionStorage.getItem(realKey)).to.equal(null);
    });

    it("performs silent SWR revalidation in DataSourceProvider without churning unchanged state and updates Redux when server lanes change", () => {
        expect(SWR_REVALIDATE_DELAY_MS).to.equal(3_000);
        cy.clock();
        cy.intercept("GET", "/sensorhub/session", {
            statusCode: 200,
            body: {
                username: "operator1",
                displayName: "Operator One",
                roles: ["operator"],
                primaryRole: "operator",
                isAdmin: false,
                canAdjudicate: true,
                isReadOnly: false,
                allowedViews: [],
            },
        });

        const node = new Node({
            id: "node-swr",
            name: "Site Alpha",
            customNameSet: true,
            address: "node-swr.example",
            port: 8443,
            authenticationMode: "session",
            isDefaultNode: true,
        });
        cy.stub(node, "fetchOperationalViewCatalog").resolves(buildOperationalViewCatalog([]));

        // Pre-seed sessionStorage AFTER cy.clock() activates so cached ts matches the fake clock.
        const initialSnap = createRawLaneSnapshot([5]);
        const cacheKey = buildDiscoveryCacheKey({
            origin: window.location.origin,
            nodeEndpoint: normalizeDiscoveryNodeEndpoint(node),
            viewKey: null,
            authIdentityOrMode: resolveNodeAuthCacheIdentity(node, "operator1|"),
        });
        expect(cacheKey.startsWith(DISCOVERY_CACHE_PREFIX)).to.equal(true);
        cy.then(() => {
            expect(writeDiscoveryMetadataCache(cacheKey, initialSnap, {now: () => Date.now()})).to.equal(true);
        });

        let activeServerSnap = initialSnap;
        const apiCalls = stubNodeLiveDiscoveryApis(node, () => activeServerSnap);

        const laneMapSizes: number[] = [];
        const spyMiddleware: Middleware = () => (next) => (action: any) => {
            if (action?.type === setLaneMap.type) {
                laneMapSizes.push(action.payload.size);
            }
            return next(action);
        };
        const store = configureStore({
            reducer: {
                oshSlice: oshReducer,
                laneSlice: laneReducer,
            },
            preloadedState: {
                oshSlice: {nodes: [node], configNode: node},
            },
            middleware: (getDefault) => getDefault({serializableCheck: false, immutableCheck: false}).concat(spyMiddleware),
        });

        cy.then(() => {
            cy.mount(
                <Provider store={store as any}>
                    <DataSourceProvider>
                        <ProviderStatusProbe />
                    </DataSourceProvider>
                </Provider>,
            );
        });

        // Hydrates immediately from sessionStorage with ZERO discovery API calls.
        cy.get('[data-testid="swr-ready"]').should("have.text", "true");
        cy.get('[data-testid="swr-lanes"]').should("have.text", "Lane05");
        cy.then(() => {
            expect(apiCalls).to.deep.equal({systems: 0, datastreams: 0, controlStreams: 0});
            expect(laneMapSizes).to.deep.equal([0, 1]);
        });

        // Tick 3,000 ms while server snapshot is UNCHANGED -> silent revalidation fetches once, zero extra Redux dispatches!
        cy.tick(SWR_REVALIDATE_DELAY_MS);
        cy.wrap(null).should(() => {
            expect(apiCalls.systems).to.equal(1);
            expect(apiCalls.datastreams).to.equal(1);
            expect(apiCalls.controlStreams).to.equal(1);
        }).then(() => {
            expect(laneMapSizes).to.deep.equal([0, 1]);
        });

        // Now verify revalidateDiscoveredLanes detects real change AND preserves state on transient network errors.
        cy.then(async () => {
            const existingMap = store.getState().laneSlice.laneMap;
            const prevFps = new Map([["node-swr", computeDiscoverySnapshotFingerprint(initialSnap)]]);
            const hydratedIds = new Set(["node-swr"]);

            // Server adds Lane09 -> changed: true with Lane05 & Lane09.
            activeServerSnap = createRawLaneSnapshot([5, 9]);
            const updated = await revalidateDiscoveredLanes(
                [node],
                existingMap,
                null,
                prevFps,
                hydratedIds,
                {authIdentity: "operator1|"},
            );
            expect(updated.changed).to.equal(true);
            expect(Array.from(updated.laneMap!.keys()).sort()).to.deep.equal(["Lane05", "Lane09"]);
            expect(updated.replacedEntries).to.have.length(1);

            // Transient 503 failure during revalidation keeps hydrated lanes intact (changed: false).
            (node.systemsApi.searchSystems as unknown as sinon.SinonStub).rejects(new Error("Got 503 response"));
            const transientFail = await revalidateDiscoveredLanes(
                [node],
                updated.laneMap!,
                null,
                updated.fingerprintsByNodeId,
                hydratedIds,
                {authIdentity: "operator1|"},
            );
            expect(transientFail.changed).to.equal(false);
            expect(transientFail.failures).to.have.length(1);
        });
    });

    it("ignores volatile live telemetry and command time-extent movement during SWR fingerprinting", async () => {
        const snapT0 = createRawLaneSnapshot([5]);
        snapT0.datastreams[0].phenomenonTime = ["2026-01-01T00:00:00Z", "2026-12-10T21:00:00Z"];
        snapT0.datastreams[0].resultTime = ["2026-01-01T00:00:00Z", "2026-12-10T21:00:00Z"];
        snapT0.datastreams[0].runTimes = [["2026-01-01T00:00:00Z", "2026-12-10T21:00:00Z"]];
        snapT0.controlStreams[0].issueTime = ["2026-12-10T20:00:00Z", "2026-12-10T21:00:00Z"];
        snapT0.controlStreams[0].executionTime = ["2026-12-10T20:00:00Z", "2026-12-10T21:00:00Z"];

        const snapT1 = structuredClone(snapT0);
        snapT1.datastreams[0].phenomenonTime = ["2026-01-01T00:00:00Z", "2026-12-10T21:00:03Z"];
        snapT1.datastreams[0].resultTime = ["2026-01-01T00:00:00Z", "2026-12-10T21:00:03Z"];
        snapT1.datastreams[0].runTimes = [["2026-01-01T00:00:00Z", "2026-12-10T21:00:03Z"]];
        snapT1.controlStreams[0].issueTime = ["2026-12-10T20:00:00Z", "2026-12-10T21:00:03Z"];
        snapT1.controlStreams[0].executionTime = ["2026-12-10T20:00:00Z", "2026-12-10T21:00:03Z"];

        const fp0 = computeDiscoverySnapshotFingerprint(snapT0);
        const fp1 = computeDiscoverySnapshotFingerprint(snapT1);
        expect(fp1).to.equal(fp0);

        const node = new Node({
            id: "node-live-ticks",
            name: "Site Alpha",
            customNameSet: true,
            address: "node-live.example",
            port: 8443,
            authenticationMode: "session",
            isDefaultNode: true,
        });
        const existingLaneMap = node.hydrateLaneDiscoverySnapshot(snapT0, null);
        const lane05 = existingLaneMap.get("Lane05")!;
        const resetSpy = cy.spy(lane05, "resetDatasources");

        let serverSnap = snapT1;
        stubNodeLiveDiscoveryApis(node, () => serverSnap);

        const unchanged = await revalidateDiscoveredLanes(
            [node],
            existingLaneMap,
            null,
            new Map([["node-live-ticks", fp0]]),
            new Set(["node-live-ticks"]),
            {authIdentity: "operator1|"},
        );
        expect(unchanged.changed).to.equal(false);
        expect(unchanged.replacedEntries).to.have.length(0);
        expect(resetSpy).not.to.have.been.called;

        // Genuine structural metadata change still invalidates the fingerprint.
        serverSnap = structuredClone(snapT1);
        serverSnap.datastreams[0].name = "Gamma Lane05 Renamed";
        expect(computeDiscoverySnapshotFingerprint(serverSnap)).to.not.equal(fp0);
        const changed = await revalidateDiscoveredLanes(
            [node],
            existingLaneMap,
            null,
            new Map([["node-live-ticks", fp0]]),
            new Set(["node-live-ticks"]),
            {authIdentity: "operator1|"},
        );
        expect(changed.changed).to.equal(true);
        expect(changed.replacedEntries).to.have.length(1);
    });

    it("re-binds LaneViewPage live chart and status datasources after SWR LaneMapEntry replacement", () => {
        cy.intercept("GET", "**/observations*", {statusCode: 200, body: {items: []}});
        cy.intercept("GET", "**/observations/count*", {statusCode: 200, body: {count: 0}});
        cy.intercept("GET", "**/webrelay/**", {statusCode: 200, body: {isAdmin: false, lanes: []}});
        cy.intercept("GET", "**/diagnostics/**", {statusCode: 200, body: {indicators: [], lanes: []}});

        const buildChartLaneEntry = (generation: string) => {
            const gammaSource = new MockRealtimeSource(`ds-gamma-5-${generation}`);
            const neutronSource = new MockRealtimeSource(`ds-neutron-5-${generation}`);
            const thresholdSource = new MockRealtimeSource(`ds-threshold-5-${generation}`);
            (gammaSource as any).id = `rt-gamma-${generation}`;
            (neutronSource as any).id = `rt-neutron-${generation}`;
            (thresholdSource as any).id = `rt-threshold-${generation}`;
            const lane: any = {
                laneName: "Lane05",
                isRS350Backpack: false,
                laneSystem: {properties: {id: "sys-lane-5", properties: {uid: "urn:osh:system:lane:lane5", name: "Lane05"}}},
                parentNode: {
                    id: "node-local",
                    name: "Local Node",
                    getConnectedSystemsEndpoint: () => "/sensorhub/api",
                    getBasicAuthHeader: () => ({}),
                    getObservationsApi: () => ({
                        searchObservations: async () => ({
                            hasNext: () => false,
                            nextPage: async () => [],
                            fetchData: async () => [],
                        }),
                    }),
                },
                systems: [{properties: {id: "sys-rpm-5", properties: {uid: "urn:osh:rpm:lane5"}}}],
                datastreams: [
                    {
                        properties: {
                            id: `ds-gamma-5-${generation}`,
                            "system@id": "sys-rpm-5",
                            observedProperties: [{definition: ALARM_DEF}, {definition: GAMMA_COUNT_DEF}],
                        },
                    },
                    {
                        properties: {
                            id: `ds-neutron-5-${generation}`,
                            "system@id": "sys-rpm-5",
                            observedProperties: [{definition: ALARM_DEF}, {definition: NEUTRON_COUNT_DEF}],
                        },
                    },
                    {
                        properties: {
                            id: `ds-threshold-5-${generation}`,
                            "system@id": "sys-rpm-5",
                            observedProperties: [{definition: THRESHOLD_DEF}],
                        },
                    },
                ],
                controlStreams: [],
                datasourcesRealtime: [gammaSource, neutronSource, thresholdSource],
                resetDatasources: cy.stub().callsFake(() => {
                    gammaSource.disconnect();
                    neutronSource.disconnect();
                    thresholdSource.disconnect();
                }),
                findDataStreamByObsProperty(obsProperty: string) {
                    return this.datastreams.find((ds: any) =>
                        ds.properties.observedProperties.some((p: any) => p.definition === obsProperty),
                    );
                },
                lookupSystemIdFromDataStreamId: () => "sys-rpm-5",
            };
            return {lane, gammaSource, neutronSource, thresholdSource};
        };

        const v1 = buildChartLaneEntry("v1");
        const v2 = buildChartLaneEntry("v2");
        const initialMap = new Map<string, any>([["Lane05", v1.lane]]);

        const store = configureStore({
            reducer: {
                oshSlice: oshReducer,
                laneSlice: laneReducer,
                laneView: laneViewReducer,
                eventLogSlice: eventLogReducer,
                eventPreview: eventPreviewReducer,
                eventDetails: eventDetailsReducer,
                oscarClient: oscarClientReducer,
            },
            middleware: (getDefault) => getDefault({serializableCheck: false, immutableCheck: false}),
        });
        store.dispatch(setCurrentLane("Lane05"));
        store.dispatch(setLaneMap(new Map(initialMap)));

        function SwrLaneViewHarness() {
            const laneMapRef = React.useRef<Map<string, any>>(initialMap);
            const [laneMapRevision, setLaneMapRevision] = React.useState(0);
            const [readyLaneNames, setReadyLaneNames] = React.useState<Set<string>>(() => new Set(["Lane05"]));

            return (
                <DataSourceContext.Provider
                    value={{
                        laneMapRef,
                        laneMapRevision,
                        laneMapReady: true,
                        readyLaneNames,
                        activeViewKey: null,
                        viewError: null,
                        availableViews: [],
                        totalCatalogLaneCount: 1,
                        refreshOperationalViews: async () => {},
                        setActiveView: () => {},
                        scopedHref: (path: string) => path,
                        currentSession: null,
                        refreshSession: async () => {},
                    } as any}
                >
                    <div style={{position: "relative", zIndex: 10, marginBottom: 24}}>
                        <button
                            data-testid="bump-unrelated-revision"
                            onClick={() => {
                                const sameEntryMap = new Map<string, any>([["Lane05", v1.lane]]);
                                laneMapRef.current = sameEntryMap;
                                setLaneMapRevision((rev) => rev + 1);
                                store.dispatch(setLaneMap(sameEntryMap));
                            }}
                        >
                            Bump Unrelated
                        </button>
                        <button
                            data-testid="trigger-swr-replace"
                            onClick={() => {
                                v1.lane.resetDatasources();
                                const nextMap = new Map<string, any>([["Lane05", v2.lane]]);
                                laneMapRef.current = nextMap;
                                setLaneMapRevision((rev) => rev + 1);
                                setReadyLaneNames(new Set(nextMap.keys()));
                                store.dispatch(setLaneMap(nextMap));
                            }}
                        >
                            Trigger SWR Replace
                        </button>
                    </div>
                    <LaneViewPage />
                </DataSourceContext.Provider>
            );
        }

        cy.mount(
            <AppRouterContext.Provider value={createMockRouter()}>
                <Provider store={store as any}>
                    <ThemeProvider theme={getTheme("light")}>
                        <LanguageProvider>
                            <SwrLaneViewHarness />
                        </LanguageProvider>
                    </ThemeProvider>
                </Provider>
            </AppRouterContext.Provider>,
        );

        // Initial bind attaches v1 datasources.
        cy.wrap(null).should(() => {
            expect(v1.gammaSource.connectStub).to.have.been.called;
            expect(v1.neutronSource.connectStub).to.have.been.called;
            expect(v2.gammaSource.connectStub).not.to.have.been.called;
        });

        // Unrelated revision bump with identical LaneMapEntry reference must not tear down v1 streams.
        cy.get('[data-testid="bump-unrelated-revision"]').click();
        cy.wrap(null).should(() => {
            expect(v1.gammaSource.disconnectStub).not.to.have.been.called;
            expect(v2.gammaSource.connectStub).not.to.have.been.called;
        });

        // Genuine SWR replacement calls resetDatasources() on v1 and immediately binds v2 charts/status.
        cy.get('[data-testid="trigger-swr-replace"]').click();
        cy.wrap(null).should(() => {
            expect(v1.lane.resetDatasources).to.have.been.calledOnce;
            expect(v2.gammaSource.connectStub).to.have.been.called;
            expect(v2.neutronSource.connectStub).to.have.been.called;
            expect(v2.thresholdSource.connectStub).to.have.been.called;
        });
    });
});

describe("WAN cellular performance: /lane-view active lane priority & background deferral", () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        localStorage.setItem("language", "en");
        LaneStreamRegistry.releaseAll();
    });

    afterEach(() => {
        LaneStreamRegistry.releaseAll();
    });

    it("resolves /lane-view priority target from URL query and Redux fallback", () => {
        expect(isLaneViewPathname("/lane-view")).to.equal(true);
        expect(isLaneViewPathname("/lane-view/")).to.equal(true);
        expect(isLaneViewPathname("/")).to.equal(false);
        expect(isLaneViewPathname("/map/")).to.equal(false);

        expect(resolveActiveLaneViewTarget("/lane-view/", "?name=Lane05", "Lane01")).to.deep.equal({
            isLaneView: true,
            priorityLane: "Lane05",
        });
        expect(resolveActiveLaneViewTarget("/lane-view/", "", "Lane02")).to.deep.equal({
            isLaneView: true,
            priorityLane: "Lane02",
        });
        expect(resolveActiveLaneViewTarget("/", "?name=Lane05", "Lane02")).to.deep.equal({
            isLaneView: false,
            priorityLane: null,
        });
    });

    it("connects the active /lane-view lane immediately in GlobalAlarmStreamMonitor and defers non-selected lanes cleanly", () => {
        expect(BACKGROUND_LANE_STREAM_DEFER_MS).to.equal(2_000);
        cy.clock();

        const lane01 = createMockLaneEntry("Lane01", "lane1");
        const lane02 = createMockLaneEntry("Lane02", "lane2");
        const lane05 = createMockLaneEntry("Lane05", "lane5");
        const lane08 = createMockLaneEntry("Lane08", "lane8");

        const store = configureStore({
            reducer: {
                laneSlice: laneReducer,
                laneView: laneViewReducer,
                eventLogSlice: eventLogReducer,
            },
            middleware: (getDefault) => getDefault({serializableCheck: false, immutableCheck: false}),
        });
        store.dispatch(setLaneMap(new Map([
            ["Lane01", lane01.lane],
            ["Lane02", lane02.lane],
            ["Lane05", lane05.lane],
            ["Lane08", lane08.lane],
        ])));

        function RouteHarness() {
            const [route, setRoute] = React.useState({pathname: "/lane-view/", search: "?name=Lane05"});
            return (
                <div>
                    <GlobalAlarmStreamMonitor pathname={route.pathname} search={route.search} />
                    <button
                        data-testid="switch-to-lane02"
                        onClick={() => setRoute({pathname: "/lane-view/", search: "?name=Lane02"})}
                    >
                        Switch Lane02
                    </button>
                    <button
                        data-testid="go-dashboard"
                        onClick={() => setRoute({pathname: "/", search: ""})}
                    >
                        Go Dashboard
                    </button>
                </div>
            );
        }

        cy.mount(
            <Provider store={store as any}>
                <RouteHarness />
            </Provider>,
        );

        // Immediately on mount: ONLY Lane05 connects; background lanes do NOT connect yet.
        cy.wrap(null).should(() => {
            expect(lane05.gammaSource.connectStub).to.have.been.calledOnce;
            expect(lane05.occSource.connectStub).to.have.been.calledOnce;
            expect(lane01.gammaSource.connectStub).not.to.have.been.called;
            expect(lane02.gammaSource.connectStub).not.to.have.been.called;
            expect(lane08.gammaSource.connectStub).not.to.have.been.called;
        });

        // Switching to Lane02 before 2 s promotes Lane02 immediately while Lane01 & Lane08 stay deferred.
        cy.tick(500);
        cy.get('[data-testid="switch-to-lane02"]').click();
        cy.wrap(null).should(() => {
            expect(lane02.gammaSource.connectStub).to.have.been.calledOnce;
            expect(lane02.occSource.connectStub).to.have.been.calledOnce;
            expect(lane01.gammaSource.connectStub).not.to.have.been.called;
            expect(lane08.gammaSource.connectStub).not.to.have.been.called;
        });

        // Navigating away to Dashboard flushes remaining background lanes immediately.
        cy.get('[data-testid="go-dashboard"]').click();
        cy.wrap(null).should(() => {
            expect(lane01.gammaSource.connectStub).to.have.been.calledOnce;
            expect(lane08.gammaSource.connectStub).to.have.been.calledOnce;
        });
    });

    it("cancels deferred background lane connections cleanly when GlobalAlarmStreamMonitor unmounts before the deferral expires", () => {
        cy.clock();
        const lane01 = createMockLaneEntry("Lane01", "lane1");
        const lane05 = createMockLaneEntry("Lane05", "lane5");

        const store = configureStore({
            reducer: {
                laneSlice: laneReducer,
                laneView: laneViewReducer,
                eventLogSlice: eventLogReducer,
            },
            middleware: (getDefault) => getDefault({serializableCheck: false, immutableCheck: false}),
        });
        store.dispatch(setLaneMap(new Map([
            ["Lane01", lane01.lane],
            ["Lane05", lane05.lane],
        ])));

        cy.mount(
            <Provider store={store as any}>
                <GlobalAlarmStreamMonitor pathname="/lane-view/" search="?name=Lane05" />
            </Provider>,
        );

        cy.wrap(null).should(() => {
            expect(lane05.gammaSource.connectStub).to.have.been.calledOnce;
            expect(lane01.gammaSource.connectStub).not.to.have.been.called;
        });

        // Unmount before 2,000 ms -> timer must be canceled cleanly so Lane01 never connects.
        cy.tick(1_000);
        cy.mount(<div>Unmounted</div>);
        cy.tick(5_000).then(() => {
            expect(lane01.gammaSource.connectStub).not.to.have.been.called;
            expect(lane05.gammaSource.disconnectStub).to.have.been.calledOnce;
        });
    });

    it("connects deferred background lanes automatically after BACKGROUND_LANE_STREAM_DEFER_MS on /lane-view", () => {
        cy.clock();
        const lane01 = createMockLaneEntry("Lane01", "lane1");
        const lane05 = createMockLaneEntry("Lane05", "lane5");

        const store = configureStore({
            reducer: {
                laneSlice: laneReducer,
                laneView: laneViewReducer,
                eventLogSlice: eventLogReducer,
            },
            middleware: (getDefault) => getDefault({serializableCheck: false, immutableCheck: false}),
        });
        store.dispatch(setLaneMap(new Map([
            ["Lane01", lane01.lane],
            ["Lane05", lane05.lane],
        ])));

        cy.mount(
            <Provider store={store as any}>
                <GlobalAlarmStreamMonitor pathname="/lane-view/" search="?name=Lane05" />
            </Provider>,
        );

        cy.wrap(null).should(() => {
            expect(lane05.gammaSource.connectStub).to.have.been.calledOnce;
            expect(lane01.gammaSource.connectStub).not.to.have.been.called;
        });

        cy.tick(BACKGROUND_LANE_STREAM_DEFER_MS - 1).then(() => {
            expect(lane01.gammaSource.connectStub).not.to.have.been.called;
        });
        // Advance past the 2,000 ms deferral + requestIdleCallback (500 ms max timeout).
        cy.tick(501);
        cy.wrap(null).should(() => {
            expect(lane01.gammaSource.connectStub).to.have.been.calledOnce;
            expect(lane01.occSource.connectStub).to.have.been.calledOnce;
        });
    });

    it("supports priority lane immediacy and cancellable background deferral in LaneStreamRegistry", () => {
        cy.clock();
        const lane01 = createMockLaneEntry("Lane01", "lane1");
        const lane05 = createMockLaneEntry("Lane05", "lane5");
        const laneMap = new Map<string, any>([
            ["Lane01", lane01.lane],
            ["Lane05", lane05.lane],
        ]);

        cy.then(() => {
            LaneStreamRegistry.acquire(
                "lane-view-bundle",
                laneMap,
                ["Lane01", "Lane05"],
                ["gammaRT"],
                () => {},
                {priorityLaneIds: ["Lane05"], deferBackgroundMs: 2_000},
            );
        });

        cy.wrap(null).should(() => {
            expect(lane05.gammaSource.connectStub).to.have.been.calledOnce;
            expect(lane01.gammaSource.connectStub).not.to.have.been.called;
        });

        // Release before timeout cancels deferred Lane01 connection.
        cy.tick(1_000).then(() => {
            LaneStreamRegistry.release("lane-view-bundle");
        });
        cy.tick(3_000);
        cy.wrap(null).should(() => {
            expect(lane01.gammaSource.connectStub).not.to.have.been.called;
            expect(lane05.gammaSource.disconnectStub).to.have.been.calledOnce;
        });
    });

    it("subscribes EventTable in lanelog mode only to currentLane instead of all lanes", () => {
        cy.intercept("GET", "**/observations*", {statusCode: 200, body: {items: []}});
        cy.intercept("GET", "**/observations/count*", {statusCode: 200, body: {count: 0}});

        const lane01 = createMockLaneEntry("Lane01", "lane1");
        const lane05 = createMockLaneEntry("Lane05", "lane5");
        const laneMap = new Map<string, any>([
            ["Lane01", lane01.lane],
            ["Lane05", lane05.lane],
        ]);

        const store = configureStore({
            reducer: {
                oshSlice: oshReducer,
                laneSlice: laneReducer,
                laneView: laneViewReducer,
                eventLogSlice: eventLogReducer,
                eventPreview: eventPreviewReducer,
                eventDetails: eventDetailsReducer,
                oscarClient: oscarClientReducer,
            },
            middleware: (getDefault) => getDefault({serializableCheck: false, immutableCheck: false}),
        });
        store.dispatch(setCurrentLane("Lane05"));

        cy.mount(
            <AppRouterContext.Provider value={createMockRouter()}>
                <Provider store={store as any}>
                    <ThemeProvider theme={getTheme("light")}>
                        <LanguageProvider>
                            <DataSourceContext.Provider
                                value={{
                                    laneMapRef: {current: laneMap},
                                    laneMapReady: true,
                                    readyLaneNames: new Set(["Lane01", "Lane05"]),
                                    activeViewKey: null,
                                    viewError: null,
                                    availableViews: [],
                                    totalCatalogLaneCount: 2,
                                    refreshOperationalViews: async () => {},
                                    setActiveView: () => {},
                                    scopedHref: (path: string) => path,
                                    currentSession: null,
                                    refreshSession: async () => {},
                                } as any}
                            >
                                <EventTable tableMode="lanelog" laneMap={laneMap} currentLane="Lane05" />
                            </DataSourceContext.Provider>
                        </LanguageProvider>
                    </ThemeProvider>
                </Provider>
            </AppRouterContext.Provider>,
        );

        cy.wrap(null).should(() => {
            expect(lane05.occSource.connectStub).to.have.been.calledOnce;
            expect(lane01.occSource.connectStub).not.to.have.been.called;
        });
    });
});
