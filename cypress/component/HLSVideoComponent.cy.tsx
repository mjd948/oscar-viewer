import React from "react";
import HLSVideoComponent, {
    computeInitialAbrBandwidthEstimate,
    DEFAULT_ABR_BANDWIDTH_ESTIMATE_BPS,
    HLS_BW_ESTIMATE_STORAGE_KEY,
    INITIAL_NETWORK_RETRY_DELAY_MS,
    prefetchHlsModule,
    REBUFFER_OVERLAY_DELAY_MS,
} from "../../src/app/_components/lane-view/HLSVideoComponent";
import {
    HLS_IDLE_PREFETCH_TIMEOUT_MS,
    resetHlsPrefetchForTesting,
    scheduleIdleHlsPrefetch,
    shouldPrefetchHlsModule,
} from "../../src/lib/media/HlsModuleLoader";
import VideoMedia from "../../src/app/_components/lane-view/VideoMedia";
import {
    buildLiveVideoUrl,
    HLS_VIEWER_ID_HEADER,
    HLS_VIEWER_STATE_HEADER,
    sendHlsViewerState,
} from "../../src/app/_components/lane-view/LiveVideoUtils";
import {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import {RtlCacheBoundary} from "../../src/app/style/RtlProvider";
import {HLS_VIDEO_DEF} from "../../src/lib/data/Constants";

type Listener = (event: string, data?: any) => void;

class FakeHls {
    static Events = {
        ERROR: "hlsError",
        MANIFEST_PARSED: "hlsManifestParsed",
        LEVEL_SWITCHED: "hlsLevelSwitched",
        FRAG_LOADED: "hlsFragLoaded",
    };
    static instances: FakeHls[] = [];
    static supported = true;

    static isSupported() {
        return FakeHls.supported;
    }

    listeners = new Map<string, Listener>();
    config: Record<string, any>;
    levels: Array<{height?: number; bitrate?: number; name?: string}> = [];
    currentLevel = -1;
    nextLevel = -1;
    autoLevelEnabled = true;
    bandwidthEstimate = 0;
    loadSource = cy.stub();
    attachMedia = cy.stub();
    startLoad = cy.stub();
    stopLoad = cy.stub();
    recoverMediaError = cy.stub();
    swapAudioCodec = cy.stub();
    destroy = cy.stub();

    constructor(config: Record<string, any>) {
        this.config = config;
        FakeHls.instances.push(this);
    }

    on(event: string, callback: Listener) {
        this.listeners.set(event, callback);
    }

    emit(event: string, data?: any) {
        this.listeners.get(event)?.(event, data);
    }
}

const node = {
    address: "ignored.example",
    port: 443,
    isDefaultNode: true,
    oshPathRoot: "/sensorhub/",
    bucketsEndpoint: "/video-files/",
    getBasicAuthHeader: () => ({}),
} as any;

const hlsLoader = () => Promise.resolve({default: FakeHls as any});

function mountPlayer(
    videoSource = "live\\lane-01\\index.m3u8",
    onRetry?: () => void,
    selectedNode = node,
    loader = hlsLoader,
    viewerId?: string,
) {
    return cy.mount(
        <LanguageProvider>
            <HLSVideoComponent
                videoSource={videoSource}
                selectedNode={selectedNode}
                viewerId={viewerId}
                hlsLoader={loader}
                onRetry={onRetry}
            />
        </LanguageProvider>,
    );
}

function currentHls(): Cypress.Chainable<FakeHls> {
    return cy.wrap(null).should(() => {
        expect(FakeHls.instances).to.have.length.greaterThan(0);
    }).then(() => FakeHls.instances[FakeHls.instances.length - 1]);
}

function dispatchMediaEvent(name: string): Cypress.Chainable<JQuery<HTMLVideoElement>> {
    return cy.get("video").then(($video) => {
        $video[0].dispatchEvent(new Event(name, {bubbles: false}));
        return $video;
    });
}

describe("live HLS video", () => {
    beforeEach(() => {
        localStorage.clear();
        sessionStorage.clear();
        document.cookie = "osh-language=; Path=/; Max-Age=0";
        document.documentElement.dir = "ltr";
        document.documentElement.lang = "en";
        FakeHls.instances = [];
        FakeHls.supported = true;
        cy.stub(HTMLMediaElement.prototype, "play").resolves();
    });

    it("shows a localized preparation state until a delayed manifest actually plays", () => {
        mountPlayer();

        cy.get('[data-testid="live-video-preparing"]')
            .should("contain.text", "Preparing live video")
            .and("contain.text", "waiting for a keyframe");

        currentHls().then((hls) => {
            expect(hls.loadSource).to.have.been.calledWith("/sensorhub/video-files/live/lane-01/index.m3u8");
            hls.emit(FakeHls.Events.MANIFEST_PARSED);
        });
        cy.get('[data-testid="live-video-preparing"]').should("exist");
        cy.get("video").trigger("playing", {force: true});
        cy.get('[data-testid="live-video-preparing"]').should("not.exist");
        cy.get('[data-testid="live-video-error"]').should("not.exist");
    });

    it("treats an initial manifest 404 as preparing and retries quickly before playback, then backs off after playback", () => {
        expect(INITIAL_NETWORK_RETRY_DELAY_MS).to.equal(200);
        cy.clock();
        mountPlayer();

        let hls: FakeHls;
        currentHls().then((instance) => {
            hls = instance;
            hls.emit(FakeHls.Events.ERROR, {
                fatal: true,
                type: "networkError",
                error: new Error("manifest load failed (status 404)"),
            });
            expect(hls.loadSource).to.have.been.calledOnce;
        });
        cy.tick(INITIAL_NETWORK_RETRY_DELAY_MS - 1).then(() => {
            expect(hls.loadSource).to.have.been.calledOnce;
        });
        cy.tick(1).then(() => {
            expect(hls.loadSource).to.have.been.calledTwice;
            expect(hls.startLoad).to.have.been.calledOnce;
        });

        cy.get('[data-testid="live-video-preparing"]').should("exist");
        cy.get('[data-testid="live-video-error"]').should("not.exist");

        // Once playback has started, mid-stream fatal network errors use the 750 ms steady-state retry delay.
        dispatchMediaEvent("playing");
        cy.then(() => {
            hls.emit(FakeHls.Events.ERROR, {
                fatal: true,
                type: "networkError",
                error: new Error("segment load timeout"),
            });
        });
        cy.tick(749).then(() => {
            expect(hls.loadSource).to.have.been.calledTwice;
        });
        cy.tick(1).then(() => {
            expect(hls.loadSource).to.have.been.calledThrice;
        });
    });

    it("bounds fatal media recovery, shows a terminal error, and supports manual retry", () => {
        cy.clock();
        mountPlayer();

        let hls: FakeHls;
        currentHls().then((instance) => {
            hls = instance;
        });
        [250, 500, 750].forEach((delay) => {
            cy.then(() => hls.emit(FakeHls.Events.ERROR, {
                fatal: true,
                type: "mediaError",
                error: new Error("decoder failed"),
            }));
            cy.tick(delay);
        });
        cy.then(() => {
            expect(hls.recoverMediaError).to.have.callCount(3);
            expect(hls.swapAudioCodec).to.have.been.calledOnce;

            hls.emit(FakeHls.Events.ERROR, {
                fatal: true,
                type: "mediaError",
                error: new Error("decoder still failing"),
            });
        });

        cy.get('[data-testid="live-video-error"]')
            .should("contain.text", "Live video could not be played");
        cy.contains("button", "Retry").click();
        cy.get('[data-testid="live-video-preparing"]').should("exist");
        cy.wrap(null).should(() => expect(FakeHls.instances).to.have.length(2));
        cy.then(() => expect(FakeHls.instances[0].destroy).to.have.been.calledOnce);
    });

    it("requests exactly one fresh server stream when terminal Retry is selected", () => {
        const onRetry = cy.stub();
        mountPlayer("live/lane-01/index.m3u8", onRetry);

        currentHls().then((hls) => hls.emit(FakeHls.Events.ERROR, {
            fatal: true,
            type: "otherError",
            error: new Error("stream expired"),
        }));
        cy.get('[data-testid="live-video-error"]').should("exist");
        cy.contains("button", "Retry").click();
        cy.then(() => {
            expect(onRetry).to.have.been.calledOnce;
            expect(FakeHls.instances).to.have.length(1);
        });
    });

    it("retries a terminal error on its own with backoff, and resets after playback resumes", () => {
        // A camera that reconnects in place on the node must come back on an unattended screen.
        cy.clock();
        mountPlayer();
        const fail = () => currentHls().then((hls) => hls.emit(FakeHls.Events.ERROR, {
            fatal: true,
            type: "otherError",
            error: new Error("stream expired"),
        }));
        const players = (count: number) => cy.wrap(null).should(() => expect(FakeHls.instances).to.have.length(count));

        players(1);
        fail();
        cy.get('[data-testid="live-video-auto-retry"]').should("contain.text", "5 s");
        cy.tick(4_999);
        players(1);
        cy.tick(1);
        players(2);
        cy.get('[data-testid="live-video-preparing"]').should("exist");

        // still broken: the next attempt backs off
        fail();
        cy.get('[data-testid="live-video-auto-retry"]').should("contain.text", "15 s");
        cy.tick(14_999);
        players(2);
        cy.tick(1);
        players(3);

        // recovered: a later failure starts the backoff over
        dispatchMediaEvent("playing");
        cy.get('[data-testid="live-video-preparing"]').should("not.exist");
        cy.get('[data-testid="live-video-error"]').should("not.exist");
        fail();
        cy.get('[data-testid="live-video-auto-retry"]').should("contain.text", "5 s");
        cy.tick(5_000);
        players(4);
    });

    it("hands an automatic retry to the parent exactly like a manual one", () => {
        cy.clock();
        const onRetry = cy.stub();
        mountPlayer("live/lane-01/index.m3u8", onRetry);
        currentHls().then((hls) => hls.emit(FakeHls.Events.ERROR, {
            fatal: true,
            type: "otherError",
            error: new Error("stream expired"),
        }));
        cy.get('[data-testid="live-video-error"]').should("exist");
        cy.tick(5_000).then(() => expect(onRetry).to.have.been.calledOnce);
    });

    it("cancels pending retries and destroys HLS on unmount", () => {
        cy.clock();
        mountPlayer();

        let hls: FakeHls;
        currentHls().then((instance) => {
            hls = instance;
            hls.emit(FakeHls.Events.ERROR, {
                fatal: true,
                type: "networkError",
                error: new Error("manifest load failed (status 404)"),
            });
        });
        cy.mount(<div>Unmounted</div>);
        cy.tick(1_000);
        cy.then(() => {
            expect(hls.loadSource).to.have.been.calledOnce;
            expect(hls.destroy).to.have.been.calledOnce;
        });
    });

    it("keeps the native HLS fallback on the configured same-origin URL", () => {
        FakeHls.supported = false;
        cy.stub(HTMLMediaElement.prototype, "canPlayType").returns("probably");
        cy.stub(HTMLMediaElement.prototype, "load");
        mountPlayer("live\\native\\index.m3u8");

        cy.get("video")
            .should("have.attr", "src", "/sensorhub/video-files/live/native/index.m3u8")
            .trigger("loadedmetadata", {force: true});
        cy.then(() => expect(HTMLMediaElement.prototype.play).to.have.been.called);
        cy.then(() => expect(FakeHls.instances).to.have.length(0));
    });

    it("retries a transient native HLS startup error and cancels that retry on unmount", () => {
        cy.clock();
        FakeHls.supported = false;
        cy.stub(HTMLMediaElement.prototype, "canPlayType").returns("probably");
        const load = cy.stub(HTMLMediaElement.prototype, "load");
        mountPlayer("live/native/index.m3u8");

        cy.get("video")
            .should("have.attr", "src", "/sensorhub/video-files/live/native/index.m3u8");
        cy.then(() => expect(load).to.have.been.calledOnce);
        dispatchMediaEvent("error");
        cy.tick(INITIAL_NETWORK_RETRY_DELAY_MS - 1).then(() => expect(load).to.have.been.calledOnce);
        cy.tick(1).then(() => expect(load).to.have.been.calledTwice);
        cy.get("video")
            .trigger("loadedmetadata", {force: true})
            .trigger("playing", {force: true});
        cy.get('[data-testid="live-video-error"]').should("not.exist");

        dispatchMediaEvent("error");
        cy.mount(<div>Unmounted</div>);
        let callsAfterUnmount = 0;
        cy.then(() => {
            callsAfterUnmount = load.callCount;
        });
        cy.tick(1_000).then(() => {
            expect(load.callCount).to.equal(callsAfterUnmount);
        });
    });

    it("does not turn an autoplay prompt into a false timeout error", () => {
        cy.clock();
        const play = HTMLMediaElement.prototype.play as any;
        play.onFirstCall().rejects({name: "NotAllowedError"});
        play.onSecondCall().returns(new Promise(() => undefined));
        mountPlayer();

        currentHls().then((hls) => hls.emit(FakeHls.Events.MANIFEST_PARSED));
        cy.contains("button", "Play").should("exist");
        cy.tick(60_000);
        cy.get('[data-testid="live-video-error"]').should("not.exist");
        cy.contains("button", "Play").click();
        cy.tick(45_000);
        cy.get('[data-testid="live-video-error"]').should("exist");
    });

    it("does not revive HLS after a delayed loader resolves past the preparation timeout", () => {
        cy.clock();
        let resolveLoader!: (library: {default: any}) => void;
        const delayedLoader = () => new Promise<{default: any}>((resolve) => {
            resolveLoader = resolve;
        });
        mountPlayer("live/lane-01/index.m3u8", undefined, node, delayedLoader);

        cy.get('[data-testid="live-video-preparing"]').should("exist");
        cy.wrap(null).should(() => expect(resolveLoader).to.be.a("function"));
        cy.tick(45_000);
        cy.get('[data-testid="live-video-error"]').should("exist");
        cy.then(() => resolveLoader({default: FakeHls as any}));
        cy.wrap(null).should(() => expect(FakeHls.instances).to.have.length(0));
    });

    it("ignores late native events and aborts the source after terminal failure", () => {
        cy.clock();
        FakeHls.supported = false;
        cy.stub(HTMLMediaElement.prototype, "canPlayType").returns("probably");
        const load = cy.stub(HTMLMediaElement.prototype, "load");
        const play = HTMLMediaElement.prototype.play as any;
        mountPlayer("live/native/index.m3u8");

        cy.get('[data-testid="live-video-preparing"]').should("exist");
        let loadsBeforeTimeout = 0;
        let loadsAtTerminal = 0;
        cy.then(() => {
            loadsBeforeTimeout = load.callCount;
        });
        cy.tick(45_000);
        cy.get('[data-testid="live-video-error"]').should("exist");
        cy.get("video").should("not.have.attr", "src");
        cy.then(() => {
            expect(load.callCount).to.be.greaterThan(loadsBeforeTimeout);
            loadsAtTerminal = load.callCount;
            expect(play).not.to.have.been.called;
        });

        dispatchMediaEvent("loadedmetadata");
        dispatchMediaEvent("error");
        cy.tick(1_000);
        cy.then(() => {
            expect(load.callCount).to.equal(loadsAtTerminal);
            expect(play).not.to.have.been.called;
        });
    });

    it("withholds node credentials and viewer lease headers from cross-origin HLS subresources", () => {
        const authenticatedNode = {
            ...node,
            getBasicAuthHeader: cy.stub().returns({Authorization: "Basic secret"}),
        };
        mountPlayer("live/lane-01/index.m3u8", undefined, authenticatedNode, hlsLoader, "viewer-shared-1");

        currentHls().then((hls) => {
            expect(hls.config.liveSyncDurationCount).to.equal(1);
            expect(hls.config.liveMaxLatencyDurationCount).to.equal(10);
            expect(hls.config.maxBufferLength).to.equal(18);
            expect(hls.config.backBufferLength).to.equal(4);
            expect(hls.config.maxBufferHole).to.equal(1.5);
            expect(hls.config.nudgeMaxRetry).to.equal(8);
            expect(hls.config.abrBandWidthFactor).to.equal(0.85);
            expect(hls.config.abrBandWidthUpFactor).to.equal(0.7);
            expect(hls.config.abrEwmaDefaultEstimate).to.equal(computeInitialAbrBandwidthEstimate(window));
            expect(hls.config.startLevel).to.equal(-1);
            expect(hls.config.manifestLoadingTimeOut).to.equal(10_000);
            expect(hls.config.levelLoadingTimeOut).to.equal(10_000);
            const xhrSetup = hls.config.xhrSetup as (xhr: any, url: string) => void;
            const sameOriginXhr = {setRequestHeader: cy.stub(), withCredentials: false};
            xhrSetup(sameOriginXhr, `${window.location.origin}/sensorhub/video-files/live0.ts`);
            expect(sameOriginXhr.setRequestHeader)
                .to.have.been.calledWith("Authorization", "Basic secret");
            expect(sameOriginXhr.setRequestHeader)
                .to.have.been.calledWith(HLS_VIEWER_ID_HEADER, "viewer-shared-1");
            expect(sameOriginXhr.withCredentials).to.equal(true);

            const hostileXhr = {setRequestHeader: cy.stub(), withCredentials: true};
            xhrSetup(hostileXhr, "https://untrusted.example/segment.ts");
            expect(hostileXhr.setRequestHeader).not.to.have.been.called;
            expect(hostileXhr.withCredentials).to.equal(false);
        });
    });

    it("releases a viewer lease with same-origin headers before stream stop", () => {
        const fetchStub = cy.stub(window, "fetch").resolves(new Response(null, {status: 204}));
        const authenticatedNode = {
            ...node,
            getBasicAuthHeader: () => ({Authorization: "Basic secret"}),
        };

        cy.wrap(sendHlsViewerState("live/lane-01/index.m3u8", authenticatedNode, "viewer-42", "closing"))
            .then(() => {
                expect(fetchStub).to.have.been.calledOnce;
                const [url, init] = fetchStub.firstCall.args;
                expect(url).to.equal("/sensorhub/video-files/live/lane-01/index.m3u8");
                expect(init.headers[HLS_VIEWER_ID_HEADER]).to.equal("viewer-42");
                expect(init.headers[HLS_VIEWER_STATE_HEADER]).to.equal("closing");
                expect(init.headers.Authorization).to.equal("Basic secret");
            });
    });

    it("constructs configured and same-origin-safe playlist URLs", () => {
        expect(buildLiveVideoUrl("video-files\\live\\lane-01\\index.m3u8", node))
            .to.equal("/sensorhub/video-files/live/lane-01/index.m3u8");
        expect(buildLiveVideoUrl("https://untrusted.example/sensorhub/video-files/live/a.m3u8?x=1", node))
            .to.equal("/sensorhub/video-files/live/a.m3u8?x=1");
        expect(buildLiveVideoUrl("../live/lane-02/index.m3u8", {
            ...node,
            address: "remote.example",
            port: 8443,
            isDefaultNode: false,
        }))
            .to.equal("https://remote.example:8443/sensorhub/video-files/live/lane-02/index.m3u8");

        for (const hostilePath of [
            "%2e%2e/admin/index.m3u8",
            "%2E%2E%2Fadmin/index.m3u8",
            "%252e%252e/admin/index.m3u8",
            "safe%2f..%2fadmin/index.m3u8",
        ]) {
            const url = buildLiveVideoUrl(hostilePath, node);
            expect(url).to.equal("/sensorhub/video-files/admin/index.m3u8");
            expect(new URL(url, "https://oscar.local").pathname)
                .to.match(/^\/sensorhub\/video-files(?:\/|$)/);
        }

        expect(buildLiveVideoUrl("%E0%A4%A", node))
            .to.equal("/sensorhub/video-files");
    });

    it("keeps the fixed 500 px player by default (Lane View)", () => {
        mountPlayer();
        cy.get("video").invoke("outerHeight").should("eq", 500);
    });

    it("fits a short dashboard widget when fillHeight is set", () => {
        cy.mount(
            <LanguageProvider>
                <div style={{height: 220, width: 400}} data-testid="widget-body">
                    <HLSVideoComponent
                        videoSource={"live\\lane-01\\index.m3u8"}
                        selectedNode={node}
                        hlsLoader={hlsLoader}
                        fillHeight
                    />
                </div>
            </LanguageProvider>,
        );
        cy.get("video").invoke("outerHeight").should("eq", 220);
        cy.get('[data-testid="widget-body"]').then(($body) => {
            expect($body[0].scrollHeight, "no scrolling inside the widget").to.eq(220);
        });
    });

    it("fast-fails with clear HTTP 403/401 blocked messaging after at most 2 quick retries in HLSVideoComponent", () => {
        cy.clock();
        mountPlayer();

        let hls: FakeHls;
        currentHls().then((instance) => {
            hls = instance;
            // Initial loadSource was 1. Emit 403 -> retry 1
            hls.emit(FakeHls.Events.ERROR, {
                fatal: true,
                type: "networkError",
                response: {code: 403, text: "Forbidden"},
                details: "manifestLoadError",
            });
        });
        cy.tick(INITIAL_NETWORK_RETRY_DELAY_MS).then(() => {
            expect(hls.loadSource).to.have.callCount(2);
            // Retry 2
            hls.emit(FakeHls.Events.ERROR, {
                fatal: true,
                type: "networkError",
                response: {code: 403, text: "Forbidden"},
                details: "manifestLoadError",
            });
        });
        cy.tick(INITIAL_NETWORK_RETRY_DELAY_MS).then(() => {
            expect(hls.loadSource).to.have.callCount(3);
            // 3rd failure exhausts the 2-retry auth cap immediately (no 40-retry wait)
            hls.emit(FakeHls.Events.ERROR, {
                fatal: true,
                type: "networkError",
                response: {code: 403, text: "Forbidden"},
                details: "manifestLoadError",
            });
        });

        cy.get('[data-testid="live-video-error"]')
            .should("be.visible")
            .and("contain.text", "Live video was blocked (HTTP 403).")
            .and("contain.text", "OSCAR permissions or corporate network/VPN content filtering");
        // No runaway auto-retry countdown on 403; manual Retry button remains available.
        cy.get('[data-testid="live-video-auto-retry"]').should("not.exist");
        cy.contains("button", "Retry").should("be.visible");
    });

    it("fails immediately without looping 30 times when VideoMedia startStream returns HTTP 403 or 401", () => {
        let fetchCount = 0;
        cy.stub(window, "fetch").callsFake(async () => {
            fetchCount += 1;
            return new Response("Forbidden", {status: 403});
        });

        const fakeLaneEntry = {
            laneName: "Lane12",
            parentNode: {
                address: "localhost",
                port: 8282,
                isDefaultNode: true,
                oshPathRoot: "/sensorhub",
                getConnectedSystemsEndpoint: () => "/sensorhub/api",
                getBasicAuthHeader: () => ({}),
            },
            controlStreams: [
                {
                    properties: {
                        id: "ctrl-video-12",
                        name: "Video Stream Control",
                        "system@id": "sys-cam-12",
                        controlledProperties: [{definition: HLS_VIDEO_DEF}],
                    },
                },
            ],
            datastreams: [],
            systems: [],
        } as any;

        const laneMap = new Map<string, any>([["Lane12", fakeLaneEntry]]);
        cy.mount(
            <LanguageProvider>
                <DataSourceContext.Provider
                    value={{
                        laneMapRef: {current: laneMap},
                        laneMapReady: true,
                        readyLaneNames: new Set(["Lane12"]),
                        activeViewKey: null,
                        viewError: null,
                        scopedHref: (p: string) => p,
                    } as any}
                >
                    <VideoMedia currentLane="Lane12"/>
                </DataSourceContext.Provider>
            </LanguageProvider>,
        );

        cy.get('[data-testid="live-video-command-error"]')
            .should("be.visible")
            .and("contain.text", "Live video was blocked (HTTP 403).")
            .and("contain.text", "OSCAR permissions or corporate network/VPN content filtering");
        cy.then(() => {
            expect(fetchCount).to.equal(1);
        });
    });

    it("debounces brief post-playback waiting stalls without flashing buffering or keyframe chrome", () => {
        cy.clock();
        mountPlayer();

        dispatchMediaEvent("playing");
        cy.get('[data-testid="live-video-preparing"]').should("not.exist");
        cy.get('[data-testid="live-video-buffering"]').should("not.exist");

        // A brief WAN jitter stall clears before REBUFFER_OVERLAY_DELAY_MS without showing an overlay.
        dispatchMediaEvent("waiting");
        cy.tick(REBUFFER_OVERLAY_DELAY_MS - 1);
        cy.get('[data-testid="live-video-preparing"]').should("not.exist");
        cy.get('[data-testid="live-video-buffering"]').should("not.exist");
        cy.get('[data-testid="live-video-error"]').should("not.exist");

        dispatchMediaEvent("playing");
        cy.tick(45_000);
        cy.get('[data-testid="live-video-preparing"]').should("not.exist");
        cy.get('[data-testid="live-video-buffering"]').should("not.exist");
        cy.get('[data-testid="live-video-error"]').should("not.exist");
    });

    it("shows a non-blocking buffering badge (not preparing) after REBUFFER_OVERLAY_DELAY_MS and clears on timeupdate", () => {
        cy.clock();
        mountPlayer();

        cy.get('[data-testid="live-video-preparing"]').should("exist");
        dispatchMediaEvent("playing");
        cy.get('[data-testid="live-video-preparing"]').should("not.exist");

        dispatchMediaEvent("waiting");
        cy.tick(REBUFFER_OVERLAY_DELAY_MS);
        cy.get('[data-testid="live-video-preparing"]').should("not.exist");
        cy.get('[data-testid="live-video-buffering"]')
            .should("be.visible")
            .and("have.attr", "role", "status")
            .and("have.attr", "aria-live", "polite")
            .and("contain.text", "Buffering live video")
            .and("have.css", "pointer-events", "none");

        // Simulate Chrome advancing currentTime across a short segment gap without re-firing `playing`.
        cy.get("video").then(($video) => {
            const videoEl = $video[0] as HTMLVideoElement;
            Object.defineProperty(videoEl, "paused", {configurable: true, get: () => false});
            Object.defineProperty(videoEl, "readyState", {configurable: true, get: () => 3});
            Object.defineProperty(videoEl, "currentTime", {configurable: true, get: () => 4.2});
            videoEl.dispatchEvent(new Event("timeupdate", {bubbles: false}));
        });

        cy.get('[data-testid="live-video-buffering"]').should("not.exist");
        cy.tick(45_000);
        cy.get('[data-testid="live-video-error"]').should("not.exist");
    });

    it("does not kill active playback with a fatal preparation timeout during prolonged mid-stream cellular buffering", () => {
        cy.clock();
        mountPlayer();

        cy.get('[data-testid="live-video-preparing"]').should("exist");
        dispatchMediaEvent("playing");
        cy.get('[data-testid="live-video-preparing"]').should("not.exist");

        dispatchMediaEvent("waiting");
        cy.tick(REBUFFER_OVERLAY_DELAY_MS);
        cy.get('[data-testid="live-video-buffering"]').should("be.visible");
        cy.get('[data-testid="live-video-preparing"]').should("not.exist");

        // Slow cellular dip lasting longer than PREPARATION_TIMEOUT_MS must not escalate to a fatal timeout.
        cy.tick(60_000);
        cy.get('[data-testid="live-video-buffering"]').should("be.visible");
        cy.get('[data-testid="live-video-preparing"]').should("not.exist");
        cy.get('[data-testid="live-video-error"]').should("not.exist");

        dispatchMediaEvent("playing");
        cy.get('[data-testid="live-video-buffering"]').should("not.exist");
        cy.get('[data-testid="live-video-error"]').should("not.exist");
    });

    it("renders an accessible ABR quality selector for multi-level manifests, tracks LEVEL_SWITCHED, and sets hls.nextLevel", () => {
        mountPlayer();

        cy.get('[data-testid="live-video-quality-select"]').should("not.exist");

        currentHls().then((hls) => {
            hls.levels = [
                {height: 360, bitrate: 400_000},
                {height: 480, bitrate: 1_200_000},
            ];
            hls.emit(FakeHls.Events.MANIFEST_PARSED, {levels: hls.levels});
        });

        cy.get('[data-testid="live-video-quality-select"]')
            .should("be.visible")
            .and("have.attr", "aria-label", "Video quality")
            .and("have.value", "-1")
            .then(($select) => {
                expect($select[0].getBoundingClientRect().height, "accessible minimum height").to.be.at.least(32);
                const options = Array.from($select.find("option")).map((opt) => ({
                    value: opt.value,
                    text: opt.textContent,
                }));
                expect(options).to.deep.equal([
                    {value: "-1", text: "Auto"},
                    {value: "1", text: "High (480p)"},
                    {value: "0", text: "Low (360p)"},
                ]);
            });

        currentHls().then((hls) => {
            hls.currentLevel = 0;
            hls.emit(FakeHls.Events.LEVEL_SWITCHED, {level: 0});
        });
        cy.get('[data-testid="live-video-quality-select"] option[value="-1"]')
            .should("have.text", "Auto (360p)");

        currentHls().then((hls) => {
            hls.currentLevel = 1;
            hls.emit(FakeHls.Events.LEVEL_SWITCHED, {level: 1});
        });
        cy.get('[data-testid="live-video-quality-select"] option[value="-1"]')
            .should("have.text", "Auto (480p)");

        cy.get('[data-testid="live-video-quality-select"]').select("0");
        currentHls().then((hls) => {
            expect(hls.nextLevel).to.equal(0);
        });
        cy.get('[data-testid="live-video-quality-select"]').should("have.value", "0");

        cy.get('[data-testid="live-video-quality-select"]').select("-1");
        currentHls().then((hls) => {
            expect(hls.nextLevel).to.equal(-1);
        });
        cy.get('[data-testid="live-video-quality-select"]').should("have.value", "-1");
        cy.get('[data-testid="live-video-quality-select"] option[value="-1"]')
            .should("have.text", "Auto (480p)");
    });

    it("does not render the quality selector for single-level manifests", () => {
        mountPlayer();

        currentHls().then((hls) => {
            hls.levels = [{height: 480, bitrate: 1_200_000}];
            hls.emit(FakeHls.Events.MANIFEST_PARSED, {levels: hls.levels});
        });
        dispatchMediaEvent("playing");

        cy.get('[data-testid="live-video-preparing"]').should("not.exist");
        cy.get('[data-testid="live-video-quality-select"]').should("not.exist");
    });

    it("mirrors the quality selector cleanly in RTL (Arabic) without double-flipping and localizes buffering text", () => {
        localStorage.setItem("language", "ar");
        cy.mount(
            <LanguageProvider directionOverride="rtl">
                <RtlCacheBoundary direction="rtl">
                    <div dir="rtl" style={{width: 500}} data-testid="rtl-video-host">
                        <HLSVideoComponent
                            videoSource="live/lane-01/index.m3u8"
                            selectedNode={node}
                            hlsLoader={hlsLoader}
                        />
                    </div>
                </RtlCacheBoundary>
            </LanguageProvider>,
        );

        currentHls().then((hls) => {
            hls.levels = [
                {height: 360, bitrate: 400_000},
                {height: 480, bitrate: 1_200_000},
            ];
            hls.emit(FakeHls.Events.MANIFEST_PARSED, {levels: hls.levels});
        });

        cy.get('[data-testid="live-video-quality-select"]')
            .should("be.visible")
            .and("have.attr", "aria-label", "جودة الفيديو")
            .then(($select) => {
                const hostRect = $select.closest('[data-testid="rtl-video-host"]')[0].getBoundingClientRect();
                const selectRect = $select[0].getBoundingClientRect();
                // In RTL, inset-inline-end anchors the quality selector to the top-left corner.
                expect(selectRect.left - hostRect.left, "anchored near inline-end (left) in RTL").to.be.lessThan(24);
                expect(hostRect.right - selectRect.right, "far from inline-start (right) in RTL").to.be.greaterThan(200);
            });
    });

    it("computes initial ABR bandwidth estimate from fresh sessionStorage, navigator.connection, and fallback", () => {
        expect(DEFAULT_ABR_BANDWIDTH_ESTIMATE_BPS).to.equal(8_000_000);
        expect(computeInitialAbrBandwidthEstimate(undefined)).to.equal(8_000_000);

        const makeFakeWindow = (
            storedValue: string | null | (() => string | null),
            connection?: Record<string, unknown>,
        ) => ({
            sessionStorage: {
                getItem: (key: string) => {
                    expect(key).to.equal(HLS_BW_ESTIMATE_STORAGE_KEY);
                    return typeof storedValue === "function" ? storedValue() : storedValue;
                },
            },
            navigator: connection !== undefined ? {connection} : {},
        } as unknown as Window);

        const now = Date.now();

        // Fresh sessionStorage takes precedence over navigator.connection and clamps to [200k, 20M].
        expect(computeInitialAbrBandwidthEstimate(
            makeFakeWindow(JSON.stringify({bps: 4_800_000, ts: now - 60_000}), {saveData: true, effectiveType: "2g"}),
        )).to.equal(4_800_000);
        expect(computeInitialAbrBandwidthEstimate(
            makeFakeWindow(JSON.stringify({bps: 50_000, ts: now})),
        )).to.equal(200_000);
        expect(computeInitialAbrBandwidthEstimate(
            makeFakeWindow(JSON.stringify({bps: 99_000_000, ts: now})),
        )).to.equal(20_000_000);

        // Stale (> 10 minutes) or malformed/throwing sessionStorage falls through to navigator.connection / fallback.
        expect(computeInitialAbrBandwidthEstimate(
            makeFakeWindow(JSON.stringify({bps: 8_000_000, ts: now - 10 * 60 * 1_000 - 1}), {effectiveType: "3g"}),
        )).to.equal(600_000);
        expect(computeInitialAbrBandwidthEstimate(
            makeFakeWindow(JSON.stringify({bps: 8_000_000, ts: now - 10 * 60 * 1_000 - 1})),
        )).to.equal(8_000_000);
        expect(computeInitialAbrBandwidthEstimate(
            makeFakeWindow("{not-valid-json", {downlink: 6}),
        )).to.equal(5_100_000);
        expect(computeInitialAbrBandwidthEstimate(
            makeFakeWindow(() => {
                throw new Error("SecurityError");
            }),
        )).to.equal(8_000_000);

        // navigator.connection heuristics.
        expect(computeInitialAbrBandwidthEstimate(
            makeFakeWindow(null, {saveData: true, effectiveType: "4g", downlink: 10}),
        )).to.equal(300_000);
        expect(computeInitialAbrBandwidthEstimate(
            makeFakeWindow(null, {effectiveType: "slow-2g", downlink: 5}),
        )).to.equal(250_000);
        expect(computeInitialAbrBandwidthEstimate(
            makeFakeWindow(null, {effectiveType: "2g", downlink: 5}),
        )).to.equal(250_000);
        expect(computeInitialAbrBandwidthEstimate(
            makeFakeWindow(null, {effectiveType: "3g", downlink: 5}),
        )).to.equal(600_000);
        expect(computeInitialAbrBandwidthEstimate(
            makeFakeWindow(null, {effectiveType: "4g", downlink: 10}),
        )).to.equal(8_500_000);
        expect(computeInitialAbrBandwidthEstimate(
            makeFakeWindow(null, {effectiveType: "4g", downlink: 0.1}),
        )).to.equal(200_000);
        expect(computeInitialAbrBandwidthEstimate(
            makeFakeWindow(null, {effectiveType: "4g", downlink: 50}),
        )).to.equal(20_000_000);

        // Missing or zero downlink falls back to 8.0 Mbps so fast LAN/Wi-Fi browsers start on GOP-seeded High.
        expect(computeInitialAbrBandwidthEstimate(
            makeFakeWindow(null, {effectiveType: "4g", downlink: 0}),
        )).to.equal(8_000_000);
        expect(computeInitialAbrBandwidthEstimate(makeFakeWindow(null))).to.equal(8_000_000);
    });

    it("disables hls.js testBandwidth probe so initial ABR honors abrEwmaDefaultEstimate instead of forcing cold Low", () => {
        mountPlayer();
        currentHls().then((hls) => {
            expect(hls.config.testBandwidth).to.equal(false);
            expect(hls.config.startLevel).to.equal(-1);
            expect(hls.config.liveSyncDurationCount).to.equal(1);
        });
    });

    it("persists clamped FRAG_LOADED bandwidth estimates to sessionStorage with 2 s throttling and reuses them", () => {
        cy.clock();
        mountPlayer();

        let hls: FakeHls;
        currentHls().then((instance) => {
            hls = instance;
            hls.bandwidthEstimate = 6_400_000.4;
            hls.emit(FakeHls.Events.FRAG_LOADED);

            const stored = JSON.parse(sessionStorage.getItem(HLS_BW_ESTIMATE_STORAGE_KEY) || "null");
            expect(stored).to.deep.equal({bps: 6_400_000, ts: 0});
        });

        // Throttled within 2,000 ms.
        cy.tick(1_999).then(() => {
            hls.bandwidthEstimate = 9_100_000;
            hls.emit(FakeHls.Events.FRAG_LOADED);
            const stored = JSON.parse(sessionStorage.getItem(HLS_BW_ESTIMATE_STORAGE_KEY) || "null");
            expect(stored).to.deep.equal({bps: 6_400_000, ts: 0});
        });

        // Persists and clamps once 2,000 ms have elapsed.
        cy.tick(1).then(() => {
            hls.bandwidthEstimate = 50_000_000;
            hls.emit(FakeHls.Events.FRAG_LOADED);
            const stored = JSON.parse(sessionStorage.getItem(HLS_BW_ESTIMATE_STORAGE_KEY) || "null");
            expect(stored).to.deep.equal({bps: 20_000_000, ts: 2_000});
        });

        // Subsequent mount immediately initializes abrEwmaDefaultEstimate from sessionStorage.
        mountPlayer("live/lane-02/index.m3u8");
        cy.wrap(null).should(() => expect(FakeHls.instances).to.have.length(2)).then(() => {
            expect(FakeHls.instances[1].config.abrEwmaDefaultEstimate).to.equal(20_000_000);
        });
    });

    it("omits resolution suffixes cleanly when level height is 0 (never renders 0p)", () => {
        mountPlayer();

        // Levels with height === 0 and no bitrate omit the parenthetical suffix completely.
        currentHls().then((hls) => {
            hls.levels = [
                {height: 0},
                {height: 0},
            ];
            hls.emit(FakeHls.Events.MANIFEST_PARSED, {levels: hls.levels});
        });

        cy.get('[data-testid="live-video-quality-select"]').should(($select) => {
            const options = Array.from($select.find("option")).map((opt) => ({
                value: opt.value,
                text: opt.textContent,
            }));
            expect(options).to.deep.equal([
                {value: "-1", text: "Auto"},
                {value: "1", text: "High"},
                {value: "0", text: "Low"},
            ]);
            expect(options.map((opt) => opt.text).join(" ")).not.to.contain("0p");
        });

        currentHls().then((hls) => {
            hls.currentLevel = 0;
            hls.emit(FakeHls.Events.LEVEL_SWITCHED, {level: 0});
        });
        cy.get('[data-testid="live-video-quality-select"] option[value="-1"]')
            .should("have.text", "Auto (Low)");

        // Levels with height === 0 and known bitrates fall back to kbps and never display 0p.
        currentHls().then((hls) => {
            hls.levels = [
                {height: 0, bitrate: 400_000},
                {height: 0, bitrate: 1_200_000},
            ];
            hls.currentLevel = 1;
            hls.emit(FakeHls.Events.LEVEL_SWITCHED, {level: 1});
        });

        cy.get('[data-testid="live-video-quality-select"]').should(($select) => {
            const options = Array.from($select.find("option")).map((opt) => ({
                value: opt.value,
                text: opt.textContent,
            }));
            expect(options).to.deep.equal([
                {value: "-1", text: "Auto (1200 kbps)"},
                {value: "1", text: "High (1200 kbps)"},
                {value: "0", text: "Low (400 kbps)"},
            ]);
            expect(options.map((opt) => opt.text).join(" ")).not.to.contain("0p");
        });
    });

    it("re-invokes video.play() on LEVEL_SWITCHED and canplay while stalled before first frame, but respects manual pause, autoplay block, and unmount", () => {
        const playStub = HTMLMediaElement.prototype.play as unknown as sinon.SinonStub;
        mountPlayer();

        let videoEl!: HTMLVideoElement;
        cy.get("video").then(($video) => {
            videoEl = $video[0] as HTMLVideoElement;
            Object.defineProperty(videoEl, "paused", {configurable: true, get: () => true});
            Object.defineProperty(videoEl, "readyState", {configurable: true, get: () => 4});
        });

        currentHls().then((hls) => {
            hls.levels = [
                {width: 640, height: 352, bitrate: 400_000},
                {width: 3072, height: 1728, bitrate: 6_000_000},
            ];
            hls.emit(FakeHls.Events.MANIFEST_PARSED, {levels: hls.levels});
            expect(playStub).to.have.callCount(1);

            // Mid-startup ABR downgrade to Low while <video> sits paused in readyState 4.
            hls.currentLevel = 0;
            hls.emit(FakeHls.Events.LEVEL_SWITCHED, {level: 0});
            expect(playStub).to.have.callCount(2);

            // Browser fires canplay once the downgraded segment is buffered.
            videoEl.dispatchEvent(new Event("canplay", {bubbles: false}));
            expect(playStub).to.have.callCount(3);

            // Once playback actually starts (`playing`), manual user pause must not be overridden.
            videoEl.dispatchEvent(new Event("playing", {bubbles: false}));
            hls.emit(FakeHls.Events.LEVEL_SWITCHED, {level: 1});
            videoEl.dispatchEvent(new Event("canplay", {bubbles: false}));
            expect(playStub).to.have.callCount(3);
        });

        // Unmount removes the canplay listener cleanly.
        cy.mount(<div>Unmounted</div>);
        cy.then(() => {
            videoEl.dispatchEvent(new Event("canplay", {bubbles: false}));
            expect(playStub).to.have.callCount(3);
        });
    });

    it("does not re-invoke video.play() on LEVEL_SWITCHED or canplay after autoplay is blocked", () => {
        const playStub = HTMLMediaElement.prototype.play as unknown as sinon.SinonStub;
        playStub.onFirstCall().rejects({name: "NotAllowedError"});
        mountPlayer();

        currentHls().then((hls) => {
            hls.levels = [
                {height: 352, bitrate: 400_000},
                {height: 1728, bitrate: 6_000_000},
            ];
            hls.emit(FakeHls.Events.MANIFEST_PARSED, {levels: hls.levels});
        });

        // Wait for awaitingUserPlayback to be set (Play button appears).
        cy.contains("button", "Play").should("be.visible");
        currentHls().then((hls) => {
            hls.currentLevel = 0;
            hls.emit(FakeHls.Events.LEVEL_SWITCHED, {level: 0});
        });
        dispatchMediaEvent("canplay");
        cy.then(() => {
            expect(playStub).to.have.callCount(1);
        });
    });

    it("skips prefetchHlsModule under saveData or 2g/slow-2g, warms once on normal links, and cancels idle scheduling on unmount", () => {
        resetHlsPrefetchForTesting();
        expect(HLS_IDLE_PREFETCH_TIMEOUT_MS).to.equal(2_500);

        const makeWin = (connection?: Record<string, unknown>) => ({
            navigator: connection !== undefined ? {connection} : {},
            setTimeout: window.setTimeout.bind(window),
            clearTimeout: window.clearTimeout.bind(window),
        });

        expect(shouldPrefetchHlsModule(undefined)).to.equal(false);
        expect(shouldPrefetchHlsModule(makeWin({saveData: true, effectiveType: "4g"}))).to.equal(false);
        expect(shouldPrefetchHlsModule(makeWin({effectiveType: "2g"}))).to.equal(false);
        expect(shouldPrefetchHlsModule(makeWin({effectiveType: "slow-2g"}))).to.equal(false);
        expect(shouldPrefetchHlsModule(makeWin({saveData: false, effectiveType: "3g"}))).to.equal(true);
        expect(shouldPrefetchHlsModule(makeWin({saveData: false, effectiveType: "4g"}))).to.equal(true);
        expect(shouldPrefetchHlsModule(makeWin())).to.equal(true);

        const skippedLoader = cy.stub().resolves({default: FakeHls});
        expect(prefetchHlsModule({win: makeWin({saveData: true}), loader: skippedLoader})).to.equal(null);
        expect(prefetchHlsModule({win: makeWin({effectiveType: "2g"}), loader: skippedLoader})).to.equal(null);
        expect(prefetchHlsModule({win: makeWin({effectiveType: "slow-2g"}), loader: skippedLoader})).to.equal(null);
        expect(skippedLoader).not.to.have.been.called;

        // Normal link: idempotent singleton warms the loader exactly once.
        const normalLoader = cy.stub().resolves({default: FakeHls});
        const firstPromise = prefetchHlsModule({win: makeWin({effectiveType: "4g"}), loader: normalLoader});
        const secondPromise = prefetchHlsModule({win: makeWin({effectiveType: "4g"}), loader: normalLoader});
        expect(firstPromise).to.not.equal(null);
        expect(secondPromise).to.equal(firstPromise);
        expect(normalLoader).to.have.been.calledOnce;

        // scheduleIdleHlsPrefetch uses requestIdleCallback with 2.5 s timeout and cancels on cleanup.
        resetHlsPrefetchForTesting();
        let capturedIdleCb: (() => void) | null = null;
        const cancelIdleSpy = cy.stub();
        const idleLoader = cy.stub().resolves({default: FakeHls});
        const idleWin = {
            navigator: {connection: {saveData: false, effectiveType: "4g"}},
            requestIdleCallback: cy.stub().callsFake((cb: () => void) => {
                capturedIdleCb = cb;
                return 77;
            }),
            cancelIdleCallback: cancelIdleSpy,
            setTimeout: window.setTimeout.bind(window),
            clearTimeout: window.clearTimeout.bind(window),
        };
        const cancelIdle = scheduleIdleHlsPrefetch({win: idleWin, loader: idleLoader});
        expect(idleWin.requestIdleCallback).to.have.been.calledOnce;
        expect(idleWin.requestIdleCallback.firstCall.args[1]).to.deep.equal({timeout: 2_500});
        cancelIdle();
        expect(cancelIdleSpy).to.have.been.calledOnceWith(77);
        // Even if the browser invokes the callback late, cancellation prevents loading.
        capturedIdleCb?.();
        expect(idleLoader).not.to.have.been.called;

        // When not cancelled, invoking the idle callback triggers the singleton prefetch once.
        const cancelIdle2 = scheduleIdleHlsPrefetch({win: idleWin, loader: idleLoader});
        capturedIdleCb?.();
        expect(idleLoader).to.have.been.calledOnce;
        cancelIdle2();

        // Fallback to setTimeout(2_500) when requestIdleCallback is unavailable.
        resetHlsPrefetchForTesting();
        const fallbackLoader = cy.stub().resolves({default: FakeHls});
        let capturedTimeoutCb: (() => void) | null = null;
        const clearTimeoutSpy = cy.stub();
        const noIdleWin = {
            navigator: {connection: {effectiveType: "4g"}},
            setTimeout: cy.stub().callsFake((cb: () => void) => {
                capturedTimeoutCb = cb;
                return 99 as unknown as ReturnType<typeof setTimeout>;
            }) as unknown as typeof setTimeout,
            clearTimeout: clearTimeoutSpy as unknown as typeof clearTimeout,
        };
        const cancelFallback = scheduleIdleHlsPrefetch({win: noIdleWin, loader: fallbackLoader});
        expect((noIdleWin.setTimeout as unknown as sinon.SinonStub).firstCall.args[1]).to.equal(2_500);
        cancelFallback();
        expect(clearTimeoutSpy).to.have.been.calledOnceWith(99);
        capturedTimeoutCb?.();
        expect(fallbackLoader).not.to.have.been.called;
    });
});
