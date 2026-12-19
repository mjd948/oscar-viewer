/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import React from "react";
import {ThemeProvider} from "@mui/material";
import {Provider} from "react-redux";
import {configureStore} from "@reduxjs/toolkit";

import {LanguageProvider, Locale, useLanguage} from "../../src/app/contexts/LanguageContext";
import {preloadAllLocaleBundles} from "../../src/lib/i18n/localeLoader";
import {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import {getTheme} from "../../src/app/style/theme";
import HelpDialog from "../../src/app/_components/HelpDialog";
import AddWidgetDialog from "../../src/app/_components/layout/AddWidgetDialog";
import PageHost from "../../src/app/_components/layout/PageHost";
import {useResolvedLane} from "../../src/app/_components/layout/useResolvedLane";
import LaneSelectionField from "../../src/app/_components/widgets/config/LaneSelectionField";
import LaneSourceField from "../../src/app/_components/widgets/config/LaneSourceField";
import ChartLane from "../../src/app/_components/lane-view/ChartLane";
import {
    getLocalizedTrainingLab,
    TRAINING_LABS,
} from "../../src/lib/data/oscar/TrainingCurriculum";
import {createEmptyTrainingInteractions} from "../../src/lib/data/oscar/training/interactions";
import {SandboxVerificationSnapshot} from "../../src/lib/data/oscar/TrainingSandboxApi";
import {
    getContextualVideoGuidesForPath,
    getVideoGuideBySlug,
    VIDEO_GUIDE_CAPTION_LOCALES,
    VIDEO_GUIDES_CATALOG,
} from "../../src/lib/data/oscar/VideoGuidesCatalog";
import {readConfigFile} from "../../src/lib/layout/ConfigIO";
import {
    rehydratePageLayoutState,
    validateConfigJsonText,
    validateExportedConfig,
} from "../../src/lib/layout/ConfigValidation";
import {buildPageFromTemplate} from "../../src/lib/layout/DefaultPages";
import {
    buildDefaultWidgetConfig,
    MAX_CONFIG_FILE_BYTES,
    PAGE_CONFIG_SCHEMA_VERSION,
    PageConfig,
} from "../../src/lib/layout/PageConfigTypes";
import PageLayoutReducer, {
    addPage,
    addWidget,
    buildLayoutScopeKey,
    setActiveLayoutScope,
    setEditMode,
} from "../../src/lib/state/PageLayoutSlice";
import AppReducer from "../../src/lib/state/Slice";
import EventDataReducer from "../../src/lib/state/EventDataSlice";
import EventDetailsReducer from "../../src/lib/state/EventDetailsSlice";
import EventPreviewReducer from "../../src/lib/state/EventPreviewSlice";
import LaneViewReducer from "../../src/lib/state/LaneViewSlice";
import OSCARClientReducer from "../../src/lib/state/OSCARClientSlice";
import OSCARLaneReducer, {setLaneMap} from "../../src/lib/state/OSCARLaneSlice";
import OSHReducer from "../../src/lib/state/OSHSlice";
import {AlarmStatsRegistry} from "../../src/lib/data/oscar/stats/AlarmStatsRegistry";
import {BUCKET_MS, MAX_PROFILE_INTERVALS} from "../../src/lib/data/oscar/stats/alarmStatsTypes";
import {
    buildProfileIntervals,
    fetchObservationCount,
} from "../../src/lib/data/oscar/stats/fetchObservationCounts";

function makeDashboardStore() {
    return configureStore({
        reducer: {
            appState: AppReducer,
            oshSlice: OSHReducer,
            laneSlice: OSCARLaneReducer,
            oscarClientSlice: OSCARClientReducer,
            eventDataSlice: EventDataReducer,
            eventPreviewSlice: EventPreviewSliceReducer(),
            laneView: LaneViewReducer,
            laneViewSlice: LaneViewReducer,
            eventDetailsSlice: EventDetailsReducer,
            pageLayoutSlice: PageLayoutReducer,
        },
        middleware: (getDefault) => getDefault({serializableCheck: false}),
    });
}

function EventPreviewSliceReducer() {
    return EventPreviewReducer;
}

function validExportPayload(pageOverrides: Partial<PageConfig> = {}) {
    const basePage: PageConfig = {
        id: "page-test-1",
        title: "Gate Wallboard",
        icon: "grid",
        showInNav: true,
        widgets: [
            {
                id: "w-1",
                type: "system-status",
                config: {lanes: {mode: "all"}},
            },
        ],
        layouts: {
            lg: [{i: "w-1", x: 0, y: 0, w: 8, h: 6}],
        },
        ...pageOverrides,
    };
    return {
        kind: "oscar-viewer-pages",
        schemaVersion: PAGE_CONFIG_SCHEMA_VERSION,
        exportedAt: "2026-10-16T16:00:00.000Z",
        pages: [basePage],
    };
}

describe("opt-in custom dashboards: validation, caps, layout scoping, and scale-safe stats", () => {
    before(() => {
        cy.wrap(preloadAllLocaleBundles());
    });
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem("language", "en");
        AlarmStatsRegistry.evictAll();
    });

    afterEach(() => {
        AlarmStatsRegistry.evictAll();
    });

    it("enforces 512 KiB file size cap, layout bounds, refreshSec >= 60, widget caps, and strips route-hijack fields", () => {
        // 1. Oversized > 512 KiB rejected before parsing
        const oversizedText = "x".repeat(MAX_CONFIG_FILE_BYTES + 128);
        const textResult = validateConfigJsonText(oversizedText);
        expect(textResult.ok).to.equal(false);

        const oversizedFile = new File([oversizedText], "huge.json", {type: "application/json"});
        cy.wrap(
            readConfigFile(oversizedFile).then(
                () => "resolved",
                (err: Error) => err.message,
            ),
        ).should("include", "512 KiB");

        // 2. Out-of-bounds layout height h > 24 and width w > 12 rejected
        const badHeight = validateExportedConfig(
            validExportPayload({
                layouts: {lg: [{i: "w-1", x: 0, y: 0, w: 8, h: 25}]},
            }),
        );
        expect(badHeight.ok).to.equal(false);

        const badX = validateExportedConfig(
            validExportPayload({
                layouts: {lg: [{i: "w-1", x: 12, y: 0, w: 4, h: 6}]},
            }),
        );
        expect(badX.ok).to.equal(false);

        // 3. alarm-stats refreshSec < 60 (non-zero) rejected; 0 and >= 60 accepted
        const fastRefresh = validateExportedConfig(
            validExportPayload({
                widgets: [
                    {
                        id: "w-1",
                        type: "alarm-stats",
                        config: {
                            visualization: "rate-trend",
                            lanes: {mode: "all"},
                            refreshSec: 15,
                        },
                    },
                ],
            }),
        );
        expect(fastRefresh.ok).to.equal(false);

        const manualRefresh = validateExportedConfig(
            validExportPayload({
                widgets: [
                    {
                        id: "w-1",
                        type: "alarm-stats",
                        config: {
                            visualization: "rate-trend",
                            lanes: {mode: "all"},
                            refreshSec: 0,
                        },
                    },
                ],
            }),
        );
        expect(manualRefresh.ok).to.equal(true);

        // 4. Per-page cap: 5 video widgets rejected, 7 chart widgets rejected
        const fiveVideos = Array.from({length: 5}, (_, idx) => ({
            id: `v-${idx}`,
            type: "video" as const,
            config: {laneSource: {source: "page" as const}},
        }));
        const tooManyVideos = validateExportedConfig(
            validExportPayload({
                widgets: fiveVideos,
                layouts: {
                    lg: fiveVideos.map((v, idx) => ({i: v.id, x: 0, y: idx * 6, w: 4, h: 6})),
                },
            }),
        );
        expect(tooManyVideos.ok).to.equal(false);

        const sevenCharts = Array.from({length: 7}, (_, idx) => ({
            id: `c-${idx}`,
            type: "chart" as const,
            config: {laneSource: {source: "page" as const}},
        }));
        const tooManyCharts = validateExportedConfig(
            validExportPayload({
                widgets: sevenCharts,
                layouts: {
                    lg: sevenCharts.map((c, idx) => ({i: c.id, x: 0, y: idx * 5, w: 6, h: 5})),
                },
            }),
        );
        expect(tooManyCharts.ok).to.equal(false);

        // 5. Malformed LaneSelection rejected
        const badLanes = validateExportedConfig(
            validExportPayload({
                widgets: [
                    {
                        id: "w-1",
                        type: "system-status",
                        config: {lanes: {mode: "include", lanes: [123 as any]}},
                    },
                ],
            }),
        );
        expect(badLanes.ok).to.equal(false);

        // 6. Legacy seededRoute / mainRoute stripped on import and rehydrate
        const legacyPayload = validExportPayload({
            ...({seededRoute: "/", mainRoute: "/"} as any),
        });
        const validated = validateExportedConfig(legacyPayload);
        expect(validated.ok).to.equal(true);
        if (validated.ok) {
            expect(validated.value.pages[0]).not.to.have.property("seededRoute");
            expect(validated.value.pages[0]).not.to.have.property("mainRoute");
        }

        const rehydrated = rehydratePageLayoutState({
            schemaVersion: PAGE_CONFIG_SCHEMA_VERSION,
            pages: [legacyPayload.pages[0]],
        });
        expect(rehydrated.pages).to.have.length(1);
        expect(rehydrated.pages[0]).not.to.have.property("seededRoute");

        // Starter templates all pass strict validation
        for (const tpl of ["multi-lane-wallboard", "alarm-map-overview", "statistics-overview", "dashboard"]) {
            const built = buildPageFromTemplate(tpl, {id: `p-${tpl}`, title: tpl}, ["Lane 1", "Lane 2"]);
            expect(built).to.not.equal(undefined);
            const tplValidation = validateExportedConfig({
                kind: "oscar-viewer-pages",
                schemaVersion: PAGE_CONFIG_SCHEMA_VERSION,
                exportedAt: "2026-10-16T16:00:00.000Z",
                pages: [built!],
            });
            expect(tplValidation.ok, `template ${tpl} validation`).to.equal(true);
        }
    });

    it("disables video at 4/4 and chart at 6/6 in AddWidgetDialog and isolates layouts by operator + view scope", () => {
        const store = makeDashboardStore();
        store.dispatch(setActiveLayoutScope(buildLayoutScopeKey("operatorA", "north-gate")));

        const cappedPage: PageConfig = {
            id: "page-caps",
            title: "Capped Page",
            widgets: [],
            layouts: {lg: []},
        };
        store.dispatch(addPage(cappedPage));

        for (let i = 0; i < 5; i += 1) {
            store.dispatch(
                addWidget({
                    pageId: "page-caps",
                    widget: {id: `vid-${i}`, type: "video", config: buildDefaultWidgetConfig("video")},
                }),
            );
        }
        for (let i = 0; i < 7; i += 1) {
            store.dispatch(
                addWidget({
                    pageId: "page-caps",
                    widget: {id: `cht-${i}`, type: "chart", config: buildDefaultWidgetConfig("chart")},
                }),
            );
        }

        // Reducer enforces hard cap of 4 video + 6 chart = 10 widgets total
        expect(store.getState().pageLayoutSlice.pages[0].widgets).to.have.length(10);

        cy.mount(
            <Provider store={store}>
                <ThemeProvider theme={getTheme("light")}>
                    <LanguageProvider>
                        <AddWidgetDialog pageId="page-caps" open onClose={cy.stub()}/>
                    </LanguageProvider>
                </ThemeProvider>
            </Provider>,
        );

        cy.get('[data-testid="add-widget-video"]').should("be.disabled");
        cy.get('[data-testid="widget-cap-badge-video"]').should("contain.text", "4/4");
        cy.get('[data-testid="add-widget-chart"]').should("be.disabled");
        cy.get('[data-testid="widget-cap-badge-chart"]').should("contain.text", "6/6");
        cy.get('[data-testid="add-widget-map"]').should("not.be.disabled");

        // Switching to a different operator or operational view isolates custom dashboards
        cy.then(() => {
            store.dispatch(setActiveLayoutScope(buildLayoutScopeKey("operatorB", "south-gate")));
            expect(store.getState().pageLayoutSlice.pages).to.have.length(0);

            store.dispatch(setActiveLayoutScope(buildLayoutScopeKey("operatorA", "north-gate")));
            expect(store.getState().pageLayoutSlice.pages).to.have.length(1);
            expect(store.getState().pageLayoutSlice.pages[0].id).to.equal("page-caps");
        });
    });

    it("caps profile intervals to <= 30, queries /observations/count with phenomenonTime + credentials:include, and evicts immediately on release", () => {
        const endMs = Date.parse("2026-10-31T12:00:00.000Z");
        const start30d = endMs - 30 * 24 * 3_600_000;

        const hourlyIntervals = buildProfileIntervals(BUCKET_MS["1h"], start30d, endMs);
        expect(hourlyIntervals.length).to.be.at.most(MAX_PROFILE_INTERVALS);

        const dailyIntervals = buildProfileIntervals(BUCKET_MS["1d"], start30d, endMs);
        expect(dailyIntervals.length).to.be.at.most(MAX_PROFILE_INTERVALS);

        let capturedUrl = "";
        let capturedInit: RequestInit | undefined;
        cy.stub(window, "fetch").callsFake((input: RequestInfo | URL, init?: RequestInit) => {
            capturedUrl = String(input);
            capturedInit = init;
            return Promise.resolve(
                new Response(JSON.stringify({count: 17}), {
                    status: 200,
                    headers: {"Content-Type": "application/json"},
                }),
            );
        });

        const fakeNode: any = {
            id: "node-1",
            getConnectedSystemsEndpoint: () => "https://oscar.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
        };

        cy.wrap(
            fetchObservationCount(
                fakeNode,
                ["ds-occ-1", "ds-occ-2"],
                "2026-10-31T00:00:00.000Z",
                "2026-10-31T01:00:00.000Z",
            ),
        ).then((count) => {
            expect(count).to.equal(17);
            expect(capturedUrl).to.include("phenomenonTime=");
            expect(capturedUrl).not.to.include("resultTime=");
            expect(capturedInit?.credentials).to.equal("include");
        });

        // Verify immediate eviction (0 lingering entries) and empty-laneMap clearing
        const laneEntry: any = {
            laneName: "Lane 1",
            parentNode: fakeNode,
            datastreams: [
                {
                    properties: {
                        id: "ds-occ-1",
                        outputName: "occupancy",
                        observedProperties: [{definition: "http://www.opengis.net/def/rip/Occupancy"}],
                    },
                    searchObservations: cy.stub().resolves({
                        hasNext: () => false,
                        nextPage: () => Promise.resolve([]),
                    }),
                },
            ],
        };
        AlarmStatsRegistry.setLaneMap(new Map([["Lane 1", laneEntry]]), "north-gate");
        AlarmStatsRegistry.acquire(
            "sub-1",
            {
                lanes: ["Lane 1"],
                window: "1h",
                bucket: "auto",
                needAdjudication: false,
                liveAppend: false,
                refreshSec: 300,
                seedMode: "observations",
            },
            () => {},
        );
        expect(AlarmStatsRegistry.activeEntryCount()).to.equal(1);

        // Switching to an empty view replaces laneMap rather than retaining stale lanes
        AlarmStatsRegistry.setLaneMap(new Map(), "empty-gate");
        AlarmStatsRegistry.release("sub-1");
        expect(AlarmStatsRegistry.activeEntryCount()).to.equal(0);
    });

    it("assigns unique canvas container DOM IDs when multiple ChartLane widgets are mounted simultaneously", () => {
        const store = makeDashboardStore();
        const noopReady = () => {};

        cy.mount(
            <Provider store={store}>
                <DataSourceContext.Provider
                    value={{
                        laneMapRef: {current: new Map()},
                        laneMapReady: true,
                        readyLaneNames: new Set(),
                        activeViewKey: null,
                        viewError: null,
                        availableViews: [],
                        totalCatalogLaneCount: 0,
                        setActiveView: () => {},
                        refreshOperationalViews: async () => {},
                        scopedHref: (p: string) => p,
                        currentSession: null,
                    } as any}
                >
                    <ThemeProvider theme={getTheme("light")}>
                        <LanguageProvider>
                            <div>
                                <ChartLane
                                    instanceId="widget-chart-alpha"
                                    laneName="Lane 1"
                                    setChartReady={noopReady}
                                    datasources={{}}
                                />
                                <ChartLane
                                    instanceId="widget-chart-beta"
                                    laneName="Lane 1"
                                    setChartReady={noopReady}
                                    datasources={{}}
                                />
                            </div>
                        </LanguageProvider>
                    </ThemeProvider>
                </DataSourceContext.Provider>
            </Provider>,
        );

        cy.get("#chart-view-gamma-widget-chart-alpha").should("have.length", 1);
        cy.get("#chart-view-gamma-widget-chart-beta").should("have.length", 1);
        cy.get("#chart-view-neutron-widget-chart-alpha").should("have.length", 1);
        cy.get("#chart-view-neutron-widget-chart-beta").should("have.length", 1);
    });

    it("wires Video Guides #32–#40, Help glossary terms, and TrainingCurriculum labs across en, es, fr, and el", () => {
        expect(VIDEO_GUIDES_CATALOG.length).to.equal(44);

        const guide32 = getVideoGuideBySlug("32-custom-widget-dashboards");
        const guide33 = getVideoGuideBySlug("33-mobile-radiation-detectors");
        const guide36 = getVideoGuideBySlug("36-ups-monitoring-and-controlled-shutdown");
        const guide37 = getVideoGuideBySlug("37-predictive-subsystem-health");
        const guide38 = getVideoGuideBySlug("38-operator-assessment-and-bulk-oversight");
        const guide39 = getVideoGuideBySlug("39-multi-year-operational-analytics-and-fleet-benchmarking");
        const guide40 = getVideoGuideBySlug("40-visual-diagnostic-rule-editor-and-host-admin-console");
        const guide41 = getVideoGuideBySlug("41-site-architecture-and-network-reference");
        const guide42 = getVideoGuideBySlug("42-admin-modules-subsystems-and-guardrails");
        expect(guide32?.badge).to.equal("32");
        expect(guide33?.badge).to.equal("33");
        expect(guide36?.badge).to.equal("36");
        expect(guide37?.badge).to.equal("37");
        expect(guide37?.durationLabel).to.equal("71s");
        expect(guide38?.badge).to.equal("38");
        expect(guide38?.durationLabel).to.equal("44s");
        expect(guide39?.badge).to.equal("39");
        expect(guide39?.durationLabel).to.equal("51.5s");
        expect(guide40?.badge).to.equal("40");
        expect(guide40?.durationLabel).to.equal("68.5s");
        expect(guide41?.badge).to.equal("41");
        expect(guide42?.badge).to.equal("42");

        const dashboardsContextual = getContextualVideoGuidesForPath("/dashboards").map((g) => g.slug);
        const mapContextual = getContextualVideoGuidesForPath("/map").map((g) => g.slug);
        const laneViewContextual = getContextualVideoGuidesForPath("/lane-view").map((g) => g.slug);
        const healthContextual = getContextualVideoGuidesForPath("/health").map((g) => g.slug);
        const nationalContextual = getContextualVideoGuidesForPath("/national-view").map((g) => g.slug);
        const reportContextual = getContextualVideoGuidesForPath("/report").map((g) => g.slug);
        const extensionsContextual = getContextualVideoGuidesForPath("/extensions").map((g) => g.slug);
        expect(dashboardsContextual).to.include("32-custom-widget-dashboards");
        expect(dashboardsContextual).to.include("39-multi-year-operational-analytics-and-fleet-benchmarking");
        expect(mapContextual).to.include("33-mobile-radiation-detectors");
        expect(laneViewContextual).to.include("33-mobile-radiation-detectors");
        expect(laneViewContextual).to.include("37-predictive-subsystem-health");
        expect(healthContextual).to.include("36-ups-monitoring-and-controlled-shutdown");
        expect(healthContextual).to.include("37-predictive-subsystem-health");
        expect(healthContextual).to.include("40-visual-diagnostic-rule-editor-and-host-admin-console");
        expect(nationalContextual).to.include("38-operator-assessment-and-bulk-oversight");
        expect(nationalContextual).to.include("39-multi-year-operational-analytics-and-fleet-benchmarking");
        expect(reportContextual).to.include("38-operator-assessment-and-bulk-oversight");
        expect(reportContextual).to.include("39-multi-year-operational-analytics-and-fleet-benchmarking");
        expect(extensionsContextual).to.include("40-visual-diagnostic-rule-editor-and-host-admin-console");

        const opDashLab = TRAINING_LABS.find((l) => l.id === "op-custom-dashboards");
        const admMobileLab = TRAINING_LABS.find((l) => l.id === "adm-mobile-detectors");
        expect(opDashLab).to.not.equal(undefined);
        expect(admMobileLab).to.not.equal(undefined);

        expect(opDashLab!.trackId).to.equal("specialty");
        expect(opDashLab!.route).to.equal("/dashboards");
        expect(opDashLab!.videoGuideSlug).to.equal("32-custom-widget-dashboards");
        expect(opDashLab!.screenshotFile).to.equal("56-custom-dashboards-workspace.png");
        expect(opDashLab!.spotlights?.some((s) => s.selector.includes("starter-template-multi-lane-wallboard"))).to.equal(true);
        expect(opDashLab!.spotlights?.some((s) => s.selector.includes("custom-dashboard-host"))).to.equal(true);

        expect(admMobileLab!.trackId).to.equal("specialty");
        expect(admMobileLab!.route).to.equal("/lane-view");
        expect(admMobileLab!.splitPaneAdmin).to.equal(true);
        expect(admMobileLab!.videoGuideSlug).to.equal("33-mobile-radiation-detectors");
        expect(admMobileLab!.screenshotFile).to.equal("57-mobile-detector-map-and-lane-view.png");
        const snippetValues = (admMobileLab!.copySnippets ?? []).map((c) => c.value);
        expect(snippetValues).to.include("127.0.0.1");
        expect(snippetValues).to.include("10110");

        for (const loc of VIDEO_GUIDE_CAPTION_LOCALES) {
            for (const guide of [guide32!, guide33!, guide37!, guide38!, guide39!, guide40!]) {
                expect(guide.titles[loc].trim().length, `guide ${guide.badge} title (${loc})`).to.be.greaterThan(10);
                expect(guide.summaries[loc].trim().length, `guide ${guide.badge} summary (${loc})`).to.be.greaterThan(20);
            }

            const locDashLab = getLocalizedTrainingLab(opDashLab!, loc);
            const locMobileLab = getLocalizedTrainingLab(admMobileLab!, loc);
            expect(locDashLab.title.trim().length, `op-custom-dashboards title (${loc})`).to.be.greaterThan(10);
            expect(locDashLab.steps.length, `op-custom-dashboards steps (${loc})`).to.be.at.least(3);
            expect(locMobileLab.title.trim().length, `adm-mobile-detectors title (${loc})`).to.be.greaterThan(10);
            expect(locMobileLab.steps.length, `adm-mobile-detectors steps (${loc})`).to.be.at.least(3);
        }
        // Greek script verification
        expect(guide32!.titles.el).to.match(/[\u0370-\u03ff]/);
        expect(guide33!.titles.el).to.match(/[\u0370-\u03ff]/);
        expect(guide37!.titles.el).to.match(/[\u0370-\u03ff]/);
        expect(guide38!.titles.el).to.match(/[\u0370-\u03ff]/);
        expect(guide39!.titles.el).to.match(/[\u0370-\u03ff]/);
        expect(guide40!.titles.el).to.match(/[\u0370-\u03ff]/);
        expect(getLocalizedTrainingLab(opDashLab!, "el").title).to.match(/[\u0370-\u03ff]/);
        expect(getLocalizedTrainingLab(admMobileLab!, "el").title).to.match(/[\u0370-\u03ff]/);

        // Verify auto-verification predicates
        const baseSnap: SandboxVerificationSnapshot = {
            configuredLaneCount: 0,
            onlineLaneCount: 0,
            lanesWithCameraCount: 0,
            lanesWithOcrCount: 0,
            operationalViewCount: 0,
            totalOccupancies: 0,
            gammaAlarmCount: 0,
            neutronAlarmCount: 0,
            emlCode9999Count: 0,
            extendedCode9998Count: 0,
            activeFaultOrTamper: false,
            operatorAdjudicatedCount: 0,
            adjudicatedWithEvidenceCount: 0,
            adjudicatedWithVehicleIdCount: 0,
            multiPassVehicleCount: 0,
            generatedReportCount: 0,
            offlineMapActive: false,
            policyPackActive: false,
            cargoUffEnabled: false,
            cargoUffIndexedCount: 0,
            mobileDetectorConfigured: false,
        };

        localStorage.clear();
        expect(opDashLab!.isAutoVerified(baseSnap)).to.equal(false);
        localStorage.setItem("oscar.pageLayouts.v1", JSON.stringify({pages: []}));
        expect(opDashLab!.isAutoVerified(baseSnap)).to.equal(false);
        localStorage.setItem(
            "oscar.pageLayouts.v1",
            JSON.stringify({pages: [{id: "page-wallboard-1", title: "Wallboard"}]}),
        );
        expect(opDashLab!.isAutoVerified(baseSnap)).to.equal(false);
        expect(
            opDashLab!.isAutoVerified(baseSnap, {
                ...createEmptyTrainingInteractions(),
                visitedRoutes: ["/dashboards"],
            }),
        ).to.equal(true);

        expect(admMobileLab!.isAutoVerified(baseSnap)).to.equal(false);
        expect(admMobileLab!.isAutoVerified({...baseSnap, mobileDetectorConfigured: true})).to.equal(false);
        expect(
            admMobileLab!.isAutoVerified(
                {...baseSnap, mobileDetectorConfigured: true},
                {...createEmptyTrainingInteractions(), openedSplitAdmin: true},
            ),
        ).to.equal(true);

        // Mount HelpDialog on /dashboards and verify Glossary + contextual video guide #32 across all 4 locales
        cy.intercept("GET", "/sensorhub/oscar/sandbox/host", {
            statusCode: 200,
            body: {
                agentActive: false,
                sandboxRunning: false,
                httpsPort: 8444,
                ttlMinutes: 120,
                linuxStartCommand: "sudo bash oscar.sh sandbox start --port 8444",
                linuxStopCommand: "sudo bash oscar.sh sandbox stop",
                linuxEnableBridgeCommand: "sudo bash oscar.sh sandbox enable-ui-bridge",
                windowsStartCommand: ".\\oscar.bat sandbox start --port 8444",
                windowsStopCommand: ".\\oscar.bat sandbox stop",
                windowsEnableBridgeCommand: ".\\oscar.bat sandbox enable-ui-bridge",
            },
        });

        const HelpLocaleHarness = () => {
            const {setLanguage} = useLanguage();
            return (
                <div>
                    {(["en", "es", "fr", "el"] as Locale[]).map((loc) => (
                        <button
                            key={loc}
                            type="button"
                            data-testid={`set-help-locale-${loc}`}
                            onClick={() => setLanguage(loc)}
                        >
                            {loc}
                        </button>
                    ))}
                    <HelpDialog open onClose={() => {}} activePathname="/dashboards" skipBrowserDownload/>
                </div>
            );
        };

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <HelpLocaleHarness/>
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.get('[data-testid="help-contextual-guide-32"]').should("be.visible");
        cy.get('[role="tab"]').eq(2).click();
        cy.contains("Custom Dashboards (/dashboards)").should("be.visible");
        cy.contains("Mobile Detector System").should("be.visible");
        cy.get('[data-testid="help-glossary-21-guide-32"]').should("be.visible");
        cy.get('[data-testid="help-glossary-22-guide-33"]').should("be.visible");

        cy.get('[data-testid="set-help-locale-es"]').click({force: true});
        cy.contains("Paneles personalizados").should("be.visible");
        cy.contains("Sistema de detector móvil").should("be.visible");

        cy.get('[data-testid="set-help-locale-fr"]').click({force: true});
        cy.contains("Tableaux de bord personnalisés").should("be.visible");
        cy.contains("Système de détecteur mobile").should("be.visible");

        cy.get('[data-testid="set-help-locale-el"]').click({force: true});
        cy.contains("Προσαρμοσμένοι πίνακες").should("be.visible");
        cy.contains("Σύστημα κινητού ανιχνευτή").should("be.visible");
    });

    it("hides retired lanes from live custom-dashboard selectors while retaining them when includeRetired is enabled", () => {
        const store = makeDashboardStore();
        const laneMap = new Map<string, any>([
            ["Lane01", {laneName: "Lane01", isRetired: true}],
            ["Lane02", {laneName: "Lane02", isRetired: false}],
        ]);
        store.dispatch(setLaneMap(laneMap));

        const Harness = () => {
            const resolved = useResolvedLane(
                {
                    id: "p-retired",
                    title: "Live",
                    widgets: [],
                    layouts: {lg: []},
                    laneContext: {mode: "fixed", lane: "Lane01"},
                },
                {source: "page"},
            );
            const [liveSel, setLiveSel] = React.useState<any>({mode: "include", lanes: []});
            const [histSel, setHistSel] = React.useState<any>({mode: "include", lanes: []});
            const [src, setSrc] = React.useState<any>({source: "explicit", lane: ""});
            return (
                <div>
                    <div data-testid="resolved-lane">{resolved ?? "none"}</div>
                    <div data-testid="live-source">
                        <LaneSourceField value={src} onChange={setSrc}/>
                    </div>
                    <div data-testid="live-selection">
                        <LaneSelectionField value={liveSel} onChange={setLiveSel}/>
                    </div>
                    <div data-testid="historical-selection">
                        <LaneSelectionField value={histSel} onChange={setHistSel} includeRetired/>
                    </div>
                </div>
            );
        };

        cy.mount(
            <Provider store={store}>
                <DataSourceContext.Provider value={{laneMapRef: {current: laneMap}} as any}>
                    <ThemeProvider theme={getTheme("light")}>
                        <LanguageProvider>
                            <Harness/>
                        </LanguageProvider>
                    </ThemeProvider>
                </DataSourceContext.Provider>
            </Provider>,
        );

        cy.get('[data-testid="resolved-lane"]').should("have.text", "Lane02");
        cy.get('[data-testid="live-source"] [role="combobox"]').click();
        cy.get('[role="listbox"]').should("contain.text", "Lane02").and("not.contain.text", "Lane01");
        cy.get("body").type("{esc}");

        cy.get('[data-testid="live-selection"] [role="combobox"]').click();
        cy.get('[role="listbox"]').should("contain.text", "Lane02").and("not.contain.text", "Lane01");
        cy.get("body").type("{esc}");

        cy.get('[data-testid="historical-selection"] [role="combobox"]').click();
        cy.get('[role="listbox"]').should("contain.text", "Lane01").and("contain.text", "Lane02");
    });

    it("renders PageHost on react-grid-layout v2 with edit-mode drag/resize handles", () => {
        const store = makeDashboardStore();
        const page: PageConfig = {
            id: "rgl-v2-page",
            title: "RGL v2 Verification Page",
            icon: "grid",
            showInNav: true,
            widgets: [
                {
                    id: "w-unknown-a",
                    type: "unknown-preview-widget" as any,
                    title: "Widget Alpha",
                    config: {},
                },
                {
                    id: "w-unknown-b",
                    type: "unknown-preview-widget" as any,
                    title: "Widget Beta",
                    config: {},
                },
            ],
            layouts: {
                lg: [
                    {i: "w-unknown-a", x: 0, y: 0, w: 6, h: 4},
                    {i: "w-unknown-b", x: 6, y: 0, w: 6, h: 4},
                ],
                md: [
                    {i: "w-unknown-a", x: 0, y: 0, w: 4, h: 4},
                    {i: "w-unknown-b", x: 4, y: 0, w: 4, h: 4},
                ],
                sm: [
                    {i: "w-unknown-a", x: 0, y: 0, w: 4, h: 4},
                    {i: "w-unknown-b", x: 0, y: 4, w: 4, h: 4},
                ],
            },
        };
        store.dispatch(addPage(page));

        cy.viewport(1280, 800);
        cy.mount(
            <Provider store={store}>
                <DataSourceContext.Provider value={{scopedHref: (p: string) => p, laneMapRef: {current: new Map()}} as any}>
                    <ThemeProvider theme={getTheme("light")}>
                        <LanguageProvider>
                            <PageHost pageId="rgl-v2-page"/>
                        </LanguageProvider>
                    </ThemeProvider>
                </DataSourceContext.Provider>
            </Provider>,
        );

        cy.get('[data-testid="custom-dashboard-host"]').should("be.visible");
        cy.get('[data-testid="custom-dashboard-host"] .react-grid-layout').should("exist");
        cy.get('[data-testid="custom-dashboard-host"] .react-grid-item').should("have.length", 2);
        cy.contains("Widget Alpha").should("be.visible");
        cy.contains("Widget Beta").should("be.visible");
        // Not in edit mode yet: drag handles absent and resize handles hidden via react-resizable-hide (display: none)
        cy.get('[data-testid="custom-dashboard-host"] .widget-drag-handle').should("not.exist");
        cy.get('[data-testid="custom-dashboard-host"] .react-grid-item.react-resizable-hide').should("have.length", 2);
        cy.get('[data-testid="custom-dashboard-host"] .react-resizable-handle').each(($el) => {
            expect(getComputedStyle($el[0]).display).to.equal("none");
        });

        // Enter edit mode: drag handles appear and resize handles become interactive (display: block)
        cy.then(() => {
            store.dispatch(setEditMode("rgl-v2-page"));
        });
        cy.get('[data-testid="custom-dashboard-host"] .react-grid-item.react-resizable-hide').should("not.exist");
        cy.get('[data-testid="custom-dashboard-host"] .widget-drag-handle').should("have.length", 2).and("be.visible");
        cy.get('[data-testid="custom-dashboard-host"] .react-resizable-handle')
            .should("have.length", 2)
            .each(($el) => {
                expect(getComputedStyle($el[0]).display).to.equal("block");
            });
    });
});
