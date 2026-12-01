/**
 * Resolve the Fetch API `credentials` mode for OSCAR node requests.
 *
 * Cross-origin requests carrying an explicit `Authorization` header (Bearer
 * Federation Token or Basic credentials) authenticate via the header rather than
 * cross-site cookies. Using `"same-origin"` for those requests prevents browsers
 * from requiring `Access-Control-Allow-Credentials: true` on peers whose CORS
 * policy disables wildcard credentials (H-8), while preserving `"include"` for
 * same-origin requests and explicit-allowlist cookie sessions.
 */
export function hasAuthorizationHeader(
    headers?: HeadersInit | Record<string, string> | null,
): boolean {
    if (!headers) {
        return false;
    }
    if (typeof Headers !== "undefined" && headers instanceof Headers) {
        const value = headers.get("authorization");
        return typeof value === "string" && value.trim().length > 0;
    }
    if (Array.isArray(headers)) {
        return headers.some(
            ([key, value]) =>
                typeof key === "string"
                && key.toLowerCase() === "authorization"
                && typeof value === "string"
                && value.trim().length > 0,
        );
    }
    for (const [key, value] of Object.entries(headers as Record<string, unknown>)) {
        if (
            key.toLowerCase() === "authorization"
            && typeof value === "string"
            && value.trim().length > 0
        ) {
            return true;
        }
    }
    return false;
}

export function isCrossOriginUrl(url?: string | URL | null): boolean {
    if (!url || typeof window === "undefined" || !window.location?.origin) {
        return false;
    }
    try {
        const parsed = typeof url === "string"
            ? new URL(url, window.location.href)
            : url;
        return parsed.origin !== window.location.origin;
    } catch {
        return false;
    }
}

export function resolveFetchCredentials(
    url?: string | URL | null,
    headers?: HeadersInit | Record<string, string> | null,
): RequestCredentials {
    if (isCrossOriginUrl(url) && hasAuthorizationHeader(headers)) {
        return "same-origin";
    }
    return "include";
}
