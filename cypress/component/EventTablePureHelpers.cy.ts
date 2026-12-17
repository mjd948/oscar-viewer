import {
    buildBaseQueryPlans,
    buildBulkNeutronQueryPlans,
    buildBulkQueryPlans,
    buildPageQueryPlans,
    buildUnreadReconcileKey,
    buildUnreadScopePlanBundle,
    buildUpSetAlarmQueryPlans,
    cacheEventBoundedInMap,
    computeEffectiveRowCount,
    computeEffectiveUnreadSummary,
    computeOcrWindowEndIso,
    computeOcrWindowStartIso,
    computePhenomenonTimeForCutoff,
    computeReconciledUnreadSummary,
    computeSelectedNeutronCount,
    computeVisibleSelectionModel,
    resolveVisibleSelectionKeys,
    filterVehicleSearchPasses,
    getBaseServerFilter,
    MAX_EVENT_CACHE_ENTRIES,
    sliceClientPageRows,
    summarizeVehicleFilteredRows,
} from "../../src/app/_components/event-table/eventTableHelpers";
import {OCCUPANCY_PILLAR_DEF} from "../../src/lib/data/Constants";
import {createEventFilterGroup, createEventFilterRule, eventSelectionKey} from "../../src/lib/data/oscar/EventFilter";
import {EventTableData} from "../../src/lib/data/oscar/TableHelpers";
import {ACTIVE_ALARM_WINDOW_MS} from "../../src/lib/data/oscar/EventTableRequests";
import {VehiclePassItem} from "../../src/lib/data/oscar/VehicleSearch";

function makeEvent(
    id: number,
    occId: string,
    laneId: string,
    parentNode: string,
    status: "None" | "Gamma" | "Neutron" | "Gamma & Neutron",
    startIso: string,
    adjudicatedIds: string[] = [],
): EventTableData {
    const endIso = new Date(Date.parse(startIso) + 5_000).toISOString();
    const ev = new EventTableData(
        id,
        laneId,
        {
            occupancyCount: String(id),
            startTime: startIso,
            endTime: endIso,
            maxGamma: status.includes("Gamma") ? 1800 : 120,
            maxNeutron: status.includes("Neutron") ? 22 : 1,
            gammaAlarm: status.includes("Gamma"),
            neutronAlarm: status.includes("Neutron"),
            adjudicatedIds,
            videoPaths: [],
        },
        occId,
        "foi-1",
        parentNode,
        false,
    );
    ev.setDataStreamId("ds-1");
    return ev;
}

describe("EventTable pure helpers & query-plan builders", () => {
    it("builds O(1) bulkNeutronQueryPlans with neutronAlarm=true AND adjudicatedIdsCount=0 and preserves disjoint priority page plans", () => {
        const fakeNode: any = {id: "node-1", name: "Port Alpha"};
        const laneMap = new Map<string, any>([
            [
                "Lane1",
                {
                    laneName: "Lane1",
                    parentNode: fakeNode,
                    datastreams: [
                        {
                            properties: {
                                id: "ds-occ-1",
                                observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                            },
                        },
                    ],
                },
            ],
        ]);
        const filter = createEventFilterGroup();
        const baseServer = getBaseServerFilter("alarmtable");
        expect(baseServer).to.equal("(gammaAlarm=true OR neutronAlarm=true) AND adjudicatedIdsCount=0");

        const basePlans = buildBaseQueryPlans(laneMap, "alarmtable", undefined, filter, baseServer);
        expect(basePlans).to.have.length(1);
        expect(basePlans[0].datastreamIds).to.deep.equal(["ds-occ-1"]);

        const pagePriorityPlans = buildPageQueryPlans(basePlans, false, "alarmtable");
        expect(pagePriorityPlans).to.have.length(3);
        expect(pagePriorityPlans[0].filter).to.include("gammaAlarm=true AND neutronAlarm=true");
        expect(pagePriorityPlans[1].filter).to.include("gammaAlarm=false AND neutronAlarm=true");
        expect(pagePriorityPlans[2].filter).to.include("gammaAlarm=true AND neutronAlarm=false");

        const pageTimePlans = buildPageQueryPlans(basePlans, true, "alarmtable");
        expect(pageTimePlans).to.have.length(1);
        expect(pageTimePlans[0].key).to.include("time-desc");

        const bulkPlans = buildBulkQueryPlans(basePlans);
        expect(bulkPlans[0].filter).to.include("gammaAlarm=true OR neutronAlarm=true");
        expect(bulkPlans[0].filter).to.include("adjudicatedIdsCount=0");

        const neutronPlans = buildBulkNeutronQueryPlans(basePlans);
        expect(neutronPlans).to.have.length(1);
        expect(neutronPlans[0].filter).to.include("neutronAlarm=true");
        expect(neutronPlans[0].filter).to.include("adjudicatedIdsCount=0");

        // UpSet alarm plans only generated when eventlog + expanded + not in vehicle search
        expect(buildUpSetAlarmQueryPlans(true, false, false, basePlans)).to.have.length(0);
        expect(buildUpSetAlarmQueryPlans(true, true, true, basePlans)).to.have.length(0);
        const upsetPlans = buildUpSetAlarmQueryPlans(true, true, false, basePlans);
        expect(upsetPlans).to.have.length(1);
        expect(upsetPlans[0].filter).to.include("gammaAlarm=true OR neutronAlarm=true");
    });

    it("protects BOTH selectedKeys and excludedKeys from FIFO eviction inside cacheEventBoundedInMap", () => {
        const cache = new Map<string, EventTableData>();
        const selectedEv = makeEvent(1, "obs-sel", "Lane1", "Port Alpha", "Neutron", "2026-12-05T10:00:00.000Z");
        const excludedEv = makeEvent(2, "obs-exc", "Lane1", "Port Alpha", "Gamma & Neutron", "2026-12-05T10:01:00.000Z");
        const selectedKey = eventSelectionKey(selectedEv);
        const excludedKey = eventSelectionKey(excludedEv);
        const selectedKeys = new Set<string>([selectedKey]);
        const excludedKeys = new Set<string>([excludedKey]);

        cacheEventBoundedInMap(cache, selectedKey, selectedEv, selectedKeys, excludedKeys, MAX_EVENT_CACHE_ENTRIES);
        cacheEventBoundedInMap(cache, excludedKey, excludedEv, selectedKeys, excludedKeys, MAX_EVENT_CACHE_ENTRIES);

        // Insert 1,050 additional unpinned rows to force FIFO eviction past MAX_EVENT_CACHE_ENTRIES (1,000)
        for (let i = 3; i <= 1052; i++) {
            const ev = makeEvent(
                i,
                `obs-fill-${i}`,
                "Lane1",
                "Port Alpha",
                "Gamma",
                new Date(Date.UTC(2026, 11, 5, 10, 2, 0) + i * 1000).toISOString(),
            );
            cacheEventBoundedInMap(cache, eventSelectionKey(ev), ev, selectedKeys, excludedKeys, MAX_EVENT_CACHE_ENTRIES);
        }

        expect(cache.size).to.equal(MAX_EVENT_CACHE_ENTRIES);
        expect(cache.has(selectedKey)).to.equal(true);
        expect(cache.has(excludedKey)).to.equal(true);
    });

    it("computes selectedNeutronCount accurately under Select all filtered minus excluded Neutron rows and falls back to activePageSourceRows", () => {
        const neutronPage0 = makeEvent(10, "obs-n-0", "Lane1", "Port Alpha", "Neutron", "2026-12-05T10:00:00.000Z");
        const neutronPage1 = makeEvent(11, "obs-n-1", "Lane1", "Port Alpha", "Gamma & Neutron", "2026-12-05T10:01:00.000Z");
        const gammaRow = makeEvent(12, "obs-g-1", "Lane1", "Port Alpha", "Gamma", "2026-12-05T10:02:00.000Z");

        const keyN0 = eventSelectionKey(neutronPage0);
        const keyN1 = eventSelectionKey(neutronPage1);
        const keyG1 = eventSelectionKey(gammaRow);

        const cache = new Map<string, EventTableData>([
            [keyN0, neutronPage0],
            [keyG1, gammaRow],
        ]);
        // keyN1 intentionally absent from cache to verify activePageSourceRows fallback
        const countAllFiltered = computeSelectedNeutronCount({
            allFilteredSelected: true,
            allFilteredNeutronTotal: 412,
            selectedCount: 2925,
            selectedKeys: new Set(),
            excludedKeys: new Set([keyN0, keyN1, keyG1]),
            eventCache: cache,
            activePageSourceRows: [neutronPage1, gammaRow],
        });
        expect(countAllFiltered).to.equal(410);

        // Explicit checkbox selection mode counts only selectedKeys in cache that are Neutron alarms
        const countManual = computeSelectedNeutronCount({
            allFilteredSelected: false,
            allFilteredNeutronTotal: 0,
            selectedCount: 2,
            selectedKeys: new Set([keyN0, keyG1]),
            excludedKeys: new Set(),
            eventCache: cache,
            activePageSourceRows: [neutronPage0, gammaRow],
        });
        expect(countManual).to.equal(1);

        const visibleModel = computeVisibleSelectionModel(
            [neutronPage0, neutronPage1, gammaRow],
            true,
            new Set(),
            new Set([keyN0]),
            new Set([keyG1]),
        );
        expect(visibleModel.type).to.equal("include");
        expect(Array.from(visibleModel.ids)).to.deep.equal([keyN1]);

        // MUI X v9 defensive GridRowSelectionModel resolution: both `include` and `exclude`
        // models resolve strictly against bulk-selectable rows on the active page so Neutron
        // alarms are always tracked and non-selectable (`None` / already adjudicated) rows
        // can never slip into bulk selection.
        const nonAlarmRow = makeEvent(13, "obs-none-1", "Lane1", "Port Alpha", "None", "2026-12-05T10:03:00.000Z");
        const adjudicatedRow = makeEvent(14, "obs-adj-1", "Lane1", "Port Alpha", "Gamma", "2026-12-05T10:04:00.000Z", ["adj-1"]);
        const pageRows = [neutronPage0, neutronPage1, gammaRow, nonAlarmRow, adjudicatedRow];

        const resolvedInclude = resolveVisibleSelectionKeys(
            {type: "include", ids: new Set([keyN0, eventSelectionKey(nonAlarmRow), eventSelectionKey(adjudicatedRow), "stale-off-page-id"])},
            pageRows,
        );
        expect(Array.from(resolvedInclude)).to.deep.equal([keyN0]);

        const resolvedExcludeAll = resolveVisibleSelectionKeys(
            {type: "exclude", ids: new Set()},
            pageRows,
        );
        expect(Array.from(resolvedExcludeAll)).to.deep.equal([keyN0, keyN1, keyG1]);

        const resolvedExcludeOne = resolveVisibleSelectionKeys(
            {type: "exclude", ids: new Set([keyN1])},
            pageRows,
        );
        expect(Array.from(resolvedExcludeOne)).to.deep.equal([keyN0, keyG1]);
    });

    it("computes vehicleFilteredSummary distinctLanes/distinctNodes and respects lane/filter narrowing", () => {
        const evA = makeEvent(101, "obs-a", "Lane1", "Port Alpha", "Gamma", "2026-12-05T10:00:00.000Z");
        const evB = makeEvent(102, "obs-b", "Lane2", "Port Beta", "Neutron", "2026-12-05T10:05:00.000Z");
        const passes = [
            {nodeId: "n1", nodeName: "Port Alpha", laneName: "Lane1", eventRow: evA},
            {nodeId: "n2", nodeName: "Port Beta", laneName: "Lane2", eventRow: evB},
        ] as unknown as VehiclePassItem[];

        const emptyFilter = createEventFilterGroup();
        const allMatched = filterVehicleSearchPasses(passes, "eventlog", undefined, emptyFilter);
        expect(allMatched.map(r => r.occupancyObsId)).to.deep.equal(["obs-b", "obs-a"]);
        expect(summarizeVehicleFilteredRows(allMatched)).to.deep.equal({
            passes: 2,
            distinctLanes: 2,
            distinctNodes: 2,
        });

        const laneRule = {...createEventFilterRule("laneId"), operator: "equals" as const, value: "Lane1"};
        const laneFilter = {...createEventFilterGroup("and"), children: [laneRule]};
        const narrowed = filterVehicleSearchPasses(passes, "eventlog", undefined, laneFilter);
        expect(narrowed).to.have.length(1);
        expect(summarizeVehicleFilteredRows(narrowed)).to.deep.equal({
            passes: 1,
            distinctLanes: 1,
            distinctNodes: 1,
        });

        // Client page slicing
        expect(sliceClientPageRows([evA, evB], 0, 1)).to.deep.equal([evA]);
        expect(sliceClientPageRows([evA, evB], 1, 1)).to.deep.equal([evB]);
    });

    it("preserves phenomenonTime bounds, OCR window bounds, unread reconciliation keys, and rowCount math", () => {
        const cutoff = "2026-12-05T12:00:00.000Z";
        const alarmPhenom = computePhenomenonTimeForCutoff(cutoff, undefined, "alarmtable", ACTIVE_ALARM_WINDOW_MS, null);
        expect(alarmPhenom).to.equal("2026-11-20T12:00:00.000Z/..");

        // Tightening with filter bounds intersects minMs and retains maxMs
        const tightened = computePhenomenonTimeForCutoff(cutoff, undefined, "alarmtable", ACTIVE_ALARM_WINDOW_MS, {
            minMs: Date.parse("2026-12-01T00:00:00.000Z"),
            maxMs: Date.parse("2026-12-05T11:00:00.000Z"),
        });
        expect(tightened).to.equal("2026-12-01T00:00:00.000Z/2026-12-05T11:00:00.000Z");

        // Watermark plan bundle pushes endTime>'...' filter and minTimestampMs floor
        const fakeNode: any = {id: "node-wm", name: "Port WM"};
        const laneMap = new Map<string, any>([
            [
                "Lane1",
                {
                    laneName: "Lane1",
                    parentNode: fakeNode,
                    datastreams: [
                        {
                            properties: {
                                id: "ds-wm",
                                observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                            },
                        },
                    ],
                },
            ],
        ]);
        const wmMs = Date.parse("2026-12-05T09:00:00.000Z");
        const bundle = buildUnreadScopePlanBundle(
            true,
            laneMap,
            createEventFilterGroup(),
            getBaseServerFilter("alarmtable"),
            new Map([["node-wm\u001fLane1", wmMs]]),
            cutoff,
            ACTIVE_ALARM_WINDOW_MS,
        );
        expect(bundle.hasPositiveWatermark).to.equal(true);
        expect(bundle.plans).to.have.length(1);
        expect(bundle.plans[0].filter).to.include("endTime>'2026-12-05T09:00:00.000Z'");
        expect(bundle.plans[0].minTimestampMs).to.equal(wmMs);

        // Reconcile key stability (identical across pages when cutoff/plans/readKeys unchanged)
        const key1 = buildUnreadReconcileKey(cutoff, bundle.plans, "", {hasPostWatermarkKeys: false, totalEstimatedCount: 0}, 0);
        const key2 = buildUnreadReconcileKey(cutoff, bundle.plans, "", {hasPostWatermarkKeys: false, totalEstimatedCount: 0}, 0);
        expect(key1).to.equal(key2);

        // Reconciled unread capping at 100+
        expect(computeReconciledUnreadSummary(40, 40, 38, 2)).to.deep.equal({count: 38, capped: false});
        expect(computeReconciledUnreadSummary(200, 150, 140, 5)).to.deep.equal({count: 100, capped: true});

        // Effective unread summary & rowCount fallbacks
        expect(
            computeEffectiveUnreadSummary({
                isAlarmTable: true,
                canUseZeroQueryTotalCount: true,
                canUseZeroQueryPage0VisibleCount: false,
                canUseZeroQueryUnreadOnlyCount: false,
                rowCount: 42,
                unreadVisibleCount: 15,
                scopedUnreadReady: false,
                scopedUnreadSummary: {count: 0, capped: false},
            }),
        ).to.deep.equal({count: 42, capped: false});

        expect(
            computeEffectiveRowCount({
                countQueryError: true,
                effectiveUnreadOnly: false,
                loading: false,
                pageQueryError: false,
                page: 0,
                postWatermarkReadKeysSummary: {hasPostWatermarkKeys: false, totalEstimatedCount: 0},
                rowCount: 0,
                rowsLength: 15,
                scopedUnreadReady: false,
                scopedUnreadSummary: {count: 0, capped: false},
            }),
        ).to.equal(16);

        // OCR window bounds: Page 0 has null endIso; Page 1+ has bounded upper endIso
        const row = makeEvent(50, "obs-50", "Lane1", "Port Alpha", "Gamma", "2026-12-05T10:12:00.000Z");
        expect(computeOcrWindowStartIso(true, [row], cutoff)).to.equal("2026-12-05T10:00:00.000Z");
        expect(computeOcrWindowEndIso(true, 0, [row])).to.equal(null);
        expect(computeOcrWindowEndIso(true, 1, [row])).to.equal("2026-12-05T10:30:00.000Z");
    });
});
