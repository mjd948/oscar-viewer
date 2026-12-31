import React from "react";
import {configureStore} from "@reduxjs/toolkit";
import {Provider} from "react-redux";
import {Box, ThemeProvider} from "@mui/material";
import {DataGrid, GridColDef} from "@mui/x-data-grid";
import {AppRouterContext} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import {getTheme} from "../../src/app/style/theme";
import CustomToolbar from "../../src/app/_components/CustomToolbar";
import EventTable from "../../src/app/_components/event-table/EventTable";
import NationalDatePicker from "../../src/app/_components/national/NationalDatePicker";
import {
    getDataGridLocaleText,
    loadDataGridLocaleText,
} from "../../src/app/utils/LocaleUtils";
import {
    clearFilteredEventLogSnapshot,
    setFilteredEventLogSnapshot,
} from "../../src/lib/data/oscar/SavedEventQueries";
import {createEventFilterGroup} from "../../src/lib/data/oscar/EventFilter";
import {EventTableData} from "../../src/lib/data/oscar/TableHelpers";
import eventDataReducer from "../../src/lib/state/EventDataSlice";
import oscarClientReducer from "../../src/lib/state/OSHSlice";
import eventPreviewReducer from "../../src/lib/state/EventPreviewSlice";
import {ADJ_DEF, OCCUPANCY_PILLAR_DEF} from "../../src/lib/data/Constants";

function createTestStore() {
    return configureStore({
        reducer: {
            eventLogSlice: eventDataReducer,
            oscarClientSlice: oscarClientReducer,
            eventPreview: eventPreviewReducer,
        },
        middleware: (getDefault) => getDefault({serializableCheck: false}),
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
    adjudicatedIds: string[] = [],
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
            maxGamma: gammaAlarm ? 1700 : 120,
            maxNeutron: neutronAlarm ? 28 : 1,
            gammaAlarm,
            neutronAlarm,
            adjudicatedIds,
            videoPaths: [],
        },
    };
}

describe("MUI v9 & MUI X v9 migration guardrails", () => {
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem("language", "en");
        sessionStorage.clear();
        clearFilteredEventLogSnapshot();
    });

    it("renders CustomToolbar with explicit showToolbar, preserved testids, WAI-ARIA roving tabindex, filter select, and density menu", () => {
        cy.viewport(1400, 800);
        const onSelectTimeWindowPreset = cy.stub().as("onSelectTimeWindowPreset");
        const onOpenSavedQueries = cy.stub().as("onOpenSavedQueries");
        const onResetQuery = cy.stub().as("onResetQuery");
        const onToggleUnreadOnly = cy.stub().as("onToggleUnreadOnly");
        const onToggleSortByTimeOnly = cy.stub().as("onToggleSortByTimeOnly");

        const columns: GridColDef[] = [
            {field: "laneId", headerName: "Lane ID", width: 140},
            {field: "status", headerName: "Status", width: 160},
        ];
        const rows = [
            {id: 1, laneId: "Lane 1", status: "Gamma"},
            {id: 2, laneId: "Lane 2", status: "Neutron"},
        ];

        const timeWindowOptions = [
            {value: "15m", label: "15m"},
            {value: "24h", label: "24h"},
            {value: "7d", label: "7d"},
            {value: "15d", label: "15d"},
            {value: "all", label: "All"},
        ] as const;

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <Box sx={{height: 460, width: "100%"}}>
                        <DataGrid
                            rows={rows}
                            columns={columns}
                            showToolbar
                            slots={{toolbar: CustomToolbar}}
                            slotProps={{
                                toolbar: {
                                    hideClientFilterButton: false,
                                    timeWindowOptions,
                                    timeWindowPreset: "15d",
                                    onSelectTimeWindowPreset,
                                    onOpenSavedQueries,
                                    savedQueryCount: 2,
                                    hasActiveQuery: true,
                                    onResetQuery,
                                    unreadOnly: false,
                                    onToggleUnreadOnly,
                                    sortByTimeOnly: false,
                                    onToggleSortByTimeOnly,
                                },
                            }}
                        />
                    </Box>
                </LanguageProvider>
            </ThemeProvider>,
        );

        // Verify explicit showToolbar mounts CustomToolbar with all preserved data-testids
        cy.get('[data-testid="toolbar-time-window-group"]').should("be.visible");
        cy.get('[data-testid="toolbar-time-window-15m"]').should("be.visible").click();
        cy.get("@onSelectTimeWindowPreset").should("have.been.calledWith", "15m");
        cy.get('button[aria-label="Show filters"]').should("be.visible");
        cy.get('[data-testid="saved-queries-btn"]').should("be.visible").click();
        cy.get("@onOpenSavedQueries").should("have.been.calledOnce");
        cy.get('[data-testid="reset-event-query-btn"]').should("be.visible").click();
        cy.get("@onResetQuery").should("have.been.calledOnce");
        cy.get('[data-testid="toolbar-density-btn"]').should("be.visible");
        cy.get('[data-testid="toolbar-unread-only"]').should("be.visible").click();
        cy.get("@onToggleUnreadOnly").should("have.been.calledOnce");
        cy.get('[data-testid="toolbar-sort-time-only"]').should("be.visible").click();
        cy.get("@onToggleSortByTimeOnly").should("have.been.calledOnce");

        // Verify WAI-ARIA roving tabindex inside MUI X v9 <Toolbar> / <ToolbarButton>
        cy.contains("button", /^columns$/i).focus().should("have.focus");
        cy.focused().trigger("keydown", {key: "ArrowRight", code: "ArrowRight", bubbles: true});
        cy.get('button[aria-label="Show filters"]').should("have.focus").and("have.attr", "tabindex", "0");
        cy.contains("button", /^columns$/i).should("have.attr", "tabindex", "-1");

        // Verify FilterPanelTrigger opens .MuiDataGrid-filterForm with MUI Select (not native select)
        cy.get('button[aria-label="Show filters"]').click();
        cy.get(".MuiDataGrid-filterForm").should("be.visible");
        cy.get(".MuiDataGrid-filterForm .MuiSelect-select").should("have.length.at.least", 2);
        cy.get('button[aria-label="Hide filters"]').click();

        // Verify localized Density menu updates grid density cleanly
        cy.get('[data-testid="toolbar-density-btn"]').click();
        cy.get('[data-testid="toolbar-density-compact"]').should("be.visible").click();
        cy.get(".MuiDataGrid-root").should("have.class", "MuiDataGrid-root--densityCompact");
        cy.get('[data-testid="toolbar-density-btn"]').click();
        cy.get('[data-testid="toolbar-density-comfortable"]').should("be.visible").click();
        cy.get(".MuiDataGrid-root").should("have.class", "MuiDataGrid-root--densityComfortable");
        cy.get('[data-testid="toolbar-density-btn"]').click();
        cy.get('[data-testid="toolbar-density-standard"]').should("be.visible").click();
        cy.get(".MuiDataGrid-root").should("have.class", "MuiDataGrid-root--densityStandard");

        // Verify ColumnsPanelTrigger opens columns management panel
        cy.contains("button", /^columns$/i).click();
        cy.get(".MuiDataGrid-columnsManagement").should("be.visible");
    });

    it("preserves Neutron bulk-adjudication safety across MUI X v9 indeterminate-to-select-all header checkbox transitions", () => {
        cy.viewport(1400, 900);
        const nowMs = Date.now();
        const pageObs = [
            makeMockObs("obs-v9-neutron", 8101, "ds-occ-v9", nowMs - 60_000, false, true, []),
            makeMockObs("obs-v9-gamma-1", 8102, "ds-occ-v9", nowMs - 120_000, true, false, []),
            makeMockObs("obs-v9-gamma-2", 8103, "ds-occ-v9", nowMs - 180_000, true, false, []),
            makeMockObs("obs-v9-adj-done", 8104, "ds-occ-v9", nowMs - 240_000, true, false, ["adj-already-1"]),
        ];

        cy.window().then((win) => {
            const origFetch = win.fetch.bind(win);
            cy.stub(win, "fetch").callsFake(async (input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                if (url.includes("/observations/count")) {
                    const decoded = decodeURIComponent(url);
                    if (decoded.includes("gammaAlarm=true AND neutronAlarm=true")) {
                        return new Response(JSON.stringify({count: 0}), {status: 200, headers: {"Content-Type": "application/json"}});
                    }
                    if (decoded.includes("gammaAlarm=false AND neutronAlarm=true")) {
                        return new Response(JSON.stringify({count: 1}), {status: 200, headers: {"Content-Type": "application/json"}});
                    }
                    if (decoded.includes("gammaAlarm=true AND neutronAlarm=false")) {
                        return new Response(JSON.stringify({count: 3}), {status: 200, headers: {"Content-Type": "application/json"}});
                    }
                    return new Response(JSON.stringify({count: pageObs.length}), {
                        status: 200,
                        headers: {"Content-Type": "application/json"},
                    });
                }
                return origFetch(input, init);
            });
        });

        const fakeNode: any = {
            id: "node-v9-neutron",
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
                searchObservations: async (obsFilter: any) => {
                    const filterStr = decodeURIComponent(obsFilter?.props?.filter ?? "");
                    const matched = pageObs.filter((item) => {
                        if (filterStr.includes("gammaAlarm=true AND neutronAlarm=true")) {
                            return item.result.gammaAlarm && item.result.neutronAlarm;
                        }
                        if (filterStr.includes("gammaAlarm=false AND neutronAlarm=true")) {
                            return !item.result.gammaAlarm && item.result.neutronAlarm;
                        }
                        if (filterStr.includes("gammaAlarm=true AND neutronAlarm=false")) {
                            return item.result.gammaAlarm && !item.result.neutronAlarm;
                        }
                        return true;
                    });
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
                                id: "ds-occ-v9",
                                "system@id": "sys-Lane1",
                                observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                            },
                        },
                    ],
                    controlStreams: [
                        {
                            properties: {
                                id: "cs-adj-v9",
                                controlledProperties: [{definition: ADJ_DEF}],
                            },
                        },
                    ],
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
                    <ThemeProvider theme={getTheme("light")}>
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
                                <EventTable tableMode="eventlog" laneMap={laneMap} viewAdjudicated />
                            </DataSourceContext.Provider>
                        </LanguageProvider>
                    </ThemeProvider>
                </Provider>
            </AppRouterContext.Provider>,
        );

        cy.get(".MuiDataGrid-row").should("have.length", 4);

        // Select one Gamma row -> header checkbox becomes indeterminate
        cy.contains(".MuiDataGrid-row", "8102").find('input[type="checkbox"]').click();
        cy.contains("button", /adjudicate.*1/i).should("be.visible");

        // Click header checkbox while indeterminate: MUI X v9 selects ALL selectable open rows (3: 1 Neutron + 2 Gamma), excluding already-adjudicated row 8104
        cy.get('.MuiDataGrid-columnHeaderCheckbox input[type="checkbox"]').click();
        cy.contains("button", /adjudicate.*3/i).should("be.visible").click();

        // BulkAdjudicationDialog MUST detect the Neutron alarm and require explicit checkbox confirmation before Submit unlocks
        cy.get('[data-testid="bulk-neutron-warning-alert"]')
            .should("be.visible")
            .and("contain.text", "1");
        cy.get('[role="dialog"]').within(() => {
            cy.get('[role="combobox"]').first().click();
        });
        cy.contains('[role="option"]', "Code 1:").click();
        cy.get('[data-testid="bulk-adjudication-submit-btn"]').should("be.disabled");

        cy.get('[data-testid="bulk-neutron-confirm-checkbox"]').click();
        cy.get('[data-testid="bulk-adjudication-submit-btn"]').should("not.be.disabled");

        // Close dialog and click header checkbox again -> cleanly deselects all rows
        cy.contains("button", /^cancel$/i).click();
        cy.get('.MuiDataGrid-columnHeaderCheckbox input[type="checkbox"]').click();
        cy.contains("button", /adjudicate.*\d/i).should("not.exist");
    });

    it("restores /event-log cachedSnapshot at Page 1 without resetting to Page 0 under MUI X v9", () => {
        cy.viewport(1400, 900);
        const nowIso = new Date().toISOString();
        const restoredFilter = createEventFilterGroup();
        restoredFilter.children.push({
            kind: "rule",
            id: "r-lane1",
            field: "laneId",
            operator: "equals",
            value: "Lane1",
        });

        const page1Rows: EventTableData[] = Array.from({length: 10}, (_, idx) => {
            const num = 9101 + idx;
            return {
                id: num,
                laneId: "Lane1",
                parentNode: "Port Alpha",
                dataStreamId: "ds-occ-restore",
                occupancyObsId: `obs-restore-${num}`,
                occupancyCount: String(num),
                status: "Gamma",
                maxGamma: 1400,
                maxNeutron: 1,
                startTime: nowIso,
                endTime: nowIso,
                adjudicatedIds: [],
                videoPaths: [],
            } as unknown as EventTableData;
        });

        setFilteredEventLogSnapshot(null, {
            criteria: {filter: restoredFilter, vehicleSearch: null},
            rows: page1Rows,
            rowCount: 25,
            page: 1,
            pageLoadedTime: nowIso,
            latestCutoff: nowIso,
            bucketCounts: [0, 0, 25],
            vehicleSearchResult: null,
        });

        const fakeNode: any = {
            id: "node-restore",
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
                searchObservations: async () => ({fetchData: async () => []}),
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
                                id: "ds-occ-restore",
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
                    <ThemeProvider theme={getTheme("light")}>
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
                                <EventTable tableMode="eventlog" laneMap={laneMap} restoreFiltered />
                            </DataSourceContext.Provider>
                        </LanguageProvider>
                    </ThemeProvider>
                </Provider>
            </AppRouterContext.Provider>,
        );

        // Restored Page 1 (16–25 of 25) must remain visible and must NOT snap back to Page 0
        cy.get(".MuiDataGrid-row").should("have.length", 10);
        cy.contains(".MuiDataGrid-row", "9101").should("exist");
        cy.get(".MuiTablePagination-displayedRows").should("contain.text", "16").and("contain.text", "25");
    });

    it("renders NationalDatePicker with MUI X v9 accessible segmented fields, safe Dayjs handling, and lazy locale loading", () => {
        const onStartChange = cy.stub().as("onStartChange");
        const onEndChange = cy.stub().as("onEndChange");

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <NationalDatePicker
                        onCustomStartChange={onStartChange}
                        onCustomEndChange={onEndChange}
                    />
                </LanguageProvider>
            </ThemeProvider>,
        );

        // MUI X v9 accessible DOM uses role="group" with spinbutton segments
        cy.get('[role="group"]').should("have.length.at.least", 2);
        cy.get('[role="spinbutton"]').should("have.length.at.least", 10);

        // Initial mount emits the visibly pre-filled zero-second default range
        cy.get("@onStartChange").should("have.been.calledOnce");

        // Adjusting a year spinbutton via keyboard emits a valid ISO timestamp without RangeError
        cy.get('[role="spinbutton"][aria-label="Year"]').first().click().type("{downarrow}");
        cy.get("@onStartChange").should("have.been.calledTwice");
        cy.get("@onStartChange").then((stub: any) => {
            const emitted = stub.secondCall.args[0];
            expect(emitted).to.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/);
        });

        // Clearing a segment (intermediate invalid Dayjs state) must NOT throw or emit an invalid ISO string
        cy.get('[role="spinbutton"][aria-label="Month"]').first().click().type("{backspace}");
        cy.get("@onStartChange").should("have.been.calledTwice");

        // Mount in Simplified Chinese (zh) inside cy.then so English assertions finish first
        cy.then(() => {
            localStorage.setItem("language", "zh");
        });
        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <NationalDatePicker />
                </LanguageProvider>
            </ThemeProvider>,
        );
        cy.get('[role="group"]').should("have.length.at.least", 2);
        cy.get('[role="spinbutton"]').should("have.length.at.least", 10);
    });

    it("resolves eager and lazy MUI X v9 DataGrid locale packs across all 11 OSCAR languages", async () => {
        // Eager core packs
        for (const lang of ["en", "es", "fr", "el"] as const) {
            const pack = getDataGridLocaleText(lang);
            expect(pack).to.be.an("object");
            expect(Object.keys(pack).length).to.be.greaterThan(10);
        }

        // Lazy additional UI packs built into @mui/x-data-grid@9
        const enPack = getDataGridLocaleText("en");
        for (const lang of ["ar", "bn", "pt", "ru", "ur", "zh"] as const) {
            const pack = await loadDataGridLocaleText(lang);
            expect(pack).to.be.an("object");
            expect(Object.keys(pack).length).to.be.greaterThan(10);
            expect(pack.noRowsLabel).to.not.equal(enPack.noRowsLabel);
            // Subsequent synchronous lookups hit the cache
            expect(getDataGridLocaleText(lang)).to.equal(pack);
        }

        // Hindi falls back cleanly to enUS
        const hiPack = await loadDataGridLocaleText("hi");
        expect(hiPack.noRowsLabel).to.equal(enPack.noRowsLabel);
    });
});
