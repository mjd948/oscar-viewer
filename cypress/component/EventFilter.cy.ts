import ObservationFilter from "osh-js/source/core/sweapi/observation/ObservationFilter";
import Observations from "osh-js/source/core/consysapi/observation/Observations";
import {
    combineServerFilters,
    compileEventFilterForLane,
    createEventFilterRule,
    EventFilterGroup,
    eventMatchesFilter,
    extractFilterPhenomenonTimeBounds,
    extractPrimaryVehicleIdRule,
    FILTER_PHENOMENON_TIME_PAD_MS,
    formatFilterPhenomenonTime,
    hasVehicleIdFilterRule,
    operatorsForEventFilterField,
} from "../../src/lib/data/oscar/EventFilter";
import {BULK_ADJUDICATION_CONCURRENCY, runWithConcurrency} from "../../src/lib/data/oscar/BulkAdjudication";
import {
    ACTIVE_ALARM_WINDOW_DAYS,
    ACTIVE_ALARM_WINDOW_MS,
    computeActiveAlarmPhenomenonTime,
    computeActiveAlarmWindowStartIso,
    fetchObservationPlanCount,
} from "../../src/lib/data/oscar/EventTableRequests";
import {sortEventsByAlarmPriority} from "../../src/lib/data/oscar/TableHelpers";
import {
    parseCustomCodes,
    resolveAdjudicationCode,
    unionCustomCodes,
} from "../../src/lib/data/oscar/adjudication/CustomAdjudicationCodes";
import {
    extractLatestAdjudicationCode,
    parseAdjudicationCodeMarker,
    parseAdjudicationFeedbackWithEmlMetadata,
} from "../../src/lib/data/oscar/adjudication/EmlMetadata";

describe("nested event filters", () => {
    it("uses inclusive comparisons as the primary controls for numeric event fields", () => {
        (["occupancyCount", "maxGamma", "maxNeutron"] as const).forEach(field => {
            expect(operatorsForEventFilterField(field).slice(0, 2)).to.deep.equal([
                "greaterThanOrEqual",
                "lessThanOrEqual",
            ]);
            expect(createEventFilterRule(field).operator).to.equal("greaterThanOrEqual");
        });
    });

    it("compiles inclusive numeric boundaries for occupancy, gamma, and neutron values", () => {
        const filter: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [
                {kind: "rule", id: "occupancy", field: "occupancyCount", operator: "greaterThanOrEqual", value: "3400"},
                {kind: "rule", id: "gamma", field: "maxGamma", operator: "lessThanOrEqual", value: "1800"},
                {kind: "rule", id: "neutron", field: "maxNeutron", operator: "greaterThanOrEqual", value: "12"},
            ],
        };

        const compiled = compileEventFilterForLane(filter, {nodeId: "node-1", nodeName: "Local", laneId: "lane1"});
        expect(compiled).to.contain("occupancyCount>=3400");
        expect(compiled).to.contain("maxGamma<=1800");
        expect(compiled).to.contain("maxNeutron>=12");

        const event = {occupancyCount: "3400", maxGamma: 1800, maxNeutron: 12} as any;
        expect(eventMatchesFilter(filter, event, {nodeId: "node-1", nodeName: "Local", laneId: "lane1"})).to.equal(true);
    });

    it("compiles browser-local date boundaries as ISO CQL strings", () => {
        const localDateTime = "2026-10-23T11:10";
        const expectedIso = new Date(localDateTime).toISOString();
        const metadata = {nodeId: "node-1", nodeName: "Local", laneId: "lane1"};
        const before: EventFilterGroup = {
            kind: "group",
            id: "before-root",
            logic: "and",
            children: [
                {kind: "rule", id: "before", field: "startTime", operator: "lessThan", value: localDateTime},
            ],
        };
        const after: EventFilterGroup = {
            kind: "group",
            id: "after-root",
            logic: "and",
            children: [
                {kind: "rule", id: "after", field: "endTime", operator: "greaterThan", value: localDateTime},
            ],
        };

        expect(compileEventFilterForLane(before, metadata)).to.equal(`startTime<'${expectedIso}'`);
        expect(compileEventFilterForLane(after, metadata)).to.equal(`endTime>'${expectedIso}'`);
        expect(eventMatchesFilter(before, {
            startTime: new Date(new Date(localDateTime).getTime() - 1).toISOString(),
        } as any, metadata)).to.equal(true);
        expect(eventMatchesFilter(after, {
            endTime: new Date(new Date(localDateTime).getTime() + 1).toISOString(),
        } as any, metadata)).to.equal(true);
    });

    it("preserves the dashboard alarm predicate alongside a date boundary", async () => {
        const cutoff = "2026-10-23T15:10:00.000Z";
        const filter: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [
                {kind: "rule", id: "before", field: "startTime", operator: "lessThan", value: cutoff},
            ],
        };
        const compiled = compileEventFilterForLane(filter, {
            nodeId: "node-1",
            nodeName: "Local",
            laneId: "lane1",
        });
        const plan = {
            datastreamIds: ["occupancy-1"],
            filter: combineServerFilters(
                "(gammaAlarm=true OR neutronAlarm=true) AND adjudicatedIdsCount=0",
                compiled || "",
            ),
        };
        const observationFilter = new ObservationFilter({
            dataStream: plan.datastreamIds,
            resultTime: "../2026-10-24T12:00:00.000Z",
            filter: plan.filter ? encodeURIComponent(plan.filter) : undefined,
            order: "desc",
        });
        const api = new Observations({endpointUrl: "localhost:8181/sensorhub/api", tls: false});
        const collection: any = await api.searchObservations(observationFilter, 15, 0);
        const params = new URLSearchParams(`${collection.filter.toQueryString()}&offset=${collection.pageOffset}&limit=${collection.pageSize}`);

        expect(params.get("filter")).to.contain("gammaAlarm=true OR neutronAlarm=true");
        expect(params.get("filter")).to.contain("adjudicatedIdsCount=0");
        expect(params.get("filter")).to.contain("startTime<'2026-10-23T15:10:00.000Z'");
    });

    it("preserves nested AND/OR rules while collapsing lane metadata", () => {
        const filter: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [
                {kind: "rule", id: "lane", field: "laneId", operator: "isAnyOf", value: ["lane1", "lane2"]},
                {
                    kind: "group",
                    id: "alarm",
                    logic: "or",
                    children: [
                        {kind: "rule", id: "gamma", field: "maxGamma", operator: "greaterThan", value: "1500"},
                        {kind: "rule", id: "neutron", field: "status", operator: "equals", value: "Neutron"},
                    ],
                },
            ],
        };

        const laneOne = compileEventFilterForLane(filter, {nodeId: "node-1", nodeName: "Local", laneId: "lane1"});
        expect(laneOne).to.contain("maxGamma>1500");
        expect(laneOne).to.contain("neutronAlarm=true");
        expect(compileEventFilterForLane(filter, {nodeId: "node-1", nodeName: "Local", laneId: "lane3"})).to.equal(false);
    });

    it("allows a metadata branch to satisfy an OR group without a server result predicate", () => {
        const filter: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "or",
            children: [
                {kind: "rule", id: "lane", field: "laneId", operator: "equals", value: "lane1"},
                {kind: "rule", id: "gamma", field: "maxGamma", operator: "greaterThan", value: "2000"},
            ],
        };

        expect(compileEventFilterForLane(filter, {nodeId: "node-1", nodeName: "Local", laneId: "lane1"})).to.equal(null);
        expect(compileEventFilterForLane(filter, {nodeId: "node-1", nodeName: "Local", laneId: "lane2"})).to.equal("maxGamma>2000");
    });

    it("uses the same nested semantics for live events", () => {
        const filter: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [
                {kind: "rule", id: "node", field: "node", operator: "equals", value: "Local"},
                {kind: "rule", id: "gamma", field: "maxGamma", operator: "between", value: "1200", value2: "1800"},
            ],
        };
        const event = {maxGamma: 1500, status: "Gamma", adjudicatedIds: []} as any;
        expect(eventMatchesFilter(filter, event, {nodeId: "node-1", nodeName: "Local", laneId: "lane1"})).to.equal(true);
        expect(eventMatchesFilter(filter, event, {nodeId: "node-2", nodeName: "Remote", laneId: "lane1"})).to.equal(false);
    });

    it("maps adjudicated label and presence operators to the backend count field", () => {
        expect(operatorsForEventFilterField("adjudicatedIds")).to.include.members([
            "contains",
            "isEmpty",
            "isNotEmpty",
        ]);

        const containsYes: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [
                {kind: "rule", id: "adjudicated", field: "adjudicatedIds", operator: "contains", value: "yes"},
            ],
        };
        const isNotEmpty: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [
                {kind: "rule", id: "adjudicated", field: "adjudicatedIds", operator: "isNotEmpty", value: ""},
            ],
        };
        const isEmpty: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [
                {kind: "rule", id: "adjudicated", field: "adjudicatedIds", operator: "isEmpty", value: ""},
            ],
        };
        const metadata = {nodeId: "node-1", nodeName: "Local", laneId: "lane1"};
        const adjudicatedEvent = {adjudicatedIds: ["result-1"]} as any;
        const unadjudicatedEvent = {adjudicatedIds: []} as any;

        expect(compileEventFilterForLane(containsYes, metadata)).to.equal("adjudicatedIdsCount>0");
        expect(compileEventFilterForLane(isNotEmpty, metadata)).to.equal("adjudicatedIdsCount>0");
        expect(compileEventFilterForLane(isEmpty, metadata)).to.equal("adjudicatedIdsCount=0");
        expect(eventMatchesFilter(containsYes, adjudicatedEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(containsYes, unadjudicatedEvent, metadata)).to.equal(false);
        expect(eventMatchesFilter(isNotEmpty, adjudicatedEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(isNotEmpty, unadjudicatedEvent, metadata)).to.equal(false);
        expect(eventMatchesFilter(isEmpty, adjudicatedEvent, metadata)).to.equal(false);
        expect(eventMatchesFilter(isEmpty, unadjudicatedEvent, metadata)).to.equal(true);
    });

    it("sends the same complete database filter through ObservationFilter and counts on every page", async () => {
        const gammaAndNeutron: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [
                {kind: "rule", id: "status", field: "status", operator: "equals", value: "Gamma & Neutron"},
                {kind: "rule", id: "isotope", field: "isotope", operator: "contains", value: "Co60"},
            ],
        };
        const compiled = compileEventFilterForLane(gammaAndNeutron, {
            nodeId: "node-1",
            nodeName: "Local",
            laneId: "lane1",
        });
        const plan = {
            datastreamIds: ["occupancy-1", "occupancy-2"],
            filter: combineServerFilters(
                "(gammaAlarm=true OR neutronAlarm=true) AND adjudicatedIdsCount=0",
                compiled || "",
            ),
        };
        const cutoff = "2026-09-24T12:00:00.000Z";
        const observationFilter = new ObservationFilter({
            dataStream: plan.datastreamIds,
            resultTime: `../${cutoff}`,
            filter: plan.filter ? encodeURIComponent(plan.filter) : undefined,
            order: "desc",
        });
        const api = new Observations({endpointUrl: "localhost:8181/sensorhub/api", tls: false});
        const firstCollection: any = await api.searchObservations(observationFilter, 15, 0);
        const secondCollection: any = await api.searchObservations(observationFilter, 15, 15);
        const firstPage = new URLSearchParams(`${firstCollection.filter.toQueryString()}&offset=${firstCollection.pageOffset}&limit=${firstCollection.pageSize}`);
        const secondPage = new URLSearchParams(`${secondCollection.filter.toQueryString()}&offset=${secondCollection.pageOffset}&limit=${secondCollection.pageSize}`);
        const count = new URLSearchParams({
            resultTime: `../${cutoff}`,
            format: "application/om+json",
            dataStream: plan.datastreamIds.join(","),
        });
        if (plan.filter) count.set("filter", plan.filter);

        expect(firstPage.get("filter")).to.equal(plan.filter);
        expect(secondPage.get("filter")).to.equal(plan.filter);
        expect(count.get("filter")).to.equal(plan.filter);
        expect(firstPage.get("offset")).to.equal("0");
        expect(secondPage.get("offset")).to.equal("15");
        expect(secondPage.get("limit")).to.equal("15");
        expect(secondPage.get("dataStream")).to.equal("occupancy-1,occupancy-2");
        expect(secondPage.get("filter")).to.contain("gammaAlarm=true AND neutronAlarm=true");
        expect(secondPage.get("filter")).to.contain("adjudicatedIdsCount=0");
        expect(secondPage.get("filter")).to.contain("isotope LIKE '%Co60%'");
        expect(firstCollection.filter.toQueryString()).to.contain("'%25Co60%25'");
        expect(firstCollection.filter.toQueryString()).to.not.contain("%'");
    });
});

describe("bounded bulk work", () => {
    it("never exceeds the configured concurrency and preserves result order", async () => {
        let active = 0;
        let peak = 0;
        const results = await runWithConcurrency([0, 1, 2, 3, 4, 5, 6, 7], 3, async value => {
            active += 1;
            peak = Math.max(peak, active);
            await new Promise(resolve => setTimeout(resolve, 5));
            active -= 1;
            return value * 2;
        });

        expect(peak).to.equal(3);
        expect(results).to.deep.equal([0, 2, 4, 6, 8, 10, 12, 14]);
        expect(BULK_ADJUDICATION_CONCURRENCY).to.equal(24);
    });
});

describe("dashboard 15-day active alarm window", () => {
    it("computes an exact 15-day trailing phenomenonTime bound from the cutoff while rejecting invalid timestamps", () => {
        expect(ACTIVE_ALARM_WINDOW_DAYS).to.equal(15);
        expect(ACTIVE_ALARM_WINDOW_MS).to.equal(15 * 24 * 60 * 60 * 1000);

        const cutoff = "2026-11-16T12:00:00.000Z";
        expect(computeActiveAlarmWindowStartIso(cutoff)).to.equal("2026-11-01T12:00:00.000Z");
        expect(computeActiveAlarmPhenomenonTime(cutoff)).to.equal("2026-11-01T12:00:00.000Z/..");
        expect(computeActiveAlarmWindowStartIso("not-a-timestamp")).to.equal(undefined);
        expect(computeActiveAlarmPhenomenonTime("not-a-timestamp")).to.equal(undefined);
    });

    it("attaches phenomenonTime only when requested while preserving resultTime=../cutoff on count requests", async () => {
        const seenUrls: string[] = [];
        const originalFetch = window.fetch;
        (window as any).fetch = async (input: RequestInfo | URL) => {
            seenUrls.push(String(input));
            return new Response(JSON.stringify({count: 42}), {
                status: 200,
                headers: {"Content-Type": "application/json"},
            });
        };
        try {
            const plan = {
                key: "node-1",
                node: {
                    getBasicAuthHeader: () => ({}),
                    getConnectedSystemsEndpoint: () => "http://localhost:8181/sensorhub/api",
                } as any,
                datastreamIds: ["occ-1", "occ-2"],
                filter: "(gammaAlarm=true OR neutronAlarm=true) AND adjudicatedIdsCount=0",
            };
            const cutoff = "2026-11-16T12:00:00.000Z";
            const activePhenomenonTime = computeActiveAlarmPhenomenonTime(cutoff);
            const activeCount = await fetchObservationPlanCount(plan, cutoff, true, {
                phenomenonTime: activePhenomenonTime,
            });
            const eventLogCount = await fetchObservationPlanCount(plan, cutoff, true);

            expect(activeCount).to.equal(42);
            expect(eventLogCount).to.equal(42);
            expect(seenUrls).to.have.length(2);

            const dashboardParams = new URL(seenUrls[0]).searchParams;
            expect(dashboardParams.get("resultTime")).to.equal(`../${cutoff}`);
            expect(dashboardParams.get("phenomenonTime")).to.equal("2026-11-01T12:00:00.000Z/..");
            expect(dashboardParams.get("filter")).to.equal(plan.filter);

            const eventLogParams = new URL(seenUrls[1]).searchParams;
            expect(eventLogParams.get("resultTime")).to.equal(`../${cutoff}`);
            expect(eventLogParams.get("phenomenonTime")).to.equal(null);
        } finally {
            window.fetch = originalFetch;
        }
    });
});

describe("alarm priority ordering", () => {
    it("orders Gamma & Neutron, Neutron, Gamma, custom alarm categories, and None last", () => {
        const rows = [
            {status: "None", startTime: "2026-10-30T19:40:00.000Z"},
            {status: "Gamma", startTime: "2026-10-30T19:35:00.000Z"},
            {status: "Neutron", startTime: "2026-10-30T19:34:00.000Z"},
            {status: "Gamma & Neutron", startTime: "2026-10-30T19:30:00.000Z"},
            {status: "Gamma", startTime: "2026-10-30T19:36:00.000Z"},
            {status: "CustomIsotopeAlarm", startTime: "2026-10-30T19:39:00.000Z"},
        ];
        rows.sort(sortEventsByAlarmPriority);
        expect(rows.map(r => `${r.status}@${r.startTime}`)).to.deep.equal([
            "Gamma & Neutron@2026-10-30T19:30:00.000Z",
            "Neutron@2026-10-30T19:34:00.000Z",
            "Gamma@2026-10-30T19:36:00.000Z",
            "Gamma@2026-10-30T19:35:00.000Z",
            "CustomIsotopeAlarm@2026-10-30T19:39:00.000Z",
            "None@2026-10-30T19:40:00.000Z",
        ]);
    });
});

describe("EML Non-Threat event filtering and metadata parsing", () => {
    const metadata = {nodeId: "node-1", nodeName: "Local", laneId: "lane1"};
    const emlEvent = {adjudicatedIds: ["eml-non-threat", "02fa1"]} as any;
    const manualEvent = {adjudicatedIds: ["02fb9"]} as any;
    const openEvent = {adjudicatedIds: []} as any;

    it("compiles EML Non-Threat equals, notEquals, contains, and isAnyOf rules consistently with live matching", () => {
        const equalsEml: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [{kind: "rule", id: "r1", field: "adjudicatedIds", operator: "equals", value: "EML Non-Threat"}],
        };
        expect(compileEventFilterForLane(equalsEml, metadata))
            .to.equal("adjudicatedIdsCount>0 AND adjudicatedIds='eml-non-threat'");
        expect(eventMatchesFilter(equalsEml, emlEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(equalsEml, manualEvent, metadata)).to.equal(false);
        expect(eventMatchesFilter(equalsEml, openEvent, metadata)).to.equal(false);

        const notEml: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [{kind: "rule", id: "r2", field: "adjudicatedIds", operator: "notEquals", value: "EML Non-Threat"}],
        };
        expect(compileEventFilterForLane(notEml, metadata))
            .to.equal("(adjudicatedIdsCount=0 OR adjudicatedIds!='eml-non-threat')");
        expect(eventMatchesFilter(notEml, emlEvent, metadata)).to.equal(false);
        expect(eventMatchesFilter(notEml, manualEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(notEml, openEvent, metadata)).to.equal(true);

        const containsNo: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [{kind: "rule", id: "r3", field: "adjudicatedIds", operator: "contains", value: "no"}],
        };
        expect(compileEventFilterForLane(containsNo, metadata)).to.equal("adjudicatedIdsCount=0");
        expect(eventMatchesFilter(containsNo, openEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(containsNo, emlEvent, metadata)).to.equal(false);

        const containsEml: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [{kind: "rule", id: "r4", field: "adjudicatedIds", operator: "contains", value: "eml"}],
        };
        expect(compileEventFilterForLane(containsEml, metadata))
            .to.equal("adjudicatedIdsCount>0 AND adjudicatedIds='eml-non-threat'");
        expect(eventMatchesFilter(containsEml, emlEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(containsEml, manualEvent, metadata)).to.equal(false);
    });

    it("parses embedded EML_METADATA feedback and reserves code 9999 for automated EML disposition", () => {
        const rawFeedback = "Automated EML Non-Threat release (RELEASE p=0.982, source=NORM)\n" +
            'EML_METADATA:{"disposition":"EML Non-Threat","dispositionCode":9999,"result":"RELEASE","releaseProbability":0.982,"overallSourceType":"NORM"}';
        const parsed = parseAdjudicationFeedbackWithEmlMetadata(rawFeedback);
        expect(parsed.summaryText).to.equal("Automated EML Non-Threat release (RELEASE p=0.982, source=NORM)");
        expect(parsed.emlMetadata?.dispositionCode).to.equal(9999);
        expect(parsed.emlMetadata?.overallSourceType).to.equal("NORM");

        expect(resolveAdjudicationCode(9999, []).group).to.equal("Automated");
        expect(parseCustomCodes([
            {code: 9999, label: "Attempted override"},
            {code: 101, label: "Site innocent"},
        ])).to.deep.equal([{code: 101, label: "Site innocent", group: "Custom"}]);
    });
});

describe("Adjudication Code Event Log filtering and custom code union", () => {
    const metadata = {nodeId: "node-1", nodeName: "Local", laneId: "lane1"};
    const normEvent = {adjudicatedIds: ["02fb9", "code:4"]} as any;
    const customEvent = {adjudicatedIds: ["02fc1", "code:105"]} as any;
    const emlMarkedEvent = {adjudicatedIds: ["eml-non-threat", "02fa1", "code:9999"]} as any;
    const emlLegacyEvent = {adjudicatedIds: ["eml-non-threat"]} as any;
    const overriddenEmlEvent = {adjudicatedIds: ["eml-non-threat", "02fa1", "02fd3", "code:1"]} as any;
    const openEvent = {adjudicatedIds: []} as any;

    it("compiles adjudicationCode equals, notEquals, isAnyOf, isEmpty, and isNotEmpty with exact live parity", () => {
        expect(operatorsForEventFilterField("adjudicationCode")).to.deep.equal([
            "equals",
            "notEquals",
            "isAnyOf",
            "isEmpty",
            "isNotEmpty",
        ]);
        expect(createEventFilterRule("adjudicationCode").operator).to.equal("isAnyOf");
        expect(createEventFilterRule("adjudicationCode").value).to.deep.equal([]);

        expect(parseAdjudicationCodeMarker("code:4")).to.equal(4);
        expect(parseAdjudicationCodeMarker("eml-non-threat")).to.equal(null);
        expect(extractLatestAdjudicationCode(["eml-non-threat", "02fa1", "02fd3", "code:1"])).to.equal(1);
        expect(extractLatestAdjudicationCode(["eml-non-threat"])).to.equal(9999);

        const equalsNorm: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [{kind: "rule", id: "c1", field: "adjudicationCode", operator: "equals", value: "4"}],
        };
        expect(compileEventFilterForLane(equalsNorm, metadata))
            .to.equal("adjudicatedIdsCount>0 AND adjudicatedIds='code:4'");
        expect(eventMatchesFilter(equalsNorm, normEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(equalsNorm, customEvent, metadata)).to.equal(false);
        expect(eventMatchesFilter(equalsNorm, openEvent, metadata)).to.equal(false);

        const anyOfCodes: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [{kind: "rule", id: "c2", field: "adjudicationCode", operator: "isAnyOf", value: ["4", "105", "9999"]}],
        };
        expect(compileEventFilterForLane(anyOfCodes, metadata)).to.equal(
            "adjudicatedIdsCount>0 AND ((adjudicatedIds='code:4') OR (adjudicatedIds='code:105') OR (adjudicatedIds='code:9999'))",
        );
        expect(eventMatchesFilter(anyOfCodes, normEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(anyOfCodes, customEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(anyOfCodes, emlMarkedEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(anyOfCodes, emlLegacyEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(anyOfCodes, overriddenEmlEvent, metadata)).to.equal(false);
        expect(eventMatchesFilter(anyOfCodes, openEvent, metadata)).to.equal(false);

        const notEmlCode: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [{kind: "rule", id: "c3", field: "adjudicationCode", operator: "notEquals", value: "9999"}],
        };
        expect(compileEventFilterForLane(notEmlCode, metadata))
            .to.equal("(adjudicatedIdsCount=0 OR adjudicatedIds!='code:9999')");
        expect(eventMatchesFilter(notEmlCode, emlMarkedEvent, metadata)).to.equal(false);
        expect(eventMatchesFilter(notEmlCode, emlLegacyEvent, metadata)).to.equal(false);
        expect(eventMatchesFilter(notEmlCode, overriddenEmlEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(notEmlCode, normEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(notEmlCode, openEvent, metadata)).to.equal(true);

        const emptyCode: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [{kind: "rule", id: "c4", field: "adjudicationCode", operator: "isEmpty", value: ""}],
        };
        const nonEmptyCode: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [{kind: "rule", id: "c5", field: "adjudicationCode", operator: "isNotEmpty", value: ""}],
        };
        expect(compileEventFilterForLane(emptyCode, metadata)).to.equal("adjudicatedIdsCount=0");
        expect(compileEventFilterForLane(nonEmptyCode, metadata)).to.equal("adjudicatedIdsCount>0");
        expect(eventMatchesFilter(emptyCode, openEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(emptyCode, normEvent, metadata)).to.equal(false);
        expect(eventMatchesFilter(nonEmptyCode, openEvent, metadata)).to.equal(false);
        expect(eventMatchesFilter(nonEmptyCode, normEvent, metadata)).to.equal(true);
    });

    it("unions configured custom disposition codes across nodes in ascending numeric order", () => {
        const merged = unionCustomCodes([
            [{code: 205, label: "Site B", group: "Custom"}, {code: 101, label: "Site A", group: "Custom"}],
            [{code: 101, label: "Site A", group: "Custom"}, {code: 150, label: "Site Mid", group: "Custom"}],
        ]);
        expect(merged.map(entry => entry.code)).to.deep.equal([101, 150, 205]);
    });
});

describe("Vehicle ID Event Log filtering and normalized matching", () => {
    const metadata = {nodeId: "node-1", nodeName: "Local", laneId: "lane1"};
    const containerEvent = {vehicleId: "CSQU 305438-3", maxGamma: 1950} as any;
    const plateEvent = {vehicleId: "TN-8842B", maxGamma: 420} as any;
    const emptyVehicleEvent = {vehicleId: "", maxGamma: 1950} as any;

    it("supports normalized contains, equals, startsWith, notEquals, isEmpty, and isNotEmpty while keeping Occupancy CQL clean", () => {
        expect(operatorsForEventFilterField("vehicleId")).to.deep.equal([
            "contains",
            "equals",
            "startsWith",
            "notEquals",
            "isEmpty",
            "isNotEmpty",
        ]);
        expect(createEventFilterRule("vehicleId").operator).to.equal("contains");

        const containerFilter: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [
                {kind: "rule", id: "v1", field: "vehicleId", operator: "equals", value: "csqu3054383"},
                {kind: "rule", id: "g1", field: "maxGamma", operator: "greaterThanOrEqual", value: "1500"},
            ],
        };

        expect(hasVehicleIdFilterRule(containerFilter)).to.equal(true);
        expect(extractPrimaryVehicleIdRule(containerFilter)).to.deep.equal({
            value: "csqu3054383",
            matchMode: "equals",
        });

        // Occupancy datastream CQL omits vehicleId (which lives on Adjudication + vehicleOcr) while preserving sibling predicates.
        expect(compileEventFilterForLane(containerFilter, metadata)).to.equal("maxGamma>=1500");

        const vehicleOnlyFilter: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [{kind: "rule", id: "v-only", field: "vehicleId", operator: "contains", value: "305438"}],
        };
        expect(compileEventFilterForLane(vehicleOnlyFilter, metadata)).to.equal(null);

        expect(eventMatchesFilter(containerFilter, containerEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(containerFilter, plateEvent, metadata)).to.equal(false);
        expect(eventMatchesFilter(containerFilter, emptyVehicleEvent, metadata)).to.equal(false);

        const startsWithPlate: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [{kind: "rule", id: "v2", field: "vehicleId", operator: "startsWith", value: "tn88"}],
        };
        expect(eventMatchesFilter(startsWithPlate, plateEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(startsWithPlate, containerEvent, metadata)).to.equal(false);

        const emptyRule: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [{kind: "rule", id: "v3", field: "vehicleId", operator: "isEmpty", value: ""}],
        };
        const nonEmptyRule: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [{kind: "rule", id: "v4", field: "vehicleId", operator: "isNotEmpty", value: ""}],
        };
        expect(hasVehicleIdFilterRule(emptyRule)).to.equal(true);
        // isEmpty cannot be evaluated via the positive vehicle-search endpoint, so extractPrimaryVehicleIdRule returns null.
        expect(extractPrimaryVehicleIdRule(emptyRule)).to.equal(null);
        expect(extractPrimaryVehicleIdRule(nonEmptyRule)).to.deep.equal({
            value: "",
            matchMode: "isNotEmpty",
        });

        expect(eventMatchesFilter(emptyRule, emptyVehicleEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(emptyRule, containerEvent, metadata)).to.equal(false);
        expect(eventMatchesFilter(nonEmptyRule, containerEvent, metadata)).to.equal(true);
        expect(eventMatchesFilter(nonEmptyRule, emptyVehicleEvent, metadata)).to.equal(false);
    });
});

describe("conjunctive date filter phenomenonTime pruning", () => {
    it("extracts padded [-2m, +2m] bounds across all conjunctive startTime/endTime operators", () => {
        expect(FILTER_PHENOMENON_TIME_PAD_MS).to.equal(2 * 60 * 1000);

        const betweenFilter: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [
                {
                    kind: "rule",
                    id: "d1",
                    field: "startTime",
                    operator: "between",
                    value: "2024-06-15T10:00:00.000Z",
                    value2: "2024-06-15T12:00:00.000Z",
                },
            ],
        };
        expect(formatFilterPhenomenonTime(betweenFilter)).to.equal(
            "2024-06-15T09:58:00.000Z/2024-06-15T12:02:00.000Z",
        );

        const gteFilter: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [
                {kind: "rule", id: "d2", field: "endTime", operator: "greaterThanOrEqual", value: "2025-01-01T00:00:00.000Z"},
            ],
        };
        expect(formatFilterPhenomenonTime(gteFilter)).to.equal("2024-12-31T23:58:00.000Z/..");

        const ltFilter: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [
                {kind: "rule", id: "d3", field: "startTime", operator: "lessThan", value: "2023-03-10T08:00:00.000Z"},
            ],
        };
        expect(formatFilterPhenomenonTime(ltFilter)).to.equal("../2023-03-10T08:02:00.000Z");

        const eqFilter: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [
                {kind: "rule", id: "d4", field: "startTime", operator: "equals", value: "2026-04-01T15:30:00.000Z"},
            ],
        };
        expect(formatFilterPhenomenonTime(eqFilter)).to.equal(
            "2026-04-01T15:28:00.000Z/2026-04-01T15:32:00.000Z",
        );

        const tightenedNestedAnd: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [
                {kind: "rule", id: "d5", field: "startTime", operator: "greaterThan", value: "2024-01-01T00:00:00.000Z"},
                {
                    kind: "group",
                    id: "inner",
                    logic: "and",
                    children: [
                        {kind: "rule", id: "d6", field: "endTime", operator: "greaterThanOrEqual", value: "2024-02-01T00:00:00.000Z"},
                        {kind: "rule", id: "d7", field: "endTime", operator: "lessThanOrEqual", value: "2024-02-15T00:00:00.000Z"},
                    ],
                },
            ],
        };
        expect(formatFilterPhenomenonTime(tightenedNestedAnd)).to.equal(
            "2024-01-31T23:58:00.000Z/2024-02-15T00:02:00.000Z",
        );
    });

    it("skips multi-branch OR groups and returns null on contradictory inverted bounds", () => {
        const orGroup: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "or",
            children: [
                {kind: "rule", id: "d1", field: "startTime", operator: "greaterThan", value: "2026-01-01T00:00:00.000Z"},
                {kind: "rule", id: "s1", field: "status", operator: "equals", value: "Gamma"},
            ],
        };
        expect(extractFilterPhenomenonTimeBounds(orGroup)).to.equal(null);

        const invertedBounds: EventFilterGroup = {
            kind: "group",
            id: "root",
            logic: "and",
            children: [
                {kind: "rule", id: "d1", field: "startTime", operator: "greaterThan", value: "2026-05-10T00:00:00.000Z"},
                {kind: "rule", id: "d2", field: "startTime", operator: "lessThan", value: "2026-05-01T00:00:00.000Z"},
            ],
        };
        expect(extractFilterPhenomenonTimeBounds(invertedBounds)).to.equal(null);
    });
});
