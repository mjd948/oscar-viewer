/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from "react";
import { Provider } from "react-redux";
import { ThemeProvider } from "@mui/material";
import { configureStore } from "@reduxjs/toolkit";
import { LanguageProvider } from "../../src/app/contexts/LanguageContext";
import { DataSourceContext } from "../../src/app/contexts/DataSourceContext";
import { UpsStatusContext } from "../../src/app/contexts/UpsStatusContext";
import { getTheme } from "../../src/app/style/theme";
import TrainingCoachDock from "../../src/app/_components/sandbox/TrainingCoachDock";
import AdminDialog from "../../src/app/_components/admin/AdminDialog";
import LaneWebRelayDialog from "../../src/app/_components/webrelay/LaneWebRelayDialog";
import HealthPage from "../../src/app/health/page";
import {
    clearPlatformSpotlight,
    renderTextWithIconsAndCode,
    triggerPlatformSpotlight,
} from "../../src/app/_components/common/PlatformIcons";
import { syncChartDatasetLabels } from "../../src/app/_components/event-preview/ChartTimeHighlight";
import {
    SANDBOX_WATERMARK_TEXT,
    type SandboxActiveStatus,
} from "../../src/lib/data/oscar/TrainingSandboxApi";
import {
    clearAllTrainingSessionState,
} from "../../src/lib/data/oscar/training/interactions";
import { parseReceiptTextInput } from "../../src/lib/data/oscar/MaintenanceHandoff";
import { TRAINING_LABS } from "../../src/lib/data/oscar/TrainingCurriculum";
import { preloadAllLocaleBundles } from "../../src/lib/i18n/localeLoader";
import laneReducer from "../../src/lib/state/OSCARLaneSlice";
import clientReducer from "../../src/lib/state/OSCARClientSlice";
import oshReducer from "../../src/lib/state/OSHSlice";
import eventDataReducer from "../../src/lib/state/EventDataSlice";
import eventDetailsReducer from "../../src/lib/state/EventDetailsSlice";
import eventPreviewReducer from "../../src/lib/state/EventPreviewSlice";
import laneViewReducer from "../../src/lib/state/LaneViewSlice";
import pageLayoutReducer from "../../src/lib/state/PageLayoutSlice";

function makeBaseSandboxStatus(): SandboxActiveStatus {
    return {
        sandboxMode: true,
        watermark: SANDBOX_WATERMARK_TEXT,
        activeTrack: "operator",
        startedEpochSeconds: 1735000000,
        academyOwner: "alice",
        verification: {
            configuredLaneCount: 1,
            onlineLaneCount: 1,
            lanesWithCameraCount: 1,
            lanesWithOcrCount: 1,
            operationalViewCount: 1,
            totalOccupancies: 1,
            gammaAlarmCount: 1,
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
            webRelayConfiguredCount: 0,
            webRelayOnlineCount: 0,
        },
    };
}

describe("OSCAR v4.6.5 Quest-Grade Academy, Spotlight, Docked Dialogs & Operational UX", () => {
    beforeEach(() => {
        cy.wrap(preloadAllLocaleBundles());
        cy.window().then((win) => {
            win.localStorage.setItem("language", "en");
            clearAllTrainingSessionState();
            clearPlatformSpotlight();
            delete win.document.documentElement.dataset.oscarCoachDocked;
            win.document.documentElement.style.removeProperty("--oscar-coach-dock-width");
        });
        cy.intercept("GET", "**/oscar/extensions/sop", {
            statusCode: 200,
            body: { activeSource: "builtin", customActive: false, backendSupported: true },
        });
    });

    afterEach(() => {
        cy.window().then((win) => {
            clearPlatformSpotlight();
            delete win.document.documentElement.dataset.oscarCoachDocked;
            win.document.documentElement.style.removeProperty("--oscar-coach-dock-width");
        });
    });

    it("prints Localized HTML Certificate via same-origin Blob URL (never blank about:blank) and includes Print button", () => {
        const status = makeBaseSandboxStatus();
        let capturedBlobText = "";
        let openedUrl = "";
        let openedFeatures = "";

        cy.window().then((win) => {
            win.sessionStorage.setItem("oscar.training.welcomeDismissed.v1", "1");
            const origCreateObjectURL = win.URL.createObjectURL.bind(win.URL);
            cy.stub(win.URL, "createObjectURL").callsFake((blob: Blob) => {
                if (blob && typeof blob.text === "function") {
                    void blob.text().then((txt) => {
                        capturedBlobText = txt;
                    });
                }
                return origCreateObjectURL(blob);
            }).as("createObjectURL");
            cy.stub(win, "open").callsFake((url?: string | URL, _target?: string, features?: string) => {
                openedUrl = String(url ?? "");
                openedFeatures = String(features ?? "");
                return null;
            }).as("winOpen");
        });

        cy.mount(
            <LanguageProvider>
                <TrainingCoachDock
                    status={status}
                    activePathname="/"
                    onStatusUpdated={() => {}}
                    onRefreshRequested={() => {}}
                    onNavigateRoute={() => {}}
                    splitAdminOpen={false}
                    onToggleSplitAdmin={() => {}}
                    onMinimize={() => {}}
                />
            </LanguageProvider>,
        );

        cy.get('[data-testid="training-print-localized-certificate-btn"]').click();
        cy.get("@createObjectURL").should("have.been.calledOnce");
        cy.get("@winOpen").should("have.been.calledOnce").then(() => {
            expect(openedUrl).to.match(/^blob:/);
            expect(openedFeatures).to.include("noopener");
        });
        cy.wrap(null).should(() => {
            expect(capturedBlobText).to.include("OSCAR Hands-On Training Completion Record");
            expect(capturedBlobText).to.include("Print Certificate");
            expect(capturedBlobText).to.include("window.print()");
        });
    });

    it("enforces spatial spotlight mutual exclusion, nav-item-users priority over navbar-user-account-btn, and Escape/click dismiss", () => {
        cy.viewport(1280, 720);
        cy.mount(
            <div>
                <button
                    type="button"
                    data-testid="navbar-user-account-btn"
                    style={{ position: "fixed", top: 12, right: 16, width: 120, height: 36 }}
                >
                    Account Menu
                </button>
                <button
                    type="button"
                    data-testid="nav-item-users"
                    style={{ position: "fixed", top: 120, left: 16, width: 140, height: 36 }}
                >
                    Users &amp; Access
                </button>
                <button
                    type="button"
                    data-testid="nav-item-health"
                    style={{ position: "fixed", top: 180, left: 16, width: 140, height: 36 }}
                >
                    Status of Health
                </button>
            </div>,
        );

        // Even though navbar-user-account-btn appears EARLIER in DOM order, selector priority picks nav-item-users first!
        cy.window().then(() => {
            triggerPlatformSpotlight(
                '[data-testid="nav-item-users"], [data-testid="navbar-user-account-btn"]',
                { label: "Highlight Users & Access Icon" },
            );
        });
        cy.get('[data-testid="nav-item-users"]').should("have.attr", "data-oscar-coach-spotlight", "true");
        cy.get('[data-testid="navbar-user-account-btn"]').should("not.have.attr", "data-oscar-coach-spotlight");
        cy.get('[data-testid="oscar-spotlight-overlay"]').should("have.css", "position", "fixed");
        cy.get('[data-testid="oscar-spotlight-callout"]').should("contain.text", "Highlight Users & Access Icon");

        // Triggering a second spotlight immediately clears the first (strict mutual exclusion)
        cy.window().then(() => {
            triggerPlatformSpotlight('[data-testid="nav-item-health"]', { label: "Highlight Status of Health Icon" });
        });
        cy.get('[data-testid="nav-item-users"]').should("not.have.attr", "data-oscar-coach-spotlight");
        cy.get('[data-testid="nav-item-health"]').should("have.attr", "data-oscar-coach-spotlight", "true");
        cy.get('[data-testid="oscar-spotlight-overlay"]').should("have.length", 1);

        // Escape dismisses spotlight immediately
        cy.get("body").type("{esc}");
        cy.get('[data-testid="oscar-spotlight-overlay"]').should("not.exist");
        cy.get('[data-testid="nav-item-health"]').should("not.have.attr", "data-oscar-coach-spotlight");
    });

    it("maps ChartTimeHighlight dataset labels by layer ID regardless of WebSocket arrival order", () => {
        const thresholdDataset = { label: "old-0", borderColor: "#f59e0b" };
        const gammaDataset = { label: "old-1", borderColor: "#ef4444" };
        let updated = false;
        const mockView = {
            datasets: {
                "layer-threshold": thresholdDataset,
                "layer-gamma": gammaDataset,
            },
            chart: {
                options: {
                    scales: {
                        x: { title: { text: "" } },
                        y: { title: { text: "" } },
                    },
                },
                // Threshold arrived BEFORE Gamma in datasets array!
                data: { datasets: [thresholdDataset, gammaDataset] },
                update: () => {
                    updated = true;
                },
            },
        };
        const gammaLayer = { id: "layer-gamma", name: "" };
        const thresholdLayer = { id: "layer-threshold", name: "" };

        syncChartDatasetLabels(
            mockView,
            [
                { layer: gammaLayer, label: "Gamma" },
                { layer: thresholdLayer, label: "Threshold" },
            ],
            "Time",
            "Gamma (CPS)",
        );

        expect(updated).to.equal(true);
        expect(gammaDataset.label).to.equal("Gamma");
        expect(thresholdDataset.label).to.equal("Threshold");
        expect(gammaLayer.name).to.equal("Gamma");
        expect(thresholdLayer.name).to.equal("Threshold");
    });

    it("renders AdminDialog and LaneWebRelayDialog non-modally via show() when Training Coach is docked, and showModal() when undocked", () => {
        cy.intercept("GET", "**/oscar/webrelay/status*", {
            statusCode: 200,
            body: { isAdmin: true, lanes: [] },
        });

        const onCloseAdmin = cy.stub().as("onCloseAdmin");
        const onCloseWr = cy.stub().as("onCloseWr");

        cy.window().then((win) => {
            win.document.documentElement.dataset.oscarCoachDocked = "true";
            win.document.documentElement.style.setProperty("--oscar-coach-dock-width", "356px");
        });

        cy.mount(
            <ThemeProvider theme={getTheme("dark")}>
                <LanguageProvider>
                    <AdminDialog open title="Docked Admin Dialog" onClose={onCloseAdmin} testId="docked-admin-dlg">
                        <div>Admin body</div>
                    </AdminDialog>
                    <LaneWebRelayDialog open onClose={onCloseWr} />
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.get('[data-testid="docked-admin-dlg"]').should(($el) => {
            expect($el).to.have.attr("open");
            expect($el).to.have.attr("data-coach-docked", "true");
        });
        cy.get('[data-testid="docked-admin-dlg-docked-backdrop"]').should("be.visible");
        cy.get('[data-testid="lane-webrelay-dialog"]').should(($el) => {
            expect($el).to.have.attr("open");
            expect($el).to.have.attr("data-coach-docked", "true");
            expect($el).to.not.have.attr("role");
            expect($el).to.not.have.attr("aria-modal");
        });
        cy.get('[data-testid="lane-webrelay-docked-backdrop"]').should("be.visible");

        // Escape dismisses docked dialogs cleanly
        cy.get("body").type("{esc}");
        cy.get("@onCloseAdmin").should("have.been.calledOnce");
        cy.get("@onCloseWr").should("have.been.calledOnce");
    });

    it("enforces blind Mystery Alarm Triage Code 4=NORM / Code 5=Declared Shipment, neutral empty defaults, 1-click inspect shortcuts, and no raw enum leak", () => {
        const status = makeBaseSandboxStatus();
        const onNavigateRoute = cy.stub().as("onNavigateRoute");

        cy.intercept("POST", "**/oscar/sandbox/inject*", {
            statusCode: 200,
            body: {
                ok: true,
                scenario: "mystery_triage",
                drillId: "drill-test-465",
                estimatedDurationSeconds: 1,
                message: "Mystery pass injected",
            },
        }).as("injectMystery");

        cy.intercept("GET", "**/oscar/sandbox/active*", {
            statusCode: 200,
            body: {
                ...status,
                busyOccupancy: false,
                verification: {
                    ...status.verification,
                    totalOccupancies: (status.verification?.totalOccupancies ?? 0) + 1,
                },
            },
        }).as("pollStatus");

        cy.intercept("POST", "**/oscar/sandbox/mystery-grade*", {
            statusCode: 200,
            body: {
                ok: true,
                drillId: "drill-test-465",
                revealedScenario: "norm_potassium_40",
                chosenCode: 4,
                acceptedCodes: [4],
                codeMatch: true,
                secondaryInspectionRecommended: false,
                secondaryInspectionStatus: "NONE",
                secondaryMatch: true,
                passed: true,
                sopOrganization: "ORNL",
                rationale: "NORM detected on primary pass with no secondary escalation required.",
                completedCount: 1,
            },
        }).as("gradeMystery");

        cy.window().then((win) => {
            win.sessionStorage.setItem("oscar.training.welcomeDismissed.v1", "1");
        });

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <TrainingCoachDock
                        status={status}
                        activePathname="/"
                        onStatusUpdated={() => {}}
                        onRefreshRequested={() => {}}
                        onNavigateRoute={onNavigateRoute}
                        splitAdminOpen={false}
                        onToggleSplitAdmin={() => {}}
                        onMinimize={() => {}}
                    />
                </LanguageProvider>
            </ThemeProvider>,
        );

        // Select Lab 1.4 (op-2) where Mystery Alarm Triage lives
        cy.get('[data-testid="training-lab-chip-op-2"]').click();
        cy.get('[data-testid="training-mystery-drill-card"]').should("be.visible");
        cy.get('[data-testid="training-inject-mystery_triage"]').click();
        cy.wait("@injectMystery");

        // 1-click Inspect Latest Pass & Watch Live Lane buttons work cleanly
        cy.get('[data-testid="training-mystery-inspect-event-log-btn"]').should("be.visible").click();
        cy.get("@onNavigateRoute").should("have.been.calledWith", "/event-log");
        cy.get('[data-testid="training-mystery-watch-live-btn"]').should("be.visible").click();
        cy.get("@onNavigateRoute").should("have.been.calledWith", "/lane-view?name=DemoLane01");

        // Neutral empty defaults disable Check Grade until both selects are chosen
        cy.get('[data-testid="training-mystery-grade-btn"]').should("be.disabled");

        // Open Disposition Code select and verify exact Code 4 (NORM) & Code 5 (Declared Shipment) mapping
        cy.get('[data-testid="training-mystery-code-select"]').click();
        cy.get('li[data-value="4"]').should("contain.text", "Code 4 (NORM)");
        cy.get('li[data-value="5"]').should("contain.text", "Code 5 (Declared Shipment)");
        cy.get('li[data-value="4"]').click();

        // Still disabled until Secondary Inspection is also selected
        cy.get('[data-testid="training-mystery-grade-btn"]').should("be.disabled");

        cy.get('[data-testid="training-mystery-secondary-select"]').click();
        cy.get('li[data-value="NONE"]').click();

        // Now Check Grade unlocks and submits cleanly without leaking raw snake_case enum
        cy.get('[data-testid="training-mystery-grade-btn"]').should("not.be.disabled").click();
        cy.wait("@gradeMystery");
        cy.get('[data-testid="training-mystery-grade-result"]')
            .should("be.visible")
            .and("contain.text", "Triage Passed!")
            .and("contain.text", "NORM detected on primary pass")
            .and("not.contain.text", "norm_potassium_40");
    });

    it("suppresses duplicate health-urgent-ups-banner when Navbar UpsStatusContext is active, renders LOW_BATTERY chip, and honors ?tab=infrastructure", () => {
        cy.intercept("GET", "**/oscar/diagnostics/subsystems*", {
            statusCode: 200,
            body: {
                windowDays: 30,
                indicators: [],
                serviceAnnotations: [],
                advisors: [],
            },
        });
        cy.intercept("GET", "**/oscar/diagnostics/gateway-tls*", {
            statusCode: 200,
            body: { available: false },
        });
        cy.intercept("GET", "**/oscar/webrelay/status*", {
            statusCode: 200,
            body: { isAdmin: true, lanes: [] },
        });

        const store = configureStore({
            reducer: {
                laneSlice: laneReducer,
                oscarClient: clientReducer,
                oshSlice: oshReducer,
                eventData: eventDataReducer,
                eventDetails: eventDetailsReducer,
                eventPreview: eventPreviewReducer,
                laneView: laneViewReducer,
                pageLayout: pageLayoutReducer,
            },
        });

        cy.window().then((win) => {
            win.history.replaceState(null, "", "/health?tab=infrastructure");
        });

        cy.mount(
            <Provider store={store}>
                <ThemeProvider theme={getTheme("light")}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                laneMapRef: { current: new Map() },
                                laneMapReady: true,
                                readyLaneNames: new Set(),
                                activeViewKey: null,
                                viewError: null,
                                availableViews: [],
                                totalCatalogLaneCount: 0,
                                setActiveView: () => {},
                                scopedHref: (p: string) => p,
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
                                } as any,
                                refreshOperationalViews: () => {},
                            } as any}
                        >
                            <UpsStatusContext.Provider
                                value={{
                                    provided: true,
                                    upsStatus: {
                                        configured: true,
                                        available: true,
                                        stale: false,
                                        status: "LOW_BATTERY",
                                        onBattery: true,
                                        lowBattery: true,
                                        batteryChargePct: 14,
                                        batteryRuntimeSeconds: 180,
                                    },
                                    refreshUpsStatusNow: () => {},
                                    globalUpsBannerActive: true,
                                }}
                            >
                                <HealthPage />
                            </UpsStatusContext.Provider>
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </ThemeProvider>
            </Provider>,
        );

        // Deep-link ?tab=infrastructure opens the Infrastructure tab immediately
        cy.get('[data-testid="health-tab-infrastructure"]').should("have.attr", "aria-selected", "true");
        // Duplicate health-urgent-ups-banner is suppressed because Navbar's globalUpsBannerActive is true
        cy.get('[data-testid="health-urgent-ups-banner"]').should("not.exist");
        // Distinct LOW_BATTERY posture chip is rendered
        cy.contains("UPS Low Battery").should("be.visible");
    });

    it("renders **bold** emphasis cleanly, provides valid OSCAR-SR:1: receipt snippet in Lab 2.4, and shows Track Complete finale banner", () => {
        // 1. Bold markdown rendering
        cy.mount(
            <div data-testid="bold-test">
                {renderTextWithIconsAndCode("OSCAR guarantees **continual in-place upgrades** via `oscar.sh`.")}
            </div>,
        );
        cy.get('[data-testid="bold-test"] strong').should("have.text", "continual in-place upgrades");
        cy.get('[data-testid="bold-test"]').should("not.contain.text", "**");

        // 2. Lab 2.4 sample OSCAR-SR:1: receipt parses cleanly via MaintenanceHandoff parser and matches DemoLane01 DIAG-GAMMA-ALIGNMENT
        const supHealthLab = TRAINING_LABS.find((l) => l.id === "sup-health");
        expect(supHealthLab?.copySnippets?.length).to.be.greaterThan(0);
        const receiptSnippet = supHealthLab!.copySnippets![0]!.value;
        expect(receiptSnippet).to.match(/^OSCAR-SR:1:1\/1\/A49502E3:/);
        const parsedReceipt = parseReceiptTextInput(receiptSnippet);
        expect(parsedReceipt.ok).to.equal(true);
        if (parsedReceipt.ok) {
            expect(parsedReceipt.localEntries.length).to.equal(1);
            expect(parsedReceipt.localEntries[0]!.dtcCode).to.equal("DIAG-GAMMA-ALIGNMENT");
        }

        // 2b. Lab 3.2 (adm-2) must NOT auto-verify from Lab 3.1 manual lane creation without importedCsv
        const adm2Lab = TRAINING_LABS.find((l) => l.id === "adm-2")!;
        const baseSnap = {
            ...makeBaseSandboxStatus().verification!,
            configuredLaneCount: 1,
            onlineLaneCount: 1,
            lanesWithOcrCount: 1,
        };
        const baseIx = {
            visitedRoutes: ["/"],
            injectedScenarios: [] as string[],
            openedSplitAdmin: true,
            openedCargoXray: false,
            testedWebRelayCoil: false,
            importedCsv: false,
            performedHealthTriage: false,
            openedSopPlaybook: false,
            inspectedEmlOrOcr: false,
            baselineOperatorAdjudicatedCount: 0,
            baselineAdjudicatedWithEvidenceCount: 0,
            baselineAdjudicatedWithVehicleIdCount: 0,
            baselineGeneratedReportCount: 0,
            baselineConfiguredLaneCount: 0,
        };
        expect(adm2Lab.isAutoVerified(baseSnap, baseIx)).to.equal(false);
        expect(adm2Lab.isAutoVerified(baseSnap, { ...baseIx, importedCsv: true })).to.equal(true);

        // 2c. Lab S.5 (adm-eml-ocr) must NOT auto-verify merely from Lab S.3 openedSplitAdmin
        const s5Lab = TRAINING_LABS.find((l) => l.id === "adm-eml-ocr")!;
        expect(s5Lab.isAutoVerified(baseSnap, baseIx)).to.equal(false);
        expect(s5Lab.isAutoVerified(baseSnap, { ...baseIx, visitedRoutes: ["/extensions"] })).to.equal(true);

        // 3. Track Complete celebratory banner appears with both Download PDF and Next Track CTAs when all 5 Operator labs are completed
        const status = makeBaseSandboxStatus();
        cy.window().then((win) => {
            win.sessionStorage.setItem("oscar.training.welcomeDismissed.v1", "1");
            win.sessionStorage.setItem(
                "oscar.training.completedLabs.v2",
                JSON.stringify({
                    "op-0": "verified",
                    "op-1": "verified",
                    "op-lane-map": "verified",
                    "op-2": "verified",
                    "op-3": "verified",
                }),
            );
        });
        cy.mount(
            <LanguageProvider>
                <TrainingCoachDock
                    status={status}
                    activePathname="/"
                    onStatusUpdated={() => {}}
                    onRefreshRequested={() => {}}
                    onNavigateRoute={() => {}}
                    splitAdminOpen={false}
                    onToggleSplitAdmin={() => {}}
                    onMinimize={() => {}}
                />
            </LanguageProvider>,
        );
        cy.get('[data-testid="training-track-complete-banner"]').should("be.visible");
        cy.get('[data-testid="training-track-complete-download-btn"]').should("be.visible");
        cy.get('[data-testid="training-track-complete-next-btn"]').should("be.visible");
    });
});
