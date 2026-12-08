import React from "react";
import {configureStore} from "@reduxjs/toolkit";
import {Provider} from "react-redux";
import {AppRouterContext} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import EventTable from "../../src/app/_components/event-table/EventTable";
import BulkAdjudicationDialog, {
    BulkAdjudicationSummary,
} from "../../src/app/_components/event-table/BulkAdjudicationDialog";
import ReportTypeSelect from "../../src/app/_components/reportgen/ReportTypeSelector";
import eventDataReducer from "../../src/lib/state/EventDataSlice";
import oscarClientReducer from "../../src/lib/state/OSCARClientSlice";
import eventPreviewReducer from "../../src/lib/state/EventPreviewSlice";
import {
    adjudicateEvents,
    BulkAdjudicationValues,
} from "../../src/lib/data/oscar/BulkAdjudication";
import {
    ADJ_METADATA_PREFIX,
    appendAdjudicationProvenance,
    BULK_JUSTIFICATION_THRESHOLD,
    parseAdjudicationProvenance,
} from "../../src/lib/data/oscar/adjudication/AdjudicationMetadata";
import {
    EML_METADATA_PREFIX,
    parseAdjudicationFeedbackWithEmlMetadata,
} from "../../src/lib/data/oscar/adjudication/EmlMetadata";
import {ADJ_DEF, OCCUPANCY_PILLAR_DEF} from "../../src/lib/data/Constants";
import {AdjudicationCodes} from "../../src/lib/data/oscar/adjudication/models/AdjudicationConstants";
import {LaneMapEntry} from "../../src/lib/data/oscar/LaneCollection";
import {EventTableData} from "../../src/lib/data/oscar/TableHelpers";

const FAKE_T = (key: string, values?: Record<string, unknown>) => {
    switch (key) {
        case "bulkAdjudication":
            return "Bulk adjudication";
        case "bulkAdjudicationSelectedWarning":
            return `This will adjudicate the ${values?.count} individually selected events.`;
        case "bulkAdjudicationAllFilteredWarning":
            return `This will adjudicate all ${values?.count} events in the current filtered result.`;
        case "bulkAdjudicationNeutronWarning":
            return `Selection includes ${values?.count} Neutron alarm(s). Review carefully before bulk clearance.`;
        case "bulkAdjudicationNeutronConfirmLabel":
            return `I confirm I have reviewed these ${values?.count} Neutron alarm(s) for bulk adjudication.`;
        case "bulkAdjudicationJustificationRequired":
            return `Batches of ${values?.threshold} or more alarms require a written justification.`;
        case "bulkAdjudicationJustificationHelper":
            return `Written reason required (${values?.threshold}+ alarms).`;
        case "adjudicateCount":
            return `Adjudicate ${values?.count}`;
        case "notes":
            return "Notes";
        case "cancel":
            return "Cancel";
        case "close":
            return "Close";
        default:
            return key;
    }
};

function createFakeLane(laneName: string, dataStreamId: string, controlStreamId: string): LaneMapEntry {
    const node = {
        id: "node-1",
        name: "Port Alpha",
        getConnectedSystemsEndpoint: () => "https://localhost:8443/sensorhub/api",
        getBasicAuthHeader: () => ({}),
        fetchNodeControlStreams: async (): Promise<any[]> => [],
    } as any;
    return {
        laneName,
        parentNode: node,
        datastreams: [
            {
                properties: {
                    id: dataStreamId,
                    observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                },
            },
        ],
        controlStreams: [
            {
                properties: {
                    id: controlStreamId,
                    controlledProperties: [{definition: ADJ_DEF}],
                },
            },
        ],
    } as unknown as LaneMapEntry;
}

function createFakeEvent(id: number, obsId: string): EventTableData {
    return {
        id,
        laneId: "Lane 1",
        parentNode: "Port Alpha",
        dataStreamId: "ds-1",
        occupancyObsId: obsId,
        status: "Gamma",
        adjudicatedIds: [],
        startTime: "2026-10-01T12:00:00.000Z",
        endTime: "2026-10-01T12:00:05.000Z",
        setOccupancyObsId: () => {},
    } as unknown as EventTableData;
}

describe("AdjudicationMetadata sentinel & EML coexistence", () => {
    it("appends and parses provenance cleanly without breaking EML_METADATA in either order", () => {
        const stamped = appendAdjudicationProvenance("Cleared rain washout", {
            mode: "BULK_UI",
            batchId: "batch-uuid-001",
            batchSize: 7,
            dwellSec: 18,
        });
        expect(stamped).to.contain(ADJ_METADATA_PREFIX);

        const parsed = parseAdjudicationProvenance(stamped);
        expect(parsed.cleanText).to.equal("Cleared rain washout");
        expect(parsed.provenance).to.deep.equal({
            mode: "BULK_UI",
            batchId: "batch-uuid-001",
            batchSize: 7,
            dwellSec: 18,
        });

        // Idempotent re-stamping replaces rather than duplicates the sentinel
        const restamped = appendAdjudicationProvenance(stamped, {
            mode: "EVENT_DETAILS",
            dwellSec: 42,
        });
        expect(restamped.split(ADJ_METADATA_PREFIX).length - 1).to.equal(1);
        const reparsed = parseAdjudicationProvenance(restamped);
        expect(reparsed.cleanText).to.equal("Cleared rain washout");
        expect(reparsed.provenance).to.deep.equal({
            mode: "EVENT_DETAILS",
            dwellSec: 42,
        });

        // Coexistence when EML_METADATA precedes OSCAR_ADJ_META
        const emlJson = JSON.stringify({adjudicatedBy: "EML", dispositionCode: 9999, result: "Non-Threat"});
        const emlThenMeta = `EML auto-cleared\n${EML_METADATA_PREFIX}${emlJson}\n${ADJ_METADATA_PREFIX}{"mode":"EML_AUTO"}`;
        const strippedEmlFirst = parseAdjudicationProvenance(emlThenMeta);
        expect(strippedEmlFirst.provenance).to.deep.equal({mode: "EML_AUTO"});
        expect(strippedEmlFirst.cleanText).to.contain(EML_METADATA_PREFIX);
        const emlParsed1 = parseAdjudicationFeedbackWithEmlMetadata(emlThenMeta);
        expect(emlParsed1.summaryText).to.equal("EML auto-cleared");
        expect(emlParsed1.emlMetadata?.adjudicatedBy).to.equal("EML");
        expect(emlParsed1.emlMetadata?.dispositionCode).to.equal(9999);

        // Coexistence when OSCAR_ADJ_META precedes EML_METADATA
        const metaThenEml = `Note\n${ADJ_METADATA_PREFIX}{"mode":"QUICK_VIEW","dwellSec":9}\n${EML_METADATA_PREFIX}${emlJson}`;
        const strippedMetaFirst = parseAdjudicationProvenance(metaThenEml);
        expect(strippedMetaFirst.provenance).to.deep.equal({mode: "QUICK_VIEW", dwellSec: 9});
        const emlParsed2 = parseAdjudicationFeedbackWithEmlMetadata(metaThenEml);
        expect(emlParsed2.summaryText).to.equal("Note");
        expect(emlParsed2.emlMetadata?.adjudicatedBy).to.equal("EML");

        // Truncated sentinel never leaks raw JSON prefix to operator
        const truncated = `Manual check\n${ADJ_METADATA_PREFIX}{"mode":"BULK_UI","batchId":"abc`;
        const parsedTruncated = parseAdjudicationProvenance(truncated);
        expect(parsedTruncated.cleanText).to.equal("Manual check");
        expect(parsedTruncated.provenance).to.equal(null);
    });

    it("stamps shared BULK_UI batchId, batchSize, and dwellSec across all commands in adjudicateEvents", async () => {
        const lane = createFakeLane("Lane 1", "ds-1", "cs-1");
        const laneMap = new Map<string, LaneMapEntry>([["Lane 1", lane]]);
        const events = [createFakeEvent(1, "obs-1"), createFakeEvent(2, "obs-2"), createFakeEvent(3, "obs-3")];

        const originalFetch = window.fetch;
        const sentBodies: any[] = [];
        (window as any).fetch = (_input: RequestInfo | URL, init?: RequestInit) => {
            sentBodies.push(JSON.parse(String(init?.body ?? "{}")));
            return Promise.resolve(new Response(JSON.stringify({id: "cmd-ok"}), {status: 200}));
        };

        try {
            const outcomes = await adjudicateEvents(events, laneMap, {
                adjudicationCode: AdjudicationCodes.codes[1],
                feedback: "Heavy rainfall washout on Lane 1",
                secondaryInspectionStatus: "NONE",
                vehicleId: "",
                dwellSec: 14,
            });

            expect(outcomes.every((o) => o.ok)).to.equal(true);
            expect(sentBodies).to.have.length(3);

            const parsedMetas = sentBodies.map((body) => parseAdjudicationProvenance(body.parameters.feedback));
            const batchIds = new Set(parsedMetas.map((m) => m.provenance?.batchId));
            expect(batchIds.size).to.equal(1);
            for (const parsed of parsedMetas) {
                expect(parsed.cleanText).to.equal("Heavy rainfall washout on Lane 1");
                expect(parsed.provenance?.mode).to.equal("BULK_UI");
                expect(parsed.provenance?.batchSize).to.equal(3);
                expect(parsed.provenance?.dwellSec).to.equal(14);
                expect(parsed.provenance?.batchId).to.be.a("string").and.not.be.empty;
            }
        } finally {
            (window as any).fetch = originalFetch;
        }
    });
});

describe("BulkAdjudicationDialog guardrails & Admin report RBAC", () => {
    beforeEach(() => {
        localStorage.setItem("language", "en");
    });

    function selectCode1() {
        cy.get('[role="combobox"]').first().click();
        cy.contains('[role="option"]', "Code 1:").click();
    }

    it("enforces mandatory written justification when count >= 5 and passes dwellSec on submit", () => {
        expect(BULK_JUSTIFICATION_THRESHOLD).to.equal(5);
        const submitted: BulkAdjudicationValues[] = [];
        const onSubmit = async (values: BulkAdjudicationValues): Promise<BulkAdjudicationSummary> => {
            submitted.push(values);
            return {success: 5, failed: 0};
        };

        cy.mount(
            <LanguageProvider>
                <BulkAdjudicationDialog
                    open={true}
                    count={5}
                    allFiltered={false}
                    t={FAKE_T}
                    onClose={() => {}}
                    onSubmit={onSubmit}
                />
            </LanguageProvider>,
        );

        cy.get('[data-testid="bulk-justification-required-alert"]').should("be.visible");
        selectCode1();

        // Still disabled while notes are empty or whitespace-only
        cy.get('[data-testid="bulk-adjudication-submit-btn"]').should("be.disabled");
        cy.get('[data-testid="bulk-adjudication-notes-input"]').type("   ");
        cy.get('[data-testid="bulk-adjudication-submit-btn"]').should("be.disabled");

        // Providing a written reason enables submit
        cy.get('[data-testid="bulk-adjudication-notes-input"]').clear().type("Confirmed fertilizer shipment");
        cy.get('[data-testid="bulk-adjudication-submit-btn"]').should("not.be.disabled").click();

        cy.then(() => {
            expect(submitted).to.have.length(1);
            expect(submitted[0].feedback).to.equal("Confirmed fertilizer shipment");
            expect(submitted[0].dwellSec).to.be.a("number").and.be.at.least(0);
        });
    });

    it("requires explicit Neutron confirmation checkbox and combines both guardrails cleanly", () => {
        const submitted: BulkAdjudicationValues[] = [];
        const onSubmit = async (values: BulkAdjudicationValues): Promise<BulkAdjudicationSummary> => {
            submitted.push(values);
            return {success: 6, failed: 0};
        };

        cy.mount(
            <LanguageProvider>
                <BulkAdjudicationDialog
                    open={true}
                    count={6}
                    neutronCount={2}
                    allFiltered={false}
                    t={FAKE_T}
                    onClose={() => {}}
                    onSubmit={onSubmit}
                />
            </LanguageProvider>,
        );

        cy.get('[data-testid="bulk-neutron-warning-alert"]')
            .should("be.visible")
            .and("contain.text", "2 Neutron");
        cy.get('[data-testid="bulk-justification-required-alert"]').should("be.visible");

        selectCode1();
        cy.get('[data-testid="bulk-adjudication-submit-btn"]').should("be.disabled");

        // Justification alone is not enough when Neutron alarms are present
        cy.get('[data-testid="bulk-adjudication-notes-input"]').type("Verified cosmic-ray neutron spike on Lane 3");
        cy.get('[data-testid="bulk-adjudication-submit-btn"]').should("be.disabled");

        // Ticking the explicit Neutron confirmation unlocks Submit
        cy.get('[data-testid="bulk-neutron-confirm-checkbox"]').click();
        cy.get('[data-testid="bulk-adjudication-submit-btn"]').should("not.be.disabled").click();

        cy.then(() => {
            expect(submitted).to.have.length(1);
            expect(submitted[0].feedback).to.equal("Verified cosmic-ray neutron spike on Lane 3");
        });
    });

    it("gates OPERATOR_ASSESSMENT report type visibility to Admins in ReportTypeSelect", () => {
        const onSelect = cy.stub();
        cy.mount(
            <LanguageProvider>
                <ReportTypeSelect report="" onSelect={onSelect} isAdmin={false} />
            </LanguageProvider>,
        );
        cy.get('[role="combobox"]').click();
        cy.get('[data-testid="report-type-subsystem-health"]').should("exist");
        cy.get('[data-testid="report-type-operator-assessment"]').should("not.exist");
        cy.get("body").type("{esc}");

        cy.mount(
            <LanguageProvider>
                <ReportTypeSelect report="" onSelect={onSelect} isAdmin={true} />
            </LanguageProvider>,
        );
        cy.get('[role="combobox"]').click();
        cy.get('[data-testid="report-type-operator-assessment"]').should("exist").click();
        cy.wrap(onSelect).should("have.been.calledWith", "OPERATOR_ASSESSMENT");
    });

    it("uses server-wide O(1) Neutron /count (412) instead of Page 0 row count (15) under Select all filtered, and decrements to 411 when unchecking 1 Neutron row", () => {
        cy.viewport(1400, 900);

        const page0NeutronRows = Array.from({length: 15}, (_, idx) => {
            const num = idx + 1;
            const isoStart = new Date(Date.UTC(2026, 11, 5, 12, 0, num)).toISOString();
            const isoEnd = new Date(Date.UTC(2026, 11, 5, 12, 0, num + 2)).toISOString();
            return {
                id: `obs-neutron-${num}`,
                properties: {
                    id: `obs-neutron-${num}`,
                    "datastream@id": "ds-occ-1",
                    "foi@id": "foi-lane-1",
                },
                resultTime: isoEnd,
                phenomenonTime: isoStart,
                result: {
                    occupancyCount: String(1000 + num),
                    startTime: isoStart,
                    endTime: isoEnd,
                    maxGamma: 850,
                    maxNeutron: 14,
                    gammaAlarm: true,
                    neutronAlarm: true,
                    adjudicatedIds: [],
                    videoPaths: [],
                },
            };
        });

        let neutronCountCalls = 0;
        cy.intercept("GET", "**/observations/count*", (req) => {
            const parsed = new URL(req.url);
            const filter = parsed.searchParams.get("filter") ?? "";
            if (filter.includes("gammaAlarm=true AND neutronAlarm=true")) {
                req.reply({statusCode: 200, body: {count: 200}});
                return;
            }
            if (filter.includes("gammaAlarm=false AND neutronAlarm=true")) {
                req.reply({statusCode: 200, body: {count: 212}});
                return;
            }
            if (filter.includes("gammaAlarm=true AND neutronAlarm=false")) {
                req.reply({statusCode: 200, body: {count: 2516}});
                return;
            }
            if (filter.includes("(neutronAlarm=true)") || filter === "neutronAlarm=true") {
                neutronCountCalls += 1;
                req.reply({statusCode: 200, body: {count: 412}});
                return;
            }
            if (filter.includes("gammaAlarm=true OR neutronAlarm=true")) {
                req.reply({statusCode: 200, body: {count: 2928}});
                return;
            }
            req.reply({statusCode: 200, body: {count: 2928}});
        }).as("obsCount");

        const mockReadStateFetch = async () =>
            new Response(
                JSON.stringify({
                    schemaVersion: 1,
                    revision: 1,
                    updatedAt: new Date().toISOString(),
                    lanes: {},
                }),
                {status: 200, headers: {ETag: '"rev-1"', "Content-Type": "application/json"}},
            );

        const fakeNode: any = {
            id: "node-neutron-bulk-test",
            name: "Port Alpha",
            address: "127.0.0.1",
            port: 8282,
            isDefaultNode: true,
            oshPathRoot: "/sensorhub",
            bucketsEndpoint: "/buckets",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
            fetchNodeControlStreams: async () => [],
            fetchDataStreamWithObservedProperty: async () => undefined,
            getObservationsApi: async () => ({
                searchObservations: async (obsFilter: any) => {
                    const filterStr = decodeURIComponent(obsFilter?.props?.filter ?? "");
                    const matched = filterStr.includes("gammaAlarm=true AND neutronAlarm=true")
                        ? page0NeutronRows
                        : [];
                    return {
                        fetchData: async () => matched,
                    };
                },
            }),
        };

        const fakeLane: any = {
            laneName: "Lane1",
            parentNode: fakeNode,
            isRS350Backpack: false,
            datastreams: [
                {
                    properties: {
                        id: "ds-occ-1",
                        "system@id": "sys-Lane1",
                        observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                    },
                },
            ],
            controlStreams: [],
            datastreamSourceMap: new Map(),
            findDataStreamByObsProperty: () => null,
            lookupSystemIdFromDataStreamId: () => "sys-Lane1",
        };

        const laneMap = new Map<string, any>([["Lane1", fakeLane]]);
        const store = configureStore({
            reducer: {
                eventLogSlice: eventDataReducer,
                oscarClientSlice: oscarClientReducer,
                eventPreview: eventPreviewReducer,
            },
            middleware: getDefault => getDefault({serializableCheck: false}),
        });
        const mockRouter: any = {
            push: cy.stub(),
            replace: cy.stub(),
            prefetch: cy.stub(),
            back: cy.stub(),
            forward: cy.stub(),
            refresh: cy.stub(),
        };

        cy.mount(
            <AppRouterContext.Provider value={mockRouter}>
                <Provider store={store}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                laneMapRef: {current: laneMap},
                                laneMapReady: true,
                                readyLaneNames: new Set(["Lane1"]),
                                activeViewKey: null,
                                viewError: null,
                                scopedHref: (href: string) => href,
                            } as any}
                        >
                            <EventTable
                                tableMode="alarmtable"
                                laneMap={laneMap}
                                readStateFetch={mockReadStateFetch}
                            />
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </Provider>
            </AppRouterContext.Provider>,
        );

        // Wait for Page 0 (15 rows) to populate
        cy.get(".MuiDataGrid-row").should("have.length", 15);

        // Click "Select all filtered" (selects all 2,928 alarms + fetches O(1) Neutron /count = 412)
        cy.contains("button", /select all filtered/i).click();

        // Open Bulk Adjudication dialog and assert full server-wide 412 Neutron count (not Page 0's 15)
        cy.contains("button", /adjudicate.*2,?928/i).should("be.visible").click();
        cy.get('[data-testid="bulk-neutron-warning-alert"]')
            .should("be.visible")
            .and("contain.text", "412")
            .and("not.contain.text", "15 Neutron");
        cy.get('[data-testid="bulk-neutron-confirm-checkbox"]')
            .closest("label")
            .should("contain.text", "412");
        cy.then(() => {
            expect(neutronCountCalls).to.be.at.least(1);
        });

        // Close dialog, uncheck 1 Neutron row on Page 0, and verify Neutron count decrements to 411
        cy.contains("button", /^cancel$/i).click();
        cy.get('[data-testid="bulk-neutron-warning-alert"]').should("not.exist");

        cy.get('.MuiDataGrid-row [type="checkbox"]').first().click();
        cy.contains("button", /adjudicate.*2,?927/i).should("be.visible").click();
        cy.get('[data-testid="bulk-neutron-warning-alert"]')
            .should("be.visible")
            .and("contain.text", "411");
        cy.get('[data-testid="bulk-neutron-confirm-checkbox"]')
            .closest("label")
            .should("contain.text", "411");
    });

    it("isolates EventTable checkboxes, Select all filtered, and Bulk Adjudication strictly to UpSet-matched rows", () => {
        const nowMs = Date.now();
        const makeAlarmObs = (
            id: string,
            occCount: number,
            offsetMin: number,
            gammaAlarm: boolean,
            neutronAlarm: boolean,
        ) => {
            const endIso = new Date(nowMs - offsetMin * 60_000).toISOString();
            const startIso = new Date(nowMs - (offsetMin * 60_000 + 8_000)).toISOString();
            return {
                id,
                properties: {id, "datastream@id": "ds-occ-upset"},
                phenomenonTime: endIso,
                resultTime: endIso,
                result: {
                    occupancyCount: occCount,
                    startTime: startIso,
                    endTime: endIso,
                    gammaAlarm,
                    neutronAlarm,
                    maxGamma: gammaAlarm ? 2100 : 220,
                    maxNeutron: neutronAlarm ? 26 : 1,
                    adjudicatedIds: [],
                    videoPaths: [],
                },
            };
        };

        const allAlarmObs = [
            makeAlarmObs("obs-upset-neutron", 7103, 1, false, true),
            makeAlarmObs("obs-upset-gamma-1", 7101, 2, true, false),
            makeAlarmObs("obs-upset-gamma-2", 7102, 3, true, false),
        ];

        cy.intercept("GET", "**/observations/count*", (req) => {
            const url = decodeURIComponent(req.url);
            if (url.includes("(neutronAlarm=true)")) {
                req.reply({statusCode: 200, body: {count: 1}});
                return;
            }
            req.reply({statusCode: 200, body: {count: allAlarmObs.length}});
        });

        const submittedObsIds: string[] = [];
        cy.window().then((win) => {
            cy.stub(win, "fetch").callsFake(async (input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                if (url.includes("/controlstreams/cs-adj-upset/commands") && (init?.method ?? "GET").toUpperCase() === "POST") {
                    const parsed = JSON.parse(String(init?.body ?? "{}"));
                    submittedObsIds.push(parsed?.parameters?.occupancyObsId ?? "");
                    return new Response(JSON.stringify({id: `cmd-${submittedObsIds.length}`}), {
                        status: 200,
                        headers: {"Content-Type": "application/json"},
                    });
                }
                if (url.includes("/observations/count")) {
                    const decoded = decodeURIComponent(url);
                    const count = decoded.includes("(neutronAlarm=true)") ? 1 : allAlarmObs.length;
                    return new Response(JSON.stringify({count}), {
                        status: 200,
                        headers: {"Content-Type": "application/json"},
                    });
                }
                return new Response(JSON.stringify({items: []}), {
                    status: 200,
                    headers: {"Content-Type": "application/json"},
                });
            });
        });

        const fakeNode: any = {
            id: "node-upset-isolation",
            name: "Port Beta",
            address: "127.0.0.1",
            port: 8282,
            isDefaultNode: true,
            oshPathRoot: "/sensorhub",
            bucketsEndpoint: "/buckets",
            getConnectedSystemsEndpoint: () => "https://node.example/sensorhub/api",
            getBasicAuthHeader: () => ({}),
            fetchNodeControlStreams: async () => [],
            fetchDataStreamWithObservedProperty: async () => undefined,
            getObservationsApi: async () => ({
                searchObservations: async (obsFilter: any) => {
                    const filterStr = decodeURIComponent(obsFilter?.props?.filter ?? "");
                    const matched = allAlarmObs.filter((item) => {
                        if (filterStr.includes("gammaAlarm=true AND neutronAlarm=true")) {
                            return item.result.gammaAlarm && item.result.neutronAlarm;
                        }
                        if (filterStr.includes("gammaAlarm=false AND neutronAlarm=true")) {
                            return !item.result.gammaAlarm && item.result.neutronAlarm;
                        }
                        if (filterStr.includes("gammaAlarm=true AND neutronAlarm=false")) {
                            return item.result.gammaAlarm && !item.result.neutronAlarm;
                        }
                        if (filterStr.includes("gammaAlarm=false AND neutronAlarm=false")) {
                            return !item.result.gammaAlarm && !item.result.neutronAlarm;
                        }
                        return item.result.gammaAlarm || item.result.neutronAlarm;
                    });
                    return {fetchData: async () => matched};
                },
            }),
        };

        const fakeLane: any = {
            laneName: "Lane1",
            parentNode: fakeNode,
            isRS350Backpack: false,
            datastreams: [
                {
                    properties: {
                        id: "ds-occ-upset",
                        "system@id": "sys-Lane1",
                        observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                    },
                },
            ],
            controlStreams: [
                {
                    properties: {
                        id: "cs-adj-upset",
                        controlledProperties: [{definition: ADJ_DEF}],
                    },
                },
            ],
            datastreamSourceMap: new Map(),
            findDataStreamByObsProperty: () => null,
            lookupSystemIdFromDataStreamId: () => "sys-Lane1",
        };

        const laneMap = new Map<string, any>([["Lane1", fakeLane]]);
        const store = configureStore({
            reducer: {
                eventLogSlice: eventDataReducer,
                oscarClientSlice: oscarClientReducer,
                eventPreview: eventPreviewReducer,
            },
            middleware: getDefault => getDefault({serializableCheck: false}),
        });
        const mockRouter: any = {
            push: cy.stub(),
            replace: cy.stub(),
            prefetch: cy.stub(),
            back: cy.stub(),
            forward: cy.stub(),
            refresh: cy.stub(),
        };

        cy.mount(
            <AppRouterContext.Provider value={mockRouter}>
                <Provider store={store}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                laneMapRef: {current: laneMap},
                                laneMapReady: true,
                                readyLaneNames: new Set(["Lane1"]),
                                activeViewKey: null,
                                viewError: null,
                                scopedHref: (href: string) => href,
                            } as any}
                        >
                            <EventTable tableMode="eventlog" laneMap={laneMap} />
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </Provider>
            </AppRouterContext.Provider>,
        );

        // Initial Event Log shows all 3 alarms (1 Neutron + 2 Gamma)
        cy.get(".MuiDataGrid-row").should("have.length", 3);

        // Expand UpSet summary and filter strictly to Gamma-only alarms (2 rows)
        cy.get('[data-testid="event-log-upset-summary"]').click();
        cy.get('[data-testid="event-log-upset-plot"]').should("be.visible");
        cy.get('[data-testid="upset-col-btn-Gamma"]').click();

        // Only the 2 Gamma rows remain visible; the Neutron row (7103) is hidden
        cy.get(".MuiDataGrid-row").should("have.length", 2);
        cy.contains(".MuiDataGrid-row", "7101").should("exist");
        cy.contains(".MuiDataGrid-row", "7102").should("exist");
        cy.contains(".MuiDataGrid-row", "7103").should("not.exist");

        // Individual checkbox on an UpSet-filtered row selects exactly 1 event
        cy.get('.MuiDataGrid-row [type="checkbox"]').first().click();
        cy.contains("button", /adjudicate.*1/i).should("be.visible");

        // Changing the UpSet filter (e.g. toggling to Neutron) clears prior selection
        cy.get('[data-testid="upset-col-btn-Neutron"]').click();
        cy.get(".MuiDataGrid-row").should("have.length", 1);
        cy.contains(".MuiDataGrid-row", "7103").should("exist");
        cy.contains("button", /adjudicate.*1/i).should("not.exist");

        // Switch back to Gamma-only UpSet bar and click "Select all filtered"
        cy.get('[data-testid="upset-col-btn-Gamma"]').click();
        cy.get(".MuiDataGrid-row").should("have.length", 2);
        cy.contains("button", /select all filtered/i).click();

        // Bulk adjudication targets strictly the 2 Gamma rows (NOT 3) and has ZERO Neutron warnings
        cy.contains("button", /adjudicate.*2/i).should("be.visible").click();
        cy.get('[data-testid="bulk-neutron-warning-alert"]').should("not.exist");
        cy.get('[role="dialog"]').within(() => {
            cy.get('[role="combobox"]').first().click();
        });
        cy.contains('[role="option"]', "Code 1:").click();
        cy.get('[data-testid="bulk-adjudication-submit-btn"]').should("not.be.disabled").click();

        // Verify ONLY the 2 UpSet-matched Gamma observations were adjudicated (hidden Neutron excluded)
        cy.wrap(null).should(() => {
            expect(submittedObsIds.slice().sort()).to.deep.equal([
                "obs-upset-gamma-1",
                "obs-upset-gamma-2",
            ]);
            expect(submittedObsIds).to.not.include("obs-upset-neutron");
        });
    });
});
