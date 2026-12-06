import React from "react";
import {ThemeProvider} from "@mui/material";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import {getTheme} from "../../src/app/style/theme";
import SubsystemDiagnosticsConsole from "../../src/app/_components/health/SubsystemDiagnosticsConsole";
import LaneLongTermHealthSection from "../../src/app/_components/lane-view/LaneLongTermHealthSection";
import type {
    LaneHealthTrendsResponse,
    PostMaintenanceVerification,
    SubsystemDiagnosticsResponse,
} from "../../src/lib/data/oscar/SubsystemDiagnosticsApi";

const VERIFIED_IMPROVED: PostMaintenanceVerification = {
    annotationId: "ann-improved-1",
    status: "VERIFIED_IMPROVED",
    preWindowHours: 168,
    postWindowHours: 168,
    daysElapsedSinceService: 10,
    primaryMetricKey: "gamma_fano_ratio",
    primaryMetricLabel: "Gamma Fano Ratio",
    preValue: 3.4,
    postValue: 1.12,
    deltaPct: -67.1,
    unit: "",
    improved: true,
    escalateRecommended: false,
    summary: "Gamma Fano ratio normalized from 3.40 to 1.12 (-67.1%) after HV connector reseating.",
    metricDeltas: [
        {
            metricKey: "gamma_fano_ratio",
            label: "Gamma Fano Ratio",
            unit: "",
            higherIsBetter: false,
            preValue: 3.4,
            postValue: 1.12,
            deltaAbsolute: -2.28,
            deltaPct: -67.1,
            outcome: "IMPROVED",
        },
        {
            metricKey: "rpm_uptime_pct",
            label: "RPM Uptime",
            unit: "%",
            higherIsBetter: true,
            preValue: 96.4,
            postValue: 99.9,
            deltaAbsolute: 3.5,
            deltaPct: 3.6,
            outcome: "IMPROVED",
        },
    ],
};

const WORSENED_ESCALATE: PostMaintenanceVerification = {
    annotationId: "ann-worsened-2",
    status: "WORSENED_ESCALATE",
    preWindowHours: 168,
    postWindowHours: 168,
    daysElapsedSinceService: 8,
    primaryMetricKey: "rpm_offline_rate",
    primaryMetricLabel: "RPM Offline Time",
    preValue: 1.8,
    postValue: 4.5,
    deltaPct: 150.0,
    unit: "%",
    improved: false,
    escalateRecommended: true,
    summary: "RPM offline percentage worsened from 1.8% to 4.5% (+150.0%) after switch port replacement.",
    metricDeltas: [
        {
            metricKey: "rpm_offline_rate",
            label: "RPM Offline Time",
            unit: "%",
            higherIsBetter: false,
            preValue: 1.8,
            postValue: 4.5,
            deltaAbsolute: 2.7,
            deltaPct: 150.0,
            outcome: "WORSENED",
        },
    ],
};

const PENDING_POST_WINDOW: PostMaintenanceVerification = {
    annotationId: "ann-pending-3",
    status: "PENDING_POST_WINDOW",
    preWindowHours: 168,
    postWindowHours: 168,
    daysElapsedSinceService: 3,
    primaryMetricKey: "neutron_bg_mean",
    primaryMetricLabel: "Neutron Background",
    preValue: 0.9,
    postValue: null,
    deltaPct: null,
    unit: "cps",
    improved: false,
    escalateRecommended: false,
    summary: "Collecting 7-day post-service observation window (3 of 7 days elapsed).",
    metricDeltas: [],
};

function makeDiagnosticsFixture(): SubsystemDiagnosticsResponse {
    return {
        schemaVersion: 1,
        generatedAt: "2026-12-05T12:00:00Z",
        windowDays: 30,
        activeWeatherNotice: null,
        exceptionStrip: {
            camerasDown: 0,
            rpmsOffline: 0,
            tampersActive: 0,
            activeMaintenanceCount: 1,
            criticalMaintenanceCount: 0,
            advisoryCount: 0,
            mobileWarningsCount: 0,
            hostWarningsCount: 0,
            affectedSummary: [],
        },
        fleetMatrix: {days: [], rows: []},
        correlatedOutageGroups: [],
        mobileUnits: [],
        hostSnapshot: {configured: false, available: false, stale: false},
        advisors: [],
        indicators: [
            {
                indicatorId: "ind-resolved-1",
                dtcCode: "DIAG-GAMMA-NOISE",
                domain: "SENSORS",
                severity: "MAINTENANCE",
                subsystemType: "RPM_GAMMA",
                targetUid: "urn:oscar:lane:1",
                targetLabel: "Lane 1",
                equipmentFamily: "RAPISCAN_RPM",
                state: "RESOLVED",
                firstSeenAt: "2026-11-18T10:00:00Z",
                lastSeenAt: "2026-11-24T10:00:00Z",
                resolvedAt: "2026-11-25T10:00:00Z",
                occurrenceCount: 12,
                windowDays: 30,
                observedText: "Elevated gamma Fano noise on Lane 1.",
                operatorImpact: "Higher false alarm rate.",
                possibleCauses: ["Loose HV connector"],
                recommendedChecks: ["Inspect HV connector"],
                postMaintenanceVerification: VERIFIED_IMPROVED,
            },
            {
                indicatorId: "ind-worsened-2",
                dtcCode: "DIAG-RPM-OFFLINE",
                domain: "NETWORK",
                severity: "CRITICAL",
                subsystemType: "RPM_NETWORK",
                targetUid: "urn:oscar:lane:2",
                targetLabel: "Lane 2",
                equipmentFamily: "ASPECT_RPM",
                state: "RESOLVED",
                firstSeenAt: "2026-11-20T08:00:00Z",
                lastSeenAt: "2026-11-26T08:00:00Z",
                resolvedAt: "2026-11-27T08:00:00Z",
                occurrenceCount: 9,
                windowDays: 30,
                observedText: "Intermittent RPM disconnects on Lane 2.",
                operatorImpact: "Monitoring gaps.",
                possibleCauses: ["Switch PoE drop"],
                recommendedChecks: ["Check cable and PoE switch"],
                postMaintenanceVerification: WORSENED_ESCALATE,
            },
        ],
        serviceAnnotations: [
            {
                annotationId: "ann-improved-1",
                scopeType: "LANE",
                targetUid: "urn:oscar:lane:1",
                targetLabel: "Lane 1",
                serviceTimeUtc: "2026-11-25T10:00:00Z",
                category: "HARDWARE_REPLACE",
                summary: "Reseated HV cable and cleaned detector housing.",
                author: "tech.ops",
                linkedIndicatorIds: ["ind-resolved-1"],
                verification: VERIFIED_IMPROVED,
            },
            {
                annotationId: "ann-worsened-2",
                scopeType: "LANE",
                targetUid: "urn:oscar:lane:2",
                targetLabel: "Lane 2",
                serviceTimeUtc: "2026-11-27T08:00:00Z",
                category: "NETWORK_FIX",
                summary: "Replaced lane network patch cable.",
                author: "tech.ops",
                linkedIndicatorIds: ["ind-worsened-2"],
                verification: WORSENED_ESCALATE,
            },
            {
                annotationId: "ann-pending-3",
                scopeType: "LANE",
                targetUid: "urn:oscar:lane:3",
                targetLabel: "Lane 3",
                serviceTimeUtc: "2026-12-02T11:00:00Z",
                category: "CALIBRATION",
                summary: "Recalibrated neutron discriminator threshold.",
                author: "tech.ops",
                linkedIndicatorIds: [],
                verification: PENDING_POST_WINDOW,
            },
        ],
    };
}

describe("Post-Maintenance Before/After Verification UI (#160)", () => {
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem("language", "en");
    });

    it("renders VERIFIED_IMPROVED, WORSENED_ESCALATE, and PENDING_POST_WINDOW chips, expands Before/After delta tables, and offers Re-Open on escalation", () => {
        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <DataSourceContext.Provider value={{
                        activeViewKey: null,
                        scopedHref: (p: string) => p,
                    } as any}>
                        <SubsystemDiagnosticsConsole
                            initialData={makeDiagnosticsFixture()}
                            includeDismissed
                            canAcknowledge
                            isAdmin
                        />
                    </DataSourceContext.Provider>
                </LanguageProvider>
            </ThemeProvider>,
        );

        // Service History & Post-Maintenance Verification section displays all 3 states
        cy.get('[data-testid="service-annotations-verification-section"]').should("be.visible");

        cy.get('[data-testid="service-annotation-row-ann-improved-1"]').within(() => {
            cy.get('[data-testid="annotation-verification-chip"]')
                .should("have.attr", "data-verification-status", "VERIFIED_IMPROVED")
                .and("contain.text", "Verified Improved");

            // Expand Before vs. After 7-day metric delta table
            cy.get('[data-testid="verification-delta-toggle"]').click();
            cy.get('[data-testid="verification-delta-table"]')
                .should("be.visible")
                .and("contain.text", "Gamma Fano Ratio")
                .and("contain.text", "3.4")
                .and("contain.text", "1.12")
                .and("contain.text", "-67.1%")
                .and("contain.text", "Improved");
        });

        cy.get('[data-testid="service-annotation-row-ann-worsened-2"]').within(() => {
            cy.get('[data-testid="annotation-verification-chip"]')
                .should("have.attr", "data-verification-status", "WORSENED_ESCALATE")
                .and("contain.text", "Worsened — Escalate");

            cy.get('[data-testid="verification-escalate-callout"]')
                .should("be.visible")
                .and("contain.text", "Telemetry worsened");

            cy.get('[data-testid="verification-delta-toggle"]').click();
            cy.get('[data-testid="verification-delta-table"]')
                .should("contain.text", "RPM Offline Time")
                .and("contain.text", "+150%");

            // Click Re-Open Issue for the linked RESOLVED indicator
            cy.get('[data-testid="verification-reopen-btn"]').click();
        });

        // Acknowledge dialog opens pre-selected to Re-Open
        cy.get('[data-testid="dtc-acknowledge-dialog"]').should("be.visible");
        cy.get('[data-testid="dtc-acknowledge-dialog"]').should("contain.text", "Reopen");

        // Pending post-window chip shows elapsed / total days
        cy.get('[data-testid="service-annotation-row-ann-pending-3"]').within(() => {
            cy.get('[data-testid="annotation-verification-chip"]')
                .should("have.attr", "data-verification-status", "PENDING_POST_WINDOW")
                .and("contain.text", "3 / 7d");
        });
    });

    it("surfaces post-maintenance verification badges inside LaneLongTermHealthSection", () => {
        const trends: LaneHealthTrendsResponse = {
            schemaVersion: 1,
            laneUid: "urn:oscar:lane:1",
            laneLabel: "Lane 1",
            equipmentFamily: "RAPISCAN_RPM",
            days: 30,
            peerMode: "SITE_MEDIAN",
            laneSeries: [
                {bucketHourUtc: "2026-12-01T00:00:00Z", gammaBgMean: 120, gammaFanoRatio: 1.1},
                {bucketHourUtc: "2026-12-02T00:00:00Z", gammaBgMean: 122, gammaFanoRatio: 1.12},
            ],
            sitePeerRibbon: [
                {bucketHourUtc: "2026-12-01T00:00:00Z", p25: 110, p50: 120, p75: 130},
            ],
            faultBarcodeTicks: [],
            indicators: [],
            serviceAnnotations: [
                {
                    annotationId: "ann-improved-1",
                    scopeType: "LANE",
                    targetUid: "urn:oscar:lane:1",
                    targetLabel: "Lane 1",
                    serviceTimeUtc: "2026-11-25T10:00:00Z",
                    category: "HARDWARE_REPLACE",
                    summary: "Reseated HV cable and cleaned detector housing.",
                    author: "tech.ops",
                    verification: VERIFIED_IMPROVED,
                },
            ],
        };

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <LaneLongTermHealthSection
                        laneUid="urn:oscar:lane:1"
                        laneLabel="Lane 1"
                        initialTrends={trends}
                        defaultExpanded
                    />
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.get('[data-testid="lane-service-annotations-list"]').should("be.visible");
        cy.get('[data-testid="annotation-verification-chip"]')
            .should("have.attr", "data-verification-status", "VERIFIED_IMPROVED");
        cy.get('[data-testid="verification-delta-toggle"]').click();
        cy.get('[data-testid="verification-delta-table"]').should("contain.text", "Gamma Fano Ratio");
    });
});
