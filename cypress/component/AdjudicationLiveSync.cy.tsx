import React from "react";
import {configureStore} from "@reduxjs/toolkit";
import {Provider} from "react-redux";
import {AppRouterContext} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {EventType} from "osh-js/source/core/event/EventType";
import {LanguageProvider} from "@/app/contexts/LanguageContext";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import EventTable from "@/app/_components/event-table/EventTable";
import {useAdjudicationSync, broadcastLocalAdjudication} from "@/app/_components/event-table/useAdjudicationSync";
import eventDataReducer, {
    attachLiveAlarmEvent,
    dismissAlarmBannerEvent,
} from "@/lib/state/EventDataSlice";
import oscarClientReducer from "@/lib/state/OSHSlice";
import eventPreviewReducer from "@/lib/state/EventPreviewSlice";
import {OCCUPANCY_PILLAR_DEF} from "@/lib/data/Constants";
import type {DashboardReadStateFetch} from "@/lib/data/oscar/DashboardAlarmReadState";
import {parseRetainedEventMedia, RETAINED_FRAME_POSITIONS} from "@/lib/media/RetainedMedia";
import type {INode} from "@/lib/data/osh/Node";

function SyncHarness({
    nodes,
    fetchImpl,
    onIds,
    onReconcile,
    pollIntervalMs = 1_000,
    scopedLaneNames,
    scopedLaneUids,
    isVisibleOccupancyObsId,
}: {
    nodes: INode[];
    fetchImpl?: typeof fetch;
    onIds: (ids: string[]) => void;
    onReconcile: () => void;
    pollIntervalMs?: number;
    scopedLaneNames?: ReadonlySet<string>;
    scopedLaneUids?: ReadonlySet<string>;
    isVisibleOccupancyObsId?: (obsId: string) => boolean;
}) {
    useAdjudicationSync({
        enabled: true,
        nodes,
        fetchImpl,
        pollIntervalMs,
        scopedLaneNames,
        scopedLaneUids,
        isVisibleOccupancyObsId,
        onAdjudicationsReceived: (ids) => onIds(Array.from(ids)),
        onFullReconcileNeeded: onReconcile,
    });
    return <div data-testid="sync-harness-mounted">ready</div>;
}

describe("OSCAR 4.5.11 Live Multi-Operator Adjudication Sync & Media Hold Resilience", () => {
    it("polls adjudication-events revision log, emits adjudicated obs IDs, and stops cleanly on 404 peers", () => {
        const receivedIds: string[][] = [];
        let reconcileCount = 0;
        let callIndex = 0;

        const fakeNode = {
            id: "node-1",
            name: "Local Node",
            address: "localhost",
            port: 8443,
            oshPathRoot: "/sensorhub",
            csAPIEndpoint: "/api",
            getDiagnosticsEndpoint: () => "https://localhost:8443/sensorhub/oscar/diagnostics",
            getBasicAuthHeader: () => ({Authorization: "Basic dGVzdDp0ZXN0"}),
        } as unknown as INode;

        const mockFetch = ((url: string) => {
            callIndex++;
            if (callIndex === 1) {
                expect(url).to.include("/sensorhub/oscar/diagnostics/adjudication-events?since=-1");
                return Promise.resolve(new Response(JSON.stringify({
                    revision: 5,
                    reset: false,
                    events: [],
                }), {status: 200, headers: {"Content-Type": "application/json"}}));
            }
            if (callIndex === 2) {
                expect(url).to.include("/sensorhub/oscar/diagnostics/adjudication-events?since=5");
                return Promise.resolve(new Response(JSON.stringify({
                    revision: 7,
                    reset: false,
                    events: [
                        {
                            revision: 6,
                            occupancyObsId: "obs-remote-1",
                            laneUid: "urn:osh:sensor:rpm:lane1",
                            laneName: "Lane1",
                            adjudicationCode: 1,
                            adjudicatedAt: "2026-12-16T15:00:00Z",
                        },
                        {
                            revision: 7,
                            occupancyObsId: "obs-eml-2",
                            laneUid: "urn:osh:sensor:rpm:lane2",
                            laneName: "Lane2",
                            adjudicationCode: 9999,
                            adjudicatedAt: "2026-12-16T15:00:01Z",
                        },
                    ],
                }), {status: 200, headers: {"Content-Type": "application/json"}}));
            }
            return Promise.resolve(new Response("", {status: 404}));
        }) as unknown as typeof fetch;

        cy.mount(
            <SyncHarness
                nodes={[fakeNode]}
                fetchImpl={mockFetch}
                pollIntervalMs={1_000}
                onIds={(ids) => receivedIds.push(ids)}
                onReconcile={() => { reconcileCount++; }}
            />,
        );

        cy.get('[data-testid="sync-harness-mounted"]').should("exist");
        cy.wrap(null).should(() => {
            expect(receivedIds.length).to.be.greaterThan(0);
            expect(receivedIds[0]).to.deep.equal(["obs-remote-1", "obs-eml-2"]);
            expect(reconcileCount).to.be.greaterThan(0);
        });
    });

    it("propagates same-origin cross-tab adjudication broadcasts immediately via BroadcastChannel", () => {
        const receivedIds: string[][] = [];
        let reconcileCount = 0;

        cy.mount(
            <SyncHarness
                nodes={[]}
                onIds={(ids) => receivedIds.push(ids)}
                onReconcile={() => { reconcileCount++; }}
            />,
        );

        cy.get('[data-testid="sync-harness-mounted"]').then(() => {
            broadcastLocalAdjudication("obs-cross-tab-42");
        });

        cy.wrap(null).should(() => {
            expect(receivedIds.flat()).to.include("obs-cross-tab-42");
            expect(reconcileCount).to.be.greaterThan(0);
        });
    });

    it("dismissAlarmBannerEvent clears pills matched by occupancyObsId as well as pill id", () => {
        const initial = eventDataReducer(undefined, {type: "@@INIT"});
        const withAlarm = eventDataReducer(initial, attachLiveAlarmEvent({
            laneName: "Lane1",
            channel: "gamma",
            eventId: null,
            eventData: {occupancyObsId: "obs-gamma-777", id: 101} as any,
            nodeId: "node-1",
            timestamp: Date.now(),
        }));
        expect(Object.keys(withAlarm.recentAlarmBannerEvents)).to.have.length(1);

        const afterDismiss = eventDataReducer(withAlarm, dismissAlarmBannerEvent("obs-gamma-777"));
        expect(Object.keys(afterDismiss.recentAlarmBannerEvents)).to.have.length(0);
    });

    it("normalizes legacy retained-media manifests with hold.active=true and hold.placedAt=null to createdAt", () => {
        const sha = "a".repeat(64);
        const eventId = "0jnqr6sg3s";
        const basePath = `media/${eventId}/cam01`;
        const positions = RETAINED_FRAME_POSITIONS;
        const manifestAssets = positions.map((position, idx) => ({
            position,
            contentType: "image/jpeg",
            sha256: sha,
            bytes: 1024 + idx,
            width: 640,
            height: 360,
            sourceFrameOrdinal: idx,
            sourcePts: idx * 1_000_000,
            sourcePtsSeconds: idx,
            state: "PUBLISHED",
        }));

        const parsed = parseRetainedEventMedia({
            schemaVersion: 1,
            eventId,
            mediaSets: [
                {
                    manifestPath: `${basePath}/manifest.json`,
                    manifest: {
                        schemaVersion: 1,
                        mediaSetId: "legacy-hold-set",
                        eventId,
                        laneUid: "urn:osh:sensor:rpm:lane1",
                        cameraUid: "urn:osh:sensor:cam:lane1-0",
                        createdAt: "2019-06-15T12:00:00Z",
                        jpegQuality: 85,
                        lifecycleState: "HELD",
                        hold: {
                            active: true,
                            reason: "Active evidentiary retention hold",
                            placedAt: null,
                        },
                        source: {
                            objectKey: "2019/06/legacy.mp4",
                            sha256: sha,
                            bytes: 50_000,
                            codec: "h264",
                            durationMicros: 5_000_000,
                            rollbackDeleteAfter: "2019-06-22T12:00:00Z",
                            state: "DELETED",
                        },
                        assets: manifestAssets,
                    },
                    assets: manifestAssets.map((asset, idx) => ({
                        path: `${basePath}/frame-0${idx + 1}.jpg`,
                        asset,
                    })),
                },
            ],
        }, eventId);

        expect(parsed.mediaSets).to.have.length(1);
        expect(parsed.mediaSets[0].manifest.hold.active).to.equal(true);
        expect(parsed.mediaSets[0].manifest.hold.placedAt).to.equal("2019-06-15T12:00:00Z");
    });

    it("relays remote-adjudicated BroadcastChannel messages to background tabs in the same origin", () => {
        const receivedIds: string[][] = [];
        let reconcileCount = 0;
        const stubFetch = (() =>
            Promise.resolve(
                new Response(JSON.stringify({revision: 1, reset: false, events: []}), {
                    status: 200,
                    headers: {"Content-Type": "application/json"},
                }),
            )) as unknown as typeof fetch;

        cy.mount(
            <SyncHarness
                nodes={[]}
                onIds={(ids) => receivedIds.push(ids)}
                onReconcile={() => {
                    reconcileCount += 1;
                }}
                fetchImpl={stubFetch}
            />,
        );

        cy.get('[data-testid="sync-harness-mounted"]').should("be.visible").then(() => {
            const ch = new BroadcastChannel("oscar-adjudication-sync");
            ch.postMessage({type: "remote-adjudicated", occupancyObsIds: ["obs-relay-99", "obs-relay-100"]});
            ch.close();
        });

        cy.wrap(null).should(() => {
            expect(receivedIds.flat()).to.include("obs-relay-99");
            expect(receivedIds.flat()).to.include("obs-relay-100");
            expect(reconcileCount).to.be.greaterThan(0);
        });
    });

    it("ignores out-of-scope remote polls and BroadcastChannel events while triggering on in-scope lanes, fail-safe events, and resets", () => {
        const receivedIds: string[][] = [];
        let reconcileCount = 0;
        let callIndex = 0;

        const fakeNode = {
            id: "node-scoped-1",
            name: "Scoped Node",
            address: "localhost",
            port: 8443,
            oshPathRoot: "/sensorhub",
            csAPIEndpoint: "/api",
            getDiagnosticsEndpoint: () => "https://localhost:8443/sensorhub/oscar/diagnostics",
            getBasicAuthHeader: () => ({}),
        } as unknown as INode;

        const mockFetch = (() => {
            callIndex += 1;
            if (callIndex === 1) {
                return Promise.resolve(new Response(JSON.stringify({
                    revision: 10,
                    reset: false,
                    events: [],
                }), {status: 200, headers: {"Content-Type": "application/json"}}));
            }
            if (callIndex === 2) {
                // Out-of-scope lane only -> MUST NOT trigger callbacks or reconcile
                return Promise.resolve(new Response(JSON.stringify({
                    revision: 11,
                    reset: false,
                    events: [
                        {
                            revision: 11,
                            occupancyObsId: "obs-out-of-scope-99",
                            laneUid: "urn:osh:sensor:rpm:lane99",
                            laneName: "Lane99",
                            adjudicationCode: 1,
                            adjudicatedAt: "2026-12-21T10:00:00Z",
                        },
                    ],
                }), {status: 200, headers: {"Content-Type": "application/json"}}));
            }
            if (callIndex === 3) {
                // Mix of out-of-scope, in-scope by laneName, in-scope by laneUid, and fail-safe missing-scope event
                return Promise.resolve(new Response(JSON.stringify({
                    revision: 15,
                    reset: false,
                    events: [
                        {
                            revision: 12,
                            occupancyObsId: "obs-out-12",
                            laneUid: "urn:osh:sensor:rpm:lane88",
                            laneName: "Lane88",
                            adjudicationCode: 1,
                            adjudicatedAt: "2026-12-21T10:00:01Z",
                        },
                        {
                            revision: 13,
                            occupancyObsId: "obs-in-name-13",
                            laneUid: "urn:osh:sensor:rpm:other",
                            laneName: "Lane1",
                            adjudicationCode: 1,
                            adjudicatedAt: "2026-12-21T10:00:02Z",
                        },
                        {
                            revision: 14,
                            occupancyObsId: "obs-in-uid-14",
                            laneUid: "urn:osh:sensor:rpm:lane2",
                            laneName: "LaneTwoAlias",
                            adjudicationCode: 1,
                            adjudicatedAt: "2026-12-21T10:00:03Z",
                        },
                        {
                            revision: 15,
                            occupancyObsId: "obs-failsafe-15",
                            laneUid: "",
                            laneName: "",
                            adjudicationCode: 1,
                            adjudicatedAt: "2026-12-21T10:00:04Z",
                        },
                    ],
                }), {status: 200, headers: {"Content-Type": "application/json"}}));
            }
            return Promise.resolve(new Response(JSON.stringify({
                revision: 16,
                reset: true,
                events: [],
            }), {status: 200, headers: {"Content-Type": "application/json"}}));
        }) as unknown as typeof fetch;

        cy.mount(
            <SyncHarness
                nodes={[fakeNode]}
                fetchImpl={mockFetch}
                pollIntervalMs={1_000}
                scopedLaneNames={new Set(["Lane1"])}
                scopedLaneUids={new Set(["urn:osh:sensor:rpm:lane2"])}
                onIds={(ids) => receivedIds.push(ids)}
                onReconcile={() => {
                    reconcileCount += 1;
                }}
            />,
        );

        cy.get('[data-testid="sync-harness-mounted"]').should("exist").then(() => {
            // Out-of-scope cross-tab broadcast must be ignored
            broadcastLocalAdjudication("obs-bc-out-77", {
                laneName: "Lane99",
                laneUid: "urn:osh:sensor:rpm:lane99",
            });
        });

        // Poll 1 (baseline) + Poll 2 (out-of-scope only) must leave callbacks untouched
        cy.wrap(null).should(() => {
            expect(callIndex).to.be.at.least(2);
        }).then(() => {
            if (callIndex === 2) {
                expect(receivedIds).to.have.length(0);
                expect(reconcileCount).to.equal(0);
            }
        });

        // Poll 3 emits only in-scope + fail-safe IDs, and Poll 4 reset triggers reconcile
        cy.wrap(null).should(() => {
            const flat = receivedIds.flat();
            expect(flat).to.include("obs-in-name-13");
            expect(flat).to.include("obs-in-uid-14");
            expect(flat).to.include("obs-failsafe-15");
            expect(flat).to.not.include("obs-out-of-scope-99");
            expect(flat).to.not.include("obs-out-12");
            expect(flat).to.not.include("obs-bc-out-77");
            expect(reconcileCount).to.be.at.least(2);
        });
    });

    it("preserves a live MQTT Page-0 alarm racing with an in-flight empty fetchPage(0) and deduplicates when REST commits", () => {
        cy.viewport(1400, 900);
        const nowMs = Date.now();
        const startIso = new Date(nowMs - 4_000).toISOString();
        const endIso = new Date(nowMs).toISOString();

        let restCommitted = false;
        let pageSearchCallCount = 0;
        let resolveFirstPageFetch: ((rows: any[]) => void) | null = null;
        let resolveFirstCountFetch: ((res: Response) => void) | null = null;
        let liveDataHandler: ((msg: any) => void) | null = null;

        const committedObs = {
            id: "obs-live-durable-9001",
            properties: {
                id: "obs-live-durable-9001",
                "datastream@id": "ds-occ-live-race",
                "foi@id": "foi-ds-occ-live-race",
            },
            phenomenonTime: endIso,
            resultTime: endIso,
            result: {
                occupancyCount: "9001",
                startTime: startIso,
                endTime: endIso,
                maxGammaBackground: 100,
                maxGamma: 1850,
                maxNeutron: 1,
                gammaAlarm: true,
                neutronAlarm: false,
                adjudicatedIds: [],
                videoPaths: [],
            },
        };

        cy.window().then(win => {
            const origFetch = win.fetch.bind(win);
            cy.stub(win, "fetch").callsFake((input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                if (url.includes("/observations/count?")) {
                    if (!restCommitted && !resolveFirstCountFetch) {
                        return new Promise<Response>(resolve => {
                            resolveFirstCountFetch = resolve;
                        });
                    }
                    return Promise.resolve(
                        new Response(JSON.stringify({count: restCommitted ? 1 : 0}), {
                            status: 200,
                            headers: {"Content-Type": "application/json"},
                        }),
                    );
                }
                if (url.includes("/diagnostics/adjudication-events")) {
                    return Promise.resolve(
                        new Response(JSON.stringify({revision: 1, reset: false, events: []}), {
                            status: 200,
                            headers: {"Content-Type": "application/json"},
                        }),
                    );
                }
                return origFetch(input, init);
            });
        });

        const mockReadStateFetch: DashboardReadStateFetch = async () =>
            new Response(
                JSON.stringify({
                    schemaVersion: 1,
                    revision: 1,
                    updatedAt: new Date().toISOString(),
                    lanes: {},
                }),
                {status: 200, headers: {ETag: '"rev-1"', "Content-Type": "application/json"}},
            );

        const fakeNode: any = {
            id: "node-race-1",
            name: "Port Race",
            address: "127.0.0.1",
            port: 8282,
            isDefaultNode: true,
            oshPathRoot: "/sensorhub",
            bucketsEndpoint: "/buckets",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getDiagnosticsEndpoint: () => "https://node.example/sensorhub/oscar/diagnostics",
            getBasicAuthHeader: () => ({}),
            fetchNodeControlStreams: async () => [],
            fetchDataStreamWithObservedProperty: async () => undefined,
            getObservationsApi: async () => ({
                searchObservations: async (obsFilter: any) => {
                    const filterStr = decodeURIComponent(obsFilter?.props?.filter ?? "");
                    const isGammaBucket = filterStr.includes("gammaAlarm=true AND neutronAlarm=false");
                    if (!restCommitted) {
                        if (isGammaBucket && pageSearchCallCount === 0) {
                            pageSearchCallCount += 1;
                            return {
                                fetchData: () => new Promise<any[]>(resolve => {
                                    resolveFirstPageFetch = resolve;
                                }),
                            };
                        }
                        return {fetchData: async () => []};
                    }
                    return {
                        fetchData: async () => (isGammaBucket ? [committedObs] : []),
                    };
                },
            }),
        };

        const mockRealtimeSource: any = {
            properties: {
                resource: "/datastreams/ds-occ-live-race/observations",
            },
            eventSubscriptionMap: {} as Record<string, Array<(msg: any) => void>>,
            subscribe: (handler: (msg: any) => void, types: string[] = [EventType.DATA]) => {
                for (const type of types) {
                    if (!mockRealtimeSource.eventSubscriptionMap[type]) {
                        mockRealtimeSource.eventSubscriptionMap[type] = [];
                    }
                    mockRealtimeSource.eventSubscriptionMap[type].push(handler);
                }
                liveDataHandler = handler;
            },
            connect: async () => {},
            disconnect: async () => {},
        };

        const occupancyStream = {
            properties: {
                id: "ds-occ-live-race",
                "system@id": "sys-Lane1",
                observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
            },
        };

        const laneMap = new Map<string, any>([
            [
                "Lane1",
                {
                    laneName: "Lane1",
                    laneSystem: {properties: {properties: {uid: "urn:osh:sensor:rpm:lane1"}}},
                    parentNode: fakeNode,
                    isRS350Backpack: false,
                    datastreams: [occupancyStream],
                    datasourcesRealtime: [mockRealtimeSource],
                    controlStreams: [],
                    datastreamSourceMap: new Map(),
                    findDataStreamByObsProperty: (def: string) => (def === OCCUPANCY_PILLAR_DEF ? occupancyStream : null),
                    lookupSystemIdFromDataStreamId: () => "sys-Lane1",
                },
            ],
        ]);

        const store = configureStore({
            reducer: {
                eventLogSlice: eventDataReducer,
                oscarClientSlice: oscarClientReducer,
                eventPreview: eventPreviewReducer,
            },
            middleware: getDefault => getDefault({serializableCheck: false}),
        });

        const mockRouter: any = {
            push: cy.stub(),
            replace: cy.stub(),
            prefetch: cy.stub(),
            back: cy.stub(),
            forward: cy.stub(),
            refresh: cy.stub(),
        };

        cy.mount(
            <AppRouterContext.Provider value={mockRouter}>
                <Provider store={store}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                laneMapRef: {current: laneMap},
                                laneMapReady: true,
                                readyLaneNames: new Set(["Lane1"]),
                                activeViewKey: "view-lane1",
                                viewError: null,
                                scopedHref: (href: string) => href,
                            } as any}
                        >
                            <EventTable
                                tableMode="alarmtable"
                                laneMap={laneMap}
                                readStateFetch={mockReadStateFetch}
                            />
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </Provider>
            </AppRouterContext.Provider>,
        );

        // Wait until initial Page-0 fetch + count are in-flight and realtime handler is subscribed
        cy.wrap(null).should(() => {
            expect(resolveFirstPageFetch).to.be.a("function");
            expect(resolveFirstCountFetch).to.be.a("function");
            expect(liveDataHandler).to.be.a("function");
        }).then(() => {
            // Fire a live MQTT alarm (no occupancyObsId yet) while Page-0 REST fetch is still in-flight
            liveDataHandler!({
                values: [
                    {
                        data: {
                            occupancyCount: "9001",
                            startTime: startIso,
                            endTime: endIso,
                            maxGammaBackground: 100,
                            maxGamma: 1850,
                            maxNeutron: 1,
                            gammaAlarm: true,
                            neutronAlarm: false,
                            adjudicatedIds: [],
                            videoPaths: [],
                        },
                    },
                ],
            });
        });

        // Live alarm renders immediately
        cy.get(".MuiDataGrid-row").should("have.length", 1);
        cy.contains(".MuiDataGrid-row", "9001").should("exist");

        // Now resolve the stale in-flight Page-0 REST query with [] and count with 0
        cy.then(() => {
            resolveFirstPageFetch!([]);
            resolveFirstCountFetch!(
                new Response(JSON.stringify({count: 0}), {
                    status: 200,
                    headers: {"Content-Type": "application/json"},
                }),
            );
        });

        // Live Page-0 alarm MUST remain in the DOM and rowCount must remain floored >= 1
        cy.get(".MuiDataGrid-row").should("have.length", 1);
        cy.contains(".MuiDataGrid-row", "9001").should("exist");
        cy.get(".MuiTablePagination-displayedRows").should("contain.text", "1–1 of 1");

        // Server now commits the observation with durable occupancyObsId; trigger an in-scope Page-0 reconcile
        cy.then(() => {
            restCommitted = true;
            broadcastLocalAdjudication("obs-other-lane1-reconcile", {
                laneName: "Lane1",
                laneUid: "urn:osh:sensor:rpm:lane1",
            });
        });

        // Wait for debounced reconcile (350ms) and assert zero duplicate rows + durable REST row won
        cy.wait(500);
        cy.get(".MuiDataGrid-row").should("have.length", 1);
        cy.contains(".MuiDataGrid-row", "9001").click();
        cy.wrap(null).should(() => {
            const selected = store.getState().eventLogSlice.selectedEvent;
            expect(selected?.occupancyObsId).to.equal("obs-live-durable-9001");
        });
    });

    it("ORNL/oscar#338: recovers a missed alarm committed after initial Page-0 fetch via one-shot silent probe with zero extra /observations/count calls", () => {
        const now = Date.now();
        const startIso = new Date(now - 3_000).toISOString();
        const endIso = new Date(now - 1_500).toISOString();
        let restCommitted = false;
        let totalCountCalls = 0;
        let combinedProbeCalls = 0;

        const committedNeutronObs = {
            id: "obs-missed-neutron-1046",
            properties: {
                id: "obs-missed-neutron-1046",
                "datastream@id": "ds-occ-338",
                "foi@id": "foi-ds-occ-338",
            },
            phenomenonTime: endIso,
            resultTime: endIso,
            result: {
                occupancyCount: "1046",
                startTime: startIso,
                endTime: endIso,
                maxGammaBackground: 95,
                maxGamma: 110,
                maxNeutron: 14,
                gammaAlarm: false,
                neutronAlarm: true,
                adjudicatedIds: [],
                videoPaths: [],
            },
        };

        cy.window().then(win => {
            const origFetch = win.fetch.bind(win);
            cy.stub(win, "fetch").callsFake((input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                if (url.includes("/observations/count?")) {
                    totalCountCalls += 1;
                    return Promise.resolve(
                        new Response(JSON.stringify({count: 0}), {
                            status: 200,
                            headers: {"Content-Type": "application/json"},
                        }),
                    );
                }
                if (url.includes("/diagnostics/adjudication-events")) {
                    return Promise.resolve(
                        new Response(JSON.stringify({revision: 1, reset: false, events: []}), {
                            status: 200,
                            headers: {"Content-Type": "application/json"},
                        }),
                    );
                }
                return origFetch(input, init);
            });
        });

        const mockReadStateFetch: DashboardReadStateFetch = async () =>
            new Response(
                JSON.stringify({
                    schemaVersion: 1,
                    revision: 1,
                    updatedAt: new Date().toISOString(),
                    lanes: {},
                }),
                {status: 200, headers: {ETag: '"rev-338-1"', "Content-Type": "application/json"}},
            );

        const fakeNode: any = {
            id: "node-338-1",
            name: "Port 338",
            address: "127.0.0.1",
            port: 8282,
            isDefaultNode: true,
            oshPathRoot: "/sensorhub",
            bucketsEndpoint: "/buckets",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getDiagnosticsEndpoint: () => "https://node.example/sensorhub/oscar/diagnostics",
            getBasicAuthHeader: () => ({}),
            fetchNodeControlStreams: async () => [],
            fetchDataStreamWithObservedProperty: async () => undefined,
            getObservationsApi: async () => ({
                searchObservations: async (obsFilter: any) => {
                    const filterStr = decodeURIComponent(obsFilter?.props?.filter ?? "");
                    const isPriorityBucket =
                        filterStr.includes("gammaAlarm=true AND neutronAlarm=true")
                        || filterStr.includes("gammaAlarm=false AND neutronAlarm=true")
                        || filterStr.includes("gammaAlarm=true AND neutronAlarm=false");
                    const isCombinedAlarmPlan =
                        !isPriorityBucket
                        && filterStr.includes("gammaAlarm=true")
                        && filterStr.includes("neutronAlarm=true")
                        && filterStr.includes("OR");
                    if (isCombinedAlarmPlan) {
                        combinedProbeCalls += 1;
                    }
                    return {
                        fetchData: async () => (restCommitted && isCombinedAlarmPlan ? [committedNeutronObs] : []),
                    };
                },
            }),
        };

        const mockRealtimeSource: any = {
            properties: {resource: "/datastreams/ds-occ-338/observations"},
            eventSubscriptionMap: {} as Record<string, Array<(msg: any) => void>>,
            subscribe: (handler: (msg: any) => void, types: string[] = [EventType.DATA]) => {
                for (const type of types) {
                    if (!mockRealtimeSource.eventSubscriptionMap[type]) {
                        mockRealtimeSource.eventSubscriptionMap[type] = [];
                    }
                    mockRealtimeSource.eventSubscriptionMap[type].push(handler);
                }
            },
            connect: async () => {},
            disconnect: async () => {},
        };

        const occupancyStream = {
            properties: {
                id: "ds-occ-338",
                "system@id": "sys-Lane46",
                observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
            },
        };

        const laneMap = new Map<string, any>([
            [
                "Lane46",
                {
                    laneName: "Lane46",
                    laneSystem: {properties: {properties: {uid: "urn:osh:sensor:rpm:lane46"}}},
                    parentNode: fakeNode,
                    isRS350Backpack: false,
                    datastreams: [occupancyStream],
                    datasourcesRealtime: [mockRealtimeSource],
                    controlStreams: [],
                    datastreamSourceMap: new Map(),
                    findDataStreamByObsProperty: (def: string) => (def === OCCUPANCY_PILLAR_DEF ? occupancyStream : null),
                    lookupSystemIdFromDataStreamId: () => "sys-Lane46",
                },
            ],
        ]);

        const store = configureStore({
            reducer: {
                eventLogSlice: eventDataReducer,
                oscarClientSlice: oscarClientReducer,
                eventPreview: eventPreviewReducer,
            },
            middleware: getDefault => getDefault({serializableCheck: false}),
        });

        const mockRouter: any = {
            push: cy.stub(),
            replace: cy.stub(),
            prefetch: cy.stub(),
            back: cy.stub(),
            forward: cy.stub(),
            refresh: cy.stub(),
        };

        cy.mount(
            <AppRouterContext.Provider value={mockRouter}>
                <Provider store={store}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                laneMapRef: {current: laneMap},
                                laneMapReady: true,
                                readyLaneNames: new Set(["Lane46"]),
                                activeViewKey: "exit",
                                viewError: null,
                                scopedHref: (href: string) => href,
                            } as any}
                        >
                            <EventTable
                                tableMode="alarmtable"
                                laneMap={laneMap}
                                readStateFetch={mockReadStateFetch}
                            />
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </Provider>
            </AppRouterContext.Provider>,
        );

        // Wait for initial Page-0 load + initial bucket-count prewarm to settle while alarm is buffered in PostGIS
        cy.get(".MuiDataGrid-overlay").should("exist");
        cy.wrap(null).should(() => {
            expect(totalCountCalls).to.be.greaterThan(0);
        });
        cy.wait(300);
        let countCallsAfterInitialLoad = 0;
        cy.then(() => {
            countCallsAfterInitialLoad = totalCountCalls;
            // PostGIS commits the Neutron alarm before the 1500ms catch-up probe; NO MQTT arrives on this view-switched tab
            restCommitted = true;
        });

        // One-shot post-hydration catch-up surfaces the alarm cleanly with 0 extra /observations/count calls
        cy.get(".MuiDataGrid-row", {timeout: 5000}).should("have.length", 1);
        cy.contains(".MuiDataGrid-row", "1046").should("exist");
        cy.get(".MuiTablePagination-displayedRows").should("contain.text", "1–1 of 1");
        cy.then(() => {
            expect(combinedProbeCalls).to.equal(1);
            expect(totalCountCalls).to.equal(countCallsAfterInitialLoad);
        });

        // Verify strictly one-shot: no repeat polling fires afterward
        cy.wait(1800);
        cy.then(() => {
            expect(combinedProbeCalls).to.equal(1);
            expect(totalCountCalls).to.equal(countCallsAfterInitialLoad);
        });
    });

    it("ORNL/oscar#338: does not double-count lower-priority Page-1+ alarms during one-shot catch-up", () => {
        const now = Date.now();
        let combinedProbeCalls = 0;
        let totalCountCalls = 0;

        // 15 Neutron alarms already fill Page 0; 1 recent Gamma alarm belongs on Page 1+
        const pageZeroNeutronRows = Array.from({length: 15}, (_, idx) => {
            const t = new Date(now - (idx + 2) * 1000).toISOString();
            return {
                id: `obs-neutron-${idx + 1}`,
                properties: {
                    id: `obs-neutron-${idx + 1}`,
                    "datastream@id": "ds-occ-338-p1",
                    "foi@id": "foi-ds-occ-338-p1",
                },
                phenomenonTime: t,
                resultTime: t,
                result: {
                    occupancyCount: String(2000 + idx),
                    startTime: t,
                    endTime: t,
                    maxGammaBackground: 90,
                    maxGamma: 100,
                    maxNeutron: 12,
                    gammaAlarm: false,
                    neutronAlarm: true,
                    adjudicatedIds: [],
                    videoPaths: [],
                },
            };
        });
        const recentLowerPriorityGamma = {
            id: "obs-gamma-page1",
            properties: {
                id: "obs-gamma-page1",
                "datastream@id": "ds-occ-338-p1",
                "foi@id": "foi-ds-occ-338-p1",
            },
            phenomenonTime: new Date(now - 500).toISOString(),
            resultTime: new Date(now - 500).toISOString(),
            result: {
                occupancyCount: "2999",
                startTime: new Date(now - 500).toISOString(),
                endTime: new Date(now - 500).toISOString(),
                maxGammaBackground: 90,
                maxGamma: 1600,
                maxNeutron: 1,
                gammaAlarm: true,
                neutronAlarm: false,
                adjudicatedIds: [],
                videoPaths: [],
            },
        };

        cy.window().then(win => {
            const origFetch = win.fetch.bind(win);
            cy.stub(win, "fetch").callsFake((input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                if (url.includes("/observations/count?")) {
                    totalCountCalls += 1;
                    const filterStr = new URL(url).searchParams.get("filter") ?? "";
                    const count = filterStr.includes("gammaAlarm=false AND neutronAlarm=true")
                        ? 15
                        : filterStr.includes("gammaAlarm=true AND neutronAlarm=false")
                            ? 1
                            : filterStr.includes("gammaAlarm=true AND neutronAlarm=true")
                                ? 0
                                : 16;
                    return Promise.resolve(
                        new Response(JSON.stringify({count}), {
                            status: 200,
                            headers: {"Content-Type": "application/json"},
                        }),
                    );
                }
                if (url.includes("/diagnostics/adjudication-events")) {
                    return Promise.resolve(
                        new Response(JSON.stringify({revision: 1, reset: false, events: []}), {
                            status: 200,
                            headers: {"Content-Type": "application/json"},
                        }),
                    );
                }
                return origFetch(input, init);
            });
        });

        const mockReadStateFetch: DashboardReadStateFetch = async () =>
            new Response(
                JSON.stringify({
                    schemaVersion: 1,
                    revision: 1,
                    updatedAt: new Date().toISOString(),
                    lanes: {},
                }),
                {status: 200, headers: {ETag: '"rev-338-2"', "Content-Type": "application/json"}},
            );

        const fakeNode: any = {
            id: "node-338-p1",
            name: "Port 338 P1",
            address: "127.0.0.1",
            port: 8282,
            isDefaultNode: true,
            oshPathRoot: "/sensorhub",
            bucketsEndpoint: "/buckets",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getDiagnosticsEndpoint: () => "https://node.example/sensorhub/oscar/diagnostics",
            getBasicAuthHeader: () => ({}),
            fetchNodeControlStreams: async () => [],
            fetchDataStreamWithObservedProperty: async () => undefined,
            getObservationsApi: async () => ({
                searchObservations: async (obsFilter: any) => {
                    const filterStr = decodeURIComponent(obsFilter?.props?.filter ?? "");
                    if (filterStr.includes("gammaAlarm=false AND neutronAlarm=true")) {
                        return {fetchData: async () => pageZeroNeutronRows};
                    }
                    if (filterStr.includes("gammaAlarm=true AND neutronAlarm=false")) {
                        return {fetchData: async () => [recentLowerPriorityGamma]};
                    }
                    if (filterStr.includes("gammaAlarm=true AND neutronAlarm=true")) {
                        return {fetchData: async () => []};
                    }
                    const isCombinedAlarmPlan =
                        filterStr.includes("gammaAlarm=true") && filterStr.includes("neutronAlarm=true") && filterStr.includes("OR");
                    if (isCombinedAlarmPlan) {
                        combinedProbeCalls += 1;
                        return {fetchData: async () => [recentLowerPriorityGamma, ...pageZeroNeutronRows.slice(0, 14)]};
                    }
                    return {fetchData: async () => []};
                },
            }),
        };

        const mockRealtimeSource: any = {
            properties: {resource: "/datastreams/ds-occ-338-p1/observations"},
            eventSubscriptionMap: {} as Record<string, Array<(msg: any) => void>>,
            subscribe: () => {},
            connect: async () => {},
            disconnect: async () => {},
        };

        const occupancyStream = {
            properties: {
                id: "ds-occ-338-p1",
                "system@id": "sys-Lane47",
                observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
            },
        };

        const laneMap = new Map<string, any>([
            [
                "Lane47",
                {
                    laneName: "Lane47",
                    laneSystem: {properties: {properties: {uid: "urn:osh:sensor:rpm:lane47"}}},
                    parentNode: fakeNode,
                    isRS350Backpack: false,
                    datastreams: [occupancyStream],
                    datasourcesRealtime: [mockRealtimeSource],
                    controlStreams: [],
                    datastreamSourceMap: new Map(),
                    findDataStreamByObsProperty: (def: string) => (def === OCCUPANCY_PILLAR_DEF ? occupancyStream : null),
                    lookupSystemIdFromDataStreamId: () => "sys-Lane47",
                },
            ],
        ]);

        const store = configureStore({
            reducer: {
                eventLogSlice: eventDataReducer,
                oscarClientSlice: oscarClientReducer,
                eventPreview: eventPreviewReducer,
            },
            middleware: getDefault => getDefault({serializableCheck: false}),
        });

        const mockRouter: any = {
            push: cy.stub(),
            replace: cy.stub(),
            prefetch: cy.stub(),
            back: cy.stub(),
            forward: cy.stub(),
            refresh: cy.stub(),
        };

        cy.mount(
            <AppRouterContext.Provider value={mockRouter}>
                <Provider store={store}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                laneMapRef: {current: laneMap},
                                laneMapReady: true,
                                readyLaneNames: new Set(["Lane47"]),
                                activeViewKey: "exit",
                                viewError: null,
                                scopedHref: (href: string) => href,
                            } as any}
                        >
                            <EventTable
                                tableMode="alarmtable"
                                laneMap={laneMap}
                                readStateFetch={mockReadStateFetch}
                            />
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </Provider>
            </AppRouterContext.Provider>,
        );

        cy.get(".MuiTablePagination-displayedRows").should("contain.text", "1–15 of 16");
        cy.wait(300);
        let countCallsBeforeProbe = 0;
        cy.then(() => {
            countCallsBeforeProbe = totalCountCalls;
        });

        // After the one-shot probe runs, Page-1 lower-priority Gamma alarm must NOT double-count rowCount (still 16)
        cy.wait(1900);
        cy.get(".MuiTablePagination-displayedRows").should("contain.text", "1–15 of 16");
        cy.then(() => {
            expect(combinedProbeCalls).to.equal(1);
            expect(totalCountCalls).to.equal(countCallsBeforeProbe);
        });
    });

    it("ORNL/oscar#338: cancels post-hydration catch-up timer immediately when operator navigates to Page 1", () => {
        const now = Date.now();
        let combinedProbeCalls = 0;
        let totalCountCalls = 0;

        const pageZeroRows = Array.from({length: 15}, (_, idx) => {
            const t = new Date(now - (idx + 2) * 1000).toISOString();
            return {
                id: `obs-cancel-n-${idx + 1}`,
                properties: {
                    id: `obs-cancel-n-${idx + 1}`,
                    "datastream@id": "ds-occ-338-cancel",
                    "foi@id": "foi-ds-occ-338-cancel",
                },
                phenomenonTime: t,
                resultTime: t,
                result: {
                    occupancyCount: String(3000 + idx),
                    startTime: t,
                    endTime: t,
                    maxGammaBackground: 90,
                    maxGamma: 100,
                    maxNeutron: 12,
                    gammaAlarm: false,
                    neutronAlarm: true,
                    adjudicatedIds: [],
                    videoPaths: [],
                },
            };
        });
        const pageOneRow = {
            id: "obs-cancel-g-1",
            properties: {
                id: "obs-cancel-g-1",
                "datastream@id": "ds-occ-338-cancel",
                "foi@id": "foi-ds-occ-338-cancel",
            },
            phenomenonTime: new Date(now - 20_000).toISOString(),
            resultTime: new Date(now - 20_000).toISOString(),
            result: {
                occupancyCount: "3999",
                startTime: new Date(now - 20_000).toISOString(),
                endTime: new Date(now - 20_000).toISOString(),
                maxGammaBackground: 90,
                maxGamma: 1400,
                maxNeutron: 1,
                gammaAlarm: true,
                neutronAlarm: false,
                adjudicatedIds: [],
                videoPaths: [],
            },
        };

        cy.window().then(win => {
            const origFetch = win.fetch.bind(win);
            cy.stub(win, "fetch").callsFake((input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                if (url.includes("/observations/count?")) {
                    totalCountCalls += 1;
                    const filterStr = new URL(url).searchParams.get("filter") ?? "";
                    const count = filterStr.includes("gammaAlarm=false AND neutronAlarm=true")
                        ? 15
                        : filterStr.includes("gammaAlarm=true AND neutronAlarm=false")
                            ? 1
                            : filterStr.includes("gammaAlarm=true AND neutronAlarm=true")
                                ? 0
                                : 16;
                    return Promise.resolve(
                        new Response(JSON.stringify({count}), {
                            status: 200,
                            headers: {"Content-Type": "application/json"},
                        }),
                    );
                }
                if (url.includes("/diagnostics/adjudication-events")) {
                    return Promise.resolve(
                        new Response(JSON.stringify({revision: 1, reset: false, events: []}), {
                            status: 200,
                            headers: {"Content-Type": "application/json"},
                        }),
                    );
                }
                return origFetch(input, init);
            });
        });

        const mockReadStateFetch: DashboardReadStateFetch = async () =>
            new Response(
                JSON.stringify({
                    schemaVersion: 1,
                    revision: 1,
                    updatedAt: new Date().toISOString(),
                    lanes: {},
                }),
                {status: 200, headers: {ETag: '"rev-338-3"', "Content-Type": "application/json"}},
            );

        const fakeNode: any = {
            id: "node-338-cancel",
            name: "Port 338 Cancel",
            address: "127.0.0.1",
            port: 8282,
            isDefaultNode: true,
            oshPathRoot: "/sensorhub",
            bucketsEndpoint: "/buckets",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getDiagnosticsEndpoint: () => "https://node.example/sensorhub/oscar/diagnostics",
            getBasicAuthHeader: () => ({}),
            fetchNodeControlStreams: async () => [],
            fetchDataStreamWithObservedProperty: async () => undefined,
            getObservationsApi: async () => ({
                searchObservations: async (obsFilter: any) => {
                    const filterStr = decodeURIComponent(obsFilter?.props?.filter ?? "");
                    if (filterStr.includes("gammaAlarm=false AND neutronAlarm=true")) {
                        return {fetchData: async () => pageZeroRows};
                    }
                    if (filterStr.includes("gammaAlarm=true AND neutronAlarm=false")) {
                        return {fetchData: async () => [pageOneRow]};
                    }
                    if (filterStr.includes("gammaAlarm=true AND neutronAlarm=true")) {
                        return {fetchData: async () => []};
                    }
                    const isCombinedAlarmPlan =
                        filterStr.includes("gammaAlarm=true") && filterStr.includes("neutronAlarm=true") && filterStr.includes("OR");
                    if (isCombinedAlarmPlan) {
                        combinedProbeCalls += 1;
                        return {fetchData: async () => []};
                    }
                    return {fetchData: async () => []};
                },
            }),
        };

        const mockRealtimeSource: any = {
            properties: {resource: "/datastreams/ds-occ-338-cancel/observations"},
            eventSubscriptionMap: {} as Record<string, Array<(msg: any) => void>>,
            subscribe: () => {},
            connect: async () => {},
            disconnect: async () => {},
        };

        const occupancyStream = {
            properties: {
                id: "ds-occ-338-cancel",
                "system@id": "sys-Lane48",
                observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
            },
        };

        const laneMap = new Map<string, any>([
            [
                "Lane48",
                {
                    laneName: "Lane48",
                    laneSystem: {properties: {properties: {uid: "urn:osh:sensor:rpm:lane48"}}},
                    parentNode: fakeNode,
                    isRS350Backpack: false,
                    datastreams: [occupancyStream],
                    datasourcesRealtime: [mockRealtimeSource],
                    controlStreams: [],
                    datastreamSourceMap: new Map(),
                    findDataStreamByObsProperty: (def: string) => (def === OCCUPANCY_PILLAR_DEF ? occupancyStream : null),
                    lookupSystemIdFromDataStreamId: () => "sys-Lane48",
                },
            ],
        ]);

        const store = configureStore({
            reducer: {
                eventLogSlice: eventDataReducer,
                oscarClientSlice: oscarClientReducer,
                eventPreview: eventPreviewReducer,
            },
            middleware: getDefault => getDefault({serializableCheck: false}),
        });

        const mockRouter: any = {
            push: cy.stub(),
            replace: cy.stub(),
            prefetch: cy.stub(),
            back: cy.stub(),
            forward: cy.stub(),
            refresh: cy.stub(),
        };

        cy.mount(
            <AppRouterContext.Provider value={mockRouter}>
                <Provider store={store}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                laneMapRef: {current: laneMap},
                                laneMapReady: true,
                                readyLaneNames: new Set(["Lane48"]),
                                activeViewKey: "exit",
                                viewError: null,
                                scopedHref: (href: string) => href,
                            } as any}
                        >
                            <EventTable
                                tableMode="alarmtable"
                                laneMap={laneMap}
                                readStateFetch={mockReadStateFetch}
                            />
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </Provider>
            </AppRouterContext.Provider>,
        );

        cy.get(".MuiTablePagination-displayedRows").should("contain.text", "1–15 of 16");
        cy.wait(300);
        let countCallsBeforeNext = 0;
        cy.then(() => {
            countCallsBeforeNext = totalCountCalls;
        });

        // Navigate to Page 1 BEFORE the 1500ms timer fires
        cy.get('button[aria-label="Go to next page"]').click();
        cy.get(".MuiTablePagination-displayedRows").should("contain.text", "16–16 of 16");

        // Wait past the 1500ms catch-up delay and assert 0 catch-up probes and 0 extra count calls
        cy.wait(1900);
        cy.then(() => {
            expect(combinedProbeCalls).to.equal(0);
            expect(totalCountCalls).to.equal(countCallsBeforeNext);
        });
    });
});
