/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

export interface HlsLevel {
    height?: number;
    width?: number;
    bitrate?: number;
    name?: string;
}

export interface HlsInstance {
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

export interface HlsConstructor {
    new(config: Record<string, unknown>): HlsInstance;
    isSupported(): boolean;
    Events: {
        ERROR: string;
        MANIFEST_PARSED: string;
        LEVEL_SWITCHED?: string;
        FRAG_LOADED?: string;
    };
}

export interface HlsLibrary {
    default: HlsConstructor;
}

export const HLS_IDLE_PREFETCH_TIMEOUT_MS = 2_500;

interface NetworkConnectionLike {
    saveData?: unknown;
    effectiveType?: unknown;
}

interface IdleCallbackWindowLike {
    navigator?: Navigator | {
        connection?: NetworkConnectionLike;
    };
    requestIdleCallback?: (
        callback: (deadline?: unknown) => void,
        options?: {timeout?: number},
    ) => number;
    cancelIdleCallback?: (handle: number) => void;
    setTimeout: typeof setTimeout;
    clearTimeout: typeof clearTimeout;
}

let hlsLibraryPromise: Promise<HlsLibrary> | null = null;

/**
 * Dynamically imports the `hls.js` chunk once and caches the resulting promise.
 * If a transient network error rejects the chunk load, the singleton resets so
 * a subsequent call can retry cleanly.
 */
export function loadHlsModule(): Promise<HlsLibrary> {
    if (!hlsLibraryPromise) {
        hlsLibraryPromise = (import("hls.js") as Promise<unknown> as Promise<HlsLibrary>).catch((error) => {
            hlsLibraryPromise = null;
            throw error;
        });
    }
    return hlsLibraryPromise;
}

/**
 * Unconditionally warms the dynamically imported `hls.js` chunk when the user
 * is actively opening live video (e.g. in parallel with stream-start commands).
 */
export function preloadHlsModule(): void {
    if (typeof window === "undefined")
        return;
    void loadHlsModule().catch(() => {});
}

/**
 * Returns false when the browser signals constrained or metered cellular links
 * (`saveData: true`, `2g`, or `slow-2g`) so opportunistic chunk prefetching
 * never consumes scarce data without user intent.
 */
export function shouldPrefetchHlsModule(
    win?: Pick<IdleCallbackWindowLike, "navigator"> | null,
): boolean {
    const targetWin = arguments.length === 0
        ? (typeof window !== "undefined" ? window : undefined)
        : win;
    if (!targetWin)
        return false;
    try {
        const connection = (targetWin.navigator as {connection?: NetworkConnectionLike} | undefined)?.connection;
        if (connection) {
            if (connection.saveData === true)
                return false;
            if (connection.effectiveType === "2g" || connection.effectiveType === "slow-2g")
                return false;
        }
    } catch {
        // Ignore restricted navigator.connection access and allow prefetching.
    }
    return true;
}

let customPrefetchPromise: Promise<unknown> | null = null;

/**
 * Idempotent singleton prefetch of the lazy `hls.js` chunk for non-constrained links.
 * Returns null without loading when skipped due to `saveData` or `2g`/`slow-2g`.
 */
export function prefetchHlsModule(options?: {
    win?: Pick<IdleCallbackWindowLike, "navigator"> | undefined;
    loader?: () => Promise<unknown>;
}): Promise<unknown> | null {
    const win = options && "win" in options
        ? options.win
        : (typeof window !== "undefined" ? window : undefined);
    if (!shouldPrefetchHlsModule(win))
        return null;

    if (!options?.loader) {
        return loadHlsModule();
    }

    if (!customPrefetchPromise) {
        let invocation: Promise<unknown>;
        try {
            invocation = Promise.resolve(options.loader());
        } catch (error) {
            return Promise.reject(error);
        }
        customPrefetchPromise = invocation.catch((error) => {
            customPrefetchPromise = null;
            throw error;
        });
    }
    return customPrefetchPromise;
}

/**
 * Schedules a low-impact idle prefetch of the lazy `hls.js` chunk using
 * `requestIdleCallback` (with a 2.5 s fallback timeout) and returns a cleanup
 * function that cancels the pending callback on unmount.
 */
export function scheduleIdleHlsPrefetch(options?: {
    win?: IdleCallbackWindowLike;
    timeoutMs?: number;
    loader?: () => Promise<unknown>;
}): () => void {
    const win = options?.win ?? (typeof window !== "undefined" ? (window as unknown as IdleCallbackWindowLike) : undefined);
    const timeoutMs = options?.timeoutMs ?? HLS_IDLE_PREFETCH_TIMEOUT_MS;
    if (!win || !shouldPrefetchHlsModule(win)) {
        return () => {};
    }

    let cancelled = false;
    const trigger = () => {
        if (cancelled)
            return;
        void prefetchHlsModule({win, loader: options?.loader})?.catch(() => {});
    };

    if (typeof win.requestIdleCallback === "function") {
        const idleHandle = win.requestIdleCallback(trigger, {timeout: timeoutMs});
        return () => {
            cancelled = true;
            if (typeof win.cancelIdleCallback === "function") {
                win.cancelIdleCallback(idleHandle);
            }
        };
    }

    const timer = win.setTimeout(trigger, timeoutMs);
    return () => {
        cancelled = true;
        win.clearTimeout(timer);
    };
}

/** Resets cached prefetch promises between isolated unit tests. */
export function resetHlsPrefetchForTesting(): void {
    hlsLibraryPromise = null;
    customPrefetchPromise = null;
}
