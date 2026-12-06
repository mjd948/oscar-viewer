import React from "react";
import {ThemeProvider} from "@mui/material";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import {getTheme} from "../../src/app/style/theme";
import FleetBenchmarkPanel from "../../src/app/_components/national/FleetBenchmarkPanel";
import NationalStatsTable from "../../src/app/_components/national/NationalStatsTable";
import type {
    FleetBenchmarkAggregation,
    NationalHealthSummary,
} from "../../src/lib/data/oscar/SubsystemDiagnosticsApi";

const AGGREGATION_RESPONSE: FleetBenchmarkAggregation = {
    schemaVersion: 1,
    generatedAt: "2026-12-05T12:00:00Z",
    exportsAccepted: 2,
    privacyGatePassedAll: true,
    totalOperatingLaneHours: 36000,
    totalOperatingMobileHours: 4200,
    climateBandsRepresented: ["HUMID_COASTAL", "ARID_DESERT"],
    byPortalModel: [
        {
            equipmentFamily: "RAPISCAN_RPM",
            driverModel: "Rapiscan-TSA-v3",
            siteCount: 2,
            unitCount: 14,
            operatingHours: 24000,
            totalDtcRatePer1000Hours: 1.45,
            estimatedMtbfHours: 689,
            diurnalSwingP50Pct: 3.2,
            rpmUptimePct: 99.62,
            cameraUptimePct: 98.91,
            topDtcRatesPer1000Hours: {"DIAG-GAMMA-NOISE": 0.92},
        },
    ],
    byMobileModelFirmware: [
        {
            equipmentFamily: "RS350_BACKPACK",
            deviceModel: "RSI RS-350",
            firmwareVersion: "v4.8.2",
            siteCount: 2,
            unitCount: 6,
            operatingHours: 4200,
            totalDtcRatePer1000Hours: 2.1,
            coldStartStabP95MedianSec: 42.5,
            batteryDecaySlopePctPer30d: -1.8,
            k40DriftP50Pct: 0.45,
            topDtcRatesPer1000Hours: {"DIAG-MOB-K40-DRIFT": 1.1},
        },
    ],
    byClimateTag: [
        {
            climateTag: "HUMID_COASTAL",
            siteCount: 1,
            operatingHours: 18000,
            totalDtcRatePer1000Hours: 1.8,
            rpmUptimePct: 99.5,
            cameraUptimePct: 98.4,
            topDtcRatesPer1000Hours: {"DIAG-GAMMA-NOISE": 1.1},
        },
        {
            climateTag: "ARID_DESERT",
            siteCount: 1,
            operatingHours: 18000,
            totalDtcRatePer1000Hours: 1.1,
            rpmUptimePct: 99.74,
            cameraUptimePct: 99.42,
            topDtcRatesPer1000Hours: {},
        },
    ],
    siteComparisons: [
        {
            sitePseudonym: "SITE-A7F2",
            laneCountBucket: "6-15",
            dailyThroughputTier: "5K_TO_15K",
            climateTags: ["HUMID_COASTAL"],
            oscarVersion: "4.2.0",
            operatingHours: 18000,
            totalDtcRatePer1000Hours: 1.8,
            rpmUptimePct: 99.5,
            cameraUptimePct: 98.4,
        },
        {
            sitePseudonym: "SITE-B9C1",
            laneCountBucket: "1-5",
            dailyThroughputTier: "1K_TO_5K",
            climateTags: ["ARID_DESERT"],
            oscarVersion: "4.2.0",
            operatingHours: 18000,
            totalDtcRatePer1000Hours: 1.1,
            rpmUptimePct: 99.74,
            cameraUptimePct: 99.42,
        },
    ],
};

describe("FleetBenchmarkPanel & NationalStatsTable Reliability (#161)", () => {
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem("language", "en");
    });

    it("uploads multiple fleet export files, verifies privacy gate badge, renders all comparison tables and federated roll-up", () => {
        cy.intercept("POST", "**/oscar/diagnostics/fleet-benchmark/aggregate", (req) => {
            expect(req.headers["x-requested-with"]).to.equal("XMLHttpRequest");
            expect(req.body.exports).to.have.length(2);
            req.reply({
                statusCode: 200,
                body: AGGREGATION_RESPONSE,
            });
        }).as("aggregateBenchmarks");

        const federatedMap = new Map<string, NationalHealthSummary>([
            [
                "Port Alpha",
                {
                    schemaVersion: 1,
                    generatedAt: "2026-12-05T12:00:00Z",
                    activeMaintenanceCount: 1,
                    criticalMaintenanceCount: 0,
                    advisoryCount: 2,
                    offlineSubsystemsCount: 0,
                    camerasDown: 0,
                    rpmsOffline: 0,
                    tampersActive: 0,
                    mobileWarningsCount: 0,
                    hostWarningsCount: 0,
                    topDtcCodes: ["DIAG-GAMMA-NOISE"],
                    laneCount: 8,
                    observedHours30d: 5760,
                    rpmUptimePct30d: 99.7,
                    cameraUptimePct30d: 98.8,
                    dtcRatePer1000LaneHours: 1.35,
                    topDtcTrends: [
                        {
                            dtcCode: "DIAG-GAMMA-NOISE",
                            activeCount: 2,
                            ratePer1000Hours: 1.1,
                            trendDirection: "UP",
                        },
                    ],
                },
            ],
        ]);

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <FleetBenchmarkPanel healthSummaryBySite={federatedMap} />
                </LanguageProvider>
            </ThemeProvider>,
        );

        // Federated roll-up renders immediately from supplied healthSummaryBySite
        cy.get('[data-testid="fleet-benchmark-federated-rollup"]')
            .should("be.visible")
            .and("contain.text", "Port Alpha")
            .and("contain.text", "99.70%");

        // Upload two de-identified JSON export files via file input
        const file1 = {
            contents: Cypress.Buffer.from(JSON.stringify({sitePseudonym: "SITE-A7F2", schemaVersion: 1})),
            fileName: "oscar-fleet-health-export-site-a.json",
            mimeType: "application/json",
        };
        const file2 = {
            contents: Cypress.Buffer.from(JSON.stringify({
                exportPayload: {sitePseudonym: "SITE-B9C1", schemaVersion: 1},
            })),
            fileName: "oscar-fleet-health-export-site-b.json",
            mimeType: "application/json",
        };

        cy.get('[data-testid="fleet-benchmark-file-input"]').selectFile([file1, file2], {force: true});
        cy.wait("@aggregateBenchmarks");

        cy.get('[data-testid="fleet-benchmark-loaded-file"]').should("have.length", 2);
        cy.get('[data-testid="fleet-benchmark-privacy-badge"]')
            .should("be.visible")
            .and("contain.text", "Privacy Redaction Gate Passed")
            .and("contain.text", "0 Site IDs");

        cy.get('[data-testid="fleet-benchmark-portal-table"]')
            .should("contain.text", "Rapiscan-TSA-v3")
            .and("contain.text", "99.62%");
        cy.get('[data-testid="fleet-benchmark-mobile-table"]')
            .should("contain.text", "RSI RS-350")
            .and("contain.text", "v4.8.2");
        cy.get('[data-testid="fleet-benchmark-climate-table"]')
            .should("contain.text", "Humid")
            .and("contain.text", "Arid");
        cy.get('[data-testid="fleet-benchmark-sites-table"]')
            .should("contain.text", "SITE-A7F2")
            .and("contain.text", "SITE-B9C1");
    });

    it("supports 1-click Include This Site's Voluntary Export and surfaces backend privacy-gate rejection errors", () => {
        cy.intercept("POST", "**/oscar/diagnostics/fleet-export/preview", {
            statusCode: 200,
            body: {
                schemaVersion: 1,
                privacyChecklist: {
                    passed: true,
                    siteIdentityCount: 0,
                    ipOrHostnameCount: 0,
                    gpsCoordinateCount: 0,
                    vehicleOrMediaCount: 0,
                    operatorFreeTextCount: 0,
                    violations: [],
                },
                exportPayload: {sitePseudonym: "SITE-LOCAL", schemaVersion: 1},
            },
        }).as("previewLocal");

        cy.intercept("POST", "**/oscar/diagnostics/fleet-benchmark/aggregate", {
            statusCode: 422,
            body: {error: "Privacy gate violation: unredacted IP address detected in export #1"},
        }).as("aggregateRejected");

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <FleetBenchmarkPanel />
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.get('[data-testid="fleet-benchmark-include-local-btn"]').click();
        cy.wait("@previewLocal");
        cy.wait("@aggregateRejected");

        cy.get('[data-testid="fleet-benchmark-error"]')
            .should("be.visible")
            .and("contain.text", "Privacy gate violation");
    });

    it("surfaces 30d RPM/Camera uptime SLA chips and Top DTC trends on NationalStatsTable when present", () => {
        cy.viewport(1400, 900);
        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <NationalStatsTable
                        selectedTimeRangeCounts={[
                            {
                                id: 1,
                                site: "Port Alpha",
                                numOccupancies: 1200,
                                numGammaAlarms: 14,
                                numNeutronAlarms: 1,
                                numGammaNeutronAlarms: 0,
                                numFaults: 2,
                                numGammaFaults: 1,
                                numNeutronFaults: 1,
                                numTampers: 0,
                                activeMaintenanceCount: 1,
                                criticalMaintenanceCount: 0,
                                offlineSubsystemsCount: 0,
                                rpmUptimePct30d: 99.65,
                                cameraUptimePct30d: 98.4,
                                laneCount: 6,
                                observedHours30d: 4320,
                                dtcRatePer1000LaneHours: 1.4,
                                topDtcTrends: [
                                    {
                                        dtcCode: "DIAG-GAMMA-NOISE",
                                        activeCount: 2,
                                        ratePer1000Hours: 1.2,
                                        trendDirection: "UP",
                                    },
                                ],
                            },
                        ]}
                    />
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.get('[data-testid="national-site-uptime-chips"]')
            .should("be.visible")
            .and("contain.text", "99.65%")
            .and("contain.text", "98.4%");
        cy.get('[data-testid="national-top-dtc-trends"]')
            .should("be.visible")
            .and("contain.text", "1.2");
    });

    it("keeps all core national statistics columns ahead of reliability columns and simultaneously rendered at 1280px", () => {
        cy.viewport(1280, 720);
        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <NationalStatsTable
                        selectedTimeRangeCounts={[
                            {
                                id: 1,
                                site: "Port Alpha",
                                numOccupancies: 1200,
                                numGammaAlarms: 14,
                                numNeutronAlarms: 7,
                                numGammaNeutronAlarms: 3,
                                numFaults: 11,
                                numGammaFaults: 5,
                                numNeutronFaults: 6,
                                numTampers: 4,
                                activeMaintenanceCount: 1,
                                criticalMaintenanceCount: 0,
                                offlineSubsystemsCount: 0,
                                rpmUptimePct30d: 99.65,
                                cameraUptimePct30d: 98.4,
                                laneCount: 6,
                                observedHours30d: 4320,
                                dtcRatePer1000LaneHours: 1.4,
                                topDtcTrends: [
                                    {
                                        dtcCode: "DIAG-GAMMA-NOISE",
                                        activeCount: 2,
                                        ratePer1000Hours: 1.2,
                                        trendDirection: "UP",
                                    },
                                ],
                            },
                        ]}
                    />
                </LanguageProvider>
            </ThemeProvider>,
        );

        const expectedFieldOrder = [
            "site",
            "activeMaintenanceCount",
            "offlineSubsystemsCount",
            "numGammaAlarms",
            "numNeutronAlarms",
            "numGammaNeutronAlarms",
            "numOccupancies",
            "numTampers",
            "numGammaFaults",
            "numNeutronFaults",
            "numFaults",
            "rpmUptimePct30d",
            "topDtcTrends",
        ];

        cy.get('.MuiDataGrid-columnHeader[data-field]').should(($headers) => {
            const fields = Array.from($headers, (el) => el.getAttribute("data-field"));
            expect(fields).to.deep.equal(expectedFieldOrder);
        });

        const expectedCoreCells: Array<[string, string]> = [
            ["numGammaAlarms", "14"],
            ["numNeutronAlarms", "7"],
            ["numGammaNeutronAlarms", "3"],
            ["numOccupancies", "1200"],
            ["numTampers", "4"],
            ["numGammaFaults", "5"],
            ["numNeutronFaults", "6"],
            ["numFaults", "11"],
        ];

        cy.get('.MuiDataGrid-row[data-id="1"]').within(() => {
            for (const [field, expectedText] of expectedCoreCells) {
                cy.get(`[data-field="${field}"]`)
                    .should("exist")
                    .and("contain.text", expectedText);
            }
            cy.get('[data-field="rpmUptimePct30d"] [data-testid="national-site-uptime-chips"]')
                .should("exist")
                .and("contain.text", "99.65%")
                .and("contain.text", "98.4%");
            cy.get('[data-field="topDtcTrends"] [data-testid="national-top-dtc-trends"]')
                .should("exist")
                .and("contain.text", "1.2");
        });
    });
});
