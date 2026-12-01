import {
    hasAuthorizationHeader,
    isCrossOriginUrl,
    resolveFetchCredentials,
} from "@/lib/data/osh/FetchCredentials";

describe("FetchCredentials (H-8 CORS federation compatibility)", () => {
    it("detects explicit Authorization headers across all HeadersInit shapes", () => {
        expect(hasAuthorizationHeader({Authorization: "Bearer oscar_fed_demo"})).to.equal(true);
        expect(hasAuthorizationHeader({authorization: "Basic dXNlcjpwYXNz"})).to.equal(true);
        expect(hasAuthorizationHeader(new Headers({Authorization: "Bearer oscar_fed_demo"}))).to.equal(true);
        expect(hasAuthorizationHeader([["Authorization", "Bearer oscar_fed_demo"]])).to.equal(true);
        expect(hasAuthorizationHeader({})).to.equal(false);
        expect(hasAuthorizationHeader({Authorization: "   "})).to.equal(false);
        expect(hasAuthorizationHeader(undefined)).to.equal(false);
    });

    it("uses same-origin for cross-origin Authorization requests and preserves include for same-origin or cookie-only requests", () => {
        const peerUrl = "https://peer-site.example.invalid/sensorhub/api";
        const sameOriginUrl = `${window.location.origin}/sensorhub/api`;
        const relativeUrl = "/sensorhub/buckets/videos/media/abc";

        expect(isCrossOriginUrl(peerUrl)).to.equal(true);
        expect(isCrossOriginUrl(sameOriginUrl)).to.equal(false);
        expect(isCrossOriginUrl(relativeUrl)).to.equal(false);

        // Cross-origin Mode 2 Federation Token / Basic auth -> same-origin (no ACAC: true required)
        expect(resolveFetchCredentials(peerUrl, {Authorization: "Bearer oscar_fed_token"})).to.equal("same-origin");
        expect(resolveFetchCredentials(peerUrl, {Authorization: "Basic dXNlcjpwYXNz"})).to.equal("same-origin");

        // Cross-origin cookie-only (explicit corsAllowedOrigins allowlist) -> include
        expect(resolveFetchCredentials(peerUrl, {Accept: "application/json"})).to.equal("include");

        // Same-origin (Modes 1, 2, 3) -> include regardless of Authorization header
        expect(resolveFetchCredentials(sameOriginUrl, {Authorization: "Basic dXNlcjpwYXNz"})).to.equal("include");
        expect(resolveFetchCredentials(relativeUrl, {Authorization: "Basic dXNlcjpwYXNz"})).to.equal("include");
        expect(resolveFetchCredentials(relativeUrl, {})).to.equal("include");
    });
});
