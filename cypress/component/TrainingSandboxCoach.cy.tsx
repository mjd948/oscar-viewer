import React from "react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import { getTheme } from "../../src/app/style/theme";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { DataSourceContext } from "../../src/app/contexts/DataSourceContext";
import { LanguageProvider, Locale, useLanguage } from "../../src/app/contexts/LanguageContext";
import HelpDialog from "../../src/app/_components/HelpDialog";
import Navbar from "../../src/app/_components/Navbar";
import TrainingCoachDock from "../../src/app/_components/sandbox/TrainingCoachDock";
import AppReducer from "../../src/lib/state/Slice";
import OSHReducer from "../../src/lib/state/OSHSlice";
import EventDataReducer from "../../src/lib/state/EventDataSlice";
import OSCARClientReducer from "../../src/lib/state/OSCARClientSlice";
import OSCARLaneReducer from "../../src/lib/state/OSCARLaneSlice";
import EventDetailsReducer from "../../src/lib/state/EventDetailsSlice";
import EventPreviewReducer from "../../src/lib/state/EventPreviewSlice";
import LaneViewReducer from "../../src/lib/state/LaneViewSlice";
import PageLayoutReducer from "../../src/lib/state/PageLayoutSlice";
import {
    getLocalizedTrainingLab,
    OPTIONAL_TRAINING_MODULES,
    resolveEffectiveCurriculum,
    TRAINING_COACH_UI,
    TRAINING_LABS,
    TRAINING_TRACKS,
} from "../../src/lib/data/oscar/TrainingCurriculum";
import { validateSopPackCandidate } from "../../src/lib/data/oscar/DefaultSopPack";
import { OSCAR_SOP_UPDATED_EVENT } from "../../src/lib/data/oscar/RuntimeExtensionsApi";
import {
    endAcademySession,
    getOrCreateSandboxTabId,
    resetAcademySession,
    resolveSandboxLaunchTarget,
    SANDBOX_TAB_ID_STORAGE_KEY,
    SandboxActiveStatus,
    SANDBOX_WATERMARK_TEXT,
    setTrainingSandboxRuntimeActiveForTests,
} from "../../src/lib/data/oscar/TrainingSandboxApi";
import {
    getVideoGuideBySlug,
    VIDEO_GUIDE_CAPTION_LOCALES,
    VIDEO_GUIDES_CATALOG,
} from "../../src/lib/data/oscar/VideoGuidesCatalog";
import {
    CURRENT_WHATS_NEW_RELEASE_ID,
    OSCAR_LAST_SEEN_RELEASE_KEY,
    shouldShowWhatsNewBadge,
} from "../../src/lib/data/oscar/WhatsNewCatalog";
import { preloadAllLocaleBundles } from "../../src/lib/i18n/localeLoader";

describe("Hands-On Training Sandbox Coach, Curriculum & Help Launcher", () => {
    before(() => {
        cy.wrap(preloadAllLocaleBundles());
    });
    beforeEach(() => {
        window.localStorage.clear();
        window.sessionStorage.clear();
        window.localStorage.setItem("language", "en");
        setTrainingSandboxRuntimeActiveForTests(false);
    });

    it("maps all 23 curriculum labs across 4 Core + Specialty tracks with complete 11-locale copy, plain-English objectives, and valid 40-guide entries", () => {
        expect(VIDEO_GUIDES_CATALOG.length).to.equal(44);
        expect(getVideoGuideBySlug("30-zero-login-github-system-update")?.badge).to.equal("30");
        expect(getVideoGuideBySlug("31-bare-metal-autoinstall-usb-creator")?.badge).to.equal("31");
        expect(getVideoGuideBySlug("32-custom-widget-dashboards")?.badge).to.equal("32");
        expect(getVideoGuideBySlug("33-mobile-radiation-detectors")?.badge).to.equal("33");
        expect(getVideoGuideBySlug("34-start-training-sandbox-and-academy")?.badge).to.equal("34");
        expect(getVideoGuideBySlug("35-federation-hub-setup-site-connect-and-patching")?.badge).to.equal("35");
        expect(getVideoGuideBySlug("36-ups-monitoring-and-controlled-shutdown")?.badge).to.equal("36");
        expect(getVideoGuideBySlug("37-predictive-subsystem-health")?.badge).to.equal("37");
        expect(getVideoGuideBySlug("38-operator-assessment-and-bulk-oversight")?.badge).to.equal("38");
        expect(getVideoGuideBySlug("39-multi-year-operational-analytics-and-fleet-benchmarking")?.badge).to.equal("39");
        expect(getVideoGuideBySlug("40-visual-diagnostic-rule-editor-and-host-admin-console")?.badge).to.equal("40");
        const guide28 = getVideoGuideBySlug("28-hands-on-training-sandbox");
        expect(guide28).to.not.equal(undefined);
        expect(guide28?.badge).to.equal("28");
        const guide29 = getVideoGuideBySlug("29-lane-webrelay-lights-and-sound");
        expect(guide29).to.not.equal(undefined);
        expect(guide29?.badge).to.equal("29");

        expect(TRAINING_TRACKS.map((t) => t.id)).to.deep.equal([
            "operator",
            "supervisor",
            "administrator",
            "specialty",
        ]);
        expect(TRAINING_LABS.length).to.equal(23);
        expect(TRAINING_LABS.filter((l) => l.trackId === "operator").length).to.equal(5);
        expect(TRAINING_LABS.filter((l) => l.trackId === "supervisor").length).to.equal(4);
        expect(TRAINING_LABS.filter((l) => l.trackId === "administrator").length).to.equal(5);
        expect(TRAINING_LABS.filter((l) => l.trackId === "specialty").length).to.equal(9);

        const supHealth = TRAINING_LABS.find((l) => l.id === "sup-health");
        expect(supHealth, "Supervisor Lab 2.4 sup-health").to.not.equal(undefined);
        expect(supHealth?.badge).to.equal("2.4");
        expect(supHealth?.route).to.equal("/health");
        expect(supHealth?.videoGuideSlug).to.equal("37-predictive-subsystem-health");
        expect(supHealth?.screenshotFile).to.equal("62-predictive-subsystem-health-issues.png");
        for (const loc of VIDEO_GUIDE_CAPTION_LOCALES) {
            const localizedHealth = getLocalizedTrainingLab(supHealth!, loc);
            expect(localizedHealth.steps.length, `sup-health steps (${loc})`).to.be.at.least(4);
            expect(localizedHealth.keyTerms.length, `sup-health keyTerms (${loc})`).to.equal(4);
            expect(localizedHealth.commonPitfalls.length, `sup-health pitfalls (${loc})`).to.be.at.least(2);
        }

        const op1 = TRAINING_LABS.find((l) => l.id === "op-1");
        expect(op1, "Operator Lab 1.2 op-1").to.not.equal(undefined);
        for (const loc of VIDEO_GUIDE_CAPTION_LOCALES) {
            const localizedOp1 = getLocalizedTrainingLab(op1!, loc);
            expect(localizedOp1.steps.length, `op-1 steps (${loc})`).to.be.at.least(4);
        }

        const specUps = TRAINING_LABS.find((l) => l.id === "spec-ups-offline");
        expect(specUps, "Specialty Lab S.9 spec-ups-offline").to.not.equal(undefined);
        expect(specUps?.badge).to.equal("S.9");
        expect(specUps?.showSopReference).to.equal(true);

        for (const lab of TRAINING_LABS) {
            const matchedGuide = getVideoGuideBySlug(lab.videoGuideSlug);
            expect(matchedGuide, `Video guide for ${lab.id}`).to.not.equal(undefined);
            expect(lab.screenshotFile).to.match(/\.png$/);
            for (const loc of VIDEO_GUIDE_CAPTION_LOCALES) {
                const localized = getLocalizedTrainingLab(lab, loc);
                expect(localized.chipLabel.trim().length, `${lab.id} chipLabel (${loc})`).to.be.greaterThan(2);
                expect(localized.title.trim().length, `${lab.id} title (${loc})`).to.be.greaterThan(10);
                expect(localized.title, `${lab.id} title has no raw backticks (${loc})`).to.not.include("`");
                expect(localized.objectiveSummary, `${lab.id} plain-language objective (${loc})`).to.not.match(
                    /onlineLaneCount|totalOccupancies|operatorAdjudicatedCount|>=|&&|\|\||===/,
                );
                expect(localized.steps.length, `${lab.id} steps (${loc})`).to.be.at.least(3);
                expect(localized.keyTerms.length, `${lab.id} keyTerms (${loc})`).to.be.at.least(2);
                expect(localized.commonPitfalls.length, `${lab.id} commonPitfalls (${loc})`).to.be.at.least(1);
                if (loc === "el") {
                    expect(localized.title, `${lab.id} Greek title`).to.match(/[\u0370-\u03ff]/);
                }
            }
        }
    });

    it("renders accessible non-exclusive accordions, explicit media dimensions, scenario injection, and outcome auto-verification", () => {
        cy.intercept("POST", "/sensorhub/oscar/sandbox/inject", {
            statusCode: 200,
            body: { ok: true, message: "Started practice scenario 'fault_gamma_high' on DemoLane01" },
        }).as("injectScenario");

        cy.intercept("POST", "/sensorhub/oscar/sandbox/stage-track", (req) => {
            req.reply({
                statusCode: 200,
                body: {
                    sandboxMode: true,
                    watermark: SANDBOX_WATERMARK_TEXT,
                    activeTrack: req.body.track,
                    stageStatusMessage: `Staged ${req.body.track} track`,
                    verification: {
                        configuredLaneCount: req.body.track === "administrator" ? 0 : 1,
                        onlineLaneCount: req.body.track === "administrator" ? 0 : 1,
                        lanesWithCameraCount: 1,
                        lanesWithOcrCount: 1,
                        operationalViewCount: 1,
                        totalOccupancies: 2,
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
                        cargoUffEnabled: true,
                        cargoUffIndexedCount: 2,
                    },
                },
            });
        }).as("stageTrack");

        const initialStatus: SandboxActiveStatus = {
            sandboxMode: true,
            watermark: SANDBOX_WATERMARK_TEXT,
            activeTrack: "operator",
            remainingSeconds: 7100,
            ttlMinutes: 120,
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
                cargoUffEnabled: true,
                cargoUffIndexedCount: 2,
            },
        };

        const Wrapper = () => {
            const [st, setSt] = React.useState<SandboxActiveStatus>(initialStatus);
            const [splitOpen, setSplitOpen] = React.useState(false);
            return (
                <LanguageProvider>
                    <div>
                        <button type="button" data-testid="nav-item-health">
                            Health Target
                        </button>
                        <button type="button" data-testid="nav-item-dashboard">
                            Dashboard Target
                        </button>
                        <button type="button" data-testid="nav-item-report">
                            Report Target
                        </button>
                        <button type="button" data-testid="nav-item-users">
                            Users Target
                        </button>
                        <button type="button" data-testid="nav-item-extensions">
                            Extensions Target
                        </button>
                        <button type="button" data-testid="navbar-help-button">
                            Help Target
                        </button>
                        <TrainingCoachDock
                            status={st}
                            onStatusUpdated={setSt}
                            onRefreshRequested={() => {}}
                            onNavigateRoute={() => {}}
                            splitAdminOpen={splitOpen}
                            onToggleSplitAdmin={setSplitOpen}
                            onMinimize={() => {}}
                        />
                    </div>
                </LanguageProvider>
            );
        };

        cy.mount(<Wrapper />);

        // Verify brand-new session starts at 0/5 Operator Core & 0/23 overall (Bug B) with empty boot live-region announcement
        cy.get('[data-testid="training-welcome-primer"]').should("be.visible");
        cy.get('[data-testid="training-welcome-dismiss-btn"]').click();
        cy.get('[data-testid="training-welcome-primer"]').should("not.exist");
        cy.get('[data-testid="training-coach-dock"] [role="status"]').should("have.text", "");

        cy.get('[data-testid="training-track-role-scope"]').should("be.visible");
        cy.get('[data-testid="training-track-progress"]')
            .should("contain.text", "0 of 5")
            .and("contain.text", "0/23");
        cy.get('[data-testid="training-track-progress"] progress')
            .should("have.attr", "max", "5")
            .and("have.attr", "value", "0");
        cy.get('[data-testid="training-active-lab-status"]').should("contain.text", "In Progress");
        cy.get('[data-testid="coach-sandbox-session-banner"]')
            .should("be.visible")
            .and("contain.text", "Auto-shutdown in");
        cy.get('[data-testid="training-coach-pitfalls"]').should("be.visible");

        // Highlighting Dashboard icon alone does NOT verify Lab 1.1 (mastery-gated: requires real navigation)
        cy.get('[data-testid="training-spotlight-btn"]').click();
        cy.get('[data-testid="training-active-lab-status"]').should("contain.text", "In Progress");
        cy.get('[data-testid="oscar-spotlight-overlay"]').should("exist");

        // Navigating to /event-log auto-verifies Lab 1.1
        cy.window().then((win) => {
            win.dispatchEvent(new CustomEvent("oscar:training-interaction", {
                detail: { type: "route-visited", route: "/event-log" },
            }));
        });
        cy.get('[data-testid="training-active-lab-status"]').should("contain.text", "Auto-Verified");

        // Click Lab 1.2 Health & Faults (starts In Progress until trainee injects a fault/pass)
        cy.get('[data-testid="training-lab-chip-op-1"]').click();
        cy.get('[data-testid="training-active-lab-status"]').should("contain.text", "In Progress");

        // Verify zero headings inside <summary> and 4 non-exclusive <details> (Steps, Key Terms, Video, Screenshot — no name attribute)
        cy.get(".oscar-coach-accordion").should("have.length", 4).each(($details) => {
            expect($details.attr("name")).to.equal(undefined);
            expect($details.find("summary h1, summary h2, summary h3, summary h4, summary h5, summary h6").length).to.equal(0);
        });

        // Prominent < 2 min Video CTA button expands the Video accordion
        cy.get('[data-testid="training-lab-watch-video-cta"]').should("be.visible").click();
        cy.get(".oscar-coach-accordion").eq(2).should("have.attr", "open");

        // Open Key Terms & screenshot accordions simultaneously (non-exclusive)
        cy.get(".oscar-coach-accordion").eq(1).find("summary").click();
        cy.get(".oscar-coach-accordion").eq(3).find("summary").click();
        cy.get(".oscar-coach-accordion[open]").should("have.length", 4);
        cy.get('[data-testid="training-coach-key-terms"] dl dt').should("have.length.at.least", 2);

        cy.get('[data-testid="training-coach-video"]')
            .should("have.attr", "width", "1920")
            .and("have.attr", "height", "1080")
            .and("have.attr", "preload", "metadata")
            .and("have.attr", "poster", "/manual-screenshots/18-viewer-dashboard.png");
        cy.get('[data-testid="training-coach-video"] track').should("have.length", VIDEO_GUIDE_CAPTION_LOCALES.length);
        cy.get('[data-testid="training-coach-video"] track[srclang="en"]')
            .should("have.attr", "kind", "captions")
            .and("have.prop", "default", true);
        cy.get('[data-testid="training-coach-video"] track[srclang="es"]')
            .should("have.attr", "src", "/video-guides/captions/es/15-status-of-health-and-site-map.vtt");
        cy.get('[data-testid="training-coach-video"] track[srclang="fr"]')
            .should("have.attr", "src", "/video-guides/captions/fr/15-status-of-health-and-site-map.vtt");
        cy.get('[data-testid="training-coach-video"] track[srclang="el"]')
            .should("have.attr", "src", "/video-guides/captions/el/15-status-of-health-and-site-map.vtt");
        cy.get('[data-testid="training-coach-screenshot"]')
            .should("have.attr", "width", "1920")
            .and("have.attr", "height", "1080")
            .and("have.attr", "loading", "lazy");

        // Verify Lab 1.2 inline visual symbol introductions + Status of Health / Dashboard / Help spotlight buttons
        cy.get('[data-testid="training-coach-dock"]')
            .should("contain.text", "heart-pulse monitor icon")
            .and("contain.text", "four-tile grid icon");
        cy.get('[data-testid="training-coach-dock"] .oscar-inline-platform-icon[data-platform-icon="health"]')
            .should("exist");
        cy.get('[data-testid="training-coach-dock"] .oscar-inline-platform-icon[data-platform-icon="dashboard"]')
            .should("exist");

        // Inject fault + clear faults verifies Lab 1.2; spotlight Status of Health + Help buttons
        cy.get('[data-testid="training-inject-fault_gamma_high"]').click();
        cy.wait("@injectScenario");
        cy.get('[data-testid="training-inject-clear_faults"]').click();
        cy.wait("@injectScenario");
        cy.get('[data-testid="training-active-lab-status"]').should("contain.text", "Auto-Verified");
        cy.get('[data-testid="training-spotlight-btn"]')
            .should("contain.text", "Highlight Status of Health Icon")
            .click();
        cy.get('[data-testid="nav-item-health"]').should("have.attr", "data-oscar-coach-spotlight", "true");
        cy.get('[data-testid="training-spotlight-btn-dashboard"]')
            .should("contain.text", "Highlight Dashboard Icon")
            .click();
        cy.get('[data-testid="nav-item-dashboard"]').should("have.attr", "data-oscar-coach-spotlight", "true");
        cy.get('[data-testid="training-spotlight-btn-help"]')
            .should("contain.text", "Highlight Help (?) Icon")
            .click();
        cy.get('[data-testid="navbar-help-button"]').should("have.attr", "data-oscar-coach-spotlight", "true");

        // Switch to Administrator Core track (with inline confirmation), verify Lab 3.3 & Split-Pane Admin
        cy.get('[data-testid="training-track-btn-administrator"]').click();
        cy.get('[data-testid="training-track-switch-confirm"]').should("be.visible");
        cy.get('[data-testid="training-track-switch-confirm-btn"]').click();
        cy.wait("@stageTrack");
        cy.get('[data-testid="training-toggle-split-admin"]').should("contain.text", "Open Split-Pane Admin Console").click();
        cy.get('[data-testid="training-toggle-split-admin"]').should("contain.text", "Return to Viewer Page");
        cy.get('[data-testid="training-lab-chip-adm-3"]').click();
        cy.get('[data-testid="training-coach-dock"]').should("contain.text", "person-and-gear icon");
        cy.get('[data-testid="training-spotlight-btn"]')
            .should("contain.text", "Highlight Users & Access Icon")
            .click();
        cy.get('[data-testid="nav-item-users"]').should("have.attr", "data-oscar-coach-spotlight", "true");

        // Switch to Optional Specialty track (Lab S.7 Runtime Extensions & Org SOP — stages lanes cleanly from 0-lane Admin track)
        cy.get('[data-testid="training-track-btn-specialty"]').click();
        cy.wait("@stageTrack");
        cy.get('[data-testid="training-lab-chip-adm-4"]').click();
        cy.get('[data-testid="training-coach-dock"]').should("contain.text", "puzzle-piece icon");
        cy.get('[data-testid="training-spotlight-btn"]')
            .should("contain.text", "Highlight Runtime Extensions Icon")
            .click();
        cy.get('[data-testid="nav-item-extensions"]').should("have.attr", "data-oscar-coach-spotlight", "true");
    });

    it("surfaces the Training Sandbox launcher and Video Guide #28 inside Help (?)", () => {
        cy.intercept("GET", "/sensorhub/oscar/sandbox/active", {
            statusCode: 200,
            body: { sandboxMode: false },
        });
        cy.intercept("GET", "/sensorhub/oscar/sandbox/host", {
            statusCode: 200,
            body: {
                agentActive: true,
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

        cy.mount(
            <LanguageProvider>
                <HelpDialog
                    open={true}
                    onClose={() => {}}
                    activePathname="/"
                    nodes={[]}
                    stateSummary={{
                        configuredNodeCount: 1,
                        activeViewKey: null,
                        viewError: null,
                        unreadAlarmCount: 0,
                        authenticatedUserPresent: true,
                    }}
                />
            </LanguageProvider>,
        );

        cy.contains("OSCAR 4.6.9 Operator Quick Guide & Glossary").should("be.visible");
        cy.get('[data-testid="help-page-0-troubleshooting"] > summary').click();
        cy.get('[data-testid="help-page-0-troubleshooting"]').should("contain.text", "codec_name=h264");
        cy.get('[data-testid="help-page-2-troubleshooting"] > summary').click();
        cy.get('[data-testid="help-page-2-troubleshooting"]')
            .should("contain.text", "Refresh TLS")
            .and("contain.text", "Compact WSL 2 VHDX");
        cy.get('[data-testid="help-page-11-troubleshooting"] > summary').click();
        cy.get('[data-testid="help-page-11-troubleshooting"]').should("contain.text", "Intel VMD");
        cy.contains('[role="tab"]', "Manual & Video Guides").click();
        cy.get('[data-testid="help-training-sandbox-card"]').should("be.visible");
        cy.get('[data-testid="help-sandbox-launch-btn"]').should("be.visible");
        cy.get('[data-testid="help-video-track-C"] > summary').click();
        cy.get('[data-testid="help-catalog-watch-28"]').should("be.visible").click();
        cy.get('[data-testid="help-video-element"] source')
            .should("have.attr", "src", "/video-guides/videos/28-hands-on-training-sandbox.mp4");
    });

    it("supports safe Read-Only Refresher Mode on live console (:443) with orientation, auto-shutdown countdown, and 1-click :8444 launch", () => {
        let stageCalls = 0;
        cy.intercept("POST", "/sensorhub/oscar/sandbox/stage-track", (req) => {
            stageCalls += 1;
            req.reply({ statusCode: 403, body: { error: "Disabled on operational node" } });
        });

        cy.intercept("GET", "/sensorhub/oscar/sandbox/host", {
            statusCode: 200,
            body: {
                agentActive: true,
                sandboxRunning: false,
                canStopOrReset: false,
                httpsPort: 8444,
                ttlMinutes: 120,
                linuxStartCommand: "sudo bash oscar.sh sandbox start --port 8444",
                linuxStopCommand: "sudo bash oscar.sh sandbox stop",
                linuxEnableBridgeCommand: "sudo bash oscar.sh sandbox enable-ui-bridge",
                windowsStartCommand: ".\\oscar.bat sandbox start --port 8444",
                windowsStopCommand: ".\\oscar.bat sandbox stop",
                windowsEnableBridgeCommand: ".\\oscar.bat sandbox enable-ui-bridge",
            },
        }).as("getHostStopped");

        cy.intercept("POST", "/sensorhub/oscar/sandbox/host", {
            statusCode: 200,
            body: {
                agentActive: true,
                sandboxRunning: true,
                canStopOrReset: false,
                httpsPort: 8444,
                ttlMinutes: 120,
                expiresAt: new Date(Date.now() + 118 * 60_000).toISOString(),
                linuxStartCommand: "sudo bash oscar.sh sandbox start --port 8444",
                linuxStopCommand: "sudo bash oscar.sh sandbox stop",
                linuxEnableBridgeCommand: "sudo bash oscar.sh sandbox enable-ui-bridge",
                windowsStartCommand: ".\\oscar.bat sandbox start --port 8444",
                windowsStopCommand: ".\\oscar.bat sandbox stop",
                windowsEnableBridgeCommand: ".\\oscar.bat sandbox enable-ui-bridge",
                activeJob: {
                    requestId: "req-1",
                    action: "start",
                    state: "COMPLETED",
                    message: "Training Sandbox ready on port 8444.",
                },
            },
        }).as("startHostSandbox");

        cy.mount(
            <LanguageProvider>
                <TrainingCoachDock
                    status={{ sandboxMode: false }}
                    onStatusUpdated={() => {}}
                    onRefreshRequested={() => {}}
                    onNavigateRoute={() => {}}
                    splitAdminOpen={false}
                    onToggleSplitAdmin={() => {}}
                    onMinimize={() => {}}
                />
            </LanguageProvider>,
        );

        cy.wait("@getHostStopped");
        cy.get('[data-testid="coach-refresher-badge"]').should("contain.text", "READ-ONLY REFRESHER");
        cy.get('[data-testid="training-coach-restage-track"]').should("not.exist");
        cy.get('[data-testid="training-inject-fault_gamma_high"]').should("not.exist");
        cy.get('[data-testid="training-download-certificate-btn"]').should("not.exist");
        cy.get('[data-testid="coach-refresher-orientation"]')
            .should("be.visible")
            .and("contain.text", "120 minutes");

        // Switching tracks in Refresher Mode is 100% local (zero POST /stage-track calls)
        cy.get('[data-testid="training-track-btn-specialty"]').click();
        cy.get('[data-testid="training-lab-chip-adm-5"]').should("be.visible").click();
        cy.contains("Per-Lane Physical RPM Lights & Sound").should("be.visible");
        cy.then(() => {
            expect(stageCalls).to.equal(0);
        });

        // Operator can launch :8444 in 1 click, sees Open button + live countdown, and does NOT see Stop/Reset
        cy.get('[data-testid="coach-sandbox-launch-btn"]').should("be.visible").click();
        cy.wait("@startHostSandbox");
        cy.get('[data-testid="coach-sandbox-open-btn"]')
            .should("be.visible")
            .and("have.attr", "href")
            .and("include", ":8444");
        cy.get('[data-testid="coach-sandbox-host-status"]').should("contain.text", "Auto-shuts down & wipes in");
        cy.get('[data-testid="coach-sandbox-stop-btn"]').should("not.exist");
        cy.get('[data-testid="coach-sandbox-reset-btn"]').should("not.exist");
    });

    it("resolves isolated <site>-sandbox.<hub> HTTPS URL on remote tunnel hosts while keeping :8444 on LAN hosts", () => {
        const remoteTarget = resolveSandboxLaunchTarget(
            {
                httpsPort: 8444,
                remoteDomain: "hub.example.org",
                remoteSandboxUrl: "https://north-gate-sandbox.hub.example.org",
            },
            "north-gate.hub.example.org",
        );
        expect(remoteTarget.isRemoteTunnel).to.equal(true);
        expect(remoteTarget.url).to.equal("https://north-gate-sandbox.hub.example.org");
        expect(remoteTarget.badgeLabel).to.equal("north-gate-sandbox.hub.example.org");

        const lanTarget = resolveSandboxLaunchTarget(
            {
                httpsPort: 8444,
                remoteDomain: "hub.example.org",
                remoteSandboxUrl: "https://north-gate-sandbox.hub.example.org",
            },
            "portal-host.internal",
        );
        expect(lanTarget.isRemoteTunnel).to.equal(false);
        expect(lanTarget.url).to.equal("https://portal-host.internal:8444");
        expect(lanTarget.badgeLabel).to.equal(":8444");
    });

    it("auto-navigates to /event-log on NORM Code 9999 injection, polls live completion, and supports Lab 3.5 loopback WebRelay", () => {
        let activePollCount = 0;
        let injectedNeutron = false;
        cy.intercept("POST", "/sensorhub/oscar/sandbox/inject", (req) => {
            if (req.body?.scenario === "neutron_alarm") {
                injectedNeutron = true;
            }
            req.reply({
                statusCode: 200,
                body: {
                    ok: true,
                    scenario: req.body.scenario,
                    laneSlot: 1,
                    estimatedDurationSeconds: 1,
                    message:
                        req.body.scenario === "stage_webrelay_demo"
                            ? "Staged DemoLane01 with live loopback WebRelay-Quad (Primary 127.0.0.1:10180)."
                            : `Started '${req.body.scenario}'`,
                },
            });
        }).as("injectCall");

        cy.intercept("GET", "/sensorhub/oscar/sandbox/active", (req) => {
            activePollCount += 1;
            req.reply({
                statusCode: 200,
                body: {
                    sandboxMode: true,
                    watermark: SANDBOX_WATERMARK_TEXT,
                    activeTrack: "operator",
                    busyOccupancy: activePollCount < 2,
                    verification: {
                        configuredLaneCount: 1,
                        onlineLaneCount: 1,
                        lanesWithCameraCount: 1,
                        lanesWithOcrCount: 1,
                        operationalViewCount: 1,
                        totalOccupancies: activePollCount < 2 ? 1 : (injectedNeutron ? 3 : 2),
                        gammaAlarmCount: 2,
                        neutronAlarmCount: injectedNeutron ? 1 : 0,
                        emlCode9999Count: activePollCount < 2 ? 0 : 1,
                        extendedCode9998Count: 0,
                        activeFaultOrTamper: false,
                        operatorAdjudicatedCount: 0,
                        adjudicatedWithEvidenceCount: 0,
                        adjudicatedWithVehicleIdCount: 0,
                        multiPassVehicleCount: 0,
                        generatedReportCount: 0,
                        offlineMapActive: false,
                        policyPackActive: false,
                        cargoUffEnabled: true,
                        cargoUffIndexedCount: 2,
                        webRelayConfiguredCount: 1,
                        webRelayOnlineCount: 1,
                    },
                },
            });
        }).as("pollSandboxActive");

        const navigatedRoutes: string[] = [];
        const Harness = () => {
            const [route, setRoute] = React.useState<string>("/");
            const [st, setSt] = React.useState<SandboxActiveStatus>({
                sandboxMode: true,
                watermark: SANDBOX_WATERMARK_TEXT,
                activeTrack: "operator",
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
                    cargoUffEnabled: true,
                    cargoUffIndexedCount: 2,
                    webRelayConfiguredCount: 0,
                    webRelayOnlineCount: 0,
                },
            });
            return (
                <LanguageProvider>
                    <div>
                        <div data-testid="current-route-readout">{route}</div>
                        <TrainingCoachDock
                            status={st}
                            activePathname={route}
                            onStatusUpdated={setSt}
                            onRefreshRequested={() => {}}
                            onNavigateRoute={(r) => {
                                navigatedRoutes.push(r);
                                setRoute(r);
                            }}
                            splitAdminOpen={false}
                            onToggleSplitAdmin={() => {}}
                            onMinimize={() => {}}
                        />
                    </div>
                </LanguageProvider>
            );
        };

        cy.mount(<Harness />);
        // Selecting Lab 1.3 while on "/" automatically navigates to "/event-log"
        cy.get('[data-testid="training-lab-chip-op-3"]').click();
        cy.get('[data-testid="current-route-readout"]').should("have.text", "/event-log");

        // Injecting norm_eml alone shows Code 9999 completion but keeps Lab 1.5 In Progress until Neutron is also injected
        cy.get('[data-testid="training-inject-norm_eml"]').click();
        cy.wait("@injectCall");
        cy.contains("Simulating ~4s balanced 4-panel NORM cargo transit").should("be.visible");
        cy.contains("Code 9999: EML Non-Threat", { timeout: 6000 }).should("be.visible");
        cy.get('[data-testid="training-active-lab-status"]').should("contain.text", "In Progress");

        // Now inject Neutron Alarm -> Lab 1.5 Auto-Verifies
        cy.get('[data-testid="training-inject-neutron_alarm"]').click();
        cy.wait("@injectCall");
        cy.contains("Neutron Alarm recorded", { timeout: 6000 }).should("be.visible");
        cy.get('[data-testid="training-active-lab-status"]').should("contain.text", "Auto-Verified");
    });

    it("renders fully localized labs, role scope, key terms, and Lab 3.9 Release Channels in non-English locales (Greek)", () => {
        window.localStorage.setItem("language", "el");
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

        cy.mount(
            <LanguageProvider>
                <TrainingCoachDock
                    status={{ sandboxMode: false }}
                    onStatusUpdated={() => {}}
                    onRefreshRequested={() => {}}
                    onNavigateRoute={() => {}}
                    splitAdminOpen={false}
                    onToggleSplitAdmin={() => {}}
                    onMinimize={() => {}}
                />
            </LanguageProvider>,
        );

        cy.get('[data-testid="training-coach-dock"]')
            .should("contain.text", "Βασικές αρχές OSCAR")
            .and("contain.text", "Επόμενη (1.2)");
        cy.get('[data-testid="training-track-role-scope"]').should("contain.text", "Θεατής");
        cy.get('[data-testid="training-coach-key-terms"] > summary').click();
        cy.get('[data-testid="training-coach-key-terms"]').should("contain.text", "Διέλευση");

        // Switch to Administrator Track and open Lab 3.9 (Updates & Release Channels)
        cy.get('[data-testid="training-track-btn-administrator"]').click();
        cy.get('[data-testid="training-lab-chip-adm-lifecycle"]').click();
        cy.get('[data-testid="training-coach-dock"]')
            .should("contain.text", "Ενημερώσεις χωρίς σύνδεση GitHub")
            .and("contain.text", "PARQUET_PRIMARY");
    });

    it("allows extending the active sandbox timer by +2h from inside TrainingCoachDock and refreshes countdown", () => {
        const nowSec = Math.floor(Date.now() / 1000);
        const initialStatus: SandboxActiveStatus = {
            sandboxMode: true,
            activeTrack: "operator",
            startedEpochSeconds: nowSec - 3600,
            expiresEpochSeconds: nowSec + 3600,
            remainingSeconds: 3600,
            ttlMinutes: 120,
            canExtend: true,
        };
        const extendedStatus: SandboxActiveStatus = {
            ...initialStatus,
            expiresEpochSeconds: nowSec + 10800,
            remainingSeconds: 10800,
            ttlMinutes: 240,
        };

        cy.intercept("POST", "/sensorhub/oscar/sandbox/host", (req) => {
            expect(req.body.action).to.equal("extend");
            expect(req.body.extendMinutes).to.equal(120);
            req.reply({
                statusCode: 200,
                body: {
                    agentActive: true,
                    sandboxRunning: true,
                    httpsPort: 8444,
                    ttlMinutes: 240,
                    expiresEpochSeconds: extendedStatus.expiresEpochSeconds,
                    activeJob: {
                        requestId: "ext-1",
                        action: "extend",
                        state: "COMPLETED",
                        message: "Extended Training Sandbox session by +120 min (3h 0m remaining).",
                    },
                },
            });
        }).as("extendSandbox");

        cy.intercept("GET", "/sensorhub/oscar/sandbox/active", {
            statusCode: 200,
            body: extendedStatus,
        }).as("refreshActive");

        const Harness = () => {
            const [st, setSt] = React.useState<SandboxActiveStatus>(initialStatus);
            return (
                <LanguageProvider>
                    <TrainingCoachDock
                        status={st}
                        onStatusUpdated={setSt}
                        onRefreshRequested={() => {}}
                        onNavigateRoute={() => {}}
                        splitAdminOpen={false}
                        onToggleSplitAdmin={() => {}}
                        onMinimize={() => {}}
                    />
                </LanguageProvider>
            );
        };

        cy.mount(<Harness />);
        cy.get('[data-testid="coach-sandbox-session-banner"]').should("contain.text", "1h");
        cy.get('[data-testid="training-sandbox-extend-btn"]').should("be.visible").click();
        cy.wait("@extendSandbox");
        cy.wait("@refreshActive");
        cy.get('[data-testid="coach-sandbox-session-banner"]').should("contain.text", "3h");
    });

    it("renders post-upgrade What's New tab in HelpDialog with direct help-section links, inline video #34, and seen persistence", () => {
        expect(shouldShowWhatsNewBadge()).to.equal(true);
        const onViewed = cy.stub().as("onWhatsNewViewed");

        cy.mount(
            <LanguageProvider>
                <HelpDialog
                    open
                    onClose={() => {}}
                    initialTab={4}
                    whatsNewUnread
                    onWhatsNewViewed={onViewed}
                />
            </LanguageProvider>,
        );

        expect(CURRENT_WHATS_NEW_RELEASE_ID).to.equal("4.6.9");
        cy.get('[data-testid="help-whats-new-panel"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.6.9"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.6.8"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.6.7"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.6.6"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.6.5"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.6.4"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.6.3"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.5.24"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.5.23"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.5.22"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.5.21"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.5.19"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.5.18"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.5.17"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.5.16"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.5.12"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.5.10"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.5.7"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.5.5"]').should("be.visible");
        cy.get('[data-testid="whats-new-release-4.3.3"]')
            .should("be.visible")
            .and("contain.text", "Adaptive Live Video Quality")
            .and("contain.text", "Buffering live video…")
            .and("contain.text", "Narrow Mobile Top-Bar Language Button");
        cy.get('[data-testid="whats-new-item-adaptive-hls-video-quality-and-buffering"]')
            .should("contain.text", "Auto / High / Low")
            .and("contain.text", "/lane-view");
        cy.get('[data-testid="whats-new-item-mobile-language-selector-and-map-popups"]')
            .should("contain.text", "View Lane / View Event")
            .and("contain.text", "11 languages");
        cy.get('[data-testid="whats-new-watch-adaptive-hls-video-quality-and-buffering"]').should("contain.text", "#11");
        cy.get('[data-testid="whats-new-watch-mobile-language-selector-and-map-popups"]').should("contain.text", "#08");
        cy.get('[data-testid="whats-new-release-4.3.0"]')
            .should("be.visible")
            .and("contain.text", "Multi-Tenant OSCAR Academy")
            .and("contain.text", "Shared Sandbox Session Presence")
            .and("contain.text", "Desktop Tab Overflow Menus");
        cy.get('[data-testid="whats-new-release-4.2.0"]')
            .should("be.visible")
            .and("contain.text", "Ramen")
            .and("contain.text", "Multi-Year Operational Analytics")
            .and("contain.text", "Zero-SSH Host Administration");
        cy.get('[data-testid="whats-new-item-operator-assessment-oversight"]')
            .should("contain.text", "OPERATOR_ASSESSMENT")
            .and("contain.text", "/national-view")
            .and("contain.text", "/users");
        cy.get('[data-testid="whats-new-item-multi-year-operational-analytics"]')
            .should("contain.text", "OPERATIONAL_ANALYTICS")
            .and("contain.text", "sub-50 ms")
            .and("contain.text", "/dashboards");
        cy.get('[data-testid="whats-new-item-post-maintenance-verification"]')
            .should("contain.text", "Post-Maintenance Before/After Verification")
            .and("contain.text", "SUBSYSTEM_HEALTH");
        cy.get('[data-testid="whats-new-item-cross-site-fleet-benchmarking"]')
            .should("contain.text", "oscar-fleet-health-export-*.json")
            .and("contain.text", "/national-view");
        cy.get('[data-testid="whats-new-item-visual-20-rule-threshold-editor"]')
            .should("contain.text", "activeRuleCatalog")
            .and("contain.text", "/extensions?tab=diagnostics");
        cy.get('[data-testid="whats-new-item-zero-ssh-host-admin-console"]')
            .should("contain.text", "Zero-SSH Host Administration Console")
            .and("contain.text", "/health?tab=infrastructure");
        cy.get('[data-testid="whats-new-watch-operator-assessment-oversight"]').should("contain.text", "#38");
        cy.get('[data-testid="whats-new-watch-multi-year-operational-analytics"]').should("contain.text", "#39");
        cy.get('[data-testid="whats-new-watch-post-maintenance-verification"]').should("contain.text", "#37");
        cy.get('[data-testid="whats-new-watch-cross-site-fleet-benchmarking"]').should("contain.text", "#39");
        cy.get('[data-testid="whats-new-watch-visual-20-rule-threshold-editor"]').should("contain.text", "#40");
        cy.get('[data-testid="whats-new-watch-zero-ssh-host-admin-console"]').should("contain.text", "#40");
        cy.get('[data-testid="whats-new-release-4.1.3"]')
            .should("be.visible")
            .and("contain.text", "Beignet")
            .and("contain.text", "Seasonal & Year-over-Year Analysis")
            .and("contain.text", "Two-Phase Active Alarm Banner");
        cy.get('[data-testid="whats-new-item-seasonal-yoy-analysis-rule-20"]')
            .should("contain.text", "Rule #20")
            .and("contain.text", "DIAG-GAMMA-SEASONAL")
            .and("contain.text", "/lane-view");
        cy.get('[data-testid="whats-new-item-two-phase-global-alarm-banner"]')
            .should("contain.text", "Watch Live")
            .and("contain.text", "Inspect Alarm")
            .and("contain.text", "/event-details");
        cy.get('[data-testid="whats-new-release-4.1.2"]')
            .should("be.visible")
            .and("contain.text", "Beignet")
            .and("contain.text", "Predictive Maintenance Extensions");
        cy.get('[data-testid="whats-new-item-diagnostics-runtime-extension"]')
            .should("contain.text", "Runtime Extension Domain #8")
            .and("contain.text", "/extensions?tab=diagnostics");
        cy.get('[data-testid="whats-new-release-4.1.1"]')
            .should("be.visible")
            .and("contain.text", "Beignet")
            .and("contain.text", "Predictive Subsystem Health");
        cy.get('[data-testid="whats-new-item-bulk-maintenance-triage-and-4lang-diagnostics"]')
            .should("contain.text", "Bulk Multi-Select Maintenance Triage")
            .and("contain.text", "Lab 2.6");
        cy.get('[data-testid="whats-new-item-predictive-subsystem-health"]')
            .should("contain.text", "19 built-in");
        cy.get('[data-testid="whats-new-item-collapsed-dashboard-exception-strip"]')
            .should("contain.text", "Collapsed Dashboard Exception Strip");
        cy.get('[data-testid="whats-new-item-subsystem-health-report-and-fleet-export"]')
            .should("contain.text", "SUBSYSTEM_HEALTH");
        cy.get('[data-testid="whats-new-release-4.0.4"]').should("contain.text", "Beignet");
        cy.get('[data-testid="whats-new-item-training-sandbox-extend-and-video-34"]')
            .should("contain.text", "Extend +2h");
        cy.get("@onWhatsNewViewed").should("have.been.called");
        cy.wrap(null).then(() => {
            expect(window.localStorage.getItem(OSCAR_LAST_SEEN_RELEASE_KEY)).to.equal(CURRENT_WHATS_NEW_RELEASE_ID);
            expect(shouldShowWhatsNewBadge()).to.equal(false);
        });

        // Clicking Watch #38 on a v4.2.0 What's New card opens the inline player with all localized caption tracks
        cy.get('[data-testid="whats-new-watch-operator-assessment-oversight"]').click();
        cy.get('[data-testid="help-inline-video-player"]').should("be.visible").and("contain.text", "#38");
        cy.get('[data-testid="help-video-element"] source')
            .should("have.attr", "src", "/video-guides/videos/38-operator-assessment-and-bulk-oversight.mp4");
        cy.get('[data-testid="help-video-element"] track').should("have.length", VIDEO_GUIDE_CAPTION_LOCALES.length);

        // Clicking Watch #34 opens the inline player directly inside HelpDialog
        cy.get('[data-testid="whats-new-watch-training-sandbox-extend-and-video-34"]').click();
        cy.get('[data-testid="help-inline-video-player"]').should("be.visible").and("contain.text", "#34");

        // Clicking Open Training & Manual Tab switches directly to the updated Manual & Video Guides tab
        cy.get('[data-testid="whats-new-help-tab-training-sandbox-extend-and-video-34"]').click();
        cy.get('[data-testid="help-training-sandbox-card"]').should("be.visible");
    });

    it("surfaces v4.2.0 Ramen reports, Bulk Triage & 4-language diagnostics Help copy, and 4-locale glossary + What's New in HelpDialog", () => {
        const HelpLocaleHarness = () => {
            const { setLanguage } = useLanguage();
            return (
                <div>
                    {(["en", "es", "fr", "el"] as Locale[]).map((loc) => (
                        <button
                            key={loc}
                            type="button"
                            data-testid={`set-v411-help-locale-${loc}`}
                            onClick={() => setLanguage(loc)}
                        >
                            {loc}
                        </button>
                    ))}
                    <HelpDialog open onClose={() => {}} activePathname="/health" skipBrowserDownload />
                </div>
            );
        };

        cy.mount(
            <LanguageProvider>
                <HelpLocaleHarness />
            </LanguageProvider>,
        );

        cy.contains("OSCAR 4.6.9 Operator Quick Guide & Glossary").should("be.visible");
        cy.contains("Bulk Triage toolbar").should("be.visible");
        cy.contains("technical code footer chip").should("be.visible");
        cy.contains("/extensions?tab=diagnostics").should("be.visible");
        cy.contains("/health?tab=infrastructure").should("be.visible");

        cy.get('[role="tab"]').eq(1).click();
        cy.contains("SUBSYSTEM_HEALTH").should("be.visible");
        cy.contains("OPERATIONAL_ANALYTICS").should("be.visible");
        cy.contains("OPERATOR_ASSESSMENT").should("be.visible");

        cy.get('[role="tab"]').eq(2).click();
        cy.contains("Long-Term Status of Health (Predictive Subsystem Health)").should("be.visible");
        cy.contains("Maintenance Indicators (20 Built-In) & Smart Re-Arming").should("be.visible");
        cy.contains("Assessment Rules & Advisors (/health)").should("be.visible");
        cy.contains("Historical Rollup Backfill (/health)").should("be.visible");
        cy.contains("Fleet Reliability Export (/health, Administrators)").should("be.visible");
        cy.contains("Operator Assessment & Multi-Port Oversight").should("be.visible");
        cy.contains("Multi-Year Operational Analytics & Uptime SLAs").should("be.visible");
        cy.contains("Post-Maintenance Before/After Verification").should("be.visible");
        cy.contains("Cross-Site Equipment & Firmware Reliability Benchmarking").should("be.visible");
        cy.contains("Visual 20-Rule Predictive Maintenance Threshold Editor").should("be.visible");
        cy.contains("Zero-SSH Host Administration Console").should("be.visible");
        cy.contains("Adaptive Live Video Quality").should("be.visible");
        cy.get('[data-testid="help-glossary-37-guide-11"]').should("be.visible");

        cy.get('[data-testid="set-v411-help-locale-es"]').click({ force: true });
        cy.contains("Guía rápida y glosario del operador de OSCAR 4.6.9").should("be.visible");
        cy.contains("Indicadores de mantenimiento (20 integrados) y reactivación inteligente").should("be.visible");
        cy.contains("Consola de administración del host sin SSH").should("be.visible");
        cy.contains("Calidad adaptativa de vídeo en directo").should("be.visible");
        cy.get('[data-testid="help-tab-whats-new"]').click();
        cy.get('[data-testid="whats-new-release-4.3.3"]')
            .should("contain.text", "Calidad adaptativa de vídeo en directo")
            .and("contain.text", "Almacenando en búfer el vídeo en directo…");
        cy.get('[data-testid="whats-new-release-4.3.0"]')
            .should("contain.text", "OSCAR Academy")
            .and("contain.text", "menús de desbordamiento");
        cy.get('[data-testid="whats-new-release-4.2.0"]')
            .should("contain.text", "Ramen")
            .and("contain.text", "Analítica operativa multianual")
            .and("contain.text", "Consola de administración del host sin SSH");
        cy.get('[data-testid="whats-new-release-4.1.3"]')
            .should("contain.text", "Análisis estacional e interanual")
            .and("contain.text", "Inspeccionar alarma");
        cy.get('[role="tab"]').eq(0).click();
        cy.contains("Triaje masivo").should("be.visible");

        cy.get('[data-testid="set-v411-help-locale-fr"]').click({ force: true });
        cy.contains("Guide rapide opérateur et glossaire OSCAR 4.6.9").should("be.visible");
        cy.contains("Tri groupé").should("be.visible");
        cy.get('[data-testid="help-tab-whats-new"]').click();
        cy.get('[data-testid="whats-new-release-4.3.3"]')
            .should("contain.text", "Qualité vidéo adaptative en direct")
            .and("contain.text", "Mise en mémoire tampon de la vidéo en direct…");
        cy.get('[data-testid="whats-new-release-4.3.0"]')
            .should("contain.text", "OSCAR Academy")
            .and("contain.text", "débordement d’onglets");
        cy.get('[data-testid="whats-new-release-4.2.0"]')
            .should("contain.text", "Ramen")
            .and("contain.text", "Analyse opérationnelle pluriannuelle")
            .and("contain.text", "Console d’administration hôte sans SSH");
        cy.get('[data-testid="whats-new-release-4.1.3"]')
            .should("contain.text", "Analyse saisonnière et interannuelle")
            .and("contain.text", "Inspecter l'alarme");
        cy.get('[role="tab"]').eq(2).click();
        cy.contains("Indicateurs de maintenance (20 intégrés) et réarmement intelligent").should("be.visible");
        cy.contains("Console d’administration hôte sans SSH").should("be.visible");
        cy.contains("Qualité vidéo adaptative en direct").should("be.visible");

        cy.get('[data-testid="set-v411-help-locale-el"]').click({ force: true });
        cy.contains("Γρήγορος οδηγός χειριστή & γλωσσάριο OSCAR 4.6.9").should("be.visible");
        cy.contains("Δείκτες συντήρησης (20 ενσωματωμένοι) & έξυπνη επανενεργοποίηση").should("be.visible");
        cy.contains("Κονσόλα διαχείρισης κεντρικού υπολογιστή χωρίς SSH").should("be.visible");
        cy.contains("Προσαρμοστική ποιότητα ζωντανού βίντεο").should("be.visible");
        cy.get('[data-testid="help-tab-whats-new"]').click();
        cy.get('[data-testid="whats-new-release-4.3.3"]')
            .should("contain.text", "Προσαρμοστική ποιότητα ζωντανού βίντεο")
            .and("contain.text", "Φόρτωση ζωντανού βίντεο στην προσωρινή μνήμη…");
        cy.get('[data-testid="whats-new-release-4.3.0"]')
            .should("contain.text", "OSCAR Academy")
            .and("contain.text", "υπερχείλισης καρτελών");
        cy.get('[data-testid="whats-new-release-4.2.0"]')
            .should("contain.text", "Ramen")
            .and("contain.text", "Πολυετής λειτουργική ανάλυση")
            .and("contain.text", "Κονσόλα διαχείρισης κεντρικού υπολογιστή χωρίς SSH");
        cy.get('[data-testid="whats-new-release-4.1.3"]')
            .should("contain.text", "Εποχική & Ετήσια Ανάλυση")
            .and("contain.text", "Επιθεώρηση συναγερμού");
        cy.get('[role="tab"]').eq(0).click();
        cy.contains("Μαζικής διαλογής").should("be.visible");
    });

    it("renders Supervisor Lab 2.6 (sup-health) Predictive Subsystem Health & Bulk Maintenance Triage with 4-locale copy, video #37, and screenshot #62", () => {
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

        const SupHealthHarness = () => {
            const { setLanguage } = useLanguage();
            return (
                <div>
                    {(["en", "es", "fr", "el"] as Locale[]).map((loc) => (
                        <button
                            key={loc}
                            type="button"
                            data-testid={`set-sup-health-locale-${loc}`}
                            onClick={() => setLanguage(loc)}
                        >
                            {loc}
                        </button>
                    ))}
                    <TrainingCoachDock
                        status={{ sandboxMode: false }}
                        onStatusUpdated={() => {}}
                        onRefreshRequested={() => {}}
                        onNavigateRoute={() => {}}
                        splitAdminOpen={false}
                        onToggleSplitAdmin={() => {}}
                        onMinimize={() => {}}
                    />
                </div>
            );
        };

        cy.mount(
            <LanguageProvider>
                <SupHealthHarness />
            </LanguageProvider>,
        );

        cy.get('[data-testid="training-track-btn-supervisor"]').click();
        cy.get('[data-testid="training-track-progress"] progress').should("have.attr", "max", "4");
        cy.get('[data-testid="training-lab-chip-sup-health"]').should("be.visible").click();
        cy.get('[data-testid="training-coach-dock"]')
            .should("contain.text", "Predictive Subsystem Health, Bulk Maintenance Triage & Fleet Diagnostics")
            .and("contain.text", "Bulk Triage toolbar")
            .and("contain.text", "Fleet Reliability Export");

        // Bug C: Verify all 6 spotlight buttons render distinct localized labels (no duplicate Highlight Status of Health Icon)
        cy.get('[data-testid="training-spotlight-btn"]').should("contain.text", "Highlight Status of Health Icon");
        cy.get('[data-testid="training-spotlight-btn-health-posture-issues"]').should(
            "contain.text",
            "Highlight Maintenance Issues Tab",
        );
        cy.get('[data-testid="training-spotlight-btn-health-posture-fleet"]').should(
            "contain.text",
            "Highlight Fleet & Mobile Tab",
        );
        cy.get('[data-testid="training-spotlight-btn-health-posture-infrastructure"]').should(
            "contain.text",
            "Highlight Host, Power & Rules Tab",
        );
        cy.get('[data-testid="training-spotlight-btn-national"]').should("contain.text", "Highlight National Icon");
        cy.get('[data-testid="training-spotlight-btn-help"]').should("contain.text", "Highlight Help (?) Icon");

        cy.get('[data-testid="training-coach-key-terms"] > summary').click();
        cy.get('[data-testid="training-coach-key-terms"]')
            .should("contain.text", "Predictive Subsystem Health")
            .and("contain.text", "Bulk Maintenance Triage")
            .and("contain.text", "Defer to Maintenance")
            .and("contain.text", "Fleet Health Matrix");

        cy.get(".oscar-coach-accordion").eq(2).find("summary").click();
        cy.get(".oscar-coach-accordion").eq(3).find("summary").click();
        cy.get('[data-testid="training-coach-video"] track[srclang="en"]')
            .should("have.attr", "src", "/video-guides/captions/37-predictive-subsystem-health.vtt");
        cy.get('[data-testid="training-coach-video"] track[srclang="es"]')
            .should("have.attr", "src", "/video-guides/captions/es/37-predictive-subsystem-health.vtt");
        cy.get('[data-testid="training-coach-screenshot"]')
            .should("have.attr", "src", "/manual-screenshots/62-predictive-subsystem-health-issues.png");

        cy.get('[data-testid="set-sup-health-locale-es"]').click({ force: true });
        cy.get('[data-testid="training-coach-dock"]')
            .should("contain.text", "Salud predictiva de subsistemas")
            .and("contain.text", "Triaje masivo de mantenimiento");

        cy.get('[data-testid="set-sup-health-locale-fr"]').click({ force: true });
        cy.get('[data-testid="training-coach-dock"]')
            .should("contain.text", "Santé prédictive des sous-systèmes")
            .and("contain.text", "Tri groupé de maintenance");

        cy.get('[data-testid="set-sup-health-locale-el"]').click({ force: true });
        cy.get('[data-testid="training-coach-dock"]')
            .should("contain.text", "Προγνωστική υγεία υποσυστημάτων")
            .and("contain.text", "Μαζική διαλογή συντήρησης");
    });

    const mountNavbarHarness = (opts?: { onAcademyRedirect?: (url: string) => void }) => {
        cy.intercept("GET", "/sensorhub/oscar/diagnostics/ups-status", {
            statusCode: 200,
            body: { configured: false, state: "NOT_CONFIGURED" },
        });
        const store = configureStore({
            reducer: {
                oscarClientSlice: OSCARClientReducer,
                appState: AppReducer,
                oshSlice: OSHReducer,
                eventLogSlice: EventDataReducer,
                laneSlice: OSCARLaneReducer,
                eventPreview: EventPreviewReducer,
                laneView: LaneViewReducer,
                eventDetails: EventDetailsReducer,
                pageLayoutSlice: PageLayoutReducer,
            },
            middleware: (getDefaultMiddleware) =>
                getDefaultMiddleware({ serializableCheck: false }),
        });
        const mockRouter: any = {
            push: () => {},
            replace: () => {},
            prefetch: async () => {},
            back: () => {},
            forward: () => {},
            refresh: () => {},
        };
        const emptyLaneMap = new Map<string, any>();
        const theme = createTheme();
        cy.mount(
            <AppRouterContext.Provider value={mockRouter}>
                <PathnameContext.Provider value="/">
                    <Provider store={store}>
                        <ThemeProvider theme={theme}>
                            <LanguageProvider>
                                <DataSourceContext.Provider
                                    value={{
                                        laneMapRef: { current: emptyLaneMap },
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
                                            displayName: "admin",
                                            roles: ["admin"],
                                            isAdmin: true,
                                            isReadOnly: false,
                                            allowedViews: [],
                                        },
                                        refreshSession: async () => {},
                                    } as any}
                                >
                                    <Navbar onAcademyRedirect={opts?.onAcademyRedirect}>
                                        <div data-testid="navbar-sandbox-test-content">Main</div>
                                    </Navbar>
                                </DataSourceContext.Provider>
                            </LanguageProvider>
                        </ThemeProvider>
                    </Provider>
                </PathnameContext.Provider>
            </AppRouterContext.Provider>,
        );
    };

    it("sends valid tabId presence heartbeat and keeps top bar clean in solo shared sandbox mode (activeBrowsers=1)", () => {
        cy.viewport(1440, 900);
        const soloPresence = {
            sessionMode: "shared" as const,
            activeBrowsers: 1,
            activeUsers: 1,
            participants: [{ username: "admin", browserCount: 1, activeTrack: "operator" }],
            ttlSeconds: 45,
        };
        cy.intercept("GET", "/sensorhub/oscar/sandbox/active", {
            statusCode: 200,
            body: {
                sandboxMode: true,
                watermark: SANDBOX_WATERMARK_TEXT,
                activeTrack: "operator",
                sessionMode: "shared",
                remainingSeconds: 6000,
                ttlMinutes: 120,
                presence: soloPresence,
            },
        }).as("getActiveSolo");

        cy.intercept("POST", "/sensorhub/oscar/sandbox/presence", (req) => {
            expect(req.headers["x-requested-with"]).to.equal("XMLHttpRequest");
            expect(req.body.tabId).to.be.a("string").and.match(/^[A-Za-z0-9._-]{8,64}$/);
            expect(req.body.activeTrack).to.equal("operator");
            expect(req.body.leaving).to.not.equal(true);
            req.reply({ statusCode: 200, body: soloPresence });
        }).as("postPresenceSolo");

        mountNavbarHarness();

        cy.wait("@getActiveSolo");
        cy.wait("@postPresenceSolo").then(({ request }) => {
            const persisted = window.sessionStorage.getItem(SANDBOX_TAB_ID_STORAGE_KEY);
            expect(persisted).to.equal(request.body.tabId);
            expect(getOrCreateSandboxTabId()).to.equal(persisted);
        });

        cy.get('[data-testid="navbar-sandbox-indicator"]').should("be.visible");
        cy.get('[data-testid="navbar-sandbox-presence-badge"]').should("not.exist");
        cy.get('[data-testid="navbar-academy-session-badge"]').should("not.exist");
        cy.get('[data-testid="coach-shared-presence-alert"]').should("not.exist");

        // Solo presence stays cleanly in the TRAINING SANDBOX badge tooltip
        cy.get('[data-testid="navbar-sandbox-indicator"]').trigger("mouseover");
        cy.get('[role="tooltip"]')
            .should("be.visible")
            .and("contain.text", "Solo session (1 browser connected)");
    });

    it("renders shared multi-browser presence badge with participant tooltip and TrainingCoachDock warning alert", () => {
        cy.viewport(1440, 900);
        const multiPresence = {
            sessionMode: "shared" as const,
            activeBrowsers: 2,
            activeUsers: 2,
            participants: [
                { username: "admin", browserCount: 1, activeTrack: "operator" },
                { username: "operator2", browserCount: 1, activeTrack: "supervisor" },
            ],
            ttlSeconds: 45,
        };
        cy.intercept("GET", "/sensorhub/oscar/sandbox/active", {
            statusCode: 200,
            body: {
                sandboxMode: true,
                watermark: SANDBOX_WATERMARK_TEXT,
                activeTrack: "operator",
                sessionMode: "shared",
                remainingSeconds: 5400,
                ttlMinutes: 120,
                presence: multiPresence,
            },
        }).as("getActiveMulti");

        let leaveSeen = false;
        cy.intercept("POST", "/sensorhub/oscar/sandbox/presence", (req) => {
            expect(req.headers["x-requested-with"]).to.equal("XMLHttpRequest");
            if (req.body?.leaving === true) {
                leaveSeen = true;
            }
            req.reply({ statusCode: 200, body: multiPresence });
        }).as("postPresenceMulti");

        mountNavbarHarness();

        cy.wait("@getActiveMulti");
        cy.wait("@postPresenceMulti");

        cy.get('[data-testid="navbar-sandbox-presence-badge"]')
            .should("be.visible")
            .and("contain.text", "2 browsers · 2 users");
        cy.get('[data-testid="navbar-academy-session-badge"]').should("not.exist");

        cy.get('[data-testid="navbar-sandbox-presence-badge"]').trigger("mouseover");
        cy.get('[role="tooltip"]')
            .should("be.visible")
            .and("contain.text", "admin")
            .and("contain.text", "operator2")
            .and("contain.text", "track switches");

        cy.get('[data-testid="coach-shared-presence-alert"]')
            .should("be.visible")
            .and("contain.text", "2 browsers · 2 users")
            .and("contain.text", "admin, operator2")
            .and("contain.text", "affect every connected browser");

        // pagehide sends best-effort leaving: true heartbeat
        cy.window().then((win) => {
            win.dispatchEvent(new Event("pagehide"));
        });
        cy.wait("@postPresenceMulti").then(() => {
            expect(leaveSeen).to.equal(true);
        });
    });

    it("formats single-user multi-tab shared badge as '2 browsers connected' and solo Academy badge without tab count", () => {
        cy.viewport(1440, 900);
        cy.intercept("GET", "/sensorhub/oscar/sandbox/active", {
            statusCode: 200,
            body: {
                sandboxMode: true,
                watermark: SANDBOX_WATERMARK_TEXT,
                activeTrack: "operator",
                sessionMode: "shared",
                remainingSeconds: 5000,
                ttlMinutes: 120,
                presence: {
                    sessionMode: "shared",
                    activeBrowsers: 2,
                    activeUsers: 1,
                    participants: [{ username: "admin", browserCount: 2, activeTrack: "operator" }],
                    ttlSeconds: 45,
                },
            },
        }).as("getActiveTwoTabsShared");

        cy.intercept("POST", "/sensorhub/oscar/sandbox/presence", {
            statusCode: 200,
            body: {
                sessionMode: "shared",
                activeBrowsers: 2,
                activeUsers: 1,
                participants: [{ username: "admin", browserCount: 2, activeTrack: "operator" }],
                ttlSeconds: 45,
            },
        }).as("postPresenceTwoTabsShared");

        mountNavbarHarness();
        cy.wait("@getActiveTwoTabsShared");
        cy.wait("@postPresenceTwoTabsShared");

        cy.get('[data-testid="navbar-sandbox-presence-badge"]')
            .should("be.visible")
            .and("have.text", "2 browsers connected");
        cy.get('[data-testid="coach-shared-presence-alert"]')
            .should("be.visible")
            .and("contain.text", "admin (2)");

        // Solo Personal Academy tab shows PERSONAL ACADEMY without 'tabs' suffix
        cy.intercept("GET", "/sensorhub/oscar/sandbox/active", {
            statusCode: 200,
            body: {
                sandboxMode: true,
                watermark: SANDBOX_WATERMARK_TEXT,
                activeTrack: "operator",
                academyMode: true,
                sessionMode: "dedicated",
                academyOwner: "admin",
                idleTtlMinutes: 30,
                academyControlBase: "/_academy/api/session",
                remainingSeconds: 7000,
                ttlMinutes: 120,
                presence: {
                    sessionMode: "dedicated",
                    activeBrowsers: 1,
                    activeUsers: 1,
                    participants: [{ username: "admin", browserCount: 1, activeTrack: "operator" }],
                    ttlSeconds: 45,
                },
            },
        }).as("getActiveSoloAcademy");

        cy.intercept("POST", "/sensorhub/oscar/sandbox/presence", {
            statusCode: 200,
            body: {
                sessionMode: "dedicated",
                activeBrowsers: 1,
                activeUsers: 1,
                participants: [{ username: "admin", browserCount: 1, activeTrack: "operator" }],
                ttlSeconds: 45,
            },
        }).as("postPresenceSoloAcademy");

        mountNavbarHarness();
        cy.wait("@getActiveSoloAcademy");
        cy.wait("@postPresenceSoloAcademy");

        cy.get('[data-testid="navbar-academy-session-badge"]')
            .should("be.visible")
            .and("have.text", "PERSONAL ACADEMY");
    });

    it("renders Personal OSCAR Academy badge, session notice, and confirmed Reset/End controls in dedicated Academy mode", () => {
        cy.viewport(1440, 900);
        const academyPresence = {
            sessionMode: "dedicated" as const,
            activeBrowsers: 2,
            activeUsers: 1,
            participants: [{ username: "admin", browserCount: 2, activeTrack: "operator" }],
            ttlSeconds: 45,
        };
        const redirects: string[] = [];
        let resetCalls = 0;
        let endCalls = 0;

        cy.intercept("GET", "/sensorhub/oscar/sandbox/active", {
            statusCode: 200,
            body: {
                sandboxMode: true,
                watermark: SANDBOX_WATERMARK_TEXT,
                activeTrack: "operator",
                academyMode: true,
                sessionMode: "dedicated",
                academyOwner: "admin",
                idleTtlMinutes: 30,
                academyControlBase: "/_academy/api/session",
                remainingSeconds: 7000,
                ttlMinutes: 120,
                canExtend: false,
                presence: academyPresence,
            },
        }).as("getActiveAcademy");

        cy.intercept("POST", "/sensorhub/oscar/sandbox/presence", {
            statusCode: 200,
            body: academyPresence,
        }).as("postPresenceAcademy");

        cy.intercept("POST", "/_academy/api/session/reset", (req) => {
            resetCalls += 1;
            expect(req.headers["x-requested-with"]).to.equal("XMLHttpRequest");
            req.reply({
                statusCode: 200,
                body: { ok: true, redirectUrl: "/_academy/starting" },
            });
        }).as("academyReset");

        cy.intercept("POST", "/_academy/api/session/end", (req) => {
            endCalls += 1;
            expect(req.headers["x-requested-with"]).to.equal("XMLHttpRequest");
            req.reply({
                statusCode: 200,
                body: { ok: true, redirectUrl: "/_academy/ended" },
            });
        }).as("academyEnd");

        mountNavbarHarness({ onAcademyRedirect: (url) => redirects.push(url) });

        cy.wait("@getActiveAcademy");
        cy.wait("@postPresenceAcademy");

        cy.get('[data-testid="navbar-academy-session-badge"]')
            .should("be.visible")
            .and("contain.text", "PERSONAL ACADEMY · 2 tabs");
        // Bug F: OSCAR brand title stays visible & unclipped at 1440px even with Academy badge and Coach open
        cy.get('[data-testid="navbar-app-title"]')
            .should("be.visible")
            .and("contain.text", "OSCAR")
            .then(($el) => {
                const rect = $el[0].getBoundingClientRect();
                expect(rect.width, "OSCAR navbar title width").to.be.greaterThan(40);
            });
        // Bug E: Trainee name input auto-prefills from academyOwner
        cy.get('[data-testid="training-trainee-name-input"]').should("have.value", "admin");
        cy.get('[data-testid="navbar-sandbox-presence-badge"]').should("not.exist");
        cy.get('[data-testid="coach-shared-presence-alert"]').should("not.exist");
        cy.get('[data-testid="training-sandbox-extend-btn"]').should("not.exist");

        cy.get('[data-testid="navbar-academy-session-badge"]').trigger("mouseover");
        cy.get('[role="tooltip"]')
            .should("be.visible")
            .and("contain.text", "admin")
            .and("contain.text", "Idle timeout: 30m");

        cy.get('[data-testid="coach-sandbox-session-banner"]')
            .should("be.visible")
            .and("contain.text", "Personal Academy session (admin)")
            .and("contain.text", "Idle auto-stop: 30m")
            .and("contain.text", "Hard TTL:");

        // Clicking Reset opens inline confirmation without sending a request yet; Cancel aborts cleanly
        cy.get('[data-testid="academy-reset-session-btn"]').should("be.visible").click();
        cy.get('[data-testid="academy-confirm-bar"]').should("be.visible");
        cy.get('[data-testid="academy-cancel-action-btn"]').click();
        cy.get('[data-testid="academy-confirm-bar"]').should("not.exist");
        cy.then(() => {
            expect(resetCalls).to.equal(0);
        });

        // Confirmed Reset dispatches POST /_academy/api/session/reset and redirects to /_academy/starting
        cy.get('[data-testid="academy-reset-session-btn"]').click();
        cy.get('[data-testid="academy-confirm-action-btn"]').should("contain.text", "Confirm Reset").click();
        cy.wait("@academyReset");
        cy.then(() => {
            expect(resetCalls).to.equal(1);
            expect(redirects).to.deep.equal(["/_academy/starting"]);
        });

        // Confirmed End dispatches POST /_academy/api/session/end and redirects to /_academy/ended
        cy.get('[data-testid="academy-end-session-btn"]').should("be.visible").click();
        cy.get('[data-testid="academy-confirm-action-btn"]').should("contain.text", "Confirm End").click();
        cy.wait("@academyEnd");
        cy.then(() => {
            expect(endCalls).to.equal(1);
            expect(redirects).to.deep.equal(["/_academy/starting", "/_academy/ended"]);
        });
    });

    it("issues ZERO POST /sensorhub/oscar/sandbox/presence calls on live operational :443 portals (sandboxMode=false)", () => {
        cy.viewport(1440, 900);
        let presenceCalls = 0;

        cy.intercept("GET", "/sensorhub/oscar/sandbox/active", {
            statusCode: 200,
            body: { sandboxMode: false },
        }).as("getActiveOperational");

        cy.intercept("POST", "/sensorhub/oscar/sandbox/presence", (req) => {
            presenceCalls += 1;
            req.reply({ statusCode: 403, body: { error: "Disabled on operational node" } });
        });

        mountNavbarHarness();

        cy.wait("@getActiveOperational");
        cy.get('[data-testid="navbar-sandbox-test-content"]').should("be.visible");
        cy.get('[data-testid="navbar-sandbox-indicator"]').should("not.exist");
        cy.get('[data-testid="navbar-sandbox-presence-badge"]').should("not.exist");
        cy.get('[data-testid="navbar-academy-session-badge"]').should("not.exist");

        cy.window().then((win) => {
            win.document.dispatchEvent(new Event("visibilitychange"));
            win.dispatchEvent(new Event("pagehide"));
        });
        cy.wait(250);
        cy.then(() => {
            expect(presenceCalls).to.equal(0);
        });
    });

    it("enforces same-origin relative path guard on Academy control helpers and complete 4-locale presence/Academy UI copy", () => {
        // Guard rejects cross-origin and protocol-relative control paths without issuing fetch
        cy.wrap(null).then(async () => {
            let rejectedCrossOrigin = false;
            try {
                await resetAcademySession("https://evil.example/_academy/api/session");
            } catch {
                rejectedCrossOrigin = true;
            }
            expect(rejectedCrossOrigin).to.equal(true);

            let rejectedProtocolRelative = false;
            try {
                await endAcademySession("//evil.example/_academy/api/session");
            } catch {
                rejectedProtocolRelative = true;
            }
            expect(rejectedProtocolRelative).to.equal(true);
        });

        // 4-locale parity across en, es, fr, el
        for (const loc of ["en", "es", "fr", "el"] as Locale[]) {
            const ui = TRAINING_COACH_UI[loc];
            expect(ui.presenceSoloTooltip.trim().length, `${loc} presenceSoloTooltip`).to.be.greaterThan(5);
            expect(ui.presenceBadgeBrowsersOnly(2), `${loc} presenceBadgeBrowsersOnly`).to.include("2");
            expect(ui.presenceBadgeBrowsersAndUsers(3, 2), `${loc} presenceBadgeBrowsersAndUsers`)
                .to.include("3")
                .and.include("2");
            expect(ui.presenceSharedTooltip("admin, operator2"), `${loc} presenceSharedTooltip`).to.include("admin, operator2");
            expect(ui.sharedPresenceAlertTitle(2), `${loc} sharedPresenceAlertTitle`).to.include("2");
            expect(ui.sharedPresenceAlertTitleWithUsers(2, 2), `${loc} sharedPresenceAlertTitleWithUsers`).to.include("2");
            expect(ui.sharedPresenceParticipantsLine("admin"), `${loc} sharedPresenceParticipantsLine`).to.include("admin");
            expect(ui.sharedPresenceImpactNotice.trim().length, `${loc} sharedPresenceImpactNotice`).to.be.greaterThan(10);
            expect(ui.academyPersonalBadge.trim().length, `${loc} academyPersonalBadge`).to.be.greaterThan(5);
            expect(ui.academyTabsCount(2), `${loc} academyTabsCount`).to.include("2");
            expect(ui.academyBadgeTooltip("admin", 30), `${loc} academyBadgeTooltip`)
                .to.include("admin")
                .and.include("30");
            expect(ui.academySessionNotice("admin"), `${loc} academySessionNotice`).to.include("admin");
            expect(ui.academySessionLimitsLine(30, "2h", "14:00"), `${loc} academySessionLimitsLine`)
                .to.include("30")
                .and.include("2h");
            expect(ui.academyResetSessionBtn.trim().length, `${loc} academyResetSessionBtn`).to.be.greaterThan(3);
            expect(ui.academyEndSessionBtn.trim().length, `${loc} academyEndSessionBtn`).to.be.greaterThan(3);
            expect(ui.academyResetConfirmBtn.trim().length, `${loc} academyResetConfirmBtn`).to.be.greaterThan(3);
            expect(ui.academyEndConfirmBtn.trim().length, `${loc} academyEndConfirmBtn`).to.be.greaterThan(3);
            expect(ui.academyCancelActionBtn.trim().length, `${loc} academyCancelActionBtn`).to.be.greaterThan(3);
            if (loc === "el") {
                expect(ui.academyPersonalBadge).to.match(/[\u0370-\u03ff]/);
                expect(ui.sharedPresenceImpactNotice).to.match(/[\u0370-\u03ff]/);
            }
        }
    });

    it("renders TrainingCoachDock with dark surfaces and WCAG AA (>= 4.5:1) contrast in dark mode", () => {
        const darkTheme = getTheme("dark");
        expect(darkTheme.palette.successHighlight).to.equal("#2E7D324D");
        expect(getTheme("light").palette.successHighlight).to.equal("#C1D8C2");

        const parseRgb = (cssColor: string): [number, number, number, number] => {
            const match = cssColor.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
            if (!match) return [0, 0, 0, 0];
            return [Number(match[1]), Number(match[2]), Number(match[3]), match[4] !== undefined ? Number(match[4]) : 1];
        };
        const compositeOver = (fg: [number, number, number, number], bg: [number, number, number]): [number, number, number] => {
            const a = fg[3];
            return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a)];
        };
        const relativeLuminance = ([r, g, b]: [number, number, number]): number => {
            const chan = [r, g, b].map((c) => {
                const s = c / 255;
                return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
            });
            return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
        };
        const contrastRatio = (c1: [number, number, number], c2: [number, number, number]): number => {
            const l1 = relativeLuminance(c1);
            const l2 = relativeLuminance(c2);
            const hi = Math.max(l1, l2);
            const lo = Math.min(l1, l2);
            return (hi + 0.05) / (lo + 0.05);
        };
        const effectiveBackground = (el: HTMLElement): [number, number, number] => {
            const layers: [number, number, number, number][] = [];
            let cur: HTMLElement | null = el;
            while (cur) {
                const bg = parseRgb(window.getComputedStyle(cur).backgroundColor);
                if (bg[3] > 0) layers.push(bg);
                if (bg[3] >= 0.999) break;
                cur = cur.parentElement;
            }
            let acc: [number, number, number] = [15, 23, 42];
            for (let i = layers.length - 1; i >= 0; i -= 1) {
                acc = compositeOver(layers[i], acc);
            }
            return acc;
        };

        const activeSandboxStatus: SandboxActiveStatus = {
            sandboxMode: true,
            activeTrack: "operator",
            canExtend: false,
            verification: {
                configuredLaneCount: 2,
                onlineLaneCount: 2,
                lanesWithCameraCount: 2,
                lanesWithOcrCount: 1,
                operationalViewCount: 1,
                adjudicatedCount: 0,
                generatedReportCount: 0,
                customDashboardCount: 0,
                webrelayConfigured: false,
                uffArchivesIndexed: 0,
                n42AttachmentsCount: 0,
                customRulesActive: 0,
                serviceAnnotationsCount: 0,
                offlineTransfersCount: 0,
                mobileUnitsCount: 0,
            },
        };

        cy.mount(
            <ThemeProvider theme={darkTheme}>
                <LanguageProvider>
                    <TrainingCoachDock
                        status={activeSandboxStatus}
                        activePathname="/event-log"
                        onStatusUpdated={cy.stub()}
                        onRefreshRequested={cy.stub()}
                        onNavigateRoute={cy.stub()}
                        splitAdminOpen={false}
                        onToggleSplitAdmin={cy.stub()}
                        onMinimize={cy.stub()}
                    />
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.get('[data-testid="training-coach-dock"]')
            .should("have.attr", "data-color-scheme", "dark")
            .then(($aside) => {
                const asideBg = effectiveBackground($aside[0]);
                expect(relativeLuminance(asideBg), "dark drawer background luminance").to.be.lessThan(0.08);
            });

        // Unselected lab pill (white text on white bg previously disappeared in dark mode)
        cy.get('[data-testid="training-lab-chip-op-3"]').then(($chip) => {
            const label = $chip.find(".MuiChip-label")[0] ?? $chip[0];
            const bg = effectiveBackground(label);
            const fg = compositeOver(parseRgb(window.getComputedStyle(label).color), bg);
            expect(relativeLuminance(bg), "unselected lab chip dark bg").to.be.lessThan(0.15);
            expect(contrastRatio(fg, bg), "unselected lab chip contrast").to.be.at.least(4.5);
        });

        // Active lab card surface & heading
        cy.get('[data-testid="training-active-lab-card"]').then(($card) => {
            const bg = effectiveBackground($card[0]);
            expect(relativeLuminance(bg), "active lab card dark bg").to.be.lessThan(0.12);
            const title = $card.find("h6, .MuiTypography-subtitle1")[0] ?? $card[0];
            const fg = compositeOver(parseRgb(window.getComputedStyle(title).color), bg);
            expect(contrastRatio(fg, bg), "active lab title contrast").to.be.at.least(4.5);
        });

        // Role guide callout & track progress bar
        cy.get('[data-testid="training-track-role-scope"]').then(($role) => {
            const bg = effectiveBackground($role[0]);
            const fg = compositeOver(parseRgb(window.getComputedStyle($role[0]).color), bg);
            expect(relativeLuminance(bg), "role scope dark bg").to.be.lessThan(0.12);
            expect(contrastRatio(fg, bg), "role scope text contrast").to.be.at.least(4.5);
        });

        cy.get('[data-testid="training-track-progress"] .oscar-coach-progress-meta').then(($meta) => {
            const bg = effectiveBackground($meta[0]);
            const fg = compositeOver(parseRgb(window.getComputedStyle($meta[0]).color), bg);
            expect(relativeLuminance(bg), "progress wrap dark bg").to.be.lessThan(0.12);
            expect(contrastRatio(fg, bg), "progress meta text contrast").to.be.at.least(4.5);
        });
    });

    it("enforces Bugs A, B, D, E, G: DemoLane01 routing, zero OCR false-pass on op-4, persisted track/completions, confirm-cancel guard, Academy prefill & zero :8444, and SOP playbook inside Coach", () => {
        cy.intercept("GET", "**/oscar/extensions/sop", {
            statusCode: 404,
            body: { error: "Not Found" },
        }).as("sopFallback");

        let stageCalls = 0;
        cy.intercept("POST", "/sensorhub/oscar/sandbox/stage-track", (req) => {
            stageCalls += 1;
            req.reply({
                statusCode: 200,
                body: {
                    sandboxMode: true,
                    academyMode: true,
                    sessionMode: "dedicated",
                    academyOwner: "alex.rivera",
                    activeTrack: req.body.track,
                    verification: {
                        configuredLaneCount: req.body.track === "administrator" ? 0 : 1,
                        onlineLaneCount: req.body.track === "administrator" ? 0 : 1,
                        lanesWithCameraCount: 1,
                        lanesWithOcrCount: 1,
                        operationalViewCount: 1,
                        totalOccupancies: 2,
                        gammaAlarmCount: 1,
                        neutronAlarmCount: 0,
                        emlCode9999Count: 0,
                        extendedCode9998Count: 0,
                        activeFaultOrTamper: false,
                        operatorAdjudicatedCount: 0,
                        adjudicatedWithEvidenceCount: 0,
                        adjudicatedWithVehicleIdCount: 1, // Background OCR alone must NEVER auto-verify op-4
                        multiPassVehicleCount: 0,
                        generatedReportCount: 0,
                        offlineMapActive: false,
                        policyPackActive: false,
                        cargoUffEnabled: true,
                        cargoUffIndexedCount: 2,
                    },
                },
            });
        }).as("stageTrackAcademy");

        const initialAcademyStatus: SandboxActiveStatus = {
            sandboxMode: true,
            academyMode: true,
            sessionMode: "dedicated",
            academyOwner: "alex.rivera",
            activeTrack: "operator",
            remainingSeconds: 7000,
            ttlMinutes: 120,
            verification: {
                configuredLaneCount: 1,
                onlineLaneCount: 1,
                lanesWithCameraCount: 1,
                lanesWithOcrCount: 1,
                operationalViewCount: 1,
                totalOccupancies: 2,
                gammaAlarmCount: 1,
                neutronAlarmCount: 0,
                emlCode9999Count: 0,
                extendedCode9998Count: 0,
                activeFaultOrTamper: false,
                operatorAdjudicatedCount: 0,
                adjudicatedWithEvidenceCount: 0,
                adjudicatedWithVehicleIdCount: 1,
                multiPassVehicleCount: 0,
                generatedReportCount: 0,
                offlineMapActive: false,
                policyPackActive: false,
                cargoUffEnabled: true,
                cargoUffIndexedCount: 2,
            },
        };

        const navigated: string[] = [];
        const RemountHarness = () => {
            const [st, setSt] = React.useState<SandboxActiveStatus>(initialAcademyStatus);
            const [mountKey, setMountKey] = React.useState(0);
            return (
                <LanguageProvider>
                    <div>
                        <button
                            type="button"
                            data-testid="simulate-route-remount"
                            onClick={() => setMountKey((k) => k + 1)}
                        >
                            Remount
                        </button>
                        <TrainingCoachDock
                            key={mountKey}
                            status={st}
                            activePathname="/"
                            onStatusUpdated={setSt}
                            onRefreshRequested={() => {}}
                            onNavigateRoute={(r) => navigated.push(r)}
                            splitAdminOpen={false}
                            onToggleSplitAdmin={() => {}}
                            onMinimize={() => {}}
                        />
                    </div>
                </LanguageProvider>
            );
        };

        cy.mount(<RemountHarness />);

        // Bug E: Academy owner prefills trainee name; manual edit stays preserved
        cy.get('[data-testid="training-trainee-name-input"]').should("have.value", "alex.rivera");
        cy.get('[data-testid="training-trainee-name-input"]').clear().type("Sgt. Rivera");
        cy.get('[data-testid="training-trainee-name-input"]').should("have.value", "Sgt. Rivera");

        // Bug A: Lab 1.3 Go to Lab Page routes to /lane-view?name=DemoLane01 (never Lane ID: null)
        cy.get('[data-testid="training-lab-chip-op-lane-map"]').click();
        cy.get('[data-testid="training-open-lab-page"]').click();
        cy.then(() => {
            expect(navigated.some((r) => r === "/lane-view?name=DemoLane01")).to.equal(true);
        });

        // Lab 1.4 surfaces collapsible Organization SOP Reference + Inject Medical Pass (Code 3)
        cy.get('[data-testid="training-lab-chip-op-2"]').click();
        cy.get('[data-testid="training-inject-medical_pass"]').should("be.visible");
        cy.get('[data-testid="training-coach-sop-reference"] > summary').click();
        cy.get('[data-testid="coach-sop-playbook"]')
            .should("be.visible")
            .and("contain.text", "Disposition Codes (1–11)")
            .and("contain.text", "Medical Isotope Found");

        // Mark Lab 1.4 completed so we can verify cross-track persistence (Bug D)
        cy.get('[data-testid="training-manual-complete-btn"]').click();
        cy.get('[data-testid="training-track-progress"]').should("contain.text", "1/23");

        // Bug D: Track switch confirmation Cancel aborts cleanly with zero POST /stage-track calls
        cy.get('[data-testid="training-track-btn-administrator"]').click();
        cy.get('[data-testid="training-track-switch-confirm"]').should("be.visible");
        cy.get('[data-testid="training-track-switch-cancel-btn"]').click();
        cy.get('[data-testid="training-track-switch-confirm"]').should("not.exist");
        cy.then(() => {
            expect(stageCalls).to.equal(0);
        });

        // Confirm switching to Administrator Core: verify Bug G (zero ':8444' text in Academy mode)
        cy.get('[data-testid="training-track-btn-administrator"]').click();
        cy.get('[data-testid="training-track-switch-confirm-btn"]').click();
        cy.wait("@stageTrackAcademy");
        cy.get('[data-testid="training-track-role-scope"]')
            .should("be.visible")
            .and("not.contain.text", ":8444")
            .and("contain.text", "OSCAR Academy");

        // Switch to Specialty track (Lab S.2 op-4) & verify Bug B: background OCR alone does NOT auto-verify op-4
        cy.get('[data-testid="training-track-btn-specialty"]').click();
        cy.wait("@stageTrackAcademy");
        cy.get('[data-testid="training-lab-chip-op-4"]').click();
        cy.get('[data-testid="training-active-lab-status"]').should("contain.text", "In Progress");

        // Verify Lab S.9 UPS & Offline Drill includes collapsible SOP reference
        cy.get('[data-testid="training-lab-chip-spec-ups-offline"]').click();
        cy.get('[data-testid="training-coach-sop-reference"]').should("be.visible");

        // Bug D: Remounting Coach preserves selectedTrack ("specialty"), selectedLabId ("spec-ups-offline"), and cross-track completions (1/23)
        cy.get('[data-testid="simulate-route-remount"]').click();
        cy.get('[data-testid="training-active-lab-card"]').should("contain.text", "Lab S.9");
        cy.get('[data-testid="training-track-progress"]').should("contain.text", "1/23");
    });

    it("renders Triage Playbook & Org SOP tab inside HelpDialog with shipped default scenarios, Do NOT callouts, and Disposition Codes 1–11", () => {
        cy.intercept("GET", "**/oscar/extensions/sop", {
            statusCode: 404,
            body: { error: "Not Found" },
        }).as("helpSopFallback");

        cy.mount(
            <LanguageProvider>
                <HelpDialog open onClose={() => {}} activePathname="/" />
            </LanguageProvider>,
        );

        cy.get('[data-testid="help-tab-sop"]').should("be.visible").click();
        cy.wait("@helpSopFallback");
        cy.get('[data-testid="help-sop-playbook-panel"]')
            .should("be.visible")
            .and("contain.text", "Shipped Default SOP")
            .and("contain.text", "Triage Playbook Scenarios")
            .and("contain.text", "Escalation & Contacts")
            .and("contain.text", "Disposition Codes (1–11) Practical Guide")
            .and("contain.text", "Contraband Found")
            .and("contain.text", "Medical Isotope Found")
            .and("contain.text", "NORM Found")
            .and("contain.text", "Do NOT");
    });

    it("enforces Organization SOP trainingFlow (hide op-5, promote op-4 to 1.6, op-2 site note, filtered PDF) and autoHideDisabledFeatures", () => {
        // 1. Pure flowResolver & validateSopPackCandidate invariants
        expect(OPTIONAL_TRAINING_MODULES).to.have.length(9);
        expect(OPTIONAL_TRAINING_MODULES[0].labId).to.equal("op-5");

        const allHidden = resolveEffectiveCurriculum(TRAINING_TRACKS, TRAINING_LABS, {
            autoHideDisabledFeatures: false,
            hiddenLabIds: TRAINING_LABS.map((l) => l.id),
            promotedSpecialtyLabIds: [],
            siteNotesByLabId: {},
        });
        expect(allHidden.labs.length, "safeguard keeps at least op-0 visible").to.be.at.least(1);
        expect(allHidden.labs[0].id).to.equal("op-0");

        const noSpecialty = resolveEffectiveCurriculum(TRAINING_TRACKS, TRAINING_LABS, {
            autoHideDisabledFeatures: false,
            hiddenLabIds: OPTIONAL_TRAINING_MODULES.map((m) => m.labId),
            promotedSpecialtyLabIds: [],
            siteNotesByLabId: {},
        });
        expect(noSpecialty.tracks.map((t) => t.id)).to.deep.equal([
            "operator",
            "supervisor",
            "administrator",
        ]);

        const xssCheck = validateSopPackCandidate({
            organizationName: "Test Port",
            scenarios: [{ id: "s1", title: "S1", steps: ["Do X"] }],
            trainingFlow: {
                autoHideDisabledFeatures: false,
                hiddenLabIds: [],
                promotedSpecialtyLabIds: [],
                siteNotesByLabId: { "op-2": "<script>alert(1)</script>" },
            },
        });
        expect(xssCheck.valid).to.equal(false);

        const inequalityCheck = validateSopPackCandidate({
            organizationName: "Test Port",
            scenarios: [{ id: "s1", title: "S1", steps: ["Do X"] }],
            trainingFlow: {
                autoHideDisabledFeatures: false,
                hiddenLabIds: ["op-5"],
                promotedSpecialtyLabIds: ["op-4"],
                siteNotesByLabId: { "op-2": "Divert gamma > 500 cps in < 30 s to Bay 2." },
            },
        });
        expect(inequalityCheck.valid).to.equal(true);

        // 2. Full TrainingCoachDock enforcement with custom trainingFlow + PDF payload check
        // Pre-seed op-5 as completed in sessionStorage (.v2) to prove hidden labs are STILL excluded from PDF & progress!
        window.sessionStorage.setItem(
            "oscar.training.completedLabs.v2",
            JSON.stringify({ "op-5": "completed" }),
        );

        cy.intercept("GET", "**/oscar/extensions/sop", {
            statusCode: 200,
            body: {
                activeSource: "custom",
                customActive: true,
                siteFeatures: { cargoUffEnabled: true },
                pack: {
                    schema: "org.oscar.sop-pack",
                    version: 1,
                    packId: "port-flow-sop",
                    organizationName: "Port of Harbor Authority",
                    revision: "2.0",
                    effectiveDate: "2026-12-01",
                    summary: "Site SOP with customized training flow.",
                    contacts: [],
                    scenarios: [],
                    dispositionGuidance: [],
                    trainingFlow: {
                        autoHideDisabledFeatures: false,
                        hiddenLabIds: ["op-5"],
                        promotedSpecialtyLabIds: ["op-4"],
                        siteNotesByLabId: {
                            "op-2": "Divert gamma alarms over 500 cps to Bay 2.",
                        },
                    },
                },
            },
        }).as("getCustomFlowSop");

        let capturedCertBody: any = null;
        cy.intercept("POST", "/sensorhub/oscar/sandbox/certificate", (req) => {
            capturedCertBody = req.body;
            req.reply({
                statusCode: 200,
                headers: { "content-type": "application/pdf" },
                body: "%PDF-1.4\n%%EOF",
            });
        }).as("downloadCert");

        const sandboxStatus: SandboxActiveStatus = {
            sandboxMode: true,
            watermark: SANDBOX_WATERMARK_TEXT,
            activeTrack: "operator",
            remainingSeconds: 7000,
            ttlMinutes: 120,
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
                cargoUffEnabled: true,
                cargoUffIndexedCount: 1,
            },
        };

        const darkTheme = getTheme("dark");
        cy.mount(
            <ThemeProvider theme={darkTheme}>
                <LanguageProvider>
                    <TrainingCoachDock
                        status={sandboxStatus}
                        activePathname="/"
                        onStatusUpdated={() => {}}
                        onRefreshRequested={() => {}}
                        onNavigateRoute={() => {}}
                        splitAdminOpen={false}
                        onToggleSplitAdmin={() => {}}
                        onMinimize={() => {}}
                    />
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.wait("@getCustomFlowSop");

        // Customized badge & adjusted counts (22 total, 6 Operator Core, 7 Optional Specialty; hidden op-5 ignored in 0/22!)
        cy.get('[data-testid="training-flow-customized-badge"]')
            .should("be.visible")
            .and("contain.text", "Site Flow Active")
            .and("contain.text", "1 hidden")
            .and("contain.text", "1 promoted");
        cy.get('[data-testid="training-track-progress"]')
            .should("contain.text", "0 of 6")
            .and("contain.text", "0/22");
        cy.get('[data-testid="training-track-btn-operator"]').should("contain.text", "0/6");
        cy.get('[data-testid="training-track-btn-specialty"]').should("contain.text", "0/7");

        // op-4 (Vehicle OCR) is promoted into Operator Core as Lab 1.6
        cy.get('[data-testid="training-lab-chip-op-4"]')
            .should("be.visible")
            .and("contain.text", "1.6")
            .click();
        cy.get('[data-testid="training-active-lab-card"]').should("contain.text", "Lab 1.6");
        cy.get('[data-testid="training-lab-promoted-badge"]').should("be.visible");
        cy.get('[data-testid="training-manual-complete-btn"]').click();

        // Selecting Lab 1.4 (op-2) renders the high-contrast Site Procedure Note callout (>= 7:1 WCAG AAA in dark mode)
        cy.get('[data-testid="training-lab-chip-op-2"]').click();
        cy.get('[data-testid="training-lab-site-note"]')
            .should("be.visible")
            .and("contain.text", "Port of Harbor Authority")
            .and("contain.text", "Divert gamma alarms over 500 cps to Bay 2.")
            .then(($note) => {
                const parseRgb = (c: string): [number, number, number] => {
                    const m = c.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)/i);
                    return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0];
                };
                const lum = ([r, g, b]: [number, number, number]) => {
                    const ch = [r, g, b].map((v) => {
                        const s = v / 255;
                        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
                    });
                    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
                };
                const ratio = (c1: [number, number, number], c2: [number, number, number]) => {
                    const l1 = lum(c1);
                    const l2 = lum(c2);
                    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
                };
                const bg = parseRgb(window.getComputedStyle($note[0]).backgroundColor);
                const bodyEl = $note.find(".oscar-coach-site-note-body")[0] ?? $note[0];
                const fg = parseRgb(window.getComputedStyle(bodyEl).color);
                expect(ratio(fg, bg), "dark-mode site procedure note WCAG AAA contrast").to.be.at.least(7.0);
            });
        cy.get('[data-testid="training-manual-complete-btn"]').click();

        // Overall progress is now 2/22 (hidden op-5 is excluded even though pre-seeded in storage)
        cy.get('[data-testid="training-track-progress"]').should("contain.text", "2/22");

        // Verify Specialty track excludes BOTH op-5 (hidden) and op-4 (promoted to Operator Core)
        cy.get('[data-testid="training-track-btn-specialty"]').click();
        cy.get('[data-testid="training-lab-chip-op-5"]').should("not.exist");
        cy.get('[data-testid="training-lab-chip-op-4"]').should("not.exist");
        cy.get('[data-testid="training-lab-chip-adm-mobile-detectors"]').should("contain.text", "S.1");

        // Download Completion Record PDF -> excludes hidden op-5 and reports promoted op-4 under operator 1.6
        cy.get('[data-testid="training-download-certificate-btn"]').click();
        cy.wait("@downloadCert").then(() => {
            expect(capturedCertBody.completedLabs).to.have.length(2);
            const badges = capturedCertBody.completedLabs.map((l: any) => `${l.trackId}:${l.labId}`);
            expect(badges).to.deep.equal(["operator:1.4", "operator:1.6"]);
            expect(JSON.stringify(capturedCertBody.completedLabs)).to.not.include("Cargo X-Ray");
        });

        // 3. Live OSCAR_SOP_UPDATED_EVENT switches to autoHideDisabledFeatures + cargoUffEnabled=false
        cy.intercept("GET", "**/oscar/extensions/sop", {
            statusCode: 200,
            body: {
                activeSource: "custom",
                customActive: true,
                siteFeatures: { cargoUffEnabled: false },
                pack: {
                    schema: "org.oscar.sop-pack",
                    version: 1,
                    packId: "auto-hide-sop",
                    organizationName: "No-UFF Gate Site",
                    revision: "1.0",
                    effectiveDate: "2026-12-01",
                    summary: "Auto-hide disabled UFF",
                    contacts: [],
                    scenarios: [],
                    dispositionGuidance: [],
                    trainingFlow: {
                        autoHideDisabledFeatures: true,
                        hiddenLabIds: [],
                        promotedSpecialtyLabIds: [],
                        siteNotesByLabId: {},
                    },
                },
            },
        }).as("getAutoHideSop");

        cy.window().then((win) => {
            win.dispatchEvent(new CustomEvent(OSCAR_SOP_UPDATED_EVENT));
        });
        cy.wait("@getAutoHideSop");

        // op-5 is auto-hidden while op-4 returns to Optional Specialty (S.1), total = 22, Specialty = 8
        cy.get('[data-testid="training-flow-customized-badge"]')
            .should("be.visible")
            .and("contain.text", "1 hidden");
        cy.get('[data-testid="training-track-btn-operator"]').should("contain.text", "1/5");
        cy.get('[data-testid="training-track-btn-specialty"]').should("contain.text", "1/8");
        cy.get('[data-testid="training-lab-chip-op-5"]').should("not.exist");
        cy.get('[data-testid="training-lab-chip-op-4"]').should("be.visible").and("contain.text", "S.1");
    });

    it("renders live Academy seat/expiry/drain banners, interactive drills, related videos (#38-#44), and SHA-256 certificate + JSON progress import", () => {
        const sandboxState: any = {
            sandboxMode: true,
            academyMode: true,
            academyOwner: "Alex Rivera",
            academyControlBase: "/_academy/api/session",
            academyIdleTtlMinutes: 30,
            oscarVersion: "4.6.4",
            ttlMinutes: 240,
            startedEpochSeconds: Math.floor(Date.now() / 1000) - 300,
            remainingSeconds: 240,
            activeTrack: "operator",
            availableTracks: ["operator", "supervisor", "admin", "specialty"],
            demoLaneIds: ["DemoLane01", "DemoLane02"],
            verification: {
                configuredLaneCount: 2,
                onlineLaneCount: 2,
                lanesWithCameraCount: 2,
                lanesWithOcrCount: 1,
                operationalViewCount: 1,
                totalOccupancies: 2,
                gammaAlarmCount: 1,
                neutronAlarmCount: 0,
                emlCode9999Count: 0,
                extendedCode9998Count: 0,
                activeFaultOrTamper: false,
                operatorAdjudicatedCount: 1,
                adjudicatedWithEvidenceCount: 1,
                adjudicatedWithVehicleIdCount: 1,
                multiPassVehicleCount: 0,
                generatedReportCount: 0,
                offlineMapActive: false,
                policyPackActive: false,
                cargoUffEnabled: true,
                cargoUffIndexedCount: 1,
                sopPackActive: true,
                practiceUserOrTokenCount: 1,
                upsConfigured: true,
                upsDrillTriggered: false,
                simulatedUpsState: "NONE",
                healthActiveIndicatorCount: 3,
                healthAcknowledgedCount: 0,
                mysteryDrillsCompletedCount: 0,
                mysteryDrillActive: false,
            },
        };

        cy.intercept("GET", "**/oscar/sandbox/active", { statusCode: 200, body: sandboxState }).as("getSandboxActive");
        cy.intercept("GET", "**/oscar/sandbox/presence", { statusCode: 200, body: { sessions: [] } });
        cy.intercept("POST", "**/oscar/sandbox/presence", { statusCode: 200, body: { sessions: [] } });
        cy.intercept("GET", "**/oscar/extensions/sop", { statusCode: 200, body: { activeSource: "built-in", customActive: false } });
        cy.intercept("GET", "/_academy/api/status", {
            statusCode: 200,
            body: {
                academyMode: true,
                authMode: "hub",
                status: "ready",
                phase: "ready",
                activeSessions: 2,
                maxSessions: 6,
                effectiveMaxSessions: 4,
                configuredMaxSessions: 6,
                waitingCount: 1,
                queueLength: 1,
                draining: true,
                drainReason: "Scheduled v4.6.4 image refresh",
                drainDeadlineEpoch: Math.floor(Date.now() / 1000) + 600,
                idleExpiresAtEpoch: Math.floor(Date.now() / 1000) + 240,
                expiresAtEpoch: Math.floor(Date.now() / 1000) + 14400,
            },
        }).as("getAcademyPoolStatus");

        const injectedScenarios: string[] = [];
        cy.intercept("POST", "**/oscar/sandbox/inject", (req) => {
            injectedScenarios.push(req.body?.scenario);
            req.reply({
                statusCode: 200,
                body: {
                    ok: true,
                    message: "Injected",
                    drillId: req.body?.scenario === "mystery_triage" ? "drill-464-1" : undefined,
                    hidden: req.body?.scenario === "mystery_triage",
                    estimatedDurationSeconds: req.body?.scenario === "mystery_triage" ? 0 : undefined,
                },
            });
        }).as("injectDrill");

        cy.intercept("POST", "**/oscar/sandbox/stage-track", {
            statusCode: 200,
            body: sandboxState,
        }).as("stageTrack464");

        cy.intercept("POST", "**/oscar/sandbox/mystery-grade", (req) => {
            req.reply({
                statusCode: 200,
                body: {
                    ok: true,
                    passed: true,
                    revealedScenario: "norm_eml",
                    rationale: "Elevated broad gamma across all 4 panels matches K-40 NORM cargo.",
                    mysteryDrillsCompletedCount: 1,
                },
            });
        }).as("gradeMystery");

        let capturedCertPayload: any = null;
        cy.intercept("POST", "**/oscar/sandbox/certificate", (req) => {
            capturedCertPayload = req.body;
            req.reply({
                statusCode: 200,
                headers: {
                    "content-type": "application/pdf",
                    "X-OSCAR-Certificate-SHA256": "a".repeat(64),
                },
                body: "%PDF-1.4\n%mock\n",
            });
        }).as("downloadCert464");

        cy.window().then((win) => {
            win.sessionStorage.setItem("oscar.training.welcomeDismissed.v1", "1");
        });

        cy.mount(
            <LanguageProvider>
                <TrainingCoachDock
                    status={sandboxState}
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

        cy.wait("@getAcademyPoolStatus");

        // Live Academy seat counter + waiting count, 5-min expiry banner, and maintenance drain banner
        cy.get('[data-testid="academy-seats-in-use-line"]')
            .should("be.visible")
            .and("contain.text", "Seats in use: 2 / 4")
            .and("contain.text", "1 waiting");
        cy.get('[data-testid="academy-expiry-warning-banner"]').should("be.visible");
        cy.get('[data-testid="academy-drain-banner"]')
            .should("be.visible")
            .and("contain.text", "Scheduled v4.6.4 image refresh");

        // Blind Mystery Alarm Triage inside op-2: neutral empty defaults, Code 4 (NORM) / Code 5 (Declared Shipment), zero snake_case leak
        cy.get('[data-testid="training-lab-chip-op-2"]').click();
        cy.get('[data-testid="training-mystery-drill-card"]').should("be.visible");
        cy.get('[data-testid="training-inject-mystery_triage"]').click();
        cy.wait("@injectDrill").then(() => {
            expect(injectedScenarios).to.include("mystery_triage");
        });
        cy.get('[data-testid="training-mystery-inspect-event-log-btn"]').should("be.visible");
        cy.get('[data-testid="training-mystery-watch-live-btn"]').should("be.visible");
        cy.get('[data-testid="training-mystery-grade-btn"]').should("be.disabled");
        cy.get('[data-testid="training-mystery-code-select"]').click();
        cy.contains('[role="option"]', "Code 5 (Declared Shipment)").should("be.visible");
        cy.contains('[role="option"]', "Code 4 (NORM)").click();
        cy.get('[data-testid="training-mystery-grade-btn"]').should("be.disabled");
        cy.get('[data-testid="training-mystery-secondary-select"]').click();
        cy.contains('[role="option"]', "None").click();
        cy.get('[data-testid="training-mystery-grade-btn"]').should("not.be.disabled").click();
        cy.wait("@gradeMystery");
        cy.get('[data-testid="training-mystery-grade-result"]')
            .should("contain.text", "K-40")
            .and("not.contain.text", "norm_eml");

        // Multi-video switcher chips & live Supervisor Health diagnostic seeder
        cy.get('[data-testid="training-track-btn-supervisor"]').click();
        cy.get('[data-testid="training-track-switch-confirm-btn"]').click();
        cy.get('[data-testid="training-lab-chip-sup-health"]').click();
        cy.get('[data-testid="training-inject-seed_health_demo"]').click();
        cy.wait("@injectDrill").then(() => {
            expect(injectedScenarios).to.include("seed_health_demo");
        });
        cy.get('[data-testid="training-lab-chip-sup-2"]').click();
        cy.get('[data-testid="training-lab-watch-video-cta"]').click();
        cy.get('[data-testid="training-related-videos-strip"]').should("be.visible");
        cy.get('[data-testid="training-video-chip-39"]').should("be.visible");

        // Specialty track UPS power-loss drill auto-verifies spec-ups-offline!
        cy.get('[data-testid="training-track-btn-specialty"]').click();
        cy.get('[data-testid="training-lab-chip-spec-ups-offline"]').click();
        cy.get('[data-testid="training-inject-ups_on_battery"]').click();
        cy.wait("@injectDrill").then(() => {
            expect(injectedScenarios).to.include("ups_on_battery");
        });
        cy.get('[data-testid="training-active-lab-status"]').should("contain.text", "Verified");

        // Localized Print HTML certificate + JSON export/import + SHA-256 PDF provenance payload
        cy.get('[data-testid="training-print-localized-certificate-btn"]').should("be.visible");
        cy.get('[data-testid="training-export-progress-btn"]').should("be.visible");
        cy.get('[data-testid="training-import-progress-btn"]').should("be.visible");
        cy.get('[data-testid="training-download-certificate-btn"]').click();
        cy.wait("@downloadCert464").then(() => {
            expect(capturedCertPayload.totalVisibleLabs).to.equal(23);
            const upsEntry = capturedCertPayload.completedLabs.find((l: any) => l.canonicalId === "spec-ups-offline");
            expect(upsEntry, "spec-ups-offline entry in certificate payload").to.exist;
            expect(upsEntry.canonicalTitle).to.be.a("string").and.not.be.empty;
        });
    });
});
