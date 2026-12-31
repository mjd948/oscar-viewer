import {
    buildLaneExtentSignature,
    buildLanePopupHtml,
    buildLaneViewMapHref,
    buildMobileAlarmPopupHtml,
    buildSiteDiagramUrl,
    isSafeInternalNavHref,
    LANE_EXTENT_FIT_OPTIONS,
    LANE_MARKER_PANE_Z_INDEX,
    OSM_TILE_URL,
    resolveLaneMapLocation,
    SITE_DIAGRAM_FIT_OPTIONS,
    SITE_DIAGRAM_PANE_Z_INDEX,
    tileCoordsToLatLon,
    toLaneMapLocation,
    toLaneMapLocationFromSystem,
    toLeafletLaneExtentBounds,
    toLeafletSiteDiagramBounds,
} from "../../src/app/_components/maps/MapUtils";
import {isLocationDataStream} from "../../src/lib/data/oscar/Utilities";

describe("map configuration", () => {
    const node = {
        address: "oscar.example",
        port: 8443,
        oshPathRoot: "/sensorhub/",
        bucketsEndpoint: "/files/",
    };

    it("uses the standard HTTPS OpenStreetMap tile service by default", () => {
        expect(OSM_TILE_URL).to.equal("https://tile.openstreetmap.org/{z}/{x}/{y}.png");
        expect(OSM_TILE_URL).not.to.include("{s}");
    });

    it("builds site diagram URLs from the node bucket endpoint", () => {
        expect(buildSiteDiagramUrl("sitemap/site plan.png", node))
            .to.equal("https://oscar.example:8443/sensorhub/files/sitemap/site plan.png");
        expect(buildSiteDiagramUrl("files\\sitemap\\site-plan.png", node))
            .to.equal("https://oscar.example:8443/sensorhub/files/sitemap/site-plan.png");
    });

    it("preserves absolute site diagram URLs", () => {
        const absoluteUrl = "https://cdn.example/site-map.png";
        expect(buildSiteDiagramUrl(absoluteUrl, node)).to.equal(absoluteUrl);
    });

    it("converts semantic latitude and longitude to Leaflet bounds", () => {
        expect(toLeafletSiteDiagramBounds({
            lowerLeftBound: {lat: 35.9, lon: -84.4},
            upperRightBound: {lat: 36.1, lon: -84.1},
        })).to.deep.equal([
            [35.9, -84.4],
            [36.1, -84.1],
        ]);
    });

    it("rejects invalid or inverted site diagram bounds", () => {
        expect(toLeafletSiteDiagramBounds({
            lowerLeftBound: {lat: 36.1, lon: -84.4},
            upperRightBound: {lat: 35.9, lon: -84.1},
        })).to.equal(null);
        expect(toLeafletSiteDiagramBounds({
            lowerLeftBound: {lat: 35.9, lon: -184.4},
            upperRightBound: {lat: 36.1, lon: -84.1},
        })).to.equal(null);
    });

    it("keeps diagrams above base tiles while leaving markers visible", () => {
        expect(SITE_DIAGRAM_PANE_Z_INDEX).to.be.greaterThan(200);
        expect(SITE_DIAGRAM_PANE_Z_INDEX).to.be.lessThan(LANE_MARKER_PANE_Z_INDEX);
    });

    it("reads the latest lane location record used by the dashboard marker", () => {
        expect(toLaneMapLocation({location: {lat: 35.8855, lon: -84.2115, alt: 12}}))
            .to.deep.equal({lat: 35.8855, lon: -84.2115, alt: 12});
        expect(toLaneMapLocation({location: {lat: 95, lon: -84.2115, alt: 12}}))
            .to.equal(null);
        expect(toLaneMapLocation({location: {lat: 35.8855, lon: undefined}}))
            .to.equal(null);
    });

    it("recognizes the canonical fixed-position output when property metadata is incomplete", () => {
        expect(isLocationDataStream({
            properties: {outputName: "sensorLocation", observedProperties: []},
        } as any)).to.equal(true);
        expect(isLocationDataStream({
            properties: {name: "Sensor Location", observedProperties: []},
        } as any)).to.equal(true);
    });

    it("uses the lane system GeoJSON point when no location observation is available", () => {
        expect(toLaneMapLocationFromSystem({
            properties: {
                geometry: {
                    type: "Point",
                    coordinates: [-84.2115, 35.8855, 12],
                },
            },
        })).to.deep.equal({lat: 35.8855, lon: -84.2115, alt: 12});
        expect(toLaneMapLocationFromSystem({
            properties: {geometry: {type: "LineString", coordinates: []}},
        })).to.equal(null);
    });

    it("fits the initial map viewport tightly to the uploaded diagram extent", () => {
        expect(SITE_DIAGRAM_FIT_OPTIONS).to.deep.equal({
            animate: false,
            padding: [0, 0],
        });
    });

    it("computes tight lane extent bounds for 4, 25, or 50 lanes and operational views", () => {
        const fourLanes = [
            {lat: 35.89, lon: -84.19},
            {lat: 35.883, lon: -84.19},
            {lat: 35.876, lon: -84.188},
            {lat: 35.87, lon: -84.186},
        ];
        expect(toLeafletLaneExtentBounds(fourLanes)).to.deep.equal([
            [35.87, -84.19],
            [35.89, -84.186],
        ]);

        const fiftyLanes = Array.from({length: 50}, (_, idx) => ({
            lat: 35.87 + (idx % 5) * 0.005,
            lon: -84.19 + Math.floor(idx / 5) * 0.006,
        }));
        expect(toLeafletLaneExtentBounds(fiftyLanes)).to.deep.equal([
            [35.87, -84.19],
            [35.89, -84.136],
        ]);

        expect(LANE_EXTENT_FIT_OPTIONS).to.deep.equal({
            animate: false,
            paddingTopLeft: [56, 20],
            paddingBottomRight: [56, 52],
            maxZoom: 18,
        });
    });

    it("converts Web Mercator tile coordinates to WGS84 latitude/longitude for the offline graticule", () => {
        const origin = tileCoordsToLatLon(0, 0, 0);
        expect(origin.lon).to.be.closeTo(-180, 0.001);
        expect(origin.lat).to.be.closeTo(85.0511, 0.01);
        const center = tileCoordsToLatLon(1, 1, 1);
        expect(center.lon).to.be.closeTo(0, 0.001);
        expect(center.lat).to.be.closeTo(0, 0.001);
    });

    it("excludes unconfigured (0, 0) coordinates when valid lane locations exist", () => {
        expect(toLeafletLaneExtentBounds([
            {lat: 0, lon: 0},
            {lat: 35.87, lon: -84.19},
            {lat: 35.89, lon: -84.18},
        ])).to.deep.equal([
            [35.87, -84.19],
            [35.89, -84.18],
        ]);

        expect(resolveLaneMapLocation(
            {location: {lat: 0, lon: 0, alt: 0}},
            {lat: 35.8855, lon: -84.2115, alt: 12},
        )).to.deep.equal({lat: 35.8855, lon: -84.2115, alt: 12});
    });

    it("builds a deterministic lane extent signature unaffected by status changes", () => {
        const initial = buildLaneExtentSignature([
            {laneName: "Lane02", location: {lat: 35.883, lon: -84.19}},
            {laneName: "Lane01", location: {lat: 35.89, lon: -84.19}},
        ]);
        const reordered = buildLaneExtentSignature([
            {laneName: "Lane01", location: {lat: 35.89, lon: -84.19}},
            {laneName: "Lane02", location: {lat: 35.883, lon: -84.19}},
        ]);
        expect(initial).to.equal(reordered);
        expect(initial).to.equal("Lane01:35.890000,-84.190000|Lane02:35.883000,-84.190000");
    });

    it("accepts only strictly same-origin relative popup navigation hrefs", () => {
        expect(isSafeInternalNavHref("/lane-view/?name=Lane01")).to.equal(true);
        expect(isSafeInternalNavHref("/event-details/?id=42")).to.equal(true);
        expect(isSafeInternalNavHref("//evil.example/phish")).to.equal(false);
        expect(isSafeInternalNavHref("https://evil.example/phish")).to.equal(false);
        expect(isSafeInternalNavHref("javascript:alert(1)")).to.equal(false);
        expect(isSafeInternalNavHref("/lane-view/\nInjected")).to.equal(false);
        expect(isSafeInternalNavHref("")).to.equal(false);
        expect(isSafeInternalNavHref(null)).to.equal(false);
    });

    it("builds operational-view-scoped lane-view hrefs with encoded lane names", () => {
        expect(buildLaneViewMapHref((p) => `${p}/`, "Lane 01/A"))
            .to.equal("/lane-view/?name=Lane%2001%2FA");
        expect(buildLaneViewMapHref((p) => `${p}/?view=north-gate`, "Lane02"))
            .to.equal("/lane-view/?view=north-gate&name=Lane02");
    });

    it("escapes lane and mobile alarm popup HTML and emits semantic accessible links", () => {
        const laneHtml = buildLanePopupHtml({
            laneName: `Lane <img src=x onerror=alert(1)>`,
            statusText: `Status: <b>Alarm</b>`,
            href: "/lane-view/?name=Lane%2001",
            viewLaneLabel: "View Lane",
        });
        expect(laneHtml).not.to.include("<img");
        expect(laneHtml).not.to.include("<b>");
        expect(laneHtml).not.to.include("onclick=");
        expect(laneHtml).to.include('<a href="/lane-view/?name=Lane%2001"');
        expect(laneHtml).to.include('data-nav-href="/lane-view/?name=Lane%2001"');
        expect(laneHtml).to.include('aria-label="View Lane — Lane &lt;img src=x onerror=alert(1)&gt;"');

        const unsafeLaneHtml = buildLanePopupHtml({
            laneName: "Lane01",
            statusText: "Status: Background",
            href: "javascript:alert(1)",
            viewLaneLabel: "View Lane",
        });
        expect(unsafeLaneHtml).to.include('href="#"');
        expect(unsafeLaneHtml).to.include('data-nav-href=""');

        const alarmHtml = buildMobileAlarmPopupHtml({
            laneName: "Walker 1",
            kind: "Gamma",
            when: "2026-12-07 10:00:00",
            href: "/event-details/?eventId=evt-1",
            viewEventLabel: "View Event",
        });
        expect(alarmHtml).to.include('<a href="/event-details/?eventId=evt-1"');
        expect(alarmHtml).to.include('aria-label="View Event — Walker 1"');
        expect(alarmHtml).not.to.include("<button");
    });
});
