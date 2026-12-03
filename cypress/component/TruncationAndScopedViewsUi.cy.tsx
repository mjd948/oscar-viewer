import React, {useRef} from "react";
import {configureStore} from "@reduxjs/toolkit";
import {Provider} from "react-redux";
import DailyFileTable, {buildDailyFileCsvFilename} from "../../src/app/_components/event-preview/DailyFileTable";
import SavedQueriesPopover from "../../src/app/_components/event-table/SavedQueriesPopover";
import ChartTimeHighlight from "../../src/app/_components/event-preview/ChartTimeHighlight";
import BulkAdjudicationDialog from "../../src/app/_components/event-table/BulkAdjudicationDialog";
import AlarmStatsWidget from "../../src/app/_components/widgets/AlarmStatsWidget";
import ReportGeneratorView, {
    MAX_FEDERATED_REPORT_PASSES,
    MAX_INLINE_PREVIEW_BYTES,
    parseJsonPreview,
    readBoundedPreviewText,
} from "../../src/app/_components/reportgen/Report";
import {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import {buildBoundedResultTimeRange} from "../../src/lib/data/oscar/adjudication/fetchVehicleOcrWindow";
import {createEventFilterGroup} from "../../src/lib/data/oscar/EventFilter";
import {MAX_SAVED_EVENT_QUERIES, SavedEventQueryBookmark} from "../../src/lib/data/oscar/SavedEventQueries";
import {AlarmStatsRegistry} from "../../src/lib/data/oscar/stats/AlarmStatsRegistry";
import {OBS_CAP} from "../../src/lib/data/oscar/stats/alarmStatsTypes";
import {VEHICLE_INCIDENT_REPORT_TIMEOUT_MS} from "../../src/lib/data/oscar/VehicleSearch";
import {OCCUPANCY_PILLAR_DEF, REPORT_DEF} from "../../src/lib/data/Constants";
import OSHReducer from "../../src/lib/state/OSHSlice";
import OSCARLaneReducer from "../../src/lib/state/OSCARLaneSlice";

function MockDataSourceWrapper({
    laneMap,
    children,
}: {
    laneMap: Map<string, any>;
    children: React.ReactNode;
}) {
    const laneMapRef = useRef(laneMap);
    laneMapRef.current = laneMap;
    return (
        <DataSourceContext.Provider
            value={{
                laneMapRef,
                laneMapReady: true,
                readyLaneNames: new Set(laneMap.keys()),
                activeViewKey: null,
                viewError: null,
                availableViews: [],
                totalCatalogLaneCount: laneMap.size,
                setActiveView: () => {},
                scopedHref: (p: string) => p,
                currentSession: null,
                refreshSession: async () => {},
            }}
        >
            {children}
        </DataSourceContext.Provider>
    );
}

describe("truncation indicators and bounded query windows", () => {
    beforeEach(() => {
        localStorage.setItem("language", "en");
    });

    it("bounds historical Vehicle OCR page lookups while keeping page 0 open-ended", () => {
        expect(buildBoundedResultTimeRange("2026-11-01T00:00:00.000Z", null))
            .to.equal("2026-11-01T00:00:00.000Z/..");
        expect(buildBoundedResultTimeRange("2026-11-01T00:00:00.000Z", "2026-11-01T12:00:00.000Z"))
            .to.equal("2026-11-01T00:00:00.000Z/2026-11-01T12:00:00.000Z");
    });

    it("displays a status notice in DailyFileTable only when daily-file messages are truncated", () => {
        const fakeNode: any = {
            id: "node-1",
            address: "oscar.local",
            port: 443,
            oshPathRoot: "/sensorhub",
            getBasicAuthHeader: () => ({}),
        };
        const laneMap = new Map<string, any>([
            [
                "Lane 1",
                {
                    parentNode: fakeNode,
                    laneSystem: {properties: {properties: {uid: "urn:osh:system:lane:lane1"}}},
                    datastreams: [],
                },
            ],
        ]);
        const sampleEvent: any = {
            id: 1,
            laneId: "Lane 1",
            startTime: "2026-11-18T10:00:00.000Z",
            endTime: "2026-11-18T10:10:00.000Z",
        };

        const truncatedFetch: any = async () =>
            new Response(
                JSON.stringify({
                    schemaVersion: 1,
                    laneUid: "urn:osh:system:lane:lane1",
                    startTime: sampleEvent.startTime,
                    endTime: sampleEvent.endTime,
                    truncated: true,
                    items: [{timestamp: "2026-11-18T10:00:01.000Z", message: "GX,100"}],
                }),
                {status: 200, headers: {"Content-Type": "application/json"}},
            );

        cy.mount(
            <LanguageProvider>
                <MockDataSourceWrapper laneMap={laneMap}>
                    <DailyFileTable event={sampleEvent} fetchImpl={truncatedFetch} />
                </MockDataSourceWrapper>
            </LanguageProvider>,
        );
        cy.get('[data-testid="daily-file-truncated-notice"]')
            .should("be.visible")
            .and("have.attr", "role", "status")
            .and("contain.text", "1,000");
        cy.get('[data-testid="daily-file-download-btn"]')
            .should("have.attr", "aria-label")
            .and("contain", "truncated")
            .and("contain", "1,000");
        expect(buildDailyFileCsvFilename(sampleEvent.startTime, sampleEvent.endTime, true))
            .to.equal(`exported_dailyfile_${sampleEvent.startTime}_${sampleEvent.endTime}_truncated.csv`);
        expect(buildDailyFileCsvFilename(sampleEvent.startTime, sampleEvent.endTime, false))
            .to.equal(`exported_dailyfile_${sampleEvent.startTime}_${sampleEvent.endTime}.csv`);

        // Verify clicking download emits the _truncated.csv filename when truncated
        cy.document().then((doc) => {
            const downloadedNames: string[] = [];
            const origCreate = doc.createElement.bind(doc);
            cy.stub(doc, "createElement").callsFake((tag: string) => {
                const el = origCreate(tag);
                if (tag.toLowerCase() === "a") {
                    cy.stub(el, "click").callsFake(() => {
                        downloadedNames.push(el.getAttribute("download") || "");
                    });
                }
                return el;
            });
            cy.get('[data-testid="daily-file-download-btn"]').click().then(() => {
                expect(downloadedNames).to.deep.equal([
                    `exported_dailyfile_${sampleEvent.startTime}_${sampleEvent.endTime}_truncated.csv`,
                ]);
            });
        });

        const completeFetch: any = async () =>
            new Response(
                JSON.stringify({
                    schemaVersion: 1,
                    laneUid: "urn:osh:system:lane:lane1",
                    startTime: sampleEvent.startTime,
                    endTime: sampleEvent.endTime,
                    truncated: false,
                    items: [{timestamp: "2026-11-18T10:00:01.000Z", message: "GX,100"}],
                }),
                {status: 200, headers: {"Content-Type": "application/json"}},
            );

        cy.mount(
            <LanguageProvider>
                <MockDataSourceWrapper laneMap={laneMap}>
                    <DailyFileTable event={{...sampleEvent, id: 2}} fetchImpl={completeFetch} />
                </MockDataSourceWrapper>
            </LanguageProvider>,
        );
        cy.contains("GX,100").should("exist");
        cy.get('[data-testid="daily-file-truncated-notice"]').should("not.exist");
        cy.get('[data-testid="daily-file-download-btn"]')
            .should("have.attr", "aria-label")
            .and("not.contain", "truncated");
    });

    it("displays bookmark count and oldest-replacement notice at 25/25 saved queries", () => {
        const fullBookmarks: SavedEventQueryBookmark[] = Array.from(
            {length: MAX_SAVED_EVENT_QUERIES},
            (_, idx) => ({
                id: `bm-${idx + 1}`,
                name: `Saved Query ${idx + 1}`,
                createdAt: "2026-11-18T00:00:00.000Z",
                criteria: {filter: createEventFilterGroup(), vehicleSearch: null},
            }),
        );
        const anchor = document.createElement("button");
        document.body.appendChild(anchor);

        cy.mount(
            <LanguageProvider>
                <SavedQueriesPopover
                    anchorEl={anchor}
                    hasActiveQuery={true}
                    defaultBookmarkName="New Query"
                    bookmarks={fullBookmarks}
                    onClose={() => {}}
                    onApplyBookmark={() => {}}
                    onSaveBookmark={() => {}}
                    onDeleteBookmark={() => {}}
                />
            </LanguageProvider>,
        );
        cy.get('[data-testid="saved-queries-count-badge"]').should("contain.text", "(25/25)");
        cy.get('[data-testid="saved-queries-cap-note"]')
            .should("be.visible")
            .and("contain.text", "25/25");
    });

    it("warns when an extended occupancy exceeds the 1,500-sample event chart buffer", () => {
        const shortEvent: any = {
            id: 10,
            laneId: "Lane 1",
            occupancyCount: "10",
            startTime: "2026-11-18T12:00:00.000Z",
            endTime: "2026-11-18T12:00:15.000Z",
            status: "Gamma",
        };
        const extendedEvent: any = {
            ...shortEvent,
            id: 11,
            endTime: "2026-11-18T12:10:00.000Z",
        };

        cy.mount(
            <LanguageProvider>
                <ChartTimeHighlight
                    modeType="preview"
                    datasources={{gamma: null as any, neutron: null as any, threshold: null as any}}
                    eventData={shortEvent}
                    latestGB={100}
                    currentTime={null}
                />
            </LanguageProvider>,
        );
        cy.get('[data-testid="event-chart-sample-cap-notice"]').should("not.exist");

        cy.mount(
            <LanguageProvider>
                <ChartTimeHighlight
                    modeType="preview"
                    datasources={{gamma: null as any, neutron: null as any, threshold: null as any}}
                    eventData={extendedEvent}
                    latestGB={100}
                    currentTime={null}
                />
            </LanguageProvider>,
        );
        cy.get('[data-testid="event-chart-sample-cap-notice"]')
            .should("be.visible")
            .and("contain.text", "1,500");
    });

    it("caps inline report preview reads at 10 MiB via Content-Length and streaming byte guard", () => {
        expect(MAX_INLINE_PREVIEW_BYTES).to.equal(10 * 1024 * 1024);

        cy.then(async () => {
            const smallResp = new Response("a,b\n1,2\n", {
                status: 200,
                headers: {"Content-Type": "text/csv", "Content-Length": "8"},
            });
            const smallResult = await readBoundedPreviewText(smallResp, 64);
            expect(smallResult.exceeded).to.equal(false);
            if (!smallResult.exceeded) {
                expect(smallResult.text).to.equal("a,b\n1,2\n");
            }

            let cancelledHeaderStream = false;
            const oversizedHeaderResp = new Response(
                new ReadableStream({
                    pull(controller) {
                        controller.enqueue(new Uint8Array(1024));
                    },
                    cancel() {
                        cancelledHeaderStream = true;
                    },
                }),
                {
                    status: 200,
                    headers: {"Content-Length": String(MAX_INLINE_PREVIEW_BYTES + 1)},
                },
            );
            const headerResult = await readBoundedPreviewText(oversizedHeaderResp, MAX_INLINE_PREVIEW_BYTES);
            expect(headerResult.exceeded).to.equal(true);
            expect(cancelledHeaderStream).to.equal(true);

            let cancelledChunkedStream = false;
            let pulledChunks = 0;
            const oversizedChunkedResp = new Response(
                new ReadableStream({
                    pull(controller) {
                        pulledChunks += 1;
                        controller.enqueue(new Uint8Array(40));
                    },
                    cancel() {
                        cancelledChunkedStream = true;
                    },
                }),
                {status: 200},
            );
            const chunkedResult = await readBoundedPreviewText(oversizedChunkedResp, 64);
            expect(chunkedResult.exceeded).to.equal(true);
            expect(cancelledChunkedStream).to.equal(true);
            expect(pulledChunks).to.equal(2);
        });
    });

    it("surfaces federated truncation on PDF/XLSX/JSON, backend truncation on JSON preview, Extended Occupancy SOH column, pre-slices federated passes, and uses 300s vehicle report deadline", () => {
        expect(VEHICLE_INCIDENT_REPORT_TIMEOUT_MS).to.equal(300_000);

        // 1) Verify parseJsonPreview Extended Occupancy SOH column matches CSV/XLSX/PDF
        const sohPreview = parseJsonPreview(JSON.stringify({
            reportType: "EVENT",
            eventType: "SOH",
            records: [
                {
                    dateUtc: "2026-11-18",
                    gammaHighFault: 2,
                    gammaLowFault: 1,
                    neutronHighFault: 3,
                    extendedOccupancyFault: 7,
                    tamper: 4,
                    totalSohEvents: 17,
                },
            ],
        }));
        expect(sohPreview.headers).to.deep.equal([
            "Date (UTC)",
            "Gamma High",
            "Gamma Low",
            "Neutron High",
            "Extended Occupancy",
            "Tamper",
            "Total SOH Events",
        ]);
        expect(sohPreview.rows[0]).to.deep.equal(["2026-11-18", "2", "1", "3", "7", "4", "17"]);

        // 2) Verify parseJsonPreview extracts backendTruncated & backendTotalMatched
        const truncatedVehicleJson = parseJsonPreview(JSON.stringify({
            reportType: "VEHICLE_INCIDENT",
            truncated: true,
            totalMatched: 1250,
            passes: [
                {
                    nodeId: "node-1",
                    nodeName: "Primary Gate",
                    laneName: "Lane 1",
                    startTime: "2026-11-18T10:00:00Z",
                    vehicleId: "CSQU3054383",
                    alarmStatusLabel: "Gamma",
                    maxGammaCount: 1500,
                    maxNeutronCount: 1,
                    confirmedIsotopes: [],
                    adjudications: [],
                },
            ],
        }));
        expect(truncatedVehicleJson.backendTruncated).to.equal(true);
        expect(truncatedVehicleJson.backendTotalMatched).to.equal(1250);

        // 3) Mount ReportGeneratorView with 2 federated nodes where remote node returns 520 passes
        const primaryNode: any = {
            id: "node-primary",
            name: "Primary Gate",
            address: "198.51.100.10",
            port: 8282,
            isSecure: false,
            isDefaultNode: true,
            oshPathRoot: "/sensorhub",
            bucketsEndpoint: "/buckets",
            csAPIEndpoint: "/api",
            oscarServiceSystem: null,
            getConnectedSystemsEndpoint: () => "http://198.51.100.10:8282/sensorhub/api",
            getBasicAuthHeader: () => ({}),
            fetchOperationalViewCatalog: async () => ({
                options: [],
                lanes: [{uid: "urn:osh:lane1", name: "Lane 1"}],
            }),
            fetchNodeControlStreams: async () => [
                {
                    properties: {
                        id: "cs-report-1",
                        controlledProperties: [{definition: REPORT_DEF}],
                    },
                },
            ],
        };
        const remoteNode: any = {
            id: "node-remote",
            name: "Remote Gate",
            address: "198.51.100.20",
            port: 8282,
            isSecure: false,
            isDefaultNode: false,
            oshPathRoot: "/sensorhub",
            bucketsEndpoint: "/buckets",
            csAPIEndpoint: "/api",
            oscarServiceSystem: null,
            getConnectedSystemsEndpoint: () => "http://198.51.100.20:8282/sensorhub/api",
            getBasicAuthHeader: () => ({}),
            fetchOperationalViewCatalog: async () => ({options: [], lanes: []}),
            fetchNodeControlStreams: async () => [],
        };

        const totalRemotePasses = MAX_FEDERATED_REPORT_PASSES + 20;
        const remotePassesPayload = Array.from({length: totalRemotePasses}, (_, idx) => ({
            laneUid: "urn:osh:remote-lane",
            laneName: "Remote Lane",
            datastreamId: "ds-remote-1",
            occupancyObsId: `obs-remote-${idx + 1}`,
            occupancyCount: idx + 1,
            systemType: "Rapiscan RPM",
            startTime: new Date(Date.parse("2026-11-18T00:00:00.000Z") + idx * 1000).toISOString(),
            endTime: new Date(Date.parse("2026-11-18T00:00:05.000Z") + idx * 1000).toISOString(),
            samplingTime: new Date(Date.parse("2026-11-18T00:00:00.000Z") + idx * 1000).toISOString(),
            durationSeconds: 5,
            gammaAlarm: true,
            neutronAlarm: false,
            alarmCategoryCode: "",
            alarmStatusLabel: "Gamma",
            emlAutoReleased: false,
            maxGammaCount: 900,
            maxNeutronCount: 1,
            neutronBackground: 1,
            vehicleId: "CSQU3054383",
            normalizedVehicleId: "CSQU3054383",
            vehicleIdSource: "ocr",
            confirmedIsotopes: [],
            videoPaths: [],
            webIdAnalyses: [],
            adjudications: [],
        }));

        const postedReportBodies: any[] = [];
        cy.window().then((win) => {
            cy.stub(win, "fetch").callsFake(async (input: RequestInfo | URL, init?: RequestInit) => {
                const url = String(input);
                if (url.includes("/adjudication/vehicle-search")) {
                    return new Response(
                        JSON.stringify({
                            vehicleId: "CSQU3054383",
                            normalizedVehicleId: "CSQU3054383",
                            matchMode: "equals",
                            truncated: false,
                            passes: remotePassesPayload,
                        }),
                        {status: 200, headers: {"Content-Type": "application/json"}},
                    );
                }
                if (url.includes("/controlstreams/cs-report-1/commands") && (init?.method ?? "GET").toUpperCase() === "POST") {
                    const body = JSON.parse(String(init?.body ?? "{}"));
                    postedReportBodies.push(body);
                    const reportType = String(body?.parameters?.reportType ?? "");
                    const ext = reportType.endsWith("_XLSX")
                        ? "xlsx"
                        : reportType.endsWith("_JSON")
                            ? "json"
                            : "pdf";
                    return new Response(
                        JSON.stringify({
                            statusCode: "ACCEPTED",
                            results: [{data: {reportPath: `reports/vehicle-incident.${ext}`}}],
                        }),
                        {status: 200, headers: {"Content-Type": "application/json"}},
                    );
                }
                if (url.includes("reports/vehicle-incident.json")) {
                    return new Response(
                        JSON.stringify({
                            reportType: "VEHICLE_INCIDENT",
                            truncated: true,
                            totalMatched: 1250,
                            passes: remotePassesPayload.slice(0, 2),
                        }),
                        {status: 200, headers: {"Content-Type": "application/json"}},
                    );
                }
                return new Response("", {status: 200});
            });
        });

        const laneMap = new Map<string, any>([
            [
                "Lane 1",
                {
                    laneName: "Lane 1",
                    parentNode: primaryNode,
                    systems: [{properties: {id: "sys-1", uid: "urn:osh:lane1"}}],
                    datastreams: [],
                    controlStreams: [],
                    lookupSystemIdFromDataStreamId: () => "sys-1",
                },
            ],
            [
                "Remote Lane",
                {
                    laneName: "Remote Lane",
                    parentNode: remoteNode,
                    systems: [{properties: {id: "sys-2", uid: "urn:osh:remote-lane"}}],
                    datastreams: [],
                    controlStreams: [],
                    lookupSystemIdFromDataStreamId: () => "sys-2",
                },
            ],
        ]);

        const store = configureStore({
            reducer: {
                oshSlice: OSHReducer,
                laneSlice: OSCARLaneReducer,
            },
            preloadedState: {
                oshSlice: {nodes: [primaryNode, remoteNode], configNode: primaryNode} as any,
            },
            middleware: (getDefaultMiddleware) => getDefaultMiddleware({serializableCheck: false}),
        });

        cy.mount(
            <Provider store={store}>
                <LanguageProvider>
                    <MockDataSourceWrapper laneMap={laneMap}>
                        <ReportGeneratorView />
                    </MockDataSourceWrapper>
                </LanguageProvider>
            </Provider>,
        );

        // Select Primary Gate node
        cy.contains("label", "Node").parent().find(".MuiSelect-select").click();
        cy.get('[role="listbox"] li').contains("Primary Gate").click();

        // Select Vehicle Incident Report
        cy.contains("label", "Report Type").parent().find(".MuiSelect-select").click();
        cy.get('[role="listbox"] li').contains("Vehicle Incident").click();

        // Enter Vehicle ID & select Last 24 Hours
        cy.get('[data-testid="report-vehicle-id-input"]').type("CSQU3054383", {delay: 0});
        cy.contains("label", "Time Range").parent().find(".MuiSelect-select").click();
        cy.get('[role="listbox"] li').contains("Last 24").click();

        // Generate PDF (default format): verify pre-sliced to 500 newest passes AND alert visible on PDF!
        cy.contains("button", "Generate Report").click();
        cy.get('[data-testid="report-federated-truncated-notice"]')
            .should("be.visible")
            .and("contain.text", "500")
            .then(() => {
                expect(postedReportBodies).to.have.length(1);
                const spec = JSON.parse(postedReportBodies[0].parameters.laneUID);
                expect(spec.federatedPasses).to.have.length(MAX_FEDERATED_REPORT_PASSES);
                expect(spec.federatedPasses[0].occupancyObsId).to.equal("obs-remote-21");
                expect(spec.federatedPasses[MAX_FEDERATED_REPORT_PASSES - 1].occupancyObsId).to.equal(
                    `obs-remote-${totalRemotePasses}`,
                );
            });

        // Switch to XLSX format and verify federated truncation notice is ALSO visible on XLSX!
        cy.get('input[type="radio"][value="XLSX"]').check({force: true});
        cy.contains("button", "Generate Report").click();
        cy.get('[data-testid="report-federated-truncated-notice"]')
            .should("be.visible")
            .and("contain.text", "500");

        // Switch to JSON format and verify BOTH federated truncation & backend truncation notices!
        cy.get('input[type="radio"][value="JSON"]').check({force: true});
        cy.contains("button", "Generate Report").click();
        cy.get('[data-testid="report-federated-truncated-notice"]').should("be.visible");
        cy.get('[data-testid="report-backend-truncated-notice"]')
            .should("be.visible")
            .and("have.attr", "role", "status")
            .and("contain.text", "2")
            .and("contain.text", "1,250");
    });

    it("preserves AlarmStatsRegistry capped flag when a truncated cursor has oldestMs <= windowStartMs and shows effective/coerced window in AlarmStatsWidget", () => {
        AlarmStatsRegistry.evictAll();
        const nowMs = Date.now();
        const olderThanWindowIso = new Date(nowMs - 2 * 60 * 60 * 1000).toISOString(); // 2h ago (< 1h windowStartMs)

        // Build a datastream whose page fills OBS_CAP and still hasNext() === true with oldestMs <= windowStartMs
        const fakeBatch = Array.from({length: OBS_CAP}, (_, idx) => ({
            id: `occ-${idx + 1}`,
            properties: {
                phenomenonTime: idx === OBS_CAP - 1 ? olderThanWindowIso : new Date(nowMs - idx * 10).toISOString(),
                result: {
                    occupancyCount: idx + 1,
                    startTime: idx === OBS_CAP - 1 ? olderThanWindowIso : new Date(nowMs - idx * 10).toISOString(),
                    endTime: idx === OBS_CAP - 1 ? olderThanWindowIso : new Date(nowMs - idx * 10).toISOString(),
                    gammaAlarm: idx % 50 === 0,
                    neutronAlarm: false,
                },
            },
        }));

        const cappedLaneEntry: any = {
            laneName: "Lane 1",
            parentNode: {id: "node-1"},
            datastreams: [
                {
                    properties: {
                        id: "ds-occ-cap",
                        outputName: "occupancy",
                        observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                    },
                    searchObservations: async () => {
                        let pageCalls = 0;
                        return {
                            hasNext: () => true, // Remains truncated even after reaching OBS_CAP
                            nextPage: async () => {
                                pageCalls += 1;
                                return pageCalls === 1 ? fakeBatch : [];
                            },
                        };
                    },
                },
            ],
        };

        AlarmStatsRegistry.setLaneMap(new Map([["Lane 1", cappedLaneEntry]]), "test-cap");
        let latestSnapshot: any = null;
        AlarmStatsRegistry.acquire(
            "cap-check",
            {
                lanes: ["Lane 1"],
                window: "1h",
                bucket: "auto",
                needAdjudication: false,
                liveAppend: false,
                refreshSec: 0,
                seedMode: "observations",
            },
            (snap) => {
                latestSnapshot = snap;
            },
        );

        cy.wrap(null)
            .should(() => {
                expect(latestSnapshot).to.not.equal(null);
                expect(latestSnapshot.loading).to.equal(false);
                // 1 boundary observation older than windowStartMs is pruned by pruneBuckets,
                // leaving OBS_CAP - 1 in-window observations while capped MUST stay true!
                expect(latestSnapshot.fetchedCount).to.equal(OBS_CAP - 1);
                expect(latestSnapshot.capped).to.equal(true);
            })
            .then(() => {
                AlarmStatsRegistry.release("cap-check");
                AlarmStatsRegistry.evictAll();
            });

        // Verify AlarmStatsWidget displays effective window and coerced chip when 30d is coerced to 7d
        const simpleLaneEntry: any = {
            laneName: "Lane 1",
            parentNode: {id: "node-1"},
            datastreams: [
                {
                    properties: {
                        id: "ds-occ-simple",
                        outputName: "occupancy",
                        observedProperties: [{definition: OCCUPANCY_PILLAR_DEF}],
                    },
                    searchObservations: async () => {
                        let done = false;
                        return {
                            hasNext: () => !done,
                            nextPage: async () => {
                                done = true;
                                return [
                                    {
                                        id: "occ-w1",
                                        properties: {
                                            phenomenonTime: new Date(nowMs - 60_000).toISOString(),
                                            result: {
                                                occupancyCount: 1,
                                                startTime: new Date(nowMs - 60_000).toISOString(),
                                                endTime: new Date(nowMs - 55_000).toISOString(),
                                                gammaAlarm: true,
                                                neutronAlarm: false,
                                            },
                                        },
                                    },
                                ];
                            },
                        };
                    },
                },
            ],
        };

        const widgetLaneMap = new Map<string, any>([["Lane 1", simpleLaneEntry]]);
        const widgetStore = configureStore({
            reducer: {
                oshSlice: OSHReducer,
                laneSlice: OSCARLaneReducer,
            },
            middleware: (getDefaultMiddleware) => getDefaultMiddleware({serializableCheck: false}),
        });
        cy.mount(
            <Provider store={widgetStore}>
                <LanguageProvider>
                    <MockDataSourceWrapper laneMap={widgetLaneMap}>
                        <div style={{width: 480, height: 320}}>
                            <AlarmStatsWidget
                                widget={{
                                    id: "w-coerced",
                                    type: "alarm-stats",
                                    title: "Rate Trend",
                                    config: {
                                        visualization: "rate-trend",
                                        window: "30d",
                                        liveAppend: false,
                                        refreshSec: 0,
                                    },
                                } as any}
                            />
                        </div>
                    </MockDataSourceWrapper>
                </LanguageProvider>
            </Provider>,
        );

        cy.get('[data-testid="alarm-stats-effective-window"]')
            .should("be.visible")
            .and("contain.text", "Last 7 days");
        cy.get('[data-testid="alarm-stats-window-coerced-chip"]')
            .should("be.visible")
            .and("contain.text", "Last 7 days");

        // Non-coerced window (24h) displays effective window without coerced chip
        cy.mount(
            <Provider store={widgetStore}>
                <LanguageProvider>
                    <MockDataSourceWrapper laneMap={widgetLaneMap}>
                        <div style={{width: 480, height: 320}}>
                            <AlarmStatsWidget
                                widget={{
                                    id: "w-normal",
                                    type: "alarm-stats",
                                    title: "Rate Trend",
                                    config: {
                                        visualization: "rate-trend",
                                        window: "24h",
                                        liveAppend: false,
                                        refreshSec: 0,
                                    },
                                } as any}
                            />
                        </div>
                    </MockDataSourceWrapper>
                </LanguageProvider>
            </Provider>,
        );

        cy.get('[data-testid="alarm-stats-effective-window"]')
            .should("be.visible")
            .and("contain.text", "Last 24 hours");
        cy.get('[data-testid="alarm-stats-window-coerced-chip"]').should("not.exist");
        cy.then(() => AlarmStatsRegistry.evictAll());
    });

    it("renders truncated vehicle-search warning inside BulkAdjudicationDialog only when truncated", () => {
        const fakeT = (key: string, values?: Record<string, unknown>) => {
            if (key === "bulkAdjudicationTruncatedVehicleSearchWarning") {
                return "Vehicle search results reached the per-server limit.";
            }
            if (values && "count" in values) {
                return `${key}:${values.count}`;
            }
            return key;
        };

        cy.mount(
            <LanguageProvider>
                <BulkAdjudicationDialog
                    open={true}
                    count={12}
                    allFiltered={true}
                    vehicleSearchTruncated={true}
                    t={fakeT}
                    onClose={() => {}}
                    onSubmit={async () => ({success: 12, failed: 0})}
                />
            </LanguageProvider>,
        );
        cy.get('[data-testid="bulk-adjudication-truncated-warning"]')
            .should("be.visible")
            .and("contain.text", "per-server limit");

        cy.mount(
            <LanguageProvider>
                <BulkAdjudicationDialog
                    open={true}
                    count={12}
                    allFiltered={true}
                    vehicleSearchTruncated={false}
                    t={fakeT}
                    onClose={() => {}}
                    onSubmit={async () => ({success: 12, failed: 0})}
                />
            </LanguageProvider>,
        );
        cy.get('[data-testid="bulk-adjudication-truncated-warning"]').should("not.exist");
    });
});
