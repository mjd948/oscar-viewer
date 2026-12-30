/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from "react";
import {ThemeProvider} from "@mui/material";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import {getTheme} from "../../src/app/style/theme";
import MaintenanceHandoffDialog, {
    type MaintenanceHandoffDialogProps,
} from "../../src/app/_components/health/MaintenanceHandoffDialog";
import SubsystemDiagnosticsConsole from "../../src/app/_components/health/SubsystemDiagnosticsConsole";
import {
    extractHandoffTargetsSummary,
    MAINTENANCE_HANDOFF_QR_PREFIX,
    type MaintenanceHandoffQrResponse,
    parseQrFrameHeader,
    parseReceiptTextInput,
    QrFrameCollector,
    type ReceiptImportResponse,
    SERVICE_RECEIPT_QR_PREFIX,
    type ServiceReceiptPayload,
} from "../../src/lib/data/oscar/MaintenanceHandoff";
import type {SubsystemDiagnosticsResponse} from "../../src/lib/data/oscar/SubsystemDiagnosticsApi";

function wrapProviders(children: React.ReactNode, mode: "light" | "dark" = "light") {
    return (
        <ThemeProvider theme={getTheme(mode)}>
            <LanguageProvider>{children}</LanguageProvider>
        </ThemeProvider>
    );
}

const SAMPLE_MULTI_FRAME_QR_RESPONSE: MaintenanceHandoffQrResponse = {
    envelope: {
        schema: "org.oscar.maintenance-handoff",
        version: 1,
        payloadEncoding: "json-utf8-base64",
        payloadB64: "e30=",
        payloadSha256: "a".repeat(64),
        signature: {
            algorithm: "Ed25519",
            keyId: "oscar-site-ed25519-k1",
            keyFingerprintSha256: "1234567890abcdef".repeat(4),
            publicKeyB64: "MCowBQYDK2VwAyEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==",
            signatureB64: "c2lnbmF0dXJl",
        },
        payload: {
            handoffId: "mh-20261204-001",
            generatedAt: "2026-12-04T15:30:00Z",
            site: {
                deploymentName: "Example Port Alpha",
                nodeId: "node-alpha",
                oscarVersion: "4.1.1",
            },
            scope: {
                statuses: ["ACTIVE", "DEFERRED_MAINTENANCE"],
                includeHistory: true,
            },
            summary: {
                totalIssues: 3,
                critical: 1,
                maintenance: 1,
                advisory: 1,
                targetsNeedingService: ["Lane 2", "Lane 4", "Lane 7"],
            },
            issues: [
                {
                    indicatorId: "ind-lane-2",
                    dtcCode: "DIAG-CAM-OPTICS-OCR",
                    severity: "ADVISORY",
                    targetUid: "urn:osh:system:lane:lane-02",
                    targetLabel: "Lane 2",
                    state: "ACTIVE",
                },
                {
                    indicatorId: "ind-lane-4",
                    dtcCode: "DIAG-GAMMA-HV-SHORT",
                    severity: "CRITICAL",
                    targetUid: "urn:osh:system:lane:lane-04",
                    targetLabel: "Lane 4",
                    state: "ACTIVE",
                },
                {
                    indicatorId: "ind-lane-7",
                    dtcCode: "DIAG-GAMMA-DIURNAL",
                    severity: "MAINTENANCE",
                    targetUid: "urn:osh:system:lane:lane-07",
                    targetLabel: "Lane 7",
                    state: "DEFERRED_MAINTENANCE",
                },
            ],
            recentServiceHistory: [],
            sandboxMode: true,
        },
    },
    qrFrames: [
        "OSCAR-MH:1:1/3/A1B2C3D4:69V9B5091234567890ABCDEF",
        "OSCAR-MH:1:2/3/A1B2C3D4:9876543210FEDCBA69V9B509",
        "OSCAR-MH:1:3/3/A1B2C3D4:QED8WEX0123456789ABCDEF0",
    ],
    frameCount: 3,
    totalQrChars: 132,
    maxChunkChars: 900,
    compressedBytes: 96,
    decompressedBytes: 512,
};

const SAMPLE_RECEIPT_JSON: ServiceReceiptPayload = {
    schema: "org.oscar.service-receipt",
    version: 1,
    receiptId: "sr-nmt-20261204-09",
    sourceSystem: "NMT",
    handoffId: "mh-20261204-001",
    generatedAt: "2026-12-04T16:00:00Z",
    technician: "J. Rivera",
    entries: [
        {
            indicatorId: "ind-lane-4",
            targetUid: "urn:osh:system:lane:lane-04",
            targetLabel: "Lane 4",
            dtcCode: "DIAG-GAMMA-HV-SHORT",
            resolutionAction: "RESOLVE",
            serviceCategory: "HARDWARE_REPLACE",
            workPerformed: "Replaced HV connector and resealed detector enclosure",
        },
        {
            indicatorId: "ind-lane-7",
            targetUid: "urn:osh:system:lane:lane-07",
            targetLabel: "Lane 7",
            dtcCode: "DIAG-GAMMA-DIURNAL",
            resolutionAction: "DEFER_FOR_MAINTENANCE",
            serviceCategory: "CALIBRATION",
            workPerformed: "Awaiting spare PMT assembly next week",
        },
    ],
};

const SAMPLE_DRY_RUN_RESPONSE: ReceiptImportResponse = {
    dryRun: true,
    alreadyImported: false,
    receiptId: "sr-nmt-20261204-09",
    sourceSystem: "NMT",
    handoffId: "mh-20261204-001",
    technician: "J. Rivera",
    importedBy: null,
    importedAt: null,
    requestedEntries: 2,
    appliedEntries: 2,
    skippedEntries: 0,
    annotationsCreated: 2,
    indicatorsUpdated: 2,
    results: [
        {
            index: 0,
            status: "WOULD_APPLY",
            matchedIndicatorId: "ind-lane-4",
            targetUid: "urn:osh:system:lane:lane-04",
            targetLabel: "Lane 4",
            dtcCode: "DIAG-GAMMA-HV-SHORT",
            resolutionAction: "RESOLVE",
            serviceCategory: "HARDWARE_REPLACE",
            annotationId: null,
            message: "Matched active indicator on Lane 4",
        },
        {
            index: 1,
            status: "WOULD_APPLY",
            matchedIndicatorId: "ind-lane-7",
            targetUid: "urn:osh:system:lane:lane-07",
            targetLabel: "Lane 7",
            dtcCode: "DIAG-GAMMA-DIURNAL",
            resolutionAction: "DEFER_FOR_MAINTENANCE",
            serviceCategory: "CALIBRATION",
            annotationId: null,
            message: "Matched indicator on Lane 7",
        },
    ],
};

const SAMPLE_APPLIED_RESPONSE: ReceiptImportResponse = {
    ...SAMPLE_DRY_RUN_RESPONSE,
    dryRun: false,
    importedBy: "supervisor1",
    importedAt: "2026-12-04T16:05:00Z",
    results: SAMPLE_DRY_RUN_RESPONSE.results.map((entry, idx) => ({
        ...entry,
        status: "APPLIED",
        annotationId: `ann-nmt-${idx + 1}`,
    })),
};

const SAMPLE_CONSOLE_DATA: SubsystemDiagnosticsResponse = {
    schemaVersion: 1,
    generatedAt: "2026-12-04T15:00:00Z",
    windowDays: 30,
    activeWeatherNotice: null,
    exceptionStrip: {
        camerasDown: 0,
        rpmsOffline: 0,
        tampersActive: 0,
        activeMaintenanceCount: 2,
        criticalMaintenanceCount: 1,
        advisoryCount: 0,
        mobileWarningsCount: 0,
        hostWarningsCount: 0,
        affectedSummary: [],
    },
    fleetMatrix: {days: [], rows: []},
    correlatedOutageGroups: [],
    mobileUnits: [],
    hostSnapshot: {configured: false, available: false, stale: false},
    indicators: [
        {
            indicatorId: "ind-lane-4",
            dtcCode: "DIAG-GAMMA-HV-SHORT",
            domain: "SENSORS",
            severity: "CRITICAL",
            subsystemType: "GAMMA",
            targetUid: "urn:osh:system:lane:lane-04",
            targetLabel: "Lane04",
            state: "ACTIVE",
            firstSeenAt: "2026-12-03T08:00:00Z",
            lastSeenAt: "2026-12-04T14:00:00Z",
            occurrenceCount: 4,
            windowDays: 7,
            observedText: "Gamma channel HV spike detected.",
            operatorImpact: "Detector availability reduced.",
            possibleCauses: ["Enclosure moisture"],
            recommendedChecks: ["Inspect exterior seals"],
        },
        {
            indicatorId: "ind-lane-7",
            dtcCode: "DIAG-GAMMA-DIURNAL",
            domain: "SENSORS",
            severity: "MAINTENANCE",
            subsystemType: "GAMMA",
            targetUid: "urn:osh:system:lane:lane-07",
            targetLabel: "Lane07",
            state: "ACTIVE",
            firstSeenAt: "2026-12-02T09:00:00Z",
            lastSeenAt: "2026-12-04T13:00:00Z",
            occurrenceCount: 5,
            windowDays: 7,
            observedText: "Afternoon gamma drift observed.",
            operatorImpact: "Sensitivity varies with temperature.",
            possibleCauses: ["Cabinet thermal gain sensitivity"],
            recommendedChecks: ["Check cabinet shading"],
        },
    ],
    serviceAnnotations: [],
    advisors: [],
};

interface FakeScannerInstance {
    $overlay: HTMLDivElement;
    video: HTMLVideoElement;
    onDecode: (result: {data: string; cornerPoints: []}) => void;
    start: sinon.SinonStub;
    stop: sinon.SinonStub;
    pause: sinon.SinonStub;
    destroy: sinon.SinonStub;
    setCamera: sinon.SinonStub;
    trackStop: sinon.SinonStub;
}

function createScannerHarness() {
    const instances: FakeScannerInstance[] = [];
    const createScanner: NonNullable<MaintenanceHandoffDialogProps["createScanner"]> = (video, onDecode) => {
        const trackStop = Cypress.sinon.stub();
        const track = {
            label: "Lab Webcam",
            stop: trackStop,
            getSettings: () => ({deviceId: "cam-1", width: 1280, height: 720}),
        };
        Object.defineProperty(video, "videoWidth", {configurable: true, value: 1280});
        Object.defineProperty(video, "videoHeight", {configurable: true, value: 720});
        Object.defineProperty(video, "srcObject", {
            configurable: true,
            writable: true,
            value: {
                getTracks: () => [track],
                getVideoTracks: () => [track],
            } as unknown as MediaStream,
        });
        const overlay = document.createElement("div");
        const instance: FakeScannerInstance = {
            $overlay: overlay,
            video,
            onDecode: onDecode as FakeScannerInstance["onDecode"],
            start: Cypress.sinon.stub().resolves(),
            stop: Cypress.sinon.stub(),
            pause: Cypress.sinon.stub().resolves(true),
            destroy: Cypress.sinon.stub(),
            setCamera: Cypress.sinon.stub().resolves(),
            trackStop,
        };
        instances.push(instance);
        return instance;
    };

    return {
        instances,
        props: {
            createScanner,
            listCameras: Cypress.sinon.stub().resolves([{id: "cam-1", label: "Lab Webcam"}]),
            getCameraPermissionState: Cypress.sinon.stub().resolves("granted" as PermissionState),
        } satisfies Partial<MaintenanceHandoffDialogProps>,
    };
}

describe("OSCAR v4.1.1 Maintenance Handoff (NMT)", () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.localStorage.setItem("language", "en");
    });

    it("validates parseQrFrameHeader and QrFrameCollector across single-frame, out-of-order, duplicate, new msgId switch, and invalid/prefix rejection", () => {
        // Single-frame receipt
        const singleCollector = new QrFrameCollector(SERVICE_RECEIPT_QR_PREFIX);
        const fSingle = "OSCAR-SR:1:1/1/DEADBEEF:ABC123";
        const singleHeader = parseQrFrameHeader(fSingle);
        expect(singleHeader).to.not.equal(null);
        expect(singleHeader?.prefix).to.equal(SERVICE_RECEIPT_QR_PREFIX);
        expect(singleHeader?.kind).to.equal("receipt");
        expect(singleHeader?.part).to.equal(1);
        expect(singleHeader?.total).to.equal(1);
        expect(singleHeader?.msgId).to.equal("DEADBEEF");
        expect(singleHeader?.chunk).to.equal("ABC123");

        const singleRes = singleCollector.addFrame(fSingle);
        expect(singleRes.accepted).to.equal(true);
        expect(singleRes.status).to.equal("added");
        expect(singleRes.isComplete).to.equal(true);
        expect(singleCollector.progress).to.equal(1);
        expect(singleCollector.getOrderedFrames()).to.deep.equal([fSingle]);

        // Out-of-order multi-frame + duplicate frame
        const multiCollector = new QrFrameCollector(SERVICE_RECEIPT_QR_PREFIX);
        const f1 = "OSCAR-SR:1:1/3/11223344:PART1DATA";
        const f2 = "OSCAR-SR:1:2/3/11223344:PART2DATA";
        const f3 = "OSCAR-SR:1:3/3/11223344:PART3DATA";

        const r3 = multiCollector.addFrame(f3);
        expect(r3.accepted).to.equal(true);
        expect(r3.status).to.equal("added");
        expect(r3.isComplete).to.equal(false);
        expect(r3.missingParts).to.deep.equal([1, 2]);

        const r3Dup = multiCollector.addFrame(f3);
        expect(r3Dup.accepted).to.equal(true);
        expect(r3Dup.status).to.equal("duplicate");
        expect(multiCollector.receivedCount).to.equal(1);

        const r1 = multiCollector.addFrame(f1);
        expect(r1.receivedCount).to.equal(2);
        expect(r1.missingParts).to.deep.equal([2]);

        const r2 = multiCollector.addFrame(f2);
        expect(r2.isComplete).to.equal(true);
        expect(multiCollector.progress).to.equal(1);
        expect(multiCollector.getOrderedFrames()).to.deep.equal([f1, f2, f3]);

        // Switching cleanly on a new msgId
        const newMsgFrame = "OSCAR-SR:1:2/2/AABBCCDD:NEWPAYLOAD2";
        const switched = multiCollector.addFrame(newMsgFrame);
        expect(switched.accepted).to.equal(true);
        expect(switched.status).to.equal("switched");
        expect(multiCollector.msgId).to.equal("AABBCCDD");
        expect(multiCollector.total).to.equal(2);
        expect(multiCollector.receivedCount).to.equal(1);
        expect(multiCollector.missingParts).to.deep.equal([1]);

        // Rejects wrong prefix (OSCAR-MH:1: when expecting OSCAR-SR:1:)
        const wrongPrefix = multiCollector.addFrame("OSCAR-MH:1:1/1/AABBCCDD:HANDOFF");
        expect(wrongPrefix.accepted).to.equal(false);
        expect(wrongPrefix.status).to.equal("wrong_prefix");
        expect(multiCollector.receivedCount).to.equal(1);

        // Rejects invalid frames (unknown prefix, part > total, total > 32, lowercase msgId, >900 chars, invalid Base45)
        expect(parseQrFrameHeader("OSCAR-ALARM:1:XYZ")).to.equal(null);
        expect(parseQrFrameHeader("OSCAR-SR:1:3/2/AABBCCDD:ABC")).to.equal(null);
        expect(parseQrFrameHeader("OSCAR-SR:1:1/33/AABBCCDD:ABC")).to.equal(null);
        expect(parseQrFrameHeader("OSCAR-SR:1:1/1/aabbccdd:ABC")).to.equal(null);
        expect(parseQrFrameHeader(`OSCAR-SR:1:1/1/AABBCCDD:${"A".repeat(901)}`)).to.equal(null);
        expect(parseQrFrameHeader("OSCAR-SR:1:1/1/AABBCCDD:invalid_lower")).to.equal(null);

        const inv = multiCollector.addFrame("NOT-A-FRAME");
        expect(inv.accepted).to.equal(false);
        expect(inv.status).to.equal("invalid");

        // Accepts OSCAR-MH:1: when collector is unrestricted
        const unrestricted = new QrFrameCollector();
        const mhRes = unrestricted.addFrame(`${MAINTENANCE_HANDOFF_QR_PREFIX}1/1/CAFEBABE:MHCHUNK`);
        expect(mhRes.accepted).to.equal(true);
        expect(mhRes.isComplete).to.equal(true);
        unrestricted.reset();
        expect(unrestricted.msgId).to.equal(null);
        expect(unrestricted.receivedCount).to.equal(0);

        // parseReceiptTextInput edge cases & extractHandoffTargetsSummary numeric vs array compatibility
        const mhPaste = parseReceiptTextInput("OSCAR-MH:1:1/1/CAFEBABE:MHCHUNK");
        expect(mhPaste.ok).to.equal(false);
        if (!mhPaste.ok) expect(mhPaste.errorCode).to.equal("wrong_prefix_handoff");

        const incompletePaste = parseReceiptTextInput("OSCAR-SR:1:1/2/CAFEBABE:CHUNK1");
        expect(incompletePaste.ok).to.equal(false);
        if (!incompletePaste.ok) {
            expect(incompletePaste.errorCode).to.equal("incomplete_frames");
            expect(incompletePaste.missingParts).to.deep.equal([2]);
        }

        const numericTargets = extractHandoffTargetsSummary({
            ...SAMPLE_MULTI_FRAME_QR_RESPONSE.envelope.payload,
            summary: {
                ...SAMPLE_MULTI_FRAME_QR_RESPONSE.envelope.payload.summary,
                targetsNeedingService: 3,
            },
        });
        expect(numericTargets.count).to.equal(3);
        expect(numericTargets.labels).to.deep.equal(["Lane 2", "Lane 4", "Lane 7"]);
    });

    it("renders Export tab with Ed25519 badge, Sandbox badge, module-aligned QR, multi-frame Prev/Next/Pause/Speed controls, and JSON/CSV/PEM downloads", () => {
        cy.intercept("GET", "/sensorhub/oscar/diagnostics/handoff/package*format=qr*", (req) => {
            req.reply({statusCode: 200, body: SAMPLE_MULTI_FRAME_QR_RESPONSE});
        }).as("fetchQrPackage");

        cy.intercept("GET", "/sensorhub/oscar/diagnostics/handoff/package*format=json*", {
            statusCode: 200,
            headers: {
                "Content-Type": "application/json",
                "Content-Disposition": 'attachment; filename="oscar-handoff-mh-001.json"',
            },
            body: JSON.stringify(SAMPLE_MULTI_FRAME_QR_RESPONSE.envelope),
        }).as("downloadJson");

        cy.intercept("GET", "/sensorhub/oscar/diagnostics/handoff/package*format=csv*", {
            statusCode: 200,
            headers: {
                "Content-Type": "text/csv",
                "Content-Disposition": 'attachment; filename="oscar-handoff-mh-001.csv"',
            },
            body: "indicatorId,target,dtcCode\nind-lane-4,Lane 4,DIAG-GAMMA-HV-SHORT\n",
        }).as("downloadCsv");

        cy.intercept("GET", "/sensorhub/oscar/diagnostics/handoff/public-key?format=pem", {
            statusCode: 200,
            headers: {
                "Content-Type": "application/x-pem-file",
                "Content-Disposition": 'attachment; filename="oscar-site-ed25519.pem"',
            },
            body: "-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEA\n-----END PUBLIC KEY-----\n",
        }).as("downloadPem");

        cy.mount(wrapProviders(
            <MaintenanceHandoffDialog
                open
                onClose={cy.stub()}
                selectedIndicatorIds={["ind-lane-4", "ind-lane-7"]}
                canAcknowledge
            />,
        ));

        cy.wait("@fetchQrPackage").its("request.url").should("include", "statuses=ACTIVE%2CDEFERRED_MAINTENANCE");

        cy.get('[data-testid="maintenance-handoff-dialog"]').should("be.visible");
        cy.get('[data-testid="handoff-signed-chip"]')
            .should("be.visible")
            .and("contain.text", "Ed25519 Signed")
            .and("contain.text", "oscar-site-ed255");
        cy.get('[data-testid="handoff-sandbox-badge"]')
            .should("be.visible")
            .and("contain.text", "TRAINING SANDBOX");
        cy.get('[data-testid="handoff-summary-box"]')
            .should("contain.text", "3 issues across 3 targets")
            .and("contain.text", "Lane 2, Lane 4, Lane 7");

        // Module-aligned QR raster rendered as PNG data URL
        cy.get('[data-testid="handoff-qr-image"]')
            .should("be.visible")
            .and("have.attr", "src")
            .and("match", /^data:image\/png;base64,/);

        // Multi-frame controls: Pause, Next, Prev, Speed selector
        cy.get('[data-testid="handoff-qr-frame-chip"]').should("contain.text", "Frame 1 / 3");
        cy.get('[data-testid="handoff-qr-play-pause-btn"]')
            .should("have.attr", "aria-pressed", "false")
            .click()
            .should("have.attr", "aria-pressed", "true");

        cy.get('[data-testid="handoff-qr-next-btn"]').click();
        cy.get('[data-testid="handoff-qr-frame-chip"]').should("contain.text", "Frame 2 / 3");
        cy.get('[data-testid="handoff-qr-next-btn"]').click();
        cy.get('[data-testid="handoff-qr-frame-chip"]').should("contain.text", "Frame 3 / 3");
        cy.get('[data-testid="handoff-qr-prev-btn"]').click();
        cy.get('[data-testid="handoff-qr-frame-chip"]').should("contain.text", "Frame 2 / 3");

        cy.get('[data-testid="handoff-qr-speed-2500"]').click().should("have.attr", "aria-pressed", "true");

        // Download Signed JSON, CSV Worklist, and Site Public Key (.pem)
        cy.get('[data-testid="handoff-download-json-btn"]').click();
        cy.wait("@downloadJson").its("request.url").should("include", "download=true");

        cy.get('[data-testid="handoff-download-csv-btn"]').click();
        cy.wait("@downloadCsv").its("request.url").should("include", "download=true");

        cy.get('[data-testid="handoff-download-pem-btn"]').click();
        cy.wait("@downloadPem");

        // Scope selector switch to Selected Issues Only (2)
        cy.get('[data-testid="handoff-scope-select"]').click();
        cy.get('[data-testid="handoff-scope-selected"]')
            .should("contain.text", "Selected Issues Only (2)")
            .click();
        cy.wait("@fetchQrPackage").its("request.url").should("include", "indicatorIds=ind-lane-4%2Cind-lane-7");
    });

    it("handles Import tab dry-run preview, confirmation commit calling onImported, alreadyImported gating, and Viewer read-only notice", () => {
        const onImported = cy.stub().as("onImported");

        cy.intercept("POST", "/sensorhub/oscar/diagnostics/handoff/import-receipt", (req) => {
            if (req.body.dryRun === true) {
                expect(req.body.receipt.receiptId).to.equal("sr-nmt-20261204-09");
                req.reply({statusCode: 200, body: SAMPLE_DRY_RUN_RESPONSE});
                return;
            }
            expect(req.body.dryRun).to.equal(false);
            expect(req.body.receipt.receiptId).to.equal("sr-nmt-20261204-09");
            req.reply({statusCode: 200, body: SAMPLE_APPLIED_RESPONSE});
        }).as("importReceipt");

        cy.mount(wrapProviders(
            <MaintenanceHandoffDialog
                open
                initialTab="import"
                onClose={cy.stub()}
                canAcknowledge
                onImported={onImported}
            />,
        ));

        cy.get('[data-testid="handoff-import-panel"]').should("be.visible");
        cy.get('[data-testid="handoff-receipt-paste-input"]')
            .invoke("val", JSON.stringify(SAMPLE_RECEIPT_JSON))
            .trigger("change");
        // Ensure React controlled state updates via input typing of a trailing space
        cy.get('[data-testid="handoff-receipt-paste-input"]').clear().type(JSON.stringify(SAMPLE_RECEIPT_JSON), {
            parseSpecialCharSequences: false,
            delay: 0,
        });

        cy.get('[data-testid="handoff-preview-import-btn"]').should("be.enabled").click();
        cy.wait("@importReceipt");

        // Verify dry-run preview table & metadata
        cy.get('[data-testid="handoff-import-preview"]').should("be.visible")
            .and("contain.text", "sr-nmt-20261204-09")
            .and("contain.text", "J. Rivera");
        cy.get('[data-testid="handoff-preview-row-0"]')
            .should("contain.text", "Lane 4")
            .and("contain.text", "Replaced HV connector and resealed detector enclosure")
            .and("contain.text", "Ready to Apply");
        cy.get('[data-testid="handoff-preview-row-1"]')
            .should("contain.text", "Lane 7")
            .and("contain.text", "Awaiting spare PMT assembly next week");

        // Confirm & Apply (dryRun: false)
        cy.get('[data-testid="handoff-confirm-import-btn"]').should("be.enabled").click();
        cy.wait("@importReceipt");

        cy.get('[data-testid="handoff-import-success"]')
            .should("be.visible")
            .and("contain.text", "sr-nmt-20261204-09")
            .and("contain.text", "2 of 2 entries applied");
        cy.get("@onImported").should("have.been.calledOnce");

        // Now verify alreadyImported: true shows amber warning and disables Confirm
        cy.intercept("POST", "/sensorhub/oscar/diagnostics/handoff/import-receipt", {
            statusCode: 200,
            body: {
                ...SAMPLE_DRY_RUN_RESPONSE,
                alreadyImported: true,
                importedBy: "admin",
                importedAt: "2026-12-04T15:50:00Z",
            },
        }).as("importAlreadyImported");

        cy.get('[data-testid="handoff-import-another-btn"]').click();
        cy.get('[data-testid="handoff-receipt-file-input"]').selectFile({
            contents: Cypress.Buffer.from(JSON.stringify(SAMPLE_RECEIPT_JSON)),
            fileName: "service-receipt.json",
            mimeType: "application/json",
        }, {force: true});
        cy.wait("@importAlreadyImported");

        cy.get('[data-testid="handoff-already-imported-alert"]')
            .should("be.visible")
            .and("contain.text", "already been imported")
            .and("contain.text", "admin");
        cy.get('[data-testid="handoff-confirm-import-btn"]').should("be.disabled");

        // Read-only Viewer role cannot access import controls
        cy.mount(wrapProviders(
            <MaintenanceHandoffDialog
                open
                initialTab="import"
                onClose={cy.stub()}
                canAcknowledge={false}
            />,
        ));
        cy.get('[data-testid="handoff-import-readonly-notice"]').should("be.visible");
        cy.get('[data-testid="handoff-preview-import-btn"]').should("not.exist");
        cy.get('[data-testid="handoff-scanner-toggle-btn"]').should("not.exist");
    });

    it("reassembles multi-frame OSCAR-SR:1: webcam scans in order and auto-triggers dry-run preview", () => {
        const harness = createScannerHarness();

        cy.intercept("POST", "/sensorhub/oscar/diagnostics/handoff/import-receipt", (req) => {
            expect(req.body.dryRun).to.equal(true);
            expect(req.body.qrFrames).to.deep.equal([
                "OSCAR-SR:1:1/2/CAFE1234:CHUNKONE",
                "OSCAR-SR:1:2/2/CAFE1234:CHUNKTWO",
            ]);
            req.reply({statusCode: 200, body: SAMPLE_DRY_RUN_RESPONSE});
        }).as("qrDryRun");

        cy.mount(wrapProviders(
            <MaintenanceHandoffDialog
                open
                initialTab="import"
                onClose={cy.stub()}
                canAcknowledge
                {...harness.props}
            />,
        ));

        cy.get('[data-testid="handoff-scanner-toggle-btn"]').click();
        cy.wrap(null).should(() => expect(harness.instances).to.have.length(1));
        cy.get('[data-testid="handoff-scanner-status"]').should("contain.text", "Scanning");

        // Feed frame 2/2 first (out-of-order)
        cy.then(() => {
            harness.instances[0].onDecode({data: "OSCAR-SR:1:2/2/CAFE1234:CHUNKTWO", cornerPoints: []});
        });
        cy.get('[data-testid="handoff-scanner-progress"]')
            .should("be.visible")
            .and("contain.text", "Captured 1 / 2 frames")
            .and("contain.text", "Waiting for frame(s): 1");

        // Outbound OSCAR-MH:1: QR produces a non-fatal warning
        cy.then(() => {
            harness.instances[0].onDecode({data: "OSCAR-MH:1:1/1/CAFE1234:HANDOFF", cornerPoints: []});
        });
        cy.get('[data-testid="handoff-scanner-notice"]')
            .should("be.visible")
            .and("contain.text", "OSCAR-MH:1:");

        // Feed frame 1/2 -> completes capture, stops webcam, and auto-triggers dryRun preview
        cy.then(() => {
            harness.instances[0].onDecode({data: "OSCAR-SR:1:1/2/CAFE1234:CHUNKONE", cornerPoints: []});
        });

        cy.wait("@qrDryRun");
        cy.get('[data-testid="handoff-import-preview"]').should("be.visible");
        cy.then(() => {
            expect(harness.instances[0].destroy).to.have.been.calledOnce;
            expect(harness.instances[0].trackStop).to.have.been.calledOnce;
        });
    });

    it("wires Maintenance Handoff toolbar and Bulk Triage Export Selected Handoff buttons inside SubsystemDiagnosticsConsole", () => {
        const onRequestRefresh = cy.stub().as("onRequestRefresh");

        cy.intercept("GET", "/sensorhub/oscar/diagnostics/handoff/package*format=qr*", {
            statusCode: 200,
            body: SAMPLE_MULTI_FRAME_QR_RESPONSE,
        }).as("consoleHandoffQr");

        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                controlledData={SAMPLE_CONSOLE_DATA}
                onRequestRefresh={onRequestRefresh}
                sectionMode="issues"
                canAcknowledge
            />,
        ));

        // Main Maintenance Issues toolbar button opens dialog in Active + Deferred scope
        cy.get('[data-testid="open-maintenance-handoff-btn"]').should("be.visible").click();
        cy.wait("@consoleHandoffQr").its("request.url").should("include", "statuses=ACTIVE%2CDEFERRED_MAINTENANCE");
        cy.get('[data-testid="handoff-close-btn"]').click();
        cy.get('[data-testid="maintenance-handoff-dialog"]').should("not.exist");

        // Selecting rows opens Bulk Triage sticky bar with Export Selected Handoff button
        cy.get('[data-testid="dtc-select-DIAG-GAMMA-HV-SHORT-Lane04"] input[type="checkbox"]').click();
        cy.get('[data-testid="dtc-select-DIAG-GAMMA-DIURNAL-Lane07"] input[type="checkbox"]').click();
        cy.get('[data-testid="diagnostics-bulk-handoff-btn"]').should("be.visible").click();
        cy.wait("@consoleHandoffQr").its("request.url").should("include", "indicatorIds=ind-lane-4%2Cind-lane-7");
    });

    it("normalizes live Java backend dry-run JSON (entryCount, wouldApplyEntries, unmatchedEntries, WILL_APPLY) and enables Confirm & Apply", () => {
        const onImported = cy.stub().as("onLiveImported");
        cy.intercept("POST", "/sensorhub/oscar/diagnostics/handoff/import-receipt", (req) => {
            if (req.body.dryRun === true) {
                req.reply({
                    statusCode: 200,
                    body: {
                        schema: "org.oscar.service-receipt",
                        version: 1,
                        receiptId: "sr-nmt-demo-001",
                        sourceSystem: "NMT",
                        handoffId: null,
                        dryRun: true,
                        alreadyImported: false,
                        entryCount: 1,
                        appliedEntries: 0,
                        annotationsCreated: 0,
                        indicatorsUpdated: 0,
                        unmatchedEntries: 0,
                        wouldApplyEntries: 1,
                        wouldAnnotateOnlyEntries: 0,
                        results: [
                            {
                                index: 0,
                                status: "WILL_APPLY",
                                matchedIndicatorId: "ind-demo-align",
                                dtcCode: "DIAG-GAMMA-ALIGNMENT",
                                targetUid: "urn:osh:system:lane:demo-lane-01",
                                targetLabel: "DemoLane01",
                                serviceCategory: "CALIBRATION",
                                resolutionAction: "RESOLVE",
                                previousState: "ACTIVE",
                                newState: "RESOLVED",
                                annotationId: null,
                            },
                        ],
                    },
                });
                return;
            }
            req.reply({
                statusCode: 200,
                body: {
                    schema: "org.oscar.service-receipt",
                    version: 1,
                    receiptId: "sr-nmt-demo-001",
                    sourceSystem: "NMT",
                    handoffId: null,
                    dryRun: false,
                    alreadyImported: false,
                    entryCount: 1,
                    appliedEntries: 1,
                    annotationsCreated: 1,
                    indicatorsUpdated: 1,
                    unmatchedEntries: 0,
                    results: [
                        {
                            index: 0,
                            status: "APPLIED",
                            matchedIndicatorId: "ind-demo-align",
                            dtcCode: "DIAG-GAMMA-ALIGNMENT",
                            targetUid: "urn:osh:system:lane:demo-lane-01",
                            targetLabel: "DemoLane01",
                            serviceCategory: "CALIBRATION",
                            resolutionAction: "RESOLVE",
                            previousState: "ACTIVE",
                            newState: "RESOLVED",
                            annotationId: "ann-demo-001",
                        },
                    ],
                },
            });
        }).as("liveImportReceipt");

        cy.mount(wrapProviders(
            <MaintenanceHandoffDialog
                open
                initialTab="import"
                onClose={cy.stub()}
                canAcknowledge
                onImported={onImported}
            />,
        ));

        cy.get('[data-testid="handoff-receipt-paste-input"]').clear().type(
            JSON.stringify({
                schema: "org.oscar.service-receipt",
                version: 1,
                receiptId: "sr-nmt-demo-001",
                sourceSystem: "NMT",
                entries: [
                    {
                        targetLabel: "DemoLane01",
                        dtcCode: "DIAG-GAMMA-ALIGNMENT",
                        resolutionAction: "RESOLVE",
                        serviceCategory: "CALIBRATION",
                        workPerformed: "Aligned gamma detector g4 gain.",
                    },
                ],
            }),
            {parseSpecialCharSequences: false, delay: 0},
        );
        cy.get('[data-testid="handoff-preview-import-btn"]').click();
        cy.wait("@liveImportReceipt");

        // Must never display "undefined" counts and must enable Confirm & Apply!
        cy.get('[data-testid="handoff-import-preview"]')
            .should("be.visible")
            .and("not.contain.text", "undefined")
            .and("contain.text", "1 entries")
            .and("contain.text", "1 to apply")
            .and("contain.text", "0 skipped");
        cy.get('[data-testid="handoff-preview-row-0"]').should("contain.text", "Ready to Apply");
        cy.get('[data-testid="handoff-confirm-import-btn"]').should("be.enabled").click();
        cy.wait("@liveImportReceipt");
        cy.get('[data-testid="handoff-import-success"]')
            .should("be.visible")
            .and("not.contain.text", "undefined");
        cy.get("@onLiveImported").should("have.been.calledOnce");
    });
});
