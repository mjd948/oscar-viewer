"use client";

import React, {useCallback, useEffect, useRef, useState} from 'react';
import {INode} from "@/lib/data/osh/Node";
import {Box, Button, CircularProgress, Typography} from "@mui/material";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {attemptMediaPlayback} from "@/lib/media/MediaPlayback";
import {
    buildLiveVideoUrl,
    HLS_VIEWER_ID_HEADER,
    sendHlsViewerState,
} from "@/app/_components/lane-view/LiveVideoUtils";

const MAX_NETWORK_RETRIES = 40;
const MAX_AUTH_NETWORK_RETRIES = 2;
const MAX_MEDIA_RECOVERY_ATTEMPTS = 3;
export const INITIAL_NETWORK_RETRY_DELAY_MS = 200;
const NETWORK_RETRY_DELAY_MS = 750;
const MEDIA_RECOVERY_DELAY_MS = 250;
const PREPARATION_TIMEOUT_MS = 45_000;
const NATIVE_VIEWER_HEARTBEAT_MS = 4_000;
export const HLS_BW_ESTIMATE_STORAGE_KEY = "oscar:hls:bwEstimate";
export const DEFAULT_ABR_BANDWIDTH_ESTIMATE_BPS = 8_000_000;
const MIN_ABR_BANDWIDTH_ESTIMATE_BPS = 200_000;
const MAX_ABR_BANDWIDTH_ESTIMATE_BPS = 20_000_000;
const BW_ESTIMATE_MAX_AGE_MS = 10 * 60 * 1_000;
const BW_ESTIMATE_PERSIST_INTERVAL_MS = 2_000;
/**
 * Brief WAN jitter can fire a transient `waiting` event between segments even while playback
 * recovers cleanly within a fraction of a second. Delaying the buffering badge avoids flashing
 * status chrome over an active live feed during micro-stalls.
 */
export const REBUFFER_OVERLAY_DELAY_MS = 1_500;
const VIDEO_HAVE_FUTURE_DATA = 3;
const TIMEUPDATE_PROGRESS_EPSILON_SEC = 0.05;
/**
 * After a terminal error the player retries on its own with this backoff (the last delay repeats).
 * A camera that drops and reconnects in place on the node otherwise stays on the error overlay
 * until someone clicks Retry, which never happens on an unattended dashboard or wallboard.
 */
export const AUTO_RETRY_DELAYS_MS = [5_000, 15_000, 30_000, 60_000];

type PlaybackState = "preparing" | "playing" | "buffering" | "error";

interface HlsLevel {
    height?: number;
    width?: number;
    bitrate?: number;
    name?: string;
}

interface HlsConstructor {
    new(config: Record<string, unknown>): HlsInstance;
    isSupported(): boolean;
    Events: {
        ERROR: string;
        MANIFEST_PARSED: string;
        LEVEL_SWITCHED?: string;
        FRAG_LOADED?: string;
    };
}

interface HlsInstance {
    on(event: string, callback: (event: string, data?: any) => void): void;
    loadSource(source: string): void;
    attachMedia(media: HTMLMediaElement): void;
    startLoad(): void;
    stopLoad(): void;
    recoverMediaError(): void;
    swapAudioCodec(): void;
    destroy(): void;
    levels?: HlsLevel[];
    currentLevel?: number;
    nextLevel?: number;
    autoLevelEnabled?: boolean;
    bandwidthEstimate?: number;
}

interface QualityLevelOption {
    /** Original index in `hls.levels` (assigned directly to `hls.nextLevel`). */
    index: number;
    height?: number;
    bitrate?: number;
    name?: string;
}

function clampBandwidthEstimateBps(bps: number): number {
    return Math.min(
        MAX_ABR_BANDWIDTH_ESTIMATE_BPS,
        Math.max(MIN_ABR_BANDWIDTH_ESTIMATE_BPS, Math.round(bps)),
    );
}

/**
 * Estimates initial ABR bandwidth (bps) before the first fragment loads so fast LAN/Wi-Fi/5G
 * sessions start immediately on the GOP-seeded High tier while constrained cellular links
 * select Low without probing High first.
 */
export function computeInitialAbrBandwidthEstimate(win?: Window): number {
    if (!win)
        return DEFAULT_ABR_BANDWIDTH_ESTIMATE_BPS;

    try {
        const raw = win.sessionStorage?.getItem(HLS_BW_ESTIMATE_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw) as {bps?: unknown; ts?: unknown} | null;
            if (
                parsed
                && typeof parsed === "object"
                && typeof parsed.bps === "number"
                && Number.isFinite(parsed.bps)
                && parsed.bps > 0
                && typeof parsed.ts === "number"
                && Number.isFinite(parsed.ts)
            ) {
                const ageMs = Date.now() - parsed.ts;
                if (ageMs >= 0 && ageMs <= BW_ESTIMATE_MAX_AGE_MS) {
                    return clampBandwidthEstimateBps(parsed.bps);
                }
            }
        }
    } catch {
        // Ignore unavailable sessionStorage or malformed stored estimates.
    }

    try {
        const connection = (win.navigator as {
            connection?: {
                saveData?: unknown;
                effectiveType?: unknown;
                downlink?: unknown;
            };
        } | undefined)?.connection;
        if (connection) {
            if (connection.saveData === true)
                return 300_000;
            if (connection.effectiveType === "slow-2g" || connection.effectiveType === "2g")
                return 250_000;
            if (connection.effectiveType === "3g")
                return 600_000;
            if (typeof connection.downlink === "number" && Number.isFinite(connection.downlink) && connection.downlink > 0) {
                return clampBandwidthEstimateBps(Math.round(connection.downlink * 1_000_000 * 0.85));
            }
        }
    } catch {
        // Ignore restricted navigator.connection access.
    }

    return DEFAULT_ABR_BANDWIDTH_ESTIMATE_BPS;
}

function sortQualityLevelsHighToLow(rawLevels: HlsLevel[]): QualityLevelOption[] {
    return rawLevels
        .map((level, index): QualityLevelOption => ({
            index,
            height: typeof level?.height === "number" && Number.isFinite(level.height) && level.height > 0 ? level.height : undefined,
            bitrate: typeof level?.bitrate === "number" && Number.isFinite(level.bitrate) && level.bitrate > 0 ? level.bitrate : undefined,
            name: typeof level?.name === "string" && level.name.trim() ? level.name.trim() : undefined,
        }))
        .sort((a, b) => {
            const heightDiff = (b.height ?? 0) - (a.height ?? 0);
            if (heightDiff !== 0)
                return heightDiff;
            const bitrateDiff = (b.bitrate ?? 0) - (a.bitrate ?? 0);
            if (bitrateDiff !== 0)
                return bitrateDiff;
            return b.index - a.index;
        });
}

function formatQualityResolution(level: QualityLevelOption): string | null {
    if (level.height && level.height > 0)
        return `${level.height}p`;
    if (level.name)
        return level.name;
    if (level.bitrate && level.bitrate > 0) {
        const kbps = Math.round(level.bitrate / 1000);
        if (kbps > 0)
            return `${kbps} kbps`;
    }
    return null;
}

interface HlsLibrary {
    default: HlsConstructor;
}

let hlsLibraryPromise: Promise<HlsLibrary> | null = null;

const defaultHlsLoader = (): Promise<HlsLibrary> => {
    if (!hlsLibraryPromise) {
        hlsLibraryPromise = (import("hls.js") as Promise<unknown> as Promise<HlsLibrary>).catch((error) => {
            hlsLibraryPromise = null;
            throw error;
        });
    }
    return hlsLibraryPromise;
};

/**
 * Warms the dynamically imported `hls.js` chunk in parallel with stream-start commands so
 * playback can attach immediately once the server returns the playlist path.
 */
export function preloadHlsModule(): void {
    if (typeof window === "undefined")
        return;
    void defaultHlsLoader().catch(() => {});
}

export default function HLSVideoComponent({
    videoSource,
    selectedNode,
    viewerId,
    hlsLoader = defaultHlsLoader,
    onRetry,
    fillHeight = false,
}: {
    videoSource: string,
    selectedNode: INode,
    /** Per-viewer lease identifier used to keep shared streams alive across operators. */
    viewerId?: string,
    /** Dependency injection used by focused component tests. */
    hlsLoader?: () => Promise<HlsLibrary>,
    /** Requests one fresh server-side stream after a terminal playback error. */
    onRetry?: () => void,
    /** Fit the video element to its container height (dashboard widgets) instead of 500 px. */
    fillHeight?: boolean,
}) {
    const {t} = useLanguage();
    const [autoplayBlocked, setAutoplayBlocked] = useState(false);
    const [playbackState, setPlaybackState] = useState<PlaybackState>("preparing");
    const [errorHttpStatus, setErrorHttpStatus] = useState<401 | 403 | null>(null);
    const [retryGeneration, setRetryGeneration] = useState(0);
    const [qualityLevels, setQualityLevels] = useState<QualityLevelOption[]>([]);
    const [selectedQualityLevel, setSelectedQualityLevel] = useState<number>(-1);
    const [activeQualityLevel, setActiveQualityLevel] = useState<number | null>(null);

    const videoRef = useRef<HTMLVideoElement | null>(null);
    const hlsRef = useRef<HlsInstance | null>(null);
    const playbackAttemptRef = useRef(0);
    const playbackFailureRef = useRef<((message: string, error?: unknown, blockedStatus?: 401 | 403 | null) => void) | null>(null);
    const playbackAttemptStartedRef = useRef<(() => void) | null>(null);
    const autoplayBlockedHandlerRef = useRef<(() => void) | null>(null);

    const handleQualityChange = useCallback((event: React.ChangeEvent<HTMLSelectElement>) => {
        const nextLevel = Number(event.target.value);
        if (!Number.isInteger(nextLevel))
            return;
        setSelectedQualityLevel(nextLevel);
        if (hlsRef.current) {
            hlsRef.current.nextLevel = nextLevel;
        }
    }, []);

    const startPlayback = useCallback(async () => {
        if (!videoRef.current) {
            return;
        }

        playbackAttemptStartedRef.current?.();
        const attempt = ++playbackAttemptRef.current;
        const result = await attemptMediaPlayback(videoRef.current);
        if (attempt !== playbackAttemptRef.current)
            return;
        if (result.status === "started") {
            setAutoplayBlocked(false);
        } else if (result.status === "blocked") {
            setAutoplayBlocked(true);
            autoplayBlockedHandlerRef.current?.();
        } else if (result.status === "failed") {
            const failureHandler = playbackFailureRef.current;
            if (failureHandler)
                failureHandler("Unable to play HLS video", result.error);
            else
                setPlaybackState("error");
        }
    }, []);

    const retryPlayback = useCallback(() => {
        setAutoplayBlocked(false);
        setErrorHttpStatus(null);
        setPlaybackState("preparing");
        if (onRetry)
            onRetry();
        else
            setRetryGeneration((generation) => generation + 1);
    }, [onRetry]);

    const autoRetryAttemptRef = useRef(0);
    const [autoRetryInSeconds, setAutoRetryInSeconds] = useState<number | null>(null);
    useEffect(() => {
        if (playbackState === "playing") {
            autoRetryAttemptRef.current = 0;
            return;
        }
        if (playbackState !== "error" || errorHttpStatus === 401 || errorHttpStatus === 403) {
            setAutoRetryInSeconds(null);
            return;
        }
        const index = Math.min(autoRetryAttemptRef.current, AUTO_RETRY_DELAYS_MS.length - 1);
        const delay = AUTO_RETRY_DELAYS_MS[index];
        setAutoRetryInSeconds(Math.round(delay / 1000));
        const timer = setTimeout(() => {
            autoRetryAttemptRef.current++;
            setAutoRetryInSeconds(null);
            retryPlayback();
        }, delay);
        return () => clearTimeout(timer);
    }, [errorHttpStatus, playbackState, retryPlayback]);

    useEffect(() => {
        if (!videoSource || !selectedNode || !videoRef.current)
            return;

        const video = videoRef.current;
        const src = buildLiveVideoUrl(videoSource, selectedNode);
        let cancelled = false;
        let terminal = false;
        let hls: HlsInstance | null = null;
        let usingNativePlayback = false;
        let nativeLoadedMetadata: (() => void) | null = null;
        let nativeError: (() => void) | null = null;
        let networkRetryTimer: ReturnType<typeof setTimeout> | null = null;
        let mediaRecoveryTimer: ReturnType<typeof setTimeout> | null = null;
        let preparationTimer: ReturnType<typeof setTimeout> | null = null;
        let rebufferOverlayTimer: ReturnType<typeof setTimeout> | null = null;
        let nativeHeartbeatInterval: ReturnType<typeof setInterval> | null = null;
        let networkRetries = 0;
        let mediaRecoveryAttempts = 0;
        let awaitingUserPlayback = false;
        let hasPlayed = false;
        let isBuffering = false;
        let lastProgressTime = 0;
        let lastBwPersistAt: number | null = null;

        setAutoplayBlocked(false);
        setErrorHttpStatus(null);
        setPlaybackState("preparing");
        setQualityLevels([]);
        setSelectedQualityLevel(-1);
        setActiveQualityLevel(null);

        const clearTimer = (timer: ReturnType<typeof setTimeout> | null) => {
            if (timer)
                clearTimeout(timer);
        };

        const clearRebufferOverlayTimer = () => {
            clearTimer(rebufferOverlayTimer);
            rebufferOverlayTimer = null;
        };

        const clearRetryTimers = () => {
            clearTimer(networkRetryTimer);
            clearTimer(mediaRecoveryTimer);
            networkRetryTimer = null;
            mediaRecoveryTimer = null;
        };

        const failPlayback = (message: string, error?: unknown, blockedStatus?: 401 | 403 | null) => {
            if (cancelled || terminal)
                return;
            terminal = true;
            isBuffering = false;
            clearRetryTimers();
            clearRebufferOverlayTimer();
            clearTimer(preparationTimer);
            preparationTimer = null;
            if (nativeHeartbeatInterval) {
                clearInterval(nativeHeartbeatInterval);
                nativeHeartbeatInterval = null;
            }
            setAutoplayBlocked(false);
            hls?.stopLoad();
            video.pause();
            if (usingNativePlayback) {
                video.removeAttribute("src");
                video.load();
            }
            console.error(message, error ?? "");
            setErrorHttpStatus(blockedStatus ?? null);
            setPlaybackState("error");
        };
        playbackFailureRef.current = failPlayback;

        const ensurePreparationTimeout = () => {
            if (preparationTimer || terminal || cancelled)
                return;
            preparationTimer = setTimeout(() => {
                preparationTimer = null;
                failPlayback("Timed out while preparing the HLS stream");
            }, PREPARATION_TIMEOUT_MS);
        };

        const markPreparing = () => {
            if (cancelled || terminal)
                return;
            isBuffering = false;
            clearRebufferOverlayTimer();
            setPlaybackState("preparing");
            if (!awaitingUserPlayback)
                ensurePreparationTimeout();
        };

        const markBuffering = () => {
            if (cancelled || terminal)
                return;
            isBuffering = true;
            clearRebufferOverlayTimer();
            // Do NOT arm PREPARATION_TIMEOUT_MS during mid-stream buffering: temporary
            // cellular dips must never terminate active playback with a false startup timeout.
            setPlaybackState("buffering");
        };

        const resetNetworkRecovery = () => {
            networkRetries = 0;
            clearTimer(networkRetryTimer);
            networkRetryTimer = null;
        };

        const scheduleNetworkRetry = (
            retry: () => void,
            errorMessage: string,
            maxRetries = MAX_NETWORK_RETRIES,
            blockedStatus: 401 | 403 | null = null,
        ) => {
            if (cancelled || terminal)
                return;
            markPreparing();
            if (networkRetryTimer)
                return;
            if (networkRetries >= maxRetries) {
                failPlayback(
                    blockedStatus ? `HLS live video blocked (HTTP ${blockedStatus})` : "HLS network retries exhausted",
                    errorMessage,
                    blockedStatus,
                );
                return;
            }

            const retryDelayMs = hasPlayed ? NETWORK_RETRY_DELAY_MS : INITIAL_NETWORK_RETRY_DELAY_MS;
            networkRetries++;
            console.warn(`HLS stream is not ready; retrying (${networkRetries}/${maxRetries})`, errorMessage);
            networkRetryTimer = setTimeout(() => {
                networkRetryTimer = null;
                if (!cancelled && !terminal)
                    retry();
            }, retryDelayMs);
        };

        const handlePlaybackAttemptStarted = () => {
            awaitingUserPlayback = false;
            if (!hasPlayed)
                ensurePreparationTimeout();
        };

        const handleAutoplayBlocked = () => {
            awaitingUserPlayback = true;
            clearRebufferOverlayTimer();
            clearTimer(preparationTimer);
            preparationTimer = null;
        };
        playbackAttemptStartedRef.current = handlePlaybackAttemptStarted;
        autoplayBlockedHandlerRef.current = handleAutoplayBlocked;

        const markPlaying = () => {
            if (cancelled || terminal)
                return;
            hasPlayed = true;
            isBuffering = false;
            awaitingUserPlayback = false;
            resetNetworkRecovery();
            mediaRecoveryAttempts = 0;
            clearRetryTimers();
            clearRebufferOverlayTimer();
            clearTimer(preparationTimer);
            preparationTimer = null;
            setAutoplayBlocked(false);
            setErrorHttpStatus(null);
            setPlaybackState("playing");
        };

        const handlePlaying = () => {
            lastProgressTime = Number.isFinite(video.currentTime) ? video.currentTime : 0;
            markPlaying();
        };

        const handleTimeUpdate = () => {
            if (cancelled || terminal || video.paused)
                return;
            const currentTime = video.currentTime;
            if (!Number.isFinite(currentTime))
                return;
            if (currentTime < lastProgressTime) {
                lastProgressTime = currentTime;
                return;
            }
            if (video.readyState >= VIDEO_HAVE_FUTURE_DATA
                && currentTime > lastProgressTime + TIMEUPDATE_PROGRESS_EPSILON_SEC) {
                lastProgressTime = currentTime;
                markPlaying();
            }
        };

        const handleWaiting = () => {
            if (cancelled || terminal)
                return;
            if (!hasPlayed) {
                markPreparing();
                return;
            }
            if (!isBuffering && !rebufferOverlayTimer && !preparationTimer) {
                rebufferOverlayTimer = setTimeout(() => {
                    rebufferOverlayTimer = null;
                    markBuffering();
                }, REBUFFER_OVERLAY_DELAY_MS);
            }
        };
        video.addEventListener("playing", handlePlaying);
        video.addEventListener("timeupdate", handleTimeUpdate);
        video.addEventListener("waiting", handleWaiting);
        ensurePreparationTimeout();

        const loadHls = async () => {
            if (typeof window === 'undefined') return;

            const HlsConstructor = (await hlsLoader()).default;
            if (cancelled || terminal)
                return;

            const playlistUrl = new URL(src, window.location.href);
            const hlsjsConfig = {
                // hls.js builds its transmuxer worker by stringifying a bundled function into a
                // blob; after webpack transpilation that code references helpers missing from the
                // worker scope ("o is not defined"), throwing on every page that mounts video.
                // hls.js already falls back to main-thread transmuxing; make that explicit.
                enableWorker: false,
                // Render the single GOP-seeded live0.ts segment immediately (<1 s startup) while
                // preserving generous live latency ceiling and cellular buffer/nudge resilience.
                liveSyncDurationCount: 1,
                liveMaxLatencyDurationCount: 10,
                maxBufferLength: 18,
                backBufferLength: 4,
                maxBufferHole: 1.5,
                nudgeMaxRetry: 8,
                abrBandWidthFactor: 0.85,
                abrBandWidthUpFactor: 0.7,
                abrEwmaDefaultEstimate: computeInitialAbrBandwidthEstimate(
                    typeof window !== "undefined" ? window : undefined,
                ),
                // hls.js defaults testBandwidth=true, which ignores abrEwmaDefaultEstimate and
                // forces level 0 (on-demand cold low.m3u8) first even on LAN / fast 5G. Disable
                // the startup probe so firstAutoLevel uses our initial bandwidth estimate directly:
                // fast links open the GOP-seeded High stream immediately (<1 s) with zero cold
                // substream spin-up, while constrained cellular links select Low directly.
                testBandwidth: false,
                startLevel: -1,
                // Slow-GOP physical camera low.m3u8 long-polls can take up to ~6.5 s for the
                // initial transcoded segment; keep manifest/level timeouts at 10 s.
                manifestLoadingTimeOut: 10_000,
                levelLoadingTimeOut: 10_000,
                xhrSetup: function (xhr: XMLHttpRequest, requestUrl: string) {
                    let isPlaylistOrigin = false;
                    try {
                        isPlaylistOrigin = new URL(requestUrl, playlistUrl).origin === playlistUrl.origin;
                    } catch {
                        // Malformed or non-HTTP resource URLs receive no node
                        // credentials and are left for hls.js to reject.
                    }

                    if (isPlaylistOrigin) {
                        const authHeader = selectedNode.getBasicAuthHeader().Authorization;
                        if (authHeader)
                            xhr.setRequestHeader("Authorization", authHeader);
                        if (viewerId)
                            xhr.setRequestHeader(HLS_VIEWER_ID_HEADER, viewerId);
                        xhr.setRequestHeader("Cache-Control", "no-cache");
                        const isCrossOriginPlaylist = playlistUrl.origin !== window.location.origin;
                        xhr.withCredentials = !(isCrossOriginPlaylist && Boolean(authHeader));
                    } else {
                        xhr.withCredentials = false;
                    }
                },
            };

            if (HlsConstructor.isSupported()) {
                hls = new HlsConstructor(hlsjsConfig);
                hlsRef.current = hls;

                const syncQualityLevels = (manifestData?: {levels?: HlsLevel[]; firstLevel?: number}) => {
                    if (cancelled || terminal || !hls)
                        return;
                    const rawLevels = Array.isArray(hls.levels) && hls.levels.length > 0
                        ? hls.levels
                        : Array.isArray(manifestData?.levels)
                            ? manifestData.levels
                            : [];
                    const sorted = sortQualityLevelsHighToLow(rawLevels);
                    setQualityLevels(sorted);
                    if (sorted.length <= 1) {
                        setActiveQualityLevel(null);
                        setSelectedQualityLevel(-1);
                        return;
                    }
                    const initialActive =
                        typeof hls.currentLevel === "number" && hls.currentLevel >= 0
                            ? hls.currentLevel
                            : typeof manifestData?.firstLevel === "number" && manifestData.firstLevel >= 0
                                ? manifestData.firstLevel
                                : null;
                    if (initialActive !== null) {
                        setActiveQualityLevel(initialActive);
                    }
                };

                hls.on(HlsConstructor.Events.ERROR, (_event: string, data: any) => {
                    if (cancelled || terminal)
                        return;

                    const errorMessage = data?.error?.message || data?.details || "Unknown HLS error";
                    const responseCode = Number(data?.response?.code ?? data?.networkDetails?.status ?? 0);
                    const blockedHttpCode: 401 | 403 | null =
                        responseCode === 401 || responseCode === 403 ? responseCode : null;
                    if (data?.type === "networkError" && data?.fatal) {
                        scheduleNetworkRetry(
                            () => {
                                if (hls) {
                                    hls.loadSource(src);
                                    hls.startLoad();
                                }
                            },
                            errorMessage,
                            blockedHttpCode ? MAX_AUTH_NETWORK_RETRIES : MAX_NETWORK_RETRIES,
                            blockedHttpCode,
                        );
                        return;
                    }

                    if (data?.type === "mediaError" && data?.fatal) {
                        markPreparing();
                        if (mediaRecoveryTimer)
                            return;
                        if (mediaRecoveryAttempts >= MAX_MEDIA_RECOVERY_ATTEMPTS) {
                            failPlayback("HLS media recovery attempts exhausted", errorMessage);
                            return;
                        }

                        mediaRecoveryAttempts++;
                        mediaRecoveryTimer = setTimeout(() => {
                            mediaRecoveryTimer = null;
                            if (cancelled || terminal || !hls)
                                return;
                            if (mediaRecoveryAttempts === 2)
                                hls.swapAudioCodec();
                            hls.recoverMediaError();
                        }, MEDIA_RECOVERY_DELAY_MS * mediaRecoveryAttempts);
                        return;
                    }

                    if (data?.fatal)
                        failPlayback("Fatal HLS playback error", errorMessage);
                });

                hls.on(HlsConstructor.Events.MANIFEST_PARSED, (_event: string, data?: {levels?: HlsLevel[]; firstLevel?: number}) => {
                    if (cancelled || terminal)
                        return;
                    resetNetworkRecovery();
                    mediaRecoveryAttempts = 0;
                    syncQualityLevels(data);
                    void startPlayback();
                });

                if (HlsConstructor.Events.LEVEL_SWITCHED) {
                    hls.on(HlsConstructor.Events.LEVEL_SWITCHED, (_event: string, data?: {level?: number}) => {
                        if (cancelled || terminal || !hls)
                            return;
                        if (Array.isArray(hls.levels) && hls.levels.length > 0) {
                            setQualityLevels(sortQualityLevelsHighToLow(hls.levels));
                        }
                        const switchedLevel =
                            typeof data?.level === "number"
                                ? data.level
                                : typeof hls.currentLevel === "number"
                                    ? hls.currentLevel
                                    : -1;
                        if (switchedLevel >= 0) {
                            setActiveQualityLevel(switchedLevel);
                        }
                    });
                }

                if (HlsConstructor.Events.FRAG_LOADED) {
                    hls.on(HlsConstructor.Events.FRAG_LOADED, () => {
                        if (cancelled || terminal || !hls)
                            return;
                        const estimate = hls.bandwidthEstimate;
                        if (typeof estimate !== "number" || !Number.isFinite(estimate) || estimate <= 0)
                            return;
                        const now = Date.now();
                        if (lastBwPersistAt !== null && now - lastBwPersistAt < BW_ESTIMATE_PERSIST_INTERVAL_MS)
                            return;
                        lastBwPersistAt = now;
                        const bps = clampBandwidthEstimateBps(Math.round(estimate));
                        try {
                            window.sessionStorage.setItem(
                                HLS_BW_ESTIMATE_STORAGE_KEY,
                                JSON.stringify({bps, ts: now}),
                            );
                        } catch {
                            // Ignore storage quota or private-browsing restrictions.
                        }
                    });
                }

                hls.loadSource(src);
                hls.attachMedia(video);
            } else if (video.canPlayType('application/vnd.apple.mpegURL')) {
                usingNativePlayback = true;
                if (viewerId) {
                    void sendHlsViewerState(videoSource, selectedNode, viewerId, "heartbeat");
                    nativeHeartbeatInterval = setInterval(() => {
                        if (!cancelled && !terminal) {
                            void sendHlsViewerState(videoSource, selectedNode, viewerId, "heartbeat");
                        }
                    }, NATIVE_VIEWER_HEARTBEAT_MS);
                }
                const loadNativeSource = () => {
                    if (cancelled || terminal)
                        return;
                    video.src = src;
                    video.load();
                };
                nativeLoadedMetadata = () => {
                    if (cancelled || terminal)
                        return;
                    resetNetworkRecovery();
                    void startPlayback();
                };
                nativeError = () => scheduleNetworkRetry(
                    loadNativeSource,
                    video.error?.message || "Native HLS stream is not ready",
                );
                video.addEventListener("loadedmetadata", nativeLoadedMetadata);
                video.addEventListener("error", nativeError);
                loadNativeSource();
            } else {
                failPlayback("HLS playback is not supported by this browser");
            }
        };

        void loadHls().catch((error) => {
            failPlayback("Unable to initialize HLS playback", error);
        });

        return () => {
            cancelled = true;
            playbackAttemptRef.current++;
            if (playbackFailureRef.current === failPlayback)
                playbackFailureRef.current = null;
            if (playbackAttemptStartedRef.current === handlePlaybackAttemptStarted)
                playbackAttemptStartedRef.current = null;
            if (autoplayBlockedHandlerRef.current === handleAutoplayBlocked)
                autoplayBlockedHandlerRef.current = null;
            clearRetryTimers();
            clearRebufferOverlayTimer();
            clearTimer(preparationTimer);
            if (nativeHeartbeatInterval) {
                clearInterval(nativeHeartbeatInterval);
                nativeHeartbeatInterval = null;
            }
            video.removeEventListener("playing", handlePlaying);
            video.removeEventListener("timeupdate", handleTimeUpdate);
            video.removeEventListener("waiting", handleWaiting);
            if (nativeLoadedMetadata)
                video.removeEventListener("loadedmetadata", nativeLoadedMetadata);
            if (nativeError)
                video.removeEventListener("error", nativeError);
            if (hlsRef.current === hls)
                hlsRef.current = null;
            hls?.destroy();
            video.pause();
            video.removeAttribute("src");
            video.load();
        }

    }, [videoSource, selectedNode, viewerId, retryGeneration, hlsLoader, startPlayback]);

    const showQualitySelector = qualityLevels.length > 1 && playbackState !== "error";
    const activeQualityOption = activeQualityLevel !== null
        ? qualityLevels.find((level) => level.index === activeQualityLevel) ?? null
        : null;
    const activeQualityRank = activeQualityOption
        ? qualityLevels.indexOf(activeQualityOption)
        : -1;
    const activeAutoSuffix = activeQualityOption
        ? (formatQualityResolution(activeQualityOption)
            ?? (activeQualityRank === 0
                ? t("liveVideoQualityHigh")
                : activeQualityRank === qualityLevels.length - 1
                    ? t("liveVideoQualityLow")
                    : null))
        : null;
    const autoOptionLabel = selectedQualityLevel === -1 && activeAutoSuffix
        ? t("liveVideoQualityAutoActive", {label: activeAutoSuffix})
        : t("liveVideoQualityAuto");

    const formatTierOptionLabel = (level: QualityLevelOption, rank: number): string => {
        const resolution = formatQualityResolution(level);
        if (rank === 0) {
            const highLabel = t("liveVideoQualityHigh");
            return resolution ? `${highLabel} (${resolution})` : highLabel;
        }
        if (rank === qualityLevels.length - 1) {
            const lowLabel = t("liveVideoQualityLow");
            return resolution ? `${lowLabel} (${resolution})` : lowLabel;
        }
        return resolution ?? `#${rank + 1}`;
    };

    return (
        <Box sx={{position: "relative", width: "100%", ...(fillHeight && {height: "100%"})}}>
            <video
                id="video"
                ref={videoRef}
                width="100%"
                height={fillHeight ? undefined : "500px"}
                autoPlay
                controls
                muted
                playsInline
                style={fillHeight
                    ? {backgroundColor: "black", display: "block", width: "100%", height: "100%", objectFit: "contain"}
                    : {backgroundColor: "black"}}
            />
            {playbackState === "preparing" && (
                <Box
                    data-testid="live-video-preparing"
                    role="status"
                    aria-live="polite"
                    sx={{
                        alignItems: "center",
                        backgroundColor: "rgba(0, 0, 0, 0.72)",
                        color: "white",
                        display: "flex",
                        flexDirection: "column",
                        gap: 1.5,
                        inset: 0,
                        justifyContent: "center",
                        position: "absolute",
                    }}
                >
                    <CircularProgress color="inherit" size={28} aria-hidden="true"/>
                    <Typography align="center">{t("liveVideoPreparing")}</Typography>
                    {autoplayBlocked && (
                        <Button onClick={() => void startPlayback()} variant="contained">
                            {t("play")}
                        </Button>
                    )}
                </Box>
            )}
            {playbackState === "buffering" && (
                <Box
                    sx={{
                        alignItems: "center",
                        display: "flex",
                        inset: 0,
                        justifyContent: "center",
                        p: 1.5,
                        pointerEvents: "none",
                        position: "absolute",
                    }}
                >
                    <Box
                        data-testid="live-video-buffering"
                        role="status"
                        aria-live="polite"
                        sx={{
                            alignItems: "center",
                            backgroundColor: "rgba(0, 0, 0, 0.76)",
                            border: "1px solid rgba(255, 255, 255, 0.22)",
                            borderRadius: "999px",
                            color: "#ffffff",
                            display: "inline-flex",
                            gap: 1,
                            maxWidth: "100%",
                            pointerEvents: "none",
                            px: 1.75,
                            py: 0.75,
                        }}
                    >
                        <CircularProgress color="inherit" size={16} aria-hidden="true"/>
                        <Typography variant="body2" sx={{color: "inherit", fontWeight: 500}}>
                            {t("liveVideoBuffering")}
                        </Typography>
                    </Box>
                </Box>
            )}
            {showQualitySelector && (
                <Box
                    component="select"
                    data-testid="live-video-quality-select"
                    aria-label={t("liveVideoQuality")}
                    value={String(selectedQualityLevel)}
                    onChange={handleQualityChange}
                    sx={{
                        backgroundColor: "rgba(15, 23, 42, 0.82)",
                        border: "1px solid rgba(255, 255, 255, 0.32)",
                        borderRadius: "6px",
                        color: "#ffffff",
                        colorScheme: "dark",
                        cursor: "pointer",
                        fontFamily: "inherit",
                        fontSize: "0.8125rem",
                        fontWeight: 500,
                        insetBlockStart: 8,
                        insetInlineEnd: 8,
                        lineHeight: 1.2,
                        maxInlineSize: "calc(100% - 16px)",
                        minBlockSize: "32px",
                        minInlineSize: "32px",
                        position: "absolute",
                        px: 1.25,
                        py: 0.5,
                        zIndex: 2,
                        "&:hover": {
                            backgroundColor: "rgba(15, 23, 42, 0.94)",
                            borderColor: "rgba(255, 255, 255, 0.55)",
                        },
                        "&:focus-visible": {
                            outline: "2px solid #90caf9",
                            outlineOffset: "2px",
                        },
                        "@media (pointer: coarse)": {
                            minBlockSize: "44px",
                            minInlineSize: "44px",
                        },
                    }}
                >
                    <option value="-1" style={{backgroundColor: "#1a1a1a", color: "#ffffff"}}>
                        {autoOptionLabel}
                    </option>
                    {qualityLevels.map((level, rank) => (
                        <option
                            key={level.index}
                            value={String(level.index)}
                            style={{backgroundColor: "#1a1a1a", color: "#ffffff"}}
                        >
                            {formatTierOptionLabel(level, rank)}
                        </option>
                    ))}
                </Box>
            )}
            {playbackState === "error" && (
                <Box
                    data-testid="live-video-error"
                    role="alert"
                    sx={{
                        alignItems: "center",
                        backgroundColor: "rgba(0, 0, 0, 0.82)",
                        color: "white",
                        display: "flex",
                        flexDirection: "column",
                        gap: 2,
                        inset: 0,
                        justifyContent: "center",
                        position: "absolute",
                    }}
                >
                    <Typography align="center" sx={{px: 2, maxWidth: 460}}>
                        {errorHttpStatus
                            ? t("liveVideoBlockedError", {code: errorHttpStatus})
                            : t("liveVideoPlaybackError")}
                    </Typography>
                    {autoRetryInSeconds !== null && (
                        <Typography align="center" variant="body2" data-testid="live-video-auto-retry">
                            {t("liveVideoAutoRetry", {seconds: autoRetryInSeconds})}
                        </Typography>
                    )}
                    <Button onClick={retryPlayback} variant="contained">
                        {t("retry")}
                    </Button>
                </Box>
            )}
        </Box>
    )
}
