import React from "react";
import {configureStore} from "@reduxjs/toolkit";
import {Provider} from "react-redux";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import UsersAccessManager from "../../src/app/_components/users/UsersAccessManager";
import NodeForm, {normalizeNodeAddressInput} from "../../src/app/_components/servers/NodeForm";
import oshReducer, {rehydrateNode} from "../../src/lib/state/OSHSlice";
import {
    extractFederationServiceUser,
    normalizeTrustedHttpsConsoleUrl,
    parseBulkUserRoster,
} from "../../src/lib/data/oscar/AuthSessionApi";

describe("Users, Passkeys & Access Control Console", () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.localStorage.setItem("language", "en");
    });

    it("parses Federation Service Token MQTT usernames and bulk CSV/TSV user rosters deterministically", () => {
        expect(extractFederationServiceUser("oscar_fed_9a8b7c6d5e_SuperSecretTokenValue")).to.equal("svc-fed-9a8b7c6d5e");
        expect(extractFederationServiceUser("  oscar_fed_abc123def4_Secret99  ")).to.equal("svc-fed-abc123def4");
        expect(extractFederationServiceUser("not_a_fed_token")).to.equal(null);
        expect(extractFederationServiceUser("")).to.equal(null);

        expect(normalizeTrustedHttpsConsoleUrl("https://auth.hub.example.org/if/admin/")).to.equal(
            "https://auth.hub.example.org/if/admin/",
        );
        expect(normalizeTrustedHttpsConsoleUrl("http://auth.hub.example.org")).to.equal(null);
        expect(normalizeTrustedHttpsConsoleUrl("javascript:alert(1)")).to.equal(null);
        expect(normalizeTrustedHttpsConsoleUrl("data:text/html,<h1>x</h1>")).to.equal(null);
        expect(normalizeTrustedHttpsConsoleUrl("https://user:pass@auth.hub.example.org")).to.equal(null);
        expect(normalizeTrustedHttpsConsoleUrl("")).to.equal(null);

        const parsed = parseBulkUserRoster(
            "username,role,display_name,views\n" +
            "maria.gatehouse,operator,,north-gate|truck-portal\n" +
            "sam.auditor\tSam Compliance\tauditor\tall\n",
        );
        expect(parsed).to.have.length(2);
        expect(parsed[0].username).to.equal("maria.gatehouse");
        expect(parsed[0].displayName).to.equal("Maria Gatehouse");
        expect(parsed[0].role).to.equal("operator");
        expect(parsed[0].allowedViews).to.deep.equal(["north-gate", "truck-portal"]);
        // Column-swap auto-detection: Full Name in col 2 + "auditor" in col 3 -> viewer
        expect(parsed[1].username).to.equal("sam.auditor");
        expect(parsed[1].displayName).to.equal("Sam Compliance");
        expect(parsed[1].role).to.equal("viewer");
        expect(parsed[1].allowedViews).to.deep.equal([]);
    });

    it("shows self-service Passkey & password management only (no admin tabs) for an Operator scoped to gates", () => {
        let passkeys = [
            {
                id: "cGtfeXViaWtleV8wMQ",
                name: "Gatehouse YubiKey 5C",
                aaguid: "2fc0579f-8113-47ea-b116-bb5a8db9202a",
                authenticatorLabel: "YubiKey 5 Series",
                backupEligible: false,
                backupState: false,
                createdAt: 1731800000000,
                lastUsedAt: 1731850000000,
            },
        ];

        cy.intercept({method: "GET", pathname: "/sensorhub/session"}, {
            statusCode: 200,
            body: {
                username: "gate.operator",
                displayName: "Maria Gatehouse",
                primaryRole: "operator",
                roles: ["operator"],
                isAdmin: false,
                canAdjudicate: true,
                isReadOnly: false,
                allowedViews: ["north-gate", "truck-portal"],
                mustChangePassword: false,
                passkeyUserId: "dXNlcl9tYXJpYQ",
                passkeyCount: passkeys.length,
                authSource: "passkey",
                keepSignedIn: true,
                idleTimeoutSeconds: 0,
                absoluteTimeoutSeconds: 0,
                rpId: "portal.example.test",
                rpIdSupported: true,
            },
        }).as("getSession");

        cy.intercept({method: "GET", pathname: "/sensorhub/session/account/passkeys"}, (req) => {
            req.reply({
                statusCode: 200,
                body: {
                    rpId: "portal.example.test",
                    rpIdSupported: true,
                    passkeyUserId: "dXNlcl9tYXJpYQ",
                    acceptedCredentialIds: passkeys.map((p) => p.id),
                    passkeys,
                },
            });
        }).as("getPasskeys");

        cy.intercept("DELETE", "/sensorhub/session/account/passkeys/*", (req) => {
            passkeys = [];
            req.reply({
                statusCode: 200,
                body: {
                    rpId: "portal.example.test",
                    rpIdSupported: true,
                    passkeyUserId: "dXNlcl9tYXJpYQ",
                    acceptedCredentialIds: [],
                    passkeys: [],
                },
            });
        }).as("deletePasskey");

        cy.mount(
            <LanguageProvider>
                <UsersAccessManager />
            </LanguageProvider>,
        );

        cy.wait(["@getSession", "@getPasskeys"]);
        cy.contains("Maria Gatehouse (@gate.operator)").should("be.visible");
        cy.contains("Stays signed in until you click Log Out").should("be.visible");
        cy.contains("Assigned Operational Views: north-gate, truck-portal").should("be.visible");

        // Operator should only see 1 tab (My Account & Passkeys), not Users & Roles
        cy.get('[role="tab"]').should("have.length", 1);

        // Existing hardware passkey should be listed and removable
        cy.contains("Gatehouse YubiKey 5C").should("be.visible");
        cy.contains("YubiKey 5 Series").should("be.visible");
        cy.contains("button", "Remove").click();
        cy.contains("Remove Passkey?").should("be.visible");
        cy.get('[role="dialog"]').contains("button", "Remove").click();
        cy.wait("@deletePasskey");
        cy.contains("No passkeys registered yet").should("be.visible");
    });

    it("enables Administrators to provision scoped users with temporary passwords and mint Federation Service Tokens", () => {
        cy.viewport(1440, 900);
        const users: any[] = [
            {
                username: "admin",
                displayName: "Primary Supervisor",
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
        ];
        const federationTokens: any[] = [];

        cy.intercept({method: "GET", pathname: "/sensorhub/session"}, {
            statusCode: 200,
            body: {
                username: "admin",
                displayName: "Primary Supervisor",
                primaryRole: "admin",
                roles: ["admin"],
                isAdmin: true,
                canAdjudicate: true,
                isReadOnly: false,
                allowedViews: [],
                mustChangePassword: false,
                passkeyUserId: "YWRtaW5fdXNlcjAx",
                passkeyCount: 1,
                authSource: "local",
                keepSignedIn: true,
                idleTimeoutSeconds: 0,
                absoluteTimeoutSeconds: 0,
                rpId: "portal.example.test",
                rpIdSupported: true,
            },
        }).as("getAdminSession");

        cy.intercept({method: "GET", pathname: "/sensorhub/session/account/passkeys"}, {
            statusCode: 200,
            body: {
                rpId: "portal.example.test",
                rpIdSupported: true,
                passkeyUserId: "YWRtaW5fdXNlcjAx",
                acceptedCredentialIds: [],
                passkeys: [],
            },
        });

        cy.intercept({method: "GET", pathname: "/sensorhub/session/admin/overview"}, (req) => {
            req.reply({
                statusCode: 200,
                body: {
                    users,
                    federationTokens,
                    policy: {
                        idleTimeoutSeconds: 0,
                        absoluteTimeoutSeconds: 0,
                        persistSessions: true,
                        allowKeepSignedIn: true,
                        persistentCookieMaxAgeSeconds: 31536000,
                        sameSite: "Lax",
                        secureCookie: true,
                        webAuthnRpId: "",
                        effectiveRpId: "portal.example.test",
                        rpIdSupported: true,
                        oidcEnabled: false,
                        oidcProviderName: "Organization SSO",
                        oidcIssuerUrl: "",
                        oidcClientId: "",
                        oidcHasClientSecret: false,
                        oidcScopes: "openid profile email groups",
                        oidcAdminGroup: "oscar-admins",
                        oidcOperatorGroup: "oscar-operators",
                        oidcDefaultRole: "viewer",
                        trustedTunnelSsoEnabled: false,
                        trustedTunnelUserHeader: "X-Authentik-Username",
                        trustedTunnelGroupsHeader: "X-Authentik-Groups",
                        trustedTunnelHasSharedSecret: false,
                        trustedTunnelAutoProvisionViewer: false,
                    },
                    recovery: {
                        bootstrapPasswordScrubbed: true,
                        identityStorePersisted: true,
                        includedInBackupArchive: "oscar-state.tar.gz + deployment-secrets.tar.gz.enc",
                    },
                },
            });
        }).as("getOverview");

        cy.intercept({method: "POST", pathname: "/sensorhub/session/admin/users"}, (req) => {
            const body = req.body;
            const created = {
                username: body.username,
                displayName: body.displayName,
                role: body.role,
                roles: [body.role],
                enabled: true,
                mustChangePassword: true,
                allowedViews: body.allowedViews || [],
                authSource: "local",
                passkeyCount: 0,
                activeSessions: 0,
                createdAt: 1731860000000,
                lastLoginAt: 0,
            };
            users.push(created);
            req.reply({
                statusCode: 200,
                body: {
                    user: created,
                    temporaryPassword: "ABCD-EFGH-JKLM-2345",
                },
            });
        }).as("createUser");

        cy.intercept({method: "POST", pathname: "/sensorhub/session/admin/federation-tokens"}, (req) => {
            const body = req.body;
            const rec = {
                id: "fed_hq_01",
                serviceUserId: "svc-fed-9a8b7c6d5e",
                label: body.label,
                role: body.role,
                enabled: true,
                tokenPrefix: "oscar_fed_9a8b7c6d5e...",
                createdAt: 1731860000000,
                expiresAt: 0,
                lastUsedAt: 0,
                createdBy: "admin",
            };
            federationTokens.push(rec);
            req.reply({
                statusCode: 200,
                body: {
                    token: "oscar_fed_9a8b7c6d5e_OneTimeRawFederationSecretValue",
                    record: rec,
                },
            });
        }).as("createFedToken");

        cy.intercept({method: "POST", pathname: "/sensorhub/session/admin/users/bulk"}, (req) => {
            const enrolled = (req.body.users || []).map((u: any, i: number) => {
                const created = {
                    username: u.username,
                    displayName: u.displayName || u.username,
                    role: u.role,
                    roles: [u.role],
                    enabled: true,
                    mustChangePassword: true,
                    allowedViews: u.allowedViews || [],
                    authSource: "local",
                    passkeyCount: 0,
                    activeSessions: 0,
                    createdAt: 1731860000000 + i,
                    lastLoginAt: 0,
                };
                users.push(created);
                return {
                    user: created,
                    createdNew: true,
                    temporaryPassword: `BULK-CODE-000${i + 1}-XYZW`,
                    inviteToken: `oscar_inv_a1b2c3d4e${i}_BulkInviteSecretToken`,
                    inviteExpiresAt: 1732464800000,
                };
            });
            req.reply({
                statusCode: 200,
                body: {
                    createdCount: enrolled.length,
                    reissuedCount: 0,
                    skippedCount: 0,
                    enrolled,
                    errors: [],
                },
            });
        }).as("bulkEnroll");

        cy.mount(
            <LanguageProvider>
                <UsersAccessManager />
            </LanguageProvider>,
        );

        cy.wait(["@getAdminSession", "@getOverview"]);
        cy.get('[role="tab"]').should("have.length", 7);
        cy.contains('[role="tab"]', "System Update").should("be.visible");
        cy.get('[data-testid="users-tab-operator-oversight"]').should("be.visible");

        // Open Users & Roles tab and add a scoped Operator with auto-generated temporary password
        cy.contains('[role="tab"]', "Users & Roles").click();
        cy.get('[data-testid="add-user-button"]').click();
        cy.get('[role="dialog"]').within(() => {
            cy.contains("label", "User").parent().find("input").type("shift.lead");
            cy.contains("label", "Full Name / Label").parent().find("input").type("Shift Lead East");
            cy.contains("label", "Restrict to Operational Views").parent().find("input").type("east-gate");
            cy.contains("button", "Save").click();
        });

        cy.wait("@createUser");
        cy.contains("One-Time Temporary Password Ready (shift.lead)").should("be.visible");
        cy.contains("ABCD-EFGH-JKLM-2345").should("be.visible");
        cy.contains("Shift Lead East").should("be.visible");
        cy.contains("east-gate").should("be.visible");

        // Bulk Enroll 2 users via CSV list and verify QR Code + Startup Text Message Pack
        cy.get('[data-testid="bulk-enroll-button"]').click();
        cy.get('[data-testid="bulk-roster-textarea"]').type(
            "username,role,display_name,views\n" +
            "nora.north,operator,Nora North,north-gate\n" +
            "victor.view,viewer,Victor Auditor,\n",
        );
        cy.contains("Preview: 2 ready to enroll").should("be.visible");
        cy.get('[data-testid="bulk-enroll-submit-btn"]').click();
        cy.wait("@bulkEnroll");

        cy.get('[data-testid="onboarding-pack-dialog"]').should("be.visible");
        cy.get('[data-testid="invite-qr-nora.north"]')
            .should("be.visible")
            .and("have.attr", "src")
            .and("include", "data:image/png;base64,");
        cy.get('[data-testid="startup-message-nora.north"]')
            .should("contain.text", "/login/enroll?token=oscar_inv_a1b2c3d4e0_BulkInviteSecretToken")
            .and("contain.text", "BULK-CODE-0001-XYZW");
        cy.get('[data-testid="onboarding-pack-dialog"]').contains("button", "Done").click();

        // Open Federation Tokens tab and mint a read-only National View token
        cy.contains('[role="tab"]', "Federation Tokens").click();
        cy.get('[data-testid="fed-token-how-to-use-card"]').should("be.visible");
        cy.get('[data-testid="open-servers-federation-btn"]')
            .should("be.visible")
            .and("have.attr", "href", "/servers?auth=bearer");
        cy.contains("label", "Remote Organization / Node Label").parent().find("input").type("Regional HQ National View");
        cy.contains("button", "Create Federation Token").click();

        cy.wait("@createFedToken");
        cy.contains("oscar_fed_9a8b7c6d5e_OneTimeRawFederationSecretValue").should("be.visible");
        cy.get('[data-testid="new-fed-token-open-servers-btn"]')
            .should("be.visible")
            .and("have.attr", "href", "/servers?auth=bearer");
        cy.contains("Regional HQ National View").should("be.visible");

        // Open Backup & Hardware Recovery tab
        cy.contains('[role="tab"]', "Backup & Hardware Recovery").click();
        cy.contains("Download Emergency Recovery Checklist (.txt)").should("be.visible");

        // Configure External SSO Console URL + OIDC Custom CA + Trusted Tunnel Groups Header and verify Users & Roles shortcut
        cy.intercept({method: "PUT", pathname: "/sensorhub/session/admin/policy"}, (req) => {
            req.reply({
                statusCode: 200,
                body: {
                    ...req.body,
                    effectiveRpId: "portal.example.test",
                    rpIdSupported: true,
                    oidcHasClientSecret: false,
                    trustedTunnelHasSharedSecret: false,
                },
            });
        }).as("savePolicy");

        cy.contains('[role="tab"]', "Sign-In & SSO Policy").click();
        cy.contains("Zero-Trust Tunnel SSO (Authentik / Caddy)").should("be.visible");
        cy.get('[data-testid="enable-tunnel-sso-switch"]').click();
        cy.get('[data-testid="tunnel-user-header-input"]').should("have.value", "X-Authentik-Username");
        cy.get('[data-testid="tunnel-groups-header-input"]').should("have.value", "X-Authentik-Groups");
        cy.get('[data-testid="external-sso-console-url-input"]').type("http://insecure.example.org").blur();
        cy.contains("Enter a valid https:// URL").should("be.visible");
        cy.get('[data-testid="external-sso-console-url-input"]').clear().type("https://auth.hub.example.org/if/admin/");
        cy.contains("Enter a valid https:// URL").should("not.exist");
        cy.contains("button", "Save Security Policy").click();
        cy.wait("@savePolicy");

        cy.contains('[role="tab"]', "Users & Roles").click();
        cy.get('[data-testid="open-external-sso-console-btn"]')
            .should("be.visible")
            .and("have.attr", "href", "https://auth.hub.example.org/if/admin/")
            .and("have.attr", "rel", "noopener noreferrer");
    });

    it("keeps the temporary-password banner's QR on the newest invite after the row's QR button reissues it", () => {
        const users: any[] = [{
            username: "admin", displayName: "Administrator", role: "admin", roles: ["admin"], enabled: true,
            mustChangePassword: false, allowedViews: [], authSource: "local", passkeyCount: 0, activeSessions: 1,
            createdAt: 1731700000000, lastLoginAt: 1731850000000,
        }];
        cy.intercept({method: "GET", pathname: "/sensorhub/session"}, {
            statusCode: 200,
            body: {
                username: "admin", displayName: "Administrator", primaryRole: "admin", roles: ["admin"], isAdmin: true,
                canAdjudicate: true, isReadOnly: false, allowedViews: [], mustChangePassword: false,
                passkeyUserId: "YWRtaW5fdXNlcjAx", passkeyCount: 0, authSource: "local", keepSignedIn: true,
                idleTimeoutSeconds: 0, absoluteTimeoutSeconds: 0, rpId: "portal.example.test", rpIdSupported: true,
            },
        }).as("getAdminSession");
        cy.intercept({method: "GET", pathname: "/sensorhub/session/account/passkeys"}, {
            statusCode: 200,
            body: {rpId: "portal.example.test", rpIdSupported: true, passkeyUserId: "YWRtaW5fdXNlcjAx", acceptedCredentialIds: [], passkeys: []},
        });
        cy.intercept({method: "GET", pathname: "/sensorhub/session/admin/overview"}, (req) => {
            req.reply({statusCode: 200, body: {users, federationTokens: [], policy: {}, recovery: {}}});
        }).as("getOverview");
        const mike = {
            username: "Mike", displayName: "Mike", role: "operator", roles: ["operator"], enabled: true,
            mustChangePassword: true, allowedViews: [], authSource: "local", passkeyCount: 0, activeSessions: 0,
            createdAt: 1731860000000, lastLoginAt: 0,
        };
        cy.intercept({method: "POST", pathname: "/sensorhub/session/admin/users"}, (req) => {
            users.push(mike);
            req.reply({
                statusCode: 201,
                body: {
                    user: mike, temporaryPassword: "ABCD-EFGH-JKLM-2345",
                    inviteToken: "oscar_inv_aaaaaaaaaaaa_FromCreateRevokedLater", inviteExpiresAt: 1732464800000,
                },
            });
        }).as("createUser");
        cy.intercept({method: "POST", pathname: "/sensorhub/session/admin/users/Mike/invite"}, {
            statusCode: 200,
            body: {user: mike, inviteToken: "oscar_inv_bbbbbbbbbbbb_NewestInvite", inviteExpiresAt: 1732464900000},
        }).as("reissueInvite");

        cy.mount(
            <LanguageProvider>
                <UsersAccessManager />
            </LanguageProvider>,
        );
        cy.wait(["@getAdminSession", "@getOverview"]);
        cy.contains('[role="tab"]', "Users & Roles").click();
        cy.get('[data-testid="add-user-button"]').click();
        cy.get('[role="dialog"]').within(() => {
            cy.contains("label", "User").parent().find("input").type("Mike");
            cy.contains("button", "Save").click();
        });
        cy.wait("@createUser");

        // The row's QR button mints a new invite, which revokes the one from account creation.
        cy.get('[data-testid="issue-qr-invite-Mike"]').click();
        cy.wait("@reissueInvite");
        cy.get('[data-testid="startup-message-Mike"]').should("contain", "oscar_inv_bbbbbbbbbbbb_NewestInvite");
        cy.contains('[data-testid="onboarding-pack-dialog"] button', "Done").click();
        cy.get('[data-testid="onboarding-pack-dialog"]').should("not.exist");

        // The banner still holds the temporary password; its QR must now show the newest invite.
        cy.contains("ABCD-EFGH-JKLM-2345").should("be.visible");
        cy.get('[data-testid="open-single-invite-qr-btn"]').click();
        cy.get('[data-testid="startup-message-Mike"]')
            .should("contain", "oscar_inv_bbbbbbbbbbbb_NewestInvite")
            .and("contain", "ABCD-EFGH-JKLM-2345")
            .and("not.contain", "FromCreateRevokedLater");
    });


    it("creates an OSCAR-MIKE phone upload account with no views, no forced password change and no web invite", () => {
        const users: any[] = [{
            username: "admin", displayName: "Administrator", role: "admin", roles: ["admin"], enabled: true,
            mustChangePassword: false, allowedViews: [], authSource: "local", passkeyCount: 0, activeSessions: 1,
            createdAt: 1731700000000, lastLoginAt: 1731850000000,
        }];
        cy.intercept({method: "GET", pathname: "/sensorhub/session"}, {
            statusCode: 200,
            body: {
                username: "admin", displayName: "Administrator", primaryRole: "admin", roles: ["admin"], isAdmin: true,
                canAdjudicate: true, isReadOnly: false, allowedViews: [], mustChangePassword: false,
                passkeyUserId: "YWRtaW5fdXNlcjAx", passkeyCount: 0, authSource: "local", keepSignedIn: true,
                idleTimeoutSeconds: 0, absoluteTimeoutSeconds: 0, rpId: "portal.example.test", rpIdSupported: true,
            },
        }).as("getAdminSession");
        cy.intercept({method: "GET", pathname: "/sensorhub/session/account/passkeys"}, {
            statusCode: 200,
            body: {rpId: "portal.example.test", rpIdSupported: true, passkeyUserId: "YWRtaW5fdXNlcjAx", acceptedCredentialIds: [], passkeys: []},
        });
        cy.intercept({method: "GET", pathname: "/sensorhub/session/admin/overview"}, (req) => {
            req.reply({statusCode: 200, body: {users, federationTokens: [], policy: {}, recovery: {}}});
        }).as("getOverview");
        const phone = {
            username: "pixel1", displayName: "pixel1", role: "mobile-ingest", roles: ["mobile-ingest"], enabled: true,
            mustChangePassword: false, allowedViews: [], authSource: "local", passkeyCount: 0, activeSessions: 0,
            createdAt: 1731860000000, lastLoginAt: 0,
        };
        cy.intercept({method: "POST", pathname: "/sensorhub/session/admin/users"}, (req) => {
            expect(req.body.role).to.equal("mobile-ingest");
            expect(req.body.allowedViews).to.deep.equal([]);
            expect(req.body.mustChangePassword).to.equal(false);
            users.push(phone);
            req.reply({
                statusCode: 201,
                body: {
                    user: phone, temporaryPassword: "PHON-EUPL-OADP-2026",
                    inviteToken: "oscar_inv_cccccccccccc_NotForPhones", inviteExpiresAt: 1732464800000,
                },
            });
        }).as("createUser");

        cy.intercept({method: "POST", pathname: "/sensorhub/session/admin/users/pixel1/reset-password"}, (req) => {
            expect(req.body.mustChangePassword).to.equal(false);
            req.reply({
                statusCode: 200,
                body: {
                    user: phone,
                    temporaryPassword: "PHON-RSET-PASS-2026",
                },
            });
        }).as("resetPhonePw");

        cy.mount(
            <LanguageProvider>
                <UsersAccessManager />
            </LanguageProvider>,
        );
        cy.wait(["@getAdminSession", "@getOverview"]);
        cy.contains('[role="tab"]', "Users & Roles").click();
        cy.get('[data-testid="add-user-button"]').click();
        cy.get('[role="dialog"]').within(() => {
            cy.contains("label", "User").parent().find("input").type("pixel1");
            cy.get('[data-testid="user-role-select"]').parent().find('[role="combobox"]').click();
        });
        cy.get('li[data-value="mobile-ingest"]').click();
        cy.get('[role="dialog"]').within(() => {
            cy.get('[data-testid="user-phone-account-hint"]').should("be.visible");
            cy.contains("label", "Restrict to Operational Views").should("not.exist");
            cy.contains("button", "Save").click();
        });
        cy.wait("@createUser");

        cy.contains("PHON-EUPL-OADP-2026").should("be.visible");
        cy.get('[data-testid="open-single-invite-qr-btn"]').should("not.exist");
        cy.contains("OSCAR-MIKE Phone Upload").should("be.visible");
        cy.get('[data-testid="issue-qr-invite-pixel1"]').should("not.exist");

        // Resetting a phone account's password keeps mustChangePassword=false and never shows a web QR invite
        cy.get('[data-testid="reset-pw-pixel1"]').click();
        cy.wait("@resetPhonePw");
        cy.contains("PHON-RSET-PASS-2026").should("be.visible");
        cy.get('[data-testid="open-single-invite-qr-btn"]').should("not.exist");
    });

    it("surfaces 1-click Federation Service Token setup on Servers (NodeForm) and auto-switches when pasting oscar_fed_", () => {
        const store = configureStore({
            reducer: {oshSlice: oshReducer},
            middleware: (getDefault) => getDefault({serializableCheck: false}),
        });

        cy.mount(
            <Provider store={store}>
                <LanguageProvider>
                    <NodeForm isEditNode={false} modeChangeCallback={() => {}} />
                </LanguageProvider>
            </Provider>,
        );

        cy.get('[data-testid="https-enforcement-notice"]')
            .should("be.visible")
            .and("contain.text", "All connections use HTTPS.");
        cy.get('[data-testid="node-form-federation-guide"]').should("be.visible");
        cy.get('[data-testid="switch-to-federation-token-btn"]').click();
        cy.get('[data-testid="node-federation-token-input"]').should("be.visible");
        cy.get('input[name="port"]').should("have.value", "443");
        cy.get('[data-testid="node-federation-token-input"]').type("oscar_fed_9a8b7c6d5e_Secret");
        cy.get('[data-testid="node-federation-token-input"]').should("have.value", "oscar_fed_9a8b7c6d5e_Secret");

        // Pasting a full https:// URL into Address normalizes to hostname + HTTPS 443 on blur
        cy.get('input[name="address"]').clear().type("https://west-gate.hub.example.org/sensorhub").blur();
        cy.get('input[name="address"]').should("have.value", "west-gate.hub.example.org");
        cy.get('input[name="port"]').should("have.value", "443");

        // Explicit http://...:80 upgrades port 80 -> 443 while preserving non-80 custom HTTPS ports
        expect(normalizeNodeAddressInput("http://site.example.org:80", 443)).to.deep.equal({
            address: "site.example.org",
            port: 443,
        });
        expect(normalizeNodeAddressInput("http://site.example.org:80/sensorhub", 8443)).to.deep.equal({
            address: "site.example.org",
            port: 443,
        });
        expect(normalizeNodeAddressInput("http://site.example.org:8443", 443)).to.deep.equal({
            address: "site.example.org",
            port: 8443,
        });
        expect(normalizeNodeAddressInput("http://site.example.org:18443", 443)).to.deep.equal({
            address: "site.example.org",
            port: 18443,
        });

        // Legacy localStorage nodes saved on HTTP port 80 (or missing port) migrate cleanly to 443
        const migratedPort80 = rehydrateNode({
            id: "node-legacy-80",
            name: "Legacy Site",
            address: "legacy.example.org",
            port: 80,
            isSecure: false,
        });
        expect(migratedPort80.port).to.equal(443);
        expect(migratedPort80.getConnectedSystemsEndpoint(false)).to.equal(
            "https://legacy.example.org:443/sensorhub/api",
        );

        const migratedMissingPort = rehydrateNode({
            id: "node-legacy-none",
            name: "Legacy No Port",
            address: "legacy.example.org",
            port: 0,
        });
        expect(migratedMissingPort.port).to.equal(443);

        const preservedCustomPort = rehydrateNode({
            id: "node-custom-8443",
            name: "Custom HTTPS Site",
            address: "custom.example.org",
            port: 8443,
        });
        expect(preservedCustomPort.port).to.equal(8443);
    });

    it("supports self-service passkey rename, password mismatch validation, and IP-access RP warning", () => {
        let passkeys = [
            {
                id: "cGtfeXViaWtleV8wMg",
                name: "Primary Control Room Key",
                aaguid: "2fc0579f-8113-47ea-b116-bb5a8db9202a",
                authenticatorLabel: "YubiKey 5 Series",
                backupEligible: true,
                backupState: true,
                createdAt: 1731800000000,
                lastUsedAt: 1731850000000,
            },
        ];

        cy.intercept({method: "GET", pathname: "/sensorhub/session"}, {
            statusCode: 200,
            body: {
                username: "shift.op",
                displayName: "Shift Operator",
                primaryRole: "operator",
                roles: ["operator"],
                isAdmin: false,
                canAdjudicate: true,
                isReadOnly: false,
                allowedViews: [],
                mustChangePassword: false,
                passkeyUserId: "dXNlcl9zaGlmdA",
                passkeyCount: 1,
                authSource: "local",
                keepSignedIn: false,
                idleTimeoutSeconds: 1800,
                absoluteTimeoutSeconds: 28800,
                rpId: "",
                rpIdSupported: false,
            },
        }).as("getSession");

        cy.intercept({method: "GET", pathname: "/sensorhub/session/account/passkeys"}, (req) => {
            req.reply({
                statusCode: 200,
                body: {
                    rpId: "",
                    rpIdSupported: false,
                    passkeyUserId: "dXNlcl9zaGlmdA",
                    acceptedCredentialIds: passkeys.map((p) => p.id),
                    passkeys,
                },
            });
        }).as("getPasskeys");

        cy.intercept("PUT", "/sensorhub/session/account/passkeys/*", (req) => {
            passkeys = [{...passkeys[0], name: req.body.name}];
            req.reply({
                statusCode: 200,
                body: {
                    rpId: "",
                    rpIdSupported: false,
                    passkeyUserId: "dXNlcl9zaGlmdA",
                    acceptedCredentialIds: passkeys.map((p) => p.id),
                    passkeys,
                },
            });
        }).as("renamePasskey");

        cy.mount(
            <LanguageProvider>
                <UsersAccessManager />
            </LanguageProvider>,
        );

        cy.wait(["@getSession", "@getPasskeys"]);
        cy.contains("Auto-expires after 30m idle / 8h max").should("be.visible");
        cy.contains("All Facility Lanes").should("be.visible");
        cy.contains("Passkeys require opening OSCAR via a domain name").should("be.visible");
        cy.contains("Synced").should("be.visible");

        // Rename passkey via dialog
        cy.contains("button", "Rename").click();
        cy.get('[role="dialog"]').within(() => {
            cy.get("input").clear().type("Backup Supervisor YubiKey");
            cy.contains("button", "Save").click();
        });
        cy.wait("@renamePasskey").its("request.body").should("deep.equal", {name: "Backup Supervisor YubiKey"});
        cy.contains("Backup Supervisor YubiKey").should("be.visible");

        // Show/Hide password toggle & mismatch validation
        cy.contains("button", "Show").should("have.attr", "aria-pressed", "false").click();
        cy.contains("button", "Hide").should("have.attr", "aria-pressed", "true");
        cy.get('[data-testid="current-password-input"]').should("have.attr", "type", "text").type("OldSecretPassword!14");
        cy.get('[data-testid="new-password-input"]').type("NewSecretPassword!14A");
        cy.get('[data-testid="confirm-password-input"]').type("DifferentPassword!14B");
        cy.get('[data-testid="update-password-btn"]').click();
        cy.contains("New password and confirmation do not match.").should("be.visible");
    });

    it("supports Admin user edit, enable toggle, password reset, session revoke, user delete, and federation token revoke", () => {
        cy.viewport(1440, 900);
        let users: any[] = [
            {
                username: "admin",
                displayName: "Primary Supervisor",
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
                username: "lane.op",
                displayName: "Lane Operator One",
                role: "operator",
                roles: ["operator"],
                enabled: true,
                mustChangePassword: false,
                allowedViews: ["north-gate"],
                authSource: "local",
                passkeyCount: 0,
                activeSessions: 2,
                createdAt: 1731700000000,
                lastLoginAt: 1731850000000,
            },
        ];
        let federationTokens: any[] = [
            {
                id: "fed_site_1",
                serviceUserId: "svc-fed-1122334455",
                label: "Partner District HQ",
                role: "viewer",
                enabled: true,
                tokenPrefix: "oscar_fed_1122334455...",
                createdAt: 1731700000000,
                expiresAt: 0,
                lastUsedAt: 1731850000000,
                createdBy: "admin",
            },
        ];

        cy.intercept({method: "GET", pathname: "/sensorhub/session"}, {
            statusCode: 200,
            body: {
                username: "admin",
                displayName: "Primary Supervisor",
                primaryRole: "admin",
                roles: ["admin"],
                isAdmin: true,
                canAdjudicate: true,
                isReadOnly: false,
                allowedViews: [],
                mustChangePassword: false,
                passkeyUserId: "YWRtaW5fdXNlcjAx",
                passkeyCount: 1,
                authSource: "local",
                keepSignedIn: true,
                idleTimeoutSeconds: 0,
                absoluteTimeoutSeconds: 0,
                rpId: "portal.example.test",
                rpIdSupported: true,
            },
        }).as("getAdminSession");

        cy.intercept({method: "GET", pathname: "/sensorhub/session/account/passkeys"}, {
            statusCode: 200,
            body: {rpId: "portal.example.test", rpIdSupported: true, passkeyUserId: "YWRtaW5fdXNlcjAx", acceptedCredentialIds: [], passkeys: []},
        });

        cy.intercept({method: "GET", pathname: "/sensorhub/session/admin/overview"}, (req) => {
            req.reply({
                statusCode: 200,
                body: {
                    users,
                    federationTokens,
                    policy: {
                        idleTimeoutSeconds: 0,
                        absoluteTimeoutSeconds: 0,
                        persistSessions: true,
                        allowKeepSignedIn: true,
                        persistentCookieMaxAgeSeconds: 31536000,
                        sameSite: "Lax",
                        secureCookie: true,
                        webAuthnRpId: "",
                        effectiveRpId: "portal.example.test",
                        rpIdSupported: true,
                        oidcEnabled: false,
                        oidcProviderName: "Organization SSO",
                        oidcIssuerUrl: "",
                        oidcClientId: "",
                        oidcHasClientSecret: false,
                        oidcScopes: "openid profile email groups",
                        oidcAdminGroup: "oscar-admins",
                        oidcOperatorGroup: "oscar-operators",
                        oidcDefaultRole: "viewer",
                        trustedTunnelSsoEnabled: false,
                        trustedTunnelUserHeader: "X-Authentik-Username",
                        trustedTunnelGroupsHeader: "X-Authentik-Groups",
                        trustedTunnelHasSharedSecret: false,
                        trustedTunnelAutoProvisionViewer: false,
                    },
                    recovery: {
                        bootstrapPasswordScrubbed: true,
                        identityStorePersisted: true,
                        includedInBackupArchive: "oscar-state.tar.gz",
                    },
                },
            });
        }).as("getOverview");

        cy.intercept("PUT", "/sensorhub/session/admin/users/lane.op", (req) => {
            const idx = users.findIndex((u) => u.username === "lane.op");
            if (idx >= 0) {
                users[idx] = {...users[idx], ...req.body};
            }
            req.reply({statusCode: 200, body: {user: users[idx]}});
        }).as("updateUser");

        cy.intercept("POST", "/sensorhub/session/admin/users/lane.op/reset-password", (req) => {
            const idx = users.findIndex((u) => u.username === "lane.op");
            users[idx] = {...users[idx], mustChangePassword: true};
            req.reply({
                statusCode: 200,
                body: {
                    user: users[idx],
                    temporaryPassword: "RSET-PASS-9988-WXYZ",
                    inviteToken: "oscar_inv_reset1234567_SecretResetToken",
                    inviteExpiresAt: 1732464800000,
                },
            });
        }).as("resetPassword");

        cy.intercept("POST", "/sensorhub/session/admin/users/lane.op/revoke-sessions", (req) => {
            const idx = users.findIndex((u) => u.username === "lane.op");
            users[idx] = {...users[idx], activeSessions: 0};
            req.reply({statusCode: 200, body: {revokedSessions: 2}});
        }).as("revokeSessions");

        cy.intercept("DELETE", "/sensorhub/session/admin/users/lane.op", (req) => {
            users = users.filter((u) => u.username !== "lane.op");
            req.reply({statusCode: 200, body: {deleted: true}});
        }).as("deleteUser");

        cy.intercept("DELETE", "/sensorhub/session/admin/federation-tokens/fed_site_1", (req) => {
            federationTokens = [];
            req.reply({statusCode: 200, body: {revoked: true}});
        }).as("revokeFedToken");

        cy.mount(
            <LanguageProvider>
                <UsersAccessManager />
            </LanguageProvider>,
        );

        cy.wait(["@getAdminSession", "@getOverview"]);
        cy.contains('[role="tab"]', "Users & Roles").click();

        // Edit user displayName & gate scope
        cy.contains("tr", "@lane.op").within(() => {
            cy.contains("button", "Edit").click();
        });
        cy.get('[role="dialog"]').within(() => {
            cy.contains("label", "Full Name / Label").parent().find("input").clear().type("Lane Operator Updated");
            cy.contains("label", "Restrict to Operational Views").parent().find("input").clear().type("north-gate, south-gate");
            cy.contains("button", "Save").click();
        });
        cy.wait("@updateUser").its("request.body").should("deep.equal", {
            displayName: "Lane Operator Updated",
            role: "operator",
            allowedViews: ["north-gate", "south-gate"],
        });
        cy.contains("Lane Operator Updated").should("be.visible");
        cy.contains("south-gate").should("be.visible");

        // Reset password -> banner with temporary password & QR invite button
        cy.get('[data-testid="reset-pw-lane.op"]').click();
        cy.wait("@resetPassword");
        cy.contains("RSET-PASS-9988-WXYZ").should("be.visible");
        cy.get('[data-testid="open-single-invite-qr-btn"]').should("be.visible");

        // Revoke active sessions
        cy.contains("tr", "@lane.op").within(() => {
            cy.contains("button", "Sign Out Sessions").click();
        });
        cy.wait("@revokeSessions");
        cy.contains("Signed out 2 session(s) for lane.op.").should("be.visible");

        // Toggle user enabled switch
        cy.contains("tr", "@lane.op").find('input[type="checkbox"]').click();
        cy.wait("@updateUser").its("request.body").should("deep.equal", {enabled: false});
        cy.contains("tr", "@lane.op").should("contain.text", "Disabled");

        // Delete user via confirmation dialog
        cy.contains("tr", "@lane.op").within(() => {
            cy.contains("button", "Delete").click();
        });
        cy.contains("Delete User Account?").should("be.visible");
        cy.get('[role="dialog"]').contains("button", "Delete").click();
        cy.wait("@deleteUser");
        cy.contains("@lane.op").should("not.exist");

        // Revoke existing Federation Token via confirmation dialog
        cy.contains('[role="tab"]', "Federation Tokens").click();
        cy.contains("Partner District HQ").should("be.visible");
        cy.contains("tr", "Partner District HQ").contains("button", "Revoke").click();
        cy.contains("Revoke Federation Token?").should("be.visible");
        cy.get('[role="dialog"]').contains("button", "Revoke").click();
        cy.wait("@revokeFedToken");
        cy.contains("No federation service tokens issued on this node.").should("be.visible");
    });

    it("honors ?tab=update routing, Federation Hub shortcut card, OIDC/Kiosk presets, and Backup Recovery -> Update navigation", () => {
        cy.viewport(1440, 900);
        window.history.replaceState({}, "", "/users?tab=update");

        cy.intercept({method: "GET", pathname: "/sensorhub/session"}, {
            statusCode: 200,
            body: {
                username: "admin",
                displayName: "Site Admin",
                primaryRole: "admin",
                roles: ["admin"],
                isAdmin: true,
                canAdjudicate: true,
                isReadOnly: false,
                allowedViews: [],
                mustChangePassword: false,
                passkeyUserId: "YWRtaW5fdXNlcjAx",
                passkeyCount: 0,
                authSource: "local",
                keepSignedIn: true,
                idleTimeoutSeconds: 0,
                absoluteTimeoutSeconds: 0,
                rpId: "portal.example.test",
                rpIdSupported: true,
            },
        }).as("getAdminSession");

        cy.intercept({method: "GET", pathname: "/sensorhub/session/account/passkeys"}, {
            statusCode: 200,
            body: {rpId: "portal.example.test", rpIdSupported: true, passkeyUserId: "YWRtaW5fdXNlcjAx", acceptedCredentialIds: [], passkeys: []},
        });

        cy.intercept({method: "GET", pathname: "/sensorhub/oscar/system-update/status"}, {
            statusCode: 200,
            body: {
                agentActive: true,
                guiUpdateEnabled: true,
                sandboxMode: false,
                requiresGitHubLogin: false,
                backupPossible: true,
                state: "IDLE",
                stage: "IDLE",
                progressPercent: 0,
                currentVersion: "4.3.0",
                availableDiskGib: 64.2,
                linuxCheckCommand: "sudo bash oscar.sh update check",
                linuxUpgradeCommand: "sudo bash oscar.sh update apply",
                linuxEnableBridgeCommand: "sudo bash oscar.sh update enable-ui-bridge",
                windowsCheckCommand: ".\\oscar.bat update check",
                windowsUpgradeCommand: ".\\oscar.bat update apply",
                windowsEnableBridgeCommand: ".\\oscar.bat update enable-ui-bridge",
            },
        }).as("getSystemUpdateStatus");

        cy.intercept({method: "GET", pathname: "/sensorhub/session/admin/overview"}, {
            statusCode: 200,
            body: {
                users: [],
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
                    effectiveRpId: "portal.example.test",
                    rpIdSupported: true,
                    oidcEnabled: false,
                    oidcProviderName: "Organization SSO",
                    oidcIssuerUrl: "",
                    oidcClientId: "",
                    oidcHasClientSecret: false,
                    oidcScopes: "openid profile email groups",
                    oidcAdminGroup: "oscar-admins",
                    oidcOperatorGroup: "oscar-operators",
                    oidcDefaultRole: "viewer",
                    externalIdentityConsoleUrl: "https://hub.example.org/",
                    trustedTunnelSsoEnabled: false,
                    trustedTunnelUserHeader: "X-Authentik-Username",
                    trustedTunnelGroupsHeader: "X-Authentik-Groups",
                    trustedTunnelHasSharedSecret: false,
                    trustedTunnelAutoProvisionViewer: false,
                },
                recovery: {
                    bootstrapPasswordScrubbed: true,
                    identityStorePersisted: true,
                    includedInBackupArchive: "oscar-state.tar.gz + deployment-secrets.tar.gz.enc",
                },
            },
        }).as("getOverview");

        cy.intercept({method: "PUT", pathname: "/sensorhub/session/admin/policy"}, (req) => {
            req.reply({
                statusCode: 200,
                body: {
                    ...req.body,
                    effectiveRpId: "portal.example.test",
                    rpIdSupported: true,
                    oidcHasClientSecret: Boolean(req.body.oidcClientSecret && req.body.oidcClientSecret !== "[UNCHANGED]"),
                    trustedTunnelHasSharedSecret: false,
                },
            });
        }).as("savePolicy");

        cy.mount(
            <LanguageProvider>
                <UsersAccessManager />
            </LanguageProvider>,
        );

        cy.wait(["@getAdminSession", "@getOverview"]);
        // ?tab=update opens Tab 5 automatically and shows Federation Hub card with section hash URLs
        cy.get('[data-testid="federation-hub-updates-card"]').should("be.visible");
        cy.get('[data-testid="open-hub-updates-btn"]').should("have.attr", "href", "https://hub.example.org/#updates");
        cy.contains("a", "Sites & Tunnels").should("have.attr", "href", "https://hub.example.org/#sites");
        cy.contains("a", "Users & Passkey Invites").should("have.attr", "href", "https://hub.example.org/#users");

        // Switch to Sign-In & SSO Policy -> apply Shared Kiosk preset & enable Corporate OIDC
        cy.contains('[role="tab"]', "Sign-In & SSO Policy").click();
        cy.contains("Shared Kiosk Shift Timeout").closest(".MuiCard-root").contains("button", "Apply Preset").click();
        cy.contains("label", "Idle timeout in seconds").parent().find("input").should("have.value", "1800");
        cy.contains("label", "Maximum session lifetime in seconds").parent().find("input").should("have.value", "28800");

        cy.contains("label", "Enable Organization OIDC Single Sign-On button on /login").click();
        cy.contains("label", "OIDC Issuer URL (HTTPS)").parent().find("input").type("https://idp.example.org/realms/port");
        cy.contains("label", "OIDC Client ID").parent().find("input").type("oscar-viewer-client");
        cy.get('[data-testid="oidc-trusted-ca-path-input"]').type("/opt/oscar/trusted_certificates/idp-ca.crt");
        cy.contains("button", "Save Security Policy").click();

        cy.wait("@savePolicy").then((interception) => {
            expect(interception.request.body.idleTimeoutSeconds).to.equal(1800);
            expect(interception.request.body.absoluteTimeoutSeconds).to.equal(28800);
            expect(interception.request.body.oidcEnabled).to.equal(true);
            expect(interception.request.body.oidcIssuerUrl).to.equal("https://idp.example.org/realms/port");
            expect(interception.request.body.oidcClientId).to.equal("oscar-viewer-client");
            expect(interception.request.body.oidcTrustedCaCertificatePath).to.equal("/opt/oscar/trusted_certificates/idp-ca.crt");
        });
        cy.contains("Session and SSO security policy saved.").should("be.visible");

        // Switch to Backup & Hardware Recovery -> verify USB link & jump back to System Update tab
        cy.contains('[role="tab"]', "Backup & Hardware Recovery").click();
        cy.contains("a", "USB NVMe Backups").should("have.attr", "href", "/usb-backups");
        cy.get('[data-testid="recovery-open-system-update-btn"]').click();
        cy.get('[data-testid="federation-hub-updates-card"]').should("be.visible");

        // Reset URL so later specs start cleanly
        cy.then(() => {
            window.history.replaceState({}, "", "/");
        });
    });
});
