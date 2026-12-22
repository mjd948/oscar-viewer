/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useState} from "react";
import {ThemeProvider} from "@mui/material";
import {LanguageProvider, useLanguage} from "../../src/app/contexts/LanguageContext";
import {getTheme} from "../../src/app/style/theme";
import {
    DASHBOARD_WIDGETS_STORAGE_KEY,
    DEFAULT_DASHBOARD_WIDGET_VISIBILITY,
    getStoredDashboardWidgetVisibility,
    setStoredDashboardWidgetVisibility,
} from "../../src/app/utils/ChartUtils";
import CollapsedLaneExceptionStrip from "../../src/app/_components/dashboard/CollapsedLaneExceptionStrip";
import SubsystemDiagnosticsConsole from "../../src/app/_components/health/SubsystemDiagnosticsConsole";
import FleetReliabilityExportDialog from "../../src/app/_components/health/FleetReliabilityExportDialog";
import LaneLongTermHealthSection from "../../src/app/_components/lane-view/LaneLongTermHealthSection";
import NationalStatsTable from "../../src/app/_components/national/NationalStatsTable";
import ReportTypeSelect from "../../src/app/_components/reportgen/ReportTypeSelector";
import {parseJsonPreview} from "../../src/app/_components/reportgen/Report";
import {resolveEffectiveReportCommandType} from "../../src/lib/data/oscar/OSCARCommands";
import {WIDGET_REGISTRY} from "../../src/app/_components/layout/WidgetRegistry";
import {
    buildDefaultWidgetConfig,
    KNOWN_WIDGET_TYPES,
    PAGE_CONFIG_SCHEMA_VERSION,
} from "../../src/lib/layout/PageConfigTypes";
import {validateExportedConfig} from "../../src/lib/layout/ConfigValidation";
import {
    acknowledgeSubsystemsBatch,
    type AssessmentRulesResponse,
    type BackfillStatus,
    controlDiagnosticsBackfill,
    type DiagnosticIndicator,
    type ExceptionStripSummary,
    fetchAssessmentRules,
    fetchHostHealthTrendsSafe,
    fetchLaneHealthTrendsSafe,
    fetchMobileHealthTrendsSafe,
    fetchNationalHealthSummarySafe,
    fetchSubsystemDiagnosticsSafe,
    type FleetExportPreviewResponse,
    type LaneHealthTrendsResponse,
    sanitizeTargetForTestId,
    type SubsystemDiagnosticsResponse,
} from "../../src/lib/data/oscar/SubsystemDiagnosticsApi";

function wrapProviders(children: React.ReactNode, mode: "light" | "dark" = "light") {
    return (
        <ThemeProvider theme={getTheme(mode)}>
            <LanguageProvider>{children}</LanguageProvider>
        </ThemeProvider>
    );
}

const SAMPLE_EXCEPTION_STRIP: ExceptionStripSummary = {
    camerasDown: 2,
    rpmsOffline: 1,
    tampersActive: 1,
    activeMaintenanceCount: 3,
    criticalMaintenanceCount: 0,
    advisoryCount: 1,
    mobileWarningsCount: 1,
    hostWarningsCount: 0,
    affectedSummary: [
        {
            type: "CAMERA_DOWN",
            targetUid: "urn:osh:system:lane:lane-02",
            label: "Lane02",
            severity: "CRITICAL",
            since: "2026-12-02T17:45:00Z",
        },
        {
            type: "RPM_OFFLINE",
            targetUid: "urn:osh:system:lane:lane-04",
            label: "Lane04",
            severity: "CRITICAL",
            since: "2026-12-02T18:01:00Z",
        },
        {
            type: "TAMPER_ACTIVE",
            targetUid: "urn:osh:system:lane:lane-05",
            label: "Lane05",
            severity: "MAINTENANCE",
            since: "2026-12-02T18:10:00Z",
        },
        {
            type: "MAINTENANCE_DTC",
            targetUid: "urn:osh:system:lane:lane-07",
            label: "Lane07",
            severity: "MAINTENANCE",
            dtcCode: "DIAG-GAMMA-DIURNAL",
            since: "2026-12-02T15:41:08Z",
        },
    ],
};

const NOMINAL_EXCEPTION_STRIP: ExceptionStripSummary = {
    camerasDown: 0,
    rpmsOffline: 0,
    tampersActive: 0,
    activeMaintenanceCount: 0,
    criticalMaintenanceCount: 0,
    advisoryCount: 0,
    mobileWarningsCount: 0,
    hostWarningsCount: 0,
    affectedSummary: [],
};

const MATRIX_DAYS_20 = Array.from({length: 20}, (_, idx) =>
    `2026-11-${String(idx + 11).padStart(2, "0")}`,
);

const SAMPLE_DIAGNOSTICS: SubsystemDiagnosticsResponse = {
    schemaVersion: 1,
    generatedAt: "2026-12-03T02:00:00Z",
    windowDays: 30,
    activeWeatherNotice: {
        dtcCode: "DIAG-WEATHER-RAINFALL",
        title: "Rainfall Washout Context Active (Pb-214)",
        message: "All site gamma portals elevated +18% in concert while neutron baselines remain flat.",
        operatorImpact: "Secondary inspection procedures still apply during active radiation faults.",
    },
    exceptionStrip: SAMPLE_EXCEPTION_STRIP,
    fleetMatrix: {
        days: MATRIX_DAYS_20,
        rows: [
            {
                targetUid: "urn:osh:system:lane:lane-07",
                label: "Lane07",
                domain: "SENSORS",
                equipmentFamily: "RAPISCAN_RPM",
                dailyStates: MATRIX_DAYS_20.map((_, idx) =>
                    idx >= 16 ? "MAINTENANCE" : idx >= 13 ? "ADVISORY" : "OK",
                ),
            },
            {
                targetUid: "urn:osh:system:lane:lane-08",
                label: "Lane08",
                domain: "SENSORS",
                equipmentFamily: "RAPISCAN_RPM",
                dailyStates: MATRIX_DAYS_20.map(() => "OK"),
            },
        ],
    },
    correlatedOutageGroups: [
        {
            groupId: "burst-2026-12-02T14:22:01Z",
            occurredAt: "2026-12-02T14:22:01Z",
            affectedLaneUids: [
                "urn:osh:system:lane:lane-01",
                "urn:osh:system:lane:lane-02",
                "urn:osh:system:lane:lane-03",
            ],
            affectedLaneLabels: ["Lane01", "Lane02", "Lane03"],
            durationSeconds: 18,
            summary: "3 lanes dropped offline within 2s — check shared Ethernet switch, fiber uplink, or lane power circuit.",
        },
    ],
    mobileUnits: [
        {
            deviceUid: "urn:osh:mobile:rs350-01",
            label: "RS350-Unit01",
            deviceModel: "RS-350",
            firmwareVersion: "2.4.1",
            status: "ADVISORY",
            estimatedFullRuntimeMin: 430,
            batteryDecayMinPer30d: -14.5,
            coldStartStabP50Sec: 78,
            coldStartStabP95Sec: 165,
            k40PeakDriftPct: 1.8,
            energyResolutionFwhmPct: 7.4,
            rtcClockSkewMaxSec: 1.5,
            gpsFixLossPct: 0.4,
            runtimeSparkline: [510, 492, 470, 452, 430],
        },
    ],
    hostSnapshot: {
        configured: true,
        available: true,
        stale: false,
        updatedAt: "2026-12-03T01:55:00Z",
        nvmeWearPctUsed: 12,
        nvmeAvailableSparePct: 98,
        nvmeMediaErrors: 0,
        usbBackupWearPctUsed: 4,
        hoursSinceVerifiedBackup: 0.5,
        diskUsedPct: 34.2,
        projectedDaysTo85PctDisk: 410,
        cpuTempCMax: 58,
        cpuThermalThrottleDelta: 0,
        nicLinkSpeedMbps: 1000,
        ntpMaxOffsetMs: 1.4,
        tlsCertDaysRemaining: 190,
        upsStatus: "ONLINE",
    },
    indicators: [
        {
            indicatorId: "ind-gamma-diurnal-07",
            dtcCode: "DIAG-GAMMA-DIURNAL",
            domain: "SENSORS",
            severity: "MAINTENANCE",
            subsystemType: "GAMMA",
            targetUid: "urn:osh:system:lane:lane-07",
            targetLabel: "Lane07",
            equipmentFamily: "RAPISCAN_RPM",
            advisorId: "rapiscan-rpm",
            state: "ACTIVE",
            firstSeenAt: "2026-11-26T09:14:22Z",
            lastSeenAt: "2026-12-02T15:41:08Z",
            resolvedAt: null,
            occurrenceCount: 6,
            windowDays: 7,
            currentRateMetric: 3.4,
            observedText: "Gamma background diurnal amplitude is 34% of mean (3.4x site median) over 6 of the last 7 days, peaking 15:00–17:00.",
            operatorImpact: "Detector sensitivity varies with afternoon temperature; screening remains active unless a Gamma High fault occurs.",
            possibleCauses: [
                "Possible photomultiplier tube (PMT) high-voltage thermal gain sensitivity",
                "Possible cabinet thermal insulation or ventilation degradation",
            ],
            recommendedChecks: [
                "Perform an external visual check of cabinet sun-shielding, ventilation openings, and door seals for heat buildup or obstruction.",
                "Coordinate with qualified maintenance or reachback personnel to evaluate detector gain stability and whether an alignment check is warranted before adjusting internal electronics.",
            ],
            reachbackNotes: "Detector g2 (38% swing) and g4 (29% swing) show asymmetric thermal tracking compared to site peer median.",
            referenceTags: ["THERMAL-SWING", "CABINET-ENVIRONMENT", "QUALIFIED-TECH-REVIEW"],
            ack: {
                action: null,
                byUser: null,
                at: null,
                until: null,
                note: null,
                baselineRate: null,
                rearmCount: 0,
            },
            sparkline: {
                timestamps: ["2026-11-30T00:00:00Z", "2026-12-01T15:00:00Z", "2026-12-02T15:00:00Z"],
                laneValues: [121.2, 148.0, 154.5],
                siteMedianValues: [120.5, 121.1, 120.2],
            },
            recentFaultTimestamps: ["2026-12-02T15:41:08Z"],
            drilldownLinks: {
                laneView: "/lane-view?name=Lane07",
                eventLog: "/event-log?lane=Lane07&status=Fault",
            },
        },
        {
            indicatorId: "ind-host-nvme-01",
            dtcCode: "DIAG-HOST-STORAGE-THERMAL",
            domain: "HOST",
            severity: "CRITICAL",
            subsystemType: "STORAGE",
            targetUid: "urn:ornl:oscar:host:local",
            targetLabel: "OSCAR-Host",
            equipmentFamily: "HOST_APPLIANCE",
            advisorId: "host-ups",
            state: "ACTIVE",
            firstSeenAt: "2026-12-01T08:00:00Z",
            lastSeenAt: "2026-12-02T20:00:00Z",
            resolvedAt: null,
            occurrenceCount: 2,
            windowDays: 30,
            observedText: "Primary NVMe wear reached 84% with projected disk threshold within 21 days.",
            operatorImpact: "Continued archival writes may degrade storage resilience if drive replacement is deferred.",
            possibleCauses: ["High cumulative write amplification over extended operational service"],
            recommendedChecks: ["Verify USB NVMe backup parity and schedule primary SSD replacement."],
            referenceTags: ["SMART-WEAR"],
            ack: null,
            sparkline: null,
            drilldownLinks: null,
        },
        {
            indicatorId: "ind-snoozed-cam-02",
            dtcCode: "DIAG-CAM-OPTICS-OCR",
            domain: "SENSORS",
            severity: "ADVISORY",
            subsystemType: "CAMERA",
            targetUid: "urn:osh:system:lane:lane-02",
            targetLabel: "Lane02",
            equipmentFamily: "RTSP_CAMERA",
            advisorId: "camera-ocr",
            state: "SNOOZED",
            firstSeenAt: "2026-11-28T02:00:00Z",
            lastSeenAt: "2026-11-30T03:00:00Z",
            resolvedAt: null,
            occurrenceCount: 3,
            windowDays: 7,
            observedText: "Nighttime luminance fell below threshold for 2 consecutive nights.",
            operatorImpact: "Reduced nighttime license plate readability.",
            possibleCauses: ["Possible IR illuminator outage or lens fouling"],
            recommendedChecks: ["Inspect IR illuminator and clean camera housing glass."],
            ack: {
                action: "SNOOZE_7D",
                byUser: "tech1",
                at: "2026-11-30T10:00:00Z",
                until: "2026-12-07T10:00:00Z",
                note: "Waiting on replacement IR lamp",
                baselineRate: 1.0,
                rearmCount: 0,
            },
        },
    ],
    serviceAnnotations: [],
    advisors: [
        {advisorId: "rapiscan-rpm", displayName: "Rapiscan / TSA RPM Advisor", supportedFamilies: ["RAPISCAN_RPM"]},
        {advisorId: "host-ups", displayName: "Host & UPS Advisor", supportedFamilies: ["HOST_APPLIANCE"]},
        {advisorId: "camera-ocr", displayName: "Camera & OCR Advisor", supportedFamilies: ["RTSP_CAMERA"]},
    ],
};

const SAMPLE_LANE_TRENDS: LaneHealthTrendsResponse = {
    schemaVersion: 1,
    laneUid: "urn:osh:system:lane:lane-07",
    laneLabel: "Lane07",
    equipmentFamily: "RAPISCAN_RPM",
    days: 30,
    peerMode: "SITE_MEDIAN",
    laneSeries: [
        {
            bucketHourUtc: "2026-12-01T00:00:00Z",
            gammaBgMean: 120.5,
            gammaChannelMeans: [119.0, 124.0, 118.5, 120.5],
            neutronBgMean: 1.3,
            neutronChannelMeans: [0.32, 0.34, 0.31, 0.33],
        },
        {
            bucketHourUtc: "2026-12-01T15:00:00Z",
            gammaBgMean: 152.4,
            gammaChannelMeans: [122.0, 178.0, 121.0, 159.0],
            neutronBgMean: 1.4,
            neutronChannelMeans: [0.35, 0.36, 0.34, 0.35],
        },
        {
            bucketHourUtc: "2026-12-02T15:00:00Z",
            gammaBgMean: 148.2,
            gammaChannelMeans: [121.5, 168.5, 121.4, 152.1],
            neutronBgMean: 1.35,
            neutronChannelMeans: [0.34, 0.35, 0.33, 0.33],
        },
    ],
    sitePeerRibbon: [
        {bucketHourUtc: "2026-12-01T00:00:00Z", p25: 117.0, p50: 120.0, p75: 123.0},
        {bucketHourUtc: "2026-12-01T15:00:00Z", p25: 118.0, p50: 121.0, p75: 124.5},
        {bucketHourUtc: "2026-12-02T15:00:00Z", p25: 118.0, p50: 121.0, p75: 124.2},
    ],
    diurnalMatrix: {
        dates: ["2026-11-30", "2026-12-01", "2026-12-02"],
        hoursUtc: [0, 3, 6, 9, 12, 15, 18, 21],
        deltaPctGrid: [
            [0.2, 0.5, 1.0, 0.4, 4.0, 28.0, 19.0, 1.2],
            [0.1, -0.3, 0.8, 1.1, 6.0, 34.5, 22.0, 0.5],
            [-0.4, 0.2, 0.4, 0.9, 5.5, 31.2, 18.4, -0.1],
        ],
    },
    faultBarcodeTicks: [
        {timestampUtc: "2026-12-01T15:32:00Z", category: "GAMMA_HIGH", severity: "MAINTENANCE"},
        {timestampUtc: "2026-12-02T06:10:00Z", category: "TAMPER", severity: "ADVISORY"},
        {timestampUtc: "2026-12-02T15:41:08Z", category: "GAMMA_HIGH", severity: "MAINTENANCE"},
    ],
    serviceAnnotations: [
        {
            annotationId: "ann-1",
            scopeType: "LANE",
            targetUid: "urn:osh:system:lane:lane-07",
            targetLabel: "Lane07",
            serviceTimeUtc: "2026-12-01T14:00:00Z",
            category: "CALIBRATION",
            summary: "Aligned Lane07 g2/g4 via MCA8000D",
            author: "admin",
            linkedIndicatorIds: ["ind-gamma-diurnal-07"],
        },
    ],
    indicators: [SAMPLE_DIAGNOSTICS.indicators[0]],
};

const SAMPLE_EXPORT_PREVIEW: FleetExportPreviewResponse = {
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
    exportPayload: {
        schemaVersion: 1,
        exportType: "OSCAR_VOLUNTARY_FLEET_RELIABILITY",
        exportedAtUtc: "2026-12-03T02:00:00Z",
        windowDays: 90,
        privacyAttestation: {
            allowlistSerialized: true,
            containsSiteIdentity: false,
            containsLocationOrIp: false,
            containsVehicleOrMediaData: false,
            containsOperatorFreeText: false,
            pseudonymMode: "EPHEMERAL_PER_EXPORT",
        },
        siteProfile: {
            dailyThroughputTier: "1K_TO_5K",
            climateTags: ["HUMID_COASTAL"],
        },
        portalModels: [],
        mobileModels: [],
        hostAndPowerProfile: {},
    },
};

describe("OSCAR v4.1.0 Predictive Subsystem Health frontend", () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.localStorage.setItem("language", "en");
    });

    it("degrades gracefully on 404/network failure across all Safe API helpers and sanitizes target IDs", () => {
        expect(sanitizeTargetForTestId("Lane07")).to.equal("Lane07");
        expect(sanitizeTargetForTestId("Lane 07 / North")).to.equal("Lane-07-North");

        const requestedUrls: string[] = [];
        cy.stub(window, "fetch").callsFake(async (input: RequestInfo | URL) => {
            requestedUrls.push(String(input));
            return new Response("", {status: 404});
        });

        cy.then(async () => {
            expect(await fetchSubsystemDiagnosticsSafe()).to.equal(null);
            expect(await fetchNationalHealthSummarySafe()).to.equal(null);
            expect(await fetchLaneHealthTrendsSafe("Lane07", {days: 30})).to.equal(null);
            expect(await fetchMobileHealthTrendsSafe("rs350-01", {days: 90})).to.equal(null);
            expect(await fetchHostHealthTrendsSafe({days: 30})).to.equal(null);
            expect(requestedUrls).to.include("/sensorhub/oscar/diagnostics/subsystems?domain=ALL&includeDismissed=false&windowDays=30");
            expect(requestedUrls).to.include("/oscar/diagnostics/subsystems?domain=ALL&includeDismissed=false&windowDays=30");
            expect(requestedUrls).to.include("/sensorhub/oscar/diagnostics/national-summary");
            expect(requestedUrls).to.include("/sensorhub/oscar/diagnostics/lanes/Lane07/trends?days=30");
        });
    });

    it("defaults Dashboard Lane Status to collapsed, renders CollapsedLaneExceptionStrip pills + popover drilldown, nominal badge, and 1-click expand", () => {
        expect(DEFAULT_DASHBOARD_WIDGET_VISIBILITY.laneStatus).to.equal(false);
        window.localStorage.removeItem(DASHBOARD_WIDGETS_STORAGE_KEY);
        expect(getStoredDashboardWidgetVisibility().laneStatus).to.equal(false);

        function ExpandHarness() {
            const [expanded, setExpanded] = useState(getStoredDashboardWidgetVisibility().laneStatus);
            const handleExpand = () => {
                setExpanded(true);
                setStoredDashboardWidgetVisibility({
                    ...DEFAULT_DASHBOARD_WIDGET_VISIBILITY,
                    laneStatus: true,
                });
            };
            return (
                <div>
                    {expanded ? (
                        <div data-testid="lane-status-expanded-sentinel">Lane Status Expanded</div>
                    ) : (
                        <CollapsedLaneExceptionStrip
                            exceptionStrip={SAMPLE_EXCEPTION_STRIP}
                            laneCount={50}
                            onExpand={handleExpand}
                        />
                    )}
                </div>
            );
        }

        cy.mount(wrapProviders(<ExpandHarness/>));
        cy.get('[data-testid="collapsed-lane-exception-strip"]').should("be.visible");
        cy.get('[data-testid="exception-pill-nominal"]').should("not.exist");
        cy.get('[data-testid="exception-pill-cameras"]').should("contain.text", "2 Cameras down");
        cy.get('[data-testid="exception-pill-rpms"]').should("contain.text", "1 RPMs offline");
        cy.get('[data-testid="exception-pill-tampers"]').should("contain.text", "1 Tampers active");
        cy.get('[data-testid="exception-pill-maintenance"]').should("contain.text", "3 Maintenance").click();

        cy.get('[data-testid="collapsed-lane-exception-popover"]').should("be.visible").within(() => {
            cy.contains("Lane07").should("be.visible");
            cy.contains("Daily Gamma Background Swing").should("be.visible");
            cy.get('[data-testid="exception-popover-lane-link-Lane07"]')
                .should("have.attr", "href")
                .and("include", "/lane-view?name=Lane07");
            cy.get('[data-testid="exception-popover-health-link"]')
                .should("have.attr", "href", "/health?tab=issues");
        });

        // Close popover with Escape, then test 1-click expand and persistence
        cy.get("body").type("{esc}");
        cy.get('[data-testid="collapsed-lane-expand-btn"]').click();
        cy.get('[data-testid="lane-status-expanded-sentinel"]').should("be.visible");
        cy.then(() => {
            expect(getStoredDashboardWidgetVisibility().laneStatus).to.equal(true);
        });

        // Non-lane maintenance targets (HOST, MOBILE, SITE) route to /health tabs (NEVER /lane-view) and format nanosecond timestamps
        cy.mount(wrapProviders(
            <CollapsedLaneExceptionStrip
                exceptionStrip={{
                    ...SAMPLE_EXCEPTION_STRIP,
                    activeMaintenanceCount: 3,
                    affectedSummary: [
                        {
                            type: "MAINTENANCE_DTC",
                            targetUid: "host:server",
                            label: "OSCAR Host Server",
                            severity: "CRITICAL",
                            dtcCode: "DIAG-HOST-STORAGE-THERMAL",
                            since: "2026-12-04T01:09:35.250711101Z",
                        },
                        {
                            type: "MAINTENANCE_DTC",
                            targetUid: "urn:osh:mobile:rs350-01",
                            label: "RS350-Unit01",
                            severity: "MAINTENANCE",
                            dtcCode: "DIAG-MOBILE-STAB-BATT",
                            since: "2026-12-04T01:00:00Z",
                        },
                        {
                            type: "MAINTENANCE_DTC",
                            targetUid: "site:weather",
                            label: "Site Weather (Rainfall Washout)",
                            severity: "MAINTENANCE",
                            dtcCode: "DIAG-WEATHER-RAINFALL",
                            since: "2026-12-04T01:05:00Z",
                        },
                    ],
                }}
                laneCount={50}
                onExpand={cy.stub()}
            />,
        ));
        cy.get('[data-testid="exception-pill-maintenance"]').click();
        cy.get('[data-testid="collapsed-lane-exception-popover"]').should("be.visible").within(() => {
            cy.contains("OSCAR Host Server").should("be.visible");
            cy.contains("Host Server Storage, Cooling, Backup or TLS Alert").should("be.visible");
            cy.contains("DIAG-HOST-STORAGE-THERMAL").should("not.exist");
            cy.contains(".250711101Z").should("not.exist");
            cy.get('[data-testid="exception-popover-infra-link-OSCAR-Host-Server"]')
                .should("be.visible")
                .and("contain.text", "Host & Power")
                .and("have.attr", "href", "/health?tab=infrastructure");
            cy.get('[data-testid="exception-popover-fleet-link-RS350-Unit01"]')
                .should("be.visible")
                .and("contain.text", "Fleet & Mobile")
                .and("have.attr", "href", "/health?tab=fleet");
            cy.get('[data-testid="exception-popover-issues-link-Site-Weather-Rainfall-Washout"]')
                .should("be.visible")
                .and("contain.text", "Maintenance Issues")
                .and("have.attr", "href", "/health?tab=issues");
            cy.get('a[href*="/lane-view"]').should("not.exist");
        });
        cy.get("body").type("{esc}");

        // Nominal strip renders muted green badge and hides all issue pills
        cy.mount(wrapProviders(
            <CollapsedLaneExceptionStrip
                exceptionStrip={NOMINAL_EXCEPTION_STRIP}
                laneCount={50}
                onExpand={cy.stub()}
            />,
        ));
        cy.get('[data-testid="exception-pill-nominal"]').should("be.visible").and("contain.text", "All subsystems nominal");
        cy.get('[data-testid="exception-pill-cameras"]').should("not.exist");
        cy.get('[data-testid="exception-pill-rpms"]').should("not.exist");
        cy.get('[data-testid="exception-pill-tampers"]').should("not.exist");
        cy.get('[data-testid="exception-pill-maintenance"]').should("not.exist");
    });

    it("renders SubsystemDiagnosticsConsole domain tabs, weather notice, correlated outages, DTC cards, acknowledge flow, matrix, mobile strip, and host card", () => {
        cy.intercept("POST", "/sensorhub/oscar/diagnostics/subsystems/ind-gamma-diurnal-07/acknowledge", (req) => {
            expect(req.body.action).to.equal("SNOOZE_7D");
            expect(req.body.note).to.equal("Scheduled MCA alignment next Tuesday");
            expect(req.body.createServiceAnnotation).to.equal(true);
            expect(req.body.serviceCategory).to.equal("CALIBRATION");
            req.reply({
                statusCode: 200,
                body: {
                    indicator: {
                        ...SAMPLE_DIAGNOSTICS.indicators[0],
                        state: "SNOOZED",
                        ack: {
                            action: "SNOOZE_7D",
                            byUser: "admin",
                            at: "2026-12-03T02:10:00Z",
                            until: "2026-12-10T02:10:00Z",
                            note: req.body.note,
                            baselineRate: 3.4,
                            rearmCount: 0,
                        },
                    },
                },
            });
        }).as("ackIndicator");

        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={SAMPLE_DIAGNOSTICS}
                isAdmin
                canAcknowledge
            />,
        ));

        cy.get('[data-testid="diagnostics-console"]').should("be.visible");
        cy.get('[data-testid="diagnostics-weather-notice"]')
            .should("be.visible")
            .and("contain.text", "Pb-214")
            .and("contain.text", "Secondary inspection");
        cy.get('[data-testid="correlated-outage-card"]')
            .should("be.visible")
            .and("contain.text", "Lane01")
            .and("contain.text", "Lane03");

        // Verify evidence-first DTC card content, plain-language headline, technical footer, and modular advisor chip
        cy.get('[data-testid="dtc-card-DIAG-GAMMA-DIURNAL-Lane07"]').should("be.visible").within(() => {
            cy.get("> summary")
                .should("contain.text", "Maintenance")
                .and("contain.text", "Daily Gamma Background Swing")
                .and("not.contain.text", "DIAG-GAMMA-DIURNAL");
            cy.get('[data-testid="dtc-equipment-family"]').should("contain.text", "Radiation Portal (Rapiscan/TSA)");
            cy.get('[data-testid="dtc-advisor-rapiscan-rpm"]').should("contain.text", "Rapiscan / TSA RPM Advisor");
            cy.contains("Observed Telemetry").should("be.visible");
            cy.contains("3.4x site median").should("be.visible");
            cy.contains("Operator Impact").should("be.visible");
            cy.contains("Possible Causes").should("be.visible");
            cy.contains("Recommended Checks").should("be.visible");
            cy.contains("qualified maintenance").should("be.visible");
            cy.contains("Thermal Swing").should("be.visible");
            cy.get('[data-testid="dtc-technical-code"]').should("be.visible").and("contain.text", "Code: DIAG-GAMMA-DIURNAL");
            cy.get('[data-testid="dtc-sparkline-Lane07"]').should("exist");
            cy.get('[data-testid="dtc-acknowledge-btn"]').should("be.visible");
        });

        // Snoozed indicator hidden by default, shown when toggle enabled
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane02"]').should("not.exist");
        cy.get('[data-testid="diagnostics-include-dismissed-toggle"] input[type="checkbox"]').click();
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane02"]').should("be.visible");
        cy.get('[data-testid="diagnostics-include-dismissed-toggle"] input[type="checkbox"]').click();

        // Domain tab filtering: HOST shows only host DTC and hides Lane07
        cy.get('[data-testid="diagnostics-tab-HOST"]').click();
        cy.get('[data-testid="dtc-card-DIAG-HOST-STORAGE-THERMAL-OSCAR-Host"]').should("be.visible");
        cy.get('[data-testid="dtc-card-DIAG-GAMMA-DIURNAL-Lane07"]').should("not.exist");
        cy.get('[data-testid="host-hardware-health-card"]').should("be.visible").and("contain.text", "12%");

        // Switch back to ALL and verify Fleet Matrix & Mobile Health Strip
        cy.get('[data-testid="diagnostics-tab-ALL"]').click();
        cy.get('[data-testid="fleet-health-matrix"]').should("be.visible").and("contain.text", "Lane07");
        cy.get('[data-testid="mobile-health-strip"]').should("be.visible").within(() => {
            cy.contains("RS350-Unit01").should("be.visible");
            cy.contains("430 min").should("be.visible");
            cy.contains("78s / 165s").should("be.visible");
            cy.contains("+1.80% · 7.4%").should("be.visible");
        });

        // Acknowledge / Snooze + create service annotation workflow
        cy.get('[data-testid="dtc-card-DIAG-GAMMA-DIURNAL-Lane07"] [data-testid="dtc-acknowledge-btn"]').click();
        cy.get('[data-testid="dtc-acknowledge-dialog"]').should("be.visible").within(() => {
            cy.get('[data-testid="dtc-ack-note-input"]').type("Scheduled MCA alignment next Tuesday");
            cy.get('[data-testid="dtc-ack-create-annotation-checkbox"] input[type="checkbox"]').check();
            cy.get('[data-testid="dtc-ack-submit-btn"]').click();
        });
        cy.wait("@ackIndicator");
        cy.get('[data-testid="dtc-card-DIAG-GAMMA-DIURNAL-Lane07"]').should("not.exist");

        // Nominal empty state when 0 indicators and 0 outages, and viewer RBAC hides admin/ack controls
        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={{
                    ...SAMPLE_DIAGNOSTICS,
                    activeWeatherNotice: null,
                    correlatedOutageGroups: [],
                    indicators: [],
                    mobileUnits: [],
                    hostSnapshot: {configured: false, available: false, stale: false},
                }}
                isAdmin={false}
                canAcknowledge={false}
            />,
            "dark",
        ));
        cy.get('[data-testid="diagnostics-nominal-empty"]').should("be.visible");
        cy.get('[data-testid="diagnostics-open-fleet-export-btn"]').should("not.exist");
        cy.get('[data-testid="host-hardware-health-card"]').should("not.exist");
        cy.get('[data-testid="mobile-health-strip"]').should("not.exist");
    });

    it("renders LaneLongTermHealthSection with Peer Envelope Chart, g1..g4 toggle, Diurnal Heatmap, Barcode, and Service Annotations", () => {
        cy.intercept("GET", "/sensorhub/oscar/diagnostics/lanes/*/trends?days=90", {
            statusCode: 200,
            body: {...SAMPLE_LANE_TRENDS, days: 90},
        }).as("trends90d");

        cy.intercept("POST", "/sensorhub/oscar/diagnostics/service-annotations", (req) => {
            expect(req.body.scopeType).to.equal("LANE");
            expect(req.body.category).to.equal("CALIBRATION");
            expect(req.body.summary).to.equal("Replaced desiccant and re-aligned PMT HV");
            req.reply({
                statusCode: 200,
                body: {
                    annotationId: "ann-2",
                    scopeType: "LANE",
                    targetUid: req.body.targetUid,
                    targetLabel: req.body.targetLabel,
                    serviceTimeUtc: "2026-12-02T12:00:00Z",
                    category: req.body.category,
                    summary: req.body.summary,
                    author: "admin",
                    linkedIndicatorIds: [],
                },
            });
        }).as("createAnnotation");

        cy.mount(wrapProviders(
            <LaneLongTermHealthSection
                laneUid="urn:osh:system:lane:lane-07"
                laneLabel="Lane07"
                initialTrends={SAMPLE_LANE_TRENDS}
                canLogMaintenance
            />,
        ));

        cy.get('[data-testid="lane-long-term-health-section"]').should("be.visible");
        cy.get('[data-testid="lane-peer-envelope-chart"]').should("be.visible");
        cy.get('[data-testid="lane-peer-envelope-ribbon"]').should("exist");
        cy.get('[data-testid="service-annotation-marker"]').should("have.length", 1);

        // Toggle per-channel g1..g4 traces
        cy.get('[data-testid="lane-peer-channel-toggle"] input[type="checkbox"]').click();
        cy.get('[data-testid="lane-peer-channel-g1"]').should("exist");
        cy.get('[data-testid="lane-peer-channel-g4"]').should("exist");

        // Verify diurnal clock heatmap & event burst barcode
        cy.get('[data-testid="lane-diurnal-heatmap"]').should("be.visible");
        cy.get('[data-testid="event-burst-barcode"]').should("be.visible");
        cy.get('[data-testid="event-burst-tick"]').should("have.length", 3);

        // Log a new maintenance action and verify marker count increases to 2
        cy.get('[data-testid="log-service-annotation-btn"]').click();
        cy.get('[data-testid="log-service-annotation-dialog"]').should("be.visible").within(() => {
            cy.get('[data-testid="service-annotation-summary-input"]').type("Replaced desiccant and re-aligned PMT HV");
            cy.get('[data-testid="service-annotation-submit-btn"]').click();
        });
        cy.wait("@createAnnotation");
        cy.get('[data-testid="service-annotation-marker"]').should("have.length", 2);

        // Switch range selector to 90d
        cy.get('[data-testid="lane-trends-range-90d"]').click();
        cy.wait("@trends90d");
    });

    it("auto-collapses nominal LaneLongTermHealthSection to a 1-line summary bar, expands on click, and auto-expands on active MAINTENANCE/CRITICAL issues", () => {
        const onNominalSummary = cy.stub().as("onNominalSummary");
        const nominalTrends: LaneHealthTrendsResponse = {
            ...SAMPLE_LANE_TRENDS,
            indicators: [
                {
                    ...SAMPLE_DIAGNOSTICS.indicators[2],
                    severity: "ADVISORY",
                    state: "ACTIVE",
                },
            ],
        };

        cy.mount(wrapProviders(
            <LaneLongTermHealthSection
                laneUid="urn:osh:system:lane:lane-08"
                laneLabel="Lane08"
                initialTrends={nominalTrends}
                onActiveIssueSummary={onNominalSummary}
            />,
        ));

        // Nominal (or ADVISORY-only) lane stays collapsed by default to a crisp 1-line bar
        cy.get('[data-testid="lane-long-term-health-section"]').should("be.visible");
        cy.get('[data-testid="lane-long-term-health-nominal-summary"]')
            .should("be.visible")
            .and("contain.text", "Long-Term Subsystem Health: Nominal (30d)");
        cy.get('[data-testid="lane-long-term-health-toggle"]')
            .should("have.attr", "aria-expanded", "false")
            .and("contain.text", "Show Trends");
        cy.get('[data-testid="lane-peer-envelope-chart"]').should("not.exist");
        cy.get("@onNominalSummary").should("have.been.calledWith", []);

        // Clicking toggle expands full trends, range selector, and diurnal profile
        cy.get('[data-testid="lane-long-term-health-toggle"]').click();
        cy.get('[data-testid="lane-long-term-health-toggle"]')
            .should("have.attr", "aria-expanded", "true")
            .and("contain.text", "Hide Trends");
        cy.get('[data-testid="lane-peer-envelope-chart"]').should("be.visible");
        cy.get('[data-testid="lane-diurnal-heatmap"]').should("be.visible");

        // Degraded lane (active MAINTENANCE/CRITICAL) auto-expands and emits active issue summary
        const onDegradedSummary = cy.stub().as("onDegradedSummary");
        cy.mount(wrapProviders(
            <LaneLongTermHealthSection
                laneUid="urn:osh:system:lane:lane-07"
                laneLabel="Lane07"
                initialTrends={SAMPLE_LANE_TRENDS}
                onActiveIssueSummary={onDegradedSummary}
            />,
        ));
        cy.get('[data-testid="lane-long-term-health-toggle"]').should("have.attr", "aria-expanded", "true");
        cy.get('[data-testid="lane-peer-envelope-chart"]').should("be.visible");
        cy.get("@onDegradedSummary").should("have.been.calledWithMatch", [
            Cypress.sinon.match({indicatorId: "ind-gamma-diurnal-07", severity: "MAINTENANCE"}),
        ]);
    });

    it("renders local-time 24h Average Day Profile with Normal Band, Local|UTC toggle, plain-language summary badge, and collapsed Advanced Day-by-Day Matrix", () => {
        // 1. Peaked diurnal pattern (SAMPLE_LANE_TRENDS: +31.2% peak at 15:00 UTC)
        cy.mount(wrapProviders(
            <LaneLongTermHealthSection
                laneUid="urn:osh:system:lane:lane-07"
                laneLabel="Lane07"
                initialTrends={SAMPLE_LANE_TRENDS}
            />,
        ));

        cy.get('[data-testid="lane-diurnal-heatmap"]').should("be.visible").within(() => {
            // Defaults to Local time mode
            cy.get('[data-testid="diurnal-timezone-toggle"]').should("be.visible");
            cy.get('[data-testid="diurnal-tz-local"]').should("have.attr", "aria-pressed", "true");
            cy.get('[data-testid="diurnal-tz-utc"]').should("have.attr", "aria-pressed", "false");

            // Plain-language peak conclusion badge
            cy.get('[data-testid="diurnal-summary-badge"]')
                .should("be.visible")
                .and("contain.text", "Daily peak:")
                .and("contain.text", "+31.2%");

            // 24-hour SVG chart with Normal Band, Spread Ribbon, and Average Curve
            cy.get('[data-testid="diurnal-profile-chart"]').should("be.visible");
            cy.get('[data-testid="diurnal-normal-band"]').should("exist");
            cy.get('[data-testid="diurnal-spread-ribbon"]').should("exist");
            cy.get('[data-testid="diurnal-average-curve"]').should("exist");
            cy.get('[data-testid="diurnal-profile-chart"]').should("contain.text", "12 AM");
            cy.get('[data-testid="diurnal-profile-chart"]').should("contain.text", "12 PM");

            // Advanced Day-by-Day Matrix starts collapsed by default
            cy.get('details[data-testid="diurnal-advanced-matrix"]')
                .should("be.visible")
                .and("have.prop", "open", false);

            // Switching to UTC updates toggle, axis labels, and summary badge
            cy.get('[data-testid="diurnal-tz-utc"]').click();
            cy.get('[data-testid="diurnal-tz-utc"]').should("have.attr", "aria-pressed", "true");
            cy.get('[data-testid="diurnal-summary-badge"]')
                .should("contain.text", "15:00")
                .and("contain.text", "(UTC)");
            cy.get('[data-testid="diurnal-profile-chart"]').should("contain.text", "00:00");
            cy.get('[data-testid="diurnal-profile-chart"]').should("contain.text", "23:00");

            // Expanding Advanced Day-by-Day Matrix reveals the Day x Hour table in active timezone
            cy.get('[data-testid="diurnal-advanced-matrix-summary"]')
                .should("contain.text", "Advanced: Day-by-Day Matrix (3 days)")
                .click();
            cy.get('details[data-testid="diurnal-advanced-matrix"]').should("have.prop", "open", true);
            cy.get('details[data-testid="diurnal-advanced-matrix"] table')
                .should("be.visible")
                .and("contain.text", "UTC")
                .and("contain.text", "15:00");
        });

        // 2. Normal daily pattern (< 12% variation) renders calm green normal summary badge
        const normalDiurnalTrends: LaneHealthTrendsResponse = {
            ...SAMPLE_LANE_TRENDS,
            diurnalMatrix: {
                dates: ["2026-11-30", "2026-12-01", "2026-12-02"],
                hoursUtc: [0, 6, 12, 18],
                deltaPctGrid: [
                    [1.2, -2.4, 3.1, 0.8],
                    [0.9, -1.8, 2.9, 1.1],
                    [1.0, -2.1, 3.3, 0.5],
                ],
            },
        };

        cy.mount(wrapProviders(
            <LaneLongTermHealthSection
                laneUid="urn:osh:system:lane:lane-08"
                laneLabel="Lane08"
                initialTrends={normalDiurnalTrends}
                defaultExpanded
            />,
        ));

        cy.get('[data-testid="diurnal-summary-badge"]')
            .should("be.visible")
            .and("contain.text", "Normal daily pattern: ±3.1% variation (within ±10% band)");
    });

    it("does not re-fetch lane trends when laneUid resolves from the URL label to its canonical URN", () => {
        let fetchCount = 0;
        const lane05Trends = {
            ...SAMPLE_LANE_TRENDS,
            laneUid: "urn:osh:system:lane:lane-05",
            laneLabel: "Lane05",
            days: 30,
        };
        cy.intercept("GET", "**/diagnostics/lanes/*/trends*", (req) => {
            fetchCount += 1;
            req.reply({statusCode: 200, body: lane05Trends});
        }).as("laneTrendsFetch");

        function LaneUidHydrationHarness() {
            const [resolvedUid, setResolvedUid] = React.useState<string>("Lane05");
            return (
                <>
                    <button
                        type="button"
                        data-testid="hydrate-lane-urn"
                        onClick={() => setResolvedUid("urn:osh:system:lane:lane-05")}
                    >
                        Hydrate URN
                    </button>
                    <LaneLongTermHealthSection
                        laneUid={resolvedUid}
                        laneLabel="Lane05"
                    />
                </>
            );
        }

        cy.mount(wrapProviders(<LaneUidHydrationHarness/>));
        cy.wait("@laneTrendsFetch");
        cy.get('[data-testid="hydrate-lane-urn"]').click();
        // Allow any effect re-run to settle; must remain a single fetch.
        cy.wait(150);
        cy.then(() => {
            expect(fetchCount, "trends fetch count after label->URN hydration").to.equal(1);
        });
    });

    it("verifies FleetReliabilityExportDialog privacy checklist, JSON preview, download, and violation gating", () => {
        cy.intercept("POST", "/sensorhub/oscar/diagnostics/fleet-export/preview", {
            statusCode: 200,
            body: SAMPLE_EXPORT_PREVIEW,
        }).as("exportPreview");

        cy.intercept("POST", "/sensorhub/oscar/diagnostics/fleet-export/download", {
            statusCode: 200,
            headers: {
                "Content-Type": "application/json",
                "Content-Disposition": 'attachment; filename="oscar-fleet-reliability-90d.json"',
            },
            body: JSON.stringify(SAMPLE_EXPORT_PREVIEW.exportPayload),
        }).as("exportDownload");

        cy.mount(wrapProviders(
            <FleetReliabilityExportDialog open onClose={cy.stub()}/>,
        ));

        cy.wait("@exportPreview");
        cy.get('[data-testid="fleet-reliability-export-dialog"]').should("be.visible");
        cy.get('[data-testid="fleet-export-privacy-checklist"]')
            .should("be.visible")
            .and("contain.text", "0 site names")
            .and("contain.text", "0 IPs / hostnames")
            .and("contain.text", "0 GPS coordinates")
            .and("contain.text", "0 vehicle / media IDs")
            .and("contain.text", "0 operator free text");

        cy.get('[data-testid="fleet-export-preview-summary"]').click();
        cy.get('[data-testid="fleet-export-preview-json"]')
            .should("be.visible")
            .and("contain.text", "OSCAR_VOLUNTARY_FLEET_RELIABILITY");

        cy.get('[data-testid="fleet-export-download-btn"]').should("be.enabled").click();
        cy.wait("@exportDownload");

        // Violation blocks download button
        cy.intercept("POST", "/sensorhub/oscar/diagnostics/fleet-export/preview", {
            statusCode: 200,
            body: {
                ...SAMPLE_EXPORT_PREVIEW,
                privacyChecklist: {
                    passed: false,
                    siteIdentityCount: 1,
                    ipOrHostnameCount: 0,
                    gpsCoordinateCount: 0,
                    vehicleOrMediaCount: 0,
                    operatorFreeTextCount: 0,
                    violations: ["Detected restricted site hostname token"],
                },
            },
        }).as("exportPreviewBlocked");

        cy.mount(wrapProviders(
            <FleetReliabilityExportDialog open onClose={cy.stub()}/>,
        ));
        cy.wait("@exportPreviewBlocked");
        cy.get('[data-testid="fleet-export-privacy-checklist"]')
            .should("contain.text", "Detected restricted site hostname token");
        cy.get('[data-testid="fleet-export-download-btn"]').should("be.disabled");
    });

    it("supports SUBSYSTEM_HEALTH streaming reports, NationalStatsTable health chips, and custom dashboard widget registration", () => {
        // 1. Streaming Report command encoding & JSON preview
        expect(resolveEffectiveReportCommandType("SUBSYSTEM_HEALTH", "PDF")).to.equal("SUBSYSTEM_HEALTH");
        expect(resolveEffectiveReportCommandType("SUBSYSTEM_HEALTH", "CSV")).to.equal("SUBSYSTEM_HEALTH_CSV");
        expect(resolveEffectiveReportCommandType("SUBSYSTEM_HEALTH", "JSON")).to.equal("SUBSYSTEM_HEALTH_JSON");
        expect(resolveEffectiveReportCommandType("SUBSYSTEM_HEALTH", "XLSX")).to.equal("SUBSYSTEM_HEALTH_XLSX");

        const previewTable = parseJsonPreview(JSON.stringify({
            reportType: "SUBSYSTEM_HEALTH",
            indicators: [SAMPLE_DIAGNOSTICS.indicators[0]],
        }));
        expect(previewTable.headers).to.include("DTC Code");
        expect(previewTable.rows[0][0]).to.equal("DIAG-GAMMA-DIURNAL");
        expect(previewTable.rows[0][3]).to.equal("Lane07");

        // Verify ReportTypeSelect exposes report-type-subsystem-health option
        const onSelectReport = cy.stub().as("onSelectReport");
        cy.mount(wrapProviders(<ReportTypeSelect report="" onSelect={onSelectReport}/>));
        cy.get('[role="combobox"]').click();
        cy.get('[data-testid="report-type-subsystem-health"]')
            .should("be.visible")
            .and("contain.text", "Subsystem Health & Maintenance History")
            .click();
        cy.get("@onSelectReport").should("have.been.calledWith", "SUBSYSTEM_HEALTH");

        // 2. NationalStatsTable maintenance & offline subsystem chips
        cy.mount(wrapProviders(
            <NationalStatsTable
                selectedTimeRangeCounts={[
                    {
                        id: 1,
                        site: "Port Alpha",
                        numOccupancies: 1200,
                        numGammaAlarms: 5,
                        numNeutronAlarms: 0,
                        numGammaNeutronAlarms: 1,
                        numFaults: 2,
                        numGammaFaults: 2,
                        numNeutronFaults: 0,
                        numTampers: 0,
                        activeMaintenanceCount: 3,
                        criticalMaintenanceCount: 1,
                        offlineSubsystemsCount: 2,
                        topDtcCodes: ["DIAG-GAMMA-DIURNAL", "DIAG-CAM-OPTICS-OCR"],
                    },
                ]}
            />,
        ));
        cy.get('[data-testid="national-maintenance-count"]').should("be.visible").and("contain.text", "3");
        cy.get('[data-testid="national-offline-subsystems-count"]').should("be.visible").and("contain.text", "2");

        // 3. Custom Dashboard opt-in widget registration & config validation
        expect(KNOWN_WIDGET_TYPES).to.include("subsystem-maintenance");
        expect(WIDGET_REGISTRY["subsystem-maintenance"]).to.exist;
        const validated = validateExportedConfig({
            kind: "oscar-viewer-pages",
            schemaVersion: PAGE_CONFIG_SCHEMA_VERSION,
            exportedAt: "2026-12-03T02:00:00Z",
            pages: [
                {
                    id: "page-maint",
                    title: "Maintenance Wallboard",
                    widgets: [
                        {
                            id: "w-maint-1",
                            type: "subsystem-maintenance",
                            config: buildDefaultWidgetConfig("subsystem-maintenance"),
                        },
                    ],
                    layouts: {
                        lg: [{i: "w-maint-1", x: 0, y: 0, w: 6, h: 10}],
                    },
                },
            ],
        });
        expect(validated.ok).to.equal(true);
    });

    it("renders Historical Backfill banner in RUNNING, PAUSED, and FAILED states with admin Pause/Resume/Retry actions", () => {
        const backfillRunning: BackfillStatus = {
            state: "RUNNING",
            enabled: true,
            newestFirst: true,
            currentMonth: "2025-09",
            oldestArchiveMonth: "2024-01",
            newestArchiveMonth: "2026-12",
            monthsCompleted: 15,
            monthsTotal: 36,
            percentComplete: 42,
            observationsScanned: 1_240_000,
            rollupsWritten: 18_000,
            startedAt: "2026-12-03T01:00:00Z",
            updatedAt: "2026-12-03T01:45:00Z",
            completedAt: null,
            lastError: null,
        };
        const backfillPaused: BackfillStatus = {
            ...backfillRunning,
            state: "PAUSED",
            updatedAt: "2026-12-03T01:46:00Z",
        };
        const backfillFailed: BackfillStatus = {
            ...backfillRunning,
            state: "FAILED",
            monthsCompleted: 12,
            percentComplete: 33,
            lastError: "DuckDB read timeout on archive partition 2023-04",
        };

        cy.intercept("POST", "/sensorhub/oscar/diagnostics/backfill", (req) => {
            if (req.body?.action === "pause") {
                req.reply({statusCode: 200, body: backfillPaused});
                return;
            }
            if (req.body?.action === "resume") {
                req.reply({statusCode: 200, body: backfillRunning});
                return;
            }
            req.reply({statusCode: 400, body: {error: "Unexpected action"}});
        }).as("backfillControl");

        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={{...SAMPLE_DIAGNOSTICS, backfill: backfillRunning}}
                isAdmin
                canAcknowledge
            />,
        ));

        cy.get('[data-testid="subsystem-health-backfill-complete"]').should("not.exist");
        cy.get('[data-testid="subsystem-health-backfill-banner"]').should("be.visible").within(() => {
            cy.contains("Indexing historical archive (newest-first)").should("be.visible");
            cy.get('[data-testid="subsystem-health-backfill-percent"]').should("contain.text", "42%");
            cy.get('[data-testid="subsystem-health-backfill-months"]').should("contain.text", "15 / 36 months");
            cy.get('[data-testid="subsystem-health-backfill-current-month"]').should("contain.text", "Current month: 2025-09");
            cy.get('progress[data-testid="subsystem-health-backfill-progress"]')
                .should("have.attr", "max", "100")
                .and("have.attr", "value", "42");
            cy.contains("Recent 90-day diagnostics appear first").should("be.visible");
            cy.contains("without impacting live lane monitoring").should("be.visible");
            cy.get('[data-testid="subsystem-health-backfill-toggle-btn"]')
                .should("be.visible")
                .and("contain.text", "Pause")
                .click();
        });

        cy.wait("@backfillControl").its("request.body").should("deep.equal", {action: "pause"});

        // Now PAUSED: current month hidden, Resume button visible
        cy.get('[data-testid="subsystem-health-backfill-banner"]').should("be.visible").within(() => {
            cy.contains("Historical archive indexing paused").should("be.visible");
            cy.get('[data-testid="subsystem-health-backfill-current-month"]').should("not.exist");
            cy.get('[data-testid="subsystem-health-backfill-months"]').should("contain.text", "15 / 36 months");
            cy.get('[data-testid="subsystem-health-backfill-toggle-btn"]')
                .should("contain.text", "Resume")
                .click();
        });

        cy.wait("@backfillControl").its("request.body").should("deep.equal", {action: "resume"});
        cy.get('[data-testid="subsystem-health-backfill-banner"]')
            .should("contain.text", "Indexing historical archive (newest-first)");

        // FAILED state in dark mode with lastError, failed retry error feedback, and successful retry
        let retryAttempt = 0;
        cy.intercept("POST", "/sensorhub/oscar/diagnostics/backfill", (req) => {
            expect(req.body).to.deep.equal({action: "resume"});
            retryAttempt += 1;
            if (retryAttempt === 1) {
                req.reply({statusCode: 500, body: {error: "Backfill worker busy"}});
                return;
            }
            req.reply({statusCode: 200, body: backfillRunning});
        }).as("backfillRetry");

        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={{...SAMPLE_DIAGNOSTICS, backfill: backfillFailed}}
                isAdmin
                canAcknowledge
            />,
            "dark",
        ));

        cy.get('[data-testid="subsystem-health-backfill-banner"]').should("be.visible").within(() => {
            cy.contains("Historical archive indexing encountered an error").should("be.visible");
            cy.get('[data-testid="subsystem-health-backfill-error"]')
                .should("contain.text", "DuckDB read timeout on archive partition 2023-04");
            cy.get('[data-testid="subsystem-health-backfill-toggle-btn"]')
                .should("contain.text", "Retry")
                .click();
        });

        cy.wait("@backfillRetry");
        cy.get('[data-testid="subsystem-health-backfill-action-error"]')
            .should("be.visible")
            .and("contain.text", "Backfill worker busy");

        cy.get('[data-testid="subsystem-health-backfill-toggle-btn"]').click();
        cy.wait("@backfillRetry");
        cy.get('[data-testid="subsystem-health-backfill-action-error"]').should("not.exist");
        cy.get('[data-testid="subsystem-health-backfill-banner"]')
            .should("contain.text", "Indexing historical archive (newest-first)");
    });

    it("renders quiet COMPLETED backfill footer and requires confirmation before admin rebuild", () => {
        const backfillCompleted: BackfillStatus = {
            state: "COMPLETED",
            enabled: true,
            newestFirst: true,
            currentMonth: null,
            oldestArchiveMonth: "2021-01",
            newestArchiveMonth: "2026-12",
            monthsCompleted: 72,
            monthsTotal: 72,
            percentComplete: 100,
            observationsScanned: 18_500_000,
            rollupsWritten: 410_000,
            startedAt: "2026-12-01T00:00:00Z",
            updatedAt: "2026-12-02T12:00:00Z",
            completedAt: "2026-12-02T12:00:00Z",
            lastError: null,
        };
        const backfillRebuilding: BackfillStatus = {
            ...backfillCompleted,
            state: "RUNNING",
            currentMonth: "2026-12",
            monthsCompleted: 0,
            percentComplete: 0,
            completedAt: null,
        };

        let rebuildCalls = 0;
        cy.intercept("POST", "/sensorhub/oscar/diagnostics/backfill", (req) => {
            rebuildCalls += 1;
            expect(req.body).to.deep.equal({action: "rebuild"});
            req.reply({statusCode: 200, body: backfillRebuilding});
        }).as("rebuildBackfill");

        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={{...SAMPLE_DIAGNOSTICS, backfill: backfillCompleted}}
                isAdmin
                canAcknowledge
            />,
        ));

        cy.get('[data-testid="subsystem-health-backfill-banner"]').should("not.exist");
        cy.get('[data-testid="subsystem-health-backfill-complete"]').should("be.visible").within(() => {
            cy.contains("2021-01 – 2026-12").should("be.visible");
            cy.contains("72 months").should("be.visible");
            cy.get('[data-testid="subsystem-health-backfill-rebuild-btn"]')
                .should("be.visible")
                .and("contain.text", "Rebuild Historical Rollups")
                .click();
        });

        // Native modal <dialog> opens without redundant ARIA role/aria-modal; cancelling does not call POST
        cy.get('dialog[data-testid="subsystem-health-backfill-rebuild-dialog"]').should(($dlg) => {
            expect($dlg).to.be.visible;
            expect($dlg.attr("role")).to.equal(undefined);
            expect($dlg.attr("aria-modal")).to.equal(undefined);
            expect(($dlg[0] as HTMLDialogElement).open).to.equal(true);
        });

        cy.get('[data-testid="subsystem-health-backfill-rebuild-cancel-btn"]').click();
        cy.get('dialog[data-testid="subsystem-health-backfill-rebuild-dialog"]').should("have.prop", "open", false);
        cy.then(() => {
            expect(rebuildCalls).to.equal(0);
        });

        // Re-open and confirm rebuild
        cy.get('[data-testid="subsystem-health-backfill-rebuild-btn"]').click();
        cy.get('[data-testid="subsystem-health-backfill-rebuild-confirm-btn"]').click();
        cy.wait("@rebuildBackfill");
        cy.then(() => {
            expect(rebuildCalls).to.equal(1);
        });

        cy.get('[data-testid="subsystem-health-backfill-complete"]').should("not.exist");
        cy.get('[data-testid="subsystem-health-backfill-banner"]')
            .should("be.visible")
            .and("contain.text", "Current month: 2026-12");
    });

    it("hides backfill admin buttons for non-admins and handles undefined, IDLE, DISABLED, and 0-month COMPLETED gracefully", () => {
        const runningStatus: BackfillStatus = {
            state: "RUNNING",
            enabled: true,
            newestFirst: false,
            currentMonth: "2025-11",
            oldestArchiveMonth: "2025-01",
            newestArchiveMonth: "2026-12",
            monthsCompleted: 10,
            monthsTotal: 24,
            percentComplete: 41.7,
            observationsScanned: 500_000,
            rollupsWritten: 8_000,
            startedAt: "2026-12-03T01:00:00Z",
            updatedAt: "2026-12-03T01:15:00Z",
            completedAt: null,
            lastError: null,
        };

        // Non-admin sees progress banner without toggle button
        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={{...SAMPLE_DIAGNOSTICS, backfill: runningStatus}}
                isAdmin={false}
                canAcknowledge={false}
            />,
        ));
        cy.get('[data-testid="subsystem-health-backfill-banner"]')
            .should("be.visible")
            .and("contain.text", "Indexing historical archive")
            .and("not.contain.text", "newest-first");
        cy.get('[data-testid="subsystem-health-backfill-toggle-btn"]').should("not.exist");

        // Non-admin in PAUSED & FAILED also sees no toggle button
        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={{...SAMPLE_DIAGNOSTICS, backfill: {...runningStatus, state: "PAUSED"}}}
                isAdmin={false}
            />,
        ));
        cy.get('[data-testid="subsystem-health-backfill-banner"]').should("be.visible");
        cy.get('[data-testid="subsystem-health-backfill-toggle-btn"]').should("not.exist");

        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={{...SAMPLE_DIAGNOSTICS, backfill: {...runningStatus, state: "FAILED", lastError: "IO error"}}}
                isAdmin={false}
            />,
        ));
        cy.get('[data-testid="subsystem-health-backfill-banner"]').should("be.visible");
        cy.get('[data-testid="subsystem-health-backfill-toggle-btn"]').should("not.exist");

        // Non-admin in COMPLETED sees quiet metadata line without rebuild button or dialog
        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={{
                    ...SAMPLE_DIAGNOSTICS,
                    backfill: {
                        ...runningStatus,
                        state: "COMPLETED",
                        monthsCompleted: 24,
                        monthsTotal: 24,
                        percentComplete: 100,
                    },
                }}
                isAdmin={false}
            />,
        ));
        cy.get('[data-testid="subsystem-health-backfill-complete"]')
            .should("be.visible")
            .and("contain.text", "2025-01 – 2026-12")
            .and("contain.text", "24 months");
        cy.get('[data-testid="subsystem-health-backfill-rebuild-btn"]').should("not.exist");
        cy.get('[data-testid="subsystem-health-backfill-rebuild-dialog"]').should("not.exist");

        // Backward compatibility: backfill undefined, null, IDLE, DISABLED, and COMPLETED with monthsTotal === 0
        const quietPayloads: Array<BackfillStatus | null | undefined> = [
            undefined,
            null,
            {...runningStatus, state: "IDLE", monthsCompleted: 0, monthsTotal: 0, percentComplete: 0},
            {...runningStatus, state: "DISABLED", enabled: false, monthsCompleted: 0, monthsTotal: 0, percentComplete: 0},
            {...runningStatus, state: "COMPLETED", monthsCompleted: 0, monthsTotal: 0, percentComplete: 100},
        ];

        quietPayloads.forEach((backfill) => {
            cy.mount(wrapProviders(
                <SubsystemDiagnosticsConsole
                    initialData={{...SAMPLE_DIAGNOSTICS, backfill}}
                    isAdmin
                />,
            ));
            cy.get('[data-testid="diagnostics-console"]').should("be.visible");
            cy.get('[data-testid="subsystem-health-backfill-banner"]').should("not.exist");
            cy.get('[data-testid="subsystem-health-backfill-complete"]').should("not.exist");
        });
    });

    it("softly auto-refreshes while backfill is RUNNING and stops once COMPLETED", () => {
        const runningStep1: BackfillStatus = {
            state: "RUNNING",
            enabled: true,
            newestFirst: true,
            currentMonth: "2025-09",
            oldestArchiveMonth: "2024-01",
            newestArchiveMonth: "2026-12",
            monthsCompleted: 15,
            monthsTotal: 36,
            percentComplete: 42,
            observationsScanned: 1_000_000,
            rollupsWritten: 12_000,
            startedAt: "2026-12-03T01:00:00Z",
            updatedAt: "2026-12-03T01:10:00Z",
            completedAt: null,
            lastError: null,
        };
        const runningStep2: BackfillStatus = {
            ...runningStep1,
            currentMonth: "2024-09",
            monthsCompleted: 27,
            percentComplete: 75,
            updatedAt: "2026-12-03T01:11:00Z",
        };
        const completedStep3: BackfillStatus = {
            ...runningStep1,
            state: "COMPLETED",
            currentMonth: null,
            monthsCompleted: 36,
            percentComplete: 100,
            completedAt: "2026-12-03T01:12:00Z",
        };

        let getCount = 0;
        cy.intercept({method: "GET", pathname: "/sensorhub/oscar/diagnostics/subsystems"}, (req) => {
            getCount += 1;
            const backfill = getCount === 1
                ? runningStep1
                : getCount === 2
                    ? runningStep2
                    : completedStep3;
            req.reply({
                statusCode: 200,
                body: {...SAMPLE_DIAGNOSTICS, backfill},
            });
        }).as("diagSoftPoll");

        cy.clock(Date.now(), ["setInterval", "clearInterval"]);
        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole enabled isAdmin/>,
        ));

        cy.wait("@diagSoftPoll");
        cy.get('[data-testid="subsystem-health-backfill-percent"]').should("contain.text", "42%");
        cy.get('[data-testid="subsystem-health-backfill-current-month"]').should("contain.text", "2025-09");

        // Advance 7s soft backfill interval -> progresses to 75%
        cy.tick(7_000);
        cy.wait("@diagSoftPoll");
        cy.get('[data-testid="subsystem-health-backfill-percent"]').should("contain.text", "75%");
        cy.get('[data-testid="subsystem-health-backfill-current-month"]').should("contain.text", "2024-09");

        // Advance another 7s -> transitions to COMPLETED and announces politely
        cy.tick(7_000);
        cy.wait("@diagSoftPoll");
        cy.get('[data-testid="subsystem-health-backfill-banner"]').should("not.exist");
        cy.get('[data-testid="subsystem-health-backfill-complete"]')
            .should("be.visible")
            .and("contain.text", "2024-01 – 2026-12")
            .and("contain.text", "36 months");
        cy.get('[data-testid="subsystem-health-backfill-live-status"]')
            .should("contain.text", "Historical archive indexing completed (36 months).");

        // Advance 21s more (3 backfill intervals, still well under the 60s normal poll): no extra GETs fired
        cy.tick(21_000);
        cy.then(() => {
            expect(getCount).to.equal(3);
        });
    });

    it("falls back across diagnostics bases in controlDiagnosticsBackfill on 404", () => {
        const startedStatus: BackfillStatus = {
            state: "RUNNING",
            enabled: true,
            newestFirst: true,
            currentMonth: "2026-12",
            oldestArchiveMonth: "2024-01",
            newestArchiveMonth: "2026-12",
            monthsCompleted: 0,
            monthsTotal: 36,
            percentComplete: 0,
            observationsScanned: 0,
            rollupsWritten: 0,
            startedAt: "2026-12-03T01:00:00Z",
            updatedAt: "2026-12-03T01:00:00Z",
            completedAt: null,
            lastError: null,
        };

        const postedUrls: string[] = [];
        const postedBodies: string[] = [];
        cy.stub(window, "fetch").callsFake(async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = String(input);
            postedUrls.push(url);
            postedBodies.push(String(init?.body ?? ""));
            if (url === "/sensorhub/oscar/diagnostics/backfill") {
                return new Response("", {status: 404});
            }
            return new Response(JSON.stringify(startedStatus), {
                status: 200,
                headers: {"Content-Type": "application/json"},
            });
        });

        cy.then(async () => {
            const result = await controlDiagnosticsBackfill("start");
            expect(result.state).to.equal("RUNNING");
            expect(postedUrls).to.deep.equal([
                "/sensorhub/oscar/diagnostics/backfill",
                "/oscar/diagnostics/backfill",
            ]);
            expect(postedBodies).to.deep.equal([
                JSON.stringify({action: "start"}),
                JSON.stringify({action: "start"}),
            ]);
        });
    });

    it("renders quiet ruleId@ruleVersion tags on indicator cards and lazily loads Assessment Rules & Advisors panel", () => {
        const sampleRulesResponse: AssessmentRulesResponse = {
            generatedAt: "2026-12-03T12:00:00Z",
            rules: [
                {
                    ruleId: "gamma-diurnal-drift",
                    version: "1.2.0",
                    displayName: "Gamma Diurnal Thermal Drift",
                    description: "Detects recurring afternoon gamma baseline excursions relative to site peers.",
                    targetDtc: "DIAG-GAMMA-DIURNAL",
                    priority: 10,
                    builtIn: true,
                    enabled: true,
                    supportedFamilies: ["RAPISCAN_RPM"],
                    parameters: [
                        {
                            name: "amplitudeThresholdPct",
                            type: "DOUBLE",
                            defaultValue: 25,
                            effectiveValue: 30,
                            minValue: 10,
                            maxValue: 80,
                            unit: "%",
                            description: "Minimum diurnal swing percentage before maintenance advisory.",
                        },
                        {
                            name: "minPersistenceDays",
                            type: "INT",
                            defaultValue: 4,
                            effectiveValue: 4,
                            minValue: 2,
                            maxValue: 14,
                            unit: "d",
                            description: "Days out of trailing 7-day window required to fire.",
                        },
                    ],
                },
                {
                    ruleId: "site-custom-neutron-surge",
                    version: "0.4.1",
                    displayName: "Port Custom Neutron Surge Rule",
                    description: "External SPI plugin monitoring site-specific He-3 baseline spikes.",
                    targetDtc: "DIAG-NEUTRON-SPIKE",
                    priority: 50,
                    builtIn: false,
                    enabled: false,
                    supportedFamilies: ["RAPISCAN_RPM", "TSA_RPM"],
                    parameters: [
                        {
                            name: "suppressDuringRain",
                            type: "BOOLEAN",
                            defaultValue: true,
                            effectiveValue: false,
                            minValue: null,
                            maxValue: null,
                            unit: null,
                            description: "Suppress alerts during rainfall washout notices.",
                        },
                    ],
                },
            ],
        };

        let rulesFetchCount = 0;
        cy.intercept("GET", "/sensorhub/oscar/diagnostics/rules", (req) => {
            rulesFetchCount += 1;
            req.reply({statusCode: 200, body: sampleRulesResponse});
        }).as("fetchRules");

        const dataWithRuleMetadata: SubsystemDiagnosticsResponse = {
            ...SAMPLE_DIAGNOSTICS,
            indicators: [
                {
                    ...SAMPLE_DIAGNOSTICS.indicators[0],
                    ruleId: "gamma-diurnal-drift",
                    ruleVersion: "1.2.0",
                },
                {
                    ...SAMPLE_DIAGNOSTICS.indicators[1],
                    ruleId: "host-nvme-wear",
                    ruleVersion: null,
                },
                SAMPLE_DIAGNOSTICS.indicators[2],
            ],
        };

        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={dataWithRuleMetadata}
                isAdmin={false}
                canAcknowledge={false}
            />,
        ));

        // Indicator with ruleId + ruleVersion shows quiet ruleId@ruleVersion tag
        cy.get('[data-testid="dtc-card-DIAG-GAMMA-DIURNAL-Lane07"] [data-testid="dtc-rule-tag"]')
            .should("be.visible")
            .and("contain.text", "gamma-diurnal-drift@1.2.0")
            .and("have.attr", "aria-label", "Assessment rule: gamma-diurnal-drift@1.2.0");

        // Indicator with ruleId only shows ruleId without trailing "@"
        cy.get('[data-testid="dtc-card-DIAG-HOST-STORAGE-THERMAL-OSCAR-Host"] [data-testid="dtc-rule-tag"]')
            .should("be.visible")
            .and("contain.text", "host-nvme-wear")
            .and("not.contain.text", "@");

        // Legacy indicator without ruleId renders no rule tag
        cy.get('[data-testid="diagnostics-include-dismissed-toggle"] input[type="checkbox"]').click();
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane02"] [data-testid="dtc-rule-tag"]')
            .should("not.exist");

        // Assessment Rules & Advisors panel starts collapsed and makes ZERO /rules calls until expanded
        cy.get('details[data-testid="subsystem-health-rules-panel"]')
            .should("be.visible")
            .and("have.prop", "open", false);
        cy.then(() => {
            expect(rulesFetchCount).to.equal(0);
        });

        // Expand panel -> lazily fetches /sensorhub/oscar/diagnostics/rules
        cy.get('[data-testid="subsystem-health-rules-summary"]')
            .should("contain.text", "Assessment Rules & Advisors")
            .click();

        cy.wait("@fetchRules");
        cy.get('details[data-testid="subsystem-health-rules-panel"]').should("have.prop", "open", true);
        cy.get('[data-testid="subsystem-health-rules-summary"]').should("contain.text", "(2 rules)");
        cy.get('[data-testid="subsystem-health-advisors-list"]')
            .should("be.visible")
            .and("contain.text", "Rapiscan / TSA RPM Advisor");
        cy.get('[data-testid="assessment-rules-manage-extensions-link"]')
            .should("be.visible")
            .and("contain.text", "Manage Rule Packs & Plugins in Extensions")
            .and("have.attr", "href", "/extensions?tab=diagnostics");

        // Verify Built-In vs Plugin badges, Enabled vs Disabled status, and effective parameters
        cy.get('[data-testid="subsystem-health-rules-table"]').should("be.visible");

        cy.get('[data-testid="assessment-rule-row-gamma-diurnal-drift"]').within(() => {
            cy.contains("Gamma Diurnal Thermal Drift").should("be.visible");
            cy.contains("gamma-diurnal-drift@1.2.0").should("be.visible");
            cy.get('[data-testid="rule-source-builtin"]').should("contain.text", "Built-In");
            cy.get('[data-testid="rule-status-enabled"]').should("contain.text", "Enabled");
            cy.contains("DIAG-GAMMA-DIURNAL").should("be.visible");
            cy.get('[data-testid="rule-param-gamma-diurnal-drift-amplitudeThresholdPct"]')
                .should("contain.text", "amplitudeThresholdPct:")
                .and("contain.text", "30%")
                .and("contain.text", "(default 25%)");
            cy.get('[data-testid="rule-param-gamma-diurnal-drift-minPersistenceDays"]')
                .should("contain.text", "4 d")
                .and("not.contain.text", "default");
        });

        cy.get('[data-testid="assessment-rule-row-site-custom-neutron-surge"]').within(() => {
            cy.contains("Port Custom Neutron Surge Rule").should("be.visible");
            cy.contains("site-custom-neutron-surge@0.4.1").should("be.visible");
            cy.get('[data-testid="rule-source-plugin"]').should("contain.text", "Plugin");
            cy.get('[data-testid="rule-status-disabled"]').should("contain.text", "Disabled");
            cy.get('[data-testid="rule-param-site-custom-neutron-surge-suppressDuringRain"]')
                .should("contain.text", "false")
                .and("contain.text", "(default true)");
        });
    });

    it("degrades gracefully on 404 for /diagnostics/rules panel and falls back across diagnostics bases in fetchAssessmentRules", () => {
        cy.intercept("GET", "/sensorhub/oscar/diagnostics/rules", {statusCode: 404}).as("rulesPrimary404");
        cy.intercept("GET", "/oscar/diagnostics/rules", {statusCode: 404}).as("rulesFallback404");

        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={SAMPLE_DIAGNOSTICS}
                isAdmin={false}
            />,
            "dark",
        ));

        cy.get('[data-testid="subsystem-health-rules-summary"]').click();
        cy.wait("@rulesPrimary404");
        cy.wait("@rulesFallback404");

        cy.get('[data-testid="subsystem-health-rules-unavailable"]')
            .should("be.visible")
            .and("contain.text", "not available on this server version");
        cy.get('[data-testid="subsystem-health-rules-table"]').should("not.exist");
        // Registered advisors from /subsystems still display cleanly even when /rules is 404
        cy.get('[data-testid="subsystem-health-advisors-list"]')
            .should("be.visible")
            .and("contain.text", "Rapiscan / TSA RPM Advisor");
        cy.get('[data-testid="assessment-rules-manage-extensions-link"]')
            .should("be.visible")
            .and("contain.text", "Manage Rule Packs & Plugins in Extensions")
            .and("have.attr", "href", "/extensions?tab=diagnostics");
    });

    it("falls back to /oscar/diagnostics/rules on 404 and returns null when both bases 404 in fetchAssessmentRules", () => {
        const requestedUrls: string[] = [];
        let mode: "fallback" | "all404" = "fallback";
        cy.stub(window, "fetch").callsFake(async (input: RequestInfo | URL) => {
            const url = String(input);
            requestedUrls.push(url);
            if (mode === "fallback" && url === "/oscar/diagnostics/rules") {
                return new Response(JSON.stringify({
                    generatedAt: "2026-12-03T12:00:00Z",
                    rules: [],
                }), {
                    status: 200,
                    headers: {"Content-Type": "application/json"},
                });
            }
            return new Response("", {status: 404});
        });

        cy.then(async () => {
            const fallbackResult = await fetchAssessmentRules();
            expect(fallbackResult).to.not.equal(null);
            expect(fallbackResult?.rules).to.deep.equal([]);
            expect(requestedUrls).to.deep.equal([
                "/sensorhub/oscar/diagnostics/rules",
                "/oscar/diagnostics/rules",
            ]);

            mode = "all404";
            expect(await fetchAssessmentRules()).to.equal(null);
        });
    });

    it("omits lane-view drilldown links on HOST indicators and suppresses unknown mobile firmware labels", () => {
        const hostAndMobileData: SubsystemDiagnosticsResponse = {
            ...SAMPLE_DIAGNOSTICS,
            indicators: [
                {
                    ...SAMPLE_DIAGNOSTICS.indicators[0],
                    indicatorId: "ind-host-ups",
                    dtcCode: "DIAG-UPS-POWER-QUALITY",
                    domain: "HOST",
                    severity: "CRITICAL",
                    targetUid: "urn:oscar:host:ups",
                    targetLabel: "Host UPS Power Protection",
                    drilldownLinks: {laneView: null, eventLog: null},
                },
            ],
            mobileUnits: [
                {
                    deviceUid: "urn:osh:sensor:rs350:mobile-backpack-01",
                    label: "RS350-01",
                    deviceModel: "RS-350",
                    firmwareVersion: "unknown",
                    status: "MAINTENANCE",
                    estimatedFullRuntimeMin: 335,
                },
                {
                    deviceUid: "urn:osh:sensor:kromek:d5-walker-01",
                    label: "D5-01",
                    deviceModel: "Kromek D5",
                    firmwareVersion: "v2.4.1",
                    status: "OK",
                    estimatedFullRuntimeMin: 520,
                },
            ],
        };

        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={hostAndMobileData}
                isAdmin={false}
            />,
            "light",
        ));

        cy.get('[data-testid="dtc-card-DIAG-UPS-POWER-QUALITY-Host-UPS-Power-Protection"]')
            .should("be.visible")
            .and("not.contain.text", "Inspect Lane Trends");

        cy.get('[data-testid="mobile-health-card-RS350-01"]')
            .should("be.visible")
            .and("contain.text", "RS-350")
            .and("not.contain.text", "vunknown");

        cy.get('[data-testid="mobile-health-card-D5-01"]')
            .should("be.visible")
            .and("contain.text", "Kromek D5 · v2.4.1")
            .and("not.contain.text", "vv2.4.1");
    });

    it("renders DEFERRED_MAINTENANCE indicators on /health with Pending Maintenance badge and supports DEFER_FOR_MAINTENANCE + contextual action helper guidance", () => {
        const deferredIndicator = {
            ...SAMPLE_DIAGNOSTICS.indicators[2],
            indicatorId: "ind-deferred-cam-09",
            targetUid: "urn:osh:system:lane:lane-09",
            targetLabel: "Lane09",
            severity: "MAINTENANCE" as const,
            state: "DEFERRED_MAINTENANCE" as const,
            ack: {
                action: "DEFER_FOR_MAINTENANCE" as const,
                byUser: "supervisor1",
                at: "2026-12-02T09:00:00Z",
                until: null,
                note: "Work order WO-4102 scheduled",
                baselineRate: 1.0,
                rearmCount: 0,
            },
        };

        const dataWithDeferred: SubsystemDiagnosticsResponse = {
            ...SAMPLE_DIAGNOSTICS,
            exceptionStrip: {
                ...SAMPLE_EXCEPTION_STRIP,
                deferredMaintenanceCount: 1,
            },
            indicators: [
                SAMPLE_DIAGNOSTICS.indicators[0], // ACTIVE (Lane07, SENSORS)
                deferredIndicator,                // DEFERRED_MAINTENANCE (Lane09, SENSORS)
                SAMPLE_DIAGNOSTICS.indicators[2], // SNOOZED (Lane02, SENSORS) — hidden by default
            ],
        };

        cy.intercept("POST", "/sensorhub/oscar/diagnostics/subsystems/ind-gamma-diurnal-07/acknowledge", (req) => {
            expect(req.body.action).to.equal("DEFER_FOR_MAINTENANCE");
            expect(req.body.note).to.equal("Waiting on PMT spare parts");
            expect(req.body.createServiceAnnotation).to.equal(false);
            req.reply({
                statusCode: 200,
                body: {
                    indicator: {
                        ...SAMPLE_DIAGNOSTICS.indicators[0],
                        state: "DEFERRED_MAINTENANCE",
                        ack: {
                            action: "DEFER_FOR_MAINTENANCE",
                            byUser: "admin",
                            at: "2026-12-03T02:15:00Z",
                            until: null,
                            note: req.body.note,
                            baselineRate: 3.4,
                            rearmCount: 0,
                        },
                    },
                },
            });
        }).as("deferIndicator");

        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={dataWithDeferred}
                isAdmin
                canAcknowledge
            />,
        ));

        // Both ACTIVE and DEFERRED_MAINTENANCE render by default on /health; SNOOZED remains hidden
        cy.get('[data-testid="diagnostics-tab-ALL"]').should("contain.text", "All (2)");
        cy.get('[data-testid="dtc-card-DIAG-GAMMA-DIURNAL-Lane07"]').should("be.visible");
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane02"]').should("not.exist");

        // DEFERRED_MAINTENANCE card renders with calm outlined info Pending Maintenance badge
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane09"]').should("be.visible").within(() => {
            cy.get('[data-testid="dtc-state-deferred-maintenance"]')
                .should("be.visible")
                .and("contain.text", "Pending Maintenance (Hidden on Dashboard)")
                .and("have.class", "MuiChip-outlined")
                .and("have.class", "MuiChip-colorInfo");
        });

        // Open Acknowledge dialog on the ACTIVE indicator and verify contextual helper text across actions
        cy.get('[data-testid="dtc-card-DIAG-GAMMA-DIURNAL-Lane07"] [data-testid="dtc-acknowledge-btn"]').click();
        cy.get('[data-testid="dtc-acknowledge-dialog"]').should("be.visible");

        // Helper text is wired via aria-describedby and initially describes SNOOZE_7D
        cy.get('[data-testid="dtc-ack-action-helper"]').invoke("attr", "id").then((helperId) => {
            expect(helperId).to.be.a("string").and.not.be.empty;
            cy.get('[data-testid="dtc-ack-action-select"] [role="combobox"]')
                .should("have.attr", "aria-describedby", helperId);
        });
        cy.get('[data-testid="dtc-ack-action-helper"]')
            .should("be.visible")
            .and("contain.text", "snooze timer expires");

        // Select RESOLVE -> displays post-resolution helper guidance
        cy.get('[data-testid="dtc-ack-action-select"]').click();
        cy.get('[data-testid="dtc-ack-option-RESOLVE"]').click();
        cy.get('[data-testid="dtc-ack-action-helper"]')
            .should("contain.text", "starts watching fresh from now")
            .and("contain.text", "new post-repair data");

        // Select DISMISS_AT_BASELINE -> displays baseline helper guidance
        cy.get('[data-testid="dtc-ack-action-select"]').click();
        cy.get('[data-testid="dtc-ack-option-DISMISS_AT_BASELINE"]').click();
        cy.get('[data-testid="dtc-ack-action-helper"]')
            .should("contain.text", "current ongoing baseline")
            .and("contain.text", "fault rate doubles");

        // Select DEFER_FOR_MAINTENANCE -> displays defer-to-maintenance helper guidance & POSTs DEFER_FOR_MAINTENANCE
        cy.get('[data-testid="dtc-ack-action-select"]').click();
        cy.get('[data-testid="dtc-ack-option-DEFER_FOR_MAINTENANCE"]')
            .should("contain.text", "Defer to Maintenance (Hide from Dashboard)")
            .click();
        cy.get('[data-testid="dtc-ack-action-helper"]')
            .should("contain.text", "main Dashboard indefinitely")
            .and("contain.text", "Status of Health");

        cy.get('[data-testid="dtc-ack-note-input"]').type("Waiting on PMT spare parts");
        cy.get('[data-testid="dtc-ack-submit-btn"]').click();
        cy.wait("@deferIndicator");

        // After deferring, the card stays open on /health with the Pending Maintenance badge
        cy.get('[data-testid="dtc-card-DIAG-GAMMA-DIURNAL-Lane07"]').should("be.visible").within(() => {
            cy.get('[data-testid="dtc-state-deferred-maintenance"]')
                .should("be.visible")
                .and("contain.text", "Pending Maintenance (Hidden on Dashboard)");
        });
    });

    it("supports multi-select row checkboxes without toggling accordion expansion, shows/clears bulk action bar, clears on tab switch, and prunes disappeared IDs on refresh", () => {
        const ind1 = SAMPLE_DIAGNOSTICS.indicators[0]; // Lane07, SENSORS, DIAG-GAMMA-DIURNAL
        const ind2 = SAMPLE_DIAGNOSTICS.indicators[1]; // OSCAR-Host, HOST, DIAG-HOST-STORAGE-THERMAL
        const ind3: DiagnosticIndicator = {
            ...SAMPLE_DIAGNOSTICS.indicators[2],
            indicatorId: "ind-active-cam-03",
            targetUid: "urn:osh:system:lane:lane-03",
            targetLabel: "Lane03",
            state: "ACTIVE",
            ack: null,
        };
        const ind4: DiagnosticIndicator = {
            ...SAMPLE_DIAGNOSTICS.indicators[2],
            indicatorId: "ind-active-cam-04",
            targetUid: "urn:osh:system:lane:lane-04",
            targetLabel: "Lane04",
            state: "ACTIVE",
            ack: null,
        };

        const initialFour: SubsystemDiagnosticsResponse = {
            ...SAMPLE_DIAGNOSTICS,
            indicators: [ind1, ind2, ind3, ind4],
        };

        function LiveRefreshHarness() {
            const [diag, setDiag] = useState<SubsystemDiagnosticsResponse>(initialFour);
            return (
                <div>
                    <button
                        type="button"
                        data-testid="simulate-live-refresh-remove-lane03"
                        onClick={() =>
                            setDiag((prev) => ({
                                ...prev,
                                indicators: prev.indicators.filter((i) => i.indicatorId !== "ind-active-cam-03"),
                            }))
                        }
                    >
                        Refresh Remove Lane03
                    </button>
                    <SubsystemDiagnosticsConsole
                        controlledData={diag}
                        onControlledDataChange={setDiag}
                        isAdmin
                        canAcknowledge
                    />
                </div>
            );
        }

        cy.mount(wrapProviders(<LiveRefreshHarness/>));

        // Zero visual clutter by default: bulk bar does not exist until >= 1 row is selected
        cy.get('[data-testid="diagnostics-bulk-action-bar"]').should("not.exist");
        cy.get('[data-testid="diagnostics-select-all-visible"]').should("be.visible");

        // > 3 rows start collapsed; checking row checkbox must NOT expand the accordion
        cy.get('[data-testid="dtc-card-DIAG-GAMMA-DIURNAL-Lane07"]').should("have.prop", "open", false);
        cy.get('[data-testid="dtc-select-DIAG-GAMMA-DIURNAL-Lane07"]').click();
        cy.get('[data-testid="dtc-card-DIAG-GAMMA-DIURNAL-Lane07"]').should("have.prop", "open", false);
        cy.get('[data-testid="dtc-select-DIAG-GAMMA-DIURNAL-Lane07"] input[type="checkbox"]').should("be.checked");

        cy.get('[data-testid="diagnostics-bulk-action-bar"]')
            .should("be.visible")
            .and("have.attr", "role", "toolbar")
            .and("contain.text", "1 selected");

        // Select a second row -> "2 selected", select-all-visible is indeterminate
        cy.get('[data-testid="dtc-select-DIAG-CAM-OPTICS-OCR-Lane03"]').click();
        cy.get('[data-testid="diagnostics-bulk-action-bar"]').should("contain.text", "2 selected");
        cy.get('[data-testid="diagnostics-select-all-visible"] input[type="checkbox"]').should("have.prop", "indeterminate", true);

        // Simulated live refresh removing Lane03 auto-prunes its ID from selection -> "1 selected"
        cy.get('[data-testid="simulate-live-refresh-remove-lane03"]').click();
        cy.get('[data-testid="diagnostics-bulk-action-bar"]').should("contain.text", "1 selected");

        // Select all visible -> "3 selected", then Clear button hides the bar
        cy.get('[data-testid="diagnostics-select-all-visible"] input[type="checkbox"]').click();
        cy.get('[data-testid="diagnostics-bulk-action-bar"]').should("contain.text", "3 selected");
        cy.get('[data-testid="diagnostics-bulk-clear-btn"]').click();
        cy.get('[data-testid="diagnostics-bulk-action-bar"]').should("not.exist");

        // Switching domain tabs clears active selection
        cy.get('[data-testid="dtc-select-DIAG-GAMMA-DIURNAL-Lane07"]').click();
        cy.get('[data-testid="diagnostics-bulk-action-bar"]').should("be.visible");
        cy.get('[data-testid="diagnostics-tab-HOST"]').click();
        cy.get('[data-testid="diagnostics-bulk-action-bar"]').should("not.exist");
    });

    it("supports group-level select-all in By Issue Type view and submits bulk DEFER_FOR_MAINTENANCE and RESOLVE with partial notFoundIds feedback", () => {
        const makeCam = (idx: number): DiagnosticIndicator => ({
            ...SAMPLE_DIAGNOSTICS.indicators[2],
            indicatorId: `ind-cam-0${idx}`,
            dtcCode: "DIAG-CAM-OPTICS-OCR",
            domain: "SENSORS",
            severity: "MAINTENANCE",
            targetUid: `urn:osh:system:lane:lane-0${idx}`,
            targetLabel: `Lane0${idx}`,
            state: "ACTIVE",
            ack: null,
        });
        const makeGamma = (idx: number): DiagnosticIndicator => ({
            ...SAMPLE_DIAGNOSTICS.indicators[0],
            indicatorId: `ind-gamma-0${idx}`,
            dtcCode: "DIAG-GAMMA-DIURNAL",
            domain: "SENSORS",
            severity: "CRITICAL",
            targetUid: `urn:osh:system:lane:lane-0${idx}`,
            targetLabel: `Lane0${idx}`,
            state: "ACTIVE",
            ack: null,
        });

        const sevenIndicators: DiagnosticIndicator[] = [
            makeCam(1),
            makeCam(2),
            makeCam(3),
            makeCam(4),
            makeCam(5),
            makeGamma(6),
            makeGamma(7),
        ];

        cy.intercept("POST", "/sensorhub/oscar/diagnostics/subsystems/acknowledge-batch", (req) => {
            if (req.body.action === "DEFER_FOR_MAINTENANCE") {
                expect(req.body).to.deep.equal({
                    indicatorIds: ["ind-cam-01", "ind-cam-02", "ind-cam-03", "ind-cam-04", "ind-cam-05"],
                    action: "DEFER_FOR_MAINTENANCE",
                    note: "Scheduled port-wide camera glass cleaning",
                    createServiceAnnotation: false,
                });
                req.reply({
                    statusCode: 200,
                    body: {
                        requestedCount: 5,
                        updatedCount: 5,
                        notFoundCount: 0,
                        indicators: sevenIndicators.slice(0, 5).map((ind) => ({
                            ...ind,
                            state: "DEFERRED_MAINTENANCE",
                            ack: {
                                action: "DEFER_FOR_MAINTENANCE",
                                byUser: "admin",
                                at: "2026-12-03T03:00:00Z",
                                until: null,
                                note: req.body.note,
                                baselineRate: 1.0,
                                rearmCount: 0,
                            },
                        })),
                        serviceAnnotations: [],
                        notFoundIds: [],
                    },
                });
                return;
            }

            expect(req.body).to.deep.equal({
                indicatorIds: ["ind-gamma-06", "ind-gamma-07"],
                action: "RESOLVE",
                note: "Completed PMT recalibration",
                createServiceAnnotation: true,
                serviceCategory: "HARDWARE_REPLACE",
            });
            req.reply({
                statusCode: 200,
                body: {
                    requestedCount: 2,
                    updatedCount: 1,
                    notFoundCount: 1,
                    indicators: [
                        {
                            ...sevenIndicators[5],
                            state: "RESOLVED",
                            resolvedAt: "2026-12-03T03:05:00Z",
                            ack: {
                                action: "RESOLVE",
                                byUser: "admin",
                                at: "2026-12-03T03:05:00Z",
                                until: null,
                                note: req.body.note,
                                baselineRate: 3.4,
                                rearmCount: 0,
                            },
                        },
                    ],
                    serviceAnnotations: [
                        {
                            annotationId: "ann-bulk-06",
                            scopeType: "LANE",
                            targetUid: "urn:osh:system:lane:lane-06",
                            targetLabel: "Lane06",
                            serviceTimeUtc: "2026-12-03T03:05:00Z",
                            category: "HARDWARE_REPLACE",
                            summary: req.body.note,
                            author: "admin",
                            linkedIndicatorIds: ["ind-gamma-06"],
                        },
                    ],
                    notFoundIds: ["ind-gamma-07"],
                },
            });
        }).as("ackBatch");

        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={{...SAMPLE_DIAGNOSTICS, indicators: sevenIndicators}}
                sectionMode="issues"
                isAdmin
                canAcknowledge
            />,
        ));

        // >= 6 shared DTCs auto-defaults to By Issue Type
        cy.get('[data-testid="diagnostics-group-by-type"]').should("have.attr", "aria-pressed", "true");

        // Selecting all 7 shows up to 6 preview chips + "+1 more" in the Bulk Dialog
        cy.get('[data-testid="diagnostics-select-all-visible"] input[type="checkbox"]').click();
        cy.get('[data-testid="diagnostics-bulk-action-bar"]').should("contain.text", "7 selected");
        cy.get('[data-testid="diagnostics-bulk-snooze-btn"]').click();
        cy.get('[data-testid="diagnostics-bulk-dialog"]').should("be.visible").within(() => {
            cy.get('[data-testid="diagnostics-bulk-targets-more"]').should("contain.text", "+1 more");
            cy.get('[data-testid="diagnostics-bulk-action-select"]').should("contain.text", "Snooze for 7 days");
            cy.contains("button", "Cancel").click();
        });
        cy.get('[data-testid="diagnostics-bulk-clear-btn"]').click();

        // Check one item in DIAG-CAM-OPTICS-OCR -> group checkbox becomes indeterminate without collapsing group
        cy.get('[data-testid="dtc-group-DIAG-CAM-OPTICS-OCR"]').should("have.prop", "open", true);
        cy.get('[data-testid="dtc-select-DIAG-CAM-OPTICS-OCR-Lane01"]').click();
        cy.get('[data-testid="dtc-group-select-DIAG-CAM-OPTICS-OCR"] input[type="checkbox"]')
            .should("have.prop", "indeterminate", true);

        // Clicking group-level checkbox selects all 5 targets in DIAG-CAM-OPTICS-OCR without collapsing the group
        cy.get('[data-testid="dtc-group-select-DIAG-CAM-OPTICS-OCR"]').click();
        cy.get('[data-testid="dtc-group-DIAG-CAM-OPTICS-OCR"]').should("have.prop", "open", true);
        cy.get('[data-testid="dtc-group-select-DIAG-CAM-OPTICS-OCR"] input[type="checkbox"]').should("be.checked");
        cy.get('[data-testid="diagnostics-bulk-action-bar"]').should("contain.text", "5 selected");

        // 1. Submit bulk DEFER_FOR_MAINTENANCE
        cy.get('[data-testid="diagnostics-bulk-defer-btn"]').click();
        cy.get('[data-testid="diagnostics-bulk-dialog"]').should("be.visible").within(() => {
            cy.get('[data-testid="diagnostics-bulk-action-select"]').should("contain.text", "Defer to Maintenance");
            cy.get('[data-testid="diagnostics-bulk-note-input"]').type("Scheduled port-wide camera glass cleaning");
            cy.get('[data-testid="diagnostics-bulk-confirm-btn"]').click();
        });

        cy.wait("@ackBatch");
        cy.get('[data-testid="diagnostics-bulk-dialog"]').should("not.exist");
        cy.get('[data-testid="diagnostics-bulk-action-bar"]').should("not.exist");
        cy.get('[data-testid="diagnostics-bulk-feedback"]')
            .should("be.visible")
            .and("contain.text", "Updated 5 of 5 issues.");
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane01"] [data-testid="dtc-state-deferred-maintenance"]')
            .should("be.visible");

        // 2. Select DIAG-GAMMA-DIURNAL group (2 items) and submit bulk RESOLVE with shared note + service annotation + partial notFoundIds
        cy.get('[data-testid="dtc-group-select-DIAG-GAMMA-DIURNAL"]').click();
        cy.get('[data-testid="diagnostics-bulk-action-bar"]').should("contain.text", "2 selected");

        // Verify More Actions button exposes all 7 actions in dropdown
        cy.get('[data-testid="diagnostics-bulk-actions-btn"]').click();
        cy.get('[data-testid="diagnostics-bulk-action-select"]').click();
        [
            "SNOOZE_24H",
            "SNOOZE_7D",
            "SNOOZE_30D",
            "DEFER_FOR_MAINTENANCE",
            "DISMISS_AT_BASELINE",
            "RESOLVE",
            "REOPEN",
        ].forEach((action) => {
            cy.get(`[data-testid="diagnostics-bulk-option-${action}"]`).should("be.visible");
        });
        cy.get('[data-testid="diagnostics-bulk-option-RESOLVE"]').click();

        cy.get('[data-testid="diagnostics-bulk-dialog"]').within(() => {
            cy.get('[data-testid="diagnostics-bulk-note-input"]').type("Completed PMT recalibration");
            cy.get('[data-testid="diagnostics-bulk-create-annotation-checkbox"] input[type="checkbox"]').check();
            cy.get('[data-testid="diagnostics-bulk-service-category-select"]').click();
        });
        cy.get('[data-testid="diagnostics-bulk-service-cat-HARDWARE_REPLACE"]').click();
        cy.get('[data-testid="diagnostics-bulk-confirm-btn"]').click();

        cy.wait("@ackBatch");
        cy.get('[data-testid="diagnostics-bulk-feedback"]')
            .should("be.visible")
            .and("contain.text", "Updated 1 of 2 issues (1 no longer found).");
        cy.get('[data-testid="dtc-card-DIAG-GAMMA-DIURNAL-Lane06"]').should("not.exist");
        cy.get('[data-testid="dtc-card-DIAG-GAMMA-DIURNAL-Lane07"]').should("not.exist");

        // Switch to By Lane view -> group-level select-all works without collapsing lane group
        cy.get('[data-testid="diagnostics-group-by-lane"]').click();
        cy.get('[data-testid="dtc-group-Lane01"]').should("have.prop", "open", true);
        cy.get('[data-testid="dtc-group-select-Lane01"]').click();
        cy.get('[data-testid="dtc-group-Lane01"]').should("have.prop", "open", true);
        cy.get('[data-testid="dtc-group-select-Lane01"] input[type="checkbox"]').should("be.checked");
        cy.get('[data-testid="diagnostics-bulk-action-bar"]').should("contain.text", "1 selected");
    });

    it("hides bulk selection controls for non-operator viewers, caps Select all visible at 100, and falls back across bases in acknowledgeSubsystemsBatch", () => {
        const sixIndicators: DiagnosticIndicator[] = Array.from({length: 6}, (_, idx) => ({
            ...SAMPLE_DIAGNOSTICS.indicators[0],
            indicatorId: `ind-ro-${idx + 1}`,
            targetUid: `urn:osh:system:lane:lane-${idx + 1}`,
            targetLabel: `Lane${String(idx + 1).padStart(2, "0")}`,
            state: "ACTIVE",
            ack: null,
        }));

        // Read-only viewer (canAcknowledge = false): zero checkboxes or bulk controls rendered
        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={{...SAMPLE_DIAGNOSTICS, indicators: sixIndicators}}
                isAdmin={false}
                canAcknowledge={false}
            />,
        ));
        cy.get('[data-testid="dtc-group-DIAG-GAMMA-DIURNAL"]').should("be.visible");
        cy.get('[data-testid="diagnostics-select-all-visible"]').should("not.exist");
        cy.get('[data-testid^="dtc-select-"]').should("not.exist");
        cy.get('[data-testid^="dtc-group-select-"]').should("not.exist");
        cy.get('[data-testid="diagnostics-bulk-action-bar"]').should("not.exist");
        cy.get('[data-testid="diagnostics-bulk-dialog"]').should("not.exist");

        // > 100 visible indicators caps Select all visible gracefully at 100
        const manyIndicators: DiagnosticIndicator[] = Array.from({length: 105}, (_, idx) => ({
            ...SAMPLE_DIAGNOSTICS.indicators[0],
            indicatorId: `ind-cap-${idx + 1}`,
            targetUid: `urn:osh:system:lane:lane-${idx + 1}`,
            targetLabel: `Lane${String(idx + 1).padStart(3, "0")}`,
            state: "ACTIVE",
            ack: null,
        }));

        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={{...SAMPLE_DIAGNOSTICS, indicators: manyIndicators}}
                sectionMode="issues"
                canAcknowledge
            />,
        ));
        cy.get('[data-testid="diagnostics-select-all-visible"]')
            .should("be.visible")
            .and("contain.text", "max 100");
        cy.get('[data-testid="diagnostics-select-all-visible"] input[type="checkbox"]').click();
        cy.get('[data-testid="diagnostics-bulk-action-bar"]')
            .should("be.visible")
            .and("contain.text", "100 selected");
        cy.get('[data-testid="diagnostics-bulk-cap-chip"]').should("be.visible");

        // API helper 404 fallback across diagnostics bases
        const postedUrls: string[] = [];
        cy.stub(window, "fetch").callsFake(async (input: RequestInfo | URL) => {
            const url = String(input);
            postedUrls.push(url);
            if (url === "/sensorhub/oscar/diagnostics/subsystems/acknowledge-batch") {
                return new Response("", {status: 404});
            }
            return new Response(JSON.stringify({
                requestedCount: 1,
                updatedCount: 1,
                notFoundCount: 0,
                indicators: [sixIndicators[0]],
                serviceAnnotations: [],
                notFoundIds: [],
            }), {
                status: 200,
                headers: {"Content-Type": "application/json"},
            });
        });

        cy.then(async () => {
            const res = await acknowledgeSubsystemsBatch({
                indicatorIds: ["ind-ro-1"],
                action: "SNOOZE_24H",
            });
            expect(res.updatedCount).to.equal(1);
            expect(postedUrls).to.deep.equal([
                "/sensorhub/oscar/diagnostics/subsystems/acknowledge-batch",
                "/oscar/diagnostics/subsystems/acknowledge-batch",
            ]);
        });
    });

    it("universally localizes maintenance headlines, structured metrics, guidance, tags, advisors, ack actions, weather/outages in Greek (el) & Spanish (es) while preserving custom plugin text", () => {
        const localizedPayload: SubsystemDiagnosticsResponse = {
            ...SAMPLE_DIAGNOSTICS,
            activeWeatherNotice: {
                dtcCode: "DIAG-WEATHER-RAINFALL",
                affectedLanesCount: 4,
                peakRisePct: 18,
                decayHours: 3.0,
                summary: "All gamma detectors across 4 lane(s) rose in concert.",
            },
            correlatedOutageGroups: [
                {
                    groupId: "burst-i18n-1",
                    occurredAt: "2026-12-03T12:00:00Z",
                    affectedLaneUids: ["urn:osh:system:lane:lane-01", "urn:osh:system:lane:lane-02", "urn:osh:system:lane:lane-03"],
                    affectedLaneLabels: ["Lane01", "Lane02", "Lane03"],
                    durationSeconds: 18,
                    windowSeconds: 3,
                    summary: "3 lanes dropped offline within <=3s — inspect shared Ethernet switch.",
                },
            ],
            indicators: [
                {
                    indicatorId: "ind-i18n-cam-01",
                    dtcCode: "DIAG-CAM-OPTICS-OCR",
                    domain: "SENSORS",
                    severity: "MAINTENANCE",
                    subsystemType: "CAMERA",
                    targetUid: "urn:osh:system:lane:lane-01",
                    targetLabel: "Lane01",
                    equipmentFamily: "CAMERA_RTSP",
                    advisorId: "camera-ocr",
                    ruleId: "oscar.builtin.camera.optics-rtsp-and-ocr",
                    ruleVersion: "4.1.0",
                    state: "ACTIVE",
                    firstSeenAt: "2026-12-01T08:00:00Z",
                    lastSeenAt: "2026-12-03T11:30:00Z",
                    resolvedAt: null,
                    occurrenceCount: 1,
                    windowDays: 7,
                    observedText: "Camera/Optics/OCR degradation: OCR confidence P50 dropped 37.2% (0.94 -> 0.59 across 20 attempts).",
                    operatorImpact: "Raw English camera impact that must not leak in Greek or Spanish.",
                    possibleCauses: ["Raw English camera cause"],
                    recommendedChecks: ["Raw English camera check"],
                    reachbackNotes: "Raw English camera reachback",
                    referenceTags: ["VEHICLE-OCR"],
                    metrics: {
                        ocrConfidenceDrop: true,
                        ocrDropPct: 37.2,
                        ocrBaselineP50: 0.94,
                        ocrRecentP50: 0.59,
                        ocrAttempts: 20,
                    },
                    ack: {
                        action: "REOPEN",
                        byUser: "admin",
                        at: "2026-12-03T11:45:00Z",
                        until: null,
                        note: null,
                        baselineRate: null,
                        rearmCount: 0,
                    },
                },
                {
                    indicatorId: "ind-i18n-diurnal-07",
                    dtcCode: "DIAG-GAMMA-DIURNAL",
                    domain: "SENSORS",
                    severity: "MAINTENANCE",
                    subsystemType: "GAMMA",
                    targetUid: "urn:osh:system:lane:lane-07",
                    targetLabel: "Lane07",
                    equipmentFamily: "RAPISCAN_RPM",
                    advisorId: "rapiscan-rpm",
                    ruleId: "oscar.builtin.gamma.diurnal-oscillation",
                    ruleVersion: "4.1.0",
                    state: "ACTIVE",
                    firstSeenAt: "2026-11-26T09:14:22Z",
                    lastSeenAt: "2026-12-02T15:41:08Z",
                    resolvedAt: null,
                    occurrenceCount: 6,
                    windowDays: 7,
                    observedText: "Raw English diurnal text",
                    operatorImpact: "Raw English diurnal impact",
                    possibleCauses: ["Raw English diurnal cause"],
                    recommendedChecks: ["Raw English diurnal check"],
                    reachbackNotes: "Raw English diurnal reachback",
                    referenceTags: ["THERMAL-SWING", "QUALIFIED-TECH-REVIEW"],
                    metrics: {
                        maxSwingPct: 34.0,
                        peerRatio: 3.4,
                        flaggedDays: 6,
                        peakWindowUtc: "15:00-17:00 UTC",
                        affectedChannelIds: "g2, g4",
                    },
                },
                {
                    indicatorId: "ind-i18n-host-01",
                    dtcCode: "DIAG-HOST-STORAGE-THERMAL",
                    domain: "HOST",
                    severity: "CRITICAL",
                    subsystemType: "STORAGE",
                    targetUid: "host:server",
                    targetLabel: "OSCAR Host Server",
                    equipmentFamily: "HOST_SERVER",
                    advisorId: "host-ups",
                    ruleId: "oscar.builtin.host.storage-thermal-and-tls",
                    ruleVersion: "4.1.0",
                    state: "ACTIVE",
                    firstSeenAt: "2026-12-01T08:00:00Z",
                    lastSeenAt: "2026-12-03T10:00:00Z",
                    resolvedAt: null,
                    occurrenceCount: 2,
                    windowDays: 30,
                    observedText: "Raw English host storage warning",
                    operatorImpact: "Raw English host impact",
                    possibleCauses: ["Raw English host cause"],
                    recommendedChecks: ["Raw English host check"],
                    reachbackNotes: "Raw English host reachback",
                    referenceTags: ["HOST-STORAGE", "TLS-CERT"],
                    metrics: {
                        nvmeIssue: true,
                        nvmeWearPct: 84.0,
                        nvmeSparePct: 12.0,
                        nvmeMediaErrors: 2,
                        tlsExpiring: true,
                        tlsDaysRemaining: 14,
                    },
                },
                {
                    indicatorId: "ind-i18n-acme-01",
                    dtcCode: "DIAG-ACME-FLUX",
                    domain: "SENSORS",
                    severity: "ADVISORY",
                    subsystemType: "GAMMA",
                    targetUid: "urn:acme:sensor:flux-01",
                    targetLabel: "Flux01",
                    equipmentFamily: "ACME_SENSOR_X",
                    advisorId: "acme-custom",
                    ruleId: "acme.custom.rule",
                    ruleVersion: "2.0.1",
                    state: "ACTIVE",
                    firstSeenAt: "2026-12-02T08:00:00Z",
                    lastSeenAt: "2026-12-03T08:00:00Z",
                    resolvedAt: null,
                    occurrenceCount: 1,
                    windowDays: 7,
                    observedText: "Acme custom flux telemetry 99.1 units",
                    operatorImpact: "Acme custom operator impact notice",
                    possibleCauses: ["Acme proprietary cause"],
                    recommendedChecks: ["Acme proprietary check"],
                    reachbackNotes: "Acme proprietary reachback note",
                    referenceTags: ["ACME-TAG"],
                },
            ],
            advisors: [
                ...SAMPLE_DIAGNOSTICS.advisors,
                {advisorId: "acme-custom", displayName: "Acme Flux Advisor", supportedFamilies: ["ACME_SENSOR_X"]},
            ],
        };

        function I18nHarness() {
            const {setLanguage} = useLanguage();
            return (
                <div>
                    <button type="button" data-testid="switch-lang-el" onClick={() => setLanguage("el")}>EL</button>
                    <button type="button" data-testid="switch-lang-es" onClick={() => setLanguage("es")}>ES</button>
                    <SubsystemDiagnosticsConsole
                        initialData={localizedPayload}
                        sectionMode="issues"
                        hideBackfillBanner
                        canAcknowledge
                    />
                </div>
            );
        }

        window.localStorage.setItem("language", "el");
        cy.mount(wrapProviders(<I18nHarness/>));

        // 4 indicators -> expand all to inspect expanded body + technical footer
        cy.get('[data-testid="diagnostics-toggle-expand-all"]').click();

        // Weather banner & correlated outage localized in Greek
        cy.get('[data-testid="diagnostics-weather-notice"]')
            .should("contain.text", "Ενεργό πλαίσιο έκπλυσης από βροχόπτωση (Pb-214)")
            .and("contain.text", "+18%")
            .and("not.contain.text", "All gamma detectors");
        cy.get('[data-testid="correlated-outage-card"]')
            .should("contain.text", "3 λωρίδες αποσυνδέθηκαν εντός ≤3 δευτ.")
            .and("not.contain.text", "inspect shared Ethernet switch");

        // 1. Camera/OCR card in Greek: plain-language headline (no DIAG-* in summary), interpolated metrics, Greek guidance, REOPEN -> Επαναφορά
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane01"]').within(() => {
            cy.get("> summary")
                .should("contain.text", "Υποβάθμιση κάμερας, οπτικών ή OCR")
                .and("not.contain.text", "DIAG-CAM-OPTICS-OCR");
            cy.get('[data-testid="dtc-observed-telemetry"]')
                .should("contain.text", "37.2%")
                .and("contain.text", "0.94")
                .and("contain.text", "0.59")
                .and("contain.text", "20")
                .and("contain.text", "εμπιστοσύνη OCR")
                .and("not.contain.text", "Camera/Optics/OCR degradation");
            cy.get('[data-testid="dtc-operator-impact"]')
                .should("contain.text", "ανίχνευση ακτινοβολίας παραμένει ανεξάρτητη")
                .and("not.contain.text", "Raw English");
            cy.get('[data-testid="dtc-possible-causes"]')
                .should("contain.text", "βάσης κάμερας")
                .and("not.contain.text", "Raw English");
            cy.get('[data-testid="dtc-recommended-checks"]')
                .should("contain.text", "εμπορευματοκιβωτίων/πινακίδων")
                .and("not.contain.text", "Raw English");
            cy.get('[data-testid="dtc-equipment-family"]').should("contain.text", "Κάμερα λωρίδας / OCR");
            cy.get('[data-testid="dtc-advisor-camera-ocr"]').should("contain.text", "Σύμβουλος κάμερας, οπτικών, OCR & WebRelay");
            cy.contains("OCR οχημάτων").should("be.visible");
            cy.get('[data-testid="dtc-ack-status-summary"]')
                .should("contain.text", "Ενημέρωση κατάστασης (Επαναφορά) από admin")
                .and("not.contain.text", "REOPEN");
            cy.get('[data-testid="dtc-technical-code"]')
                .should("contain.text", "Κωδικός: DIAG-CAM-OPTICS-OCR");
        });

        // 2. Gamma diurnal card in Greek
        cy.get('[data-testid="dtc-card-DIAG-GAMMA-DIURNAL-Lane07"]').within(() => {
            cy.get("> summary")
                .should("contain.text", "Ημερήσια διακύμανση υποβάθρου γάμμα")
                .and("not.contain.text", "DIAG-GAMMA-DIURNAL");
            cy.get('[data-testid="dtc-observed-telemetry"]')
                .should("contain.text", "34.0%")
                .and("contain.text", "3.4×")
                .and("contain.text", "g2, g4");
            cy.get('[data-testid="dtc-equipment-family"]').should("contain.text", "Πύλη ακτινοβολίας (Rapiscan/TSA)");
            cy.contains("Θερμική διακύμανση").should("be.visible");
            cy.get('[data-testid="dtc-technical-code"]').should("contain.text", "Κωδικός: DIAG-GAMMA-DIURNAL");
        });

        // 3. Host storage/TLS card in Greek (routes to Host & Power, NEVER Lane View)
        cy.get('[data-testid="dtc-card-DIAG-HOST-STORAGE-THERMAL-OSCAR-Host-Server"]').within(() => {
            cy.get("> summary")
                .should("contain.text", "Διακομιστής OSCAR")
                .and("contain.text", "Ειδοποίηση αποθήκευσης, ψύξης, αντιγράφων ή TLS διακομιστή")
                .and("not.contain.text", "DIAG-HOST-STORAGE-THERMAL");
            cy.get('[data-testid="dtc-observed-telemetry"]')
                .should("contain.text", "84.0%")
                .and("contain.text", "12.0%")
                .and("contain.text", "14");
            cy.contains("Διακομιστής & τροφοδοσία").should("have.attr", "href", "/health?tab=infrastructure");
            cy.get('a[href*="/lane-view"]').should("not.exist");
        });

        // 4. External third-party plugin preserves its own supplied text verbatim even in Greek
        cy.get('[data-testid="dtc-card-DIAG-ACME-FLUX-Flux01"]').within(() => {
            cy.get('[data-testid="dtc-equipment-family"]').should("contain.text", "ACME_SENSOR_X");
            cy.get('[data-testid="dtc-advisor-acme-custom"]').should("contain.text", "Acme Flux Advisor");
            cy.get('[data-testid="dtc-observed-telemetry"]').should("contain.text", "Acme custom flux telemetry 99.1 units");
            cy.get('[data-testid="dtc-operator-impact"]').should("contain.text", "Acme custom operator impact notice");
            cy.get('[data-testid="dtc-possible-causes"]').should("contain.text", "Acme proprietary cause");
            cy.get('[data-testid="dtc-recommended-checks"]').should("contain.text", "Acme proprietary check");
            cy.get('[data-testid="dtc-reachback-notes"]').should("contain.text", "Acme proprietary reachback note");
            cy.contains("ACME-TAG").should("be.visible");
        });

        // Switch live to Spanish (es) and verify full Spanish rendering
        cy.get('[data-testid="switch-lang-es"]').click();
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane01"]').within(() => {
            cy.get("> summary")
                .should("contain.text", "Degradación de cámara, óptica u OCR")
                .and("not.contain.text", "DIAG-CAM-OPTICS-OCR");
            cy.get('[data-testid="dtc-observed-telemetry"]')
                .should("contain.text", "la confianza OCR P50 cayó un 37.2%")
                .and("contain.text", "0.94")
                .and("contain.text", "0.59")
                .and("contain.text", "20");
            cy.get('[data-testid="dtc-equipment-family"]').should("contain.text", "Cámara de carril / OCR");
            cy.get('[data-testid="dtc-advisor-camera-ocr"]').should("contain.text", "Asesor de cámara, óptica, OCR y WebRelay");
            cy.contains("OCR vehicular").should("be.visible");
            cy.get('[data-testid="dtc-ack-status-summary"]')
                .should("contain.text", "Actualización de estado (Reabierto) por admin")
                .and("not.contain.text", "REOPEN");
            cy.get('[data-testid="dtc-technical-code"]')
                .should("contain.text", "Código: DIAG-CAM-OPTICS-OCR");
        });
        cy.get('[data-testid="dtc-card-DIAG-ACME-FLUX-Flux01"] [data-testid="dtc-observed-telemetry"]')
            .should("contain.text", "Acme custom flux telemetry 99.1 units");
    });

    it("gates multi-condition telemetry and causes strictly on explicit boolean trigger flags so healthy contextual metrics are never reported as faults", () => {
        const hostThermalOnly: DiagnosticIndicator = {
            ...SAMPLE_DIAGNOSTICS.indicators[0],
            indicatorId: "ind-host-thermal-only",
            dtcCode: "DIAG-HOST-STORAGE-THERMAL",
            domain: "HOST",
            severity: "MAINTENANCE",
            subsystemType: "STORAGE",
            targetUid: "host:server",
            targetLabel: "OSCAR Host Server",
            equipmentFamily: "HOST",
            ruleId: "oscar.builtin.host.storage-thermal",
            ruleVersion: "4.1.0",
            advisorId: "host-ups",
            state: "ACTIVE",
            observedText: "Host storage/thermal/maintenance warning: CPU thermal throttling recorded in 10 hours of the last 24h.",
            metrics: {
                nvmeIssue: false,
                nvmeWearPct: 0.0,
                thermalThrottle: true,
                thermalThrottleHours24h: 10,
                diskPressure: false,
                diskUsedPct: 54.1,
                staleBackup: false,
                backupAgeHours: 0.2,
                tlsExpiring: false,
                tlsDaysRemaining: 803,
            },
            drilldownLinks: {laneView: null, eventLog: null},
        };
        const camOcrOnly: DiagnosticIndicator = {
            ...SAMPLE_DIAGNOSTICS.indicators[0],
            indicatorId: "ind-cam-ocr-only",
            dtcCode: "DIAG-CAM-OPTICS-OCR",
            domain: "SENSORS",
            severity: "MAINTENANCE",
            subsystemType: "CAMERA",
            targetUid: "urn:osh:system:lane:lane-01",
            targetLabel: "Lane01",
            equipmentFamily: "CAMERA_RTSP",
            ruleId: "oscar.builtin.camera.optics-rtsp-and-ocr",
            ruleVersion: "4.1.0",
            advisorId: "camera-ocr",
            state: "ACTIVE",
            observedText: "Camera/Optics/OCR degradation: OCR confidence P50 dropped 36.9%.",
            metrics: {
                rtspChurn: false,
                nightLowLuma: false,
                ocrConfidenceDrop: true,
                webrelayErrors: false,
                cameraDrops24h: 0,
                cameraOfflineSec24h: 0,
                nightLowLumaDays: 0,
                ocrDropPct: 36.9,
                ocrBaselineP50: 0.94,
                ocrRecentP50: 0.59,
                ocrAttempts: 22,
                webrelayErrorCount24h: 0,
            },
            drilldownLinks: {laneView: "/lane-view?name=Lane01", eventLog: "/event-log?lane=Lane01"},
        };

        cy.intercept("GET", "/sensorhub/oscar/diagnostics/subsystems*", {
            statusCode: 200,
            body: {
                ...SAMPLE_DIAGNOSTICS,
                indicators: [hostThermalOnly, camOcrOnly],
            },
        }).as("diagTriggerGating");

        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole enabled isAdmin/>,
        ));
        cy.wait("@diagTriggerGating");

        cy.get('[data-testid="dtc-card-DIAG-HOST-STORAGE-THERMAL-OSCAR-Host-Server"]').within(() => {
            cy.get("> summary").click();
            cy.get('[data-testid="dtc-observed-telemetry"]')
                .should("contain.text", "CPU thermal throttling recorded in 10 hours")
                .and("not.contain.text", "54.1%")
                .and("not.contain.text", "at or above threshold")
                .and("not.contain.text", "0.2h")
                .and("not.contain.text", ">48h")
                .and("not.contain.text", "803");
            cy.get('[data-testid="dtc-possible-causes"]')
                .should("contain.text", "CPU thermal throttling")
                .and("not.contain.text", "85%")
                .and("not.contain.text", "OSCAR_BACKUP")
                .and("not.contain.text", "TLS certificate");
            cy.get('[data-testid="dtc-recommended-checks"]')
                .should("contain.text", "ventilation")
                .and("not.contain.text", "OSCAR_BACKUP")
                .and("not.contain.text", "TLS certificate");
        });

        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane01"]').within(() => {
            cy.get("> summary").click();
            cy.get('[data-testid="dtc-observed-telemetry"]')
                .should("contain.text", "36.9%")
                .and("not.contain.text", "0 camera drop")
                .and("not.contain.text", "WebRelay");
            cy.get('[data-testid="dtc-possible-causes"]')
                .should("contain.text", "OCR")
                .and("not.contain.text", "PoE");
        });
    });

    it("keeps LaneLongTermHealthSection diurnal chart geometry stable across Local/UTC toggle and reserves fixed-height skeletons during 7d/30d/90d reloads", () => {
        let resolveTrends90d: (() => void) | null = null;
        cy.intercept("GET", "/sensorhub/oscar/diagnostics/lanes/*/trends?days=90", (req) => {
            return new Promise<void>(resolve => {
                resolveTrends90d = () => {
                    req.reply({
                        statusCode: 200,
                        body: {...SAMPLE_LANE_TRENDS, days: 90},
                    });
                    resolve();
                };
            });
        }).as("deferredTrends90d");

        cy.viewport(1280, 900);
        cy.mount(wrapProviders(
            <LaneLongTermHealthSection
                laneUid="urn:osh:system:lane:lane-07"
                laneLabel="Lane07"
                initialTrends={SAMPLE_LANE_TRENDS}
            />,
        ));

        let initialRelativeTop = 0;
        let initialChartHeight = 0;
        cy.get('[data-testid="diurnal-profile-chart"]').should("be.visible").then(($svg) => {
            const sectionEl = $svg.closest('[data-testid="lane-long-term-health-section"]')[0];
            const rect = $svg[0].getBoundingClientRect();
            const sectionRect = sectionEl.getBoundingClientRect();
            initialRelativeTop = rect.top - sectionRect.top;
            initialChartHeight = rect.height;
            expect(rect.height).to.be.closeTo(216, 2);
        });

        // Toggling UTC <-> Local must not wrap legend controls or shift the diurnal SVG vertically
        cy.get('[data-testid="diurnal-tz-utc"]').click();
        cy.get('[data-testid="diurnal-profile-chart"]').should(($svg) => {
            const sectionEl = $svg.closest('[data-testid="lane-long-term-health-section"]')[0];
            const rect = $svg[0].getBoundingClientRect();
            const sectionRect = sectionEl.getBoundingClientRect();
            expect(rect.height).to.be.closeTo(initialChartHeight, 1);
            expect(rect.top - sectionRect.top).to.be.closeTo(initialRelativeTop, 1);
        });

        cy.get('[data-testid="diurnal-tz-local"]').click();
        cy.get('[data-testid="diurnal-profile-chart"]').should(($svg) => {
            const sectionEl = $svg.closest('[data-testid="lane-long-term-health-section"]')[0];
            const rect = $svg[0].getBoundingClientRect();
            const sectionRect = sectionEl.getBoundingClientRect();
            expect(rect.height).to.be.closeTo(initialChartHeight, 1);
            expect(rect.top - sectionRect.top).to.be.closeTo(initialRelativeTop, 1);
        });

        // Switching to 90d renders fixed-height skeletons in reserved slots without collapsing vertical space
        cy.get('[data-testid="lane-trends-range-90d"]').click();
        cy.get('[data-testid="lane-peer-envelope-skeleton"]').should("be.visible").then(($el) => {
            expect($el[0].getBoundingClientRect().height).to.be.closeTo(316, 2);
        });
        cy.get('[data-testid="lane-diurnal-skeleton"]').should("be.visible").then(($el) => {
            expect($el[0].getBoundingClientRect().height).to.be.closeTo(348, 2);
        });
        cy.get('[data-testid="lane-burst-skeleton"]').should("be.visible").then(($el) => {
            expect($el[0].getBoundingClientRect().height).to.be.closeTo(96, 2);
        });

        // Resolve deferred 90d fetch and confirm charts restore cleanly with identical SVG height
        cy.wrap(null).should(() => {
            expect(resolveTrends90d).to.be.a("function");
        }).then(() => {
            resolveTrends90d!();
        });
        cy.wait("@deferredTrends90d");
        cy.get('[data-testid="lane-peer-envelope-chart"]').should("be.visible");
        cy.get('[data-testid="diurnal-profile-chart"]').should("be.visible").then(($svg) => {
            expect($svg[0].getBoundingClientRect().height).to.be.closeTo(216, 2);
        });
    });
});
