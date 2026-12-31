/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import React from "react";
import {ThemeProvider} from "@mui/material";
import {DataGrid} from "@mui/x-data-grid";
import {configureStore} from "@reduxjs/toolkit";
import {Provider} from "react-redux";
import {LanguageProvider, Locale} from "@/app/contexts/LanguageContext";
import {preloadAllLocaleBundles} from "@/lib/i18n/localeLoader";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {getTheme} from "@/app/style/theme";
import DataRow, {resolveEventDetailsHeaderStatus} from "@/app/_components/event-details/DataRow";
import MiscTable from "@/app/_components/event-details/MiscTable";
import AdjudicationLog from "@/app/_components/adjudication/AdjudicationLog";
import WebIdAnalysis from "@/app/_components/adjudication/WebIdAnalysis";
import CustomToolbar from "@/app/_components/CustomToolbar";
import LaneStatusItem from "@/app/_components/dashboard/LaneStatusItem";
import QuickView from "@/app/_components/dashboard/QuickView";
import {NavbarAccountAndUtilityControls} from "@/app/_components/navbar/NavbarAccountAndUtilityControls";
import ReportGeneratorView from "@/app/_components/reportgen/Report";
import AddWidgetDialog from "@/app/_components/layout/AddWidgetDialog";
import ImportExportDialog from "@/app/_components/layout/ImportExportDialog";
import {resolveDefaultWidgetTitleKey} from "@/app/_components/layout/WidgetFrame";
import {buildAdjTrendSpec, formatDurationAxisTick} from "@/app/_components/widgets/alarm-stats/chartSpecs";
import {
    applyLocalAdjudicationToEvent,
    EventTableData,
    normalizeSecondaryInspectionStatus,
} from "@/lib/data/oscar/TableHelpers";
import AdjudicationData from "@/lib/data/oscar/adjudication/Adjudication";
import {AdjudicationCodes} from "@/lib/data/oscar/adjudication/models/AdjudicationConstants";
import {
    clearFilteredEventLogSnapshot,
    filterReferencesAdjudication,
    getFilteredEventLogRestoreState,
    markSessionCachedEventAdjudicated,
    setFilteredEventLogSnapshot,
} from "@/lib/data/oscar/SavedEventQueries";
import {EventFilterGroup} from "@/lib/data/oscar/EventFilter";
import type {LaneHealthRow} from "@/lib/data/oscar/useLaneHealth";
import type {AlarmStatsSnapshot} from "@/lib/data/oscar/stats/alarmStatsTypes";
import AppReducer from "@/lib/state/Slice";
import OSHReducer, {addNode} from "@/lib/state/OSHSlice";
import OSCARLaneReducer from "@/lib/state/OSCARLaneSlice";
import OSCARClientReducer from "@/lib/state/OSCARClientSlice";
import EventDataReducer from "@/lib/state/EventDataSlice";
import EventPreviewReducer from "@/lib/state/EventPreviewSlice";
import LaneViewReducer from "@/lib/state/LaneViewSlice";
import EventDetailsReducer from "@/lib/state/EventDetailsSlice";
import PageLayoutReducer, {addPage} from "@/lib/state/PageLayoutSlice";
import {ADJ_DEF} from "@/lib/data/Constants";

function makeStore() {
    return configureStore({
        reducer: {
            appState: AppReducer,
            oshSlice: OSHReducer,
            laneSlice: OSCARLaneReducer,
            oscarClientSlice: OSCARClientReducer,
            eventLogSlice: EventDataReducer,
            eventPreview: EventPreviewReducer,
            laneView: LaneViewReducer,
            eventDetails: EventDetailsReducer,
            pageLayoutSlice: PageLayoutReducer,
        },
        middleware: (getDefault) => getDefault({serializableCheck: false}),
    });
}

function makeSampleEvent(overrides: Partial<EventTableData> = {}): EventTableData {
    const base = new EventTableData(42, "Lane 1", {
        occupancyCount: "42",
        startTime: "2026-12-29T10:00:00.000Z",
        endTime: "2026-12-29T10:00:08.000Z",
        maxGamma: 850,
        maxNeutron: 12,
        neutronBackground: 1.5,
        gammaAlarm: true,
        neutronAlarm: false,
        adjudicatedIds: [],
    }, "occ-obs-42");
    Object.assign(base, overrides);
    return base;
}

describe("OSCAR v4.6.6 Wave A & Wave B Operational UX", () => {
    before(() => {
        cy.wrap(preloadAllLocaleBundles());
    });

    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        localStorage.setItem("language", "en");
        clearFilteredEventLogSnapshot();
    });

    it("P0-1 & P0-2: syncs Event Details header Adjudicated/Secondary Inspection live and shows (cps) on Neutron Background Count Rate", () => {
        const baseEvent = makeSampleEvent({adjudicatedIds: [], secondaryInspection: "NONE"});
        expect(resolveEventDetailsHeaderStatus(baseEvent, [], false)).to.deep.equal({
            isAdjudicated: false,
            secondaryInspection: "NONE",
        });

        // Already-adjudicated event whose adjudication statuses are still loading must NOT falsely report "NONE".
        const loadingEvent = makeSampleEvent({adjudicatedIds: ["cmd-1"], secondaryInspection: undefined});
        expect(resolveEventDetailsHeaderStatus(loadingEvent, [], true)).to.deep.equal({
            isAdjudicated: true,
            secondaryInspection: null,
        });

        // Submitting an adjudication locally updates adjudicatedIds, secondaryInspection, and adjudicatedData.
        const adj = new AdjudicationData("2026-12-29T10:05:00.000Z", "42", "occ-obs-42");
        adj.setAdjudicationCode(AdjudicationCodes.getCodeObjByIndex(1));
        adj.setSecondaryInspectionStatus("COMPLETED");
        const updated = applyLocalAdjudicationToEvent(baseEvent, adj);
        expect(updated.adjudicatedIds.length).to.be.greaterThan(0);
        expect(updated.secondaryInspection).to.equal("COMPLETED");
        expect(normalizeSecondaryInspectionStatus("completed")).to.equal("COMPLETED");
        expect(resolveEventDetailsHeaderStatus(updated, [adj], false)).to.deep.equal({
            isAdjudicated: true,
            secondaryInspection: "COMPLETED",
        });

        // Render DataRow during loading, then after adjudication arrives
        const Harness = () => {
            const [loading, setLoading] = React.useState(true);
            const [entries, setEntries] = React.useState<AdjudicationData[]>([]);
            return (
                <div>
                    <button
                        type="button"
                        data-testid="finish-adj-load"
                        onClick={() => {
                            setLoading(false);
                            setEntries([adj]);
                        }}
                    >
                        Finish
                    </button>
                    <DataRow
                        eventData={loadingEvent}
                        loggedAdjudications={entries}
                        adjudicationsLoading={loading}
                    />
                </div>
            );
        };

        const store = makeStore();
        cy.mount(
            <Provider store={store}>
                <DataSourceContext.Provider value={{laneMapRef: {current: new Map()}} as any}>
                    <ThemeProvider theme={getTheme("light")}>
                        <LanguageProvider>
                            <div>
                                <Harness/>
                                <MiscTable eventData={baseEvent}/>
                            </div>
                        </LanguageProvider>
                    </ThemeProvider>
                </DataSourceContext.Provider>
            </Provider>,
        );

        // Exact "Adjudicated" column header preserved + P0-2 "(cps)" unit visible in MiscTable
        cy.contains("th", /^Adjudicated$/).should("be.visible");
        cy.contains("td", "Neutron Background Count Rate (cps)").should("be.visible");
        cy.get('[data-testid="event-details-adjudicated"]').should("contain.text", "Yes");
        cy.get('[data-testid="event-details-secondary-inspection"]').should("contain.text", "—");

        cy.get('[data-testid="finish-adj-load"]').click();
        cy.get('[data-testid="event-details-secondary-inspection"]').should("contain.text", "Completed");
    });

    it("P0-2 & Wave B #5: validates (cps)/(имп/с) unit and generic report preview caption across all 11 locales", () => {
        const locales: Locale[] = ["en", "es", "fr", "el", "zh", "hi", "ar", "bn", "pt", "ru", "ur"];
        cy.wrap(locales).each((loc: Locale) => {
            cy.readFile(`src/locales/${loc}/ui.json`).then((ui: Record<string, string>) => {
                const expectedUnit = loc === "ru" ? "(имп/с)" : "(cps)";
                expect(ui.neutronBackgroundCountRate, `${loc} neutronBackgroundCountRate`).to.include(expectedUnit);
                expect(ui.extractPreviewCaption, `${loc} extractPreviewCaption`).to.include("{count}");
                expect(ui.singleLaneStatus, `${loc} singleLaneStatus`).to.be.a("string").and.not.equal(ui.laneStatus);
                if (loc === "en") {
                    expect(ui.extractPreviewCaption).to.equal("Report preview ({count} rows shown)");
                }
            });
        });
    });

    it("P0-3: AdjudicationLog wraps long operator feedback cleanly and keeps Read more visible & opening Dialog", () => {
        const longNote =
            "Verified secondary handheld isotope scan with RIID confirming medical Tc-99m administration; patient documentation checked and cleared for release without further hold.";
        const sameOriginApi = `${window.location.origin}/sensorhub/api`;
        const fakeNode: any = {
            id: "node-1",
            name: "Local Node",
            address: window.location.hostname,
            port: Number(window.location.port) || 80,
            oshPathRoot: "/sensorhub",
            bucketsEndpoint: "/buckets",
            getConnectedSystemsEndpoint: () => sameOriginApi,
            getBasicAuthHeader: () => ({}),
        };
        const fakeControlStream: any = {
            properties: {
                id: "cs-adj-1",
                "system@id": "sys-lane-1",
                controlledProperties: [{definition: ADJ_DEF}],
            },
            searchStatus: cy.stub().resolves({
                hasNext: () => false,
                nextPage: () => Promise.resolve([]),
            }),
        };
        const laneEntry: any = {
            laneName: "Lane 1",
            parentNode: fakeNode,
            systems: [{properties: {id: "sys-lane-1"}}],
            controlStreams: [fakeControlStream],
            datastreams: [],
        };

        cy.intercept("GET", /\/sensorhub\/api\/observations\/occ-obs-42/, {
            statusCode: 200,
            body: {
                id: "occ-obs-42",
                result: {adjudicatedIds: ["cmd-long-1"]},
            },
        });
        cy.intercept("GET", /\/sensorhub\/api\/controlstreams\/cs-adj-1\/commands\/cmd-long-1\/status/, {
            statusCode: 200,
            body: {
                items: [
                    {
                        id: "status-1",
                        "command@id": "cmd-long-1",
                        reportTime: "2026-12-29T10:15:00.000Z",
                        results: [
                            {
                                data: {
                                    occupancyObsId: "occ-obs-42",
                                    adjudicationCode: 1,
                                    secondaryInspectionStatus: "COMPLETED",
                                    feedback: longNote,
                                    isotopes: ["Tc-99m"],
                                    vehicleId: "ABC-123",
                                    filePaths: [],
                                    user: "operator1",
                                },
                            },
                        ],
                    },
                ],
            },
        });

        cy.viewport(1366, 768);
        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <DataSourceContext.Provider
                        value={{
                            laneMapRef: {current: new Map([["Lane 1", laneEntry]])},
                            laneMapReady: true,
                        } as any}
                    >
                        <AdjudicationLog
                            event={makeSampleEvent({adjudicatedIds: ["cmd-long-1"]})}
                            node={fakeNode}
                            shouldFetch
                        />
                    </DataSourceContext.Provider>
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.contains("button", /^Read more$/i)
            .should("be.visible")
            .click();

        cy.get('[role="dialog"]')
            .should("be.visible")
            .and("contain.text", longNote);
    });

    it("P0-4: SavedEventQueries invalidates snapshot only when filter references adjudication and preserves sortByTimeOnly", () => {
        const nonAdjFilter: EventFilterGroup = {
            id: "g-root-1",
            kind: "group",
            logic: "and",
            children: [
                {id: "r-lane", kind: "rule", field: "laneId", operator: "equals", value: "Lane 1"},
            ],
        };
        const adjFilter: EventFilterGroup = {
            id: "g-root-2",
            kind: "group",
            logic: "and",
            children: [
                {id: "r-lane", kind: "rule", field: "laneId", operator: "equals", value: "Lane 1"},
                {
                    id: "g-nested",
                    kind: "group",
                    logic: "or",
                    children: [
                        {id: "r-adj", kind: "rule", field: "adjudicatedIds", operator: "isEmpty"},
                    ],
                },
            ],
        };

        expect(filterReferencesAdjudication(nonAdjFilter)).to.equal(false);
        expect(filterReferencesAdjudication(adjFilter)).to.equal(true);

        const row = makeSampleEvent({occupancyObsId: "occ-snap-1", adjudicatedIds: []});

        // Case 1: Non-adjudication filter preserves snapshot in memory (0 extra requests on restore)
        setFilteredEventLogSnapshot("default", {
            criteria: {filter: nonAdjFilter, sortByTimeOnly: true},
            rows: [row],
            rowCount: 1,
            page: 0,
            pageLoadedTime: "2026-12-29T10:00:00.000Z",
            latestCutoff: "2026-12-29T10:10:00.000Z",
            vehicleSearchResult: null,
            sortByTimeOnly: true,
        });
        markSessionCachedEventAdjudicated("occ-snap-1", 1);
        const keptRestore = getFilteredEventLogRestoreState("default");
        expect(keptRestore).to.not.equal(null);
        expect(keptRestore!.snapshot).to.not.equal(null);
        expect(keptRestore!.criteria.sortByTimeOnly).to.equal(true);
        expect(keptRestore!.snapshot!.rows[0].adjudicatedIds.length).to.be.greaterThan(0);

        // Case 2: Filter referencing adjudicatedIds drops stale snapshot but keeps session criteria + sortByTimeOnly
        setFilteredEventLogSnapshot("default", {
            criteria: {filter: adjFilter, sortByTimeOnly: true},
            rows: [row],
            rowCount: 1,
            page: 0,
            pageLoadedTime: "2026-12-29T10:00:00.000Z",
            latestCutoff: "2026-12-29T10:10:00.000Z",
            vehicleSearchResult: null,
            sortByTimeOnly: true,
        });
        markSessionCachedEventAdjudicated("occ-snap-1", 1);
        const invalidatedRestore = getFilteredEventLogRestoreState("default");
        expect(invalidatedRestore).to.not.equal(null);
        expect(invalidatedRestore!.snapshot).to.equal(null);
        expect(invalidatedRestore!.criteria.sortByTimeOnly).to.equal(true);
        expect(filterReferencesAdjudication(invalidatedRestore!.criteria.filter)).to.equal(true);
    });

    it("P1-2: CustomToolbar renders explicit 2-segment Priority | Newest first control preserving toggle-on-click contract", () => {
        const onSelectPriority = cy.stub().as("selectPriority");
        const onToggleTimeOnly = cy.stub().as("toggleTimeOnly");

        const ToolbarHarness = () => {
            const [timeOnly, setTimeOnly] = React.useState(false);
            return (
                <BoxHeightWrapper>
                    <DataGrid
                        rows={[{id: 1, lane: "Lane 1"}]}
                        columns={[{field: "lane", headerName: "Lane", width: 120}]}
                        showToolbar
                        slots={{toolbar: CustomToolbar}}
                        slotProps={{
                            toolbar: {
                                sortByTimeOnly: timeOnly,
                                sortByPriorityLabel: "Priority",
                                sortByTimeOnlyLabel: "Newest first",
                                sortOrderGroupLabel: "Event sort order",
                                onSelectSortByPriority: () => {
                                    onSelectPriority();
                                    setTimeOnly(false);
                                },
                                onToggleSortByTimeOnly: () => {
                                    onToggleTimeOnly();
                                    setTimeOnly((prev) => !prev);
                                },
                            },
                        }}
                    />
                </BoxHeightWrapper>
            );
        };

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <ToolbarHarness/>
            </ThemeProvider>,
        );

        cy.get('[data-testid="toolbar-sort-mode-group"]').should("be.visible");
        cy.get('[data-testid="toolbar-sort-priority"]').should("have.attr", "aria-pressed", "true");
        cy.get('[data-testid="toolbar-sort-time-only"]').should("have.attr", "aria-pressed", "false");

        // Clicking Newest first activates it; clicking again toggles back to Priority (DashboardAlarmReadState contract)
        cy.get('[data-testid="toolbar-sort-time-only"]').click();
        cy.get('[data-testid="toolbar-sort-time-only"]').should("have.attr", "aria-pressed", "true");
        cy.get('[data-testid="toolbar-sort-priority"]').should("have.attr", "aria-pressed", "false");

        cy.get('[data-testid="toolbar-sort-time-only"]').click();
        cy.get('[data-testid="toolbar-sort-time-only"]').should("have.attr", "aria-pressed", "false");
        cy.get('[data-testid="toolbar-sort-priority"]').should("have.attr", "aria-pressed", "true");

        // Switching to Newest first then clicking Priority returns to Priority
        cy.get('[data-testid="toolbar-sort-time-only"]').click();
        cy.get('[data-testid="toolbar-sort-priority"]').click();
        cy.get('[data-testid="toolbar-sort-priority"]').should("have.attr", "aria-pressed", "true");
        cy.get("@selectPriority").should("have.been.calledOnce");
    });

    it("P1-4 & P1-5 & P1-6: renders opt-in WebRelay badge, icon-only audio mute toggle, and compact empty WebID summary", () => {
        const baseHealth: LaneHealthRow = {
            laneName: "Lane 7",
            nodeName: "Local Node",
            rpm: {id: "rpm-7", label: "RPM 7", state: "online"},
            cameras: [],
            faults: {gammaHigh: "clear", gammaLow: "clear", neutronHigh: "clear", tamper: "clear"},
            occupancyState: "clear",
            occupancyStartedAt: null,
            lastUpdatedAt: Date.now(),
            occupancyDuration: 0,
            extendedOccupancy: "clear",
            hasFault: false,
            hasOfflineComponent: false,
            hasUnknownTelemetry: false,
        };

        const onToggleMute = cy.stub().as("toggleMute");
        const Harness = () => {
            const [muted, setMuted] = React.useState(false);
            return (
                <div>
                    <LaneStatusItem health={baseHealth} onSelect={() => {}} onClearTamper={() => {}}/>
                    <LaneStatusItem
                        health={{
                            ...baseHealth,
                            laneName: "Lane 8",
                            webRelays: [{id: "wr-8", label: "WebRelay 8", state: "online"}],
                        }}
                        onSelect={() => {}}
                        onClearTamper={() => {}}
                    />
                    <NavbarAccountAndUtilityControls
                        sandboxMode={false}
                        authenticatedUsername={null}
                        isReadOnly={false}
                        scopedHref={(p) => p}
                        onLogout={() => {}}
                        coachOpen={false}
                        onToggleCoach={() => {}}
                        coachUi={{} as any}
                        whatsNewUnread={false}
                        onOpenHelp={() => {}}
                        onOpenSettings={() => {}}
                        visualUnreadAlert={false}
                        continuousAlarmAudio
                        unreadAlarmCount={0}
                        volumeValue={muted ? 0 : 40}
                        onToggleAlarmAudioMute={() => {
                            onToggleMute();
                            setMuted((prev) => !prev);
                        }}
                        t={(k, params) => (params?.volume !== undefined ? `${k}:${params.volume}` : k)}
                    />
                    <WebIdAnalysis event={makeSampleEvent()}/>
                </div>
            );
        };

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <DataSourceContext.Provider value={{laneMapRef: {current: new Map()}} as any}>
                        <Harness/>
                    </DataSourceContext.Provider>
                </LanguageProvider>
            </ThemeProvider>,
        );

        // P1-4: WebRelay icon absent when disabled, present when opt-in webRelays populated
        cy.get('[data-testid="lane-health-Lane 7-webrelay"]').should("not.exist");
        cy.get('[data-testid="lane-health-Lane 8-webrelay"]').should("have.attr", "data-state", "online");

        // P1-5: Icon-only audio toggle with latching dot and 1-click mute
        cy.get('[data-testid="navbar-alarm-audio-toggle"]')
            .should("be.visible")
            .and("have.attr", "aria-pressed", "false")
            .invoke("text")
            .should("equal", "");
        cy.get('[data-testid="navbar-alarm-audio-latching-badge"] .MuiBadge-badge')
            .should("not.have.class", "MuiBadge-invisible");
        cy.get('[data-testid="navbar-alarm-audio-toggle"]').click();
        cy.get("@toggleMute").should("have.been.calledOnce");
        cy.get('[data-testid="navbar-alarm-audio-toggle"]').should("have.attr", "aria-pressed", "true");
        cy.get('[data-testid="navbar-alarm-audio-latching-badge"] .MuiBadge-badge')
            .should("have.class", "MuiBadge-invisible");

        // P1-6: Compact empty WebID summary preserving "WebID Analysis Results" heading
        cy.contains("WebID Analysis Results").should("be.visible");
        cy.get('[data-testid="webid-empty-summary"]')
            .should("be.visible")
            .and("contain.text", "No WebID isotope analyses recorded for this occupancy.");
    });

    it("Wave B #1 & #2: Report Generator RESET keeps single-node catalog intact and EVENT auto-defaults ALARMS_OCCUPANCIES", () => {
        const store = makeStore();
        const fetchCatalogStub = cy.stub().resolves({
            views: [],
            lanes: [
                {uid: "urn:osh:lane:1", name: "Lane 1", retired: false},
                {uid: "urn:osh:lane:2", name: "Lane 2", retired: false},
            ],
        });
        const soleNode: any = {
            id: "node-single",
            name: "Single Site Node",
            address: "localhost",
            port: 8443,
            oshPathRoot: "/sensorhub",
            csAPIEndpoint: "/api",
            bucketsEndpoint: "/buckets",
            isDefaultNode: true,
            getBasicAuthHeader: () => ({}),
            fetchOperationalViewCatalog: fetchCatalogStub,
        };
        store.dispatch(addNode(soleNode));

        cy.mount(
            <Provider store={store}>
                <DataSourceContext.Provider
                    value={{
                        activeViewKey: null,
                        laneMapReady: true,
                        laneMapRef: {current: new Map()},
                        viewError: null,
                    } as any}
                >
                    <ThemeProvider theme={getTheme("light")}>
                        <LanguageProvider>
                            <ReportGeneratorView/>
                        </LanguageProvider>
                    </ThemeProvider>
                </DataSourceContext.Provider>
            </Provider>,
        );

        // Wait for single-node catalog load
        cy.wrap(null).should(() => {
            expect(fetchCatalogStub).to.have.been.calledOnce;
        });

        // Select Event Report -> Event Type must auto-default to Alarms and Occupancies
        cy.contains("label", "Report Type").parent().find('[role="combobox"]').click();
        cy.contains('[role="option"]', "Event").click();
        cy.contains("label", "Event Type").parent().find('[role="combobox"]').should("contain.text", "Alarms and Occupancies");

        // Click Reset -> single node stays selected AND catalog is NOT wiped
        cy.contains("button", /^Reset$/i).click();
        cy.contains("label", "Report Scope").parent().find('[role="combobox"]').click();
        cy.contains('[role="option"]', "Specific Lanes").click();
        cy.contains("label", /Select Lanes|Lane Selector/i).parent().find('[role="combobox"]').click();
        cy.get('[role="listbox"]').should("contain.text", "Lane 1").and("contain.text", "Lane 2");
        cy.get("body").type("{esc}");
    });

    it("Wave B #7: Custom Dashboards titles, deduplicated duration ticks, distinct Single Lane Status, local-only notice, and no duplicate QuickView map", () => {
        // 1. Alarm stats default widget titles resolve to existing viz* keys
        expect(resolveDefaultWidgetTitleKey({id: "w1", type: "alarm-stats", config: {visualization: "rate-trend", lanes: {mode: "all"}}})).to.equal("vizRateTrend");
        expect(resolveDefaultWidgetTitleKey({id: "w2", type: "alarm-stats", config: {visualization: "adjudication-time", lanes: {mode: "all"}}})).to.equal("vizAdjudicationTime");
        expect(resolveDefaultWidgetTitleKey({id: "w3", type: "alarm-stats", config: {visualization: "lane-comparison", lanes: {mode: "all"}}})).to.equal("vizLaneComparison");
        expect(resolveDefaultWidgetTitleKey({id: "w4", type: "alarm-stats", config: {visualization: "lane-stack", lanes: {mode: "all"}}})).to.equal("vizLaneStack");
        expect(resolveDefaultWidgetTitleKey({id: "w5", type: "alarm-stats", config: {visualization: "time-profile", lanes: {mode: "all"}}})).to.equal("vizTimeProfile");

        // 2. Short duration axis ticks never produce duplicate "1s, 1s" labels
        const sampleTicks = [0, 0.2, 0.4, 0.6, 0.8, 1.0, 1.2, 1.4].map((value) => ({value}));
        const labels = sampleTicks.map((t) => formatDurationAxisTick(t.value, sampleTicks));
        expect(labels).to.deep.equal(["0s", "0.2s", "0.4s", "0.6s", "0.8s", "1s", "1.2s", "1.4s"]);
        expect(new Set(labels).size).to.equal(labels.length);

        const emptySnap: AlarmStatsSnapshot = {
            buckets: [{t: Date.now(), occupancies: 1, alarms: 1, adjSecondsSum: 1.2, adjSecondsCount: 1}],
            bucketMs: 60_000,
            adjSamplesSec: [1.2],
            byLane: [],
            laneSeries: [],
            totals: {occupancies: 1, alarms: 1, adjudicated: 1, adjSecondsSum: 1.2, adjSecondsCount: 1},
            loading: false,
            refreshing: false,
            error: null,
            laneCount: 1,
            capped: false,
            fetchedCount: 1,
        };
        const adjSpec = buildAdjTrendSpec(emptySnap, getTheme("light"), (k) => k);
        const cb = adjSpec.options.scales.y.ticks.callback;
        const formatted = sampleTicks.map((tick, idx) => cb(tick.value, idx, sampleTicks));
        expect(new Set(formatted).size).to.equal(sampleTicks.length);

        // 3. AddWidgetDialog shows distinct "Single Lane Status" + subtitles, ImportExportDialog shows local-only notice, QuickView skips duplicate map
        const store = makeStore();
        store.dispatch(addPage({id: "p1", title: "Test", widgets: [], layouts: {lg: []}}));

        cy.mount(
            <Provider store={store}>
                <DataSourceContext.Provider
                    value={{
                        laneMapReady: true,
                        readyLaneNames: new Set(),
                        laneMapRef: {current: new Map()},
                    } as any}
                >
                    <ThemeProvider theme={getTheme("light")}>
                        <LanguageProvider>
                            <div>
                                <QuickView showMapFallback={false}/>
                                <AddWidgetDialog pageId="p1" open onClose={() => {}}/>
                            </div>
                        </LanguageProvider>
                    </ThemeProvider>
                </DataSourceContext.Provider>
            </Provider>,
        );

        cy.get('[data-testid="quick-view-empty-placeholder"]').should("exist");
        cy.get("#mapcontainer").should("not.exist");
        cy.get('[data-testid="add-widget-system-status"]').should("contain.text", "Lane Status");
        cy.get('[data-testid="add-widget-lane-detail-status"]').should("contain.text", "Single Lane Status");
        cy.get('[data-testid="add-widget-desc-lane-detail-status"]').should("be.visible").and("not.be.empty");

        // Also mount ImportExportDialog to verify local-only notice
        cy.mount(
            <Provider store={store}>
                <ThemeProvider theme={getTheme("light")}>
                    <LanguageProvider>
                        <ImportExportDialog open onClose={() => {}}/>
                    </LanguageProvider>
                </ThemeProvider>
            </Provider>,
        );
        cy.get('[data-testid="import-export-local-storage-notice"]')
            .should("be.visible")
            .and("contain.text", "saved only in this browser");
    });
});

function BoxHeightWrapper({children}: {children: React.ReactNode}) {
    return <div style={{height: 280, width: "100%"}}>{children}</div>;
}
