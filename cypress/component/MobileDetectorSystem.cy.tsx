/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import React from "react";
import {AppRouterContext} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {ThemeProvider} from "@mui/material";
import {Provider} from "react-redux";
import {configureStore} from "@reduxjs/toolkit";

import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import {getTheme} from "../../src/app/style/theme";
import LaneStatusItem from "../../src/app/_components/dashboard/LaneStatusItem";
import {MobileDetectorSummaryCard} from "../../src/app/_components/lane-view/MobileDetectorView";
import MapComponent from "../../src/app/_components/maps/MapComponent";
import {useGlobalAlarmStreamMonitor} from "../../src/app/hooks/useGlobalAlarmStreamMonitor";
import {
    buildLanePopupHtml,
    buildMobileAlarmPopupHtml,
    escapeHtml,
    isMobileLiveAlarm,
    MOBILE_SILENCE_THRESHOLD_MS,
    type MobileReadingLabel,
    mobileReadingsHtml,
    nextMobileLiveAlarm,
    readMobileDeviceStatus,
    readMobileGammaCounts,
    readMobileNeutronCounts,
    toEpochMs,
    walkerIconHtml,
    walkerLastSeen,
    walkerState,
    walkerTitleNote,
} from "../../src/app/_components/maps/MapUtils";
import {
    ALARM_DEF,
    DOSE_DEF,
    DURATION_DEF,
    GAMMA_COUNT_DEF,
    LINEARSPEC_DEF,
    MOBILE_DETECTOR_SYSTEM_DEF,
    NEUTRON_COUNT_DEF,
    OCCUPANCY_PILLAR_DEF,
    SENSOR_LOCATION_DEF,
} from "../../src/lib/data/Constants";
import {
    alarmsOnlyThroughOccupancy,
    isDeviceStatusDataStream,
    isLiveAlarmMobileLane,
    isMobileDetectorLane,
    isPhoneDetectorLane,
    isSpectroscopicDetectorLane,
} from "../../src/lib/data/oscar/Utilities";
import {
    useLaneHealth,
    type FaultHealth,
    type LaneHealthRow,
} from "../../src/lib/data/oscar/useLaneHealth";
import AppReducer from "../../src/lib/state/Slice";
import EventDataReducer, {setAlarmTrigger} from "../../src/lib/state/EventDataSlice";
import EventDetailsReducer from "../../src/lib/state/EventDetailsSlice";
import EventPreviewReducer from "../../src/lib/state/EventPreviewSlice";
import LaneViewReducer from "../../src/lib/state/LaneViewSlice";
import OSCARClientReducer from "../../src/lib/state/OSCARClientSlice";
import OSCARLaneReducer from "../../src/lib/state/OSCARLaneSlice";
import OSHReducer from "../../src/lib/state/OSHSlice";
import {setLaneMap} from "../../src/lib/state/OSCARLaneSlice";
import PageLayoutReducer from "../../src/lib/state/PageLayoutSlice";

const CLEAR_FAULTS: FaultHealth = {
    gammaHigh: "clear",
    gammaLow: "clear",
    neutronHigh: "clear",
    tamper: "clear",
};

function makeTestStore() {
    return configureStore({
        reducer: {
            appState: AppReducer,
            oshSlice: OSHReducer,
            laneSlice: OSCARLaneReducer,
            oscarClientSlice: OSCARClientReducer,
            eventDataSlice: EventDataReducer,
            eventPreviewSlice: EventPreviewReducer,
            laneViewSlice: LaneViewReducer,
            eventDetailsSlice: EventDetailsReducer,
            pageLayoutSlice: PageLayoutReducer,
        },
        middleware: (getDefault) => getDefault({serializableCheck: false}),
    });
}

function makeFakeRealtimeSource() {
    const handlers = new Set<(msg: any) => void>();
    return {
        properties: {mqttOpts: {}},
        subscribe(fn: (msg: any) => void) {
            handlers.add(fn);
        },
        unsubscribe(fn: (msg: any) => void) {
            handlers.delete(fn);
        },
        connect: () => Promise.resolve(),
        disconnect: () => Promise.resolve(),
        isConnected: () => true,
        emit(data: any) {
            const payload = {values: [{data, timestamp: Date.now()}]};
            handlers.forEach((fn) => fn(payload));
        },
    };
}

function LaneHealthHarness() {
    const {lanes, refreshLaneHealth} = useLaneHealth();
    return (
        <div>
            <button
                type="button"
                data-testid="trigger-health-refresh"
                onClick={() => void refreshLaneHealth()}
            >
                Refresh
            </button>
            {lanes.map((row) => (
                <div
                    key={row.laneName}
                    data-testid={`health-row-${row.laneName}`}
                    data-rpm-state={row.rpm.state}
                    data-mobile={String(Boolean(row.mobile))}
                    data-monitored-faults={(row.monitoredFaults ?? []).join(",")}
                >
                    {row.rpm.state}
                </div>
            ))}
        </div>
    );
}

describe("mobile detector identification, indoor liveness, and RS-350 status clarity", () => {
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem("language", "en");
    });

    it("distinguishes mobile walkers from fixed RS-350 portals and Rapiscan RPM portals", () => {
        const explicitMobileEntry: any = {
            laneName: "Mobile Unit 1",
            isRS350Backpack: true,
            laneSystem: {
                properties: {
                    properties: {
                        uid: "urn:osh:system:lane:mobile-01",
                        definition: MOBILE_DETECTOR_SYSTEM_DEF,
                    },
                },
            },
            systems: [],
            datastreams: [
                {
                    properties: {
                        id: "ds-fg",
                        outputName: "foregroundReport",
                        observedProperties: [
                            {definition: DURATION_DEF},
                            {definition: LINEARSPEC_DEF},
                            {definition: DOSE_DEF},
                        ],
                    },
                },
            ],
            controlStreams: [],
        };

        const gpsWalkerFallbackEntry: any = {
            laneName: "Walker RS350",
            isRS350Backpack: true,
            laneSystem: {
                properties: {
                    properties: {
                        uid: "urn:osh:system:lane:walker-rs350",
                    },
                },
            },
            systems: [],
            datastreams: [
                {
                    properties: {
                        id: "ds-loc",
                        outputName: "location",
                        observedProperties: [{definition: "http://www.opengis.net/def/property/OGC/0/SensorLocation"}],
                    },
                },
                {
                    properties: {
                        id: "ds-rs350-fg",
                        outputName: "foregroundReport",
                        observedProperties: [
                            {definition: DURATION_DEF},
                            {definition: LINEARSPEC_DEF},
                            {definition: DOSE_DEF},
                        ],
                    },
                },
            ],
            controlStreams: [],
        };

        const fixedRs350PortalWithCamera: any = {
            laneName: "Portal RS350",
            isRS350Backpack: true,
            laneSystem: {
                properties: {
                    properties: {
                        uid: "urn:osh:system:lane:portal-rs350",
                    },
                },
            },
            systems: [
                {
                    properties: {
                        properties: {
                            uid: "urn:osh:sensor:ffmpeg:cam-01",
                            name: "Lane Camera",
                        },
                    },
                },
            ],
            datastreams: [
                {
                    properties: {
                        id: "ds-loc",
                        outputName: "location",
                        observedProperties: [],
                    },
                },
                {
                    properties: {
                        id: "ds-fg",
                        outputName: "foregroundReport",
                        observedProperties: [
                            {definition: DURATION_DEF},
                            {definition: LINEARSPEC_DEF},
                            {definition: DOSE_DEF},
                        ],
                    },
                },
            ],
            controlStreams: [{properties: {id: "cs-video", controlledProperties: [{definition: "video"}]}}],
        };

        const rapiscanPortalEntry: any = {
            laneName: "Portal Lane 1",
            isRS350Backpack: false,
            laneSystem: {
                properties: {
                    properties: {
                        uid: "urn:osh:system:lane:portal-01",
                    },
                },
            },
            systems: [],
            datastreams: [
                {
                    properties: {
                        id: "ds-gamma",
                        outputName: "gammaCounts",
                        observedProperties: [{definition: GAMMA_COUNT_DEF}],
                    },
                },
            ],
            controlStreams: [],
        };

        expect(isMobileDetectorLane(explicitMobileEntry)).to.equal(true);
        expect(isMobileDetectorLane(gpsWalkerFallbackEntry)).to.equal(true);
        expect(isSpectroscopicDetectorLane(gpsWalkerFallbackEntry)).to.equal(true);

        // Fixed RS-350 with camera is NEVER misclassified as mobile, yet remains spectroscopic
        expect(isMobileDetectorLane(fixedRs350PortalWithCamera)).to.equal(false);
        expect(isSpectroscopicDetectorLane(fixedRs350PortalWithCamera)).to.equal(true);

        // Standard Rapiscan RPM portal is neither mobile nor spectroscopic
        expect(isMobileDetectorLane(rapiscanPortalEntry)).to.equal(false);
        expect(isSpectroscopicDetectorLane(rapiscanPortalEntry)).to.equal(false);
    });

    it("preserves unknown liveness on empty observation reconciliation and marks indoor walkers online via radiometric heartbeats", () => {
        let currentObservations: any[] = [];
        const fgDatastream: any = {
            properties: {
                id: "ds-indoor-fg",
                "system@id": "rpm-indoor",
                outputName: "foregroundReport",
                observedProperties: [
                    {definition: DURATION_DEF},
                    {definition: LINEARSPEC_DEF},
                    {definition: DOSE_DEF},
                ],
            },
        };

        const indoorEntry: any = {
            laneName: "Indoor Backpack",
            isRS350Backpack: true,
            parentNode: {
                id: "node-indoor",
                name: "Test Node",
                getConnectedSystemsEndpoint: () => "https://example.invalid/sensorhub/api",
                getBasicAuthHeader: () => ({}),
                getObservationsApi: () => ({
                    searchObservations: () =>
                        Promise.resolve({
                            nextPage: () => Promise.resolve(currentObservations),
                        }),
                }),
            },
            laneSystem: {
                properties: {
                    id: "sys-indoor",
                    properties: {
                        uid: "urn:osh:system:lane:indoor-01",
                        definition: MOBILE_DETECTOR_SYSTEM_DEF,
                    },
                },
            },
            systems: [
                {
                    properties: {
                        id: "rpm-indoor",
                        properties: {
                            uid: "urn:osh:sensor:rs350:indoor-01",
                            name: "RS-350 Backpack",
                        },
                    },
                },
            ],
            datastreams: [fgDatastream],
            datasourcesRealtime: [],
            controlStreams: [],
        };

        const map = new Map<string, any>([["Indoor Backpack", indoorEntry]]);
        const store = makeTestStore();
        cy.mount(
            <Provider store={store}>
                <DataSourceContext.Provider value={{laneMapRef: {current: map}, laneMapReady: true} as any}>
                    <LaneHealthHarness/>
                </DataSourceContext.Provider>
            </Provider>,
        );

        // Empty observation reconciliation keeps state as "unknown" (Waiting), never premature "offline"
        cy.get('[data-testid="health-row-Indoor Backpack"]')
            .should("have.attr", "data-rpm-state", "unknown")
            .and("have.attr", "data-mobile", "true")
            .and("have.attr", "data-monitored-faults", "");

        // Returning an indoor foregroundReport heartbeat with zero GPS fixes transitions state to "online"
        cy.then(() => {
            currentObservations = [
                {
                    properties: {
                        "datastream@id": "ds-indoor-fg",
                        phenomenonTime: new Date().toISOString(),
                        resultTime: new Date().toISOString(),
                        result: {dose: 0.085, neutronCounts: 1},
                    },
                },
            ];
        });
        cy.get('[data-testid="trigger-health-refresh"]').click();

        cy.get('[data-testid="health-row-Indoor Backpack"]')
            .should("have.attr", "data-rpm-state", "online");
    });

    it("renders mobile fault suppression on walkers and suppresses non-existent Rapiscan fault chips on fixed RS-350 portals (#44)", () => {
        const unknownFaults: FaultHealth = {
            gammaHigh: "unknown",
            gammaLow: "unknown",
            neutronHigh: "unknown",
            tamper: "unknown",
        };
        const baseRow: LaneHealthRow = {
            laneName: "Mobile 1",
            nodeName: "Test Node",
            rpm: {id: "rpm-1", label: "RS-350", state: "online"},
            cameras: [],
            faults: unknownFaults,
            monitoredFaults: [],
            mobile: true,
            occupancyState: "clear",
            occupancyStartedAt: null,
            lastUpdatedAt: Date.now(),
            occupancyDuration: 0,
            extendedOccupancy: "unknown",
            hasFault: false,
            hasOfflineComponent: false,
            hasUnknownTelemetry: false,
        };

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <div>
                        <LaneStatusItem health={baseRow} onSelect={cy.stub()} onClearTamper={cy.stub()}/>
                        <LaneStatusItem
                            health={{
                                ...baseRow,
                                laneName: "Fixed RS350",
                                mobile: false,
                                monitoredFaults: [],
                                extendedOccupancy: "active",
                            }}
                            onSelect={cy.stub()}
                            onClearTamper={cy.stub()}
                        />
                        <LaneStatusItem
                            health={{
                                ...baseRow,
                                laneName: "Rapiscan 1",
                                mobile: false,
                                monitoredFaults: undefined,
                            }}
                            onSelect={cy.stub()}
                            onClearTamper={cy.stub()}
                        />
                    </div>
                </LanguageProvider>
            </ThemeProvider>,
        );

        // Mobile walker omits all portal fault and extendedOccupancy badges even when telemetry is unknown
        cy.get('[data-testid="lane-health-Mobile 1-gamma-high"]').should("not.exist");
        cy.get('[data-testid="lane-health-Mobile 1-extended-occupancy"]').should("not.exist");

        // Fixed spectroscopic RS-350 omits Rapiscan fault badges while retaining extended-occupancy
        cy.get('[data-testid="lane-health-Fixed RS350-gamma-high"]').should("not.exist");
        cy.get('[data-testid="lane-health-Fixed RS350-tamper"]').should("not.exist");
        cy.get('[data-testid="lane-health-Fixed RS350-extended-occupancy"]')
            .should("exist")
            .and("have.attr", "data-state", "active");

        // Standard Rapiscan portal retains all 4 fault badges + extended-occupancy
        cy.get('[data-testid="lane-health-Rapiscan 1-gamma-high"]').should("exist");
        cy.get('[data-testid="lane-health-Rapiscan 1-gamma-low"]').should("exist");
        cy.get('[data-testid="lane-health-Rapiscan 1-neutron-high"]').should("exist");
        cy.get('[data-testid="lane-health-Rapiscan 1-tamper"]').should("exist");
        cy.get('[data-testid="lane-health-Rapiscan 1-extended-occupancy"]').should("exist");
    });

    it("HTML-escapes untrusted strings in mobile alarm popups and walker markers without inline onclick handlers", () => {
        const xssLane = `<img src=x onerror="alert(1)">`;
        const popupHtml = buildMobileAlarmPopupHtml(
            {
                obsId: `obs-"1'`,
                laneName: xssLane,
                timestamp: "2026-10-16T16:00:00Z",
                status: "Gamma",
                location: {lat: 35.9, lon: -84.3},
                adjudication: {
                    code: `Code <script>evil()</script>`,
                    isotopes: [`Cs-137"><svg onload=alert(2)>`],
                    secondaryInspectionStatus: "NONE",
                    time: "2026-10-16T16:01:00Z",
                },
            },
            {
                eventHref: `/event-details?eventId=obs-%221%27"><script>`,
                viewEventLabel: `VIEW <EVENT>`,
                adjudicatedLabel: "Adjudicated",
                unadjudicatedLabel: "Unadjudicated",
            },
        );

        expect(popupHtml).not.to.include("<script>");
        expect(popupHtml).not.to.include("<img");
        expect(popupHtml).not.to.include("onclick=");
        expect(popupHtml).not.to.include("onClick=");
        expect(popupHtml).to.include("data-nav-href=");
        expect(popupHtml).to.include(escapeHtml(xssLane));

        const iconMarkup = walkerIconHtml(xssLane, "alarm", "Stale <tag>");
        expect(iconMarkup).not.to.include("<img");
        expect(iconMarkup).not.to.include("<tag>");
        expect(iconMarkup).to.include(escapeHtml(xssLane));
    });

    it("renders MobileDetectorSummaryCard indoor GPS fallback and updates live RS-350 / phone telemetry", () => {
        const gammaSource = makeFakeRealtimeSource();
        const phoneEntry: any = {
            laneName: "Phone Walker 2",
            isRS350Backpack: false,
            laneSystem: {
                properties: {
                    properties: {
                        uid: "urn:osh:system:lane:phone-02",
                        definition: MOBILE_DETECTOR_SYSTEM_DEF,
                    },
                },
            },
            systems: [
                {
                    properties: {
                        properties: {
                            uid: "urn:osh:sensor:phone:phone-02",
                        },
                    },
                },
            ],
            datastreams: [
                {
                    properties: {
                        id: "ds-phone-gamma",
                        outputName: "gammaCounts",
                        observedProperties: [
                            {definition: ALARM_DEF},
                            {definition: GAMMA_COUNT_DEF},
                            {definition: DOSE_DEF},
                        ],
                    },
                },
            ],
            datasourcesRealtime: [
                {
                    properties: {resource: "/datastreams/ds-phone-gamma/observations", mqttOpts: {}},
                    subscribe: gammaSource.subscribe.bind(gammaSource),
                    unsubscribe: gammaSource.unsubscribe.bind(gammaSource),
                    connect: gammaSource.connect,
                    disconnect: gammaSource.disconnect,
                    isConnected: gammaSource.isConnected,
                },
            ],
            controlStreams: [],
        };

        const store = makeTestStore();
        cy.mount(
            <Provider store={store}>
                <ThemeProvider theme={getTheme("light")}>
                    <LanguageProvider>
                        <MobileDetectorSummaryCard entry={phoneEntry} currentLane="Phone Walker 2"/>
                    </LanguageProvider>
                </ThemeProvider>
            </Provider>,
        );

        cy.get('[data-testid="mobile-detector-gps-indoor"]').should("contain.text", "Indoor / GPS unavailable");
        cy.get('[data-testid="mobile-detector-live-status-chip"]').should("contain.text", "Waiting");

        cy.then(() => {
            gammaSource.emit({alarmState: "Alarm", gammaGrossCount: 320, dose: 0.42});
        });

        cy.get('[data-testid="mobile-detector-live-status-chip"]').should("contain.text", "Alarm");
        cy.contains("0.420 µSv/h").should("exist");
    });

    it("shows RS-350 gamma and neutron counts from foregroundReport gross-count fields", () => {
        const fgSource = makeFakeRealtimeSource();
        const rs350Entry: any = {
            laneName: "Walker 1",
            isRS350Backpack: true,
            laneSystem: {
                properties: {
                    properties: {
                        uid: "urn:osh:system:lane:walker-01",
                        definition: MOBILE_DETECTOR_SYSTEM_DEF,
                    },
                },
            },
            systems: [],
            datastreams: [
                {
                    properties: {
                        id: "ds-rs350-fg",
                        outputName: "foregroundReport",
                        observedProperties: [
                            {definition: DURATION_DEF},
                            {definition: LINEARSPEC_DEF},
                            {definition: DOSE_DEF},
                        ],
                    },
                },
            ],
            datasourcesRealtime: [
                {
                    properties: {resource: "/datastreams/ds-rs350-fg/observations", mqttOpts: {}},
                    subscribe: fgSource.subscribe.bind(fgSource),
                    unsubscribe: fgSource.unsubscribe.bind(fgSource),
                    connect: fgSource.connect,
                    disconnect: fgSource.disconnect,
                    isConnected: fgSource.isConnected,
                },
            ],
            controlStreams: [],
        };

        cy.mount(
            <Provider store={makeTestStore()}>
                <ThemeProvider theme={getTheme("light")}>
                    <LanguageProvider>
                        <MobileDetectorSummaryCard entry={rs350Entry} currentLane="Walker 1"/>
                    </LanguageProvider>
                </ThemeProvider>
            </Provider>,
        );

        cy.get('[data-testid="mobile-detector-live-status-chip"]').should("contain.text", "Waiting");

        cy.then(() => {
            // Field names as published by the RS-350 driver's ForegroundOutput.
            fgSource.emit({dose: 0.085, gammaGrossCount: 1234, neutronGrossCount: 3});
        });

        cy.get('[data-testid="mobile-detector-live-status-chip"]').should("contain.text", "Online");
        cy.contains("0.085 µSv/h").should("exist");
        cy.contains("1,234 Counts").should("exist");
        cy.contains("3 Counts").should("exist");
    });
});

/* ------------------------------------------------------------------------------------------
 * OSCAR-MIKE phone lanes: live alarm state, liveness from counts, popup readings
 * ---------------------------------------------------------------------------------------- */

const PHONE_NOW = Date.parse("2026-11-29T12:00:00.000Z");

function phoneStream(id: string, outputName: string, ...definitions: string[]): any {
    return {
        properties: {
            id,
            outputName,
            "system@id": "phone-sensor",
            observedProperties: definitions.map((definition) => ({definition})),
        },
        searchObservations: () => Promise.resolve({nextPage: () => Promise.resolve([])}),
    };
}

function realtimeFor(streamId: string, source: ReturnType<typeof makeFakeRealtimeSource>): any {
    return {
        properties: {resource: `/datastreams/${streamId}/observations`, mqttOpts: {}},
        subscribe: source.subscribe.bind(source),
        unsubscribe: source.unsubscribe.bind(source),
        connect: source.connect,
        disconnect: source.disconnect,
        isConnected: source.isConnected,
    };
}

/**
 * Real lane entries are LaneMapEntry class instances, which Redux Toolkit (immer) leaves
 * unfrozen in the store. A plain-object fixture would be deep-frozen by setLaneMap, and the
 * app could no longer patch its realtime sources the way it does in production.
 */
class FakeLaneEntry {
    constructor(init: Record<string, unknown>) {
        Object.assign(this, init);
    }
}

function mobileLane(laneName: string, datastreams: any[], datasourcesRealtime: any[] = []): any {
    return new FakeLaneEntry({
        laneName,
        isRS350Backpack: false,
        parentNode: {
            id: "node-phone",
            name: "Test Node",
            getObservationsApi: () => Promise.resolve({
                searchObservations: () => Promise.resolve({nextPage: () => Promise.resolve([])}),
            }),
        },
        laneSystem: {
            properties: {
                id: `lane-${laneName}`,
                geometry: {type: "Point", coordinates: [-84.31, 35.93, 0]},
                properties: {uid: `urn:osh:system:lane:${laneName}`, definition: MOBILE_DETECTOR_SYSTEM_DEF},
            },
        },
        systems: [],
        datastreams,
        datasourcesRealtime,
        controlStreams: [],
    });
}

const gammaCountsStream = () => phoneStream("ds-gamma", "gammaCounts", ALARM_DEF, GAMMA_COUNT_DEF, DOSE_DEF);
const neutronCountsStream = () => phoneStream("ds-neutron", "neutronCounts", ALARM_DEF, NEUTRON_COUNT_DEF);
const locationStream = () => phoneStream("ds-loc", "location", SENSOR_LOCATION_DEF);
const statusStream = () => phoneStream("ds-status", "status");
const occupancyStream = () => phoneStream("ds-occ", "occupancy", OCCUPANCY_PILLAR_DEF);
const rs350ForegroundStream = () => phoneStream("ds-fg", "foregroundReport", DURATION_DEF, LINEARSPEC_DEF, DOSE_DEF);

describe("OSCAR-MIKE phone lanes", () => {
    beforeEach(() => {
        localStorage.clear();
        localStorage.setItem("language", "en");
    });

    it("recognises a phone lane as a mobile lane that publishes live gamma alarm state", () => {
        const phone = mobileLane("Phone 1", [gammaCountsStream(), neutronCountsStream(), locationStream(), statusStream(), occupancyStream()]);
        const rs350 = mobileLane("Backpack 1", [rs350ForegroundStream(), locationStream(), statusStream(), occupancyStream()]);
        const portal = {...mobileLane("Portal 1", [gammaCountsStream(), occupancyStream()]), laneSystem: {properties: {properties: {uid: "urn:osh:system:lane:portal-1"}}}};

        expect(isMobileDetectorLane(phone)).to.equal(true);
        expect(isLiveAlarmMobileLane(phone)).to.equal(true);
        expect(isLiveAlarmMobileLane(rs350)).to.equal(false);
        expect(isLiveAlarmMobileLane(portal)).to.equal(false);
        expect(isDeviceStatusDataStream(statusStream())).to.equal(true);
        expect(isDeviceStatusDataStream(gammaCountsStream())).to.equal(false);

        // the occupancy sounds the alarm only where nothing alarms live
        expect(alarmsOnlyThroughOccupancy(rs350)).to.equal(true);
        expect(alarmsOnlyThroughOccupancy(phone)).to.equal(false);
        expect(alarmsOnlyThroughOccupancy(portal)).to.equal(false);
    });

    it("keeps a walker red for as long as its live alarm lasts, per stream", () => {
        expect(walkerState(PHONE_NOW - 1_000, undefined, false, PHONE_NOW, true)).to.equal("alarm");
        // long before any occupancy (and its 30 s flash) exists, and even once it goes quiet
        expect(walkerState(PHONE_NOW - 10 * MOBILE_SILENCE_THRESHOLD_MS, undefined, true, PHONE_NOW, true)).to.equal("alarm");
        expect(walkerState(PHONE_NOW - 1_000, undefined, false, PHONE_NOW)).to.equal("normal");

        let alarm = nextMobileLiveAlarm(undefined, "gamma", "Alarm");
        expect(isMobileLiveAlarm(alarm)).to.equal(true);
        alarm = nextMobileLiveAlarm(alarm, "neutron", "Background");
        expect(isMobileLiveAlarm(alarm), "neutron Background must not clear a gamma Alarm").to.equal(true);
        alarm = nextMobileLiveAlarm(alarm, "gamma", "Background");
        expect(isMobileLiveAlarm(alarm)).to.equal(false);

        // unchanged state returns the same object, so 1 Hz counts do not re-render the map
        const steady = nextMobileLiveAlarm(undefined, "gamma", "Alarm");
        expect(nextMobileLiveAlarm(steady, "gamma", "Alarm")).to.equal(steady);
        expect(nextMobileLiveAlarm(steady, "neutron", "Scan")).to.equal(steady);
        expect(nextMobileLiveAlarm(undefined, "gamma", "Background")).to.equal(undefined);
    });

    it("stays alive on counts alone and says how old its position is", () => {
        const lastFix = PHONE_NOW - 20 * 60_000;
        const lastCounts = PHONE_NOW - 1_000;
        expect(walkerLastSeen(lastFix, lastCounts)).to.equal(lastCounts);
        expect(walkerState(walkerLastSeen(lastFix, lastCounts), undefined, false, PHONE_NOW)).to.equal("normal");
        expect(walkerLastSeen(lastFix, undefined), "RS-350/D5: last fix or heartbeat, as before").to.equal(lastFix);

        const fixTime = PHONE_NOW - 20 * 60_000;
        expect(walkerTitleNote("normal", lastCounts, lastFix, fixTime, PHONE_NOW, true))
            .to.deep.equal({kind: "positionAsOf", at: fixTime});
        expect(walkerTitleNote("normal", lastCounts, PHONE_NOW - 1_000, fixTime, PHONE_NOW, true)).to.equal(null);
        expect(walkerTitleNote("normal", lastCounts, lastFix, undefined, PHONE_NOW, true)).to.equal(null);

        // silent: "no data since", even while still red from a live alarm
        const quietSince = PHONE_NOW - 2 * MOBILE_SILENCE_THRESHOLD_MS;
        expect(walkerTitleNote("alarm", quietSince, quietSince, quietSince, PHONE_NOW, true))
            .to.deep.equal({kind: "noDataSince", at: quietSince});

        // RS-350/D5 titles are unchanged
        expect(walkerTitleNote("offline", quietSince, quietSince, quietSince, PHONE_NOW, false))
            .to.deep.equal({kind: "noDataSince", at: quietSince});
        expect(walkerTitleNote("alarm", quietSince, quietSince, quietSince, PHONE_NOW, false)).to.equal(null);
        expect(walkerTitleNote("normal", lastCounts, lastFix, fixTime, PHONE_NOW, false)).to.equal(null);

        const ms = Date.parse("2026-11-29T10:15:00.000Z");
        expect(toEpochMs("2026-11-29T10:15:00.000Z")).to.equal(ms);
        expect(toEpochMs(ms / 1000)).to.equal(ms);
        expect(toEpochMs(ms)).to.equal(ms);
        expect(toEpochMs("not a time")).to.equal(null);
        expect(toEpochMs(0)).to.equal(null);
        expect(toEpochMs("   ")).to.equal(null);
        expect(toEpochMs(true)).to.equal(null);
    });

    it("reads and escapes the popup readings from gammaCounts, neutronCounts and status", () => {
        expect(readMobileGammaCounts({alarmState: "Background", gammaGrossCount: 142, dose: 0.11, alarmLevel: 0}))
            .to.deep.equal({gammaCps: 142, doseUSvh: 0.11});
        expect(readMobileNeutronCounts({neutronGrossCount: 1.5})).to.deep.equal({neutronCps: 1.5});
        expect(readMobileGammaCounts({gammaGrossCount: "12", dose: NaN})).to.deep.equal({});
        expect(readMobileDeviceStatus({manufacturer: "Kromek", model: "D3S", detectorBatteryPct: 81, phoneBatteryPct: 64}))
            .to.deep.equal({detectorModel: "Kromek D3S", detectorBatteryPct: 81, phoneBatteryPct: 64});
        expect(readMobileDeviceStatus({manufacturer: "Polimaster", model: "Polimaster PM1703GNA-II"}).detectorModel)
            .to.equal("Polimaster PM1703GNA-II");
        expect(readMobileDeviceStatus({model: "RS-350", detectorBatteryPct: -1})).to.deep.equal({detectorModel: "RS-350"});

        const label = (key: MobileReadingLabel) => `[${key}]`;
        expect(mobileReadingsHtml(undefined, label)).to.equal("");
        expect(mobileReadingsHtml({}, label)).to.equal("");
        const html = mobileReadingsHtml({
            gammaCps: 142.4, doseUSvh: 0.1134, neutronCps: 1.25, detectorModel: `<img src=x onerror="alert(1)">`,
            detectorBatteryPct: 80.6, phoneBatteryPct: 64,
        }, label, "en");
        expect(html).to.include("142 cps");
        expect(html).to.include("0.113 µSv/h");
        expect(html).to.include("1.25 cps");
        expect(html).to.include("81 %");
        expect(html).to.include("64 %");
        expect(html).not.to.include("<img");
        expect(html).to.include(escapeHtml(`<img src=x onerror="alert(1)">`));
        expect(html).to.include("padding-inline-end:8px;text-align:start");
        expect(html).to.include('dir="ltr"');
        expect(mobileReadingsHtml({doseUSvh: 1.5}, label, "fr")).to.include("1,5 µSv/h");
        expect(mobileReadingsHtml({gammaCps: 12}, label, "en")).not.to.include('data-reading="neutron"');

        // the lane popup carries the readings between the status and the View Lane link
        const popup = buildLanePopupHtml({
            laneName: "Patrol 1", statusText: "Status: Alarm", href: "/lane-view/?name=Patrol%201",
            viewLaneLabel: "View Lane", readingsHtml: mobileReadingsHtml({gammaCps: 12}, label, "en"),
        });
        expect(popup).to.match(/popup-text-status">Status: Alarm<\/h3><table class="popup-readings"[^]*<\/table><a href="\/lane-view\//);
        expect(buildLanePopupHtml({laneName: "Lane 1", statusText: "s", href: "/lane-view/", viewLaneLabel: "v"}))
            .not.to.include("popup-readings");
    });

    it("draws the phone walker red live, keeps it alive on counts, and shows live readings in its popup", () => {
        cy.clock(PHONE_NOW, ["Date"]);
        cy.intercept("GET", "https://tile.openstreetmap.org/**", {statusCode: 204});

        const gammaSource = makeFakeRealtimeSource();
        const locSource = makeFakeRealtimeSource();
        const statusSource = makeFakeRealtimeSource();
        const phone = mobileLane(
            "Phone 1",
            [gammaCountsStream(), locationStream(), statusStream(), occupancyStream()],
            [realtimeFor("ds-gamma", gammaSource), realtimeFor("ds-loc", locSource), realtimeFor("ds-status", statusSource)],
        );
        const laneMap = new Map<string, any>([["Phone 1", phone]]);
        const store = makeTestStore();
        store.dispatch(setLaneMap(laneMap));
        const router: any = {
            push: cy.stub().as("routerPush"),
            replace: cy.stub(), prefetch: cy.stub(), back: cy.stub(), forward: cy.stub(), refresh: cy.stub(),
        };

        cy.mount(
            <Provider store={store}>
                <AppRouterContext.Provider value={router}>
                    <LanguageProvider>
                        <DataSourceContext.Provider value={{
                            laneMapRef: {current: laneMap},
                            laneMapReady: true,
                            activeViewKey: "all",
                            scopedHref: (href: string) => href,
                        } as any}>
                            <div style={{width: 640, height: 420}}>
                                <MapComponent containerId="phone-map" height="420px"/>
                            </div>
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </AppRouterContext.Provider>
            </Provider>,
        );

        const walker = () => cy.get("#phone-map [data-walker-state]");
        walker().should("have.attr", "data-walker-state", "normal");

        // a live alarm turns it red at once, long before the occupancy exists
        cy.then(() => gammaSource.emit({alarmState: "Alarm", gammaGrossCount: 950, dose: 0.9}));
        walker().should("have.attr", "data-walker-state", "alarm");
        cy.then(() => gammaSource.emit({alarmState: "Background", gammaGrossCount: 140, dose: 0.11}));
        walker().should("have.attr", "data-walker-state", "normal");

        // popup: cps, dose, detector and batteries
        cy.then(() => statusSource.emit({manufacturer: "Kromek", model: "D3S", detectorBatteryPct: 81, phoneBatteryPct: 64}));
        cy.get("#phone-map .mobile-unit-marker").click({force: true});
        cy.get('#phone-map .leaflet-popup [data-reading="gamma"]').should("contain.text", "140 cps");
        cy.get('#phone-map .leaflet-popup [data-reading="dose"]').should("contain.text", "0.11 µSv/h");
        cy.get('#phone-map .leaflet-popup [data-reading="detector"]').should("contain.text", "Kromek D3S");
        cy.get('#phone-map .leaflet-popup [data-reading="detectorBattery"]').should("contain.text", "81 %");
        cy.get('#phone-map .leaflet-popup [data-reading="phoneBattery"]').should("contain.text", "64 %");

        // an open popup follows the live counts, and its link still opens this lane after the refresh
        cy.then(() => gammaSource.emit({alarmState: "Background", gammaGrossCount: 155, dose: 0.12}));
        cy.get('#phone-map .leaflet-popup [data-reading="gamma"]').should("contain.text", "155 cps");
        cy.get("#phone-map .leaflet-popup .popup-button[data-nav-href]").click();
        cy.get("@routerPush").should("have.been.calledWith", "/lane-view?name=Phone%201");

        // a fix, then 20 s of counts with no fix: alive, with the position's age in the title
        cy.then(() => locSource.emit({
            samplingTime: new Date(PHONE_NOW).toISOString(),
            sensorLocation: {lat: 35.931, lon: -84.311, alt: 250},
        }));
        walker().should("have.attr", "title").and("not.contain", "Position as of");
        cy.tick(20_000);
        cy.then(() => gammaSource.emit({alarmState: "Background", gammaGrossCount: 150, dose: 0.11}));
        walker().should("have.attr", "data-walker-state", "normal");
        walker().should("have.attr", "title").and("contain", "Position as of");

        // then nothing at all: grey with "no data since" on the next 5 s sweep
        cy.tick(20_000);
        cy.get("#phone-map [data-walker-state]", {timeout: 10_000}).should("have.attr", "data-walker-state", "offline");
        walker().should("have.attr", "title").and("contain", "No data since");
    });

    it("does not sound the alarm a second time when a phone's occupancy arrives", () => {
        function Monitor(): null {
            useGlobalAlarmStreamMonitor();
            return null;
        }
        const phoneGamma = makeFakeRealtimeSource();
        const phoneOcc = makeFakeRealtimeSource();
        const backpackOcc = makeFakeRealtimeSource();
        const phone = mobileLane(
            "Phone 1",
            [gammaCountsStream(), occupancyStream()],
            [realtimeFor("ds-gamma", phoneGamma), realtimeFor("ds-occ", phoneOcc)],
        );
        const backpackOccStream = phoneStream("ds-occ-rs350", "occupancy", OCCUPANCY_PILLAR_DEF);
        const backpack = mobileLane(
            "Backpack 1",
            [rs350ForegroundStream(), backpackOccStream],
            [realtimeFor("ds-occ-rs350", backpackOcc)],
        );
        const store = makeTestStore();
        store.dispatch(setLaneMap(new Map<string, any>([["Phone 1", phone], ["Backpack 1", backpack]])));
        const triggered = () => Boolean((store.getState() as any).eventDataSlice.triggerAlarm);
        const reset = () => store.dispatch(setAlarmTrigger(false));

        cy.mount(<Provider store={store}><Monitor/></Provider>);

        // the phone sounds when its live alarm starts. The monitor subscribes in an effect after the
        // mount, so the message is repeated until it lands; that also proves the monitor is subscribed.
        cy.wrap(null).should(() => {
            phoneGamma.emit({alarmState: "Alarm", gammaGrossCount: 950});
            expect(triggered(), "phone live alarm").to.equal(true);
        });

        // ...so its occupancy, sent when the alarm ends, stays silent
        cy.then(reset);
        cy.then(() => phoneOcc.emit({gammaAlarm: true, neutronAlarm: false, adjudicatedIds: []}));
        cy.wait(250);
        cy.then(() => expect(triggered(), "phone occupancy").to.equal(false));

        // an RS-350 backpack still alarms through its occupancy, as before
        cy.then(() => backpackOcc.emit({gammaAlarm: true, neutronAlarm: false, adjudicatedIds: []}));
        cy.then(() => expect(triggered(), "RS-350 occupancy").to.equal(true));

        // Transitioning phone from "Alarm" -> "Clear" (without "Background") must release the latch
        // so a subsequent "Alarm" re-triggers audible alarm; undefined alarmState must not clear it.
        cy.then(reset);
        cy.then(() => phoneGamma.emit({gammaGrossCount: 250}));
        cy.then(() => phoneGamma.emit({alarmState: "Alarm", gammaGrossCount: 960}));
        cy.then(() => expect(triggered(), "still latched after undefined state").to.equal(false));
        cy.then(() => phoneGamma.emit({alarmState: "Clear", gammaGrossCount: 80}));
        cy.then(() => phoneGamma.emit({alarmState: "Alarm", gammaGrossCount: 980}));
        cy.then(() => expect(triggered(), "re-armed after Clear transition").to.equal(true));
    });

    it("identifies OSCAR-MIKE phone lanes and renders live gamma/status telemetry in MobileDetectorSummaryCard", () => {
        const gammaSource = makeFakeRealtimeSource();
        const statusSource = makeFakeRealtimeSource();
        const phone = mobileLane(
            "Phone 1",
            [gammaCountsStream(), phoneStream("ds-status", "status")],
            [realtimeFor("ds-gamma", gammaSource), realtimeFor("ds-status", statusSource)],
        );
        phone.systems = [{properties: {properties: {uid: "urn:osh:sensor:phone:phone-1"}}}];
        expect(isPhoneDetectorLane(phone)).to.equal(true);
        expect(isPhoneDetectorLane({
            laneSystem: {properties: {properties: {uid: "urn:osh:system:lane:portal-1"}}},
            systems: [],
            datastreams: [gammaCountsStream()],
        })).to.equal(false);

        cy.mount(
            <ThemeProvider theme={getTheme("light")}>
                <LanguageProvider>
                    <MobileDetectorSummaryCard entry={phone as any} currentLane="Phone 1"/>
                </LanguageProvider>
            </ThemeProvider>,
        );

        cy.get('[data-testid="mobile-detector-summary-card"]').should("contain.text", "OSCAR-MIKE");
        cy.then(() => {
            statusSource.emit({detector: "D3S", model: "Pixel 8"});
            gammaSource.emit({alarmState: "Background", gammaGrossCount: 240, dose: 0.145});
        });
        cy.get('[data-testid="mobile-detector-summary-card"]')
            .should("contain.text", "OSCAR-MIKE · D3S")
            .and("contain.text", "240")
            .and("contain.text", "0.145");
    });
});
