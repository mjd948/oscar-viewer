import React from "react";
import {useAdjudicationSync, broadcastLocalAdjudication} from "@/app/_components/event-table/useAdjudicationSync";
import eventDataReducer, {
    attachLiveAlarmEvent,
    dismissAlarmBannerEvent,
} from "@/lib/state/EventDataSlice";
import {parseRetainedEventMedia, RETAINED_FRAME_POSITIONS} from "@/lib/media/RetainedMedia";
import type {INode} from "@/lib/data/osh/Node";

function SyncHarness({
    nodes,
    fetchImpl,
    onIds,
    onReconcile,
    pollIntervalMs = 1_000,
}: {
    nodes: INode[];
    fetchImpl?: typeof fetch;
    onIds: (ids: string[]) => void;
    onReconcile: () => void;
    pollIntervalMs?: number;
}) {
    useAdjudicationSync({
        enabled: true,
        nodes,
        fetchImpl,
        pollIntervalMs,
        onAdjudicationsReceived: (ids) => onIds(Array.from(ids)),
        onFullReconcileNeeded: onReconcile,
    });
    return <div data-testid="sync-harness-mounted">ready</div>;
}

describe("OSCAR 4.5.11 Live Multi-Operator Adjudication Sync & Media Hold Resilience", () => {
    it("polls adjudication-events revision log, emits adjudicated obs IDs, and stops cleanly on 404 peers", () => {
        const receivedIds: string[][] = [];
        let reconcileCount = 0;
        let callIndex = 0;

        const fakeNode = {
            id: "node-1",
            name: "Local Node",
            address: "localhost",
            port: 8443,
            oshPathRoot: "/sensorhub",
            csAPIEndpoint: "/api",
            getDiagnosticsEndpoint: () => "https://localhost:8443/sensorhub/oscar/diagnostics",
            getBasicAuthHeader: () => ({Authorization: "Basic dGVzdDp0ZXN0"}),
        } as unknown as INode;

        const mockFetch = ((url: string) => {
            callIndex++;
            if (callIndex === 1) {
                expect(url).to.include("/sensorhub/oscar/diagnostics/adjudication-events?since=-1");
                return Promise.resolve(new Response(JSON.stringify({
                    revision: 5,
                    reset: false,
                    events: [],
                }), {status: 200, headers: {"Content-Type": "application/json"}}));
            }
            if (callIndex === 2) {
                expect(url).to.include("/sensorhub/oscar/diagnostics/adjudication-events?since=5");
                return Promise.resolve(new Response(JSON.stringify({
                    revision: 7,
                    reset: false,
                    events: [
                        {
                            revision: 6,
                            occupancyObsId: "obs-remote-1",
                            laneUid: "urn:osh:sensor:rpm:lane1",
                            laneName: "Lane1",
                            adjudicationCode: 1,
                            adjudicatedAt: "2026-12-16T15:00:00Z",
                        },
                        {
                            revision: 7,
                            occupancyObsId: "obs-eml-2",
                            laneUid: "urn:osh:sensor:rpm:lane2",
                            laneName: "Lane2",
                            adjudicationCode: 9999,
                            adjudicatedAt: "2026-12-16T15:00:01Z",
                        },
                    ],
                }), {status: 200, headers: {"Content-Type": "application/json"}}));
            }
            return Promise.resolve(new Response("", {status: 404}));
        }) as unknown as typeof fetch;

        cy.mount(
            <SyncHarness
                nodes={[fakeNode]}
                fetchImpl={mockFetch}
                pollIntervalMs={1_000}
                onIds={(ids) => receivedIds.push(ids)}
                onReconcile={() => { reconcileCount++; }}
            />,
        );

        cy.get('[data-testid="sync-harness-mounted"]').should("exist");
        cy.wrap(null).should(() => {
            expect(receivedIds.length).to.be.greaterThan(0);
            expect(receivedIds[0]).to.deep.equal(["obs-remote-1", "obs-eml-2"]);
            expect(reconcileCount).to.be.greaterThan(0);
        });
    });

    it("propagates same-origin cross-tab adjudication broadcasts immediately via BroadcastChannel", () => {
        const receivedIds: string[][] = [];
        let reconcileCount = 0;

        cy.mount(
            <SyncHarness
                nodes={[]}
                onIds={(ids) => receivedIds.push(ids)}
                onReconcile={() => { reconcileCount++; }}
            />,
        );

        cy.get('[data-testid="sync-harness-mounted"]').then(() => {
            broadcastLocalAdjudication("obs-cross-tab-42");
        });

        cy.wrap(null).should(() => {
            expect(receivedIds.flat()).to.include("obs-cross-tab-42");
            expect(reconcileCount).to.be.greaterThan(0);
        });
    });

    it("dismissAlarmBannerEvent clears pills matched by occupancyObsId as well as pill id", () => {
        const initial = eventDataReducer(undefined, {type: "@@INIT"});
        const withAlarm = eventDataReducer(initial, attachLiveAlarmEvent({
            laneName: "Lane1",
            channel: "gamma",
            eventId: null,
            eventData: {occupancyObsId: "obs-gamma-777", id: 101} as any,
            nodeId: "node-1",
            timestamp: Date.now(),
        }));
        expect(Object.keys(withAlarm.recentAlarmBannerEvents)).to.have.length(1);

        const afterDismiss = eventDataReducer(withAlarm, dismissAlarmBannerEvent("obs-gamma-777"));
        expect(Object.keys(afterDismiss.recentAlarmBannerEvents)).to.have.length(0);
    });

    it("normalizes legacy retained-media manifests with hold.active=true and hold.placedAt=null to createdAt", () => {
        const sha = "a".repeat(64);
        const eventId = "0jnqr6sg3s";
        const basePath = `media/${eventId}/cam01`;
        const positions = RETAINED_FRAME_POSITIONS;
        const manifestAssets = positions.map((position, idx) => ({
            position,
            contentType: "image/jpeg",
            sha256: sha,
            bytes: 1024 + idx,
            width: 640,
            height: 360,
            sourceFrameOrdinal: idx,
            sourcePts: idx * 1_000_000,
            sourcePtsSeconds: idx,
            state: "PUBLISHED",
        }));

        const parsed = parseRetainedEventMedia({
            schemaVersion: 1,
            eventId,
            mediaSets: [
                {
                    manifestPath: `${basePath}/manifest.json`,
                    manifest: {
                        schemaVersion: 1,
                        mediaSetId: "legacy-hold-set",
                        eventId,
                        laneUid: "urn:osh:sensor:rpm:lane1",
                        cameraUid: "urn:osh:sensor:cam:lane1-0",
                        createdAt: "2019-06-15T12:00:00Z",
                        jpegQuality: 85,
                        lifecycleState: "HELD",
                        hold: {
                            active: true,
                            reason: "Active evidentiary retention hold",
                            placedAt: null,
                        },
                        source: {
                            objectKey: "2019/06/legacy.mp4",
                            sha256: sha,
                            bytes: 50_000,
                            codec: "h264",
                            durationMicros: 5_000_000,
                            rollbackDeleteAfter: "2019-06-22T12:00:00Z",
                            state: "DELETED",
                        },
                        assets: manifestAssets,
                    },
                    assets: manifestAssets.map((asset, idx) => ({
                        path: `${basePath}/frame-0${idx + 1}.jpg`,
                        asset,
                    })),
                },
            ],
        }, eventId);

        expect(parsed.mediaSets).to.have.length(1);
        expect(parsed.mediaSets[0].manifest.hold.active).to.equal(true);
        expect(parsed.mediaSets[0].manifest.hold.placedAt).to.equal("2019-06-15T12:00:00Z");
    });

    it("relays remote-adjudicated BroadcastChannel messages to background tabs in the same origin", () => {
        const receivedIds: string[][] = [];
        let reconcileCount = 0;
        const stubFetch = (() =>
            Promise.resolve(
                new Response(JSON.stringify({revision: 1, reset: false, events: []}), {
                    status: 200,
                    headers: {"Content-Type": "application/json"},
                }),
            )) as unknown as typeof fetch;

        cy.mount(
            <SyncHarness
                nodes={[]}
                onIds={(ids) => receivedIds.push(ids)}
                onReconcile={() => {
                    reconcileCount += 1;
                }}
                fetchImpl={stubFetch}
            />,
        );

        cy.get('[data-testid="sync-harness-mounted"]').should("be.visible").then(() => {
            const ch = new BroadcastChannel("oscar-adjudication-sync");
            ch.postMessage({type: "remote-adjudicated", occupancyObsIds: ["obs-relay-99", "obs-relay-100"]});
            ch.close();
        });

        cy.wrap(null).should(() => {
            expect(receivedIds.flat()).to.include("obs-relay-99");
            expect(receivedIds.flat()).to.include("obs-relay-100");
            expect(reconcileCount).to.be.greaterThan(0);
        });
    });
});
