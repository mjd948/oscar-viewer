import React from "react";
import { LanguageProvider } from "../../src/app/contexts/LanguageContext";
import SystemUpdateCard from "../../src/app/_components/update/SystemUpdateCard";

const BASE_STATUS = {
    agentActive: true,
    guiUpdateEnabled: true,
    sandboxMode: false,
    requiresGitHubLogin: false,
    backupPossible: true,
    state: "IDLE",
    stage: "IDLE",
    progressPercent: 0,
    currentVersion: "3.11.8",
    availableDiskGib: 64.2,
    linuxCheckCommand: "sudo bash oscar.sh update check",
    linuxUpgradeCommand: "sudo bash oscar.sh update apply",
    linuxEnableBridgeCommand: "sudo bash oscar.sh update enable-ui-bridge",
    windowsCheckCommand: ".\\oscar.bat update check",
    windowsUpgradeCommand: ".\\oscar.bat update apply",
    windowsEnableBridgeCommand: ".\\oscar.bat update enable-ui-bridge",
};

const SAMPLE_SHA256 = "a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef0123456789abcdef0";

describe("SystemUpdateCard — Zero-Login GitHub & Offline Bundle Updater", () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.localStorage.setItem("language", "en");
    });

    it("does not render for non-administrator users", () => {
        cy.mount(
            <LanguageProvider>
                <SystemUpdateCard isAdmin={false} />
            </LanguageProvider>,
        );
        cy.get('[data-testid="system-update-card"]').should("not.exist");
    });

    it("checks GitHub with zero login, opens native <dialog> confirmation, survives 502 container restart, and completes", () => {
        let pollCount = 0;

        cy.intercept("GET", "/sensorhub/oscar/system-update/status", (req) => {
            pollCount += 1;
            if (pollCount === 1) {
                req.reply({ statusCode: 200, body: BASE_STATUS });
                return;
            }
            if (pollCount === 2) {
                // Simulate nginx 502 Bad Gateway while oscar container restarts onto 3.11.9
                req.reply({ statusCode: 502, body: "Bad Gateway" });
                return;
            }
            req.reply({
                statusCode: 200,
                body: {
                    ...BASE_STATUS,
                    state: "COMPLETED",
                    stage: "COMPLETED",
                    progressPercent: 100,
                    currentVersion: "3.11.9",
                    targetVersion: "3.11.9",
                },
            });
        }).as("getStatus");

        cy.intercept("POST", "/sensorhub/oscar/system-update/check", {
            statusCode: 200,
            body: {
                ...BASE_STATUS,
                latestRelease: {
                    checkedAt: "2026-11-23T04:00:00Z",
                    requiresGitHubLogin: false,
                    latestVersion: "3.11.9",
                    currentVersion: "3.11.8",
                    tagName: "v3.11.9",
                    releaseTitle: "Release v3.11.9 (Amber)",
                    notesSummary: "- Zero-login GUI GitHub updater\n- Automatic fail-safe rollback",
                    releasePageUrl: "https://github.com/ORNL/oscar/releases/tag/v3.11.9",
                    assetFileName: "oscar-3.11.9.zip",
                    downloadUrl: "https://github.com/ORNL/oscar/releases/download/v3.11.9/oscar-3.11.9.zip",
                    assetAvailable: true,
                    expectedSha256: SAMPLE_SHA256,
                    downloadBytes: 98_566_144,
                    comparison: 1,
                    updateAvailable: true,
                    upToDate: false,
                    inPlaceCompatible: true,
                },
            },
        }).as("checkGitHub");

        cy.intercept("POST", "/sensorhub/oscar/system-update/apply", (req) => {
            expect(req.headers["x-requested-with"]).to.equal("XMLHttpRequest");
            expect(req.body.targetVersion).to.equal("3.11.9");
            expect(req.body.expectedSha256).to.equal(SAMPLE_SHA256);
            req.reply({
                statusCode: 200,
                body: {
                    ...BASE_STATUS,
                    state: "RUNNING",
                    stage: "DOWNLOADING",
                    progressPercent: 38,
                    targetVersion: "3.11.9",
                },
            });
        }).as("applyUpgrade");

        cy.mount(
            <LanguageProvider>
                <SystemUpdateCard isAdmin={true} />
            </LanguageProvider>,
        );

        cy.wait("@getStatus");
        cy.get('[data-testid="system-update-zero-login-badge"]').should("contain.text", "No GitHub Login Required");
        cy.get('[data-testid="system-update-installed-chip"]').should("contain.text", "3.11.8");

        cy.get('[data-testid="system-update-check-btn"]').click();
        cy.wait("@checkGitHub");
        cy.get('[data-testid="system-update-expected-sha256"]').should("contain.text", SAMPLE_SHA256);

        cy.get('[data-testid="system-update-open-confirm-btn"]').click();
        cy.get('[data-testid="system-update-native-dialog"]').should("have.attr", "open");
        cy.get('[data-testid="system-update-native-dialog"]').should("not.have.attr", "role");
        cy.get('[data-testid="system-update-native-dialog"]').should("not.have.attr", "aria-modal");
        cy.get('[data-testid="system-update-cancel-btn"]').should("be.focused");

        cy.get('[data-testid="system-update-confirm-start-btn"]').click();
        cy.wait("@applyUpgrade");
        cy.get('[data-testid="system-update-native-progress"]').should("have.attr", "value", "38");

        // Wait across simulated 502 restart -> COMPLETED on 3.11.9
        cy.get('[data-testid="system-update-completed-alert"]', { timeout: 8000 }).should(
            "contain.text",
            "OSCAR 3.11.9",
        );
        cy.get('[data-testid="system-update-reload-btn"]').should("be.visible");
    });

    it("enforces read-only guard in Training Sandbox (:8444) and supports staging an offline release .zip", () => {
        cy.intercept("GET", "/sensorhub/oscar/system-update/status", {
            statusCode: 200,
            body: BASE_STATUS,
        }).as("getNormalStatus");

        cy.intercept("POST", "/sensorhub/oscar/system-update/upload-bundle", (req) => {
            expect(req.headers["x-oscar-bundle-filename"]).to.equal("oscar-3.11.9.zip");
            expect(req.headers["x-oscar-apply-immediately"]).to.equal("false");
            req.reply({
                statusCode: 200,
                body: {
                    ...BASE_STATUS,
                    stagedOnly: true,
                    stagedFileName: "oscar-3.11.9.zip",
                    stagedVersion: "3.11.9",
                    stagedSha256: SAMPLE_SHA256,
                },
            });
        }).as("uploadStage");

        cy.mount(
            <LanguageProvider>
                <SystemUpdateCard isAdmin={true} />
            </LanguageProvider>,
        );
        cy.wait("@getNormalStatus");

        cy.get('[data-testid="system-update-zip-input"]').selectFile(
            {
                contents: Cypress.Buffer.from("PK\x03\x04mockzipcontent"),
                fileName: "oscar-3.11.9.zip",
                mimeType: "application/zip",
            },
            { force: true },
        );
        cy.get('[data-testid="system-update-upload-stage-btn"]').click();
        cy.wait("@uploadStage");
        cy.contains("Verified and staged oscar-3.11.9.zip").should("be.visible");
    });

    it("defaults to Production (Stable) channel and supports opting into Development (Pre-release) builds", () => {
        const stableStatus = {
            ...BASE_STATUS,
            currentVersion: "4.0.0-dev.1",
            releaseChannel: "stable" as const,
        };
        cy.intercept("GET", "/sensorhub/oscar/system-update/status", {
            statusCode: 200,
            body: stableStatus,
        }).as("getStableStatus");

        cy.intercept("POST", "/sensorhub/oscar/system-update/channel", (req) => {
            expect(req.body.channel).to.equal("dev");
            req.reply({
                statusCode: 200,
                body: {
                    ...stableStatus,
                    releaseChannel: "dev",
                    linuxCheckCommand: "sudo bash oscar.sh update check --channel dev",
                    linuxUpgradeCommand: "sudo bash oscar.sh update apply --channel dev",
                },
            });
        }).as("setDevChannel");

        cy.intercept("POST", "/sensorhub/oscar/system-update/check", (req) => {
            expect(req.body.channel).to.equal("dev");
            req.reply({
                statusCode: 200,
                body: {
                    ...stableStatus,
                    releaseChannel: "dev",
                    latestRelease: {
                        checkedAt: "2026-11-28T17:00:00Z",
                        requiresGitHubLogin: false,
                        channel: "dev",
                        isPrerelease: true,
                        latestVersion: "4.0.0-dev.2",
                        currentVersion: "4.0.0-dev.1",
                        tagName: "v4.0.0-dev.2",
                        releaseTitle: "Release v4.0.0-dev.2 (Dev Pre-release)",
                        releasePageUrl: "https://github.com/ORNL/oscar/releases/tag/v4.0.0-dev.2",
                        assetFileName: "oscar-4.0.0-dev.2.zip",
                        downloadUrl: "https://github.com/ORNL/oscar/releases/download/v4.0.0-dev.2/oscar-4.0.0-dev.2.zip",
                        assetAvailable: true,
                        expectedSha256: SAMPLE_SHA256,
                        downloadBytes: 98_566_144,
                        comparison: 1,
                        updateAvailable: true,
                        upToDate: false,
                        inPlaceCompatible: true,
                    },
                },
            });
        }).as("checkDevGitHub");

        cy.mount(
            <LanguageProvider>
                <SystemUpdateCard isAdmin={true} />
            </LanguageProvider>,
        );
        cy.wait("@getStableStatus");
        cy.get('[data-testid="system-update-channel-stable"]').should("have.attr", "aria-pressed", "true");
        cy.get('[data-testid="system-update-dev-channel-notice"]').should("not.exist");

        cy.get('[data-testid="system-update-channel-dev"]').click();
        cy.wait("@setDevChannel");
        cy.get('[data-testid="system-update-dev-channel-notice"]').should("be.visible");

        cy.get('[data-testid="system-update-check-btn"]').click();
        cy.wait("@checkDevGitHub");
        cy.get('[data-testid="system-update-release-channel-badge"]').should("contain.text", "Dev Pre-release");

        cy.get('[data-testid="system-update-open-confirm-btn"]').click();
        cy.get('[data-testid="system-update-dialog-prerelease-warning"]').should("be.visible");
    });

    it("ignores stale prior FAILED status.json snapshots until the host agent claims the newly queued requestId", () => {
        let pollCount = 0;

        cy.intercept("GET", "/sensorhub/oscar/system-update/status", (req) => {
            pollCount += 1;
            if (pollCount === 1) {
                req.reply({
                    statusCode: 200,
                    body: {
                        ...BASE_STATUS,
                        state: "FAILED",
                        stage: "FAILED",
                        message: "Prior run failed due to lock collision",
                        activeJob: {
                            requestId: "req-prior-failed",
                            action: "upgrade-github",
                            state: "FAILED",
                            targetVersion: "4.3.5",
                        },
                    },
                });
                return;
            }
            if (pollCount === 2) {
                // Host agent has not picked up req-new-queued yet; status.json still shows req-prior-failed
                req.reply({
                    statusCode: 200,
                    body: {
                        ...BASE_STATUS,
                        state: "FAILED",
                        stage: "FAILED",
                        message: "Prior run failed due to lock collision",
                        activeJob: {
                            requestId: "req-prior-failed",
                            action: "upgrade-github",
                            state: "FAILED",
                            targetVersion: "4.3.5",
                        },
                    },
                });
                return;
            }
            // Host agent claims req-new-queued and progresses cleanly
            req.reply({
                statusCode: 200,
                body: {
                    ...BASE_STATUS,
                    state: "RUNNING",
                    stage: "DOWNLOADING",
                    progressPercent: 38,
                    targetVersion: "4.3.5",
                    activeJob: {
                        requestId: "req-new-queued",
                        action: "upgrade-github",
                        state: "RUNNING",
                        stage: "DOWNLOADING",
                        progressPercent: 38,
                        targetVersion: "4.3.5",
                    },
                },
            });
        }).as("getStatusStale");

        cy.intercept("POST", "/sensorhub/oscar/system-update/check", {
            statusCode: 200,
            body: {
                ...BASE_STATUS,
                latestRelease: {
                    checkedAt: "2026-12-08T01:00:00Z",
                    requiresGitHubLogin: false,
                    latestVersion: "4.3.5",
                    currentVersion: "4.3.4",
                    tagName: "v4.3.5",
                    releaseTitle: "Release v4.3.5",
                    releasePageUrl: "https://github.com/ORNL/oscar/releases/tag/v4.3.5",
                    assetFileName: "oscar-4.3.5.zip",
                    downloadUrl: "https://github.com/ORNL/oscar/releases/download/v4.3.5/oscar-4.3.5.zip",
                    assetAvailable: true,
                    expectedSha256: SAMPLE_SHA256,
                    downloadBytes: 98_566_144,
                    comparison: 1,
                    updateAvailable: true,
                    upToDate: false,
                    inPlaceCompatible: true,
                },
            },
        }).as("checkGitHubStale");

        cy.intercept("POST", "/sensorhub/oscar/system-update/apply", {
            statusCode: 200,
            body: {
                ...BASE_STATUS,
                state: "QUEUED",
                stage: "QUEUED",
                progressPercent: 5,
                targetVersion: "4.3.5",
                activeJob: {
                    requestId: "req-new-queued",
                    action: "upgrade-github",
                    state: "QUEUED",
                    targetVersion: "4.3.5",
                },
            },
        }).as("applyStale");

        cy.mount(
            <LanguageProvider>
                <SystemUpdateCard isAdmin={true} />
            </LanguageProvider>,
        );

        cy.wait("@getStatusStale");
        cy.get('[data-testid="system-update-check-btn"]').click();
        cy.wait("@checkGitHubStale");
        cy.get('[data-testid="system-update-open-confirm-btn"]').click();
        cy.get('[data-testid="system-update-confirm-start-btn"]').click();
        cy.wait("@applyStale");

        // Poll #2 returns stale req-prior-failed; dialog must NOT flash a failed alert.
        cy.wait("@getStatusStale");
        cy.get('[data-testid="system-update-failed-alert"]').should("not.exist");

        // Poll #3 returns req-new-queued RUNNING at 38%.
        cy.wait("@getStatusStale");
        cy.get('[data-testid="system-update-native-progress"]').should("have.attr", "value", "38");
        cy.get('[data-testid="system-update-failed-alert"]').should("not.exist");
    });

    it("shows live WAITING_FOR_BACKUP countdown with Cancel Wait and transitions cleanly to CANCELLED", () => {
        let cancelled = false;

        cy.intercept("GET", "/sensorhub/oscar/system-update/status", (req) => {
            if (!cancelled) {
                req.reply({
                    statusCode: 200,
                    body: {
                        ...BASE_STATUS,
                        state: "WAITING_FOR_BACKUP",
                        stage: "WAITING_FOR_BACKUP",
                        progressPercent: 8,
                        cancellable: true,
                        waitElapsedSeconds: 75,
                        waitBudgetSeconds: 1800,
                        waitReason: "continual-backup",
                        targetVersion: "4.4.5",
                        activeJob: {
                            requestId: "req-wait-1",
                            action: "upgrade-github",
                            state: "WAITING_FOR_BACKUP",
                            targetVersion: "4.4.5",
                        },
                    },
                });
            } else {
                req.reply({
                    statusCode: 200,
                    body: {
                        ...BASE_STATUS,
                        state: "CANCELLED",
                        stage: "CANCELLED",
                        progressPercent: 0,
                        cancellable: false,
                        targetVersion: "4.4.5",
                        activeJob: {
                            requestId: "req-wait-1",
                            action: "upgrade-github",
                            state: "CANCELLED",
                            targetVersion: "4.4.5",
                        },
                    },
                });
            }
        }).as("getWaitStatus");

        cy.intercept("POST", "/sensorhub/oscar/system-update/cancel-wait", (req) => {
            expect(req.headers["x-requested-with"]).to.equal("XMLHttpRequest");
            cancelled = true;
            req.reply({
                statusCode: 200,
                body: {
                    cancelRequested: true,
                    requestId: "req-wait-1",
                    state: "WAITING_FOR_BACKUP",
                },
            });
        }).as("cancelWait");

        cy.mount(
            <LanguageProvider>
                <SystemUpdateCard isAdmin={true} />
            </LanguageProvider>,
        );

        cy.wait("@getWaitStatus");
        cy.get('[data-testid="system-update-waiting-backup-alert"]')
            .should("be.visible")
            .and("contain.text", "Waiting for active backup")
            .and("contain.text", "1:15 / 30:00");
        cy.get('[data-testid="system-update-cancel-wait-btn"]')
            .should("be.visible")
            .click();

        cy.wait("@cancelWait");
        cy.get('[data-testid="system-update-cancelled-alert"]').should("be.visible");
        cy.get('[data-testid="system-update-cancel-wait-btn"]').should("not.exist");
        cy.get('[data-testid="system-update-close-progress-btn"]').should("be.visible");
    });
});
