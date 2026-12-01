import React from "react";
import L from "leaflet";
import {strToU8, zipSync} from "fflate";
import {LanguageProvider, buildLanguageCookieString} from "../../src/app/contexts/LanguageContext";
import UsersAccessManager from "../../src/app/_components/users/UsersAccessManager";
import {
    buildChangeOwnPasswordPayload,
    isExternalSsoAuthSource,
} from "../../src/lib/data/oscar/AuthSessionApi";
import {
    buildOfflineMapLayerLabel,
    buildPmTilesAttribution,
    createLeafletPmTilesLayer,
    resolveAbsolutePmTilesUrl,
} from "../../src/app/_components/maps/PmTilesLayerFactory";
import {readLocalUffEntryBytes} from "../../src/lib/data/oscar/UffClientArchive";
import {redactSupportText} from "../../src/lib/data/oscar/SupportDiagnostics";
import {resolveSandboxLaunchTarget} from "../../src/lib/data/oscar/TrainingSandboxApi";
import {buildSafeAttachmentUrl} from "../../src/app/_components/adjudication/AdjudicationLog";
import {escapeCsvCell} from "../../src/app/_components/users/OnboardingInviteDialogs";

describe("OSCAR Viewer 4.0 Security Hardening", () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.localStorage.setItem("language", "en");
    });

    it("HTML-escapes offline PMTiles displayName and fileName in Leaflet layer control & attribution (H-7)", () => {
        const xssPayload = `<img src=x onerror="window.__oscarXssTriggered=true">Map & "Test"`;
        (window as any).__oscarXssTriggered = false;

        const attribution = buildPmTilesAttribution({displayName: xssPayload, fileName: "safe.pmtiles"});
        const layerLabel = buildOfflineMapLayerLabel({displayName: xssPayload, fileName: "safe.pmtiles"});

        expect(attribution).not.to.include("<img");
        expect(attribution).to.include("&lt;img src=x onerror=&quot;window.__oscarXssTriggered=true&quot;&gt;");
        expect(layerLabel).to.equal(
            "Offline: &lt;img src=x onerror=&quot;window.__oscarXssTriggered=true&quot;&gt;Map &amp; &quot;Test&quot;",
        );

        // Fallback to fileName must also be escaped
        const fileNameAttr = buildPmTilesAttribution({displayName: "", fileName: `<svg onload=alert(1)>.pmtiles`});
        const fileNameLabel = buildOfflineMapLayerLabel({displayName: "", fileName: `<svg onload=alert(1)>.pmtiles`});
        expect(fileNameAttr).not.to.include("<svg");
        expect(fileNameLabel).not.to.include("<svg");

        // Verify live Leaflet L.control.layers + attribution sinks render zero injected elements
        const host = document.createElement("div");
        host.style.width = "320px";
        host.style.height = "200px";
        document.body.appendChild(host);
        try {
            const map = L.map(host, {center: [35.9, -84.2], zoom: 10});
            const pmLayer = createLeafletPmTilesLayer(
                {
                    active: true,
                    displayName: xssPayload,
                    fileName: "evil.pmtiles",
                    tileUrl: "/sensorhub/oscar/extensions/maps/tiles/evil.pmtiles",
                    tileType: "png",
                    maxZoom: 14,
                },
                "en",
            );
            expect(pmLayer).to.not.equal(null);
            expect((pmLayer as any).options?.attribution).to.equal(attribution);

            const attrProbeLayer = L.gridLayer({attribution: (pmLayer as any).options?.attribution});
            attrProbeLayer.addTo(map);
            L.control.layers({[layerLabel]: attrProbeLayer}, {}).addTo(map);
            const layersCtrl = host.querySelector(".leaflet-control-layers");
            const attrCtrl = host.querySelector(".leaflet-control-attribution");
            expect(layersCtrl).to.not.equal(null);
            expect(attrCtrl).to.not.equal(null);
            expect(layersCtrl!.querySelectorAll("img, svg, script").length).to.equal(0);
            expect(attrCtrl!.querySelectorAll("img, script, svg:not(.leaflet-attribution-flag)").length).to.equal(0);
            expect(layersCtrl!.textContent).to.include(`<img src=x onerror="window.__oscarXssTriggered=true">`);
            expect(attrCtrl!.textContent).to.include(`<img src=x onerror="window.__oscarXssTriggered=true">`);
            expect((window as any).__oscarXssTriggered).to.equal(false);
            map.remove();
        } finally {
            host.remove();
        }

        // Unsafe PMTiles tileUrl schemes and protocol-relative URLs are rejected
        expect(resolveAbsolutePmTilesUrl("javascript:alert(1)")).to.equal("");
        expect(resolveAbsolutePmTilesUrl("data:application/octet-stream,abc")).to.equal("");
        expect(resolveAbsolutePmTilesUrl("//evil.example/a.pmtiles")).to.equal("");
        expect(
            createLeafletPmTilesLayer(
                {active: true, displayName: "Bad", tileUrl: "javascript:alert(1)", tileType: "mvt"},
                "en",
            ),
        ).to.equal(null);
    });

    it("sends currentPassword + newPassword with JSON and X-Requested-With headers on voluntary password change (H-1)", () => {
        expect(isExternalSsoAuthSource("oidc")).to.equal(true);
        expect(isExternalSsoAuthSource("OIDC")).to.equal(true);
        expect(isExternalSsoAuthSource("tunnel")).to.equal(true);
        expect(isExternalSsoAuthSource("local")).to.equal(false);
        expect(isExternalSsoAuthSource("passkey")).to.equal(false);
        expect(isExternalSsoAuthSource(undefined)).to.equal(false);

        expect(() => buildChangeOwnPasswordPayload("", "NewLongPassword!2026")).to.throw("Current password");
        expect(buildChangeOwnPasswordPayload(" OldPass!2026 ", " NewPass!202699 ")).to.deep.equal({
            currentPassword: " OldPass!2026 ",
            newPassword: " NewPass!202699 ",
        });

        cy.intercept({method: "GET", pathname: "/sensorhub/session"}, {
            statusCode: 200,
            body: {
                username: "local.op",
                displayName: "Local Operator",
                primaryRole: "operator",
                roles: ["operator"],
                isAdmin: false,
                canAdjudicate: true,
                isReadOnly: false,
                allowedViews: [],
                mustChangePassword: false,
                passkeyUserId: "dXNlcl9sb2NhbA",
                passkeyCount: 0,
                authSource: "local",
                keepSignedIn: true,
                idleTimeoutSeconds: 0,
                absoluteTimeoutSeconds: 0,
                rpId: "oscar.local",
                rpIdSupported: true,
            },
        }).as("getLocalSession");

        cy.intercept({method: "GET", pathname: "/sensorhub/session/account/passkeys"}, {
            statusCode: 200,
            body: {
                rpId: "oscar.local",
                rpIdSupported: true,
                passkeyUserId: "dXNlcl9sb2NhbA",
                acceptedCredentialIds: [],
                passkeys: [],
            },
        }).as("getPasskeys");

        cy.intercept({method: "POST", pathname: "/sensorhub/session/account/password"}, (req) => {
            expect(req.headers["x-requested-with"]).to.equal("XMLHttpRequest");
            expect(String(req.headers["content-type"] || "")).to.include("application/json");
            expect(req.body).to.deep.equal({
                currentPassword: "CurrentLocalPass!2026",
                newPassword: "UpdatedLocalPass!202699",
            });
            req.reply({statusCode: 200, body: {updated: true}});
        }).as("changePassword");

        cy.mount(
            <LanguageProvider>
                <UsersAccessManager />
            </LanguageProvider>,
        );

        cy.wait(["@getLocalSession", "@getPasskeys"]);
        cy.get('[data-testid="local-password-change-card"]').should("be.visible");
        cy.get('[data-testid="sso-managed-password-notice"]').should("not.exist");

        cy.get('[data-testid="current-password-input"]').type("CurrentLocalPass!2026");
        cy.get('[data-testid="new-password-input"]').type("UpdatedLocalPass!202699");
        cy.get('[data-testid="confirm-password-input"]').type("UpdatedLocalPass!202699");
        cy.get('[data-testid="update-password-btn"]').click();

        cy.wait("@changePassword");
        cy.contains("Your password has been updated.").should("be.visible");
    });

    (["oidc", "tunnel"] as const).forEach((ssoSource) => {
        it(`hides local password change form for ${ssoSource} SSO users and omits local credential actions in Admin table (H-1)`, () => {
            cy.intercept({method: "GET", pathname: "/sensorhub/session"}, {
                statusCode: 200,
                body: {
                    username: `sso.${ssoSource}`,
                    displayName: `Federated ${ssoSource.toUpperCase()} Admin`,
                    primaryRole: "admin",
                    roles: ["admin"],
                    isAdmin: true,
                    canAdjudicate: true,
                    isReadOnly: false,
                    allowedViews: [],
                    mustChangePassword: false,
                    passkeyUserId: "dXNlcl9zc28",
                    passkeyCount: 0,
                    authSource: ssoSource,
                    keepSignedIn: true,
                    idleTimeoutSeconds: 0,
                    absoluteTimeoutSeconds: 0,
                    rpId: "site.hub.example.org",
                    rpIdSupported: true,
                },
            }).as("getSsoSession");

            cy.intercept({method: "GET", pathname: "/sensorhub/session/account/passkeys"}, {
                statusCode: 200,
                body: {
                    rpId: "site.hub.example.org",
                    rpIdSupported: true,
                    passkeyUserId: "dXNlcl9zc28",
                    acceptedCredentialIds: [],
                    passkeys: [],
                },
            });

            cy.intercept({method: "GET", pathname: "/sensorhub/session/admin/overview"}, {
                statusCode: 200,
                body: {
                    users: [
                        {
                            username: "local.admin",
                            displayName: "Local Admin",
                            role: "admin",
                            roles: ["admin"],
                            enabled: true,
                            mustChangePassword: false,
                            allowedViews: [],
                            authSource: "local",
                            passkeyCount: 1,
                            activeSessions: 1,
                            createdAt: 1731700000000,
                            lastLoginAt: 1731850000000,
                        },
                        {
                            username: "fed.analyst",
                            displayName: "Federated Analyst",
                            role: "operator",
                            roles: ["operator"],
                            enabled: true,
                            mustChangePassword: false,
                            allowedViews: [],
                            authSource: ssoSource,
                            passkeyCount: 0,
                            activeSessions: 1,
                            createdAt: 1731700000000,
                            lastLoginAt: 1731850000000,
                        },
                    ],
                    federationTokens: [],
                    policy: {
                        idleTimeoutSeconds: 0,
                        absoluteTimeoutSeconds: 0,
                        persistSessions: true,
                        allowKeepSignedIn: true,
                        persistentCookieMaxAgeSeconds: 31536000,
                        sameSite: "Lax",
                        secureCookie: true,
                        webAuthnRpId: "",
                        effectiveRpId: "site.hub.example.org",
                        rpIdSupported: true,
                        oidcEnabled: ssoSource === "oidc",
                        oidcProviderName: "Organization SSO",
                        oidcIssuerUrl: "",
                        oidcClientId: "",
                        oidcHasClientSecret: false,
                        oidcScopes: "openid profile email groups",
                        oidcAdminGroup: "oscar-admins",
                        oidcOperatorGroup: "oscar-operators",
                        oidcDefaultRole: "viewer",
                        externalIdentityConsoleUrl: "https://hub.example.org/",
                        trustedTunnelSsoEnabled: ssoSource === "tunnel",
                        trustedTunnelUserHeader: "X-Authentik-Username",
                        trustedTunnelGroupsHeader: "X-Authentik-Groups",
                        trustedTunnelHasSharedSecret: ssoSource === "tunnel",
                        trustedTunnelAutoProvisionViewer: false,
                    },
                    recovery: {
                        bootstrapPasswordScrubbed: true,
                        identityStorePersisted: true,
                        includedInBackupArchive: "oscar-state.tar.gz",
                    },
                },
            }).as("getOverview");

            cy.mount(
                <LanguageProvider>
                    <UsersAccessManager />
                </LanguageProvider>,
            );

            cy.wait(["@getSsoSession", "@getOverview"]);
            cy.get('[data-testid="account-sso-source-badge"]').should("be.visible");
            cy.get('[data-testid="sso-managed-password-notice"]').should("be.visible");
            cy.get('[data-testid="local-password-change-card"]').should("not.exist");
            cy.get('[data-testid="update-password-btn"]').should("not.exist");

            // Admin Users & Roles tab must hide local Reset Password & QR Invite on external SSO rows
            cy.contains('[role="tab"]', "Users & Roles").click();
            cy.get('[data-testid="issue-qr-invite-local.admin"]').should("be.visible");
            cy.get('[data-testid="reset-pw-local.admin"]').should("be.visible");
            cy.get('[data-testid="issue-qr-invite-fed.analyst"]').should("not.exist");
            cy.get('[data-testid="reset-pw-fed.analyst"]').should("not.exist");
        });
    });

    it("enforces bounded UFF client decompression, Secure language cookie, M-1 redaction, and safe URL/CSV guards", () => {
        // 1. L-3: Language cookie includes Secure on HTTPS and normalizes unknown locales
        expect(buildLanguageCookieString("es", true)).to.equal(
            "osh-language=es; Path=/; Max-Age=31536000; SameSite=Lax; Secure",
        );
        expect(buildLanguageCookieString("fr", false)).to.equal(
            "osh-language=fr; Path=/; Max-Age=31536000; SameSite=Lax",
        );
        expect(buildLanguageCookieString("xx" as any, true)).to.equal(
            "osh-language=en; Path=/; Max-Age=31536000; SameSite=Lax; Secure",
        );

        // 2. M-1 companion: Client SupportDiagnostics scrubs camelCase keys and oscar_fed_/oscar_inv_ tokens
        const counter = {count: 0};
        const redacted = redactSupportText(
            `{"oidcClientSecret":"OidcSec99","trustedTunnelSharedSecret":"TunSec88","smbPassword":"SmbPass77",`
            + `"mustChangePassword":false,"oidcHasClientSecret":true} `
            + `-Djavax.net.ssl.keyStorePassword=JksPass66 `
            + `fed=oscar_fed_1a2b3c4d_SecretFedVal99 inv=oscar_inv_9f8e7d6c_SecretInvVal88`,
            counter,
        );
        expect(redacted).not.to.include("OidcSec99");
        expect(redacted).not.to.include("TunSec88");
        expect(redacted).not.to.include("SmbPass77");
        expect(redacted).not.to.include("JksPass66");
        expect(redacted).not.to.include("SecretFedVal99");
        expect(redacted).not.to.include("SecretInvVal88");
        expect(redacted).to.include(`"mustChangePassword":false`);
        expect(redacted).to.include(`"oidcHasClientSecret":true`);

        // 3. Safe attachment URL, sandbox domain check, and CSV formula injection protection
        expect(buildSafeAttachmentUrl("https://oscar.local/sensorhub/buckets/", "adjudication/scan.n42"))
            .to.equal("https://oscar.local/sensorhub/buckets/adjudication/scan.n42");
        expect(buildSafeAttachmentUrl("https://oscar.local/sensorhub/buckets/", "javascript:alert(1)")).to.equal(null);
        expect(buildSafeAttachmentUrl("https://oscar.local/sensorhub/buckets/", "../../etc/passwd")).to.equal(null);
        expect(buildSafeAttachmentUrl("https://oscar.local/sensorhub/buckets/", "//evil.example/x")).to.equal(null);

        const spoofedSandbox = resolveSandboxLaunchTarget(
            {
                httpsPort: 8444,
                remoteDomain: "hub.example.org",
                remoteSandboxUrl: "https://evil.example.net",
            },
            "site-a.hub.example.org",
        );
        expect(spoofedSandbox.isRemoteTunnel).to.equal(false);
        expect(spoofedSandbox.url).to.equal("https://site-a.hub.example.org:8444");

        expect(escapeCsvCell("=CMD|' /C calc'!A0")).to.equal(`'=CMD|' /C calc'!A0`);
        expect(escapeCsvCell("  +1+1")).to.equal(`'  +1+1`);
        expect(escapeCsvCell("@SUM(A1:A2)")).to.equal(`'@SUM(A1:A2)`);
        expect(escapeCsvCell("Jane Doe")).to.equal("Jane Doe");

        // 4. L-3: Bounded client .uff ZIP decompression blocks size/ratio bombs and path traversal
        const highlyCompressible = new Uint8Array(64 * 1024); // 64 KiB of zeros -> compresses to < 200 B
        const bombZip = zipSync({"bomb.xml": [highlyCompressible, {level: 9}]});
        const bombBlob = new Blob([bombZip]);

        const traversalZip = zipSync({"../escape.xml": strToU8("<UFF/>")});
        const traversalBlob = new Blob([traversalZip]);

        cy.wrap(null).then(async () => {
            let sizeErr = "";
            try {
                await readLocalUffEntryBytes(bombBlob, "bomb.xml", {maxBytes: 4096});
            } catch (err: any) {
                sizeErr = String(err?.message || err);
            }
            expect(sizeErr).to.include("exceeds maximum permitted");

            let ratioErr = "";
            try {
                await readLocalUffEntryBytes(bombBlob, "bomb.xml", {
                    maxBytes: 1024 * 1024,
                    maxCompressionRatio: 20,
                    ratioCheckMinBytes: 4096,
                });
            } catch (err: any) {
                ratioErr = String(err?.message || err);
            }
            expect(ratioErr).to.include("compression ratio");

            let traversalErr = "";
            try {
                await readLocalUffEntryBytes(traversalBlob, "../escape.xml");
            } catch (err: any) {
                traversalErr = String(err?.message || err);
            }
            expect(traversalErr).to.include("Unsafe relative path segment");
        });
    });
});
