import React from "react";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import BulkAdjudicationDialog, {
    BulkAdjudicationSummary,
} from "../../src/app/_components/event-table/BulkAdjudicationDialog";
import {
    adjudicateEvents,
    adjudicateOneEvent,
    BULK_ADJUDICATION_CONCURRENCY,
    BulkAdjudicationValues,
    DEFAULT_BULK_COMMAND_TIMEOUT_MS,
    normalizeBulkFailureReason,
    runWithConcurrency,
    summarizeBulkFailureReasons,
} from "../../src/lib/data/oscar/BulkAdjudication";
import {ADJ_DEF, OCCUPANCY_PILLAR_DEF} from "../../src/lib/data/Constants";
import {AdjudicationCodes} from "../../src/lib/data/oscar/adjudication/models/AdjudicationConstants";
import {LaneMapEntry} from "../../src/lib/data/oscar/LaneCollection";
import {EventTableData} from "../../src/lib/data/oscar/TableHelpers";
import {eventSelectionKey} from "../../src/lib/data/oscar/EventFilter";
import {deduplicateEvents} from "../../src/lib/data/oscar/EventTableRequests";
import {computeVisibleSelectionModel} from "../../src/app/_components/event-table/eventTableHelpers";

function makeAbortError(): Error {
    const err = new Error("The operation was aborted");
    err.name = "AbortError";
    return err;
}

function createFakeNode(name = "Site Node", id = "node-1") {
    return {
        id,
        name,
        getConnectedSystemsEndpoint: () => "https://localhost:8443/sensorhub/api",
        getBasicAuthHeader: () => ({}),
        fetchNodeControlStreams: async (): Promise<any[]> => [],
    } as any;
}

function createFakeLane(
    laneName: string,
    dataStreamId: string,
    controlStreamId: string,
    node = createFakeNode(),
): LaneMapEntry {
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

function createFakeEvent(
    id: number,
    laneName: string,
    dataStreamId: string,
    occupancyObsId: string,
    parentNode = "Site Node",
): EventTableData {
    return {
        id,
        laneId: laneName,
        parentNode,
        dataStreamId,
        occupancyObsId,
        status: "Gamma",
        adjudicatedIds: [],
        startTime: "2026-10-01T12:00:00.000Z",
        endTime: "2026-10-01T12:00:05.000Z",
        setOccupancyObsId: () => {},
    } as unknown as EventTableData;
}

const SAMPLE_VALUES: BulkAdjudicationValues = {
    adjudicationCode: AdjudicationCodes.codes[1],
    feedback: "Routine review",
    secondaryInspectionStatus: "NONE",
    vehicleId: "",
};

const FAKE_T = (key: string, values?: Record<string, unknown>) => {
    switch (key) {
        case "bulkAdjudication":
            return "Bulk adjudication";
        case "bulkAdjudicationSelectedWarning":
            return `This will adjudicate the ${values?.count} individually selected events.`;
        case "bulkAdjudicationAllFilteredWarning":
            return `This will adjudicate all ${values?.count} events in the current filtered result.`;
        case "bulkAdjudicationProgress":
            return `Completed ${values?.complete} of ${values?.total}`;
        case "bulkAdjudicationResult":
            return `${values?.success} succeeded; ${values?.failed} failed.`;
        case "bulkAdjudicationFailureReasons":
            return `Failure reasons: ${values?.reasons}`;
        case "bulkAdjudicationFailed":
            return "Bulk adjudication could not be completed.";
        case "adjudicateCount":
            return `Adjudicate ${values?.count}`;
        case "retryFailed":
            return "Retry failed";
        case "cancel":
            return "Cancel";
        case "close":
            return "Close";
        default:
            return key;
    }
};

describe("BulkAdjudication timeout and cancellation hardening", () => {
    it("aborts a hung sendCommand on per-command timeout without blocking other lanes", async () => {
        expect(BULK_ADJUDICATION_CONCURRENCY).to.equal(8);
        expect(DEFAULT_BULK_COMMAND_TIMEOUT_MS).to.equal(30_000);

        const node = createFakeNode();
        const historicalLane = createFakeLane("Lane 44", "ds-hist", "cs-hist", node);
        const liveLane = createFakeLane("Lane 1", "ds-live", "cs-live", node);
        const laneMap = new Map<string, LaneMapEntry>([
            ["Lane 44", historicalLane],
            ["Lane 1", liveLane],
        ]);
        const historicalEvent = createFakeEvent(1, "Lane 44", "ds-hist", "obs-hist-1");
        const liveEvent = createFakeEvent(2, "Lane 1", "ds-live", "obs-live-1");

        const originalFetch = window.fetch;
        const signalsByControlStream = new Map<string, AbortSignal | undefined>();
        const completionOrder: string[] = [];

        (window as any).fetch = (input: RequestInfo | URL, init?: RequestInit) => {
            const url = String(input);
            if (url.includes("/controlstreams/cs-hist/commands")) {
                signalsByControlStream.set("cs-hist", init?.signal ?? undefined);
                return new Promise<Response>((_resolve, reject) => {
                    const signal = init?.signal;
                    if (!signal) return;
                    if (signal.aborted) {
                        reject(makeAbortError());
                        return;
                    }
                    signal.addEventListener("abort", () => reject(makeAbortError()), {once: true});
                });
            }
            if (url.includes("/controlstreams/cs-live/commands")) {
                signalsByControlStream.set("cs-live", init?.signal ?? undefined);
                completionOrder.push("live");
                return Promise.resolve(new Response(JSON.stringify({id: "cmd-live"}), {status: 200}));
            }
            return Promise.reject(new Error(`Unexpected URL: ${url}`));
        };

        try {
            const progressUpdates: Array<{complete: number; total: number}> = [];
            const outcomes = await adjudicateEvents(
                [historicalEvent, liveEvent],
                laneMap,
                SAMPLE_VALUES,
                (complete, total) => progressUpdates.push({complete, total}),
                {commandTimeoutMs: 60},
            );

            expect(outcomes).to.have.length(2);
            expect(outcomes[0]).to.deep.equal({
                event: historicalEvent,
                ok: false,
                error: "timeout",
            });
            expect(outcomes[1]).to.deep.equal({
                event: liveEvent,
                ok: true,
            });
            expect(completionOrder).to.deep.equal(["live"]);
            expect(signalsByControlStream.get("cs-hist")?.aborted).to.equal(true);
            expect(signalsByControlStream.get("cs-live")?.aborted).to.equal(false);
            expect(progressUpdates).to.deep.equal([
                {complete: 1, total: 2},
                {complete: 2, total: 2},
            ]);
        } finally {
            (window as any).fetch = originalFetch;
        }
    });

    it("cancels in-flight and queued items on external AbortSignal without hiding them from retry lists", async () => {
        const node = createFakeNode();
        const fastLane = createFakeLane("Lane 1", "ds-fast", "cs-fast", node);
        const hungLane = createFakeLane("Lane 44", "ds-hung", "cs-hung", node);
        const laneMap = new Map<string, LaneMapEntry>([
            ["Lane 1", fastLane],
            ["Lane 44", hungLane],
        ]);

        const totalEvents = BULK_ADJUDICATION_CONCURRENCY + 4;
        const events: EventTableData[] = [
            createFakeEvent(0, "Lane 1", "ds-fast", "obs-fast-0"),
            ...Array.from({length: totalEvents - 1}, (_, idx) =>
                createFakeEvent(idx + 1, "Lane 44", "ds-hung", `obs-hung-${idx + 1}`),
            ),
        ];

        const originalFetch = window.fetch;
        let hungFetchCalls = 0;
        const controller = new AbortController();

        (window as any).fetch = (input: RequestInfo | URL, init?: RequestInit) => {
            const url = String(input);
            if (url.includes("/controlstreams/cs-fast/commands")) {
                return Promise.resolve(new Response(JSON.stringify({id: "cmd-0"}), {status: 200}));
            }
            hungFetchCalls += 1;
            return new Promise<Response>((_resolve, reject) => {
                const signal = init?.signal;
                if (!signal) return;
                if (signal.aborted) {
                    reject(makeAbortError());
                    return;
                }
                signal.addEventListener("abort", () => reject(makeAbortError()), {once: true});
            });
        };

        try {
            const outcomes = await adjudicateEvents(
                events,
                laneMap,
                SAMPLE_VALUES,
                (complete) => {
                    if (complete === 1 && !controller.signal.aborted) {
                        controller.abort();
                    }
                },
                {signal: controller.signal, commandTimeoutMs: 10_000},
            );

            expect(outcomes).to.have.length(totalEvents);
            expect(outcomes[0]).to.deep.equal({event: events[0], ok: true});

            const failed = outcomes.filter(outcome => !outcome.ok);
            expect(failed).to.have.length(totalEvents - 1);
            expect(failed.every(outcome => outcome.error === "aborted")).to.equal(true);
            expect(failed.map(outcome => outcome.event.occupancyObsId)).to.deep.equal(
                events.slice(1).map(event => event.occupancyObsId),
            );
            // Queued items beyond BULK_ADJUDICATION_CONCURRENCY must not be dispatched after abort.
            expect(hungFetchCalls).to.be.lessThan(totalEvents - 1);
        } finally {
            (window as any).fetch = originalFetch;
        }
    });

    it("returns aborted immediately in adjudicateOneEvent when signal is already aborted", async () => {
        const node = createFakeNode();
        const lane = createFakeLane("Lane 1", "ds-1", "cs-1", node);
        const laneMap = new Map<string, LaneMapEntry>([["Lane 1", lane]]);
        const event = createFakeEvent(1, "Lane 1", "ds-1", "obs-1");
        const controller = new AbortController();
        controller.abort();

        const originalFetch = window.fetch;
        let fetchCalled = false;
        (window as any).fetch = () => {
            fetchCalled = true;
            return Promise.resolve(new Response(null, {status: 200}));
        };

        try {
            const outcome = await adjudicateOneEvent(event, laneMap, SAMPLE_VALUES, {
                signal: controller.signal,
            });
            expect(outcome).to.deep.equal({event, ok: false, error: "aborted"});
            expect(fetchCalled).to.equal(false);
        } finally {
            (window as any).fetch = originalFetch;
        }
    });

    it("stops picking up new items in runWithConcurrency after abort and marks remaining items", async () => {
        const controller = new AbortController();
        const started: number[] = [];

        const results = await runWithConcurrency(
            [0, 1, 2, 3, 4],
            2,
            async value => {
                started.push(value);
                if (value === 1) {
                    controller.abort();
                }
                await new Promise(resolve => setTimeout(resolve, 5));
                return `ran:${value}`;
            },
            undefined,
            {
                signal: controller.signal,
                onAbortedItem: value => `aborted:${value}`,
            },
        );

        expect(started).to.deep.equal([0, 1]);
        expect(results).to.deep.equal([
            "ran:0",
            "ran:1",
            "aborted:2",
            "aborted:3",
            "aborted:4",
        ]);
    });

    it("normalizes and aggregates bulk adjudication failure reasons cleanly", () => {
        expect(summarizeBulkFailureReasons([{ok: true}, {ok: true}])).to.equal(undefined);
        expect(normalizeBulkFailureReason("")).to.equal("unknown");
        expect(normalizeBulkFailureReason(undefined)).to.equal("unknown");
        expect(normalizeBulkFailureReason("  http:503 \n ")).to.equal("http:503");

        const longMessage = "A".repeat(120);
        const normalizedLong = normalizeBulkFailureReason(longMessage);
        expect(normalizedLong).to.have.length(80);
        expect(normalizedLong.endsWith("…")).to.equal(true);

        const reasons = summarizeBulkFailureReasons([
            {ok: true},
            {ok: false, error: "timeout"},
            {ok: false, error: "timeout"},
            {ok: false, error: "http:503"},
            {ok: false, error: "aborted"},
            {ok: false, error: "  Failed   to\tfetch  "},
            {ok: false},
        ]);
        expect(reasons).to.deep.equal({
            timeout: 2,
            "http:503": 1,
            aborted: 1,
            "Failed to fetch": 1,
            unknown: 1,
        });
    });
});

describe("BulkAdjudicationDialog progress and cancel resilience", () => {
    beforeEach(() => {
        localStorage.setItem("language", "en");
    });

    function selectCode1() {
        cy.get('[role="combobox"]').first().click();
        cy.contains('[role="option"]', "Code 1:").click();
    }

    it("immediately displays Completed 0 of N (never 0 of 0) and updates as items complete", () => {
        let resolveSubmit!: (summary: BulkAdjudicationSummary) => void;
        let reportProgress!: (complete: number, total: number) => void;
        const onClose = cy.stub();

        const onSubmit = (
            _values: BulkAdjudicationValues,
            _retryFailures: boolean,
            onProgress: (complete: number, total: number) => void,
        ) => {
            reportProgress = onProgress;
            return new Promise<BulkAdjudicationSummary>(resolve => {
                resolveSubmit = resolve;
            });
        };

        cy.mount(
            <LanguageProvider>
                <BulkAdjudicationDialog
                    open={true}
                    count={2}
                    allFiltered={false}
                    t={FAKE_T}
                    onClose={onClose}
                    onSubmit={onSubmit}
                />
            </LanguageProvider>,
        );

        selectCode1();
        cy.contains("button", "Adjudicate 2").should("not.be.disabled").click();

        cy.get('[data-testid="bulk-adjudication-progress"]')
            .should("be.visible")
            .and("contain.text", "Completed 0 of 2")
            .and("not.contain.text", "Completed 0 of 0");
        cy.contains("button", "Cancel").should("be.visible").and("not.be.disabled");
        cy.contains("button", "Adjudicate 2").should("be.disabled");

        cy.then(() => {
            reportProgress(1, 2);
        });
        cy.get('[data-testid="bulk-adjudication-progress"]').should("contain.text", "Completed 1 of 2");

        cy.then(() => {
            resolveSubmit({success: 2, failed: 0});
        });
        cy.contains("2 succeeded; 0 failed.").should("be.visible");
        cy.contains("button", "Close").should("not.be.disabled").click();
        cy.wrap(onClose).should("have.been.calledOnce");
    });

    it("cancels an in-flight run via AbortSignal, resolves to summary/retry, and initializes retry progress from failed count", () => {
        const receivedCalls: Array<{retryFailures: boolean; signal?: AbortSignal}> = [];
        let resolveFirstRun!: (summary: BulkAdjudicationSummary) => void;
        let resolveRetry!: (summary: BulkAdjudicationSummary) => void;
        const onClose = cy.stub();

        const onSubmit = (
            _values: BulkAdjudicationValues,
            retryFailures: boolean,
            _onProgress: (complete: number, total: number) => void,
            signal?: AbortSignal,
        ) => {
            receivedCalls.push({retryFailures, signal});
            if (!retryFailures) {
                return new Promise<BulkAdjudicationSummary>(resolve => {
                    resolveFirstRun = resolve;
                });
            }
            return new Promise<BulkAdjudicationSummary>(resolve => {
                resolveRetry = resolve;
            });
        };

        cy.mount(
            <LanguageProvider>
                <BulkAdjudicationDialog
                    open={true}
                    count={3}
                    allFiltered={false}
                    t={FAKE_T}
                    onClose={onClose}
                    onSubmit={onSubmit}
                />
            </LanguageProvider>,
        );

        selectCode1();
        cy.contains("button", "Adjudicate 3").click();

        cy.get('[data-testid="bulk-adjudication-progress"]')
            .should("be.visible")
            .and("contain.text", "Completed 0 of 3");
        cy.contains("button", "Cancel").should("not.be.disabled").click();

        // Cancel disables only after abort has been triggered, giving immediate feedback while settling.
        cy.contains("button", "Cancel").should("be.disabled");
        cy.wrap(onClose).should("not.have.been.called");
        cy.then(() => {
            expect(receivedCalls).to.have.length(1);
            expect(receivedCalls[0].retryFailures).to.equal(false);
            expect(receivedCalls[0].signal?.aborted).to.equal(true);
            resolveFirstRun({success: 1, failed: 2});
        });

        cy.contains("1 succeeded; 2 failed.").should("be.visible");
        cy.wrap(onClose).should("not.have.been.called");

        cy.contains("button", "Retry failed").should("be.visible").and("not.be.disabled").click();
        cy.get('[data-testid="bulk-adjudication-progress"]')
            .should("be.visible")
            .and("contain.text", "Completed 0 of 2");
        cy.contains("button", "Cancel").should("not.be.disabled");

        cy.then(() => {
            expect(receivedCalls).to.have.length(2);
            expect(receivedCalls[1].retryFailures).to.equal(true);
            expect(receivedCalls[1].signal?.aborted).to.equal(false);
            resolveRetry({success: 2, failed: 0});
        });

        cy.contains("2 succeeded; 0 failed.").should("be.visible");
        cy.contains("button", "Close").should("not.be.disabled").click();
        cy.wrap(onClose).should("have.been.calledOnce");
    });

    it("aborts an in-flight run if the dialog unmounts", () => {
        let activeSignal: AbortSignal | undefined;

        const onSubmit = (
            _values: BulkAdjudicationValues,
            _retryFailures: boolean,
            _onProgress: (complete: number, total: number) => void,
            signal?: AbortSignal,
        ) => {
            activeSignal = signal;
            return new Promise<BulkAdjudicationSummary>(() => {});
        };

        cy.mount(
            <LanguageProvider>
                <BulkAdjudicationDialog
                    open={true}
                    count={2}
                    allFiltered={false}
                    t={FAKE_T}
                    onClose={() => {}}
                    onSubmit={onSubmit}
                />
            </LanguageProvider>,
        );

        selectCode1();
        cy.contains("button", "Adjudicate 2").click();
        cy.get('[data-testid="bulk-adjudication-progress"]').should("contain.text", "Completed 0 of 2");

        cy.mount(<div data-testid="unmounted" />);
        cy.get('[data-testid="unmounted"]').should("exist").then(() => {
            expect(activeSignal?.aborted).to.equal(true);
        });
    });

    it("renders failure reason breakdown inside the warning alert when failed > 0 and clears it after successful retry", () => {
        const onSubmit = async (
            _values: BulkAdjudicationValues,
            retryFailures: boolean,
        ): Promise<BulkAdjudicationSummary> => {
            if (!retryFailures) {
                return {
                    success: 247,
                    failed: 257,
                    failureReasons: {
                        "http:503": 12,
                        timeout: 245,
                    },
                };
            }
            return {success: 257, failed: 0};
        };

        cy.mount(
            <LanguageProvider>
                <BulkAdjudicationDialog
                    open={true}
                    count={3}
                    allFiltered={false}
                    t={FAKE_T}
                    onClose={() => {}}
                    onSubmit={onSubmit}
                />
            </LanguageProvider>,
        );

        selectCode1();
        cy.contains("button", "Adjudicate 3").click();

        cy.get('[data-testid="bulk-adjudication-summary-alert"]')
            .should("be.visible")
            .and("contain.text", "247 succeeded; 257 failed.");
        cy.get('[data-testid="bulk-adjudication-failure-reasons"]')
            .should("be.visible")
            .and("have.text", "Failure reasons: timeout: 245, http:503: 12");

        cy.contains("button", "Retry failed").click();
        cy.get('[data-testid="bulk-adjudication-summary-alert"]')
            .should("be.visible")
            .and("contain.text", "257 succeeded; 0 failed.");
        cy.get('[data-testid="bulk-adjudication-failure-reasons"]').should("not.exist");
    });

    it("preserves individual 2-row selection across concurrent live MQTT Page 0 arrivals", () => {
        const targetA = createFakeEvent(101, "Lane50", "ds-50", "obs-neutron-a");
        const targetB = createFakeEvent(102, "Lane50", "ds-50", "obs-neutron-b");
        const liveIncoming = createFakeEvent(103, "Lane50", "ds-50", "obs-live-new");
        targetA.status = "Neutron";
        targetB.status = "Neutron";
        liveIncoming.status = "Gamma";

        const keyA = eventSelectionKey(targetA);
        const keyB = eventSelectionKey(targetB);
        const selectedKeys = new Set<string>([keyA, keyB]);

        const rowsBefore = [targetB, targetA];
        const rowsAfterMqtt = deduplicateEvents([liveIncoming, ...rowsBefore]);

        const visibleBefore = computeVisibleSelectionModel(rowsBefore, false, selectedKeys, new Set(), new Set());
        const visibleAfter = computeVisibleSelectionModel(rowsAfterMqtt, false, selectedKeys, new Set(), new Set());

        expect(visibleBefore.type).to.equal("include");
        expect(Array.from(visibleBefore.ids)).to.deep.equal([keyB, keyA]);
        expect(visibleAfter.type).to.equal("include");
        expect(Array.from(visibleAfter.ids)).to.deep.equal([keyB, keyA]);
    });
});
