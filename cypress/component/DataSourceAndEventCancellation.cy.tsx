import React, {useCallback, useContext, useMemo, useState} from "react";
import {configureStore, Middleware} from "@reduxjs/toolkit";
import {Provider} from "react-redux";
import ObservationFilter from "osh-js/source/core/sweapi/observation/ObservationFilter";

import DataSourceProvider, {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import {statusTableEventFromObservation} from "../../src/app/_components/lane-view/StatusTable";
import {
    computeActiveAlarmPhenomenonTime,
    EventQueryPlan,
    fetchCollectionDataWithSignal,
    fetchObservationPlanCount,
    isAbortRequestError,
    useAbortableEventQueries,
} from "../../src/lib/data/oscar/EventTableRequests";
import {EventTableData} from "../../src/lib/data/oscar/TableHelpers";
import oshReducer from "../../src/lib/state/OSHSlice";
import laneReducer, {setLaneMap} from "../../src/lib/state/OSCARLaneSlice";
import {Node} from "../../src/lib/data/osh/Node";

function ProviderStatusProbe() {
    const ctx = useContext(DataSourceContext);
    return (
        <div>
            <span data-testid="ready">{String(ctx?.laneMapReady ?? false)}</span>
            <span data-testid="lanes">{Array.from(ctx?.readyLaneNames ?? []).join(",")}</span>
        </div>
    );
}

describe("DataSourceProvider lane-map deduplication and EventTable request cancellation", () => {
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem("language", "en");
    });

    it("dispatches populated setLaneMap once when incremental discovery already published the final snapshot", () => {
        const node = new Node({
            name: "Local Node",
            address: "localhost",
            port: 8181,
            oshPathRoot: "/sensorhub",
            csAPIEndpoint: "/api",
            auth: {username: "", password: ""},
            authenticationMode: "session",
            isDefaultNode: true,
        });
        const laneEntry: any = {
            parentNode: node,
            laneName: "Lane 1",
            setLaneName(name: string) {
                this.laneName = name;
            },
            addDefaultConSysApis: cy.stub(),
        };
        cy.stub(node, "fetchLaneSystemsAndSubsystems").resolves(new Map([["Lane 1", laneEntry]]));
        cy.stub(node, "fetchDataStreams").resolves();
        cy.stub(node, "fetchLaneControlStreams").resolves();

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

        cy.mount(
            <Provider store={store as any}>
                <DataSourceProvider>
                    <ProviderStatusProbe />
                </DataSourceProvider>
            </Provider>,
        );

        cy.get('[data-testid="ready"]').should("have.text", "true");
        cy.get('[data-testid="lanes"]').should("have.text", "Lane 1");
        cy.then(() => {
            // One initial reset (size 0) + exactly one populated publish (size 1).
            expect(laneMapSizes).to.deep.equal([0, 1]);
        });
    });

    it("publishes an empty final snapshot when no node returns lanes", () => {
        const node = new Node({
            name: "Empty Node",
            address: "localhost",
            port: 8181,
            oshPathRoot: "/sensorhub",
            csAPIEndpoint: "/api",
            auth: {username: "", password: ""},
            authenticationMode: "session",
            isDefaultNode: true,
        });
        cy.stub(node, "fetchLaneSystemsAndSubsystems").resolves(new Map());
        cy.stub(node, "fetchDataStreams").resolves();
        cy.stub(node, "fetchLaneControlStreams").resolves();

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

        cy.mount(
            <Provider store={store as any}>
                <DataSourceProvider>
                    <ProviderStatusProbe />
                </DataSourceProvider>
            </Provider>,
        );

        cy.get('[data-testid="ready"]').should("have.text", "true");
        cy.get('[data-testid="lanes"]').should("have.text", "");
        cy.then(() => {
            expect(laneMapSizes).to.deep.equal([0, 0]);
        });
    });

    it("forwards AbortSignal and parses arraybuffer/json payloads in fetchCollectionDataWithSignal", async () => {
        const encoded = new TextEncoder().encode('[{"id":"obs-1"}]').buffer;
        const fetchCalls: Array<{url: string; init?: RequestInit}> = [];
        const originalFetch = window.fetch;
        window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
            fetchCalls.push({url: String(input), init});
            return new Response(encoded, {status: 200});
        }) as typeof window.fetch;

        try {
            const controller = new AbortController();
            const parsed = await fetchCollectionDataWithSignal({
                url: "https://node.example/sensorhub/api/observations",
                headers: {Authorization: "Basic dGVzdA=="},
                filter: {toQueryString: () => "dataStream=ds-1&order=desc"},
                pageOffset: 0,
                pageSize: 15,
                responseFormat: "arraybuffer",
                parseResponse: async (buf: ArrayBuffer) => JSON.parse(new TextDecoder().decode(buf)),
            }, controller.signal);

            expect(parsed).to.deep.equal([{id: "obs-1"}]);
            expect(fetchCalls).to.have.length(1);
            expect(fetchCalls[0].url).to.equal(
                "https://node.example/sensorhub/api/observations?dataStream=ds-1&order=desc&offset=0&limit=15",
            );
            expect(fetchCalls[0].init?.signal).to.equal(controller.signal);

            const fallbackStub = cy.stub().resolves([{id: "fallback"}]);
            const fallbackResult = await fetchCollectionDataWithSignal({fetchData: fallbackStub});
            expect(fallbackResult).to.deep.equal([{id: "fallback"}]);
            expect(fallbackStub).to.have.been.calledOnce;
            expect(isAbortRequestError(new DOMException("Aborted", "AbortError"))).to.equal(true);
            expect(isAbortRequestError(new Error("HTTP 500"))).to.equal(false);
        } finally {
            window.fetch = originalFetch;
        }
    });

    it("deprioritizes background count fetches, aborts stale in-flight queries on filter/unmount without errors, and keeps interactive bulk counts at default priority", () => {
        const recordedCalls: Array<{url: string; signal?: AbortSignal | null; priority?: string}> = [];
        const pendingAborts: string[] = [];

        cy.window().then((win) => {
            cy.stub(win, "fetch").callsFake((input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                const priority = (init as {priority?: string} | undefined)?.priority;
                recordedCalls.push({url, signal: init?.signal, priority});

                if (url.includes("dataStream=occ-lane-1")) {
                    return new Promise<Response>((_resolve, reject) => {
                        init?.signal?.addEventListener("abort", () => {
                            pendingAborts.push(url);
                            reject(new DOMException("Aborted", "AbortError"));
                        });
                    });
                }

                if (url.includes("/observations/count?")) {
                    return Promise.resolve(new Response(JSON.stringify({count: 2}), {
                        status: 200,
                        headers: {"Content-Type": "application/json"},
                    }));
                }

                return Promise.resolve(new Response(JSON.stringify([{
                    id: "obs-lane-2",
                    laneName: "Lane 2",
                    startTime: "2026-11-04T11:59:58.000Z",
                    endTime: "2026-11-04T12:00:00.000Z",
                    maxGamma: 1200,
                    maxNeutron: 5,
                }]), {
                    status: 200,
                    headers: {"Content-Type": "application/json"},
                }));
            });
        });

        const fakeNode: any = {
            id: "node-1",
            name: "Local Node",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
            getObservationsApi: async () => ({
                searchObservations: async (obsFilter: any, pageSize: number, pageOffset: number) => ({
                    url: "https://node.example/sensorhub/api/observations",
                    headers: {},
                    filter: obsFilter,
                    pageOffset,
                    pageSize,
                    responseFormat: "json",
                    parseResponse: async (items: any[]) => items,
                    fetchData: async () => [],
                }),
            }),
        };

        function QueryHookConsumer({streamId, cutoff}: {streamId: string; cutoff: string}) {
            const queryPlans = useMemo<EventQueryPlan[]>(() => [{
                key: `plan-${streamId}`,
                node: fakeNode,
                datastreamIds: [streamId],
                filter: "gammaAlarm=true OR neutronAlarm=true",
            }], [streamId]);
            const pageQueryPlans = useMemo<EventQueryPlan[]>(() => [
                {...queryPlans[0], key: `${streamId}-p1`, filter: "gammaAlarm=true AND neutronAlarm=true"},
                {...queryPlans[0], key: `${streamId}-p2`, filter: "gammaAlarm=false AND neutronAlarm=true"},
                {...queryPlans[0], key: `${streamId}-p3`, filter: "gammaAlarm=true AND neutronAlarm=false"},
            ], [queryPlans, streamId]);

            const fetchPlanRows = useCallback(async (
                plan: EventQueryPlan,
                limit: number,
                offset: number,
                planCutoff = cutoff,
                signal?: AbortSignal,
            ) => {
                const observationFilter = new ObservationFilter({
                    dataStream: plan.datastreamIds,
                    resultTime: `../${planCutoff}`,
                    filter: encodeURIComponent(plan.filter),
                    order: "desc",
                });
                const api = await plan.node.getObservationsApi();
                const collection = await api.searchObservations(observationFilter, limit, offset);
                const items = await fetchCollectionDataWithSignal(collection, signal);
                return items.map((item: any, idx: number) => {
                    const row = new EventTableData(
                        idx + 1,
                        item.laneName,
                        42,
                        item.startTime,
                        item.endTime,
                        item.maxGamma,
                        item.maxNeutron,
                        "Gamma",
                        [],
                        "Local Node",
                        item.id,
                    );
                    row.setDataStreamId(streamId);
                    return row;
                });
            }, [cutoff, streamId]);

            const {
                rows,
                rowCount,
                countQueryError,
                pageQueryError,
                fetchPlanCount,
            } = useAbortableEventQueries({
                queryPlans,
                pageQueryPlans,
                page: 0,
                pageSize: 15,
                pageLoadedTime: cutoff,
                fetchPlanRows,
            });
            const [bulkCount, setBulkCount] = useState<number | null>(null);

            return (
                <div>
                    <span data-testid="rows">{rows.map((r) => r.laneId).join(",")}</span>
                    <span data-testid="count">{String(rowCount)}</span>
                    <span data-testid="errors">{String(countQueryError || pageQueryError)}</span>
                    <span data-testid="bulk-count">{String(bulkCount ?? "")}</span>
                    <button
                        data-testid="select-all-filtered"
                        onClick={() => void fetchPlanCount(queryPlans[0], cutoff, true).then(setBulkCount)}
                    >
                        Select all filtered
                    </button>
                </div>
            );
        }

        function Harness() {
            const [mode, setMode] = useState<"occ-lane-1" | "occ-lane-2" | "unmounted">("occ-lane-1");
            return (
                <div>
                    <button data-testid="switch-lane" onClick={() => setMode("occ-lane-2")}>Switch lane</button>
                    <button data-testid="unmount" onClick={() => setMode("unmounted")}>Unmount</button>
                    {mode !== "unmounted" && (
                        <QueryHookConsumer streamId={mode} cutoff="2026-11-04T12:00:00.000Z" />
                    )}
                </div>
            );
        }

        cy.mount(<Harness />);

        cy.wrap(null).should(() => {
            const lane1Calls = recordedCalls.filter((c) => c.url.includes("dataStream=occ-lane-1"));
            expect(lane1Calls).to.have.length(4);
        });

        cy.get('[data-testid="switch-lane"]').click();

        cy.get('[data-testid="rows"]').should("have.text", "Lane 2");
        cy.get('[data-testid="count"]').should("have.text", "2");
        cy.get('[data-testid="errors"]').should("have.text", "false");

        cy.then(() => {
            // All 4 initial in-flight Lane 1 fetches (1 count + 3 priority page queries) aborted cleanly.
            expect(pendingAborts).to.have.length(4);

            const bgCountCalls = recordedCalls.filter((c) => c.url.includes("/observations/count?"));
            expect(bgCountCalls.length).to.equal(2);
            bgCountCalls.forEach((call) => {
                expect(call.priority).to.equal("low");
                expect(call.signal).to.exist;
            });
        });

        // Interactive bulk selection runs fetchPlanCount without lowPriority (default browser priority).
        cy.get('[data-testid="select-all-filtered"]').click();
        cy.get('[data-testid="bulk-count"]').should("have.text", "2");
        cy.then(() => {
            const countCalls = recordedCalls.filter((c) => c.url.includes("/observations/count?"));
            expect(countCalls[countCalls.length - 1].priority).to.equal(undefined);
        });
    });

    it("refetches Page 0 when returning from Page 1+ and supports cutoffOverride for 24/7/365 sessions", () => {
        const fetchedPages: Array<{offset: number; cutoff: string}> = [];
        const fakeNode: any = {
            id: "node-1",
            name: "Local Node",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
        };

        cy.window().then((win) => {
            cy.stub(win, "fetch").callsFake(() =>
                Promise.resolve(new Response(JSON.stringify({count: 20}), {
                    status: 200,
                    headers: {"Content-Type": "application/json"},
                })),
            );
        });

        function PaginationConsumer() {
            const [page, setPage] = useState(0);
            const queryPlans = useMemo<EventQueryPlan[]>(() => [{
                key: "plan-1",
                node: fakeNode,
                datastreamIds: ["occ-1"],
                filter: "gammaAlarm=true",
            }], []);

            const fetchPlanRows = useCallback(async (
                _plan: EventQueryPlan,
                _limit: number,
                offset: number,
                cutoff = "2026-11-01T00:00:00.000Z",
            ) => {
                fetchedPages.push({offset, cutoff});
                return [
                    new EventTableData(
                        offset + 1,
                        `Lane-Offset-${offset}`,
                        {
                            occupancyCount: 1,
                            startTime: cutoff,
                            endTime: cutoff,
                            maxGamma: 500,
                            maxNeutron: 0,
                            gammaAlarm: true,
                            neutronAlarm: false,
                            adjudicatedIds: [],
                        },
                        `obs-${offset}`,
                        "foi-1",
                        "Local Node",
                        false,
                    ),
                ];
            }, []);

            const {rows, fetchPage, refreshCounts} = useAbortableEventQueries({
                queryPlans,
                pageQueryPlans: queryPlans,
                page,
                pageSize: 15,
                pageLoadedTime: "2026-11-01T00:00:00.000Z",
                fetchPlanRows,
            });

            return (
                <div>
                    <span data-testid="page-rows">{rows.map((r) => r.laneId).join(",")}</span>
                    <button data-testid="to-page-1" onClick={() => setPage(1)}>Page 1</button>
                    <button data-testid="to-page-0" onClick={() => setPage(0)}>Page 0</button>
                    <button
                        data-testid="refresh-fresh-cutoff"
                        onClick={() => {
                            void refreshCounts("2026-12-31T23:59:59.000Z");
                            void fetchPage(0, "2026-12-31T23:59:59.000Z");
                        }}
                    >
                        Refresh with cutoff
                    </button>
                </div>
            );
        }

        cy.mount(<PaginationConsumer />);
        cy.get('[data-testid="page-rows"]').should("have.text", "Lane-Offset-0");
        cy.then(() => {
            expect(fetchedPages).to.have.length(1);
            expect(fetchedPages[0]).to.deep.equal({offset: 0, cutoff: "2026-11-01T00:00:00.000Z"});
        });

        cy.get('[data-testid="to-page-1"]').click();
        cy.get('[data-testid="page-rows"]').should("have.text", "Lane-Offset-15");

        cy.get('[data-testid="to-page-0"]').click();
        cy.get('[data-testid="page-rows"]').should("have.text", "Lane-Offset-0");
        cy.then(() => {
            expect(fetchedPages).to.have.length(3);
            expect(fetchedPages[2]).to.deep.equal({offset: 0, cutoff: "2026-11-01T00:00:00.000Z"});
        });

        cy.get('[data-testid="refresh-fresh-cutoff"]').click();
        cy.then(() => {
            expect(fetchedPages[fetchedPages.length - 1]).to.deep.equal({
                offset: 0,
                cutoff: "2026-12-31T23:59:59.000Z",
            });
        });
    });

    it("parses live and historical StatusTable fault and tamper observations with valid ISO timestamps", () => {
        const liveGammaFault = statusTableEventFromObservation(
            {alarmState: "Fault - Gamma High", samplingTime: "2026-11-09T01:02:03.456Z"},
            "Lane03",
            true,
        );
        expect(liveGammaFault).to.not.equal(undefined);
        expect(liveGammaFault?.laneId).to.equal("Lane03");
        expect(liveGammaFault?.status).to.equal("Fault - Gamma High");
        expect(liveGammaFault?.timestamp).to.equal("2026-11-09T01:02:03.456Z");
        expect(Number.isNaN(new Date(liveGammaFault!.timestamp).getTime())).to.equal(false);

        const liveTamper = statusTableEventFromObservation(
            {tamperStatus: true, samplingtime: "2026-11-09T01:05:00.000Z"},
            "Lane03",
            true,
        );
        expect(liveTamper?.status).to.equal("Tamper");
        expect(liveTamper?.timestamp).to.equal("2026-11-09T01:05:00.000Z");

        for (const nonFault of ["Scan", "Background", "Alarm", "Clear"]) {
            expect(
                statusTableEventFromObservation({alarmState: nonFault, samplingTime: "2026-11-09T01:00:00Z"}, "Lane03", true),
            ).to.equal(undefined);
        }

        const historicalFault = statusTableEventFromObservation(
            {
                properties: {
                    resultTime: "2026-11-09T00:55:00.000Z",
                    result: {alarmState: "Fault - Neutron High"},
                },
            },
            "Lane03",
            false,
        );
        expect(historicalFault?.status).to.equal("Fault - Neutron High");
        expect(historicalFault?.timestamp).to.equal("2026-11-09T00:55:00.000Z");
    });

    it("debounces rapid 72-click page bursts, aborts stale page fetches synchronously, and slices disjoint priority buckets in O(pageSize)", () => {
        const countCalls: Array<{url: string; priority?: string}> = [];
        const rowCalls: Array<{filter: string; limit: number; offset: number}> = [];
        const abortedPageCalls: string[] = [];
        let holdPageOne = false;

        const bucketCountsByFilter: Record<string, number> = {
            "gammaAlarm=true AND neutronAlarm=true": 20,
            "gammaAlarm=false AND neutronAlarm=true": 30,
            "gammaAlarm=true AND neutronAlarm=false": 6000,
        };

        cy.window().then((win) => {
            cy.stub(win, "fetch").callsFake((input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                const priority = (init as {priority?: string} | undefined)?.priority;
                if (url.includes("/observations/count?")) {
                    countCalls.push({url, priority});
                    const filterParam = new URL(url).searchParams.get("filter") ?? "";
                    let count = 6050;
                    for (const [filterExpr, c] of Object.entries(bucketCountsByFilter)) {
                        if (filterParam === filterExpr || filterParam.includes(filterExpr)) {
                            count = c;
                            break;
                        }
                    }
                    return Promise.resolve(new Response(JSON.stringify({count}), {
                        status: 200,
                        headers: {"Content-Type": "application/json"},
                    }));
                }
                return Promise.resolve(new Response("[]", {status: 200}));
            });
        });

        const fakeNode: any = {
            id: "node-1",
            name: "Local Node",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
        };

        function RapidPaginationHarness() {
            const [page, setPage] = useState(0);
            const queryPlans = useMemo<EventQueryPlan[]>(() => [{
                key: "all-alarms",
                node: fakeNode,
                datastreamIds: ["occ-1"],
                filter: "gammaAlarm=true OR neutronAlarm=true",
            }], []);
            const pageQueryPlans = useMemo<EventQueryPlan[]>(() => [
                {...queryPlans[0], key: "p-gn", filter: "gammaAlarm=true AND neutronAlarm=true"},
                {...queryPlans[0], key: "p-n", filter: "gammaAlarm=false AND neutronAlarm=true"},
                {...queryPlans[0], key: "p-g", filter: "gammaAlarm=true AND neutronAlarm=false"},
            ], [queryPlans]);

            const fetchPlanRows = useCallback(async (
                plan: EventQueryPlan,
                limit: number,
                offset: number,
                cutoff = "2026-11-15T11:30:00.000Z",
                signal?: AbortSignal,
            ) => {
                rowCalls.push({filter: plan.filter, limit, offset});
                if (holdPageOne && offset === 10 && limit === 15 && plan.key === "p-n") {
                    return new Promise<EventTableData[]>((_resolve, reject) => {
                        signal?.addEventListener("abort", () => {
                            abortedPageCalls.push(`${plan.key}:${offset}:${limit}`);
                            reject(new DOMException("Aborted", "AbortError"));
                        });
                    });
                }
                const gammaAlarm = plan.key === "p-gn" || plan.key === "p-g";
                const neutronAlarm = plan.key === "p-gn" || plan.key === "p-n";
                const bucketTotal = bucketCountsByFilter[plan.filter] ?? 0;
                const available = Math.max(0, Math.min(limit, bucketTotal - offset));
                return Array.from({length: available}, (_, i) => {
                    const globalSeq = offset + i;
                    const ts = new Date(Date.parse(cutoff) - globalSeq * 1000).toISOString();
                    return new EventTableData(
                        globalSeq + 1,
                        `${plan.key}-${globalSeq}`,
                        {
                            occupancyCount: globalSeq + 1,
                            startTime: ts,
                            endTime: ts,
                            maxGamma: 100,
                            maxNeutron: 1,
                            gammaAlarm,
                            neutronAlarm,
                            adjudicatedIds: [],
                        },
                        `${plan.key}-obs-${globalSeq}`,
                        "foi-1",
                        "Local Node",
                        false,
                    );
                });
            }, []);

            const {rows, loading, pageQueryError} = useAbortableEventQueries({
                queryPlans,
                pageQueryPlans,
                page,
                pageSize: 15,
                pageLoadedTime: "2026-11-15T11:30:00.000Z",
                disjointPriorityPlans: true,
                pageChangeDebounceMs: 60,
                fetchPlanRows,
            });

            return (
                <div>
                    <span data-testid="rapid-page">{String(page)}</span>
                    <span data-testid="rapid-loading">{String(loading)}</span>
                    <span data-testid="rapid-error">{String(pageQueryError)}</span>
                    <span data-testid="rapid-row-count">{String(rows.length)}</span>
                    <span data-testid="rapid-first-row">{rows[0]?.laneId ?? ""}</span>
                    <span data-testid="rapid-last-row">{rows[rows.length - 1]?.laneId ?? ""}</span>
                    <button
                        data-testid="burst-71-clicks"
                        onClick={() => {
                            for (let next = 1; next <= 71; next++) {
                                setPage(next);
                            }
                        }}
                    >
                        Burst 71 clicks
                    </button>
                    <button data-testid="step-page-72" onClick={() => setPage(72)}>Page 72</button>
                    <button data-testid="boundary-page-3" onClick={() => setPage(3)}>Boundary Page 3</button>
                    <button
                        data-testid="slow-page-2-then-abort"
                        onClick={() => {
                            holdPageOne = true;
                            setPage(2);
                            window.setTimeout(() => {
                                holdPageOne = false;
                                setPage(4);
                            }, 90);
                        }}
                    >
                        Slow Page 2 then Page 4
                    </button>
                </div>
            );
        }

        cy.mount(<RapidPaginationHarness />);

        // Initial page 0 loads 3 priority plans x 15 rows = 3 rowCalls + 1 low-priority total count.
        cy.get('[data-testid="rapid-row-count"]').should("have.text", "15");
        cy.then(() => {
            expect(rowCalls).to.have.length(3);
            expect(countCalls).to.have.length(1);
            expect(countCalls[0].priority).to.equal("low");
            rowCalls.length = 0;
        });

        // Rapid 71-click burst to page 71 (rows 1065..1079 across [20, 30, 6000]):
        // 0 intermediate page fetches; 3 interactive bucket counts (default priority) + 1 slice fetch (offset=1015, limit=15).
        cy.get('[data-testid="burst-71-clicks"]').click();
        cy.get('[data-testid="rapid-page"]').should("have.text", "71");
        cy.get('[data-testid="rapid-first-row"]').should("have.text", "p-g-1015");
        cy.get('[data-testid="rapid-last-row"]').should("have.text", "p-g-1029");
        cy.get('[data-testid="rapid-error"]').should("have.text", "false");
        cy.then(() => {
            expect(rowCalls).to.deep.equal([
                {filter: "gammaAlarm=true AND neutronAlarm=false", limit: 15, offset: 1015},
            ]);
            expect(countCalls).to.have.length(4);
            countCalls.slice(1).forEach((call) => {
                expect(call.priority).to.equal(undefined);
            });
            rowCalls.length = 0;
        });

        // Next click to page 72 reuses cached bucket counts (0 extra count fetches) and fetches 15 rows at offset=1030.
        cy.get('[data-testid="step-page-72"]').click();
        cy.get('[data-testid="rapid-first-row"]').should("have.text", "p-g-1030");
        cy.get('[data-testid="rapid-last-row"]').should("have.text", "p-g-1044");
        cy.then(() => {
            expect(countCalls).to.have.length(4);
            expect(rowCalls).to.deep.equal([
                {filter: "gammaAlarm=true AND neutronAlarm=false", limit: 15, offset: 1030},
            ]);
            rowCalls.length = 0;
        });

        // Boundary page 3 (window 45..60 across [20, 30, 6000]) splits 5 Neutron rows (offset=25) + 10 Gamma rows (offset=0).
        cy.get('[data-testid="boundary-page-3"]').click();
        cy.get('[data-testid="rapid-first-row"]').should("have.text", "p-n-25");
        cy.get('[data-testid="rapid-last-row"]').should("have.text", "p-g-9");
        cy.get('[data-testid="rapid-row-count"]').should("have.text", "15");
        cy.then(() => {
            expect(countCalls).to.have.length(4);
            expect(rowCalls).to.deep.equal([
                {filter: "gammaAlarm=false AND neutronAlarm=true", limit: 5, offset: 25},
                {filter: "gammaAlarm=true AND neutronAlarm=false", limit: 10, offset: 0},
            ]);
            rowCalls.length = 0;
        });

        // Slow in-flight page 2 (window 30..45 -> p-n offset=10, limit=15) aborts synchronously when page 4 is clicked.
        cy.get('[data-testid="slow-page-2-then-abort"]').click();
        cy.get('[data-testid="rapid-page"]').should("have.text", "4");
        cy.get('[data-testid="rapid-first-row"]').should("have.text", "p-g-10");
        cy.get('[data-testid="rapid-error"]').should("have.text", "false");
        cy.then(() => {
            expect(abortedPageCalls).to.deep.equal(["p-n:10:15"]);
        });
    });

    it("pre-warms disjoint priority bucket counts at low priority after Page 0 settles so Next-page clicks issue zero count queries", () => {
        const countCalls: Array<{url: string; priority?: string}> = [];
        const rowCalls: Array<{filter: string; limit: number; offset: number}> = [];

        const bucketCountsByFilter: Record<string, number> = {
            "gammaAlarm=true AND neutronAlarm=true": 5,
            "gammaAlarm=false AND neutronAlarm=true": 12,
            "gammaAlarm=true AND neutronAlarm=false": 100,
        };

        cy.window().then((win) => {
            cy.stub(win, "fetch").callsFake((input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                const priority = (init as {priority?: string} | undefined)?.priority;
                if (url.includes("/observations/count?")) {
                    countCalls.push({url, priority});
                    const filterParam = new URL(url).searchParams.get("filter") ?? "";
                    let count = 117;
                    for (const [filterExpr, c] of Object.entries(bucketCountsByFilter)) {
                        if (filterParam === filterExpr || filterParam.includes(filterExpr)) {
                            count = c;
                            break;
                        }
                    }
                    return Promise.resolve(new Response(JSON.stringify({count}), {
                        status: 200,
                        headers: {"Content-Type": "application/json"},
                    }));
                }
                return Promise.resolve(new Response("[]", {status: 200}));
            });
        });

        const fakeNode: any = {
            id: "node-prewarm",
            name: "Local Node",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
        };

        function PrewarmPaginationHarness() {
            const [page, setPage] = useState(0);
            const queryPlans = useMemo<EventQueryPlan[]>(() => [{
                key: "all-alarms",
                node: fakeNode,
                datastreamIds: ["occ-1"],
                filter: "gammaAlarm=true OR neutronAlarm=true",
            }], []);
            const pageQueryPlans = useMemo<EventQueryPlan[]>(() => [
                {...queryPlans[0], key: "p-gn", filter: "gammaAlarm=true AND neutronAlarm=true"},
                {...queryPlans[0], key: "p-n", filter: "gammaAlarm=false AND neutronAlarm=true"},
                {...queryPlans[0], key: "p-g", filter: "gammaAlarm=true AND neutronAlarm=false"},
            ], [queryPlans]);

            const fetchPlanRows = useCallback(async (
                plan: EventQueryPlan,
                limit: number,
                offset: number,
                cutoff = "2026-11-15T12:00:00.000Z",
            ) => {
                rowCalls.push({filter: plan.filter, limit, offset});
                const gammaAlarm = plan.key === "p-gn" || plan.key === "p-g";
                const neutronAlarm = plan.key === "p-gn" || plan.key === "p-n";
                const bucketTotal = bucketCountsByFilter[plan.filter] ?? 0;
                const available = Math.max(0, Math.min(limit, bucketTotal - offset));
                return Array.from({length: available}, (_, i) => {
                    const globalSeq = offset + i;
                    const ts = new Date(Date.parse(cutoff) - globalSeq * 1000).toISOString();
                    return new EventTableData(
                        globalSeq + 1,
                        `${plan.key}-${globalSeq}`,
                        {
                            occupancyCount: globalSeq + 1,
                            startTime: ts,
                            endTime: ts,
                            maxGamma: 100,
                            maxNeutron: 1,
                            gammaAlarm,
                            neutronAlarm,
                            adjudicatedIds: [],
                        },
                        `${plan.key}-obs-${globalSeq}`,
                        "foi-1",
                        "Local Node",
                        false,
                    );
                });
            }, []);

            const {rows} = useAbortableEventQueries({
                queryPlans,
                pageQueryPlans,
                page,
                pageSize: 15,
                pageLoadedTime: "2026-11-15T12:00:00.000Z",
                disjointPriorityPlans: true,
                prewarmBucketCounts: true,
                fetchPlanRows,
            });

            return (
                <div>
                    <span data-testid="prewarm-first-row">{rows[0]?.laneId ?? ""}</span>
                    <span data-testid="prewarm-last-row">{rows[rows.length - 1]?.laneId ?? ""}</span>
                    <button data-testid="prewarm-next" onClick={() => setPage(1)}>Next</button>
                </div>
            );
        }

        cy.mount(<PrewarmPaginationHarness />);
        cy.get('[data-testid="prewarm-first-row"]').should("have.text", "p-gn-0");

        // Wait for background prewarm (1 total count + 3 disjoint bucket counts, all at priority: "low").
        cy.wrap(null).should(() => {
            expect(countCalls).to.have.length(4);
            countCalls.forEach((call) => {
                expect(call.priority).to.equal("low");
            });
        });

        cy.then(() => {
            rowCalls.length = 0;
        });

        // Clicking Next (window 15..30 across [5, 12, 100]) fires immediately with 0 extra count queries!
        cy.get('[data-testid="prewarm-next"]').click();
        cy.get('[data-testid="prewarm-first-row"]').should("have.text", "p-n-10");
        cy.get('[data-testid="prewarm-last-row"]').should("have.text", "p-g-12");
        cy.then(() => {
            expect(countCalls).to.have.length(4);
            expect(rowCalls).to.deep.equal([
                {filter: "gammaAlarm=false AND neutronAlarm=true", limit: 2, offset: 10},
                {filter: "gammaAlarm=true AND neutronAlarm=false", limit: 13, offset: 0},
            ]);
        });
    });

    it("prefetches adjacent page + 1 in background with zero count queries, reuses resolved or in-flight prefetch promises, and invalidates on mutation", () => {
        const countCalls: Array<{url: string; priority?: string}> = [];
        const rowCalls: Array<{filter: string; limit: number; offset: number; cutoff: string}> = [];
        let holdPageTwoGate: (() => void) | null = null;
        let holdPageTwo = false;

        const bucketCountsByFilter: Record<string, number> = {
            "gammaAlarm=true AND neutronAlarm=true": 5,
            "gammaAlarm=false AND neutronAlarm=true": 12,
            "gammaAlarm=true AND neutronAlarm=false": 100,
        };

        cy.window().then((win) => {
            cy.stub(win, "fetch").callsFake((input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                const priority = (init as {priority?: string} | undefined)?.priority;
                if (url.includes("/observations/count?")) {
                    countCalls.push({url, priority});
                    const filterParam = new URL(url).searchParams.get("filter") ?? "";
                    let count = 117;
                    for (const [filterExpr, c] of Object.entries(bucketCountsByFilter)) {
                        if (filterParam === filterExpr || filterParam.includes(filterExpr)) {
                            count = c;
                            break;
                        }
                    }
                    return Promise.resolve(new Response(JSON.stringify({count}), {
                        status: 200,
                        headers: {"Content-Type": "application/json"},
                    }));
                }
                return Promise.resolve(new Response("[]", {status: 200}));
            });
        });

        const fakeNode: any = {
            id: "node-prefetch",
            name: "Local Node",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
        };

        function PrefetchPaginationHarness() {
            const [page, setPage] = useState(0);
            const queryPlans = useMemo<EventQueryPlan[]>(() => [{
                key: "all-alarms",
                node: fakeNode,
                datastreamIds: ["occ-1"],
                filter: "gammaAlarm=true OR neutronAlarm=true",
            }], []);
            const pageQueryPlans = useMemo<EventQueryPlan[]>(() => [
                {...queryPlans[0], key: "p-gn", filter: "gammaAlarm=true AND neutronAlarm=true"},
                {...queryPlans[0], key: "p-n", filter: "gammaAlarm=false AND neutronAlarm=true"},
                {...queryPlans[0], key: "p-g", filter: "gammaAlarm=true AND neutronAlarm=false"},
            ], [queryPlans]);

            const fetchPlanRows = useCallback(async (
                plan: EventQueryPlan,
                limit: number,
                offset: number,
                cutoff = "2026-11-15T12:00:00.000Z",
            ) => {
                rowCalls.push({filter: plan.filter, limit, offset, cutoff});
                if (holdPageTwo && plan.key === "p-g" && offset === 13 && limit === 15) {
                    await new Promise<void>((resolve) => {
                        holdPageTwoGate = resolve;
                    });
                }
                const gammaAlarm = plan.key === "p-gn" || plan.key === "p-g";
                const neutronAlarm = plan.key === "p-gn" || plan.key === "p-n";
                const bucketTotal = bucketCountsByFilter[plan.filter] ?? 0;
                const available = Math.max(0, Math.min(limit, bucketTotal - offset));
                return Array.from({length: available}, (_, i) => {
                    const globalSeq = offset + i;
                    const ts = new Date(Date.parse(cutoff) - globalSeq * 1000).toISOString();
                    return new EventTableData(
                        globalSeq + 1,
                        `${plan.key}-${globalSeq}`,
                        {
                            occupancyCount: globalSeq + 1,
                            startTime: ts,
                            endTime: ts,
                            maxGamma: 100,
                            maxNeutron: 1,
                            gammaAlarm,
                            neutronAlarm,
                            adjudicatedIds: [],
                        },
                        `${plan.key}-obs-${globalSeq}`,
                        "foi-1",
                        "Local Node",
                        false,
                    );
                });
            }, []);

            const {rows, loading, invalidatePrefetch} = useAbortableEventQueries({
                queryPlans,
                pageQueryPlans,
                page,
                pageSize: 15,
                pageLoadedTime: "2026-11-15T12:00:00.000Z",
                disjointPriorityPlans: true,
                prewarmBucketCounts: true,
                prefetchNextPage: true,
                fetchPlanRows,
            });

            return (
                <div>
                    <span data-testid="pf-page">{String(page)}</span>
                    <span data-testid="pf-loading">{String(loading)}</span>
                    <span data-testid="pf-first-row">{rows[0]?.laneId ?? ""}</span>
                    <span data-testid="pf-last-row">{rows[rows.length - 1]?.laneId ?? ""}</span>
                    <button data-testid="pf-next" onClick={() => setPage((p) => p + 1)}>Next</button>
                    <button data-testid="pf-invalidate" onClick={() => invalidatePrefetch()}>Invalidate</button>
                </div>
            );
        }

        cy.mount(<PrefetchPaginationHarness />);
        cy.get('[data-testid="pf-first-row"]').should("have.text", "p-gn-0");

        // Wait for Page 0 + bucket prewarm + automatic Page 1 background prefetch to settle
        // (Page 0 heads already return 5 GN + 12 N + 15 G = 32 rows, resolving Page 1 with 0 extra row calls!)
        cy.wrap(null).should(() => {
            expect(countCalls).to.have.length(4);
            expect(rowCalls).to.have.length(3);
        });

        cy.then(() => {
            // Prepare to hold Page 2 background prefetch halfway in-flight once Page 1 renders
            holdPageTwo = true;
            rowCalls.length = 0;
        });

        // Clicking Next to Page 1 reuses the resolved prefetch with ZERO count calls and ZERO Page-1 row fetches,
        // and immediately kicks off the Page 2 (offset=13, limit=15) prefetch in the background!
        cy.get('[data-testid="pf-next"]').click();
        cy.get('[data-testid="pf-first-row"]').should("have.text", "p-n-10");
        cy.get('[data-testid="pf-last-row"]').should("have.text", "p-g-12");
        cy.wrap(null).should(() => {
            expect(countCalls).to.have.length(4);
            expect(rowCalls).to.deep.equal([
                {
                    filter: "gammaAlarm=true AND neutronAlarm=false",
                    limit: 15,
                    offset: 13,
                    cutoff: "2026-11-15T12:00:00.000Z",
                },
            ]);
            expect(holdPageTwoGate).to.not.equal(null);
        });

        // Clicking Next to Page 2 while Page 2's prefetch is still in-flight reuses that exact Promise (0 new calls)!
        cy.get('[data-testid="pf-next"]').click();
        cy.get('[data-testid="pf-loading"]').should("have.text", "true");
        cy.then(() => {
            expect(countCalls).to.have.length(4);
            expect(rowCalls).to.have.length(1);
            holdPageTwo = false;
            holdPageTwoGate?.();
        });
        cy.get('[data-testid="pf-first-row"]').should("have.text", "p-g-13");
        cy.get('[data-testid="pf-last-row"]').should("have.text", "p-g-27");
        cy.get('[data-testid="pf-loading"]').should("have.text", "false");

        // Wait for Page 3 background prefetch (offset=28, limit=15), then invalidate and verify it re-prefetches fresh
        cy.wrap(null).should(() => {
            expect(rowCalls).to.have.length(2);
            expect(rowCalls[1].offset).to.equal(28);
        });
        cy.get('[data-testid="pf-invalidate"]').click();
        cy.wrap(null).should(() => {
            expect(countCalls).to.have.length(4);
            expect(rowCalls).to.have.length(3);
            expect(rowCalls[2].offset).to.equal(28);
        });
    });

    it("collapses rapid 10x Previous bursts via settled debounce without a visited-page cache and preserves visible rows on error", () => {
        const rowCalls: Array<{offset: number; limit: number}> = [];
        let forcePermanentFailure = false;

        cy.window().then((win) => {
            cy.stub(win, "fetch").callsFake((input: RequestInfo | URL) => {
                const url = String(input);
                if (url.includes("/observations/count?")) {
                    return Promise.resolve(new Response(JSON.stringify({count: 300}), {
                        status: 200,
                        headers: {"Content-Type": "application/json"},
                    }));
                }
                if (forcePermanentFailure) {
                    return Promise.resolve(new Response("Unavailable", {status: 500}));
                }
                const parsed = new URL(url);
                const offset = Number(parsed.searchParams.get("offset") ?? "0");
                const limit = Number(parsed.searchParams.get("limit") ?? "15");
                rowCalls.push({offset, limit});
                return Promise.resolve(new Response(JSON.stringify({
                    items: Array.from({length: limit}, (_, i) => ({
                        id: `obs-${offset + i}`,
                        laneName: `Lane-Row-${offset + i}`,
                        startTime: "2026-11-15T12:00:00.000Z",
                        endTime: "2026-11-15T12:00:05.000Z",
                        maxGamma: 400,
                        maxNeutron: 1,
                    })),
                }), {
                    status: 200,
                    headers: {"Content-Type": "application/json"},
                }));
            });
        });

        const fakeNode: any = {
            id: "node-prev",
            name: "Local Node",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
            getObservationsApi: async () => ({
                searchObservations: async (filter: any, pageSize: number, pageOffset: number) => ({
                    url: "https://node.example/sensorhub/api/observations",
                    filter,
                    pageSize,
                    pageOffset,
                    headers: {},
                    parseResponse: (payload: any) => payload?.items ?? [],
                }),
            }),
        };

        function BackwardPaginationHarness() {
            const [page, setPage] = useState(0);
            const queryPlans = useMemo<EventQueryPlan[]>(() => [{
                key: "single-plan",
                node: fakeNode,
                datastreamIds: ["occ-1"],
                filter: "gammaAlarm=true",
            }], []);

            const fetchPlanRows = useCallback(async (
                plan: EventQueryPlan,
                limit: number,
                offset: number,
                cutoff = "2026-11-15T12:00:00.000Z",
                signal?: AbortSignal,
            ) => {
                const observationFilter = new ObservationFilter({
                    dataStream: plan.datastreamIds,
                    resultTime: `../${cutoff}`,
                    filter: encodeURIComponent(plan.filter),
                    order: "desc",
                });
                const api = await plan.node.getObservationsApi();
                const collection = await api.searchObservations(observationFilter, limit, offset);
                const items = await fetchCollectionDataWithSignal(collection, signal);
                return items.map((item: any, idx: number) => new EventTableData(
                    offset + idx + 1,
                    item.laneName,
                    {
                        occupancyCount: offset + idx + 1,
                        startTime: item.startTime,
                        endTime: item.endTime,
                        maxGamma: item.maxGamma,
                        maxNeutron: item.maxNeutron,
                        gammaAlarm: true,
                        neutronAlarm: false,
                        adjudicatedIds: [],
                    },
                    item.id,
                    "foi-1",
                    "Local Node",
                    false,
                ));
            }, []);

            const {rows, pageQueryError} = useAbortableEventQueries({
                queryPlans,
                pageQueryPlans: queryPlans,
                page,
                pageSize: 15,
                pageLoadedTime: "2026-11-15T12:00:00.000Z",
                prefetchNextPage: true,
                fetchPlanRows,
            });

            return (
                <div>
                    <span data-testid="bw-page">{String(page)}</span>
                    <span data-testid="bw-first">{rows[0]?.laneId ?? ""}</span>
                    <span data-testid="bw-count">{String(rows.length)}</span>
                    <span data-testid="bw-err">{String(pageQueryError)}</span>
                    <button data-testid="bw-next" onClick={() => setPage(p => p + 1)}>Next</button>
                    <button data-testid="bw-prev" onClick={() => setPage(p => Math.max(0, p - 1))}>Prev</button>
                    <button data-testid="bw-jump-10" onClick={() => setPage(10)}>Jump 10</button>
                </div>
            );
        }

        cy.mount(<BackwardPaginationHarness />);
        cy.get('[data-testid="bw-first"]').should("have.text", "Lane-Row-0");
        cy.get('[data-testid="bw-err"]').should("have.text", "false");
        cy.wrap(null).should(() => {
            expect(rowCalls.map(c => c.offset)).to.deep.equal([0, 15]);
        });

        // Jump to deep Page 10 (offset=150) and let it + Page 11 prefetch settle
        cy.get('[data-testid="bw-jump-10"]').click();
        cy.get('[data-testid="bw-first"]').should("have.text", "Lane-Row-150");
        cy.wrap(null).should(() => {
            expect(rowCalls.some(c => c.offset === 165)).to.equal(true);
        });
        cy.then(() => {
            rowCalls.length = 0;
        });

        // Rapidly click Previous 9 times in a row (Page 10 -> Page 1):
        // 120ms settled debounce cancels intermediate pages and fetches only landing Page 1 (offset=15) + forward prefetch Page 2 (offset=30)
        cy.then(() => {
            const btn = Cypress.$('[data-testid="bw-prev"]')[0] as HTMLButtonElement;
            for (let k = 0; k < 9; k++) {
                btn.click();
            }
        });
        cy.get('[data-testid="bw-page"]').should("have.text", "1");
        cy.get('[data-testid="bw-first"]').should("have.text", "Lane-Row-15");
        cy.wrap(null).should(() => {
            expect(rowCalls.map(c => c.offset)).to.include(15);
            // At most the first un-debounced click (135, aborted) + settled landing page (15) + forward prefetch (30)
            expect(rowCalls.length).to.be.at.most(3);
        });

        // Stepping Next (Page 1 -> Page 2) consumes the prefetched offset=30 slice immediately
        cy.get('[data-testid="bw-next"]').click();
        cy.get('[data-testid="bw-first"]').should("have.text", "Lane-Row-30");

        // On server failure, stepping Previous to Page 1 sets pageQueryError=true while preserving Page 2's 15 visible rows
        cy.then(() => {
            forcePermanentFailure = true;
        });
        cy.get('[data-testid="bw-prev"]').click();
        cy.get('[data-testid="bw-err"]').should("have.text", "true");
        cy.get('[data-testid="bw-count"]').should("have.text", "15");
        cy.get('[data-testid="bw-first"]').should("have.text", "Lane-Row-30");
    });

    it("gates disjoint priority bucket-count prewarm on settled total count so selective filters never fan out premature bucket counts", () => {
        const countQueries: string[] = [];
        let releaseFilteredTotal: (() => void) | null = null;
        let filteredTotalCount = 8;

        cy.window().then((win) => {
            cy.stub(win, "fetch").callsFake((input: RequestInfo | URL) => {
                const url = String(input);
                if (url.includes("/observations/count?")) {
                    const parsed = new URL(url);
                    const q = decodeURIComponent(parsed.searchParams.get("filter") ?? "");
                    countQueries.push(q);
                    if (q === "maxGamma>=50") {
                        return new Promise<Response>((resolve) => {
                            releaseFilteredTotal = () => resolve(new Response(
                                JSON.stringify({count: filteredTotalCount}),
                                {status: 200, headers: {"Content-Type": "application/json"}},
                            ));
                        });
                    }
                    if (q === "maxGamma>=25") {
                        return Promise.resolve(new Response(
                            JSON.stringify({count: 500}),
                            {status: 200, headers: {"Content-Type": "application/json"}},
                        ));
                    }
                    return Promise.resolve(new Response(
                        JSON.stringify({count: q === "" ? 500 : 125}),
                        {status: 200, headers: {"Content-Type": "application/json"}},
                    ));
                }
                return Promise.resolve(new Response(JSON.stringify({items: []}), {
                    status: 200,
                    headers: {"Content-Type": "application/json"},
                }));
            });
        });

        const fakeNode: any = {
            id: "node-settled",
            name: "Local Node",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
        };

        function SettledPrewarmHarness() {
            const [baseFilter, setBaseFilter] = useState<string>("");
            const queryPlans = useMemo<EventQueryPlan[]>(() => [{
                key: `total-${baseFilter}`,
                node: fakeNode,
                datastreamIds: ["occ-1"],
                filter: baseFilter,
            }], [baseFilter]);
            const pageQueryPlans = useMemo<EventQueryPlan[]>(() => [
                "gammaAlarm=true AND neutronAlarm=true",
                "gammaAlarm=true AND neutronAlarm=false",
                "gammaAlarm=false AND neutronAlarm=true",
                "gammaAlarm=false AND neutronAlarm=false",
            ].map((bucket, idx) => ({
                key: `bucket-${baseFilter}-${idx}`,
                node: fakeNode,
                datastreamIds: ["occ-1"],
                filter: baseFilter ? `(${baseFilter}) AND (${bucket})` : bucket,
            })), [baseFilter]);

            const fetchPlanRows = useCallback(async () => [] as EventTableData[], []);
            const {rowCount} = useAbortableEventQueries({
                queryPlans,
                pageQueryPlans,
                page: 0,
                pageSize: 15,
                pageLoadedTime: "2026-11-24T12:00:00.000Z",
                disjointPriorityPlans: true,
                prewarmBucketCounts: true,
                prefetchNextPage: true,
                fetchPlanRows,
            });

            return (
                <div>
                    <span data-testid="settled-count">{String(rowCount)}</span>
                    <button data-testid="apply-selective" onClick={() => setBaseFilter("maxGamma>=50")}>Selective</button>
                    <button data-testid="apply-broad" onClick={() => setBaseFilter("maxGamma>=25")}>Broad</button>
                </div>
            );
        }

        cy.mount(<SettledPrewarmHarness />);
        cy.get('[data-testid="settled-count"]').should("have.text", "500");
        // Initial unfiltered load settles at 500 -> 1 total + 4 bucket prewarms = 5 count queries
        cy.wrap(null).should(() => {
            expect(countQueries).to.have.length(5);
        });
        cy.then(() => {
            countQueries.length = 0;
        });

        // Apply selective filter (maxGamma>=50) whose total count is still in flight while stale rowCount is 500:
        // even after 250ms (> 150ms prewarm delay), ZERO bucket prewarms may fire before total count settles!
        cy.get('[data-testid="apply-selective"]').click();
        cy.wait(250);
        cy.then(() => {
            expect(countQueries).to.deep.equal(["maxGamma>=50"]);
            filteredTotalCount = 8;
            releaseFilteredTotal?.();
        });
        // Settled count is 8 (<= pageSize 15), so STILL zero bucket prewarms fire!
        cy.get('[data-testid="settled-count"]').should("have.text", "8");
        cy.wait(220);
        cy.then(() => {
            expect(countQueries).to.deep.equal(["maxGamma>=50"]);
            countQueries.length = 0;
        });

        // Apply broad filter (maxGamma>=25 -> 500 > pageSize 15): once total count settles, 4 bucket prewarms fire.
        cy.get('[data-testid="apply-broad"]').click();
        cy.get('[data-testid="settled-count"]').should("have.text", "500");
        cy.wrap(null).should(() => {
            expect(countQueries).to.have.length(5);
            expect(countQueries[0]).to.equal("maxGamma>=25");
        });
    });

    it("reuses settled and in-flight total counts across Priority <-> Newest first sort toggles and aborts superseded filter keys immediately", () => {
        const countCalls: Array<{filter: string; signal?: AbortSignal | null}> = [];
        const abortedFilters: string[] = [];
        const resolvers = new Map<string, (count: number) => void>();

        cy.window().then((win) => {
            cy.stub(win, "fetch").callsFake((input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                if (url.includes("/observations/count?")) {
                    const parsed = new URL(url);
                    const q = decodeURIComponent(parsed.searchParams.get("filter") ?? "");
                    countCalls.push({filter: q, signal: init?.signal});
                    return new Promise<Response>((resolve, reject) => {
                        init?.signal?.addEventListener("abort", () => {
                            abortedFilters.push(q);
                            reject(new DOMException("Aborted", "AbortError"));
                        });
                        resolvers.set(q, (count: number) => {
                            resolve(new Response(
                                JSON.stringify({count}),
                                {status: 200, headers: {"Content-Type": "application/json"}},
                            ));
                        });
                    });
                }
                return Promise.resolve(new Response(JSON.stringify({items: []}), {
                    status: 200,
                    headers: {"Content-Type": "application/json"},
                }));
            });
        });

        const fakeNode: any = {
            id: "node-sort-coalesce",
            name: "Local Node",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
        };

        function SortToggleHarness() {
            const [baseFilter, setBaseFilter] = useState("maxGamma>=50");
            const [sortByTimeOnly, setSortByTimeOnly] = useState(false);

            const queryPlans = useMemo<EventQueryPlan[]>(() => [{
                key: `total-${baseFilter}`,
                node: fakeNode,
                datastreamIds: ["occ-sort-1"],
                filter: baseFilter,
            }], [baseFilter]);

            const pageQueryPlans = useMemo<EventQueryPlan[]>(() => {
                if (sortByTimeOnly) {
                    return [{
                        key: `time-${baseFilter}`,
                        node: fakeNode,
                        datastreamIds: ["occ-sort-1"],
                        filter: baseFilter,
                    }];
                }
                return [
                    "gammaAlarm=true AND neutronAlarm=true",
                    "gammaAlarm=true AND neutronAlarm=false",
                    "gammaAlarm=false AND neutronAlarm=true",
                    "gammaAlarm=false AND neutronAlarm=false",
                ].map((bucket, idx) => ({
                    key: `prio-${baseFilter}-${idx}`,
                    node: fakeNode,
                    datastreamIds: ["occ-sort-1"],
                    filter: `(${baseFilter}) AND (${bucket})`,
                }));
            }, [baseFilter, sortByTimeOnly]);

            const fetchPlanRows = useCallback(async () => [] as EventTableData[], []);
            const {rowCount} = useAbortableEventQueries({
                queryPlans,
                pageQueryPlans,
                page: 0,
                pageSize: 15,
                pageLoadedTime: "2026-11-25T12:00:00.000Z",
                disjointPriorityPlans: !sortByTimeOnly,
                prewarmBucketCounts: false,
                prefetchNextPage: false,
                fetchPlanRows,
            });

            return (
                <div>
                    <span data-testid="coalesced-count">{String(rowCount)}</span>
                    <button data-testid="toggle-sort" onClick={() => setSortByTimeOnly(prev => !prev)}>Toggle Sort</button>
                    <button data-testid="change-filter" onClick={() => setBaseFilter("maxGamma>=100")}>Change Filter</button>
                </div>
            );
        }

        cy.mount(<SortToggleHarness />);
        cy.wrap(null).should(() => {
            expect(countCalls.map(c => c.filter)).to.deep.equal(["maxGamma>=50"]);
        });

        // Toggle Priority -> Newest first WHILE maxGamma>=50 count is still in flight:
        // must coalesce onto the in-flight promise (zero aborts, zero duplicate count requests).
        cy.get('[data-testid="toggle-sort"]').click();
        cy.wait(50);
        cy.then(() => {
            expect(abortedFilters).to.deep.equal([]);
            expect(countCalls.map(c => c.filter)).to.deep.equal(["maxGamma>=50"]);
            resolvers.get("maxGamma>=50")?.(12);
        });
        cy.get('[data-testid="coalesced-count"]').should("have.text", "12");

        // Toggle Newest first -> Priority AFTER count settled: reuses settled count with zero extra count calls.
        cy.get('[data-testid="toggle-sort"]').click();
        cy.wait(50);
        cy.then(() => {
            expect(countCalls.map(c => c.filter)).to.deep.equal(["maxGamma>=50"]);
        });

        // Change filter to maxGamma>=100 -> immediately aborts any in-flight superseded count when replaced.
        cy.get('[data-testid="change-filter"]').click();
        cy.wrap(null).should(() => {
            expect(countCalls.map(c => c.filter)).to.deep.equal(["maxGamma>=50", "maxGamma>=100"]);
        });
    });

    it("coalesces simultaneous identical fetchObservationPlanCount calls onto a single upstream request", () => {
        let fetchCount = 0;
        let upstreamAborted = false;
        let resolveUpstream: ((res: Response) => void) | null = null;

        cy.window().then((win) => {
            cy.stub(win, "fetch").callsFake((_input: RequestInfo | URL, init?: RequestInit) => {
                fetchCount += 1;
                init?.signal?.addEventListener("abort", () => {
                    upstreamAborted = true;
                });
                return new Promise<Response>((resolve) => {
                    resolveUpstream = resolve;
                });
            });
        });

        const fakeNode: any = {
            id: "node-dedupe",
            name: "Local Node",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
        };
        const plan: EventQueryPlan = {
            key: "unread-plan",
            node: fakeNode,
            datastreamIds: ["occ-dedupe-1"],
            filter: "((gammaAlarm=true OR neutronAlarm=true) AND adjudicatedIdsCount=0) AND (endTime>'2026-11-15T02:12:32.834Z')",
        };

        cy.then(async () => {
            const c1 = new AbortController();
            const c2 = new AbortController();
            const p1 = fetchObservationPlanCount(plan, "2026-11-25T14:13:04.612Z", true, {
                signal: c1.signal,
                lowPriority: true,
                phenomenonTime: "2026-11-15T02:11:32.834Z/..",
            });
            const p2 = fetchObservationPlanCount(plan, "2026-11-25T14:13:04.612Z", true, {
                signal: c2.signal,
                lowPriority: true,
                phenomenonTime: "2026-11-15T02:11:32.834Z/..",
            });
            expect(fetchCount).to.equal(1);

            // Aborting caller 1 while caller 2 is still waiting must NOT abort the shared upstream fetch.
            c1.abort();
            let p1Aborted = false;
            try {
                await p1;
            } catch (err) {
                p1Aborted = isAbortRequestError(err);
            }
            expect(p1Aborted).to.equal(true);
            expect(upstreamAborted).to.equal(false);

            resolveUpstream?.(new Response(JSON.stringify({count: 7}), {
                status: 200,
                headers: {"Content-Type": "application/json"},
            }));
            const count2 = await p2;
            expect(count2).to.equal(7);
            expect(fetchCount).to.equal(1);
        });
    });

    it("preserves last known or optimistic rowCount on transient refreshCounts error even when advancing cutoff shifts filterKey", () => {
        let countMode: "initial" | "fail-503" | "recovered" = "initial";

        cy.window().then((win) => {
            cy.stub(win, "fetch").callsFake((input: RequestInfo | URL) => {
                const url = String(input);
                if (url.includes("/observations/count?")) {
                    if (countMode === "fail-503") {
                        return Promise.resolve(new Response("Service Unavailable", {status: 503}));
                    }
                    const count = countMode === "initial" ? 504 : 257;
                    return Promise.resolve(new Response(JSON.stringify({count}), {
                        status: 200,
                        headers: {"Content-Type": "application/json"},
                    }));
                }
                return Promise.resolve(new Response(JSON.stringify({items: []}), {
                    status: 200,
                    headers: {"Content-Type": "application/json"},
                }));
            });
        });

        const fakeNode: any = {
            id: "node-count-preserve",
            name: "Local Node",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
        };

        function CountPreservationHarness() {
            const queryPlans = useMemo<EventQueryPlan[]>(() => [{
                key: "unadjudicated-alarms",
                node: fakeNode,
                datastreamIds: ["occ-1"],
                filter: "(gammaAlarm=true OR neutronAlarm=true) AND adjudicatedIdsCount=0",
            }], []);

            const phenomenonTimeForCutoff = useCallback(
                (cutoff: string) => computeActiveAlarmPhenomenonTime(cutoff),
                [],
            );
            const fetchPlanRows = useCallback(async () => [] as EventTableData[], []);

            const {rowCount, setRowCount, countQueryError, refreshCounts} = useAbortableEventQueries({
                queryPlans,
                pageQueryPlans: queryPlans,
                page: 0,
                pageSize: 15,
                pageLoadedTime: "2026-12-06T20:00:00.000Z",
                phenomenonTimeForCutoff,
                fetchPlanRows,
            });

            return (
                <div>
                    <span data-testid="preserve-count">{String(rowCount)}</span>
                    <span data-testid="preserve-error">{String(countQueryError)}</span>
                    <button
                        data-testid="partial-bulk-503"
                        onClick={() => {
                            countMode = "fail-503";
                            setRowCount(previous => Math.max(0, previous - 247));
                            void refreshCounts("2026-12-06T20:02:00.000Z");
                        }}
                    >
                        Partial Bulk + 503
                    </button>
                    <button
                        data-testid="retry-503"
                        onClick={() => {
                            countMode = "fail-503";
                            void refreshCounts("2026-12-06T20:03:00.000Z");
                        }}
                    >
                        Retry 503
                    </button>
                    <button
                        data-testid="recover-count"
                        onClick={() => {
                            countMode = "recovered";
                            void refreshCounts("2026-12-06T20:04:00.000Z");
                        }}
                    >
                        Recover
                    </button>
                </div>
            );
        }

        cy.mount(<CountPreservationHarness />);
        cy.get('[data-testid="preserve-count"]').should("have.text", "504");
        cy.get('[data-testid="preserve-error"]').should("have.text", "false");

        // Partial bulk adjudication decrements optimistically to 257, advances cutoff (changing
        // phenomenonTimeForCutoff -> filterKey), and hits HTTP 503: must keep 257 (never 0) and flag countQueryError.
        cy.get('[data-testid="partial-bulk-503"]').click();
        cy.get('[data-testid="preserve-error"]').should("have.text", "true");
        cy.get('[data-testid="preserve-count"]').should("have.text", "257");

        // Another transient 503 on a subsequent cutoff refresh must STILL preserve 257.
        cy.get('[data-testid="retry-503"]').click();
        cy.get('[data-testid="preserve-error"]').should("have.text", "true");
        cy.get('[data-testid="preserve-count"]').should("have.text", "257");

        // Once the server recovers, countQueryError clears and settled count remains accurate.
        cy.get('[data-testid="recover-count"]').click();
        cy.get('[data-testid="preserve-error"]').should("have.text", "false");
        cy.get('[data-testid="preserve-count"]').should("have.text", "257");
    });
});
