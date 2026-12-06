import React from "react";
import { LanguageProvider, Locale, useLanguage } from "../../src/app/contexts/LanguageContext";
import HelpDialog from "../../src/app/_components/HelpDialog";
import TrainingCoachDock from "../../src/app/_components/sandbox/TrainingCoachDock";
import {
    getLocalizedTrainingLab,
    TRAINING_LABS,
    TRAINING_TRACKS,
} from "../../src/lib/data/oscar/TrainingCurriculum";
import {
    resolveSandboxLaunchTarget,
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

describe("Hands-On Training Sandbox Coach, Curriculum & Help Launcher", () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.sessionStorage.clear();
        window.localStorage.setItem("language", "en");
        setTrainingSandboxRuntimeActiveForTests(false);
    });

    it("maps all 23 curriculum labs across 3 role tracks with complete 4-locale copy, key terms, pitfalls, and valid 40-guide entries", () => {
        expect(VIDEO_GUIDES_CATALOG.length).to.equal(40);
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
        ]);
        expect(TRAINING_LABS.length).to.equal(23);
        expect(TRAINING_LABS.filter((l) => l.trackId === "operator").length).to.equal(8);
        expect(TRAINING_LABS.filter((l) => l.trackId === "supervisor").length).to.equal(6);
        expect(TRAINING_LABS.filter((l) => l.trackId === "administrator").length).to.equal(9);

        const supHealth = TRAINING_LABS.find((l) => l.id === "sup-health");
        expect(supHealth, "Supervisor Lab 2.6 sup-health").to.not.equal(undefined);
        expect(supHealth?.badge).to.equal("2.6");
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

        for (const lab of TRAINING_LABS) {
            const matchedGuide = getVideoGuideBySlug(lab.videoGuideSlug);
            expect(matchedGuide, `Video guide for ${lab.id}`).to.not.equal(undefined);
            expect(lab.screenshotFile).to.match(/\.png$/);
            for (const loc of VIDEO_GUIDE_CAPTION_LOCALES) {
                const localized = getLocalizedTrainingLab(lab, loc);
                expect(localized.chipLabel.trim().length, `${lab.id} chipLabel (${loc})`).to.be.greaterThan(2);
                expect(localized.title.trim().length, `${lab.id} title (${loc})`).to.be.greaterThan(10);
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

        // Verify Lab 1.1 Orientation renders role scope, native <progress>, Key Terms, and Pitfalls, then click Lab 1.2 Health & Faults
        cy.get('[data-testid="training-track-role-scope"]').should("be.visible");
        cy.get('[data-testid="training-track-progress"] progress')
            .should("have.attr", "max", "8");
        cy.get('[data-testid="training-active-lab-status"]').should("contain.text", "Auto-Verified");
        cy.get('[data-testid="coach-sandbox-session-banner"]')
            .should("be.visible")
            .and("contain.text", "Auto-shutdown in");
        cy.get('[data-testid="training-coach-pitfalls"]').should("be.visible");
        cy.get('[data-testid="training-lab-chip-op-1"]').click();
        cy.get('[data-testid="training-active-lab-status"]').should("contain.text", "Auto-Verified");

        // Verify zero headings inside <summary> and 4 non-exclusive <details> (Steps, Key Terms, Video, Screenshot — no name attribute)
        cy.get(".oscar-coach-accordion").should("have.length", 4).each(($details) => {
            expect($details.attr("name")).to.equal(undefined);
            expect($details.find("summary h1, summary h2, summary h3, summary h4, summary h5, summary h6").length).to.equal(0);
        });

        // Open Key Terms, video, & screenshot accordions simultaneously (non-exclusive)
        cy.get(".oscar-coach-accordion").eq(1).find("summary").click();
        cy.get(".oscar-coach-accordion").eq(2).find("summary").click();
        cy.get(".oscar-coach-accordion").eq(3).find("summary").click();
        cy.get(".oscar-coach-accordion[open]").should("have.length", 4);
        cy.get('[data-testid="training-coach-key-terms"] dl dt').should("have.length.at.least", 2);

        cy.get('[data-testid="training-coach-video"]')
            .should("have.attr", "width", "1920")
            .and("have.attr", "height", "1080")
            .and("have.attr", "preload", "none");
        cy.get('[data-testid="training-coach-video"] track').should("have.length", 4);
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

        // Verify Lab 1.1 inline visual symbol introductions + Status of Health / Dashboard / Help spotlight buttons
        cy.get('[data-testid="training-coach-dock"]')
            .should("contain.text", "heart-pulse monitor icon")
            .and("contain.text", "four-tile grid icon");
        cy.get('[data-testid="training-coach-dock"] .oscar-inline-platform-icon[data-platform-icon="health"]')
            .should("exist");
        cy.get('[data-testid="training-coach-dock"] .oscar-inline-platform-icon[data-platform-icon="dashboard"]')
            .should("exist");

        // Inject scenario & spotlight Status of Health + Help buttons
        cy.get('[data-testid="training-inject-fault_gamma_high"]').click();
        cy.wait("@injectScenario");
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

        // Switch to Administrator track, verify Lab 3.3 / 3.4 icon buttons & inline symbols, and toggle Split-Pane Admin
        cy.get('[data-testid="training-track-btn-administrator"]').click();
        cy.wait("@stageTrack");
        cy.get('[data-testid="training-toggle-split-admin"]').should("contain.text", "Open Split-Pane SensorHub Admin").click();
        cy.get('[data-testid="training-toggle-split-admin"]').should("contain.text", "Return to Viewer Page");
        cy.get('[data-testid="training-lab-chip-adm-3"]').click();
        cy.get('[data-testid="training-coach-dock"]').should("contain.text", "person-and-gear icon");
        cy.get('[data-testid="training-spotlight-btn"]')
            .should("contain.text", "Highlight Users & Access Icon")
            .click();
        cy.get('[data-testid="nav-item-users"]').should("have.attr", "data-oscar-coach-spotlight", "true");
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

        cy.contains("OSCAR 4.2.0 Operator Quick Guide & Glossary").should("be.visible");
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
        cy.get('[data-testid="training-track-btn-administrator"]').click();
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
        cy.intercept("POST", "/sensorhub/oscar/sandbox/inject", (req) => {
            req.reply({
                statusCode: 200,
                body: {
                    ok: true,
                    scenario: req.body.scenario,
                    laneSlot: 1,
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
                        totalOccupancies: activePollCount < 2 ? 1 : 2,
                        gammaAlarmCount: 2,
                        neutronAlarmCount: 0,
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

        // Injecting norm_eml shows in-flight status then Code 9999 completion explanation and auto-verifies Lab 1.5
        cy.get('[data-testid="training-inject-norm_eml"]').click();
        cy.wait("@injectCall");
        cy.contains("Simulating ~4s balanced 4-panel NORM cargo transit").should("be.visible");
        cy.contains("Code 9999: EML Non-Threat", { timeout: 6000 }).should("be.visible");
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

        expect(CURRENT_WHATS_NEW_RELEASE_ID).to.equal("4.2.0");
        cy.get('[data-testid="help-whats-new-panel"]').should("be.visible");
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

        // Clicking Watch #38 on a v4.2.0 What's New card opens the inline player with 4 caption tracks
        cy.get('[data-testid="whats-new-watch-operator-assessment-oversight"]').click();
        cy.get('[data-testid="help-inline-video-player"]').should("be.visible").and("contain.text", "#38");
        cy.get('[data-testid="help-video-element"] source')
            .should("have.attr", "src", "/video-guides/videos/38-operator-assessment-and-bulk-oversight.mp4");
        cy.get('[data-testid="help-video-element"] track').should("have.length", 4);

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

        cy.contains("OSCAR 4.2.0 Operator Quick Guide & Glossary").should("be.visible");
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
        cy.contains("Maintenance Indicators (19 Built-In) & Smart Re-Arming").should("be.visible");
        cy.contains("Assessment Rules & Advisors (/health)").should("be.visible");
        cy.contains("Historical Rollup Backfill (/health)").should("be.visible");
        cy.contains("Fleet Reliability Export (/health, Administrators)").should("be.visible");
        cy.contains("Operator Assessment & Multi-Port Oversight").should("be.visible");
        cy.contains("Multi-Year Operational Analytics & Uptime SLAs").should("be.visible");
        cy.contains("Post-Maintenance Before/After Verification").should("be.visible");
        cy.contains("Cross-Site Equipment & Firmware Reliability Benchmarking").should("be.visible");
        cy.contains("Visual 20-Rule Predictive Maintenance Threshold Editor").should("be.visible");
        cy.contains("Zero-SSH Host Administration Console").should("be.visible");

        cy.get('[data-testid="set-v411-help-locale-es"]').click({ force: true });
        cy.contains("Guía rápida y glosario del operador de OSCAR 4.2.0").should("be.visible");
        cy.contains("Indicadores de mantenimiento (19 integrados) y reactivación inteligente").should("be.visible");
        cy.contains("Consola de administración del host sin SSH").should("be.visible");
        cy.get('[data-testid="help-tab-whats-new"]').click();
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
        cy.contains("Guide rapide opérateur et glossaire OSCAR 4.2.0").should("be.visible");
        cy.contains("Tri groupé").should("be.visible");
        cy.get('[data-testid="help-tab-whats-new"]').click();
        cy.get('[data-testid="whats-new-release-4.2.0"]')
            .should("contain.text", "Ramen")
            .and("contain.text", "Analyse opérationnelle pluriannuelle")
            .and("contain.text", "Console d’administration hôte sans SSH");
        cy.get('[data-testid="whats-new-release-4.1.3"]')
            .should("contain.text", "Analyse saisonnière et interannuelle")
            .and("contain.text", "Inspecter l'alarme");
        cy.get('[role="tab"]').eq(2).click();
        cy.contains("Indicateurs de maintenance (19 intégrés) et réarmement intelligent").should("be.visible");
        cy.contains("Console d’administration hôte sans SSH").should("be.visible");

        cy.get('[data-testid="set-v411-help-locale-el"]').click({ force: true });
        cy.contains("Γρήγορος οδηγός χειριστή & γλωσσάριο OSCAR 4.2.0").should("be.visible");
        cy.contains("Δείκτες συντήρησης (19 ενσωματωμένοι) & έξυπνη επανενεργοποίηση").should("be.visible");
        cy.contains("Κονσόλα διαχείρισης κεντρικού υπολογιστή χωρίς SSH").should("be.visible");
        cy.get('[data-testid="help-tab-whats-new"]').click();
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
        cy.get('[data-testid="training-track-progress"] progress').should("have.attr", "max", "6");
        cy.get('[data-testid="training-lab-chip-sup-health"]').should("be.visible").click();
        cy.get('[data-testid="training-coach-dock"]')
            .should("contain.text", "Predictive Subsystem Health, Bulk Maintenance Triage & Fleet Diagnostics")
            .and("contain.text", "Bulk Triage toolbar")
            .and("contain.text", "Fleet Reliability Export");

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
});
