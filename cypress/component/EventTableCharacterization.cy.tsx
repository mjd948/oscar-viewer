import React from "react";
import {configureStore} from "@reduxjs/toolkit";
import {Provider} from "react-redux";
import {AppRouterContext} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import EventTable from "../../src/app/_components/event-table/EventTable";
import eventDataReducer from "../../src/lib/state/EventDataSlice";
import oscarClientReducer from "../../src/lib/state/OSHSlice";
import eventPreviewReducer from "../../src/lib/state/EventPreviewSlice";
import {OCCUPANCY_PILLAR_DEF} from "../../src/lib/data/Constants";
import {DashboardReadStateFetch} from "../../src/lib/data/oscar/DashboardAlarmReadState";

function createTestStore() {
    return configureStore({
        reducer: {
            eventLogSlice: eventDataReducer,
            oscarClientSlice: oscarClientReducer,
            eventPreview: eventPreviewReducer,
        },
        middleware: getDefault => getDefault({serializableCheck: false}),
    });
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

function makeMockObs(
    id: string,
    occCount: number,
    datastreamId: string,
    endMs: number,
    gammaAlarm: boolean,
    neutronAlarm: boolean,
) {
    const startIso = new Date(endMs - 4_000).toISOString();
    const endIso = new Date(endMs).toISOString();
    return {
        id,
        properties: {
            id,
            "datastream@id": datastreamId,
            "foi@id": `foi-${datastreamId}`,
        },
        phenomenonTime: endIso,
        resultTime: endIso,
        result: {
            occupancyCount: String(occCount),
            startTime: startIso,
            endTime: endIso,
            maxGammaBackground: 100,
            maxGamma: gammaAlarm ? 1600 : 120,
            maxNeutron: neutronAlarm ? 24 : 1,
            gammaAlarm,
            neutronAlarm,
            adjudicatedIds: [],
            videoPaths: [],
        },
    };
}

describe("EventTable characterization invariants (pre-decomposition baseline)", () => {
    it("maintains server-wide O(1) Neutron /count across Page 0 -> Page 1 exclusions and keeps server sortingMode disabled", () => {
        cy.viewport(1400, 900);
        const nowMs = Date.now();
        const allRows = Array.from({length: 30}, (_, idx) => {
            const num = idx + 1;
            return makeMockObs(
                `obs-mp-n-${num}`,
                5000 + num,
                "ds-occ-mp",
                nowMs - num * 30_000,
                true,
                true,
            );
        });

        const neutronCountFilters: string[] = [];
        cy.window().then(win => {
            const origFetch = win.fetch.bind(win);
            cy.stub(win, "fetch").callsFake((input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                if (url.includes("/observations/count?")) {
                    const parsed = new URL(url);
                    const filter = parsed.searchParams.get("filter") ?? "";
                    if (filter.includes("gammaAlarm=true AND neutronAlarm=true")) {
                        return Promise.resolve(
                            new Response(JSON.stringify({count: 200}), {
                                status: 200,
                                headers: {"Content-Type": "application/json"},
                            }),
                        );
                    }
                    if (filter.includes("gammaAlarm=false AND neutronAlarm=true")) {
                        return Promise.resolve(
                            new Response(JSON.stringify({count: 212}), {
                                status: 200,
                                headers: {"Content-Type": "application/json"},
                            }),
                        );
                    }
                    if (filter.includes("gammaAlarm=true AND neutronAlarm=false")) {
                        return Promise.resolve(
                            new Response(JSON.stringify({count: 2516}), {
                                status: 200,
                                headers: {"Content-Type": "application/json"},
                            }),
                        );
                    }
                    if (filter.includes("(neutronAlarm=true)") && filter.includes("adjudicatedIdsCount=0")) {
                        neutronCountFilters.push(filter);
                        return Promise.resolve(
                            new Response(JSON.stringify({count: 412}), {
                                status: 200,
                                headers: {"Content-Type": "application/json"},
                            }),
                        );
                    }
                    return Promise.resolve(
                        new Response(JSON.stringify({count: 2928}), {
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
            id: "node-mp-char",
            name: "Port Alpha",
            address: "127.0.0.1",
            port: 8282,
            isDefaultNode: true,
            oshPathRoot: "/sensorhub",
            bucketsEndpoint: "/buckets",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
            fetchNodeControlStreams: async () => [],
            fetchDataStreamWithObservedProperty: async () => undefined,
            getObservationsApi: async () => ({
                searchObservations: async (obsFilter: any, limit = 15, offset = 0) => {
                    const filterStr = decodeURIComponent(obsFilter?.props?.filter ?? "");
                    const matched = filterStr.includes("gammaAlarm=true AND neutronAlarm=true")
                        ? allRows.slice(offset, offset + limit)
                        : [];
                    return {fetchData: async () => matched};
                },
            }),
        };

        const laneMap = new Map<string, any>([
            [
                "Lane1",
                {
                    laneName: "Lane1",
                    parentNode: fakeNode,
                    isRS350Backpack: false,
                    datastreams: [
                        {
                            properties: {
                                id: "ds-occ-mp",
                                "system@id": "sys-Lane1",
                                observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                            },
                        },
                    ],
                    controlStreams: [],
                    datastreamSourceMap: new Map(),
                    findDataStreamByObsProperty: () => null,
                    lookupSystemIdFromDataStreamId: () => "sys-Lane1",
                },
            ],
        ]);

        const store = createTestStore();
        cy.mount(
            <AppRouterContext.Provider value={createMockRouter()}>
                <Provider store={store}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                laneMapRef: {current: laneMap},
                                laneMapReady: true,
                                readyLaneNames: new Set(["Lane1"]),
                                activeViewKey: null,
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

        cy.get(".MuiDataGrid-row").should("have.length", 15);
        cy.contains(".MuiDataGrid-row", "5001").should("exist");

        // Server-paginated mode disables client column sorting across data columns
        cy.get('.MuiDataGrid-columnHeader[data-field="occupancyCount"]').should(
            "not.have.class",
            "MuiDataGrid-columnHeader--sortable",
        );
        cy.get('.MuiDataGrid-columnHeader[data-field="status"]').should(
            "not.have.class",
            "MuiDataGrid-columnHeader--sortable",
        );

        // Select all filtered -> O(1) Neutron /observations/count with neutronAlarm=true AND adjudicatedIdsCount=0
        cy.contains("button", /select all filtered/i).click();
        cy.contains("button", /adjudicate.*2,?928/i).should("be.visible");
        cy.then(() => {
            expect(neutronCountFilters.length).to.be.at.least(1);
            expect(neutronCountFilters[0]).to.include("neutronAlarm=true");
            expect(neutronCountFilters[0]).to.include("adjudicatedIdsCount=0");
        });

        // Uncheck Neutron row 5001 on Page 0 -> 2,927 selected, 411 Neutron
        cy.contains(".MuiDataGrid-row", "5001").find('[type="checkbox"]').click();
        cy.contains("button", /adjudicate.*2,?927/i).should("be.visible");

        // Navigate to Page 1 -> rows 5016..5030 load and remain checked under Select all filtered
        cy.get('button[aria-label="Go to next page"]').click();
        cy.contains(".MuiDataGrid-row", "5016").should("exist");
        cy.contains(".MuiDataGrid-row", "5016").find('[type="checkbox"]').should("be.checked");

        // Uncheck Neutron row 5016 on Page 1 -> 2,926 selected, 410 Neutron across pages
        cy.contains(".MuiDataGrid-row", "5016").find('[type="checkbox"]').click();
        cy.contains("button", /adjudicate.*2,?926/i).should("be.visible").click();
        cy.get('[data-testid="bulk-neutron-warning-alert"]')
            .should("be.visible")
            .and("contain.text", "410");
        cy.get('[data-testid="bulk-neutron-confirm-checkbox"]')
            .closest("label")
            .should("contain.text", "410");

        // Close dialog and navigate back to Page 0 -> excluded Page 0 row 5001 stays unchecked
        cy.contains("button", /^cancel$/i).click();
        cy.get('button[aria-label="Go to previous page"]').click();
        cy.contains(".MuiDataGrid-row", "5001").should("exist");
        cy.contains(".MuiDataGrid-row", "5001").find('[type="checkbox"]').should("not.be.checked");
    });

    it("shows UpSet truncation warning in BulkAdjudicationDialog, enables client sorting while UpSet mask is active, and clears filter/selection on collapse", () => {
        cy.viewport(1400, 900);
        const nowMs = Date.now();
        // 1,000 Gamma-only alarms hit MAX_UPSET_SUMMARY_EVENTS so upSetFetchState.capped becomes true when /count returns 1250
        const thousandGammaAlarms = Array.from({length: 1000}, (_, idx) =>
            makeMockObs(
                `obs-upset-cap-${idx + 1}`,
                8000 + idx + 1,
                "ds-occ-upset-cap",
                nowMs - (idx + 1) * 10_000,
                true,
                false,
            ),
        );

        cy.window().then(win => {
            const origFetch = win.fetch.bind(win);
            cy.stub(win, "fetch").callsFake((input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                if (url.includes("/observations/count?")) {
                    const parsed = new URL(url);
                    const filter = parsed.searchParams.get("filter") ?? "";
                    if (filter.includes("gammaAlarm=true AND neutronAlarm=false")) {
                        return Promise.resolve(
                            new Response(JSON.stringify({count: 1250}), {
                                status: 200,
                                headers: {"Content-Type": "application/json"},
                            }),
                        );
                    }
                    if (
                        filter.includes("gammaAlarm=true AND neutronAlarm=true")
                        || filter.includes("gammaAlarm=false AND neutronAlarm=true")
                        || filter.includes("gammaAlarm=false AND neutronAlarm=false")
                    ) {
                        return Promise.resolve(
                            new Response(JSON.stringify({count: 0}), {
                                status: 200,
                                headers: {"Content-Type": "application/json"},
                            }),
                        );
                    }
                    return Promise.resolve(
                        new Response(JSON.stringify({count: 1250}), {
                            status: 200,
                            headers: {"Content-Type": "application/json"},
                        }),
                    );
                }
                return origFetch(input, init);
            });
        });

        const fakeNode: any = {
            id: "node-upset-cap",
            name: "Port Gamma",
            address: "127.0.0.1",
            port: 8282,
            isDefaultNode: true,
            oshPathRoot: "/sensorhub",
            bucketsEndpoint: "/buckets",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
            fetchNodeControlStreams: async () => [],
            fetchDataStreamWithObservedProperty: async () => undefined,
            getObservationsApi: async () => ({
                searchObservations: async (obsFilter: any, limit = 15, offset = 0) => {
                    const filterStr = decodeURIComponent(obsFilter?.props?.filter ?? "");
                    if (
                        filterStr.includes("gammaAlarm=true AND neutronAlarm=true")
                        || filterStr.includes("gammaAlarm=false AND neutronAlarm=true")
                        || filterStr.includes("gammaAlarm=false AND neutronAlarm=false")
                    ) {
                        return {fetchData: async () => []};
                    }
                    return {fetchData: async () => thousandGammaAlarms.slice(offset, offset + limit)};
                },
            }),
        };

        const laneMap = new Map<string, any>([
            [
                "Lane1",
                {
                    laneName: "Lane1",
                    parentNode: fakeNode,
                    isRS350Backpack: false,
                    datastreams: [
                        {
                            properties: {
                                id: "ds-occ-upset-cap",
                                "system@id": "sys-Lane1",
                                observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                            },
                        },
                    ],
                    controlStreams: [],
                    datastreamSourceMap: new Map(),
                    findDataStreamByObsProperty: () => null,
                    lookupSystemIdFromDataStreamId: () => "sys-Lane1",
                },
            ],
        ]);

        const store = createTestStore();
        cy.mount(
            <AppRouterContext.Provider value={createMockRouter()}>
                <Provider store={store}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                laneMapRef: {current: laneMap},
                                laneMapReady: true,
                                readyLaneNames: new Set(["Lane1"]),
                                activeViewKey: null,
                                viewError: null,
                                scopedHref: (href: string) => href,
                            } as any}
                        >
                            <EventTable tableMode="eventlog" laneMap={laneMap} />
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </Provider>
            </AppRouterContext.Provider>,
        );

        cy.get(".MuiDataGrid-row").should("have.length", 15);
        // Before UpSet mask: server sortingMode => columns are not sortable
        cy.get('.MuiDataGrid-columnHeader[data-field="occupancyCount"]').should(
            "not.have.class",
            "MuiDataGrid-columnHeader--sortable",
        );

        // Expand UpSet -> capped note appears (1,000 of 1,250)
        cy.get('[data-testid="event-log-upset-summary"]').click();
        cy.get('[data-testid="event-log-upset-plot"]').should("be.visible");
        cy.get('[data-testid="event-log-upset-capped-note"]')
            .should("be.visible")
            .and("contain.text", "1,000")
            .and("contain.text", "1,250");

        // Select Gamma-only bar -> UpSet mask active, client sorting enabled
        cy.get('[data-testid="upset-col-btn-Gamma"]').click();
        cy.get('.MuiDataGrid-columnHeader[data-field="occupancyCount"]').should(
            "have.class",
            "MuiDataGrid-columnHeader--sortable",
        );

        // Select all filtered under capped UpSet -> targets 1,000 and surfaces truncation warning in BulkAdjudicationDialog
        cy.contains("button", /select all filtered/i).click();
        cy.contains("button", /adjudicate.*1,?000/i).should("be.visible").click();
        cy.get('[data-testid="bulk-adjudication-truncated-warning"]').should("be.visible");
        cy.contains("button", /^cancel$/i).click();

        // Collapse UpSet section -> clears UpSet mask & selection, and restores server sortingMode
        cy.get('[data-testid="event-log-upset-summary"]').click();
        cy.contains("button", /adjudicate.*1,?000/i).should("not.exist");
        cy.get('.MuiDataGrid-columnHeader[data-field="occupancyCount"]').should(
            "not.have.class",
            "MuiDataGrid-columnHeader--sortable",
        );
    });

    it("issues zero extra unread reconciliation /count calls on Page 0 -> Page 1 and reconciles unread count when widening time window", () => {
        cy.viewport(1400, 900);
        const nowMs = Date.now();
        // Watermark 3 hours ago; 5 alarms inside 15m + 20 alarms between 30m and 2h ago = 25 post-watermark unread alarms
        const watermarkMs = nowMs - 3 * 3_600_000;
        const recentAlarms = Array.from({length: 5}, (_, idx) =>
            makeMockObs(
                `obs-unread-recent-${idx + 1}`,
                6001 + idx,
                "ds-occ-unread",
                nowMs - (idx + 1) * 60_000,
                true,
                false,
            ),
        );
        const olderPostWatermarkAlarms = Array.from({length: 20}, (_, idx) =>
            makeMockObs(
                `obs-unread-older-${idx + 1}`,
                6101 + idx,
                "ds-occ-unread",
                nowMs - (30 + idx * 3) * 60_000,
                true,
                false,
            ),
        );
        const allAlarms = [...recentAlarms, ...olderPostWatermarkAlarms];

        const matchesWindowAndFilter = (item: any, filterStr: string, phenomenonTimeStr: string): boolean => {
            const endMs = Date.parse(item.result.endTime);
            if (phenomenonTimeStr) {
                const floorMs = Date.parse(phenomenonTimeStr.split("/")[0]);
                if (Number.isFinite(floorMs) && endMs < floorMs) return false;
            }
            const watermarkMatch = filterStr.match(/endTime>'([^']+)'/);
            if (watermarkMatch) {
                const wmMs = Date.parse(watermarkMatch[1]);
                if (Number.isFinite(wmMs) && endMs <= wmMs) return false;
            }
            if (filterStr.includes("gammaAlarm=true AND neutronAlarm=true")) return false;
            if (filterStr.includes("gammaAlarm=false AND neutronAlarm=true")) return false;
            if (filterStr.includes("gammaAlarm=false AND neutronAlarm=false")) return false;
            return true;
        };

        const countCalls: string[] = [];
        cy.window().then(win => {
            const origFetch = win.fetch.bind(win);
            cy.stub(win, "fetch").callsFake((input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                if (url.includes("/observations/count?")) {
                    countCalls.push(url);
                    const parsed = new URL(url);
                    const filterStr = parsed.searchParams.get("filter") ?? "";
                    const phenomenonTimeStr = parsed.searchParams.get("phenomenonTime") ?? "";
                    const count = allAlarms.filter(item =>
                        matchesWindowAndFilter(item, filterStr, phenomenonTimeStr),
                    ).length;
                    return Promise.resolve(
                        new Response(JSON.stringify({count}), {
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
                    revision: 4,
                    updatedAt: new Date().toISOString(),
                    lanes: {
                        Lane1: {
                            acknowledgedThroughMs: watermarkMs,
                            readKeys: [],
                        },
                    },
                }),
                {status: 200, headers: {ETag: '"rev-4"', "Content-Type": "application/json"}},
            );

        const fakeNode: any = {
            id: "node-unread-reconcile",
            name: "Port Unread",
            address: "127.0.0.1",
            port: 8282,
            isDefaultNode: true,
            oshPathRoot: "/sensorhub",
            bucketsEndpoint: "/buckets",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
            fetchNodeControlStreams: async () => [],
            fetchDataStreamWithObservedProperty: async () => undefined,
            getObservationsApi: async () => ({
                searchObservations: async (obsFilter: any, limit = 15, offset = 0) => {
                    const filterStr = decodeURIComponent(obsFilter?.props?.filter ?? "");
                    const phenomenonTimeStr = String(obsFilter?.props?.phenomenonTime ?? "");
                    const matched = allAlarms
                        .filter(item => matchesWindowAndFilter(item, filterStr, phenomenonTimeStr))
                        .slice(offset, offset + limit);
                    return {fetchData: async () => matched};
                },
            }),
        };

        const laneMap = new Map<string, any>([
            [
                "Lane1",
                {
                    laneName: "Lane1",
                    parentNode: fakeNode,
                    isRS350Backpack: false,
                    datastreams: [
                        {
                            properties: {
                                id: "ds-occ-unread",
                                "system@id": "sys-Lane1",
                                observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                            },
                        },
                    ],
                    controlStreams: [],
                    datastreamSourceMap: new Map(),
                    findDataStreamByObsProperty: () => null,
                    lookupSystemIdFromDataStreamId: () => "sys-Lane1",
                },
            ],
        ]);

        const store = createTestStore();
        cy.mount(
            <AppRouterContext.Provider value={createMockRouter()}>
                <Provider store={store}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                laneMapRef: {current: laneMap},
                                laneMapReady: true,
                                readyLaneNames: new Set(["Lane1"]),
                                activeViewKey: null,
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

        // Initial 15d load settles with 25 unread alarms across 2 pages
        cy.get(".MuiDataGrid-row").should("have.length", 15);
        cy.contains(".MuiDataGrid-row", "6001").should("exist");
        cy.wrap(null).should(() => {
            expect(store.getState().eventLogSlice.dashboardUnreadAlarmCount).to.equal(25);
        });

        let watermarkCountCallsBeforePage1 = 0;
        let totalCountCallsBeforePage1 = 0;
        cy.wait(100).then(() => {
            watermarkCountCallsBeforePage1 = countCalls.filter(u => decodeURIComponent(u).includes("endTime>")).length;
            totalCountCallsBeforePage1 = countCalls.length;
            expect(watermarkCountCallsBeforePage1).to.equal(1);
        });

        // Navigate Page 0 -> Page 1: ZERO extra /observations/count calls (both unread watermark and bucket/total!)
        cy.get('button[aria-label="Go to next page"]').click();
        cy.get(".MuiDataGrid-row").should("have.length", 10);
        cy.contains(".MuiDataGrid-row", "6111").should("exist");
        cy.wait(100).then(() => {
            const watermarkAfterPage1 = countCalls.filter(u => decodeURIComponent(u).includes("endTime>")).length;
            expect(watermarkAfterPage1).to.equal(watermarkCountCallsBeforePage1);
            expect(countCalls.length).to.equal(totalCountCallsBeforePage1);
        });

        // Narrow window to 15m -> unread count drops to 5
        cy.get('[data-testid="toolbar-time-window-15m"]').click();
        cy.get(".MuiDataGrid-row").should("have.length", 5);
        cy.wrap(null).should(() => {
            expect(store.getState().eventLogSlice.dashboardUnreadAlarmCount).to.equal(5);
        });

        // Widen back to 15d -> unread reconciliation re-runs and restores count to 25
        cy.get('[data-testid="toolbar-time-window-15d"]').click();
        cy.get(".MuiDataGrid-row").should("have.length", 15);
        cy.wrap(null).should(() => {
            expect(store.getState().eventLogSlice.dashboardUnreadAlarmCount).to.equal(25);
        });
    });

    it("computes Vehicle Search summary chip distinctLanes and distinctNodes from filtered vehicleFilteredRows rather than raw federated summary", () => {
        cy.viewport(1400, 900);
        cy.window().then(win => {
            const origFetch = win.fetch.bind(win);
            cy.stub(win, "fetch").callsFake(async (input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                if (url.includes("/observations/count")) {
                    return new Response(JSON.stringify({count: 0}), {
                        status: 200,
                        headers: {"Content-Type": "application/json"},
                    });
                }
                if (url.includes("/adjudication/vehicle-search")) {
                    const isNodeB = url.includes("198.51.100.32");
                    const pass = isNodeB
                        ? {
                            laneUid: "urn:osh:lane2",
                            laneName: "Lane2",
                            datastreamId: "ds-occ-lane2",
                            occupancyObsId: "obs-veh-b",
                            occupancyCount: 902,
                            systemType: "Rapiscan RPM",
                            startTime: "2026-11-15T10:10:00.000Z",
                            endTime: "2026-11-15T10:10:06.000Z",
                            samplingTime: "2026-11-15T10:10:00.000Z",
                            durationSeconds: 6,
                            gammaAlarm: true,
                            neutronAlarm: false,
                            alarmCategoryCode: "",
                            alarmStatusLabel: "Gamma",
                            emlAutoReleased: false,
                            maxGammaCount: 1500,
                            maxNeutronCount: 1,
                            neutronBackground: 1,
                            vehicleId: "MSCU1234567",
                            normalizedVehicleId: "MSCU1234567",
                            vehicleIdSource: "ocr",
                            confirmedIsotopes: [],
                            videoPaths: [],
                            webIdAnalyses: [],
                            adjudications: [],
                        }
                        : {
                            laneUid: "urn:osh:lane1",
                            laneName: "Lane1",
                            datastreamId: "ds-occ-lane1",
                            occupancyObsId: "obs-veh-a",
                            occupancyCount: 901,
                            systemType: "Rapiscan RPM",
                            startTime: "2026-11-15T10:05:00.000Z",
                            endTime: "2026-11-15T10:05:06.000Z",
                            samplingTime: "2026-11-15T10:05:00.000Z",
                            durationSeconds: 6,
                            gammaAlarm: true,
                            neutronAlarm: false,
                            alarmCategoryCode: "",
                            alarmStatusLabel: "Gamma",
                            emlAutoReleased: false,
                            maxGammaCount: 1800,
                            maxNeutronCount: 2,
                            neutronBackground: 1,
                            vehicleId: "MSCU1234567",
                            normalizedVehicleId: "MSCU1234567",
                            vehicleIdSource: "ocr",
                            confirmedIsotopes: [],
                            videoPaths: [],
                            webIdAnalyses: [],
                            adjudications: [],
                        };
                    return new Response(
                        JSON.stringify({
                            vehicleId: "MSCU1234567",
                            normalizedVehicleId: "MSCU1234567",
                            matchMode: "contains",
                            passes: [pass],
                        }),
                        {status: 200, headers: {"Content-Type": "application/json"}},
                    );
                }
                if (url.includes("/cargo-uff/info")) {
                    return new Response(JSON.stringify({enabled: false}), {
                        status: 200,
                        headers: {"Content-Type": "application/json"},
                    });
                }
                return origFetch(input, init);
            });
        });

        const makeFakeNode = (id: string, name: string, host: string): any => ({
            id,
            name,
            address: host,
            port: 8282,
            isDefaultNode: id === "node-veh-a",
            oshPathRoot: "/sensorhub",
            bucketsEndpoint: "/buckets",
            getConnectedSystemsEndpoint: () => `https://${host}:8282/sensorhub/api`,
            getBasicAuthHeader: () => ({}),
            fetchNodeControlStreams: async () => [],
            fetchDataStreamWithObservedProperty: async () => undefined,
            getObservationsApi: async () => ({
                searchObservations: async () => ({fetchData: async () => []}),
            }),
        });

        const nodeA = makeFakeNode("node-veh-a", "Port Alpha", "198.51.100.31");
        const nodeB = makeFakeNode("node-veh-b", "Port Beta", "198.51.100.32");

        const laneMap = new Map<string, any>([
            [
                "Lane1",
                {
                    laneName: "Lane1",
                    parentNode: nodeA,
                    isRS350Backpack: false,
                    datastreams: [
                        {
                            properties: {
                                id: "ds-occ-lane1",
                                "system@id": "sys-Lane1",
                                observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                            },
                        },
                    ],
                    controlStreams: [],
                    datastreamSourceMap: new Map(),
                    findDataStreamByObsProperty: () => null,
                    lookupSystemIdFromDataStreamId: () => "sys-Lane1",
                },
            ],
            [
                "Lane2",
                {
                    laneName: "Lane2",
                    parentNode: nodeB,
                    isRS350Backpack: false,
                    datastreams: [
                        {
                            properties: {
                                id: "ds-occ-lane2",
                                "system@id": "sys-Lane2",
                                observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                            },
                        },
                    ],
                    controlStreams: [],
                    datastreamSourceMap: new Map(),
                    findDataStreamByObsProperty: () => null,
                    lookupSystemIdFromDataStreamId: () => "sys-Lane2",
                },
            ],
        ]);

        const store = createTestStore();
        cy.mount(
            <AppRouterContext.Provider value={createMockRouter()}>
                <Provider store={store}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                laneMapRef: {current: laneMap},
                                laneMapReady: true,
                                readyLaneNames: new Set(["Lane1", "Lane2"]),
                                activeViewKey: null,
                                viewError: null,
                                scopedHref: (href: string) => href,
                            } as any}
                        >
                            <EventTable tableMode="eventlog" laneMap={laneMap} />
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </Provider>
            </AppRouterContext.Provider>,
        );

        // Submit vehicle search returning 2 passes across 2 lanes and 2 nodes
        cy.get('[data-testid="vehicle-id-search-input"]').type("MSCU1234567");
        cy.get('[data-testid="vehicle-id-search-submit"]').click();

        cy.get('[data-testid="vehicle-search-summary-chip"]')
            .should("be.visible")
            .and("contain.text", "2 pass(es) across 2 lane(s) · 2 node(s)");
        cy.get(".MuiDataGrid-row").should("have.length", 2);
        // Client-paged Vehicle Search mode enables sorting
        cy.get('.MuiDataGrid-columnHeader[data-field="occupancyCount"]').should(
            "have.class",
            "MuiDataGrid-columnHeader--sortable",
        );

        // Apply Advanced Filter restricting to Lane1 -> summary chip MUST recalculate from vehicleFilteredRows (1 pass, 1 lane, 1 node)
        cy.contains("button", /filters/i).click();
        cy.get('[role="dialog"]').within(() => {
            cy.contains("button", /add condition/i).click();
            cy.get('[role="combobox"][id^="event-filter-field-"]').first().click();
        });
        cy.contains('[role="option"]', /^lane id$/i).click();
        cy.get('[role="dialog"]').within(() => {
            cy.get('[role="combobox"][id^="event-filter-value-"]').first().click();
        });
        cy.contains('[role="option"]', "Lane1").click();
        cy.get('[role="dialog"]').within(() => {
            cy.contains("button", /apply/i).click();
        });

        cy.get(".MuiDataGrid-row").should("have.length", 1);
        cy.get('[data-testid="vehicle-search-summary-chip"]')
            .should("contain.text", "1 pass(es) across 1 lane(s) · 1 node(s)");

        // Clear vehicle search -> returns to server sortingMode
        cy.get('[data-testid="vehicle-id-search-clear"]').click();
        cy.get('.MuiDataGrid-columnHeader[data-field="occupancyCount"]').should(
            "not.have.class",
            "MuiDataGrid-columnHeader--sortable",
        );
    });
});
