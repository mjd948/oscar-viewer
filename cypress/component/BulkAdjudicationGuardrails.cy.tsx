import React from "react";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import BulkAdjudicationDialog, {
    BulkAdjudicationSummary,
} from "../../src/app/_components/event-table/BulkAdjudicationDialog";
import ReportTypeSelect from "../../src/app/_components/reportgen/ReportTypeSelector";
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
});
