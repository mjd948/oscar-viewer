/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import React, {useRef, useState} from "react";
import {useEventTableBulkActions} from "../../src/app/_components/event-table/useEventTableBulkActions";
import {NotificationService} from "../../src/app/_components/notifications/NotificationService";
import {eventLogEphemeralTransform} from "../../src/lib/state/Store";
import {createEventFilterGroup} from "../../src/lib/data/oscar/EventFilter";
import type {EventTableData} from "../../src/lib/data/oscar/TableHelpers";

function makeAlarm(id: number, laneId: string, endTime: string): EventTableData {
    return {
        id,
        laneId,
        occupancyCount: String(id),
        occupancyObsId: `obs-${id}`,
        dataStreamId: `ds-${laneId}`,
        startTime: endTime,
        endTime,
        status: "Gamma",
        adjudicatedIds: [],
        parentNode: "Local Node",
    } as unknown as EventTableData;
}

describe("v4.6.8 24/7 browser memory stability guardrails", () => {
    it("keeps useEventTableBulkActions callbacks mount-stable across alternating rows and isRowUnread updates", () => {
        const snapshots: Array<ReturnType<typeof useEventTableBulkActions>> = [];
        const acknowledgeLanesSpy = cy.stub();
        const laneMap = new Map<string, any>([
            ["Lane 1", {laneName: "Lane 1", parentNode: {id: "node-1", name: "Local Node"}}],
        ]);

        function Harness({
            initialRows,
        }: {
            initialRows: EventTableData[];
        }) {
            const [step, setStep] = useState(1);
            const [rows, setRowsState] = useState<EventTableData[]>(initialRows);
            const [unreadThreshold, setUnreadThreshold] = useState(0);
            const isRowUnread = (row: EventTableData) => row.id >= unreadThreshold;
            const allFilteredCutoffRef = useRef<string | null>(null);
            const eventCacheRef = useRef(new Map<string, EventTableData>());
            const failedBulkRef = useRef<EventTableData[]>([]);
            const currentPageRef = useRef(0);
            const lastHandledAckNonceRef = useRef(0);

            const actions = useEventTableBulkActions({
                tableMode: "alarmtable",
                isAlarmTable: true,
                isUpSetMaskFiltered: false,
                isVehicleSearchMode: false,
                effectiveUnreadOnly: false,
                timeWindowPreset: "15d",
                filter: createEventFilterGroup(),
                stableLaneMap: laneMap,
                rows,
                upSetMatchedRows: [],
                vehicleFilteredRows: [],
                bulkQueryPlans: [],
                bulkNeutronQueryPlans: [],
                selectedKeys: new Set<string>(),
                setSelectedKeys: () => {},
                allFilteredSelected: false,
                setAllFilteredSelected: () => {},
                setAllFilteredTotal: () => {},
                setAllFilteredNeutronTotal: () => {},
                excludedKeys: new Set<string>(),
                setExcludedKeys: () => {},
                setPostSelectionKeys: () => {},
                allFilteredCutoffRef,
                eventCacheRef,
                failedBulkRef,
                currentPageRef,
                dashboardAcknowledgeNonce: 0,
                lastHandledAckNonceRef,
                effectiveUnreadSummary: {count: rows.length, capped: false},
                postWatermarkReadKeysSummary: {hasPostWatermarkKeys: false, totalEstimatedCount: 0},
                isRowUnread,
                resolveEventNodeId: () => "node-1",
                markEventsRead: () => {},
                acknowledgeLanes: acknowledgeLanesSpy,
                advanceSnapshotCutoff: () => "2027-01-01T00:00:00.000Z",
                cacheEventBounded: () => {},
                clearSelection: () => {},
                fetchPlanCount: async () => 0,
                fetchPlanRows: async () => [],
                refreshCounts: async () => {},
                fetchPage: async () => {},
                setRows: () => {},
                setRowCount: () => {},
                setLoading: () => {},
                setScopedUnreadSummary: () => {},
                setScopedUnreadReady: () => {},
                setUnreadReconcileEpoch: () => {},
                setAckStatusMessage: () => {},
                setBulkSelectionError: () => {},
                onRefreshVehicleSearchAfterBulk: () => {},
                applyBulkAdjudicationToUpSet: () => {},
                t: (key) => key,
            });
            snapshots.push(actions);
            return (
                <div>
                    <span data-testid="step">{step}</span>
                    <button
                        type="button"
                        data-testid="step-btn"
                        onClick={() => {
                            const next = step + 1;
                            setStep(next);
                            if (next % 2 === 0) {
                                setRowsState([makeAlarm(next, "Lane 1", `2027-01-01T00:${String(next).padStart(2, "0")}:00.000Z`)]);
                            } else {
                                setUnreadThreshold(next);
                            }
                        }}
                    >
                        Step
                    </button>
                </div>
            );
        }

        cy.mount(<Harness initialRows={[makeAlarm(1, "Lane 1", "2027-01-01T00:01:00.000Z")]} />);
        // Trigger 40 alternating in-place re-renders (live-alarm rows vs. read-state isRowUnread).
        for (let i = 0; i < 40; i += 1) {
            cy.get('[data-testid="step-btn"]').click();
        }
        cy.get('[data-testid="step"]').should("have.text", "41");

        cy.then(async () => {
            expect(snapshots.length).to.be.at.least(41);
            const first = snapshots[0];
            const last = snapshots[snapshots.length - 1];
            // Every returned callback remains strictly referentially identical so V8 cannot
            // link alternating render Contexts into an unbounded closure chain.
            expect(last.enumerateAllFiltered).to.equal(first.enumerateAllFiltered);
            expect(last.acknowledgeAllScopedAlarms).to.equal(first.acknowledgeAllScopedAlarms);
            expect(last.acknowledgeSelectedAlarms).to.equal(first.acknowledgeSelectedAlarms);
            expect(last.selectAllFilteredAlarms).to.equal(first.selectAllFilteredAlarms);
            expect(last.handleBulkSubmit).to.equal(first.handleBulkSubmit);

            // Executing the mount-stable callback still observes the latest rendered rows.
            await first.acknowledgeAllScopedAlarms();
            expect(acknowledgeLanesSpy).to.have.been.calledOnce;
            const targets = acknowledgeLanesSpy.firstCall.args[0];
            expect(targets).to.have.length(1);
            expect(targets[0].acknowledgedThroughMs).to.be.at.least(Date.parse("2027-01-01T00:40:00.000Z"));
        });
    });

    it("caps active alarm Service Worker notifications at 25 and logs permission denial once", () => {
        const closedTags: string[] = [];
        const existingNotifs = [
            {tag: "system-update-ready", timestamp: 1, close: () => closedTags.push("system-update-ready")},
            ...Array.from({length: 28}, (_, i) => ({
                tag: `alarm-notification-node-${i}`,
                timestamp: 1000 + i,
                close: () => closedTags.push(`alarm-notification-node-${i}`),
            })),
        ];
        const showNotificationSpy = cy.stub().resolves();
        const registration = {
            getNotifications: cy.stub().resolves(existingNotifs),
            showNotification: showNotificationSpy,
        } as unknown as ServiceWorkerRegistration;

        const service = new NotificationService();
        cy.stub(service, "requestPermission").resolves("granted");

        cy.wrap(service.init(registration))
            .then(() =>
                service.showNotification({
                    title: "Gamma Alarm",
                    body: "Lane 1",
                    tag: "alarm-notification-node-999",
                }),
            )
            .then(() => {
                // 28 existing + 1 incoming -> closes the 4 oldest alarm notifications (0..3), leaving 25 total.
                expect(closedTags).to.deep.equal([
                    "alarm-notification-node-0",
                    "alarm-notification-node-1",
                    "alarm-notification-node-2",
                    "alarm-notification-node-3",
                ]);
                expect(showNotificationSpy).to.have.been.calledOnce;
            });

        const deniedService = new NotificationService();
        cy.stub(deniedService, "requestPermission").resolves("denied");
        const warnSpy = cy.stub(console, "warn");
        const errorSpy = cy.stub(console, "error");

        cy.wrap(deniedService.init(registration))
            .then(async () => {
                for (let i = 0; i < 5; i += 1) {
                    await deniedService.showNotification({
                        title: "Gamma Alarm",
                        body: `Lane ${i}`,
                        tag: `alarm-notification-denied-${i}`,
                    });
                }
            })
            .then(() => {
                expect(warnSpy.withArgs("[PWA] Notification permissions not granted")).to.have.been.calledOnce;
                expect(errorSpy.withArgs("[PWA] Notification permissions not granted")).to.not.have.been.called;
            });
    });

    it("strips ephemeral live alarm keys from redux-persist localStorage writes", () => {
        const transformed = eventLogEphemeralTransform.in(
            {
                selectedEvent: null,
                adjudicatedEventId: 77,
                triggerAlarm: true,
                activeLiveAlarms: {
                    Lane1: {
                        laneName: "Lane1",
                        alarmType: "Gamma",
                        detectedAt: 1,
                        lastSeenAlarmAt: 2,
                        clearedAt: null,
                    },
                },
                recentAlarmBannerEvents: {"obs-1": {id: "obs-1"} as any},
                dashboardUnreadAlarmCount: 12,
                dashboardUnreadCountCapped: true,
                dashboardAcknowledgeNonce: 4,
                dashboardUnreadOnly: true,
            } as any,
            "eventLogSlice",
            {} as any,
        );

        expect(transformed).to.deep.equal({
            selectedEvent: null,
            adjudicatedEventId: 77,
        });
    });
});
