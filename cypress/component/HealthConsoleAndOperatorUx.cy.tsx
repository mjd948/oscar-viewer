/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useState} from "react";
import {configureStore} from "@reduxjs/toolkit";
import {Provider} from "react-redux";
import {ThemeProvider} from "@mui/material";
import {AppRouterContext} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {LanguageProvider, useLanguage} from "../../src/app/contexts/LanguageContext";
import {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import {getTheme} from "../../src/app/style/theme";
import HealthPage from "../../src/app/health/page";
import SubsystemDiagnosticsConsole from "../../src/app/_components/health/SubsystemDiagnosticsConsole";
import IsotopeSelect, {isotopeChoices, isotopeGroups} from "../../src/app/_components/adjudication/IsotopeSelect";
import GlobalActiveAlarmBanner from "../../src/app/_components/GlobalActiveAlarmBanner";
import GlobalAlarmStreamMonitor from "../../src/app/hooks/useGlobalAlarmStreamMonitor";
import LaneStatusItem from "../../src/app/_components/dashboard/LaneStatusItem";
import CollapsedLaneExceptionStrip from "../../src/app/_components/dashboard/CollapsedLaneExceptionStrip";
import {EventPreview} from "../../src/app/_components/event-preview/EventPreview";
import ChartTimeHighlight from "../../src/app/_components/event-preview/ChartTimeHighlight";
import EventTable from "../../src/app/_components/event-table/EventTable";
import {EventTableData} from "../../src/lib/data/oscar/TableHelpers";
import eventDataReducer, {
    ALARM_BANNER_EVENT_TTL_MS,
    attachLiveAlarmEvent,
    LIVE_ALARM_EVENT_READY_LATCH_MS,
    LIVE_ALARM_MIN_LATCH_MS,
    markLiveAlarmCleared,
    pruneExpiredLiveAlarms,
    reportLiveAlarm,
    selectActiveLiveAlarms,
    selectAlarmBannerEvents,
    updateLiveAlarmEventId,
} from "../../src/lib/state/EventDataSlice";
import eventPreviewReducer, {setEventPreview} from "../../src/lib/state/EventPreviewSlice";
import eventDetailsReducer from "../../src/lib/state/EventDetailsSlice";
import laneReducer, {setLaneMap} from "../../src/lib/state/OSCARLaneSlice";
import laneViewReducer from "../../src/lib/state/LaneViewSlice";
import oscarClientReducer, {setAlarmBannerEnabled} from "../../src/lib/state/OSCARClientSlice";
import {
    ALARM_DEF,
    CONNECTION_DEF,
    GAMMA_COUNT_DEF,
    NEUTRON_COUNT_DEF,
    OCCUPANCY_PILLAR_DEF,
    TAMPER_STATUS_DEF,
} from "../../src/lib/data/Constants";
import type {
    DiagnosticIndicator,
    SubsystemDiagnosticsResponse,
} from "../../src/lib/data/oscar/SubsystemDiagnosticsApi";
import type {LaneHealthRow} from "../../src/lib/data/oscar/useLaneHealth";

function makeIndicator(overrides: Partial<DiagnosticIndicator> & {indicatorId: string; dtcCode: string; targetLabel: string}): DiagnosticIndicator {
    return {
        domain: "SENSORS",
        severity: "MAINTENANCE",
        subsystemType: "CAMERA",
        targetUid: `urn:osh:system:lane:${overrides.targetLabel.toLowerCase()}`,
        equipmentFamily: "RTSP_CAMERA",
        advisorId: "camera-ocr",
        state: "ACTIVE",
        firstSeenAt: "2026-12-01T00:00:00Z",
        lastSeenAt: "2026-12-03T01:00:00Z",
        resolvedAt: null,
        occurrenceCount: 4,
        windowDays: 7,
        observedText: `Camera optics luminance dropped on ${overrides.targetLabel}`,
        operatorImpact: "Nighttime license plate OCR accuracy may degrade.",
        possibleCauses: ["Lens fouling or IR illuminator wear"],
        recommendedChecks: ["Clean camera housing glass and verify IR LEDs"],
        referenceTags: ["CAM-OPTICS"],
        ack: null,
        sparkline: {
            timestamps: ["2026-12-01T00:00:00Z", "2026-12-02T00:00:00Z", "2026-12-03T00:00:00Z"],
            laneValues: [80, 62, 48],
            siteMedianValues: [82, 81, 83],
        },
        drilldownLinks: {
            laneView: `/lane-view?name=${overrides.targetLabel}`,
            eventLog: `/event-log?lane=${overrides.targetLabel}`,
        },
        ...overrides,
    };
}

const MATRIX_DAYS = Array.from({length: 14}, (_, i) => `2026-11-${String(i + 15).padStart(2, "0")}`);

function buildDiagnosticsPayload(indicators: DiagnosticIndicator[]): SubsystemDiagnosticsResponse {
    return {
        schemaVersion: 1,
        generatedAt: "2026-12-03T12:00:00Z",
        windowDays: 30,
        activeWeatherNotice: null,
        exceptionStrip: {
            camerasDown: 0,
            rpmsOffline: 0,
            tampersActive: 0,
            activeMaintenanceCount: indicators.filter((i) => i.state === "ACTIVE").length,
            criticalMaintenanceCount: indicators.filter((i) => i.state === "ACTIVE" && i.severity === "CRITICAL").length,
            advisoryCount: indicators.filter((i) => i.state === "ACTIVE" && i.severity === "ADVISORY").length,
            mobileWarningsCount: 0,
            hostWarningsCount: 0,
            deferredMaintenanceCount: indicators.filter((i) => i.state === "DEFERRED_MAINTENANCE").length,
            affectedSummary: [],
        },
        fleetMatrix: {
            days: MATRIX_DAYS,
            rows: [
                {
                    targetUid: "urn:osh:system:lane:lane-1",
                    label: "Lane 1",
                    domain: "SENSORS",
                    dailyStates: MATRIX_DAYS.map(() => "OK"),
                },
                {
                    targetUid: "urn:osh:system:lane:lane-2",
                    label: "Lane 2",
                    domain: "SENSORS",
                    dailyStates: MATRIX_DAYS.map((_, idx) => (idx === 13 ? "CRITICAL" : "OK")),
                },
            ],
        },
        correlatedOutageGroups: [],
        mobileUnits: [
            {
                deviceUid: "urn:osh:mobile:rs350-01",
                label: "RS350-Unit01",
                deviceModel: "RS-350",
                firmwareVersion: "v2.4.1",
                status: "OK",
                estimatedFullRuntimeMin: 480,
            },
        ],
        hostSnapshot: {
            configured: true,
            available: true,
            stale: false,
            updatedAt: "2026-12-03T11:55:00Z",
            diskUsedPct: 41.2,
            ntpMaxOffsetMs: 2.3,
            tlsCertDaysRemaining: 18,
            nvmeWearPctUsed: 8,
            nvmeAvailableSparePct: 99,
        },
        indicators,
        serviceAnnotations: [],
        advisors: [
            {advisorId: "camera-ocr", displayName: "Camera & OCR Advisor", supportedFamilies: ["RTSP_CAMERA"]},
        ],
        backfill: {
            state: "RUNNING",
            enabled: true,
            newestFirst: true,
            currentMonth: "2026-10",
            oldestArchiveMonth: "2024-01",
            newestArchiveMonth: "2026-12",
            monthsCompleted: 12,
            monthsTotal: 36,
            percentComplete: 33,
            observationsScanned: 500_000,
            rollupsWritten: 4_000,
            startedAt: "2026-12-03T10:00:00Z",
            updatedAt: "2026-12-03T11:58:00Z",
            completedAt: null,
            lastError: null,
        },
    };
}

function makeFakeHealthLane(
    laneName: string,
    opts: {online?: boolean; gammaFault?: boolean; unknown?: boolean},
) {
    const streams: any[] = [];
    const obsMap = new Map<string, any[]>();
    const addStream = (id: string, defs: string[], result: any | null) => {
        streams.push({
            properties: {
                id,
                "system@id": `rpm-${laneName}`,
                name: id,
                outputName: id,
                observedProperties: defs.map((definition) => ({definition})),
            },
        });
        obsMap.set(
            id,
            result === null
                ? []
                : [{
                    properties: {
                        "datastream@id": id,
                        result,
                        resultTime: new Date().toISOString(),
                    },
                }],
        );
    };

    if (!opts.unknown) {
        addStream(`${laneName}-conn`, [CONNECTION_DEF], {isConnected: opts.online !== false});
        addStream(`${laneName}-gamma`, [ALARM_DEF, GAMMA_COUNT_DEF], {
            alarmState: opts.gammaFault ? "Fault - Gamma High" : "Background",
        });
        addStream(`${laneName}-neutron`, [ALARM_DEF, NEUTRON_COUNT_DEF], {alarmState: "Background"});
        addStream(`${laneName}-tamper`, [TAMPER_STATUS_DEF], {tamperStatus: false});
    }

    const searchObservations = cy.stub().callsFake((filter: any) => {
        const ids = String(filter?.props?.dataStream ?? "").split(",").filter(Boolean);
        return Promise.resolve({
            nextPage: async () => ids.flatMap((id) => obsMap.get(id) ?? []),
        });
    });

    return {
        laneName,
        parentNode: {
            id: "node-local",
            name: "Local Node",
            searchObservations,
            getObservationsApi: () => ({searchObservations}),
        },
        systems: [{properties: {id: `rpm-${laneName}`, properties: {name: `RPM ${laneName}`, uid: `urn:osh:rpm:${laneName}`}}}],
        datastreams: streams,
        datasourcesRealtime: [],
    };
}

function makeAppRouterStub() {
    return {
        back: cy.stub(),
        forward: cy.stub(),
        refresh: cy.stub(),
        push: cy.stub().as("routerPush"),
        replace: cy.stub(),
        prefetch: cy.stub().resolves(),
    };
}

describe("OSCAR v4.1.0 4-Tab /health Console & Operator UX Wins", () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.localStorage.setItem("language", "en");
        window.history.replaceState(null, "", "/?view=north-gate");
    });

    it("renders 4-tab /health with single diagnostics fetch, posture strip, ?tab= URL sync preserving ?view=, clickable filter pills, lane maintenance jump, and no duplicate backfill banner", () => {
        const payload = buildDiagnosticsPayload([
            makeIndicator({
                indicatorId: "ind-crit-lane2",
                dtcCode: "DIAG-GAMMA-DIURNAL",
                targetLabel: "Lane 2",
                severity: "CRITICAL",
            }),
            makeIndicator({
                indicatorId: "ind-deferred-lane1",
                dtcCode: "DIAG-CAM-OPTICS-OCR",
                targetLabel: "Lane 1",
                severity: "MAINTENANCE",
                state: "DEFERRED_MAINTENANCE",
            }),
        ]);

        let subsystemsFetchCount = 0;
        cy.intercept("GET", "/sensorhub/oscar/diagnostics/subsystems*", (req) => {
            subsystemsFetchCount += 1;
            req.reply({statusCode: 200, body: payload});
        }).as("diagSubsystems");

        cy.intercept("GET", "/sensorhub/oscar/diagnostics/tls-status", {
            statusCode: 200,
            body: {
                available: true,
                status: "WARNING",
                daysRemaining: 18,
                notAfter: "2026-12-21T00:00:00Z",
            },
        }).as("tlsStatus");

        cy.intercept("GET", "/sensorhub/oscar/diagnostics/ups-status", {
            statusCode: 200,
            body: {
                configured: true,
                available: true,
                stale: false,
                status: "ON_BATTERY",
                onBattery: true,
                batteryChargePct: 68,
                batteryRuntimeSeconds: 1200,
                model: "APC Smart-UPS 1500",
            },
        }).as("upsStatus");

        cy.intercept("GET", "/sensorhub/oscar/webrelay/status", {
            statusCode: 200,
            body: {isAdmin: true, lanes: []},
        });

        const lane1 = makeFakeHealthLane("Lane 1", {online: true, gammaFault: false});
        const lane2 = makeFakeHealthLane("Lane 2", {online: true, gammaFault: true});
        const lane3 = makeFakeHealthLane("Lane 3", {online: false});
        const lane4 = makeFakeHealthLane("Lane 4", {unknown: true});
        const laneMap = new Map<string, any>([
            ["Lane 1", lane1],
            ["Lane 2", lane2],
            ["Lane 3", lane3],
            ["Lane 4", lane4],
        ]);

        const store = configureStore({reducer: {laneSlice: laneReducer}});
        store.dispatch(setLaneMap(new Map(Array.from(laneMap.keys(), (k) => [k, {} as any]))));

        cy.mount(
            <Provider store={store as any}>
                <ThemeProvider theme={getTheme("light")}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                laneMapRef: {current: laneMap},
                                laneMapReady: true,
                                readyLaneNames: new Set(laneMap.keys()),
                                activeViewKey: "north-gate",
                                viewError: null,
                                scopedHref: (path: string) =>
                                    path.includes("?") ? `${path}&view=north-gate` : `${path}?view=north-gate`,
                                currentSession: {
                                    username: "admin",
                                    displayName: "Admin",
                                    roles: ["admin"],
                                    primaryRole: "admin",
                                    isAdmin: true,
                                    canAdjudicate: true,
                                    isReadOnly: false,
                                    allowedViews: [],
                                    mustChangePassword: false,
                                    keepSignedIn: true,
                                    authSource: "local",
                                    rpId: "",
                                    rpIdSupported: false,
                                    passkeyUserId: "",
                                    passkeyCount: 0,
                                    idleTimeoutSeconds: 0,
                                    absoluteTimeoutSeconds: 0,
                                },
                            } as any}
                        >
                            <HealthPage/>
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </ThemeProvider>
            </Provider>,
        );

        cy.wait("@diagSubsystems");
        cy.wait("@tlsStatus");
        cy.wait("@upsStatus");

        // Urgent callouts appear above tabs (expiring TLS, UPS on battery, RUNNING backfill)
        cy.get('[data-testid="gateway-tls-expiry-banner"]').should("be.visible");
        cy.get('[data-testid="health-urgent-ups-banner"]').should("be.visible");
        cy.get('[data-testid="subsystem-health-backfill-banner"]').should("have.length", 1);

        // Compact posture strip renders all 4 summary cards
        cy.get('[data-testid="health-posture-strip"]').should("be.visible");
        cy.get('[data-testid="health-posture-issues"]')
            .should("contain.text", "1 Critical")
            .and("contain.text", "1 Maintenance")
            .and("contain.text", "1 pending");
        cy.get('[data-testid="health-posture-infrastructure"]')
            .should("contain.text", "TLS expiring (18d)")
            .and("contain.text", "UPS On Battery")
            .and("contain.text", "Archive Disk 41.2%");

        // Tab 1 (Live Lanes) is default and table has sticky/accessible headers + row headers
        cy.get('[data-testid="health-tab-live"]').should("have.attr", "aria-selected", "true");
        cy.get('[data-testid="health-tab-issues"]').should("contain.text", "Maintenance Issues (2)");
        cy.get('[data-testid="health-live-table-region"]')
            .should("have.attr", "tabindex", "0")
            .and("have.attr", "role", "region");
        cy.get('[data-testid="health-live-table-region"] thead th[scope="col"]').should("have.length", 6);
        cy.get('[data-testid="health-lane-Lane 1"] th[scope="row"]').should("contain.text", "Lane 1");

        // Clickable filter ovals filter the live lanes table cleanly with aria-pressed
        cy.get('[data-testid="health-filter-faulted"]')
            .should("have.attr", "aria-pressed", "false")
            .click()
            .should("have.attr", "aria-pressed", "true");
        cy.get('[data-testid="health-lane-Lane 2"]').should("be.visible");
        cy.get('[data-testid="health-lane-Lane 1"]').should("not.exist");

        cy.get('[data-testid="health-filter-maintenance"]').click();
        cy.get('[data-testid="health-lane-Lane 1"]').should("be.visible");
        cy.get('[data-testid="health-lane-Lane 2"]').should("be.visible");
        cy.get('[data-testid="health-lane-Lane 3"]').should("not.exist");

        // Search input filters by lane name
        cy.get('[data-testid="health-filter-all"]').click();
        cy.get('[data-testid="health-live-search"]').type("Lane 3");
        cy.get('[data-testid="health-lane-Lane 3"]').should("be.visible");
        cy.get('[data-testid="health-lane-Lane 2"]').should("not.exist");
        cy.get('[data-testid="health-live-search"]').clear();

        // Clicking Maintenance badge on Lane 2 jumps to Tab 2 pre-filtered to Lane 2 and syncs ?tab=issues preserving ?view=north-gate
        cy.get('[data-testid="health-lane-maint-Lane 2"]')
            .should("contain.text", "1 Critical")
            .click();

        cy.get('[data-testid="health-tab-issues"]').should("have.attr", "aria-selected", "true");
        cy.location("search").should("include", "tab=issues").and("include", "view=north-gate");
        cy.get('[data-testid="diagnostics-lane-filter-chip"]').should("contain.text", "Filtered to Lane 2");
        cy.get('[data-testid="dtc-card-DIAG-GAMMA-DIURNAL-Lane-2"]').should("be.visible");
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane-1"]').should("not.exist");

        // Clear lane filter -> both indicators visible
        cy.get('[data-testid="diagnostics-lane-filter-chip"] .MuiChip-deleteIcon').click();
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane-1"]').should("be.visible");

        // Tab 3 (Fleet Matrix & Mobile) via posture strip -> clicking Critical cell jumps back to Tab 2 filtered to Lane 2
        cy.get('[data-testid="health-posture-fleet"]').click();
        cy.location("search").should("include", "tab=fleet").and("include", "view=north-gate");
        cy.get('[data-testid="fleet-health-matrix"]').should("be.visible");
        cy.get('[data-testid="mobile-health-strip"]').should("be.visible");
        cy.get(`[data-testid="fleet-matrix-cell-Lane 2-${MATRIX_DAYS[13]}"]`).click();
        cy.get('[data-testid="health-tab-issues"]').should("have.attr", "aria-selected", "true");
        cy.get('[data-testid="diagnostics-lane-filter-chip"]').should("contain.text", "Filtered to Lane 2");

        // Tab 4 (Host, Power & Rules) renders Host card, UPS panel, Rules panel, and NEVER duplicates backfill banner
        cy.get('[data-testid="health-tab-infrastructure"]').click();
        cy.location("search").should("include", "tab=infrastructure").and("include", "view=north-gate");
        cy.get('[data-testid="host-hardware-health-card"]').should("be.visible");
        cy.get('[data-testid="ups-status-panel"]').should("be.visible");
        cy.get('[data-testid="diagnostics-rules-panel"]').should("be.visible");
        cy.get('[data-testid="subsystem-health-backfill-banner"]').should("have.length", 1);

        // Verify ONLY ONE /diagnostics/subsystems request occurred across all tab switches!
        cy.then(() => {
            expect(subsystemsFetchCount).to.equal(1);
        });
    });

    it("renders compact <details>/<summary> triage rows with zero headings inside <summary>, auto-groups >= 6 shared DTCs, and syncs Expand all / Collapse all aria-expanded", () => {
        const sixIndicators: DiagnosticIndicator[] = [
            makeIndicator({indicatorId: "i1", dtcCode: "DIAG-CAM-OPTICS-OCR", targetLabel: "Lane01"}),
            makeIndicator({indicatorId: "i2", dtcCode: "DIAG-CAM-OPTICS-OCR", targetLabel: "Lane02"}),
            makeIndicator({indicatorId: "i3", dtcCode: "DIAG-CAM-OPTICS-OCR", targetLabel: "Lane03"}),
            makeIndicator({indicatorId: "i4", dtcCode: "DIAG-CAM-OPTICS-OCR", targetLabel: "Lane04"}),
            makeIndicator({indicatorId: "i5", dtcCode: "DIAG-GAMMA-DIURNAL", targetLabel: "Lane01", severity: "CRITICAL"}),
            makeIndicator({indicatorId: "i6", dtcCode: "DIAG-GAMMA-DIURNAL", targetLabel: "Lane05", severity: "CRITICAL"}),
        ];

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <SubsystemDiagnosticsConsole
                        initialData={buildDiagnosticsPayload(sixIndicators)}
                        sectionMode="issues"
                        hideBackfillBanner
                        canAcknowledge
                    />
                </LanguageProvider>
            </ThemeProvider>,
        );

        // Auto-defaults to By Issue Type when >= 6 indicators share a DTC code
        cy.get('[data-testid="diagnostics-group-by-type"]').should("have.attr", "aria-pressed", "true");
        cy.get('[data-testid="dtc-group-DIAG-CAM-OPTICS-OCR"]')
            .should("be.visible")
            .and("contain.text", "4 targets");
        cy.get('[data-testid="dtc-group-DIAG-GAMMA-DIURNAL"]')
            .should("be.visible")
            .and("contain.text", "2 targets");

        // Strict modern-web-guidance check: ZERO heading tags inside ANY <summary>
        cy.get("summary").each(($summary) => {
            expect($summary.find("h1, h2, h3, h4, h5, h6").length).to.equal(0);
        });

        // > 3 visible indicators start collapsed; Expand all starts aria-expanded="false"
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane01"]').should("have.prop", "open", false);
        cy.get('[data-testid="diagnostics-toggle-expand-all"]')
            .should("have.attr", "aria-expanded", "false")
            .and("contain.text", "Expand all");

        // Opening ONE item leaves mixed state -> button STILL reads "Expand all" with aria-expanded="false"
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane01"] > summary').click();
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane01"]').should("have.prop", "open", true);
        cy.get('[data-testid="diagnostics-toggle-expand-all"]')
            .should("have.attr", "aria-expanded", "false")
            .and("contain.text", "Expand all");

        // Clicking Acknowledge button inside <summary> opens dialog WITHOUT toggling <details>
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane02"] [data-testid="dtc-acknowledge-btn"]').click();
        cy.get('[data-testid="dtc-acknowledge-dialog"]').should("be.visible");
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane02"]').should("have.prop", "open", false);
        cy.contains('[data-testid="dtc-acknowledge-dialog"] button', "Cancel").click();

        // Clicking Expand all opens every visible item -> aria-expanded="true" & "Collapse all"
        cy.get('[data-testid="diagnostics-toggle-expand-all"]').click();
        cy.get('[data-testid="diagnostics-toggle-expand-all"]')
            .should("have.attr", "aria-expanded", "true")
            .and("contain.text", "Collapse all");
        cy.get('details[data-testid^="dtc-card-"]').each(($el) => {
            expect(($el[0] as HTMLDetailsElement).open).to.equal(true);
        });

        // Switch grouping to By Lane and Flat
        cy.get('[data-testid="diagnostics-group-by-lane"]').click();
        cy.get('[data-testid="dtc-group-Lane01"]').should("be.visible").and("contain.text", "2 issues");
        cy.get('[data-testid="diagnostics-group-flat"]').click();
        cy.get('[data-testid^="dtc-group-"]').should("not.exist");
        cy.get('[data-testid="dtc-card-DIAG-CAM-OPTICS-OCR-Lane01"]').should("be.visible");
    });

    it("groups IsotopeSelect with NORM on top, preserves all 31 choices, ignores ListSubheader clicks, and enforces Unknown mutual exclusivity", () => {
        expect(isotopeChoices).to.have.length(31);
        expect(isotopeGroups.map((g) => g.id)).to.deep.equal(["norm", "medical", "industrial", "snm", "other"]);

        function IsotopeHarness() {
            const [selected, setSelected] = useState<string[]>([]);
            return (
                <div>
                    <IsotopeSelect isotopeValue={selected} onSelect={setSelected}/>
                    <div data-testid="selected-isotopes">{selected.join(",")}</div>
                </div>
            );
        }

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <IsotopeHarness/>
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.get('[data-testid="adjudication-isotope-select"]').click();

        // NORM group header appears first, followed by Potassium / Radium / Thorium
        cy.get('[role="listbox"] li').first()
            .should("have.attr", "data-testid", "isotope-group-norm")
            .and("contain.text", "NORM");
        cy.get('[data-testid="isotope-group-medical"]').should("contain.text", "Medical");
        cy.get('[data-testid="isotope-group-industrial"]').should("contain.text", "Industrial");
        cy.get('[data-testid="isotope-group-snm"]').should("contain.text", "SNM");
        cy.get('[data-testid="isotope-group-other"]').should("contain.text", "Other / Unknown");

        // Clicking a subheader does not corrupt selection
        cy.get('[data-testid="isotope-group-norm"]').click();
        cy.get('[data-testid="selected-isotopes"]').should("have.text", "");

        // Select Potassium + Technetium, then Unknown clears named isotopes
        cy.get('[data-testid="isotope-option-Potassium"]').click();
        cy.get('[data-testid="isotope-option-Technetium"]').click();
        cy.get('[data-testid="selected-isotopes"]').should("have.text", "Potassium,Technetium");

        cy.get('[data-testid="isotope-option-Unknown"]').click();
        cy.get('[data-testid="selected-isotopes"]').should("have.text", "Unknown");

        // Selecting a named isotope while Unknown is active replaces Unknown cleanly
        cy.get('[data-testid="isotope-option-Radium"]').click();
        cy.get('[data-testid="selected-isotopes"]').should("have.text", "Radium");
    });

    it("highlights Dashboard LaneStatusItem and CollapsedLaneExceptionStrip during live alarms without showing GlobalActiveAlarmBanner until a completed non-downgraded event arrives", () => {
        const store = configureStore({
            reducer: {
                eventLogSlice: eventDataReducer,
                laneViewSlice: laneViewReducer,
                oscarClientSlice: oscarClientReducer,
            },
        });
        const onNavigate = cy.stub().as("alarmNavigate");

        // Verify Redux 10s visual latch logic for live Dashboard highlights
        const t0 = 1_700_000_000_000;
        store.dispatch(reportLiveAlarm({laneName: "Lane12", channel: "gamma", timestamp: t0}));
        store.dispatch(markLiveAlarmCleared({laneName: "Lane12", timestamp: t0 + 2_000}));
        // Still latched at +5s
        store.dispatch(pruneExpiredLiveAlarms({now: t0 + 5_000}));
        expect(selectActiveLiveAlarms(store.getState() as any)).to.have.length(1);
        // Auto-clears after minimum 10s visual latch
        store.dispatch(pruneExpiredLiveAlarms({now: t0 + LIVE_ALARM_MIN_LATCH_MS}));
        expect(selectActiveLiveAlarms(store.getState() as any)).to.have.length(0);

        // Trigger active Gamma + Neutron alarm on Lane12 (in-progress, no occupancy event yet)
        store.dispatch(reportLiveAlarm({laneName: "Lane12", channel: "gamma", timestamp: t0 + 20_000}));
        store.dispatch(reportLiveAlarm({laneName: "Lane12", channel: "neutron", timestamp: t0 + 20_500}));

        const activeAlarms = selectActiveLiveAlarms(store.getState() as any);
        const sampleHealthRow: LaneHealthRow = {
            laneName: "Lane12",
            nodeName: "Local Node",
            rpm: {id: "rpm-12", label: "RPM 12", state: "online"},
            cameras: [],
            faults: {gammaHigh: "clear", gammaLow: "clear", neutronHigh: "clear", tamper: "clear"},
            occupancyState: "occupied",
            occupancyStartedAt: t0 + 20_000,
            lastUpdatedAt: t0 + 20_500,
            occupancyDuration: 500,
            extendedOccupancy: "clear",
            hasFault: false,
            hasOfflineComponent: false,
            hasUnknownTelemetry: false,
        };

        cy.mount(
            <Provider store={store as any}>
                <ThemeProvider theme={getTheme("light")}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                scopedHref: (path: string) =>
                                    path.includes("?") ? `${path}&view=north-gate` : `${path}?view=north-gate`,
                            } as any}
                        >
                            <GlobalActiveAlarmBanner onNavigate={onNavigate}/>
                            <LaneStatusItem
                                health={sampleHealthRow}
                                activeAlarm={activeAlarms[0]}
                                onSelect={() => {}}
                                onClearTamper={() => {}}
                            />
                            <CollapsedLaneExceptionStrip
                                activeLiveAlarms={activeAlarms}
                                exceptionStrip={{
                                    camerasDown: 0,
                                    rpmsOffline: 0,
                                    tampersActive: 0,
                                    activeMaintenanceCount: 0,
                                    criticalMaintenanceCount: 0,
                                    advisoryCount: 0,
                                    mobileWarningsCount: 0,
                                    hostWarningsCount: 0,
                                    affectedSummary: [],
                                }}
                                onExpand={() => {}}
                            />
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </ThemeProvider>
            </Provider>,
        );

        // Top global banner stays hidden during mid-transit (no Watch Live jump before EML / completion)
        cy.get('[data-testid="global-active-alarm-banner"]').should("not.exist");
        cy.get('[data-testid="global-alarm-open-lane-btn"]').should("not.exist");

        // Lane card still has pulsing highlight, data-alarm-active="true", and ALARM badge
        cy.get('[data-testid="lane-health-card-Lane12"]')
            .should("have.attr", "data-alarm-active", "true")
            .and("have.class", "oscar-lane-alarm-pulsing");
        cy.get('[data-testid="lane-active-alarm-badge-Lane12"]')
            .should("be.visible")
            .and("contain.text", "ALARM");

        // CollapsedLaneExceptionStrip still shows active alarming lane chip at start
        cy.get('[data-testid="exception-pill-active-alarm-Lane12"]')
            .should("be.visible")
            .and("contain.text", "ALARM: Lane12");
    });

    it("surfaces GlobalActiveAlarmBanner only after a completed non-downgraded event arrives, upgrades deep-link on eventId resolution, supports simultaneous multi-pill dismissal, overflow, and settings disable toggle", () => {
        const store = configureStore({
            reducer: {
                eventLogSlice: eventDataReducer,
                eventPreview: eventPreviewReducer,
                laneViewSlice: laneViewReducer,
                oscarClientSlice: oscarClientReducer,
            },
            middleware: (getDefaultMiddleware) => getDefaultMiddleware({serializableCheck: false}),
        });
        const t0 = 1_700_000_020_000;
        store.dispatch(reportLiveAlarm({
            laneName: "Lane 1",
            channel: "gamma",
            timestamp: t0,
        }));
        const onNavigate = cy.stub().as("eventNavigate");

        cy.mount(
            <Provider store={store as any}>
                <ThemeProvider theme={getTheme("light")}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                scopedHref: (path: string) =>
                                    path.includes("?") ? `${path}&view=north-gate` : `${path}?view=north-gate`,
                            } as any}
                        >
                            <GlobalActiveAlarmBanner onNavigate={onNavigate}/>
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </ThemeProvider>
            </Provider>,
        );

        // No banner while alarm is only in-progress
        cy.get('[data-testid="global-active-alarm-banner"]').should("not.exist");

        // Completed non-downgraded occupancy event appears as an inspectable pill
        const completedEvent = new EventTableData(
            101,
            "Lane 1",
            {
                occupancyCount: "101",
                startTime: "2026-12-04T12:00:00.000Z",
                endTime: "2026-12-04T12:00:08.000Z",
                maxGamma: 620,
                maxNeutron: 2,
                gammaAlarm: true,
                neutronAlarm: false,
                adjudicatedIds: [],
                videoPaths: [],
            },
            null as any,
            "foi-lane1",
            "Local Node",
            false,
        );

        const neutronEvent = new EventTableData(
            102,
            "Lane 4",
            {
                occupancyCount: "102",
                startTime: "2026-12-04T12:00:02.000Z",
                endTime: "2026-12-04T12:00:09.000Z",
                maxGamma: 120,
                maxNeutron: 14,
                gammaAlarm: false,
                neutronAlarm: true,
                adjudicatedIds: [],
                videoPaths: [],
            },
            "obs-neutron-4",
            "foi-lane4",
            "Local Node",
            false,
        );

        cy.then(() => {
            store.dispatch(attachLiveAlarmEvent({
                laneName: "Lane 1",
                channel: "gamma",
                eventData: completedEvent,
                eventId: null,
                nodeId: "node-local",
                timestamp: t0 + 8_000,
            }));
        });

        cy.get('[data-testid="global-active-alarm-banner"]')
            .should("be.visible")
            .and("have.attr", "role", "alert");
        cy.get('[data-testid="global-alarm-open-lane-btn"]').should("not.exist");
        cy.get('[data-testid="global-alarm-open-event-btn"]')
            .should("be.visible")
            .and("have.attr", "href", "/event-details?view=north-gate")
            .and("contain.text", "Lane 1 · Gamma");

        // Background ConSys ID resolution upgrades href to direct deep-link
        cy.then(() => {
            store.dispatch(updateLiveAlarmEventId({
                laneName: "Lane 1",
                eventLocalId: completedEvent.id,
                eventId: "obs-alarm-77",
                nodeId: "node-local",
            }));
        });

        cy.get('[data-testid="global-alarm-open-event-btn"]')
            .should("have.attr", "href", "/event-details?eventId=obs-alarm-77&nodeId=node-local&view=north-gate");

        // Simultaneous Neutron alarm on Lane 4 renders alongside Lane 1 and sorts first
        cy.then(() => {
            store.dispatch(attachLiveAlarmEvent({
                laneName: "Lane 4",
                channel: "neutron",
                eventData: neutronEvent,
                eventId: "obs-neutron-4",
                nodeId: "node-local",
                timestamp: t0 + 9_000,
            }));
        });

        cy.get('[data-testid="global-active-alarm-banner"]').should("contain.text", "2 new alarms:");
        cy.get('[data-testid="global-alarm-open-event-btn"]')
            .should("contain.text", "Lane 4 · Neutron")
            .and("have.attr", "href", "/event-details?eventId=obs-neutron-4&nodeId=node-local&view=north-gate");
        cy.get('[data-testid="global-alarm-open-event-1"]')
            .should("contain.text", "Lane 1 · Gamma")
            .and("have.attr", "href", "/event-details?eventId=obs-alarm-77&nodeId=node-local&view=north-gate");

        // Disabling the Alarm banner setting hides the banner cleanly without losing pending pills
        cy.then(() => {
            store.dispatch(setAlarmBannerEnabled(false));
        });
        cy.get('[data-testid="global-active-alarm-banner"]').should("not.exist");

        // Re-enabling restores both active pills
        cy.then(() => {
            store.dispatch(setAlarmBannerEnabled(true));
        });
        cy.get('[data-testid="global-active-alarm-banner"]').should("be.visible");

        // Dismissing only the Neutron pill leaves the Lane 1 pill clickable
        cy.get('[data-testid="global-alarm-dismiss-pill-obs-neutron-4"]').click();
        cy.get('[data-testid="global-alarm-pill-obs-neutron-4"]').should("not.exist");
        cy.get('[data-testid="global-alarm-open-event-btn"]')
            .should("contain.text", "Lane 1 · Gamma")
            .click();

        cy.get("@eventNavigate").should(
            "have.been.calledWith",
            "/event-details?eventId=obs-alarm-77&nodeId=node-local&view=north-gate",
        );
        cy.get('[data-testid="global-active-alarm-banner"]').should("not.exist");
        cy.then(() => {
            const state = store.getState() as any;
            expect(state.eventPreview.eventPreview.isOpen).to.equal(false);
            expect(state.eventPreview.eventPreview.eventData?.id).to.equal(101);
            expect(state.eventPreview.eventPreview.eventData?.occupancyObsId).to.equal("obs-alarm-77");
            expect(state.eventPreview.selectedRowId).to.equal(101);
            expect(state.eventLogSlice.selectedEvent?.id).to.equal(101);
            expect(state.eventLogSlice.selectedEvent?.occupancyObsId).to.equal("obs-alarm-77");
        });

        // Overflow (> 5 simultaneous alarms) caps visible pills at 5 and shows +N more Event Log link
        cy.then(() => {
            for (let i = 1; i <= 7; i += 1) {
                const ev = new EventTableData(
                    500 + i,
                    `Lane ${i}`,
                    {
                        occupancyCount: String(500 + i),
                        startTime: "2026-12-04T12:01:00.000Z",
                        endTime: "2026-12-04T12:01:05.000Z",
                        maxGamma: 520,
                        maxNeutron: 0,
                        gammaAlarm: true,
                        neutronAlarm: false,
                        adjudicatedIds: [],
                        videoPaths: [],
                    },
                    `obs-burst-${i}`,
                    `foi-lane${i}`,
                    "Local Node",
                    false,
                );
                store.dispatch(attachLiveAlarmEvent({
                    laneName: `Lane ${i}`,
                    channel: "gamma",
                    eventData: ev,
                    eventId: `obs-burst-${i}`,
                    nodeId: "node-local",
                    timestamp: t0 + 20_000 + i * 100,
                }));
            }
        });
        cy.get('[data-testid="global-alarm-pill-list"] > li.oscar-alarm-pill').should("have.length", 5);
        cy.get('[data-testid="global-alarm-overflow-btn"]')
            .should("be.visible")
            .and("contain.text", "+2 more in Event Log")
            .and("have.attr", "href", "/event-log?view=north-gate");
    });

    it("supports fallback navigation to /event-details with Redux event state before eventId resolves", () => {
        const store = configureStore({
            reducer: {
                eventLogSlice: eventDataReducer,
                eventPreview: eventPreviewReducer,
                laneViewSlice: laneViewReducer,
                oscarClientSlice: oscarClientReducer,
            },
            middleware: (getDefaultMiddleware) => getDefaultMiddleware({serializableCheck: false}),
        });
        const pendingIdEvent = new EventTableData(
            202,
            "Lane 1",
            {
                occupancyCount: "202",
                startTime: "2026-12-04T12:05:00.000Z",
                endTime: "2026-12-04T12:05:06.000Z",
                maxGamma: 480,
                maxNeutron: 12,
                gammaAlarm: true,
                neutronAlarm: true,
                adjudicatedIds: [],
                videoPaths: [],
            },
            null as any,
            "foi-lane1",
            "Local Node",
            false,
        );
        store.dispatch(attachLiveAlarmEvent({
            laneName: "Lane 1",
            channel: "both",
            eventData: pendingIdEvent,
            eventId: null,
            nodeId: "node-local",
            timestamp: 1_700_000_050_000,
        }));
        const onNavigate = cy.stub().as("fallbackEventNavigate");

        cy.mount(
            <Provider store={store as any}>
                <ThemeProvider theme={getTheme("light")}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                scopedHref: (path: string) =>
                                    path.includes("?") ? `${path}&view=north-gate` : `${path}?view=north-gate`,
                            } as any}
                        >
                            <GlobalActiveAlarmBanner onNavigate={onNavigate}/>
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </ThemeProvider>
            </Provider>,
        );

        cy.get('[data-testid="global-alarm-open-event-btn"]')
            .should("be.visible")
            .and("have.attr", "href", "/event-details?view=north-gate")
            .and("contain.text", "Lane 1 · Gamma & Neutron")
            .click();

        cy.get("@fallbackEventNavigate").should("have.been.calledWith", "/event-details?view=north-gate");
        cy.get('[data-testid="global-active-alarm-banner"]').should("not.exist");
        cy.then(() => {
            const state = store.getState() as any;
            expect(state.eventPreview.eventPreview.isOpen).to.equal(false);
            expect(state.eventPreview.eventPreview.eventData?.id).to.equal(202);
            expect(state.eventPreview.selectedRowId).to.equal(202);
            expect(state.eventLogSlice.selectedEvent?.id).to.equal(202);
        });
    });

    it("honors banner TTL with pause-on-interaction, suppresses EML-downgraded alarms, and fires GlobalAlarmStreamMonitor only on completed non-downgraded occupancy events", () => {
        const store = configureStore({
            reducer: {
                eventLogSlice: eventDataReducer,
                eventPreview: eventPreviewReducer,
                laneSlice: laneReducer,
                laneViewSlice: laneViewReducer,
                oscarClientSlice: oscarClientReducer,
            },
            middleware: (getDefaultMiddleware) => getDefaultMiddleware({serializableCheck: false}),
        });

        const t0 = 1_700_000_100_000;
        const firstEvent = new EventTableData(
            303,
            "Lane 1",
            {
                occupancyCount: "303",
                startTime: "2026-12-04T12:10:00.000Z",
                endTime: "2026-12-04T12:10:04.000Z",
                maxGamma: 550,
                maxNeutron: 1,
                gammaAlarm: true,
                neutronAlarm: false,
                adjudicatedIds: [],
                videoPaths: [],
            },
            "obs-first-303",
            "foi-lane1",
            "Local Node",
            false,
        );

        // 1. Live latch honors LIVE_ALARM_EVENT_READY_LATCH_MS; banner pill honors ALARM_BANNER_EVENT_TTL_MS & pauseBannerExpiry
        store.dispatch(reportLiveAlarm({laneName: "Lane 1", channel: "gamma", timestamp: t0}));
        store.dispatch(attachLiveAlarmEvent({
            laneName: "Lane 1",
            channel: "gamma",
            eventData: firstEvent,
            eventId: "obs-first-303",
            nodeId: "node-local",
            timestamp: t0 + 4_000,
        }));
        store.dispatch(markLiveAlarmCleared({laneName: "Lane 1", timestamp: t0 + 11_000}));
        expect(selectActiveLiveAlarms(store.getState() as any)).to.have.length(1);
        store.dispatch(pruneExpiredLiveAlarms({now: t0 + 4_000 + LIVE_ALARM_EVENT_READY_LATCH_MS - 1}));
        expect(selectActiveLiveAlarms(store.getState() as any)).to.have.length(1);
        store.dispatch(pruneExpiredLiveAlarms({now: t0 + 4_000 + LIVE_ALARM_EVENT_READY_LATCH_MS}));
        expect(selectActiveLiveAlarms(store.getState() as any)).to.have.length(0);
        // Banner pill remains available until ALARM_BANNER_EVENT_TTL_MS, and respects pauseBannerExpiry
        expect(selectAlarmBannerEvents(store.getState() as any)).to.have.length(1);
        store.dispatch(pruneExpiredLiveAlarms({
            now: t0 + 4_000 + ALARM_BANNER_EVENT_TTL_MS + 5_000,
            pauseBannerExpiry: true,
        }));
        expect(selectAlarmBannerEvents(store.getState() as any)).to.have.length(1);
        store.dispatch(pruneExpiredLiveAlarms({
            now: t0 + 4_000 + ALARM_BANNER_EVENT_TTL_MS,
        }));
        expect(selectAlarmBannerEvents(store.getState() as any)).to.have.length(0);

        // 2. Starting a new live alarm on the same lane clears stale live event metadata
        store.dispatch(attachLiveAlarmEvent({
            laneName: "Lane 1",
            channel: "gamma",
            eventData: firstEvent,
            eventId: "obs-first-303",
            nodeId: "node-local",
            timestamp: t0 + 30_000,
        }));
        store.dispatch(reportLiveAlarm({
            laneName: "Lane 1",
            channel: "neutron",
            timestamp: t0 + 32_000,
        }));
        const resetAlarms = selectActiveLiveAlarms(store.getState() as any);
        expect(resetAlarms).to.have.length(1);
        expect(resetAlarms[0].alarmType).to.equal("Neutron");
        expect(resetAlarms[0].clearedAt).to.equal(null);
        expect(resetAlarms[0].eventData).to.equal(null);
        expect(resetAlarms[0].eventId).to.equal(null);
        expect(resetAlarms[0].nodeId).to.equal(null);
        expect(resetAlarms[0].eventReadyAt).to.equal(null);
        // Clear before mounting GlobalAlarmStreamMonitor
        store.dispatch(markLiveAlarmCleared({laneName: "Lane 1", timestamp: t0 + 33_000}));
        store.dispatch(pruneExpiredLiveAlarms({now: t0 + 80_000}));
        expect(selectActiveLiveAlarms(store.getState() as any)).to.have.length(0);
        expect(selectAlarmBannerEvents(store.getState() as any)).to.have.length(0);

        // 3. End-to-end fixed RPM lane GlobalAlarmStreamMonitor: EML-downgraded ignored, non-downgraded creates pill + audio
        class MockRealtimeSource {
            properties: Record<string, any>;
            eventSubscriptionMap: Record<string, Array<(msg: any) => void>> = {};

            constructor(streamId: string) {
                this.properties = {resource: `/datastreams/${streamId}/observations`};
            }

            subscribe(handler: (msg: any) => void, events: string[]) {
                events.forEach((evt) => {
                    this.eventSubscriptionMap[evt] = this.eventSubscriptionMap[evt] ?? [];
                    this.eventSubscriptionMap[evt].push(handler);
                });
            }

            connect() {
                return Promise.resolve();
            }

            disconnect() {
                return Promise.resolve();
            }

            emitData(data: any) {
                Object.values(this.eventSubscriptionMap).flat().forEach((fn) => fn({values: [{data}]}));
            }
        }

        const gammaSource = new MockRealtimeSource("gamma-lane1");
        const occSource = new MockRealtimeSource("occ-lane1");
        const startTime = "2026-12-04T12:15:00.000Z";
        const endTime = "2026-12-04T12:15:05.000Z";

        cy.intercept("GET", "/sensorhub/api/observations*", {
            statusCode: 200,
            body: {
                items: [
                    {
                        id: "obs-live-901",
                        properties: {
                            "datastream@id": "occ-lane1",
                            result: {startTime, endTime},
                        },
                    },
                ],
            },
        }).as("resolveLiveAlarmObsId");

        const fixedLane = {
            laneName: "Lane 1",
            isRS350Backpack: false,
            parentNode: {
                id: "node-local",
                name: "Local Node",
                getConnectedSystemsEndpoint: () => "/sensorhub/api",
                getBasicAuthHeader: () => ({}),
            },
            systems: [{properties: {id: "sys-rpm-1", properties: {uid: "urn:osh:rpm:lane1"}}}],
            datastreams: [
                {
                    properties: {
                        id: "gamma-lane1",
                        "system@id": "sys-rpm-1",
                        observedProperties: [{definition: ALARM_DEF}, {definition: GAMMA_COUNT_DEF}],
                    },
                },
                {
                    properties: {
                        id: "occ-lane1",
                        "system@id": "sys-rpm-1",
                        observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                    },
                },
            ],
            datasourcesRealtime: [gammaSource, occSource],
            lookupSystemIdFromDataStreamId: () => "sys-rpm-1",
        } as any;

        store.dispatch(setLaneMap(new Map([["Lane 1", fixedLane]])));

        cy.mount(
            <Provider store={store as any}>
                <ThemeProvider theme={getTheme("light")}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                scopedHref: (path: string) =>
                                    path.includes("?") ? `${path}&view=north-gate` : `${path}?view=north-gate`,
                            } as any}
                        >
                            <GlobalAlarmStreamMonitor/>
                            <GlobalActiveAlarmBanner/>
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </ThemeProvider>
            </Provider>,
        );

        // Wait for GlobalAlarmStreamMonitor to subscribe to both Gamma and Occupancy realtime streams
        cy.wrap(null).should(() => {
            expect(Object.values(gammaSource.eventSubscriptionMap).flat().length).to.be.greaterThan(0);
            expect(Object.values(occSource.eventSubscriptionMap).flat().length).to.be.greaterThan(0);
        });

        // Raw mid-transit Gamma "Alarm" on fixed lane must NOT show the top banner or sound the alarm yet
        cy.then(() => {
            gammaSource.emitData({alarmState: "Alarm"});
        });
        cy.get('[data-testid="global-active-alarm-banner"]').should("not.exist");
        cy.then(() => {
            expect((store.getState() as any).eventLogSlice.triggerAlarm).to.equal(false);
            expect(selectActiveLiveAlarms(store.getState() as any)).to.have.length(1);
        });

        // EML-downgraded occupancy must NOT show the banner and must NOT sound the alarm
        cy.then(() => {
            occSource.emitData({
                occupancyCount: "900",
                startTime,
                endTime,
                maxGamma: 710,
                maxNeutron: 0,
                gammaAlarm: true,
                neutronAlarm: false,
                adjudicatedIdsCount: 1,
                adjudicatedIds: ["eml-non-threat", "code:9999"],
                videoPaths: [],
            });
        });
        cy.get('[data-testid="global-active-alarm-banner"]').should("not.exist");
        cy.then(() => {
            expect((store.getState() as any).eventLogSlice.triggerAlarm).to.equal(false);
        });

        // Completed non-downgraded alarming occupancy creates banner pill, sounds alarm, and resolves eventId deep-link
        cy.then(() => {
            occSource.emitData({
                occupancyCount: "901",
                startTime,
                endTime,
                maxGamma: 710,
                maxNeutron: 0,
                gammaAlarm: true,
                neutronAlarm: false,
                adjudicatedIdsCount: 0,
                adjudicatedIds: [],
                videoPaths: [],
            });
        });

        cy.wait("@resolveLiveAlarmObsId");
        cy.then(() => {
            expect((store.getState() as any).eventLogSlice.triggerAlarm).to.equal(true);
        });
        cy.get('[data-testid="global-alarm-open-lane-btn"]').should("not.exist");
        cy.get('[data-testid="global-alarm-open-event-btn"]')
            .should("be.visible")
            .and("contain.text", "Lane 1 · Gamma")
            .and("have.attr", "href", "/event-details?eventId=obs-live-901&nodeId=node-local&view=north-gate");
    });

    it("renders Unadjudicated Alarms title on Dashboard alarmtable, EventPreview header with lane name, and explicit Gamma/Neutron CPS Y-axis labels", () => {
        const router = makeAppRouterStub();
        const eventData = new EventTableData(
            42,
            "Lane12",
            {
                occupancyCount: "42",
                startTime: "2026-12-03T12:00:00.000Z",
                endTime: "2026-12-03T12:00:10.000Z",
                maxGamma: 512,
                maxNeutron: 14,
                gammaAlarm: true,
                neutronAlarm: true,
                adjudicatedIds: [],
                videoPaths: [],
            },
            "obs-42",
            "foi-lane12",
            "Local Node",
            false,
        );

        const store = configureStore({
            reducer: {
                eventLogSlice: eventDataReducer,
                eventPreview: eventPreviewReducer,
                eventDetails: eventDetailsReducer,
                laneSlice: laneReducer,
                oscarClientSlice: oscarClientReducer,
            },
        });
        store.dispatch(setEventPreview({isOpen: true, eventData}));

        const mockDatasource = {
            id: "ds-mock",
            subscribe: () => {},
            connect: () => Promise.resolve(),
            disconnect: () => Promise.resolve(),
        };

        const fakeLaneEntry = {
            laneName: "Lane12",
            parentNode: {
                id: "node-local",
                name: "Local Node",
                address: "localhost",
                port: 8282,
                isDefaultNode: true,
                oshPathRoot: "/sensorhub",
                bucketsEndpoint: "/buckets",
                getConnectedSystemsEndpoint: () => "/sensorhub/api",
                getBasicAuthHeader: () => ({}),
                fetchNodeControlStreams: async () => [],
            },
            systems: [{properties: {id: "sys-12"}}],
            datastreams: [
                {
                    properties: {
                        id: "occ-12",
                        "system@id": "sys-12",
                        observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                    },
                    searchObservations: async () => ({nextPage: async () => []}),
                },
            ],
            controlStreams: [],
            datasourcesRealtime: [],
            findDataStreamByObsProperty: () => undefined,
            getDatastreamsForEventDetail: async () => new Map([
                ["gamma", [mockDatasource]],
                ["neutron", [mockDatasource]],
                ["gammaTrshld", [mockDatasource]],
            ]),
        } as any;

        const laneMap = new Map<string, any>([["Lane12", fakeLaneEntry]]);

        // 1. Dashboard EventTable alarmtable header + EventPreview header
        cy.mount(
            <AppRouterContext.Provider value={router as any}>
                <Provider store={store as any}>
                    <ThemeProvider theme={getTheme("light")}>
                        <LanguageProvider>
                            <DataSourceContext.Provider
                                value={{
                                    laneMapRef: {current: laneMap},
                                    laneMapReady: true,
                                    readyLaneNames: new Set(["Lane12"]),
                                    activeViewKey: null,
                                    viewError: null,
                                    scopedHref: (p: string) => p,
                                } as any}
                            >
                                <EventTable tableMode="alarmtable" laneMap={laneMap}/>
                                <EventPreview/>
                            </DataSourceContext.Provider>
                        </LanguageProvider>
                    </ThemeProvider>
                </Provider>
            </AppRouterContext.Provider>,
        );

        cy.get('[data-testid="dashboard-alarm-table-title"]')
            .should("be.visible")
            .and("contain.text", "Unadjudicated Alarms");
        cy.get('[data-testid="dashboard-alarm-table-count"]').should("be.visible");

        cy.get('[data-testid="event-preview-header"]')
            .should("be.visible")
            .and("contain.text", "Event Preview — Lane12")
            .and("contain.text", "Occupancy ID: 42");

        // 2. ChartTimeHighlight Gamma (CPS) and Neutron (CPS) Y-axis titles (including Spanish switch)
        function ChartAxisHarness() {
            const {setLanguage} = useLanguage();
            return (
                <div>
                    <div style={{marginBottom: 24}}>
                        <button type="button" data-testid="switch-es" onClick={() => setLanguage("es")}>ES</button>
                    </div>
                    <ChartTimeHighlight
                        modeType="preview"
                        datasources={{
                            gamma: mockDatasource as any,
                            neutron: mockDatasource as any,
                            threshold: mockDatasource as any,
                        }}
                        eventData={eventData}
                        latestGB={120}
                        currentTime={null}
                    />
                </div>
            );
        }

        cy.mount(
            <LanguageProvider>
                <ChartAxisHarness/>
            </LanguageProvider>,
        );

        cy.get('canvas[data-y-axis-label="Gamma (CPS)"]')
            .should("exist")
            .and("have.attr", "aria-label", "Gamma (CPS)");
        cy.get('canvas[data-y-axis-label="Neutron (CPS)"]')
            .should("exist")
            .and("have.attr", "aria-label", "Neutron (CPS)");

        cy.get('[data-testid="switch-es"]').click();
        cy.get('canvas[data-y-axis-label="Gamma (CPS)"]')
            .should("exist")
            .and("have.attr", "aria-label", "Gamma (CPS)");
        cy.get('canvas[data-y-axis-label="Neutrones (CPS)"]')
            .should("exist")
            .and("have.attr", "aria-label", "Neutrones (CPS)");
    });
});
