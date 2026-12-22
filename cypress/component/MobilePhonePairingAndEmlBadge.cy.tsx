import React from 'react';
import { ThemeProvider, createTheme } from '@mui/material';
import EmlExtensionPanel, { resolveEmlVerificationBadge } from '@/app/_components/extensions/panels/EmlExtensionPanel';
import { getExtUiCopy } from '@/app/_components/extensions/extensionTypes';
import AdminMobileDetectorsPanel from '@/app/_components/admin/panels/AdminMobileDetectorsPanel';
import { getEnglishLocaleBundle, loadLocaleBundle } from '@/lib/i18n/localeLoader';

const theme = createTheme();

describe('v4.5.20 Mobile Phone Pairing & EML Verification UI', () => {
    it('maps EML verification modes to accurate trust badges and displays SHA-256 fingerprint', () => {
        expect(resolveEmlVerificationBadge('ed25519-signed')).to.deep.equal({
            label: 'Verified (Ed25519)',
            color: 'success',
            verified: true,
        });
        expect(resolveEmlVerificationBadge('sha256-allowlist')).to.deep.equal({
            label: 'Verified (Allowlist)',
            color: 'success',
            verified: true,
        });
        expect(resolveEmlVerificationBadge('jar-signed', true)).to.deep.equal({
            label: 'Verified (Signed JAR)',
            color: 'info',
            verified: true,
        });
        expect(resolveEmlVerificationBadge('jar-signed', false)).to.deep.equal({
            label: 'Signed JAR (Unpinned)',
            color: 'warning',
            verified: false,
        });
        expect(resolveEmlVerificationBadge('jar-signed')).to.deep.equal({
            label: 'Signed JAR (Unpinned)',
            color: 'warning',
            verified: false,
        });
        expect(resolveEmlVerificationBadge('audit-only')).to.deep.equal({
            label: 'Unpinned (Admin Trust)',
            color: 'warning',
            verified: false,
        });

        const sha = 'a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90';
        cy.mount(
            <ThemeProvider theme={theme}>
                <EmlExtensionPanel
                    baseId="test-eml"
                    copy={getExtUiCopy('en')}
                    eml={{
                        loaded: true,
                        customActive: true,
                        activeSource: 'custom',
                        fileName: 'llnl-ernie-vm250.zip',
                        sha256: sha,
                        archiveSha256: sha,
                        verificationMode: 'ed25519-signed',
                        allowlistEnforced: false,
                        ed25519Enforced: true,
                        unsignedJarsDisabled: true,
                        versionId: '2.5.0',
                        collimatedModelId: 'multi_site_collimated',
                        uncollimatedModelId: 'multi_site_uncollimated',
                        loadedAt: '2026-12-19T20:00:00Z',
                        lastError: '',
                    }}
                    uploading={false}
                    onUploadFile={async () => {}}
                    onOpenConfirmDialog={() => {}}
                />
            </ThemeProvider>
        );

        cy.get('[data-testid="eml-verification-badge"]').should('contain.text', 'Verified (Ed25519)');
        cy.get('[data-testid="eml-sha256-value"]').should('have.attr', 'title', sha);
    });

    it('renders unpinned warning badge for self-signed JARs when trustedCertPinned is false and verified info badge when pinned', () => {
        const sha = 'b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90a1';
        const baseEml = {
            loaded: true,
            customActive: true,
            activeSource: 'custom',
            fileName: 'custom-eml.jar',
            sha256: sha,
            archiveSha256: sha,
            verificationMode: 'jar-signed',
            allowlistEnforced: false,
            ed25519Enforced: false,
            unsignedJarsDisabled: false,
            versionId: '2.5.0',
            collimatedModelId: 'multi_site_collimated',
            uncollimatedModelId: 'multi_site_uncollimated',
            loadedAt: '2026-12-22T00:00:00Z',
            lastError: '',
        };

        cy.mount(
            <ThemeProvider theme={theme}>
                <EmlExtensionPanel
                    baseId="test-eml-unpinned"
                    copy={getExtUiCopy('en')}
                    eml={{ ...baseEml, trustedCertPinned: false }}
                    uploading={false}
                    onUploadFile={async () => {}}
                    onOpenConfirmDialog={() => {}}
                />
            </ThemeProvider>,
        );

        cy.get('[data-testid="eml-verification-badge"]')
            .should('contain.text', 'Signed JAR (Unpinned)')
            .and('not.contain.text', 'Verified (Signed JAR)')
            .and('have.class', 'MuiChip-colorWarning');
        cy.get('[data-testid="eml-verification-badge"] [data-testid="GppMaybeRoundedIcon"]').should('exist');
        cy.get('[data-testid="eml-verification-badge"] [data-testid="VerifiedUserRoundedIcon"]').should('not.exist');

        cy.mount(
            <ThemeProvider theme={theme}>
                <EmlExtensionPanel
                    baseId="test-eml-pinned"
                    copy={getExtUiCopy('en')}
                    eml={{ ...baseEml, trustedCertPinned: true }}
                    uploading={false}
                    onUploadFile={async () => {}}
                    onOpenConfirmDialog={() => {}}
                />
            </ThemeProvider>,
        );

        cy.get('[data-testid="eml-verification-badge"]')
            .should('contain.text', 'Verified (Signed JAR)')
            .and('have.class', 'MuiChip-colorInfo');
        cy.get('[data-testid="eml-verification-badge"] [data-testid="VerifiedUserRoundedIcon"]').should('exist');

        cy.wrap(null).then(async () => {
            await loadLocaleBundle('es');
            const esBadge = resolveEmlVerificationBadge('jar-signed', false, getExtUiCopy('es'));
            expect(esBadge).to.deep.equal({
                label: 'JAR firmado (Sin fijar)',
                color: 'warning',
                verified: false,
            });
        });
    });

    it('flags unpaired phone lanes and renders QR pairing token dialog on mint', () => {
        const adminCopy = getEnglishLocaleBundle().admin.adminConsole as Record<string, string>;
        const schemaLabels = {
            required: 'Required',
            addItem: 'Add',
            removeItem: 'Remove',
            secretPlaceholder: 'Saved secret',
            secretSetBadge: 'Set',
            emptyList: 'None',
            yes: 'Yes',
            no: 'No',
        };

        cy.intercept('GET', '/sensorhub/oscar/admin/mobile-detectors*', {
            statusCode: 200,
            body: {
                lang: 'en',
                dir: 'ltr',
                count: 1,
                mobileDetectors: [
                    {
                        id: 'mob-1',
                        name: 'Field D3S',
                        moduleClass: 'com.botts.impl.system.lane.mobile.MobileDetectorSystem',
                        state: 'STARTED',
                        started: true,
                        initialized: true,
                        autoStart: true,
                        lastError: '',
                        uniqueID: 'urn:osh:system:lane:mike-01',
                        operationalViewKeys: [],
                        detector: {
                            type: 'OSCAR_MIKE_PHONE',
                            configClass: 'com.botts.impl.system.lane.config.PhoneRPMConfig',
                            remoteHost: '',
                            remotePort: null,
                            laneKey: 'mike-01',
                            uploadPath: '/sensorhub/buckets/mobile/mike-01',
                            hasAllowedUsers: false,
                            activeTokenCount: 0,
                            paired: false,
                        },
                        config: {},
                    },
                ],
            },
        }).as('listDetectors');

        cy.intercept('GET', '/sensorhub/session/admin/mobile-tokens', {
            statusCode: 200,
            body: { mobileTokens: [], tlsSpkiSha256: '47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=' },
        }).as('listTokens');

        cy.intercept('POST', '/sensorhub/session/admin/mobile-tokens', {
            statusCode: 201,
            body: {
                token: 'oscar_mob_abcdef_TestTokenSecret123456',
                record: {
                    id: 'tok-1',
                    serviceUserId: 'svc-mob-abcdef',
                    label: 'Field D3S Phone',
                    laneKey: 'mike-01',
                    tokenPrefix: 'oscar_mob_abcdef',
                    enabled: true,
                    createdAt: Date.now(),
                    createdBy: 'admin',
                    expiresAt: Date.now() + 90 * 86400 * 1000,
                    lastUsedAt: 0,
                },
                pairingPayload: {
                    v: 1,
                    type: 'oscar-mobile-pair',
                    url: 'https://oscar.local',
                    lane: 'mike-01',
                    token: 'oscar_mob_abcdef_TestTokenSecret123456',
                    spkiSha256: '47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=',
                },
            },
        }).as('createToken');

        cy.mount(
            <ThemeProvider theme={theme}>
                <AdminMobileDetectorsPanel
                    locale="en"
                    copy={adminCopy}
                    schemaLabels={schemaLabels as any}
                />
            </ThemeProvider>
        );

        cy.wait('@listDetectors');
        cy.get('[data-testid="admin-mobile-unpaired-mob-1"]').should('contain.text', 'Unpaired — uploads blocked');
        cy.get('[data-testid="admin-mobile-pair-mob-1"]').click();
        cy.wait('@listTokens');
        cy.get('[data-testid="mobile-pair-no-tokens-warning"]').should('be.visible');
        cy.get('[data-testid="mobile-pair-mint-btn"]').click();
        cy.wait('@createToken');
        cy.get('[data-testid="mobile-pair-raw-token"]').should('contain.text', 'oscar_mob_abcdef_TestTokenSecret123456');
        cy.get('[data-testid="mobile-pair-qr-img"]').should('be.visible').and('have.attr', 'src').and('match', /^data:image\/png;base64,/);
    });
});
