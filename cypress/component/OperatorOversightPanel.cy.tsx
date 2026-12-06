import React from "react";
import {configureStore} from "@reduxjs/toolkit";
import {Provider} from "react-redux";
import {ThemeProvider} from "@mui/material";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import {getTheme} from "../../src/app/style/theme";
import oshReducer from "../../src/lib/state/OSHSlice";
import laneReducer from "../../src/lib/state/OSCARLaneSlice";
import OperatorOversightPanel from "../../src/app/_components/national/OperatorOversightPanel";
import NationalViewPage from "../../src/app/national-view/page";
import AdjudicationLog from "../../src/app/_components/adjudication/AdjudicationLog";
import {ADJ_DEF} from "../../src/lib/data/Constants";
import {appendAdjudicationProvenance} from "../../src/lib/data/oscar/adjudication/AdjudicationMetadata";

function createNode(overrides: {
    id: string;
    name: string;
    address: string;
    port: number;
    isDefaultNode?: boolean;
    authHeader?: Record<string, string>;
}) {
    return {
        id: overrides.id,
        name: overrides.name,
        address: overrides.address,
        port: overrides.port,
        oshPathRoot: "/sensorhub",
        csAPIEndpoint: "/api",
        bucketsEndpoint: "/buckets",
        isDefaultNode: Boolean(overrides.isDefaultNode),
        oscarServiceSystem: null,
        getBasicAuthHeader: () => overrides.authHeader ?? {},
        getConnectedSystemsEndpoint: () => `https://${overrides.address}:${overrides.port}/sensorhub/api`,
        fetchLatestObservationWithFilter: cy.stub().resolves([{
            properties: {
                result: {
                    allTime: {numOccupancies: 10, numGammaAlarms: 2, numNeutronAlarms: 0, numGammaNeutronAlarms: 0, numFaults: 0, numGammaFaults: 0, numNeutronFaults: 0, numTampers: 0},
                    monthly: {numOccupancies: 10, numGammaAlarms: 2, numNeutronAlarms: 0, numGammaNeutronAlarms: 0, numFaults: 0, numGammaFaults: 0, numNeutronFaults: 0, numTampers: 0},
                    weekly: {numOccupancies: 5, numGammaAlarms: 1, numNeutronAlarms: 0, numGammaNeutronAlarms: 0, numFaults: 0, numGammaFaults: 0, numNeutronFaults: 0, numTampers: 0},
                    daily: {numOccupancies: 1, numGammaAlarms: 0, numNeutronAlarms: 0, numGammaNeutronAlarms: 0, numFaults: 0, numGammaFaults: 0, numNeutronFaults: 0, numTampers: 0},
                },
            },
        }]),
        fetchNodeControlStreams: cy.stub().resolves([]),
    } as any;
}

const PORT_ALPHA_PAYLOAD = {
    schemaVersion: 1,
    generatedAt: "2026-12-05T12:00:00Z",
    nodeId: "node-alpha",
    siteName: "Port Alpha",
    windowStart: "2026-11-05T12:00:00Z",
    windowEnd: "2026-12-05T12:00:00Z",
    laneUidFilter: [],
    backfill: {
        state: "COMPLETED",
        startedAt: "2026-12-01T00:00:00Z",
        completedAt: "2026-12-01T00:05:00Z",
        processedRecords: 420,
        processedMonths: 12,
        totalMonthsDiscovered: 12,
        currentMonth: null,
        lastError: null,
    },
    summary: {
        operatorCount: 3,
        humanOperatorCount: 2,
        inactiveHistoricalOperatorCount: 1,
        automatedActorCount: 1,
        unattributedActorCount: 0,
        totalActions: 120,
        uniqueAlarmsTouched: 98,
        totalInitialTriages: 98,
        totalReAdjudications: 22,
        totalSecondaryRequested: 14,
        totalSecondaryCompleted: 12,
        totalDispositionRevisions: 5,
        totalOverturnedInitials: 3,
        siteOverturnRatePct: 3.1,
        modeCounts: {EVENT_DETAILS: 55, QUICK_VIEW: 25, BULK_UI: 30, EML_AUTO: 10},
        totalBulkActions: 30,
        totalBulkBatches: 3,
        siteBulkRatioPct: 25.0,
        totalNeutronActions: 6,
        totalNeutronBulkCount: 2,
        faultOrWeatherContextBulkCount: 12,
        rapidBurstClusterCount: 1,
        initialLatencySamples: 98,
        latencyP50Sec: 22.0,
        latencyP90Sec: 185.0,
        latencyMaxSec: 1400.0,
        latencyHistogram: {"<5s": 10, "5-15s": 25, "15-60s": 40},
        observedDwellSamples: 72,
        avgDwellSec: 28.4,
        flaggedOperatorCount: 1,
        attentionFlagCounts: {HIGH_BULK_RATIO: 1, NEUTRON_BULK_CLEARANCE: 1},
    },
    operators: [
        {
            username: "maria.ops",
            accountStatus: "ACTIVE",
            activeDays: 18,
            lanesTouched: ["Lane 1", "Lane 2"],
            totalActions: 70,
            uniqueAlarmsTouched: 60,
            initialTriageCount: 60,
            reAdjudicationCount: 10,
            secondaryRequestedCount: 10,
            secondaryCompletedCount: 8,
            dispositionRevisionCount: 3,
            overturnedByLaterReviewerCount: 2,
            overturnRatePct: 3.3,
            modeCounts: {EVENT_DETAILS: 30, QUICK_VIEW: 10, BULK_UI: 30},
            bulkActionCount: 30,
            bulkBatchCount: 3,
            bulkRatioPct: 42.9,
            neutronActionCount: 5,
            neutronBulkCount: 2,
            gammaActionCount: 65,
            faultOrWeatherContextBulkCount: 12,
            rapidBurstClusterCount: 0,
            rapidBurstActionCount: 0,
            codeCounts: {"1": 40, "4": 20, "9": 10},
            dominantCode: 1,
            dominantCodeSharePct: 57.1,
            initialLatencySamples: 60,
            latencyP50Sec: 18.0,
            latencyP90Sec: 145.0,
            latencyMaxSec: 900.0,
            latencyHistogram: {},
            observedDwellSamples: 40,
            avgDwellSec: 28.4,
            minDwellSec: 6.0,
            maxDwellSec: 95.0,
            firstActionAt: "2026-11-06T08:00:00Z",
            lastActionAt: "2026-12-05T10:00:00Z",
            attentionFlags: ["HIGH_BULK_RATIO", "NEUTRON_BULK_CLEARANCE"],
            attentionFlagDetails: [
                {
                    code: "HIGH_BULK_RATIO",
                    severity: "WARN",
                    summary: "Bulk clearances accounted for 42.9% of adjudications.",
                    overlappingFaultOrWeatherContext: false,
                },
                {
                    code: "NEUTRON_BULK_CLEARANCE",
                    severity: "CRITICAL",
                    summary: "2 Neutron alarms cleared via bulk workflow.",
                    overlappingFaultOrWeatherContext: false,
                },
            ],
        },
        {
            username: "former.lead",
            accountStatus: "INACTIVE_HISTORICAL",
            activeDays: 9,
            lanesTouched: ["Lane 1"],
            totalActions: 40,
            uniqueAlarmsTouched: 30,
            initialTriageCount: 28,
            reAdjudicationCount: 12,
            secondaryRequestedCount: 4,
            secondaryCompletedCount: 4,
            dispositionRevisionCount: 2,
            overturnedByLaterReviewerCount: 1,
            overturnRatePct: 3.6,
            modeCounts: {LEGACY_UNCLASSIFIED: 40},
            bulkActionCount: 0,
            bulkBatchCount: 0,
            bulkRatioPct: 0.0,
            neutronActionCount: 1,
            neutronBulkCount: 0,
            gammaActionCount: 39,
            faultOrWeatherContextBulkCount: 0,
            rapidBurstClusterCount: 0,
            rapidBurstActionCount: 0,
            codeCounts: {"1": 20, "4": 20},
            dominantCode: 1,
            dominantCodeSharePct: 50.0,
            initialLatencySamples: 28,
            latencyP50Sec: 45.0,
            latencyP90Sec: 240.0,
            latencyMaxSec: 600.0,
            latencyHistogram: {},
            observedDwellSamples: 0,
            avgDwellSec: null,
            minDwellSec: null,
            maxDwellSec: null,
            firstActionAt: "2026-11-05T13:00:00Z",
            lastActionAt: "2026-11-20T18:00:00Z",
            attentionFlags: [],
            attentionFlagDetails: [],
        },
        {
            username: "EML",
            accountStatus: "AUTOMATED",
            activeDays: 15,
            lanesTouched: ["Lane 2"],
            totalActions: 10,
            uniqueAlarmsTouched: 10,
            initialTriageCount: 10,
            reAdjudicationCount: 0,
            secondaryRequestedCount: 0,
            secondaryCompletedCount: 0,
            dispositionRevisionCount: 0,
            overturnedByLaterReviewerCount: 0,
            overturnRatePct: 0.0,
            modeCounts: {EML_AUTO: 10},
            bulkActionCount: 0,
            bulkBatchCount: 0,
            bulkRatioPct: 0.0,
            neutronActionCount: 0,
            neutronBulkCount: 0,
            gammaActionCount: 10,
            faultOrWeatherContextBulkCount: 0,
            rapidBurstClusterCount: 0,
            rapidBurstActionCount: 0,
            codeCounts: {"9999": 10},
            dominantCode: 9999,
            dominantCodeSharePct: 100.0,
            initialLatencySamples: 10,
            latencyP50Sec: 1.0,
            latencyP90Sec: 2.0,
            latencyMaxSec: 3.0,
            latencyHistogram: {},
            observedDwellSamples: 0,
            avgDwellSec: null,
            minDwellSec: null,
            maxDwellSec: null,
            firstActionAt: "2026-11-10T01:00:00Z",
            lastActionAt: "2026-12-04T23:00:00Z",
            attentionFlags: [],
            attentionFlagDetails: [],
        },
    ],
    recentBulkBatches: [
        {
            batchId: "batch-rain-1",
            username: "maria.ops",
            accountStatus: "ACTIVE",
            submissionMode: "BULK_UI",
            rapidBurstDetected: false,
            startedAt: "2026-12-04T14:10:00Z",
            endedAt: "2026-12-04T14:10:06Z",
            durationSec: 6.0,
            eventCount: 12,
            declaredBatchSize: 12,
            primaryCode: 4,
            codeCounts: {"4": 12},
            laneUids: ["urn:lane:1"],
            laneNames: ["Lane 1"],
            neutronAlarmCount: 0,
            gammaAlarmCount: 12,
            observedDwellSamples: 12,
            avgDwellSec: 25.0,
            overlappingFaultOrWeatherContext: true,
            overlappingContextCodes: ["DIAG-GAMMA-RAIN-WASHOUT"],
            overlappingContextSummary: "Active rainfall washout advisory on Lane 1",
            commentSummary: "Cleared rain washout alarms\nOSCAR_ADJ_META:{\"mode\":\"BULK_UI\",\"batchId\":\"batch-rain-1\",\"batchSize\":12}",
        },
        {
            batchId: "batch-neutron-2",
            username: "maria.ops",
            accountStatus: "ACTIVE",
            submissionMode: "BULK_UI",
            rapidBurstDetected: true,
            startedAt: "2026-12-05T09:15:00Z",
            endedAt: "2026-12-05T09:15:04Z",
            durationSec: 4.0,
            eventCount: 6,
            declaredBatchSize: 6,
            primaryCode: 1,
            codeCounts: {"1": 6},
            laneUids: ["urn:lane:2"],
            laneNames: ["Lane 2"],
            neutronAlarmCount: 2,
            gammaAlarmCount: 4,
            observedDwellSamples: 6,
            avgDwellSec: 9.0,
            overlappingFaultOrWeatherContext: false,
            overlappingContextCodes: [],
            overlappingContextSummary: "",
            commentSummary: "Shift handoff clearance",
        },
    ],
};

const PORT_BETA_PAYLOAD = {
    ...PORT_ALPHA_PAYLOAD,
    nodeId: "node-beta",
    siteName: "Port Beta",
    summary: {
        ...PORT_ALPHA_PAYLOAD.summary,
        operatorCount: 1,
        humanOperatorCount: 1,
        inactiveHistoricalOperatorCount: 0,
        automatedActorCount: 0,
        totalActions: 45,
        uniqueAlarmsTouched: 45,
        totalInitialTriages: 45,
        totalReAdjudications: 0,
        totalBulkActions: 0,
        siteBulkRatioPct: 0.0,
        totalNeutronBulkCount: 0,
        flaggedOperatorCount: 0,
        latencyP50Sec: 11.0,
        latencyP90Sec: 32.0,
    },
    operators: [
        {
            ...PORT_ALPHA_PAYLOAD.operators[0],
            username: "beta.operator",
            totalActions: 45,
            uniqueAlarmsTouched: 45,
            initialTriageCount: 45,
            reAdjudicationCount: 0,
            bulkActionCount: 0,
            bulkRatioPct: 0.0,
            neutronBulkCount: 0,
            attentionFlags: [],
            attentionFlagDetails: [],
        },
    ],
    recentBulkBatches: [],
};

describe("OperatorOversightPanel & Multi-Port National Oversight", () => {
    beforeEach(() => {
        localStorage.setItem("language", "en");
    });

    it("compares multiple federated ports, tolerates pre-4.2.0 404 nodes, and inspects operator scorecards and fault/rain batch context", () => {
        const nodeAlpha = createNode({
            id: "node-alpha",
            name: "Port Alpha",
            address: "alpha.example.test",
            port: 8443,
            authHeader: {Authorization: "Bearer oscar_fed_alpha_token"},
        });
        const nodeBeta = createNode({
            id: "node-beta",
            name: "Port Beta",
            address: "beta.example.test",
            port: 8443,
            authHeader: {Authorization: "Bearer oscar_fed_beta_token"},
        });
        const nodeLegacy = createNode({
            id: "node-legacy",
            name: "Port Legacy 4.1",
            address: "legacy.example.test",
            port: 8443,
            authHeader: {Authorization: "Bearer oscar_fed_legacy_token"},
        });

        const seenAuthHeaders: Record<string, string> = {};
        const originalFetch = window.fetch;
        (window as any).fetch = (input: RequestInfo | URL, init?: RequestInit) => {
            const url = String(input);
            const headers = (init?.headers ?? {}) as Record<string, string>;
            if (url.includes("alpha.example.test")) {
                seenAuthHeaders.alpha = headers.Authorization ?? "";
                return Promise.resolve(new Response(JSON.stringify(PORT_ALPHA_PAYLOAD), {status: 200}));
            }
            if (url.includes("beta.example.test")) {
                seenAuthHeaders.beta = headers.Authorization ?? "";
                return Promise.resolve(new Response(JSON.stringify(PORT_BETA_PAYLOAD), {status: 200}));
            }
            if (url.includes("legacy.example.test")) {
                return Promise.resolve(new Response("Not Found", {status: 404}));
            }
            return Promise.resolve(new Response("Not Found", {status: 404}));
        };

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <OperatorOversightPanel nodes={[nodeAlpha, nodeBeta, nodeLegacy]} />
                </LanguageProvider>
            </ThemeProvider>,
        );

        // Port-by-port comparison table shows all 3 sites and graceful Pre-4.2.0 error badge
        cy.get('[data-testid="oversight-port-comparison-table"]').should("be.visible");
        cy.get('[data-testid="oversight-port-row-node-alpha"]').should("contain.text", "Port Alpha").and("contain.text", "120");
        cy.get('[data-testid="oversight-port-row-node-beta"]').should("contain.text", "Port Beta").and("contain.text", "45");
        cy.get('[data-testid="oversight-port-row-node-legacy"]')
            .should("contain.text", "Port Legacy 4.1")
            .find('[data-testid="oversight-port-error-badge"]')
            .should("contain.text", "Pre-4.2.0 / Unsupported");

        // Verify federated Bearer token headers were sent
        cy.then(() => {
            expect(seenAuthHeaders.alpha).to.equal("Bearer oscar_fed_alpha_token");
            expect(seenAuthHeaders.beta).to.equal("Bearer oscar_fed_beta_token");
        });

        // Default inspected site is Port Alpha
        cy.get('[data-testid="kpi-total-actions"]').should("contain.text", "120");
        cy.get('[data-testid="kpi-neutron-bulk"]').should("contain.text", "2");

        // Per-operator scorecard verifies Historical status + N/A dwell time + attention flags
        cy.get('[data-testid="oversight-operator-row-maria.ops"]').within(() => {
            cy.get('[data-testid="operator-status-active"]').should("contain.text", "Active");
            cy.get('[data-testid="oversight-flag-HIGH_BULK_RATIO"]').should("be.visible");
            cy.get('[data-testid="oversight-flag-NEUTRON_BULK_CLEARANCE"]').should("be.visible");
            cy.get('[data-testid="oversight-dwell-maria.ops"]').should("contain.text", "28s");
        });

        cy.get('[data-testid="oversight-operator-row-former.lead"]').within(() => {
            cy.get('[data-testid="operator-status-historical"]').should("contain.text", "Historical");
            cy.get('[data-testid="oversight-dwell-former.lead"]').should("contain.text", "N/A");
        });

        // Bulk batches table verifies Fault/Rain context badge, Neutron badge, and stripped sentinel
        cy.get('[data-testid="oversight-batch-row-batch-rain-1"]').within(() => {
            cy.get('[data-testid="batch-context-badge"]').should("contain.text", "Fault / Rain Context");
            cy.contains("Cleared rain washout alarms").should("be.visible");
            cy.contains("OSCAR_ADJ_META").should("not.exist");
        });
        cy.get('[data-testid="oversight-batch-row-batch-neutron-2"]').within(() => {
            cy.get('[data-testid="batch-neutron-badge"]').should("contain.text", "2 Neutron");
            cy.get('[data-testid="batch-no-context-badge"]').should("be.visible");
        });

        // Search & filter inside operator scorecard
        cy.get('[data-testid="oversight-operator-search"]').type("former");
        cy.get('[data-testid="oversight-operator-row-former.lead"]').should("exist");
        cy.get('[data-testid="oversight-operator-row-maria.ops"]').should("not.exist");
        cy.get('[data-testid="oversight-operator-search"]').clear();

        // Click Port Beta to switch inspected site
        cy.get('[data-testid="oversight-inspect-port-node-beta"]').click();
        cy.get('[data-testid="oversight-active-site-heading"]').should("contain.text", "Port Beta");
        cy.get('[data-testid="kpi-total-actions"]').should("contain.text", "45");
        cy.get('[data-testid="oversight-operator-row-beta.operator"]').should("exist");

        cy.then(() => {
            (window as any).fetch = originalFetch;
        });
    });

    it("emits zero operator-assessment traffic on /national-view until Admin clicks Operator Oversight tab", () => {
        const localNode = createNode({
            id: "node-local",
            name: "Local Port",
            address: "localhost",
            port: 8443,
            isDefaultNode: true,
        });

        let oversightRequests = 0;
        const originalFetch = window.fetch;
        (window as any).fetch = (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes("/operator-assessment")) {
                oversightRequests += 1;
                return Promise.resolve(new Response(JSON.stringify(PORT_ALPHA_PAYLOAD), {status: 200}));
            }
            return Promise.resolve(new Response(JSON.stringify({}), {status: 404}));
        };

        const store = configureStore({
            reducer: {
                oshSlice: oshReducer,
                laneSlice: laneReducer,
            },
            middleware: (getDefaultMiddleware) => getDefaultMiddleware({
                immutableCheck: false,
                serializableCheck: false,
            }),
            preloadedState: {
                oshSlice: {nodes: [localNode], configNode: localNode},
                laneSlice: {lanes: [], laneMap: new Map(), oscarService: []},
            } as any,
        });

        cy.mount(
            <Provider store={store as any}>
                <ThemeProvider theme={getTheme("light")}>
                    <LanguageProvider>
                        <DataSourceContext.Provider value={{
                            laneMapRef: {current: new Map()},
                            laneMapReady: true,
                            readyLaneNames: new Set(),
                            activeViewKey: null,
                            viewError: null,
                            currentSession: {isAdmin: true},
                            scopedHref: (path: string) => path,
                        } as any}>
                            <NationalViewPage />
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </ThemeProvider>
            </Provider>,
        );

        cy.get('[data-testid="national-tab-site-statistics"]').should("be.visible");
        cy.get('[data-testid="national-tab-operator-oversight"]').should("be.visible");
        cy.then(() => {
            expect(oversightRequests).to.equal(0);
        });

        cy.get('[data-testid="national-tab-operator-oversight"]').click();
        cy.get('[data-testid="operator-oversight-panel"]').should("be.visible");
        cy.get('[data-testid="kpi-total-actions"]').should("contain.text", "120");
        cy.then(() => {
            expect(oversightRequests).to.be.at.least(1);
            (window as any).fetch = originalFetch;
        });
    });

    it("strips OSCAR_ADJ_META from AdjudicationLog feedback and renders a compact Bulk (N) chip", () => {
        const stampedFeedback = appendAdjudicationProvenance("Confirmed fertilizer NORM load", {
            mode: "BULK_UI",
            batchId: "batch-log-1",
            batchSize: 8,
            dwellSec: 19,
        });

        const fakeNode = {
            id: "node-1",
            address: "localhost",
            port: 8443,
            oshPathRoot: "/sensorhub",
            bucketsEndpoint: "/buckets",
            getConnectedSystemsEndpoint: () => "https://localhost:8443/sensorhub/api",
            getBasicAuthHeader: () => ({}),
        } as any;

        const fakeLane = {
            laneName: "Lane 1",
            parentNode: fakeNode,
            systems: [{properties: {id: "sys-1"}}],
            controlStreams: [{
                properties: {
                    id: "cs-adj-1",
                    "system@id": "sys-1",
                    controlledProperties: [{definition: ADJ_DEF}],
                },
            }],
            createRealTimeConSysApi: () => null,
        } as any;

        const originalFetch = window.fetch;
        (window as any).fetch = (input: RequestInfo | URL) => {
            const url = String(input);
            if (url.includes("/observations/obs-bulk-1")) {
                return Promise.resolve(new Response(JSON.stringify({
                    properties: {result: {adjudicatedIds: ["cmd-bulk-1"]}},
                }), {status: 200}));
            }
            if (url.includes("/commands/cmd-bulk-1/status")) {
                return Promise.resolve(new Response(JSON.stringify({
                    items: [{
                        id: "status-1",
                        "command@id": "cmd-bulk-1",
                        reportTime: "2026-12-05T10:00:00Z",
                        results: [{
                            data: {
                                occupancyObsId: "obs-bulk-1",
                                username: "maria.ops",
                                adjudicationCode: 1,
                                feedback: stampedFeedback,
                                isotopes: [],
                                filePaths: [],
                                secondaryInspectionStatus: "NONE",
                                vehicleId: "TRK-77",
                            },
                        }],
                    }],
                }), {status: 200}));
            }
            return Promise.resolve(new Response(JSON.stringify({items: []}), {status: 200}));
        };

        const sampleEvent: any = {
            id: 1,
            laneId: "Lane 1",
            occupancyCount: "501",
            occupancyObsId: "obs-bulk-1",
            adjudicatedIds: ["cmd-bulk-1"],
        };

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <DataSourceContext.Provider value={{
                        laneMapRef: {current: new Map([["Lane 1", fakeLane]])},
                    } as any}>
                        <AdjudicationLog event={sampleEvent} node={fakeNode} />
                    </DataSourceContext.Provider>
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.get('[data-testid="adjudication-bulk-provenance-chip"]')
            .should("be.visible")
            .and("contain.text", "Bulk (8)");
        cy.contains("Confirmed fertilizer NORM load").should("be.visible");
        cy.contains("OSCAR_ADJ_META").should("not.exist");

        cy.then(() => {
            (window as any).fetch = originalFetch;
        });
    });
});
