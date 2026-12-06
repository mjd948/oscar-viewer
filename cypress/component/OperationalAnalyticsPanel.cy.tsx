import React from "react";
import {configureStore} from "@reduxjs/toolkit";
import {Provider} from "react-redux";
import {ThemeProvider} from "@mui/material";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import {getTheme} from "../../src/app/style/theme";
import oshReducer from "../../src/lib/state/OSHSlice";
import laneReducer from "../../src/lib/state/OSCARLaneSlice";
import OperationalAnalyticsPanel from "../../src/app/_components/national/OperationalAnalyticsPanel";
import NationalViewPage from "../../src/app/national-view/page";
import ReportTypeSelect from "../../src/app/_components/reportgen/ReportTypeSelector";
import {WIDGET_REGISTRY} from "../../src/app/_components/layout/WidgetRegistry";
import {
    buildDefaultWidgetConfig,
    KNOWN_WIDGET_TYPES,
} from "../../src/lib/layout/PageConfigTypes";
import {validatePageConfig} from "../../src/lib/layout/ConfigValidation";
import type {OperationalAnalyticsPayload} from "../../src/lib/data/oscar/SubsystemDiagnosticsApi";

function makeAnalyticsPayload(windowDays: number): OperationalAnalyticsPayload {
    const isMultiYear = windowDays >= 365;
    const occRow = Array.from({length: 24}, (_, hr) => (hr === 14 ? 420 : hr * 10));
    const alarmRow = Array.from({length: 24}, (_, hr) => (hr === 14 ? 7 : hr % 2));
    return {
        schemaVersion: 1,
        generatedAt: "2026-12-05T12:00:00Z",
        windowStartUtc: "2026-09-06T00:00:00Z",
        windowEndUtc: "2026-12-05T12:00:00Z",
        windowDays,
        granularity: isMultiYear ? "monthly" : "daily",
        monthsCovered: isMultiYear ? Math.round(windowDays / 30) : 3,
        laneCount: 2,
        siteSummary: {
            totalOccupancies: isMultiYear ? 482500 : 42150,
            gammaAlarms: isMultiYear ? 3420 : 312,
            neutronAlarms: isMultiYear ? 95 : 14,
            gammaNeutronAlarms: isMultiYear ? 60 : 5,
            totalAlarms: isMultiYear ? 3575 : 331,
            alarmRatePct: isMultiYear ? 0.74 : 0.79,
            gammaAlarmRatePct: 0.71,
            neutronAlarmRatePct: 0.03,
            rpmUptimePct: 99.64,
            cameraUptimePct: 98.42,
            rpmDisconnects: 4,
            cameraDisconnects: 11,
            observedLaneHours: isMultiYear ? 17520 : 4320,
            speedSamplesValid: 39800,
            speedArtifactsExcludedGt100: 147,
            speedMissingOrZero: 2203,
            speedAbove8KphCount: 3184,
            speedAbove8KphPct: 8.0,
            speedComplianceMethod: "EXACT_SAMPLE_COUNT",
            modalSpeedKph: 6.5,
        },
        series: [
            {
                bucketKey: isMultiYear ? "2026-10" : "2026-12-03",
                bucketStartUtc: "2026-12-03T00:00:00Z",
                occupancies: 13200,
                gammaAlarms: 98,
                neutronAlarms: 4,
                gammaNeutronAlarms: 1,
                totalAlarms: 103,
                alarmRatePct: 0.78,
                rpmUptimePct: 99.7,
                cameraUptimePct: 98.9,
                speedAbove8KphPct: 7.5,
                modalSpeedKph: 6.4,
            },
            {
                bucketKey: isMultiYear ? "2026-11" : "2026-12-04",
                bucketStartUtc: "2026-12-04T00:00:00Z",
                occupancies: 14800,
                gammaAlarms: 112,
                neutronAlarms: 6,
                gammaNeutronAlarms: 2,
                totalAlarms: 120,
                alarmRatePct: 0.81,
                rpmUptimePct: 99.5,
                cameraUptimePct: 97.9,
                speedAbove8KphPct: 8.4,
                modalSpeedKph: 6.7,
            },
        ],
        shiftHeatmap: {
            timezone: "America/New_York",
            days: ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"],
            occupanciesByDayHour: [occRow, occRow, occRow, occRow, occRow, occRow, occRow],
            alarmsByDayHour: [alarmRow, alarmRow, alarmRow, alarmRow, alarmRow, alarmRow, alarmRow],
            peakDay: "WED",
            peakHour: 14,
            peakHourOccupancies: 420,
        },
        speedDistribution: [
            {speedKph: 4, sampleCount: 4100},
            {speedKph: 6, sampleCount: 15200},
            {speedKph: 8, sampleCount: 8400},
            {speedKph: 10, sampleCount: 2200},
            {speedKph: 14, sampleCount: 984},
        ],
        lanes: [
            {
                laneUid: "urn:oscar:lane:1",
                laneLabel: "Lane 1",
                equipmentFamily: "RAPISCAN_RPM",
                observedHours: 2160,
                occupancies: 24100,
                gammaAlarms: 180,
                neutronAlarms: 8,
                gammaNeutronAlarms: 3,
                alarmRatePct: 0.79,
                rpmUptimePct: 99.85,
                cameraUptimePct: 99.12,
                rpmOfflineSeconds: 120,
                cameraOfflineSeconds: 900,
                rpmDisconnects: 1,
                cameraDisconnects: 3,
                speedSamplesValid: 22500,
                speedAbove8KphPct: 6.2,
                speedArtifactsExcludedGt100: 62,
                modalSpeedKph: 6.2,
            },
            {
                laneUid: "urn:oscar:lane:2",
                laneLabel: "Lane 2",
                equipmentFamily: "ASPECT_RPM",
                observedHours: 2160,
                occupancies: 18050,
                gammaAlarms: 132,
                neutronAlarms: 6,
                gammaNeutronAlarms: 2,
                alarmRatePct: 0.78,
                rpmUptimePct: 99.43,
                cameraUptimePct: 97.72,
                rpmOfflineSeconds: 600,
                cameraOfflineSeconds: 2400,
                rpmDisconnects: 3,
                cameraDisconnects: 8,
                speedSamplesValid: 17300,
                speedAbove8KphPct: 10.3,
                speedArtifactsExcludedGt100: 85,
                modalSpeedKph: 7.1,
            },
        ],
    };
}

describe("OperationalAnalyticsPanel (#159)", () => {
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem("language", "en");
    });

    it("renders KPI SLA cards, 24x7 shift heatmap, speed compliance excluding >100 kph artifacts, and switches time windows", () => {
        cy.intercept("GET", "**/oscar/diagnostics/operational-analytics*", (req) => {
            const url = new URL(req.url, "http://localhost");
            const windowDays = Number(url.searchParams.get("windowDays") || 90);
            req.reply({
                statusCode: 200,
                body: makeAnalyticsPayload(windowDays),
            });
        }).as("fetchAnalytics");

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <OperationalAnalyticsPanel />
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.wait("@fetchAnalytics").its("request.url").should("include", "windowDays=90");

        cy.get('[data-testid="operational-analytics-panel"]').should("be.visible");
        cy.get('[data-testid="analytics-kpi-occupancies"]').should("contain.text", "42,150");
        cy.get('[data-testid="analytics-kpi-rpm-uptime"]').should("contain.text", "99.64%");
        cy.get('[data-testid="analytics-kpi-camera-uptime"]').should("contain.text", "98.42%");
        cy.get('[data-testid="analytics-kpi-speed-compliance"]')
            .should("contain.text", "8.0%")
            .and("contain.text", "6.5 kph");
        cy.get('[data-testid="analytics-speed-artifacts-caption"]')
            .should("contain.text", "147")
            .and("contain.text", "> 100 kph");

        // 24x7 Shift-Staffing Heatmap & peak shift callout
        cy.get('[data-testid="analytics-shift-heatmap"]').should("be.visible");
        cy.get('[data-testid="analytics-peak-shift-callout"]')
            .should("contain.text", "Wed")
            .and("contain.text", "14:00")
            .and("contain.text", "420");
        cy.get('[data-testid="heatmap-cell-WED-14"]').should("exist");

        // Speed histogram with 8 kph MDQ reference line
        cy.get('[data-testid="analytics-speed-histogram"]').should("be.visible");
        cy.get('[data-testid="analytics-speed-mdq-line"]').should("exist");

        // Per-lane table
        cy.get('[data-testid="analytics-lanes-table"]')
            .should("contain.text", "Lane 1")
            .and("contain.text", "Lane 2");

        // Window switch to 5y (1825d)
        cy.get('[data-testid="analytics-window-1825"]').click();
        cy.wait("@fetchAnalytics").its("request.url").should("include", "windowDays=1825");
        cy.get('[data-testid="analytics-kpi-occupancies"]').should("contain.text", "482,500");
    });

    it("lazily mounts Operational Analytics tab on /national-view for non-admin users without fetching on page load", () => {
        let analyticsHits = 0;
        cy.intercept("GET", "**/oscar/diagnostics/operational-analytics*", (req) => {
            analyticsHits += 1;
            req.reply({statusCode: 200, body: makeAnalyticsPayload(90)});
        }).as("lazyAnalytics");
        cy.intercept("GET", "**/oscar/diagnostics/national-summary*", {
            statusCode: 200,
            body: {
                schemaVersion: 1,
                generatedAt: "2026-12-05T12:00:00Z",
                activeMaintenanceCount: 0,
                criticalMaintenanceCount: 0,
                advisoryCount: 0,
                offlineSubsystemsCount: 0,
                camerasDown: 0,
                rpmsOffline: 0,
                tampersActive: 0,
                mobileWarningsCount: 0,
                hostWarningsCount: 0,
                topDtcCodes: [],
            },
        });

        const fakeNode = {
            id: "node-local",
            name: "Port Alpha",
            isDefaultNode: true,
            oscarServiceSystem: null,
            getBasicAuthHeader: () => ({}),
            getConnectedSystemsEndpoint: () => "/sensorhub/api",
            fetchLatestObservationWithFilter: cy.stub().resolves([{
                properties: {
                    result: {
                        allTime: {numOccupancies: 100, numGammaAlarms: 2, numNeutronAlarms: 0, numGammaNeutronAlarms: 0, numFaults: 0, numGammaFaults: 0, numNeutronFaults: 0, numTampers: 0},
                        monthly: {numOccupancies: 100, numGammaAlarms: 2, numNeutronAlarms: 0, numGammaNeutronAlarms: 0, numFaults: 0, numGammaFaults: 0, numNeutronFaults: 0, numTampers: 0},
                        weekly: {numOccupancies: 30, numGammaAlarms: 1, numNeutronAlarms: 0, numGammaNeutronAlarms: 0, numFaults: 0, numGammaFaults: 0, numNeutronFaults: 0, numTampers: 0},
                        daily: {numOccupancies: 5, numGammaAlarms: 0, numNeutronAlarms: 0, numGammaNeutronAlarms: 0, numFaults: 0, numGammaFaults: 0, numNeutronFaults: 0, numTampers: 0},
                    },
                },
            }]),
            fetchNodeControlStreams: cy.stub().resolves([]),
        } as any;

        const store = configureStore({
            reducer: {oshSlice: oshReducer, laneSlice: laneReducer},
            middleware: (getDefaultMiddleware) => getDefaultMiddleware({immutableCheck: false, serializableCheck: false}),
            preloadedState: {
                oshSlice: {nodes: [fakeNode], configNode: fakeNode},
                laneSlice: {lanes: [], laneMap: new Map(), oscarService: []},
            } as any,
        });

        cy.mount(
            <Provider store={store as any}>
                <ThemeProvider theme={getTheme("light")}>
                    <LanguageProvider>
                        <DataSourceContext.Provider value={{
                            laneMapRef: {current: new Map()},
                            laneMapReady: true,
                            readyLaneNames: new Set(),
                            activeViewKey: null,
                            viewError: null,
                            currentSession: {isAdmin: false},
                            scopedHref: (path: string) => path,
                        } as any}>
                            <NationalViewPage />
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </ThemeProvider>
            </Provider>,
        );

        // Non-admin sees Site Statistics and Operational Analytics, NOT admin-only tabs
        cy.get('[data-testid="national-tab-site-statistics"]').should("be.visible");
        cy.get('[data-testid="national-tab-operational-analytics"]').should("be.visible");
        cy.get('[data-testid="national-tab-operator-oversight"]').should("not.exist");
        cy.get('[data-testid="national-tab-fleet-benchmark"]').should("not.exist");
        cy.then(() => {
            expect(analyticsHits).to.equal(0);
        });

        cy.get('[data-testid="national-tab-operational-analytics"]').click();
        cy.wait("@lazyAnalytics");
        cy.get('[data-testid="operational-analytics-panel"]').should("be.visible");
        cy.get('[data-testid="analytics-kpi-occupancies"]').should("contain.text", "42,150");
    });

    it("exposes OPERATIONAL_ANALYTICS report type to standard users and registers operational-analytics custom dashboard widget", () => {
        const onSelect = cy.stub().as("onSelectReport");
        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <ReportTypeSelect report="" onSelect={onSelect} isAdmin={false} />
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.get('[role="combobox"]').click();
        cy.get('[data-testid="report-type-operational-analytics"]').should("be.visible").click();
        cy.get("@onSelectReport").should("have.been.calledWith", "OPERATIONAL_ANALYTICS");

        expect(KNOWN_WIDGET_TYPES).to.include("operational-analytics");
        expect(WIDGET_REGISTRY["operational-analytics"]).to.exist;
        const errors: string[] = [];
        const valid = validatePageConfig(
            {
                id: "ops-analytics-dashboard",
                title: "Ops Analytics",
                widgets: [
                    {
                        id: "w-analytics-1",
                        type: "operational-analytics",
                        config: buildDefaultWidgetConfig("operational-analytics"),
                    },
                ],
                layouts: {
                    lg: [{i: "w-analytics-1", x: 0, y: 0, w: 12, h: 14}],
                },
            },
            "test",
            errors,
        );
        expect(valid, errors.join("; ")).to.equal(true);
    });
});
