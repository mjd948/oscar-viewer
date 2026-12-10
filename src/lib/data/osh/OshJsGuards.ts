/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import ConnectedSystemsApi from "osh-js/source/core/consysapi/ConnectedSystemsApi.js";
import SensorWebApi from "osh-js/source/core/sweapi/SensorWebApi.js";
import {resolveFetchCredentials} from "@/lib/data/osh/FetchCredentials";

const FETCH_AS_JSON_GUARD_INSTALLED = Symbol.for("oscar.oshJs.fetchAsJsonGuardInstalled");

type BaseUrlCarrier = {
    baseUrl?: (() => unknown) | unknown;
    getHeaders?: () => Record<string, string>;
};

export type HttpStatusError = Error & {
    response?: Response;
    status?: number;
};

/**
 * Safely resolves an `osh-js` API client's base URL without throwing if the
 * receiver is null/undefined (e.g., during teardown or unconfigured node state).
 */
export function safeResolveApiBaseUrl(apiClient: BaseUrlCarrier | null | undefined): string | null {
    if (!apiClient || typeof apiClient !== "object") {
        return null;
    }
    try {
        const candidate = typeof apiClient.baseUrl === "function"
            ? apiClient.baseUrl()
            : apiClient.baseUrl;
        if (typeof candidate === "string") {
            const trimmed = candidate.trim();
            return trimmed.length > 0 ? trimmed : null;
        }
    } catch {
        // Ignore errors thrown by partially torn-down clients
    }
    return null;
}

/**
 * Returns true when an HTTP status code or rejected error reflects transient
 * backend shutdown, restart, or Academy session teardown (`502`/`503`/`504`).
 */
export function isServiceUnavailableStatusOrError(errorOrStatus: unknown): boolean {
    if (typeof errorOrStatus === "number") {
        return errorOrStatus === 502 || errorOrStatus === 503 || errorOrStatus === 504;
    }
    if (!errorOrStatus || typeof errorOrStatus !== "object") {
        if (typeof errorOrStatus === "string") {
            return /\b(?:got\s+)?50[234]\b/i.test(errorOrStatus);
        }
        return false;
    }
    const candidate = errorOrStatus as {
        status?: unknown;
        response?: {status?: unknown} | null;
        message?: unknown;
    };
    if (isServiceUnavailableStatusOrError(candidate.status)) {
        return true;
    }
    if (candidate.response && isServiceUnavailableStatusOrError(candidate.response.status)) {
        return true;
    }
    if (typeof candidate.message === "string" && /\b(?:got\s+)?50[234]\b/i.test(candidate.message)) {
        return true;
    }
    return false;
}

function createGuardedFetchAsJson() {
    return function guardedFetchAsJson(
        this: BaseUrlCarrier | null | undefined,
        apiUrl: string,
        queryString?: string,
    ): Promise<any> {
        const baseUrl = safeResolveApiBaseUrl(this);
        if (!baseUrl) {
            return Promise.reject(new Error("ConSys API client baseUrl is unavailable"));
        }

        const pathSuffix = typeof apiUrl === "string" ? apiUrl : "";
        const hasQuery = typeof queryString === "string" && queryString.length > 0;
        const fullUrl = hasQuery ? `${baseUrl}${pathSuffix}?${queryString}` : `${baseUrl}${pathSuffix}`;

        let headers: Record<string, string> = {};
        if (this && typeof this.getHeaders === "function") {
            try {
                headers = this.getHeaders() ?? {};
            } catch {
                headers = {};
            }
        }

        if (typeof fetch !== "function") {
            return Promise.reject(new Error("Fetch API is unavailable"));
        }

        return fetch(fullUrl, {
            method: "GET",
            credentials: resolveFetchCredentials(fullUrl, headers),
            headers,
        }).then((response) => {
            if (!response.ok) {
                // Use the lexically captured baseUrl (never `this.baseUrl()` inside a
                // detached callback, which throws TypeError on HTTP 503 during teardown).
                const err: HttpStatusError = new Error(
                    `Got ${response.status} response from ${baseUrl}`,
                );
                err.response = response;
                err.status = response.status;
                throw err;
            }
            return response.json();
        });
    };
}

function patchPrototypeFetchAsJson(proto: Record<PropertyKey, any> | null | undefined): void {
    if (!proto || typeof proto !== "object") {
        return;
    }
    if (proto[FETCH_AS_JSON_GUARD_INSTALLED]) {
        return;
    }
    proto.fetchAsJson = createGuardedFetchAsJson();
    Object.defineProperty(proto, FETCH_AS_JSON_GUARD_INSTALLED, {
        value: true,
        enumerable: false,
        configurable: false,
        writable: false,
    });
}

/**
 * Idempotently patches pinned `osh-js` `ConnectedSystemsApi.prototype.fetchAsJson`
 * and `SensorWebApi.prototype.fetchAsJson`.
 *
 * In pinned `osh-js`, `fetchAsJson` invokes `this.baseUrl()` inside a non-arrow
 * `.then(function (response) { ... })` error handler, where `this` is `undefined`
 * under strict ES modules. Any non-OK response (such as `HTTP 503` during Academy
 * `End Session` or server restart/teardown) therefore throws
 * `TypeError: Cannot read properties of undefined (reading 'baseUrl')` instead of
 * a structured HTTP error carrying `err.response`.
 */
export function installOshJsFetchAsJsonGuard(): void {
    patchPrototypeFetchAsJson(ConnectedSystemsApi?.prototype);
    patchPrototypeFetchAsJson(SensorWebApi?.prototype);
}
