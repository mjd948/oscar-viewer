import React from "react";
import HLSVideoComponent from "../../src/app/_components/lane-view/HLSVideoComponent";
import VideoMedia from "../../src/app/_components/lane-view/VideoMedia";
import {
    buildLiveVideoUrl,
    HLS_VIEWER_ID_HEADER,
    HLS_VIEWER_STATE_HEADER,
    sendHlsViewerState,
} from "../../src/app/_components/lane-view/LiveVideoUtils";
import {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import {HLS_VIDEO_DEF} from "../../src/lib/data/Constants";

type Listener = (event: string, data?: any) => void;

class FakeHls {
    static Events = {
        ERROR: "hlsError",
        MANIFEST_PARSED: "hlsManifestParsed",
    };
    static instances: FakeHls[] = [];
    static supported = true;

    static isSupported() {
        return FakeHls.supported;
    }

    listeners = new Map<string, Listener>();
    config: Record<string, any>;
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

    it("treats an initial manifest 404 as preparing and retries without throwing", () => {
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
        cy.tick(749).then(() => {
            expect(hls.loadSource).to.have.been.calledOnce;
        });
        cy.tick(1).then(() => {
            expect(hls.loadSource).to.have.been.calledTwice;
            expect(hls.startLoad).to.have.been.calledOnce;
        });

        cy.get('[data-testid="live-video-preparing"]').should("exist");
        cy.get('[data-testid="live-video-error"]').should("not.exist");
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
        cy.tick(749).then(() => expect(load).to.have.been.calledOnce);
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
            expect(hls.config.liveMaxLatencyDurationCount).to.equal(3);
            expect(hls.config.maxBufferLength).to.equal(10);
            expect(hls.config.backBufferLength).to.equal(4);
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
        cy.tick(750).then(() => {
            expect(hls.loadSource).to.have.callCount(2);
            // Retry 2
            hls.emit(FakeHls.Events.ERROR, {
                fatal: true,
                type: "networkError",
                response: {code: 403, text: "Forbidden"},
                details: "manifestLoadError",
            });
        });
        cy.tick(750).then(() => {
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
});
