/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import React from "react";
import {Chart} from "chart.js";
import {ThemeProvider, useTheme} from "@mui/material";
import {configureStore} from "@reduxjs/toolkit";
import {Provider} from "react-redux";
import {LanguageProvider, useLanguage} from "@/app/contexts/LanguageContext";
import {
    THEME_MODE_STORAGE_KEY,
    ThemeModeProvider,
    useThemeMode,
} from "@/app/contexts/ThemeModeContext";
import {DataSourceContext} from "@/app/contexts/DataSourceContext";
import {getTheme} from "@/app/style/theme";
import {preloadAllLocaleBundles} from "@/lib/i18n/localeLoader";
import LaneWebRelayDialog from "@/app/_components/webrelay/LaneWebRelayDialog";
import AdminLanesPanel from "@/app/_components/admin/panels/AdminLanesPanel";
import {SafeMarkdownBlocks} from "@/app/_components/admin/ModuleReadmeDrawer";
import SopTrainingFlowEditor from "@/app/_components/extensions/panels/SopTrainingFlowEditor";
import OcrExtensionPanel from "@/app/_components/extensions/panels/OcrExtensionPanel";
import {getExtUiCopy} from "@/app/_components/extensions/extensionTypes";
import UsersRolesPanel from "@/app/_components/users/panels/UsersRolesPanel";
import FederationTokensPanel from "@/app/_components/users/panels/FederationTokensPanel";
import {getUsersAccessCopy} from "@/app/_components/users/usersAccessTypes";
import {NavbarNavigationDrawer} from "@/app/_components/navbar/NavbarNavigationDrawer";
import {NavbarAccountAndUtilityControls} from "@/app/_components/navbar/NavbarAccountAndUtilityControls";
import {NavbarSettingsMenu} from "@/app/_components/navbar/NavbarSettingsMenu";
import HostAdminConsole from "@/app/_components/health/HostAdminConsole";
import FleetHealthMatrixHeatmap from "@/app/_components/health/FleetHealthMatrixHeatmap";
import UsbBackupManager from "@/app/_components/usb-backups/UsbBackupManager";
import AlarmTransferCharts from "@/app/_components/alarm-transfer/AlarmTransferCharts";
import {
    alarmQrRasterLayout,
    computeViewportBoundedQrMaxPixels,
} from "@/lib/data/oscar/AlarmQrRaster";
import {applyChartThemeToOptions, getOscarChartPalette} from "@/app/utils/chartTheme";
import {getDefaultSopPack} from "@/lib/data/oscar/DefaultSopPack";
import {TRAINING_COACH_UI} from "@/lib/data/oscar/TrainingCurriculum";
import type {AlarmTransferPayload} from "@/lib/data/oscar/AlarmQrTransfer";
import HealthPage from "@/app/health/page";
import NationalDatePicker from "@/app/_components/national/NationalDatePicker";
import laneReducer, {setLaneMap} from "@/lib/state/OSCARLaneSlice";

describe("OSCAR v4.6.6 Wave C — Admin, Health, Theme, Charts, A11y & RTL Excellence", () => {
    before(() => {
        cy.wrap(preloadAllLocaleBundles());
    });

    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        localStorage.setItem("language", "en");
        delete document.documentElement.dataset.oscarCoachDocked;
        delete document.documentElement.dataset.colorScheme;
        document.documentElement.style.colorScheme = "";
        document.documentElement.dir = "ltr";
        document.documentElement.lang = "en";
    });

    afterEach(() => {
        delete document.documentElement.dataset.oscarCoachDocked;
        delete document.documentElement.dataset.colorScheme;
        document.documentElement.style.colorScheme = "";
        document.documentElement.dir = "ltr";
        document.documentElement.lang = "en";
    });

    it("P0-5: keeps LaneWebRelayDialog open with unstable inline onUpdated callbacks in both modal and docked Coach modes", () => {
        const lane01 = {
            laneUid: "urn:osh:system:lane:lane-01",
            laneName: "Lane01",
            enabled: true,
            mode: "AUTO",
            primaryOnline: true,
            ancillaryEnabled: false,
            ancillaryOnline: false,
            primaryHost: "198.51.100.21",
            primaryPort: 80,
            ancillaryHost: "",
            ancillaryPort: 80,
            username: "admin",
            passwordConfigured: true,
            alarmPulseSeconds: 5,
            suppressExtendedOccupancyGamma: true,
            soundOnNeutronAlarm: false,
            pollIntervalSeconds: 10,
            manualLatchActive: false,
            triggeredAlarmCount: 1,
            suppressedEmlCount: 0,
            suppressedExtendedOccupancyCount: 0,
            lastActionSummary: "Loaded",
            lastActionAt: "2026-12-30T00:00:00Z",
            primaryState: {
                online: true,
                relay1: 1,
                relay2: 1,
                relay3: 0,
                relay4: 0,
                latencyMs: 2,
                endpointPath: "/stateFull.xml",
                error: "",
            },
        };

        cy.intercept("GET", "/sensorhub/oscar/webrelay/status*", {
            statusCode: 200,
            body: {isAdmin: true, lanes: [lane01]},
        }).as("loadWrStatus");

        function UnstableCallerHarness() {
            const [open, setOpen] = React.useState(true);
            const [updates, setUpdates] = React.useState(0);
            return (
                <LanguageProvider>
                    <div data-testid="wr-open-flag">{String(open)}</div>
                    <div data-testid="wr-update-count">{updates}</div>
                    <LaneWebRelayDialog
                        open={open}
                        initialLaneNameOrUid="Lane01"
                        onClose={() => setOpen(false)}
                        onUpdated={() => setUpdates((c) => c + 1)}
                    />
                </LanguageProvider>
            );
        }

        cy.mount(<UnstableCallerHarness />);
        cy.wait("@loadWrStatus");

        // Must remain open in modal mode even after inline onUpdated triggered parent re-render
        cy.get('[data-testid="wr-update-count"]').should("contain.text", "1");
        cy.get('[data-testid="wr-open-flag"]').should("contain.text", "true");
        cy.get('[data-testid="lane-webrelay-dialog"]').should(($dlg) => {
            expect($dlg[0]?.hasAttribute("open")).to.equal(true);
            expect(($dlg[0] as HTMLDialogElement).matches(":modal")).to.equal(true);
        });

        // Docking Training Coach switches modality via show() without self-closing!
        cy.then(() => {
            document.documentElement.dataset.oscarCoachDocked = "true";
        });
        cy.get('[data-testid="lane-webrelay-docked-backdrop"]').should("be.visible");
        cy.get('[data-testid="wr-open-flag"]').should("contain.text", "true");
        cy.get('[data-testid="lane-webrelay-dialog"]').should(($dlg) => {
            expect($dlg[0]?.hasAttribute("open")).to.equal(true);
            expect(($dlg[0] as HTMLDialogElement).matches(":modal")).to.equal(false);
        });

        // Genuine user Close button dismisses cleanly
        cy.get('[data-testid="webrelay-btn-close"]').click();
        cy.get('[data-testid="wr-open-flag"]').should("contain.text", "false");
    });

    it("2a & 2c: renders Add Lane validation error inside the open modal and conditions Edit Lane / Delete Danger Zone on autoDelete", () => {
        const laneWithAutoDelete = {
            id: "lane-1",
            name: "Lane01",
            uniqueID: "urn:osh:system:lane:lane-01",
            moduleClass: "com.botts.impl.system.lane.LaneSystem",
            state: "STARTED",
            started: true,
            autoStart: true,
            operationalViewKeys: ["north-gate"],
            extendedOccupancyThresholdMinutes: 2,
            autoDelete: true,
            location: null,
            rpm: {type: "RAPISCAN", configClass: "RapiscanRPMConfig", remoteHost: "198.51.100.11", remotePort: 1601, started: true, connected: true},
            cameras: [],
            ocrConfig: null,
            webRelay: {
                enabled: false,
                mode: "AUTO",
                primaryHost: "",
                primaryPort: 80,
                ancillaryEnabled: false,
                ancillaryHost: "",
                ancillaryPort: 80,
                hasPassword: false,
                alarmPulseSeconds: 5,
                suppressExtendedOccupancyGamma: true,
                soundOnNeutronAlarm: false,
            },
            config: {id: "lane-1", name: "Lane01", autoDelete: true},
        };

        cy.intercept("GET", "**/admin/lanes*", {
            statusCode: 200,
            body: {
                lang: "en",
                dir: "ltr",
                count: 1,
                operationalViews: ["north-gate"],
                lanes: [laneWithAutoDelete],
            },
        }).as("getAdminLanes");

        cy.intercept("GET", "**/admin/modules/lane-1*", {
            statusCode: 200,
            body: {
                id: "lane-1",
                name: "Lane01",
                canDelete: true,
                lockedFields: [],
                config: {name: "Lane01", autoDelete: true},
                schema: {
                    title: "Lane Configuration",
                    fields: [
                        {name: "name", label: "Lane Name", type: "string", required: true},
                        {name: "autoDelete", label: "Delete Data on Lane Removal", type: "boolean"},
                    ],
                },
            },
        }).as("getLaneDetail");

        const copy: Record<string, string> = {
            loadError: "Load failed",
            saveError: "Save failed",
            laneNameRequired: "Lane name is required.",
            addLane: "Add Lane",
            exportCsv: "Export CSV",
            importCsv: "Import CSV",
            refresh: "Refresh",
            loading: "Loading",
            noLanes: "No lanes",
            lanesTableCaption: "Lanes",
            searchLanesPlaceholder: "Search",
            filterByView: "View",
            allViews: "All",
            colLane: "Lane",
            colViews: "Views",
            colRpm: "RPM",
            colCameras: "Cameras",
            colWebRelay: "WebRelay",
            colOcrEml: "OCR/EML",
            colState: "State",
            colActions: "Actions",
            edit: "Edit",
            delete: "Delete",
            cancel: "Cancel",
            create: "Create",
            saveAndApply: "Save & Apply",
            editLaneTitle: "Edit Lane",
            confirmDeleteTitle: "Confirm Delete",
            confirmDeleteLaneBody: "Delete {name}?",
            rpmHostLabel: "RPM Host",
            rpmPortLabel: "RPM Port",
            operationalViewsCsvLabel: "Operational Views",
            stateStarted: "Started",
            stateStopped: "Stopped",
            start: "Start",
            stop: "Stop",
            restart: "Restart",
            webrelayBtn: "WebRelay",
        };
        const schemaLabels: any = {
            managedInUsersAlert: "",
            openUsersConsole: "",
            secretStoredBadge: "",
            secretLeaveBlankHint: "",
            clearSecretLabel: "",
            addItem: "Add",
            removeItem: "Remove",
            subtypeLabel: "Type",
            noneSelected: "None",
            showPasswordAria: "Show",
            hidePasswordAria: "Hide",
            mapKeyLabel: "Key",
            mapValueLabel: "Value",
            lockedInfraFieldBadge: "Locked",
            lockedInfraBanner: "Locked",
        };

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <AdminLanesPanel locale="en" copy={copy} schemaLabels={schemaLabels} />
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.wait("@getAdminLanes");

        // 2a: Validation error must appear INSIDE the open Add Lane dialog
        cy.get('[data-testid="admin-add-lane-btn"]').click();
        cy.get('[data-testid="admin-lane-create-dialog"]').should("have.attr", "open");
        cy.get('[data-testid="admin-lane-create-submit"]').click();
        cy.get('[data-testid="admin-lane-create-dialog"]').within(() => {
            cy.get('[data-testid="admin-lane-create-error"]')
                .should("be.visible")
                .and("contain.text", "Lane name is required.");
        });
        cy.get('[data-testid="admin-lanes-error"]').should("not.exist");
        cy.get('[data-testid="admin-lane-create-dialog"] button').contains("Cancel").click();

        // 2c: Edit Lane Danger Zone displays destructive warning when autoDelete is ON
        cy.get('[data-testid="admin-lane-edit-lane-1"]').click();
        cy.wait("@getLaneDetail");
        cy.get('[data-testid="admin-lane-danger-zone"]')
            .should("contain.text", "Delete Data on Lane Removal is ENABLED")
            .and("not.contain.text", "preserving all historical");

        // Clicking Delete from Edit Lane shows destructive warning inside Confirm Delete dialog
        cy.get('[data-testid="admin-lane-danger-delete-btn"]').click();
        cy.get('[data-testid="admin-lane-delete-autodelete-warning"]')
            .should("be.visible")
            .and("contain.text", "Delete Data on Lane Removal is ENABLED");
    });

    it("2b: SafeMarkdownBlocks renders tables, bold, italic, blockquotes, lists, safe https links, and locale README switching without raw tokens", () => {
        const onSelectLocale = cy.stub().as("onSelectLocale");
        const md = [
            "# Operator Manual",
            "",
            "Switch language: [Español](README_es.md) | [Docs](https://example.org/oscar) | [Blocked](javascript:alert(1))",
            "",
            "> **Warning:** Always verify *neutron* rates with `oscar-ctl`.",
            "",
            "| Field | Default |",
            "| --- | --- |",
            "| `autoDelete` | **false** |",
            "",
            "1. Open `/admin/`",
            "2. Review **Lane** config",
            "",
            "---",
        ].join("\n");

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <div data-testid="md-root">
                    <SafeMarkdownBlocks markdown={md} onSelectLocale={onSelectLocale} />
                </div>
            </ThemeProvider>,
        );

        cy.get('[data-testid="md-root"]').within(() => {
            cy.get("table thead th").should("have.length", 2);
            cy.get("table tbody td strong").should("contain.text", "false");
            cy.get("blockquote strong").should("contain.text", "Warning:");
            cy.get("blockquote em").should("contain.text", "neutron");
            cy.get("ol li").should("have.length", 2);
            cy.get('a[href="https://example.org/oscar"]')
                .should("have.attr", "target", "_blank")
                .and("have.attr", "rel", "noopener noreferrer");
            cy.get('a[href^="javascript:"]').should("not.exist");
            cy.contains("Blocked").should("be.visible");
            cy.get('[data-testid="readme-locale-link-es"]').click();
        });
        cy.get('[data-testid="md-root"]').invoke("text").should((txt) => {
            expect(txt).to.not.include("**");
            expect(txt).to.not.include("| --- |");
        });
        cy.get("@onSelectLocale").should("have.been.calledOnceWith", "es");
    });

    it("2d: SopTrainingFlowEditor resolves localized human lab titles via lazy useTrainingPack instead of raw slugs", () => {
        const activeSop = {
            customActive: false,
            source: "default",
            pack: getDefaultSopPack(),
            siteFeatures: {cargoUffEnabled: true},
        };

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <SopTrainingFlowEditor
                        language="en"
                        activeSop={activeSop as any}
                        busy={false}
                        onSaveTrainingFlow={cy.stub().resolves()}
                    />
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.get('[data-testid="sop-flow-note-lab-select"] option').should(($opts) => {
            const labels = [...$opts].map((o) => o.textContent || "");
            expect(labels.length).to.be.greaterThan(5);
            // None of the options should degrade to a raw slug like "op-0" or "adm-1"
            expect(labels.some((l) => /\bop-0\b|\badm-1\b/.test(l))).to.equal(false);
            expect(labels.some((l) => l.includes("Orientation") || l.includes("Adjudicat") || l.includes("Dashboard"))).to.equal(true);
        });
    });

    it("2e: wraps UsersRolesPanel Actions cleanly at 1366x768 and clears revoked federation token banner", () => {
        cy.viewport(1366, 768);
        const copy = getUsersAccessCopy("en");
        const users = [
            {
                username: "gate.op",
                displayName: "Gate Operator Very Long Display Name",
                role: "operator" as const,
                enabled: true,
                allowedViews: ["north-gate", "south-gate", "cargo-lane"],
                mustChangePassword: true,
                passkeyCount: 1,
                activeSessions: 2,
                lastLoginAt: Date.now(),
                authSource: "local" as const,
            },
        ];

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <UsersRolesPanel
                    locale="en"
                    copy={copy}
                    bulkCopy={{bulkBtn: "Bulk Enroll", qrInviteBtn: "QR Invite"}}
                    session={{username: "admin", isAdmin: true} as any}
                    passkeyData={null}
                    users={users as any}
                    validExternalConsoleUrl={null}
                    oneTimeTempPassword={null}
                    setOneTimeTempPassword={cy.stub()}
                    showPasswords={false}
                    onOpenBulkEnroll={cy.stub()}
                    onOpenOnboardingPack={cy.stub()}
                    onCopyText={cy.stub()}
                    onSetBanner={cy.stub()}
                    onReloadAll={cy.stub().resolves()}
                />
            </ThemeProvider>,
        );

        cy.contains("button", copy.deleteBtn).should("be.visible").then(($btn) => {
            const rect = $btn[0].getBoundingClientRect();
            expect(rect.right).to.be.at.most(1366);
        });

        // Revoking a freshly minted federation token clears the one-time token banner immediately
        cy.intercept("DELETE", "**/federation-tokens/tok-1*", {statusCode: 200, body: {ok: true}}).as("revokeFed");
        cy.intercept("POST", "**/federation-tokens/tok-1/revoke*", {statusCode: 200, body: {ok: true}}).as("revokeFedPost");

        function FedTokenHarness() {
            const [oneTime, setOneTime] = React.useState<{id?: string; label: string; token: string} | null>({
                id: "tok-1",
                label: "HQ Viewer",
                token: "oscar_fed_secret_abc123",
            });
            return (
                <ThemeProvider theme={getTheme("light")}>
                    <FederationTokensPanel
                        locale="en"
                        copy={copy}
                        federationTokens={[
                            {
                                id: "tok-1",
                                label: "HQ Viewer",
                                role: "viewer",
                                tokenPrefix: "oscar_fed_sec",
                                createdAt: Date.now(),
                                lastUsedAt: 0,
                                expiresAt: 0,
                                enabled: true,
                            } as any,
                        ]}
                        scopedHref={(p) => p}
                        oneTimeFedToken={oneTime}
                        setOneTimeFedToken={setOneTime}
                        onCopyText={cy.stub()}
                        onSetBanner={cy.stub()}
                        onReloadAll={cy.stub().resolves()}
                    />
                </ThemeProvider>
            );
        }

        cy.mount(<FedTokenHarness />);
        cy.contains("oscar_fed_secret_abc123").should("be.visible");
        cy.contains("button", copy.revokeBtn).click();
        cy.get('[role="dialog"]').contains("button", copy.revokeBtn).click();
        cy.contains("oscar_fed_secret_abc123").should("not.exist");
    });

    it("2f, 4c & 4d: exposes collapsed nav aria-label with single tab stop, hides collapsed close button, preserves Arabic RTL Administrator label, and localizes OcrExtensionPanel", () => {
        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <NavbarNavigationDrawer
                        isDesktop
                        drawerOpen={false}
                        onDrawerClose={cy.stub()}
                        isAdmin
                        scopedHref={(p) => p}
                        navPages={[]}
                        onOpenAddPage={cy.stub()}
                        scopedViewDropdown={{visible: false, options: [], showAllOption: true} as any}
                        scopedSelectValue="all"
                        activeViewKey={null}
                        totalCatalogLaneCount={10}
                        onScopedViewChange={cy.stub()}
                        sandboxMode={false}
                        coachOpen={false}
                        onToggleCoach={cy.stub()}
                        coachUi={TRAINING_COACH_UI.en}
                        authenticatedUsername="admin"
                        displayName="Administrator"
                        onLogout={cy.stub()}
                        t={(k) => k}
                    />
                </LanguageProvider>
            </ThemeProvider>,
        );

        // No hidden close button in collapsed desktop rail
        cy.get('[data-testid="drawer-close-btn"]').should("not.exist");
        // Single interactive anchor element with aria-label (no nested Link + ListItemButton)
        cy.get('[data-testid="nav-item-dashboard"]')
            .should("have.prop", "tagName", "A")
            .and("have.attr", "aria-label", "dashboard");
        cy.get('[data-testid="nav-item-dashboard"]').find("a, button, [role='button']").should("have.length", 0);

        // 4d: Arabic RTL account control renders compact <bdi>Administrator</bdi> + full aria-label
        window.localStorage.setItem("language", "ar");
        cy.mount(
            <ThemeProvider theme={getTheme("light", "rtl")}>
                <LanguageProvider directionOverride="rtl">
                    <NavbarAccountAndUtilityControls
                        sandboxMode={false}
                        authenticatedUsername="admin"
                        displayName="Administrator"
                        isReadOnly={false}
                        scopedHref={(p) => p}
                        onLogout={cy.stub()}
                        coachOpen={false}
                        onToggleCoach={cy.stub()}
                        coachUi={TRAINING_COACH_UI.en}
                        whatsNewUnread={false}
                        onOpenHelp={cy.stub()}
                        onOpenSettings={cy.stub()}
                        visualUnreadAlert={false}
                        continuousAlarmAudio={false}
                        unreadAlarmCount={0}
                        t={(k, p) => (k === "signedInAs" ? `تم تسجيل الدخول باسم "${p?.username}"` : k)}
                    />
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.get('[data-testid="navbar-user-account-btn"]')
            .should("have.attr", "aria-label", 'تم تسجيل الدخول باسم "Administrator"')
            .find("bdi")
            .should("have.text", "Administrator");

        // 4d: Arabic OcrExtensionPanel renders Arabic headings/labels instead of English
        const arCopy = getExtUiCopy("ar");
        cy.mount(
            <ThemeProvider theme={getTheme("light", "rtl")}>
                <OcrExtensionPanel
                    baseId="ocr-ar"
                    copy={arCopy}
                    ocr={{
                        engineId: "onnx-hybrid",
                        versionId: "2.1.0",
                        fileName: "oscar-ocr-default.zip",
                        plateRuleDescription: "ISO 6346 + International",
                        plateRuleSetId: "iso-6346",
                        fastRoiSupported: true,
                        modelFiles: ["det.onnx", "rec.onnx"],
                        customActive: false,
                    } as any}
                    uploading={false}
                    onUploadFile={cy.stub().resolves()}
                    onOpenConfirmDialog={cy.stub()}
                />
            </ThemeProvider>,
        );

        cy.contains("محرك OCR النشط وقواعد اللوحات").should("be.visible");
        cy.contains("Active OCR Engine & Plate Rules").should("not.exist");
    });

    it("3a: keeps Linux OS Patching section visible (disabled + CLI fallback) when hostSnapshot proves Linux even if agentActive is false", () => {
        cy.intercept("GET", "**/oscar/host-admin/status", {
            statusCode: 200,
            body: {
                schemaVersion: 1,
                agentActive: false,
                hostOs: null,
                hostArch: null,
                oscarVersion: "4.6.6",
                lastHeartbeatUtc: null,
                staleHeartbeat: false,
                sandboxMode: false,
                hostAdminEnabled: true,
                busy: false,
                activeRequestId: null,
                activeAction: null,
                supportedActions: [],
                recentTasks: [],
                latestByAction: {},
            },
        }).as("offlineStatus");

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <HostAdminConsole
                        defaultExpandedSections={["host"]}
                        hostSnapshot={{
                            configured: true,
                            available: true,
                            stale: false,
                            containerRuntime: "linux-dockerd",
                            hostBootFreeBytes: 420 * 1024 * 1024,
                            hostBootUsedPct: 41.4,
                            hostOsPendingSecurityUpdates: 3,
                            hostOsRebootRequired: false,
                        }}
                    />
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.wait("@offlineStatus");
        cy.get('[data-testid="host-admin-linux-os-patch-section"]').should("be.visible");
        cy.get('[data-testid="host-admin-os-patch-offline-notice"]')
            .should("be.visible")
            .and("contain.text", "oscar-ctl");
        cy.get('[data-testid="host-admin-os-patch-check-btn"]').should("be.disabled");
        cy.get('[data-testid="host-admin-os-patch-export-btn"]').should("be.disabled");
        cy.get('[data-testid="host-admin-os-patch-apply-btn"]').should("be.disabled");
    });

    it("3b: computes viewport-bounded integer QR module scaling (drops cleanly from scale 4 to scale 3 on 1366x768)", () => {
        // Dense Version 10+ payload (~105 modules including quiet zone)
        const payload = "OSCAR-QR:" + "A".repeat(380);
        const desktopMax = computeViewportBoundedQrMaxPixels(1080, 1920);
        const laptopMax = computeViewportBoundedQrMaxPixels(768, 1366);

        expect(desktopMax).to.equal(520);
        expect(laptopMax).to.be.at.most(320);

        const desktopLayout = alarmQrRasterLayout(payload, desktopMax);
        const laptopLayout = alarmQrRasterLayout(payload, laptopMax);

        expect(laptopLayout.displayPixelSize).to.be.at.most(laptopMax);
        expect(laptopLayout.displayPixelSize).to.equal(laptopLayout.totalModules * laptopLayout.displayModuleScale);
        expect(Number.isInteger(laptopLayout.displayModuleScale)).to.equal(true);
        expect(laptopLayout.displayModuleScale).to.be.lessThan(desktopLayout.displayModuleScale);
    });

    it("3c, 3d & 3e: surfaces Export Support Bundle on /health/, shows Archive Disk 1-decimal & separated Fleet counts, and disables inactive /usb-backups/ controls", () => {
        cy.intercept("GET", "**/oscar/diagnostics/subsystems*", {
            statusCode: 200,
            body: {
                generatedAt: "2026-12-30T00:00:00Z",
                indicators: [],
                advisors: [],
                mobileUnits: [{deviceUid: "mob-1", label: "RS350-1", deviceModel: "RS-350", status: "OK"}],
                hostSnapshot: {
                    configured: true,
                    available: true,
                    stale: false,
                    diskUsedPct: 7.9,
                    projectedDaysTo85PctDisk: 1200,
                },
                fleetMatrix: {
                    days: ["2026-12-29", "2026-12-30"],
                    rows: [
                        {targetUid: "lane:1", label: "Lane01", domain: "LANE", dailyStates: ["OK", "OK"]},
                        {targetUid: "lane:2", label: "Lane02", domain: "LANE", dailyStates: ["OK", "OK"]},
                        {targetUid: "urn:oscar:mobile:rs350:1", label: "RS350-1", domain: "MOBILE", equipmentFamily: "MOBILE_RS350", dailyStates: ["OK", "OK"]},
                        {targetUid: "host:server", label: "OSCAR Host Server", domain: "HOST", equipmentFamily: "HOST_SERVER", dailyStates: ["OK", "OK"]},
                    ],
                },
            },
        }).as("getDiag");

        const store = configureStore({reducer: {laneSlice: laneReducer}});
        store.dispatch(setLaneMap(new Map()));
        cy.mount(
            <Provider store={store as any}>
                <ThemeProvider theme={getTheme("light")}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                laneMapRef: {current: new Map()},
                                laneMapReady: true,
                                readyLaneNames: new Set(),
                                activeViewKey: null,
                                viewError: null,
                                scopedHref: (p: string) => p,
                                currentSession: {username: "admin", isAdmin: true} as any,
                            } as any}
                        >
                            <HealthPage />
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </ThemeProvider>
            </Provider>,
        );

        cy.wait("@getDiag");
        cy.get('[data-testid="health-export-support-bundle-btn"]').should("be.visible");
        cy.get('[data-testid="health-posture-archive-disk-chip"]').should("contain.text", "Archive Disk 7.9%");
        cy.get('[data-testid="health-posture-fleet"]')
            .should("contain.text", "2 lanes")
            .and("contain.text", "1 mobile")
            .and("contain.text", "1 host");

        // FleetHealthMatrixHeatmap separates lanes, mobile, and host in subtitle
        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <FleetHealthMatrixHeatmap
                        matrix={{
                            days: ["2026-12-29", "2026-12-30"],
                            rows: [
                                {targetUid: "lane:1", label: "Lane01", domain: "LANE", dailyStates: ["OK", "OK"]},
                                {targetUid: "urn:oscar:mobile:rs350:1", label: "RS350-1", domain: "MOBILE", equipmentFamily: "MOBILE_RS350", dailyStates: ["OK", "OK"]},
                                {targetUid: "host:server", label: "OSCAR Host Server", domain: "HOST", equipmentFamily: "HOST_SERVER", dailyStates: ["OK", "OK"]},
                            ],
                        }}
                    />
                </LanguageProvider>
            </ThemeProvider>,
        );
        cy.get('[data-testid="fleet-health-matrix-subtitle"]').should("contain.text", "1 lanes · 1 mobile · 1 host");

        // 3e: UsbBackupManager disables RESCAN and DOWNLOAD OFF-SITE RECOVERY KEY when watcher is inactive
        cy.intercept("GET", "/sensorhub/session", {
            statusCode: 200,
            body: {username: "admin", displayName: "Admin", isAdmin: true, roles: ["admin"]},
        }).as("usbSession");
        cy.intercept("GET", "/sensorhub/session/admin/usb-backup/status", {
            statusCode: 200,
            body: {
                agentActive: false,
                configured: false,
                mode: "unconfigured",
                intervalMinutes: 15,
                driveState: "UNCONFIGURED",
                backupKeyPresent: false,
                candidateDrives: [],
                activeJob: null,
            },
        }).as("usbStatus");

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <UsbBackupManager />
                </LanguageProvider>
            </ThemeProvider>,
        );
        cy.wait("@usbStatus");
        cy.get('[data-testid="usb-rescan-ports-btn"]').should("be.disabled");
        cy.get('[data-testid="usb-download-key-btn"]').should("be.disabled");
    });

    it("4a & 4b: persists Appearance (System/Light/Dark) in localStorage('oscar-theme-mode'), flips data-color-scheme, and updates Chart.js colors live", () => {
        const sampleTransfer: AlarmTransferPayload = {
            schema: "oscar.alarm.transfer.v1",
            source: {nodeId: "n1", laneId: "Lane01"},
            event: {
                occupancyId: 7,
                observationId: "occ-7",
                startTime: "2026-12-30T00:00:00Z",
                endTime: "2026-12-30T00:00:05Z",
                status: "Gamma",
                maxGamma: 500,
                maxNeutron: 3,
            },
            series: {
                gamma: {points: [[0, 100], [1000, 500]], exportedCount: 2, originalCount: 2},
                threshold: {constant: 250, exportedCount: 2, originalCount: 2},
                neutron: {points: [[0, 1], [1000, 3]], exportedCount: 2, originalCount: 2},
            },
        } as any;

        function ThemeAndChartHarness() {
            const {resolvedMode} = useThemeMode();
            const {t} = useLanguage();
            const anchorRef = React.useRef<HTMLButtonElement | null>(null);
            const [open, setOpen] = React.useState(false);
            const theme = React.useMemo(() => getTheme(resolvedMode), [resolvedMode]);
            return (
                <ThemeProvider theme={theme}>
                    <button
                        ref={anchorRef}
                        type="button"
                        data-testid="open-theme-menu"
                        onClick={() => setOpen(true)}
                    >
                        Settings
                    </button>
                    <NavbarSettingsMenu
                        anchorEl={anchorRef.current}
                        open={open}
                        onClose={() => setOpen(false)}
                        notificationsEnabled="default"
                        onToggleNotifications={cy.stub()}
                        alarmBannerEnabled
                        onAlarmBannerChange={cy.stub()}
                        visualUnreadAlert={false}
                        onVisualUnreadAlertChange={cy.stub()}
                        continuousAlarmAudio={false}
                        onContinuousAlarmAudioChange={cy.stub()}
                        volumeValue={30}
                        onVolumeChange={cy.stub()}
                        t={t}
                    />
                    <ModeProbe />
                    <AlarmTransferCharts payload={sampleTransfer} />
                </ThemeProvider>
            );
        }

        function ModeProbe() {
            const theme = useTheme();
            return <div data-testid="active-mui-mode">{theme.palette.mode}</div>;
        }

        cy.mount(
            <LanguageProvider>
                <ThemeModeProvider>
                    <ThemeAndChartHarness />
                </ThemeModeProvider>
            </LanguageProvider>,
        );

        cy.get('[data-testid="open-theme-menu"]').click();
        cy.get('[data-testid="theme-mode-dark"]').click();
        cy.get('[data-testid="active-mui-mode"]').should("have.text", "dark");
        cy.window().then((win) => {
            expect(win.localStorage.getItem(THEME_MODE_STORAGE_KEY)).to.equal("dark");
            expect(win.document.documentElement.dataset.colorScheme).to.equal("dark");
            expect(win.document.documentElement.style.colorScheme).to.equal("dark");
        });
        cy.get("canvas").first().should(($canvas) => {
            const chart = Chart.getChart($canvas[0] as HTMLCanvasElement);
            expect(chart, "live Chart.js instance").to.not.equal(undefined);
            const rawOpts = (chart as any).config?.options;
            expect(rawOpts?.scales?.x?.ticks?.color).to.equal(getOscarChartPalette("dark").mutedText);
            expect(rawOpts?.scales?.x?.grid?.color).to.equal(getOscarChartPalette("dark").grid);
            expect(rawOpts?.plugins?.legend?.labels?.color).to.equal(getOscarChartPalette("dark").text);
        });

        // Switch to Light and verify storage + DOM + live Chart.js sync
        cy.get('[data-testid="theme-mode-light"]').click();
        cy.get('[data-testid="active-mui-mode"]').should("have.text", "light");
        cy.window().then((win) => {
            expect(win.localStorage.getItem(THEME_MODE_STORAGE_KEY)).to.equal("light");
            expect(win.document.documentElement.dataset.colorScheme).to.equal("light");
        });
        cy.get("canvas").first().should(($canvas) => {
            const chart = Chart.getChart($canvas[0] as HTMLCanvasElement);
            expect(chart, "live Chart.js instance").to.not.equal(undefined);
            const rawOpts = (chart as any).config?.options;
            expect(rawOpts?.scales?.x?.ticks?.color).to.equal(getOscarChartPalette("light").mutedText);
            expect(rawOpts?.scales?.x?.grid?.color).to.equal(getOscarChartPalette("light").grid);
            expect(rawOpts?.plugins?.legend?.labels?.color).to.equal(getOscarChartPalette("light").text);
        });

        // Switch back to System -> removes override key cleanly
        cy.get('[data-testid="theme-mode-system"]').click();
        cy.window().then((win) => {
            expect(win.localStorage.getItem(THEME_MODE_STORAGE_KEY)).to.equal(null);
        });

        // Verify Chart.js theme helper produces high-contrast dark & light palettes
        const darkOpts = applyChartThemeToOptions(
            {plugins: {title: {display: true, text: "Gamma"}}, scales: {x: {title: {display: true, text: "Time"}}, y: {title: {display: true, text: "CPS"}}}},
            "dark",
        );
        expect(darkOpts.plugins.title.color).to.equal(getOscarChartPalette("dark").text);
        expect(darkOpts.scales.x.ticks.color).to.equal(getOscarChartPalette("dark").mutedText);
        expect(darkOpts.scales.x.grid.color).to.equal(getOscarChartPalette("dark").grid);
    });

    it("Gate B polish: LaneWebRelayDialog pre-selects Lane50 from short suffix 'lane-50' and NationalDatePicker emits zero-second defaults on mount", () => {
        cy.intercept("GET", "**/sensorhub/oscar/webrelay/status*", {
            statusCode: 200,
            body: {
                lanes: [
                    {
                        laneUid: "urn:osh:system:lane:lane-01",
                        laneName: "Lane01",
                        enabled: true,
                        mode: "AUTO",
                        host: "127.0.0.1",
                        port: 80,
                        online: false,
                    },
                    {
                        laneUid: "urn:osh:system:lane:lane-50",
                        laneName: "Lane50",
                        enabled: false,
                        mode: "AUTO",
                        host: "",
                        port: 80,
                        online: false,
                    },
                ],
            },
        }).as("webRelayMultiLane");

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <LaneWebRelayDialog
                        open
                        initialLaneNameOrUid="lane-50"
                        onClose={cy.stub()}
                        onUpdated={cy.stub()}
                    />
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.wait("@webRelayMultiLane");
        cy.get("dialog.lane-webrelay-dialog").should("have.attr", "open");
        cy.get("dialog.lane-webrelay-dialog select").first().should("have.value", "urn:osh:system:lane:lane-50");

        const emittedStarts: string[] = [];
        const emittedEnds: string[] = [];
        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <NationalDatePicker
                        onCustomStartChange={(v) => emittedStarts.push(v)}
                        onCustomEndChange={(v) => emittedEnds.push(v)}
                    />
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.wrap(null).should(() => {
            expect(emittedStarts.length).to.be.greaterThan(0);
            expect(emittedEnds.length).to.be.greaterThan(0);
            expect(emittedStarts[0]).to.match(/:00\.000Z$/);
            expect(emittedEnds[0]).to.match(/:00\.000Z$/);
        });
    });
});
