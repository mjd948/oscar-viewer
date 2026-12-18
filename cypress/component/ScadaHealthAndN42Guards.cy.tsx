/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from "react";
import {ThemeProvider} from "@mui/material";
import Systems from "osh-js/source/core/consysapi/system/Systems.js";
import DataStreams from "osh-js/source/core/consysapi/datastream/DataStreams.js";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import {getTheme} from "../../src/app/style/theme";
import {RtlCacheBoundary} from "../../src/app/style/RtlProvider";
import N42Detail from "../../src/app/_components/n42/N42Detail";
import HostHardwareHealthCard from "../../src/app/_components/health/HostHardwareHealthCard";
import {Node, withLazyStreamConnector} from "../../src/lib/data/osh/Node";
import {
    installOshJsFetchAsJsonGuard,
    isServiceUnavailableStatusOrError,
    safeResolveApiBaseUrl,
} from "../../src/lib/data/osh/OshJsGuards";
import {LaneMapEntry} from "../../src/lib/data/oscar/LaneCollection";
import {EventTableData} from "../../src/lib/data/oscar/TableHelpers";
import {buildNodeBucketBaseUrl} from "../../src/lib/data/oscar/VehicleSearch";
import {
    buildSafeN42BucketUrl,
    parseN42XmlToFileData,
} from "../../src/lib/data/oscar/adjudication/N42HistoricalLoader";
import type {HostHealthSnapshot} from "../../src/lib/data/oscar/SubsystemDiagnosticsApi";

const SAMPLE_N42_XML = `<?xml version="1.0" encoding="UTF-8"?>
<RadInstrumentData xmlns="http://physics.nist.gov/N42/2011/N42" xmlns:InterSpec="http://sandia.gov/InterSpec">
  <InterSpec:Version>1.0</InterSpec:Version>
  <RadMeasurement id="fg-1">
    <MeasurementClassCode>Foreground</MeasurementClassCode>
    <StartDateTime>2026-12-09T10:15:00Z</StartDateTime>
    <RealTimeDuration>PT30S</RealTimeDuration>
    <Spectrum id="spec-fg-1">
      <ChannelData compressionCode="CountedZeroes">0 3 12 45 210 980 340 40 0 2 5</ChannelData>
    </Spectrum>
    <DoseRate><DoseRateValue>0.42</DoseRateValue></DoseRate>
  </RadMeasurement>
  <RadMeasurement id="bg-1">
    <MeasurementClassCode>Background</MeasurementClassCode>
    <StartDateTime>2026-12-09T10:10:00Z</StartDateTime>
    <RealTimeDuration>PT60S</RealTimeDuration>
    <Spectrum id="spec-bg-1">
      <ChannelData>1 2 3 4 5 6 5 4 3 2 1</ChannelData>
    </Spectrum>
  </RadMeasurement>
  <AnalysisResults id="ar-1">
    <NuclideAnalysisResults>
      <Nuclide>
        <NuclideIdentifiedIndicator>true</NuclideIdentifiedIndicator>
        <NuclideName>I-131</NuclideName>
        <NuclideType>Medical</NuclideType>
        <NuclideIDConfidenceValue>9.6</NuclideIDConfidenceValue>
      </Nuclide>
    </NuclideAnalysisResults>
  </AnalysisResults>
</RadInstrumentData>`;

function makeTestEvent(overrides: Partial<{
    laneId: string;
    occupancyObsId: string;
    parentNode: string;
    laneSystemId: string;
}> = {}): EventTableData {
    const evt = new EventTableData(
        42,
        overrides.laneId ?? "RetiredLane07",
        {
            occupancyCount: "701",
            startTime: "2026-12-09T10:14:00Z",
            endTime: "2026-12-09T10:14:12Z",
            maxGamma: 4200,
            maxNeutron: 2,
            gammaAlarm: true,
            neutronAlarm: false,
            adjudicatedIds: [],
            videoPaths: [],
        },
        overrides.occupancyObsId ?? "occ-retired-701",
        "foi-retired-7",
        overrides.parentNode ?? "node-local",
        false,
    );
    if (overrides.laneSystemId) {
        evt.laneSystemId = overrides.laneSystemId;
    }
    return evt;
}

describe("OSCAR v4.4.0 (Gelato): 503 Teardown baseUrl Guard, Retired-Lane N42 Display & SCADA Host Health", () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.localStorage.setItem("language", "en");
    });

    afterEach(() => {
        document.documentElement.dir = "ltr";
        document.documentElement.lang = "en";
    });

    describe("ORNL/oscar#261 — 503 Teardown baseUrl Guard", () => {
        it("guards osh-js ConnectedSystemsApi.fetchAsJson against TypeError on HTTP 503 and null/undefined receiver", async () => {
            installOshJsFetchAsJsonGuard();

            const netProps = withLazyStreamConnector({
                endpointUrl: "oscar.example.test:443/sensorhub/api",
                tls: true,
                streamProtocol: "mqtt",
                mqttOpts: {shared: true, prefix: "/api", endpointUrl: "oscar.example.test:443/sensorhub"},
                connectorOpts: {},
            });
            const systemsApi = new Systems(netProps);
            const dsApi = new DataStreams(netProps);

            const originalFetch = window.fetch;
            window.fetch = (async () =>
                new Response(JSON.stringify({error: "Service Unavailable"}), {
                    status: 503,
                    headers: {"Content-Type": "application/json"},
                })) as typeof window.fetch;

            try {
                let sysErr: any = null;
                try {
                    await systemsApi.getSystemById("sys-1");
                } catch (err) {
                    sysErr = err;
                }
                expect(sysErr).to.be.an("error");
                expect(sysErr.name).not.to.equal("TypeError");
                expect(sysErr.message).to.include("Got 503 response from https://oscar.example.test:443/sensorhub/api");
                expect(sysErr.status).to.equal(503);
                expect(sysErr.response?.status).to.equal(503);
                expect(isServiceUnavailableStatusOrError(sysErr)).to.equal(true);

                let dsErr: any = null;
                try {
                    await dsApi.getDataStreamById("ds-1");
                } catch (err) {
                    dsErr = err;
                }
                expect(dsErr).to.be.an("error");
                expect(dsErr.name).not.to.equal("TypeError");
                expect(dsErr.status).to.equal(503);

                // Detached / undefined receiver must reject cleanly instead of throwing TypeError(reading 'baseUrl')
                let detachedErr: any = null;
                try {
                    await (systemsApi.fetchAsJson as any).call(undefined, "/systems/sys-1", "");
                } catch (err) {
                    detachedErr = err;
                }
                expect(detachedErr).to.be.an("error");
                expect(detachedErr.name).not.to.equal("TypeError");
                expect(detachedErr.message).to.include("baseUrl is unavailable");

                expect(safeResolveApiBaseUrl(null)).to.equal(null);
                expect(safeResolveApiBaseUrl(undefined)).to.equal(null);
                expect(buildNodeBucketBaseUrl(null)).to.equal("/sensorhub/buckets");
                expect(buildNodeBucketBaseUrl(undefined)).to.equal("/sensorhub/buckets");
            } finally {
                window.fetch = originalFetch;
            }
        });

        it("bails cleanly on HTTP 503 during batched SensorML operational-view lookup without per-lane fallback fan-out", async () => {
            const lane = {
                properties: {
                    id: "lane-503",
                    properties: {
                        uid: "urn:osh:system:lane:lane503",
                        name: "Lane 503",
                    },
                },
            };
            const node: any = Object.create(Node.prototype);
            node.fetchSystems = cy.stub().resolves([lane]);
            const getSystemByIdStub = cy.stub().rejects(new Error("must not fan out on 503"));
            node.systemsApi = {
                baseUrl: () => "https://oscar.example.test/sensorhub/api",
                getHeaders: () => ({}),
                getSystemById: getSystemByIdStub,
            };

            const originalFetch = window.fetch;
            window.fetch = (async () => new Response("Service Unavailable", {status: 503})) as typeof window.fetch;

            try {
                const scopedLanes = await node.fetchLaneSystemsAndSubsystems("north-gate");
                expect(scopedLanes.size).to.equal(0);
                expect(getSystemByIdStub).not.to.have.been.called;
            } finally {
                window.fetch = originalFetch;
            }
        });
    });

    describe("ORNL/oscar#261 — Retired & Stopped Historical Lane N42 Display", () => {
        it("parses ANSI N42.42 XML with CountedZeroes expansion and rejects unsafe bucket paths", () => {
            const parsed = parseN42XmlToFileData(SAMPLE_N42_XML, "adjudication/secondary-riid.n42");
            expect(parsed).not.to.equal(null);
            expect(parsed!.fileName).to.equal("secondary-riid.n42");
            expect(parsed!.foregroundReports).to.have.length(1);
            expect(parsed!.foregroundReports[0].linearSpectrum).to.deep.equal([
                0, 0, 0, 12, 45, 210, 980, 340, 40, 0, 0, 5,
            ]);
            expect(parsed!.foregroundReports[0].duration).to.equal(30);
            expect(parsed!.backgroundReports).to.have.length(1);
            expect(parsed!.alarmReports.some((a) => a.alarmDescription?.includes("I-131"))).to.equal(true);

            const fakeNode = {
                address: "oscar.example.test",
                port: 443,
                oshPathRoot: "/sensorhub",
                bucketsEndpoint: "/buckets",
                isDefaultNode: false,
            };
            expect(buildSafeN42BucketUrl(fakeNode, "adjudication/secondary-riid.n42")).to.equal(
                "https://oscar.example.test:443/sensorhub/buckets/adjudication/secondary-riid.n42",
            );
            expect(buildSafeN42BucketUrl(fakeNode, "../secrets/key.n42")).to.equal(null);
            expect(buildSafeN42BucketUrl(fakeNode, "//evil.example/a.n42")).to.equal(null);
            expect(buildSafeN42BucketUrl(fakeNode, "javascript:alert(1).n42")).to.equal(null);
        });

        it("renders historical ConSys N42 reports when a stopped lane (autoStart=false) has no active N42 datastream", () => {
            const requestedUrls: string[] = [];
            const fakeNode = {
                id: "node-local",
                name: "Local Node",
                address: "oscar.example.test",
                port: 443,
                oshPathRoot: "/sensorhub",
                bucketsEndpoint: "/buckets",
                isDefaultNode: false,
                getConnectedSystemsEndpoint: () => "https://oscar.example.test:443/sensorhub/api",
                getBasicAuthHeader: () => ({}),
            };

            const stoppedLane = new LaneMapEntry(fakeNode as any);
            stoppedLane.setLaneName("StoppedLane04");
            stoppedLane.setLaneSystem({properties: {id: "sys-stopped-4", properties: {name: "StoppedLane04"}}});
            // Intentionally NO N42_REPORT_DEF datastream on the stopped lane

            const laneMapRef = {current: new Map<string, LaneMapEntry>([["StoppedLane04", stoppedLane]])};
            const applySpy = cy.stub().as("applyHistoricalIsotopes");

            const fetchStub = (async (input: RequestInfo | URL) => {
                const url = String(input);
                requestedUrls.push(url);
                if (url.includes("/datastreams?")) {
                    expect(url).not.to.include("validTime=latest");
                    return new Response(JSON.stringify({
                        items: [
                            {
                                id: "ds-hist-n42-4",
                                "system@id": "sys-stopped-4",
                                name: "StoppedLane04 N42 Report",
                            },
                        ],
                    }), {status: 200, headers: {"Content-Type": "application/json"}});
                }
                if (url.includes("/datastreams/ds-hist-n42-4/observations")) {
                    expect(url).to.include("phenomenonTime=");
                    expect(url).to.include("occupancyObsId");
                    return new Response(JSON.stringify({
                        items: [
                            {
                                id: "obs-n42-hist-1",
                                result: {
                                    fileName: "stopped-lane-cs137.n42",
                                    occupancyObsId: "occ-stopped-404",
                                    foregroundReports: [
                                        {
                                            samplingTime: "2026-12-09T10:15:00Z",
                                            duration: 30,
                                            linearSpectrumCount: 6,
                                            linearSpectrum: [5, 22, 180, 640, 95, 12],
                                            compressedSpectrumCount: 0,
                                            compressedSpectrum: [],
                                            gammaGrossCount: 954,
                                            neutronGrossCount: 0,
                                            dose: "0.18",
                                        },
                                    ],
                                    backgroundReports: [],
                                    alarmReports: [
                                        {
                                            alarmCategoryCode: "Isotope",
                                            alarmDescription: "Isotope: Cs-137 (Industrial, Confidence: 9.1)",
                                        },
                                    ],
                                },
                            },
                        ],
                    }), {status: 200, headers: {"Content-Type": "application/json"}});
                }
                return new Response("Not Found", {status: 404});
            }) as typeof fetch;

            const event = makeTestEvent({
                laneId: "StoppedLane04",
                occupancyObsId: "occ-stopped-404",
                laneSystemId: "sys-stopped-4",
            });

            cy.mount(
                <LanguageProvider>
                    <DataSourceContext.Provider
                        value={{
                            laneMapRef,
                            laneMapReady: true,
                            readyLaneNames: new Set(["StoppedLane04"]),
                            activeViewKey: null,
                            viewError: null,
                            availableViews: [],
                            totalCatalogLaneCount: 1,
                            refreshOperationalViews: async () => {},
                            setActiveView: () => {},
                            scopedHref: (p) => p,
                            currentSession: null,
                            refreshSession: async () => {},
                        }}
                    >
                        <N42Detail
                            event={event}
                            fetchImpl={fetchStub}
                            onApplyDeviceIsotopes={applySpy}
                        />
                    </DataSourceContext.Provider>
                </LanguageProvider>,
            );

            cy.get('[data-testid="n42-report-section"]').should("be.visible");
            cy.get('[data-testid="n42-active-filename"]').should("contain.text", "stopped-lane-cs137.n42");
            cy.get('[data-testid="n42-nuclide-chip-Cesium137"]').should("be.visible");
            cy.get('[data-testid="apply-n42-device-isotopes"]').click();
            cy.get("@applyHistoricalIsotopes").should("have.been.calledWith", ["Cesium137"], "Industrial");
            cy.wrap(requestedUrls).should("have.length", 2);
        });

        it("renders uploaded bucket .n42 reports cleanly when the originating lane is completely retired and absent from laneMapRef", () => {
            const fakeNode = {
                id: "node-local",
                name: "Local Node",
                address: "oscar.example.test",
                port: 443,
                oshPathRoot: "/sensorhub",
                bucketsEndpoint: "/buckets",
                isDefaultNode: false,
                getConnectedSystemsEndpoint: () => "https://oscar.example.test:443/sensorhub/api",
                getBasicAuthHeader: () => ({}),
            };

            const emptyLaneMapRef = {current: new Map<string, LaneMapEntry>()};
            const applySpy = cy.stub().as("applyBucketIsotopes");

            const fetchStub = (async (input: RequestInfo | URL) => {
                const url = String(input);
                if (url.includes("/datastreams?")) {
                    // Simulate retired lane with zero historical N42 datastreams in ConSys
                    return new Response(JSON.stringify({items: []}), {
                        status: 200,
                        headers: {"Content-Type": "application/json"},
                    });
                }
                if (url.includes("/buckets/adjudication/retired-lane-i131.n42")) {
                    return new Response(SAMPLE_N42_XML, {
                        status: 200,
                        headers: {"Content-Type": "application/xml"},
                    });
                }
                return new Response("Not Found", {status: 404});
            }) as typeof fetch;

            const event = makeTestEvent({
                laneId: "RetiredLane99",
                occupancyObsId: "occ-retired-99",
            });

            cy.mount(
                <LanguageProvider>
                    <DataSourceContext.Provider
                        value={{
                            laneMapRef: emptyLaneMapRef,
                            laneMapReady: true,
                            readyLaneNames: new Set(),
                            activeViewKey: null,
                            viewError: null,
                            availableViews: [],
                            totalCatalogLaneCount: 0,
                            refreshOperationalViews: async () => {},
                            setActiveView: () => {},
                            scopedHref: (p) => p,
                            currentSession: null,
                            refreshSession: async () => {},
                        }}
                    >
                        <N42Detail
                            event={event}
                            node={fakeNode}
                            attachmentPaths={["adjudication/retired-lane-i131.n42"]}
                            fetchImpl={fetchStub}
                            onApplyDeviceIsotopes={applySpy}
                        />
                    </DataSourceContext.Provider>
                </LanguageProvider>,
            );

            cy.get('[data-testid="n42-report-section"]').should("be.visible");
            cy.get('[data-testid="n42-active-filename"]').should("contain.text", "retired-lane-i131.n42");
            cy.get('[data-testid="n42-nuclide-chip-Iodine131"]').should("be.visible");
            cy.get('[data-testid="n42-chart-foreground-0-canvas-wrapper"]').should("be.visible");
            cy.get('[data-testid="n42-chart-background-0-canvas-wrapper"]').should("be.visible");
            cy.get('[data-testid="apply-n42-device-isotopes"]').click();
            cy.get("@applyBucketIsotopes").should("have.been.calledWith", ["Iodine131"], "Medical");
        });
    });

    describe("ORNL/oscar#260 & #257 — SCADA Host Health Telemetry Cards on /health", () => {
        it("renders Linux SCADA host telemetry cleanly while omitting Windows WSL/VHDX rows and unconfigured backup verification badges", () => {
            const linuxSnapshot: HostHealthSnapshot = {
                configured: true,
                available: true,
                stale: false,
                updatedAt: "2026-12-09T11:00:00Z",
                diskUsedPct: 38.4,
                inodeUsedPct: 42.5,
                inodeUsedCount: 1_200_000,
                inodeTotalCount: 2_820_000,
                maxFlatDirEntries: 12_450,
                backupEnabled: false,
                backupVerifyPassed: null,
                containerRuntime: "linux-dockerd",
                hostWatchdogActive: true,
                wslVhdxBytes: null,
                wslVhdxSparse: null,
                dockerBackendRssBytes: null,
                vmmemWslBytes: null,
            };

            cy.mount(
                <LanguageProvider>
                    <HostHardwareHealthCard snapshot={linuxSnapshot} />
                </LanguageProvider>,
            );

            cy.get('[data-testid="host-hardware-health-card"]').should("be.visible");
            cy.get('[data-testid="host-health-metric-inodes"]').should("contain.text", "42.5%");
            cy.get('[data-testid="host-health-metric-flat-dir"]').should("contain.text", "12,450 entries");
            cy.get('[data-testid="host-health-metric-watchdog"]').should("contain.text", "Active");
            cy.get('[data-testid="host-health-metric-runtime"]').should("contain.text", "Linux Docker CE");

            // Linux host stays uncluttered: zero Windows VHDX/WSL rows and zero backup verify badge when disabled
            cy.get('[data-testid="host-health-backup-verify-badge"]').should("not.exist");
            cy.get('[data-testid="host-health-metric-backup-verify"]').should("not.exist");
            cy.get('[data-testid="host-health-metric-wsl-vhdx"]').should("not.exist");
            cy.get('[data-testid="host-health-metric-vmmem-wsl"]').should("not.exist");
            cy.get('[data-testid="host-health-metric-docker-backend-rss"]').should("not.exist");
        });

        it("renders Windows WSL 2 / VHDX telemetry and backup verification failure badge when present", () => {
            const windowsSnapshot: HostHealthSnapshot = {
                configured: true,
                available: true,
                stale: false,
                updatedAt: "2026-12-09T11:00:00Z",
                diskUsedPct: 68.1,
                inodeUsedPct: 86.4,
                maxFlatDirEntries: 125_000,
                backupEnabled: true,
                backupVerifyPassed: false,
                backupLastVerifiedAt: "2026-12-09T09:30:00Z",
                backupVerifyMessage: "HMAC manifest mismatch on 2026-12 snapshot",
                containerRuntime: "windows-wsl-native",
                wslVhdxBytes: Math.round(492.5 * 1024 ** 3),
                wslVhdxSparse: false,
                vmmemWslBytes: Math.round(3.2 * 1024 ** 3),
                dockerBackendRssBytes: Math.round(1.4 * 1024 ** 3),
                hostWatchdogActive: false,
            };

            cy.mount(
                <LanguageProvider>
                    <HostHardwareHealthCard snapshot={windowsSnapshot} />
                </LanguageProvider>,
            );

            cy.get('[data-testid="host-health-backup-verify-badge"]')
                .should("be.visible")
                .and("contain.text", "Backup Verify Failed");
            cy.get('[data-testid="host-health-metric-backup-verify"]')
                .should("contain.text", "Verification Failed")
                .and("contain.text", "HMAC manifest mismatch on 2026-12 snapshot");
            cy.get('[data-testid="host-health-metric-inodes"]').should("contain.text", "86.4%");
            cy.get('[data-testid="host-health-metric-flat-dir"]').should("contain.text", "125,000 entries");
            cy.get('[data-testid="host-health-metric-runtime"]').should("contain.text", "WSL 2 Native Docker CE");
            cy.get('[data-testid="host-health-metric-wsl-vhdx"]')
                .should("contain.text", "492.5 GiB")
                .and("contain.text", "Non-sparse");
            cy.get('[data-testid="host-health-metric-vmmem-wsl"]').should("contain.text", "3.2 GiB");
            cy.get('[data-testid="host-health-metric-docker-backend-rss"]').should("contain.text", "1.4 GiB");
            cy.get('[data-testid="host-health-metric-watchdog"]').should("contain.text", "Inactive");
        });

        it("renders a healthy non-sparse Windows wsl-native host neutrally without a warning border", () => {
            const healthyWindowsSnapshot: HostHealthSnapshot = {
                configured: true,
                available: true,
                stale: false,
                updatedAt: "2026-12-09T11:00:00Z",
                diskUsedPct: 48.0,
                inodeUsedPct: 12.0,
                maxFlatDirEntries: 240,
                backupEnabled: true,
                backupVerifyPassed: true,
                backupLastVerifiedAt: "2026-12-09T10:30:00Z",
                containerRuntime: "windows-wsl-native",
                wslVhdxBytes: Math.round(40.0 * 1024 ** 3),
                wslVhdxSparse: false,
                vmmemWslBytes: Math.round(3.1 * 1024 ** 3),
                hostWatchdogActive: true,
            };

            cy.mount(
                <LanguageProvider>
                    <HostHardwareHealthCard snapshot={healthyWindowsSnapshot} />
                </LanguageProvider>,
            );

            cy.get('[data-testid="host-hardware-health-card"]')
                .should("be.visible")
                .and("have.css", "border-left-width", "1px");
            cy.get('[data-testid="host-health-metric-wsl-vhdx"]')
                .should("contain.text", "40.0 GiB")
                .and("contain.text", "Non-sparse");
        });

        it("renders Windows WSL 2 VHDX ext4 active data and reclaimable slack breakdown cleanly", () => {
            const realitySnapshot: HostHealthSnapshot = {
                configured: true,
                available: true,
                stale: false,
                updatedAt: "2026-12-10T10:00:00Z",
                diskUsedPct: 48.0,
                containerRuntime: "windows-wsl-native",
                wslVhdxBytes: Math.round(90.0 * 1024 ** 3),
                wslVhdxSparse: false,
                wslVhdxExt4UsedBytes: Math.round(74.5 * 1024 ** 3),
                wslVhdxSlackBytes: Math.round(15.5 * 1024 ** 3),
                hostWatchdogActive: true,
            };

            cy.mount(
                <LanguageProvider>
                    <HostHardwareHealthCard snapshot={realitySnapshot} />
                </LanguageProvider>,
            );

            cy.get('[data-testid="host-health-metric-wsl-vhdx"]')
                .should("contain.text", "90.0 GiB")
                .and("contain.text", "Non-sparse")
                .and("contain.text", "Active ext4: 74.5 GiB")
                .and("contain.text", "Reclaimable slack: 15.5 GiB");
        });

        it("renders SCADA telemetry cleanly in Arabic RTL layout without horizontal overflow", () => {
            window.localStorage.setItem("language", "ar");
            const rtlSnapshot: HostHealthSnapshot = {
                configured: true,
                available: true,
                stale: false,
                updatedAt: "2026-12-09T11:00:00Z",
                inodeUsedPct: 31.0,
                maxFlatDirEntries: 8_200,
                backupEnabled: true,
                backupVerifyPassed: true,
                containerRuntime: "windows-docker-desktop",
                wslVhdxBytes: Math.round(64.0 * 1024 ** 3),
                wslVhdxSparse: true,
                hostWatchdogActive: true,
            };

            cy.viewport(900, 650);
            cy.mount(
                <LanguageProvider directionOverride="rtl">
                    <RtlCacheBoundary direction="rtl">
                        <ThemeProvider theme={getTheme("light", "rtl")}>
                            <HostHardwareHealthCard snapshot={rtlSnapshot} />
                        </ThemeProvider>
                    </RtlCacheBoundary>
                </LanguageProvider>,
            );

            cy.document().its("documentElement.dir").should("equal", "rtl");
            cy.get('[data-testid="host-hardware-health-card"]').should("be.visible");
            cy.get('[data-testid="host-health-backup-verify-badge"]')
                .should("be.visible")
                .invoke("text")
                .should("match", /[\u0600-\u06FF]/);
            cy.get('[data-testid="host-health-metric-wsl-vhdx"]')
                .should("be.visible")
                .invoke("text")
                .should("match", /[\u0600-\u06FF]/);
            cy.document().then((doc) => {
                expect(doc.documentElement.scrollWidth).to.be.at.most(900);
            });
        });

        it("renders Windows wsl-native host maintenance guidance when guest reboot or security updates are due, and omits it on Linux", () => {
            window.localStorage.setItem("language", "en");
            const winMaintSnapshot: HostHealthSnapshot = {
                configured: true,
                available: true,
                stale: false,
                updatedAt: "2026-12-11T05:00:00Z",
                diskUsedPct: 68.0,
                containerRuntime: "windows-wsl-native",
                wslVhdxBytes: Math.round(92.0 * 1024 ** 3),
                wslVhdxSparse: false,
                wslVhdxExt4UsedBytes: Math.round(78.0 * 1024 ** 3),
                wslVhdxSlackBytes: Math.round(14.0 * 1024 ** 3),
                wslGuestRebootRequired: true,
                wslGuestPendingSecurityUpdates: 3,
                wslGuestLastPatchedAt: "2026-11-20T00:00:00Z",
                hostWatchdogActive: true,
            };

            cy.mount(
                <LanguageProvider>
                    <HostHardwareHealthCard snapshot={winMaintSnapshot} />
                </LanguageProvider>,
            );

            cy.get('[data-testid="host-health-metric-wsl-guest-maintenance"]')
                .should("be.visible")
                .and("contain.text", "Restart required");
            cy.get('[data-testid="windows-host-maintenance-guidance-card"]')
                .should("be.visible")
                .and("contain.text", "OSCAR Maintenance Utility")
                .and("contain.text", "OSCAR-Linux restart required")
                .and("contain.text", "3 security update(s) pending");

            // Linux hosts must never display Windows WSL maintenance guidance
            const linuxSnapshot: HostHealthSnapshot = {
                configured: true,
                available: true,
                stale: false,
                updatedAt: "2026-12-11T05:00:00Z",
                diskUsedPct: 68.0,
                containerRuntime: "linux-dockerd",
                hostWatchdogActive: true,
            };
            cy.mount(
                <LanguageProvider>
                    <HostHardwareHealthCard snapshot={linuxSnapshot} />
                </LanguageProvider>,
            );
            cy.get('[data-testid="windows-host-maintenance-guidance-card"]').should("not.exist");
            cy.get('[data-testid="linux-host-maintenance-guidance-card"]').should("not.exist");

            // Bare-metal Linux host with low /boot, pending security updates, reboot required, and stale air-gapped cache
            const linuxMaintSnapshot: HostHealthSnapshot = {
                configured: true,
                available: true,
                stale: false,
                updatedAt: "2026-12-11T05:00:00Z",
                diskUsedPct: 48.0,
                containerRuntime: "linux-dockerd",
                hostWatchdogActive: true,
                hostBootFreeBytes: 240 * 1024 * 1024,
                hostBootUsedPct: 88.2,
                hostOsRebootRequired: true,
                hostOsPendingSecurityUpdates: 6,
                hostOsLastPatchedAt: "2026-08-01T00:00:00Z",
                hostOsAptCacheAgeDays: 110,
                hostOsLtsEolDate: "2031-04-30",
            };
            cy.mount(
                <LanguageProvider>
                    <HostHardwareHealthCard snapshot={linuxMaintSnapshot} />
                </LanguageProvider>,
            );
            cy.get('[data-testid="host-health-metric-boot-space"]')
                .should("be.visible")
                .and("contain.text", "240 MiB");
            cy.get('[data-testid="host-health-metric-linux-os-maintenance"]')
                .should("be.visible")
                .and("contain.text", "Planned reboot required");
            cy.get('[data-testid="linux-host-maintenance-guidance-card"]')
                .should("be.visible")
                .and("contain.text", "os-patch")
                .and("contain.text", "6 Ubuntu security update(s) pending");
        });
    });
});
