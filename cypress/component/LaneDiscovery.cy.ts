import {discoverLanesIncrementally} from "../../src/lib/data/oscar/LaneDiscovery";
import {sameLaneMapSnapshot} from "../../src/app/contexts/DataSourceContext";
import {Node} from "../../src/lib/data/osh/Node";

function laneEntry(node: any) {
    return {
        parentNode: node,
        laneName: "lane1",
        setLaneName(name: string) {
            this.laneName = name;
        },
        addDefaultConSysApis: cy.stub(),
    } as any;
}

describe("incremental lane discovery", () => {
    it("publishes a healthy node before an unavailable node settles", async () => {
        let rejectUnavailable: (reason?: unknown) => void = () => {};
        const unavailableRequest = new Promise<Map<string, any>>((_, reject) => {
            rejectUnavailable = reject;
        });

        const healthyNode: any = {
            name: "Healthy Node",
            fetchLaneSystemsAndSubsystems: async () =>
                new Map([["lane1", laneEntry(healthyNode)]]),
            fetchDataStreams: cy.stub().resolves(),
            fetchLaneControlStreams: cy.stub().resolves(),
        };
        const unavailableNode: any = {
            name: "Unavailable Node",
            fetchLaneSystemsAndSubsystems: () => unavailableRequest,
            fetchDataStreams: cy.stub().resolves(),
            fetchLaneControlStreams: cy.stub().resolves(),
        };
        const snapshots: Map<string, any>[] = [];
        let discoverySettled = false;

        const discovery = discoverLanesIncrementally(
            [healthyNode, unavailableNode],
            (laneMap) => snapshots.push(laneMap),
        ).finally(() => {
            discoverySettled = true;
        });

        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(discoverySettled).to.equal(false);
        expect(snapshots).to.have.length(1);
        expect(snapshots[0].has("lane1")).to.equal(true);

        rejectUnavailable(new Error("node offline"));
        const result = await discovery;

        expect(result.laneMap.has("lane1")).to.equal(true);
        expect(result.failures).to.have.length(1);
        expect(result.failures[0].node).to.equal(unavailableNode);
    });

    it("loads a node's data and control metadata concurrently", async () => {
        let resolveData: () => void = () => {};
        let resolveControls: () => void = () => {};
        const dataRequest = new Promise<void>((resolve) => { resolveData = resolve; });
        const controlRequest = new Promise<void>((resolve) => { resolveControls = resolve; });
        const node: any = {
            name: "Local Node",
            fetchLaneSystemsAndSubsystems: cy.stub(),
            fetchDataStreams: cy.stub().returns(dataRequest),
            fetchLaneControlStreams: cy.stub().returns(controlRequest),
        };
        node.fetchLaneSystemsAndSubsystems.resolves(
            new Map([["lane1", laneEntry(node)]]));

        const discovery = discoverLanesIncrementally([node], () => {}, "north-gate");
        await new Promise((resolve) => setTimeout(resolve, 0));

        expect(node.fetchLaneSystemsAndSubsystems).to.have.been.calledWith("north-gate");
        expect(node.fetchDataStreams).to.have.been.calledOnce;
        expect(node.fetchLaneControlStreams).to.have.been.calledOnce;

        resolveData();
        resolveControls();
        await discovery;
    });

    it("does not issue unfiltered stream queries when a view has no lanes", async () => {
        const node: any = {
            name: "Local Node",
            fetchLaneSystemsAndSubsystems: cy.stub().resolves(new Map()),
            fetchDataStreams: cy.stub().resolves(),
            fetchLaneControlStreams: cy.stub().resolves(),
        };

        const result = await discoverLanesIncrementally([node], () => {}, "unknown-view");

        expect(result.laneMap.size).to.equal(0);
        expect(node.fetchDataStreams).not.to.have.been.called;
        expect(node.fetchLaneControlStreams).not.to.have.been.called;
    });

    it("detects identical lane map snapshots by key and entry reference", () => {
        const entryA = {laneName: "lane1"};
        const entryB = {laneName: "lane2"};
        const first = new Map([["lane1", entryA], ["lane2", entryB]]);
        const cloned = new Map(first);
        const replaced = new Map([["lane1", entryA], ["lane2", {laneName: "lane2"}]]);

        expect(sameLaneMapSnapshot(null, first)).to.equal(false);
        expect(sameLaneMapSnapshot(null, new Map())).to.equal(false);
        expect(sameLaneMapSnapshot(first, cloned)).to.equal(true);
        expect(sameLaneMapSnapshot(first, replaced)).to.equal(false);
        expect(sameLaneMapSnapshot(first, new Map([["lane1", entryA]]))).to.equal(false);
    });

    it("marks lanes absent from activeLaneUids as retired while preserving their historical datastreams", () => {
        const node = new Node({
            id: "node-retire-test",
            name: "Local",
            address: "localhost",
            port: 8443,
            authenticationMode: "session",
        });
        const activeSys = {
            id: "sys-1",
            properties: {
                uid: "urn:osh:system:lane:active-01",
                name: "Active Lane 1",
            },
        };
        const retiredSys = {
            id: "sys-2",
            properties: {
                uid: "urn:osh:system:lane:retired-99",
                name: "Retired Lane 99",
            },
        };
        const retiredDs = {
            id: "ds-retired-occ",
            "system@id": "sys-2",
            name: "Occupancy",
        };

        const mapWithActive = node.hydrateLaneDiscoverySnapshot({
            systems: [activeSys, retiredSys],
            datastreams: [retiredDs],
            controlStreams: [],
            activeLaneUids: ["urn:osh:system:lane:active-01"],
        });

        expect(mapWithActive.get("Active Lane 1")?.isRetired).to.equal(false);
        expect(mapWithActive.get("Retired Lane 99")?.isRetired).to.equal(true);
        expect(mapWithActive.get("Retired Lane 99")?.datastreams.length).to.equal(1);

        // Graceful pre-4.5.5 peer fallback (activeLaneUids: null -> none marked retired)
        const legacyMap = node.hydrateLaneDiscoverySnapshot({
            systems: [activeSys, retiredSys],
            datastreams: [retiredDs],
            controlStreams: [],
            activeLaneUids: null,
        });
        expect(legacyMap.get("Active Lane 1")?.isRetired).to.equal(false);
        expect(legacyMap.get("Retired Lane 99")?.isRetired).to.equal(false);
    });
});
