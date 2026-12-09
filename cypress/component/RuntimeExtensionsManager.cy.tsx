import React from 'react';
import { LanguageProvider, Locale, useLanguage } from '@/app/contexts/LanguageContext';
import RuntimeExtensionsManager from '@/app/_components/extensions/RuntimeExtensionsManager';
import {
    createLeafletPmTilesLayer,
    isValidOfflineMapBounds,
    resolveAbsolutePmTilesUrl,
} from '@/app/_components/maps/PmTilesLayerFactory';

const MOCK_STATUS = {
    ocr: {
        activeSource: 'builtin',
        customActive: false,
        packageKind: 'builtin-onnx-pack',
        fileName: 'Bundled PP-OCRv3 + PARSeq (models/ocr)',
        sha256: '',
        engineId: 'OnnxOcrEngine (PP-OCRv3 + PARSeq INT8)',
        versionId: '3.11.0',
        fastRoiSupported: true,
        plateRuleSetId: 'builtin-latin',
        plateRuleDescription: 'Built-In Latin & ISO-6346 Filter',
        modelFiles: ['det.onnx', 'rec.onnx', 'dict.txt', 'stencil_det_fp32.onnx', 'parseq_rec_int8.onnx'],
        loadedAt: '',
        lastError: '',
    },
    maps: {
        activeSource: 'custom',
        customActive: true,
        builtinDefaultLabel: 'OpenStreetMap Streets + Esri World Imagery',
        activeFileName: 'east-tn-corridor.pmtiles',
        displayName: 'East Tennessee Vector Corridor',
        defaultBasemap: true,
        sizeBytes: 52428800,
        sha256: 'abc123def456',
        activatedAt: '2026-11-19T18:00:00Z',
        header: {
            specVersion: 3,
            tileType: 'mvt',
            tileTypeCode: 1,
            tileCompression: 'gzip',
            minZoom: 2,
            maxZoom: 15,
            minLon: -85.5,
            minLat: 35.0,
            maxLon: -83.0,
            maxLat: 36.8,
            centerZoom: 9,
            centerLon: -84.25,
            centerLat: 35.9,
            addressedTilesCount: 12450,
            tileEntriesCount: 11200,
        },
        tileUrl: '/sensorhub/oscar/extensions/maps/tiles/east-tn-corridor.pmtiles',
        storedPacks: [
            {
                fileName: 'east-tn-corridor.pmtiles',
                displayName: 'East Tennessee Vector Corridor',
                sizeBytes: 52428800,
                sha256: 'abc123def456',
                header: null,
                uploadedAt: '2026-11-19T18:00:00Z',
            },
        ],
        lastError: '',
    },
    spectroscopy: {
        activeSource: 'builtin',
        customActive: false,
        packageKind: 'builtin-webid-n42',
        fileName: 'Sandia Full Spectrum WebID + ANSI N42.42 / Cambio Parser',
        sha256: '',
        algorithmId: 'https://full-spectrum.sandia.gov/api/v1/',
        versionId: '3.11.0',
        executionMode: 'webid-primary',
        isotopeCount: 0,
        loadedAt: '',
        lastError: '',
    },
    trustedCerts: {
        activeSource: 'builtin',
        customActive: false,
        systemTrustedIssuerCount: 140,
        customCertificateCount: 0,
        customCertificates: [],
        generation: 1,
        lastError: '',
    },
    policyPacks: {
        activeSource: 'custom',
        customActive: true,
        builtinSummary: 'ANSI/OSCAR Standard Disposition Codes (Codes 1-11, 9998, 9999)',
        baseConfiguredCount: 0,
        effectiveCustomCodes: [{ code: 101, label: 'Verified Medical Radiopharmaceutical' }],
        activePack: {
            packId: 'port-authority-v1',
            version: '1.0.0',
            agencyName: 'Port Secondary Inspection',
            fileName: 'port-authority-v1.json',
            sha256: '99887766',
            codes: [{ code: 101, label: 'Verified Medical Radiopharmaceutical' }],
            operatorChecklist: ['Verify cargo manifest'],
            activatedAt: '2026-11-19T18:00:00Z',
        },
        lastError: '',
    },
    eml: {
        loaded: false,
        customActive: false,
        activeSource: 'unconfigured',
        fileName: '',
        sha256: '',
        versionId: '',
        collimatedModelId: '',
        uncollimatedModelId: '',
        loadedAt: '',
        lastError: '',
    },
    uff: {
        enabled: false,
        customActive: false,
        activeSource: 'disabled',
        sourceType: 'smb',
        shareUrl: '',
        subPath: '',
        localPath: '',
        domain: '',
        username: '',
        passwordConfigured: false,
        correlationWindowMinutes: 60,
        allowFuzzyOcrMatch: true,
        updatedAt: '',
        indexedCount: 0,
        uff2Count: 0,
        uff3Count: 0,
        scanners: [],
        lastRefreshAt: '',
        lastRefreshDurationMs: 0,
        lastError: '',
    },
    diagnostics: {
        activeSource: 'builtin',
        customActive: false,
        packageKind: 'builtin',
        fileName: '',
        sha256: '',
        packId: '',
        packVersion: '',
        displayName: '',
        description: '',
        builtinRuleCount: 19,
        customRuleCount: 0,
        totalRuleCount: 19,
        disabledRuleCount: 0,
        disabledRuleIds: [],
        parameterOverrideCount: 0,
        overriddenRuleIds: [],
        customRuleIds: [],
        builtinAdvisorCount: 6,
        customAdvisorCount: 0,
        totalAdvisorCount: 6,
        customAdvisorIds: [],
        loadedAt: null,
        lastError: '',
    },
};

const ADMIN_SESSION = {
    username: 'admin',
    displayName: 'Site Admin',
    primaryRole: 'admin',
    isAdmin: true,
    roles: ['admin'],
    canAdjudicate: true,
    isReadOnly: false,
    allowedViews: [],
    mustChangePassword: false,
};

describe('RuntimeExtensionsManager & PMTiles Helpers', () => {
    it('validates PMTiles helper bounds and creates vector and raster Leaflet layers', () => {
        expect(isValidOfflineMapBounds([[35.0, -85.5], [36.8, -83.0]])).to.equal(true);
        expect(isValidOfflineMapBounds([[36.8, -85.5], [35.0, -83.0]])).to.equal(false);
        expect(resolveAbsolutePmTilesUrl('/sensorhub/oscar/extensions/maps/tiles/a.pmtiles')).to.include(
            '/sensorhub/oscar/extensions/maps/tiles/a.pmtiles'
        );

        const mvtLayer = createLeafletPmTilesLayer(
            {
                active: true,
                fileName: 'region.pmtiles',
                displayName: 'Region Vector',
                tileUrl: '/sensorhub/oscar/extensions/maps/tiles/region.pmtiles',
                tileType: 'mvt',
                maxZoom: 14,
            },
            'en'
        );
        expect(mvtLayer).to.not.equal(null);

        const pngLayer = createLeafletPmTilesLayer(
            {
                active: true,
                fileName: 'sat.pmtiles',
                displayName: 'Region Satellite',
                tileUrl: '/sensorhub/oscar/extensions/maps/tiles/sat.pmtiles',
                tileType: 'png',
                maxZoom: 16,
            },
            'en'
        );
        expect(pngLayer).to.not.equal(null);
    });

    it('renders all 6 accessible tabs, navigates via keyboard arrows, and confirms reset via native dialog', () => {
        cy.viewport(2100, 900);
        cy.intercept({ method: 'GET', pathname: '/sensorhub/session' }, {
            statusCode: 200,
            body: {
                username: 'admin',
                displayName: 'Site Admin',
                primaryRole: 'admin',
                isAdmin: true,
                roles: ['admin'],
                canAdjudicate: true,
                isReadOnly: false,
                allowedViews: [],
                mustChangePassword: false,
            },
        }).as('sessionMe');

        cy.intercept('GET', '**/oscar/extensions/status', {
            statusCode: 200,
            body: MOCK_STATUS,
        }).as('extStatus');

        cy.intercept('POST', '**/oscar/extensions/maps/action', (req) => {
            expect(req.body).to.deep.equal({ action: 'reset' });
            req.reply({
                statusCode: 200,
                body: {
                    ...MOCK_STATUS,
                    maps: {
                        ...MOCK_STATUS.maps,
                        activeSource: 'builtin',
                        customActive: false,
                        displayName: 'OpenStreetMap Streets + Esri World Imagery',
                    },
                },
            });
        }).as('resetMaps');

        cy.mount(
            <LanguageProvider>
                <RuntimeExtensionsManager />
            </LanguageProvider>
        );

        cy.wait(['@sessionMe', '@extStatus']);
        cy.get('[data-testid="runtime-extensions-page"]').should('be.visible');
        cy.get('[data-testid="ext-tab-ocr"]').should('have.attr', 'aria-selected', 'true');
        cy.contains('OnnxOcrEngine (PP-OCRv3 + PARSeq INT8)').should('be.visible');

        // Keyboard arrow navigation to Offline Maps tab
        cy.get('[data-testid="ext-tab-ocr"]').focus().type('{rightarrow}');
        cy.get('[data-testid="ext-tab-maps"]').should('have.attr', 'aria-selected', 'true');
        cy.contains('East Tennessee Vector Corridor').should('be.visible');

        // Reset via native <dialog> confirmation
        cy.get('[data-testid="ext-maps-reset-btn"]').click();
        cy.get('dialog[open]').should('be.visible');
        cy.get('[data-testid="ext-dialog-confirm-btn"]').click();
        cy.wait('@resetMaps');
        cy.contains('OpenStreetMap Streets + Esri World Imagery').should('be.visible');

        // Verify 7th Cargo NII (WCO UFF) tab is disabled by default with zero background clutter
        cy.get('[data-testid="ext-tab-uff"]').click();
        cy.get('[data-testid="uff-ext-disabled-note"]').should('be.visible');
    });

    it('blocks non-admin operators with an informative warning banner', () => {
        cy.intercept({ method: 'GET', pathname: '/sensorhub/session' }, {
            statusCode: 200,
            body: {
                username: 'operator1',
                displayName: 'Operator',
                primaryRole: 'operator',
                isAdmin: false,
                roles: ['operator'],
                canAdjudicate: true,
                isReadOnly: false,
                allowedViews: [],
                mustChangePassword: false,
            },
        });

        cy.mount(
            <LanguageProvider>
                <RuntimeExtensionsManager />
            </LanguageProvider>
        );

        cy.get('[data-testid="ext-admin-required-alert"]').should('be.visible');
    });

    it('polls every 2s during async Cargo UFF indexing and displays truncation notice when capped', () => {
        cy.viewport(2100, 900);
        cy.clock();
        cy.intercept({ method: 'GET', pathname: '/sensorhub/session' }, {
            statusCode: 200,
            body: {
                username: 'admin',
                displayName: 'Site Admin',
                primaryRole: 'admin',
                isAdmin: true,
                roles: ['admin'],
                canAdjudicate: true,
                isReadOnly: false,
                allowedViews: [],
                mustChangePassword: false,
            },
        }).as('sessionMe');

        let statusCalls = 0;
        cy.intercept('GET', '**/oscar/extensions/status', (req) => {
            statusCalls += 1;
            const stillIndexing = statusCalls === 1;
            req.reply({
                statusCode: 200,
                body: {
                    ...MOCK_STATUS,
                    uff: {
                        ...MOCK_STATUS.uff,
                        enabled: true,
                        customActive: true,
                        activeSource: 'custom',
                        sourceType: 'local',
                        localPath: '/mnt/nii-share',
                        indexing: stillIndexing,
                        indexedCount: stillIndexing ? 0 : 10000,
                        uff2Count: stillIndexing ? 0 : 4200,
                        uff3Count: stillIndexing ? 0 : 5800,
                        truncated: !stillIndexing,
                        maxIndexedFiles: 10000,
                        discoveredTotal: 14500,
                    },
                },
            });
        }).as('extStatus');

        cy.mount(
            <LanguageProvider>
                <RuntimeExtensionsManager />
            </LanguageProvider>
        );

        cy.wait(['@sessionMe', '@extStatus']);
        cy.get('[data-testid="ext-tab-uff"]').click();
        cy.get('[data-testid="uff-ext-indexing-indicator"]')
            .should('be.visible')
            .and('contain.text', 'Indexing');
        cy.get('[data-testid="uff-ext-indexed-count"]').should('not.exist');
        cy.get('[data-testid="uff-ext-refresh-index-btn"]').should('be.disabled');

        cy.tick(2000);
        cy.wait('@extStatus');
        cy.get('[data-testid="uff-ext-indexing-indicator"]').should('not.exist');
        cy.get('[data-testid="uff-ext-indexed-count"]').should('contain.text', '10000');
        cy.get('[data-testid="uff-ext-refresh-index-btn"]').should('not.be.disabled');
        cy.get('[data-testid="uff-ext-truncated-notice"]')
            .should('be.visible')
            .and('contain.text', '10,000')
            .and('contain.text', '14,500+');

        // Verify Test Connection result card also surfaces truncation metadata
        cy.intercept('POST', '**/oscar/extensions/uff/action', (req) => {
            if (req.body?.action === 'test-connection') {
                req.reply({
                    statusCode: 200,
                    body: {
                        ok: true,
                        sourceType: 'local',
                        target: '/mnt/nii-share',
                        discoveredUffCount: 10000,
                        truncated: true,
                        discoveredTotal: 14500,
                        maxIndexedFiles: 10000,
                        latencyMs: 42,
                        sampleUffUuid: '11223344-5566-7788-99aa-bbccddeeff00',
                        sampleUffVersion: '3.0.0',
                        sampleScannerId: 'EAGLE-P60',
                    },
                });
            }
        }).as('uffTestConn');

        cy.get('[data-testid="uff-ext-test-btn"]').click();
        cy.wait('@uffTestConn');
        cy.get('[data-testid="uff-ext-test-result"]')
            .should('be.visible')
            .and('contain.text', '/mnt/nii-share')
            .and('contain.text', '10,000');
        cy.get('[data-testid="uff-ext-test-truncated-notice"]')
            .should('be.visible')
            .and('contain.text', '10,000')
            .and('contain.text', '14,500+');
    });

    describe('Domain #8 Predictive Maintenance Rules & Advisors (diagnostics)', () => {
        let originalUrl = '';

        beforeEach(() => {
            window.localStorage.setItem('language', 'en');
            originalUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        });

        afterEach(() => {
            if (originalUrl) {
                window.history.replaceState({}, '', originalUrl);
            }
        });

        it('renders Tab #8 shipped defaults (19 rules, 6 advisors), 4-language tab labels, and artifact download/health links', () => {
            cy.viewport(2100, 900);
            cy.intercept({ method: 'GET', pathname: '/sensorhub/session' }, {
                statusCode: 200,
                body: ADMIN_SESSION,
            }).as('sessionMe');

            cy.intercept('GET', '**/oscar/extensions/status', {
                statusCode: 200,
                body: MOCK_STATUS,
            }).as('extStatus');

            cy.intercept('GET', '**/oscar/extensions/templates/diagnostics-pack.json', {
                statusCode: 200,
                headers: { 'content-type': 'application/json' },
                body: { packId: 'starter-template', packVersion: '1.0.0', ruleOverrides: {} },
            }).as('downloadTemplate');

            cy.intercept('GET', '**/oscar/extensions/diagnostics/export', {
                statusCode: 200,
                headers: { 'content-type': 'application/json' },
                body: { activeSource: 'builtin', ruleOverrides: {} },
            }).as('exportConfig');

            const LocaleHarness = () => {
                const { setLanguage } = useLanguage();
                return (
                    <div>
                        {(['en', 'es', 'fr', 'el'] as Locale[]).map((loc) => (
                            <button
                                key={loc}
                                type="button"
                                data-testid={`ext-set-locale-${loc}`}
                                onClick={() => setLanguage(loc)}
                            >
                                {loc}
                            </button>
                        ))}
                        <RuntimeExtensionsManager />
                    </div>
                );
            };

            cy.mount(
                <LanguageProvider>
                    <LocaleHarness />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);
            cy.get('[data-testid="extensions-tab-diagnostics"]')
                .should('be.visible')
                .and('contain.text', 'Predictive Maintenance')
                .click();

            cy.get('[data-testid="extensions-tab-diagnostics"]').should('have.attr', 'aria-selected', 'true');
            cy.get('[data-testid="diagnostics-extension-panel"]').should('be.visible').within(() => {
                cy.get('[data-testid="ext-source-chip-builtin"]').should('contain.text', 'SHIPPED DEFAULT ACTIVE');
                cy.get('[data-testid="diagnostics-kpi-rules"]')
                    .should('contain.text', '19')
                    .and('contain.text', '19 built-in + 0 custom');
                cy.get('[data-testid="diagnostics-kpi-advisors"]')
                    .should('contain.text', '6')
                    .and('contain.text', '6 built-in + 0 custom');
                cy.get('[data-testid="diagnostics-kpi-overrides"]').should('contain.text', '0');
                cy.get('[data-testid="diagnostics-kpi-disabled"]').should('contain.text', '0');
                cy.get('[data-testid="diagnostics-reset-default-btn"]').should('not.exist');
                cy.get('[data-testid="diagnostics-open-health-btn"]')
                    .should('have.attr', 'href', '/health?tab=issues');
                cy.get('[data-testid="diagnostics-extension-file-input"]')
                    .should('have.attr', 'accept', '.json,.jar,.zip');
                cy.get('[data-testid="diagnostics-extension-upload-btn"]').should('be.visible');
            });

            cy.get('[data-testid="diagnostics-download-template-btn"]').click();
            cy.wait('@downloadTemplate');

            cy.get('[data-testid="diagnostics-export-config-btn"]').click();
            cy.wait('@exportConfig');

            // Verify 4-language parity for Tab #8 label & panel copy
            cy.get('[data-testid="ext-set-locale-es"]').click({ force: true });
            cy.get('[data-testid="extensions-tab-diagnostics"]').should('contain.text', 'Mantenimiento predictivo');
            cy.get('[data-testid="diagnostics-extension-panel"]').should('contain.text', '19 integradas + 0 personalizadas');

            cy.get('[data-testid="ext-set-locale-fr"]').click({ force: true });
            cy.get('[data-testid="extensions-tab-diagnostics"]').should('contain.text', 'Maintenance prédictive');
            cy.get('[data-testid="diagnostics-extension-panel"]').should('contain.text', '19 intégrées + 0 personnalisées');

            cy.get('[data-testid="ext-set-locale-el"]').click({ force: true });
            cy.get('[data-testid="extensions-tab-diagnostics"]').should('contain.text', 'Προβλεπτική Συντήρηση');
            cy.get('[data-testid="diagnostics-extension-panel"]').should('contain.text', '19 ενσωματωμένοι + 0 προσαρμοσμένοι');
        });

        it('honors ?tab=diagnostics query parameter on initial load', () => {
            window.history.replaceState({}, '', '/extensions?tab=diagnostics');

            cy.intercept({ method: 'GET', pathname: '/sensorhub/session' }, {
                statusCode: 200,
                body: ADMIN_SESSION,
            }).as('sessionMe');

            cy.intercept('GET', '**/oscar/extensions/status', {
                statusCode: 200,
                body: MOCK_STATUS,
            }).as('extStatus');

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);
            cy.get('[data-testid="extensions-tab-diagnostics"]').should('have.attr', 'aria-selected', 'true');
            cy.get('[data-testid="ext-tab-ocr"]').should('have.attr', 'aria-selected', 'false');
            cy.get('[data-testid="diagnostics-extension-panel"]').should('be.visible');
        });

        it('renders custom json-pack and spi-jar statuses with override, disabled, custom rule, and advisor chips', () => {
            window.history.replaceState({}, '', '/extensions?tab=diagnostics');

            const jsonPackStatus = {
                ...MOCK_STATUS,
                diagnostics: {
                    activeSource: 'custom',
                    customActive: true,
                    packageKind: 'json-pack',
                    fileName: 'site-thresholds-v2.json',
                    sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
                    packId: 'port-alpha-tuning',
                    packVersion: '2.1.0',
                    displayName: 'Port Alpha Predictive Thresholds',
                    description: 'Raises diurnal swing threshold for high-ambient summer crossings.',
                    builtinRuleCount: 19,
                    customRuleCount: 0,
                    totalRuleCount: 19,
                    disabledRuleCount: 1,
                    disabledRuleIds: ['camera-optics-ocr'],
                    parameterOverrideCount: 3,
                    overriddenRuleIds: ['gamma-diurnal-drift', 'host-nvme-wear'],
                    customRuleIds: [],
                    builtinAdvisorCount: 6,
                    customAdvisorCount: 0,
                    totalAdvisorCount: 6,
                    customAdvisorIds: [],
                    loadedAt: '2026-12-04T18:15:00Z',
                    lastError: '',
                },
            };

            const spiJarStatus = {
                ...MOCK_STATUS,
                diagnostics: {
                    activeSource: 'custom',
                    customActive: true,
                    packageKind: 'spi-jar',
                    fileName: 'port-custom-spi-1.3.0.jar',
                    sha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
                    packId: 'port-custom-spi',
                    packVersion: '1.3.0',
                    displayName: 'Port Custom SPI Rules & Advisor',
                    description: 'Adds custom He-3 surge detection and site-specific hardware checks.',
                    builtinRuleCount: 19,
                    customRuleCount: 2,
                    totalRuleCount: 21,
                    disabledRuleCount: 0,
                    disabledRuleIds: [],
                    parameterOverrideCount: 0,
                    overriddenRuleIds: [],
                    customRuleIds: ['site-he3-surge', 'site-hv-ripple'],
                    builtinAdvisorCount: 6,
                    customAdvisorCount: 1,
                    totalAdvisorCount: 7,
                    customAdvisorIds: ['port-custom-rpm-advisor'],
                    loadedAt: '2026-12-04T19:00:00Z',
                    lastError: '',
                },
            };

            cy.intercept({ method: 'GET', pathname: '/sensorhub/session' }, {
                statusCode: 200,
                body: ADMIN_SESSION,
            }).as('sessionMe');

            let callIdx = 0;
            cy.intercept('GET', '**/oscar/extensions/status', (req) => {
                callIdx += 1;
                req.reply({
                    statusCode: 200,
                    body: callIdx === 1 ? jsonPackStatus : spiJarStatus,
                });
            }).as('extStatus');

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);
            cy.get('[data-testid="diagnostics-extension-panel"]').within(() => {
                cy.get('[data-testid="ext-source-chip-custom"]').should('contain.text', 'CUSTOM OVERRIDE (UPGRADE-SAFE)');
                cy.get('[data-testid="diagnostics-package-kind-chip"]').should('contain.text', 'json-pack');
                cy.get('[data-testid="diagnostics-sha256"]')
                    .should('contain.text', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
                cy.get('[data-testid="diagnostics-kpi-overrides"]').should('contain.text', '3');
                cy.get('[data-testid="diagnostics-kpi-disabled"]').should('contain.text', '1');
                cy.get('[data-testid="diagnostics-custom-details"]')
                    .should('contain.text', 'Port Alpha Predictive Thresholds')
                    .and('contain.text', 'port-alpha-tuning')
                    .and('contain.text', 'v2.1.0')
                    .and('contain.text', 'site-thresholds-v2.json');
                cy.get('[data-testid="diagnostics-overridden-rules-list"]')
                    .should('contain.text', 'gamma-diurnal-drift')
                    .and('contain.text', 'host-nvme-wear');
                cy.get('[data-testid="diagnostics-disabled-rules-list"]')
                    .should('contain.text', 'camera-optics-ocr');
            });

            // Refresh into spi-jar custom state
            cy.get('[data-testid="ext-refresh-btn"]').click();
            cy.wait('@extStatus');

            cy.get('[data-testid="diagnostics-extension-panel"]').within(() => {
                cy.get('[data-testid="diagnostics-package-kind-chip"]').should('contain.text', 'spi-jar');
                cy.get('[data-testid="diagnostics-kpi-rules"]')
                    .should('contain.text', '21')
                    .and('contain.text', '19 built-in + 2 custom');
                cy.get('[data-testid="diagnostics-kpi-advisors"]')
                    .should('contain.text', '7')
                    .and('contain.text', '6 built-in + 1 custom');
                cy.get('[data-testid="diagnostics-custom-rules-list"]')
                    .should('contain.text', 'site-he3-surge')
                    .and('contain.text', 'site-hv-ripple');
                cy.get('[data-testid="diagnostics-custom-advisors-list"]')
                    .should('contain.text', 'port-custom-rpm-advisor');
            });
        });

        it('uploads a rule pack via /diagnostics/upload and resets to shipped default via /diagnostics/action', () => {
            window.history.replaceState({}, '', '/extensions?tab=diagnostics');

            const uploadedStatus = {
                ...MOCK_STATUS,
                diagnostics: {
                    ...MOCK_STATUS.diagnostics,
                    activeSource: 'custom',
                    customActive: true,
                    packageKind: 'json-pack',
                    fileName: 'custom-rules.json',
                    sha256: '1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef',
                    packId: 'site-pack-v1',
                    packVersion: '1.0.0',
                    displayName: 'Site Uploaded Pack',
                    description: 'Uploaded through browser.',
                    parameterOverrideCount: 2,
                    overriddenRuleIds: ['gamma-diurnal-drift'],
                    loadedAt: '2026-12-04T20:00:00Z',
                },
            };

            cy.intercept({ method: 'GET', pathname: '/sensorhub/session' }, {
                statusCode: 200,
                body: ADMIN_SESSION,
            }).as('sessionMe');

            cy.intercept('GET', '**/oscar/extensions/status', {
                statusCode: 200,
                body: MOCK_STATUS,
            }).as('extStatus');

            cy.intercept('POST', '**/oscar/extensions/diagnostics/upload*', (req) => {
                expect(req.url).to.include('/diagnostics/upload?fileName=custom-rules.json');
                expect(req.headers['x-requested-with']).to.equal('OSCAR-Viewer');
                req.reply({
                    statusCode: 200,
                    body: uploadedStatus,
                });
            }).as('uploadDiagnostics');

            cy.intercept('POST', '**/oscar/extensions/diagnostics/action', (req) => {
                expect(req.body).to.deep.equal({ action: 'reset' });
                req.reply({
                    statusCode: 200,
                    body: MOCK_STATUS,
                });
            }).as('resetDiagnostics');

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);

            // Upload a JSON rule pack via the diagnostics file input
            cy.get('[data-testid="diagnostics-extension-file-input"]').selectFile(
                {
                    contents: Cypress.Buffer.from(JSON.stringify({ packId: 'site-pack-v1', ruleOverrides: {} })),
                    fileName: 'custom-rules.json',
                    mimeType: 'application/json',
                },
                { force: true }
            );

            cy.wait('@uploadDiagnostics');
            cy.get('[data-testid="diagnostics-extension-panel"]').within(() => {
                cy.get('[data-testid="ext-source-chip-custom"]').should('be.visible');
                cy.get('[data-testid="diagnostics-custom-details"]').should('contain.text', 'Site Uploaded Pack');
                cy.get('[data-testid="diagnostics-reset-default-btn"]').should('be.visible').click();
            });

            // Confirm reset inside native <dialog>
            cy.get('dialog[open]').should('be.visible');
            cy.get('[data-testid="ext-dialog-confirm-btn"]').click();
            cy.wait('@resetDiagnostics');

            cy.get('[data-testid="diagnostics-extension-panel"]').within(() => {
                cy.get('[data-testid="ext-source-chip-builtin"]').should('be.visible');
                cy.get('[data-testid="diagnostics-kpi-rules"]').should('contain.text', '19 built-in + 0 custom');
                cy.get('[data-testid="diagnostics-reset-default-btn"]').should('not.exist');
            });
        });
    });

    describe('Desktop Overflow Menu (Strategy 2: tabs + menu)', () => {
        beforeEach(() => {
            window.localStorage.setItem('language', 'en');
            cy.intercept({ method: 'GET', pathname: '/sensorhub/session' }, {
                statusCode: 200,
                body: ADMIN_SESSION,
            }).as('sessionMe');

            cy.intercept('GET', '**/oscar/extensions/status', {
                statusCode: 200,
                body: MOCK_STATUS,
            }).as('extStatus');
        });

        it('shows external ⋯ trigger on narrow viewports, selects Predictive Maintenance from menu, reveals tab inside tablist, and keeps focus on the selected tab', () => {
            cy.viewport(1024, 720);

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);

            // Trigger must sit outside role="tablist" and expose menu button semantics
            cy.get('[data-testid="ext-tabs-more-btn"]')
                .should('be.visible')
                .and('have.attr', 'aria-haspopup', 'menu')
                .and('have.attr', 'aria-expanded', 'false')
                .and('have.attr', 'aria-label', 'More extension categories')
                .then(($btn) => {
                    expect($btn.closest('[role="tablist"]').length).to.equal(0);
                });

            // Predictive Maintenance (Tab #8) is clipped out of sight at 1024px while OCR is selected
            cy.get('[data-testid="extensions-tab-diagnostics"]')
                .should('have.class', 'oscar-overflow-tab--clipped')
                .and('not.be.visible');

            // Open overflow menu via pointer click -> shows overflowed Predictive Maintenance item
            cy.get('[data-testid="ext-tabs-more-btn"]').click();
            cy.get('[data-testid="ext-tabs-more-btn"]').should('have.attr', 'aria-expanded', 'true');
            cy.get('[data-testid="ext-tabs-more-menu"]').should('be.visible');
            cy.get('[data-testid="ext-more-item-ocr"]').should('have.attr', 'hidden');
            cy.get('[data-testid="ext-more-item-diagnostics"]')
                .should('be.visible')
                .and('contain.text', 'Predictive Maintenance')
                .click();

            // Menu closes, Tab #8 is selected & revealed inside tablist bounds, panel activates, and focus stays on Tab #8
            cy.get('[data-testid="ext-tabs-more-btn"]').should('have.attr', 'aria-expanded', 'false');
            cy.get('[data-testid="ext-tabs-more-menu"]').should('not.be.visible');
            cy.get('[data-testid="extensions-tab-diagnostics"]')
                .should('be.visible')
                .and('have.attr', 'aria-selected', 'true')
                .then(($tab) => {
                    const tabEl = $tab[0];
                    const listEl = tabEl.closest('[role="tablist"]') as HTMLElement;
                    const tabRect = tabEl.getBoundingClientRect();
                    const listRect = listEl.getBoundingClientRect();
                    expect(tabRect.left).to.be.at.least(listRect.left - 1);
                    expect(tabRect.right).to.be.at.most(listRect.right + 1);
                    expect(document.activeElement).to.equal(tabEl);
                });
            cy.get('[data-testid="diagnostics-extension-panel"]').should('be.visible');

            // Preceding displaced tab (Cargo NII) is now listed in the overflow menu
            cy.get('[data-testid="ext-tabs-more-btn"]').click();
            cy.get('[data-testid="ext-more-item-uff"]').should('be.visible');
            cy.get('[data-testid="ext-more-item-diagnostics"]').should('have.attr', 'hidden');
        });

        it('supports ArrowDown keyboard open/navigation and Escape close restoring focus to trigger', () => {
            cy.viewport(960, 720);

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);

            cy.get('[data-testid="ext-tabs-more-btn"]').should('be.visible').focus().type('{downarrow}');
            cy.get('[data-testid="ext-tabs-more-btn"]').should('have.attr', 'aria-expanded', 'true');
            cy.get('[data-testid="ext-tabs-more-menu"]').should('be.visible');

            // Focus lands on the first visible overflowed menu item inside the popover
            cy.focused()
                .should('be.visible')
                .and('have.attr', 'data-testid')
                .and('match', /^ext-more-item-/);

            // End jumps to the last overflowed item (Organization SOP)
            cy.focused().type('{end}');
            cy.focused().should('have.attr', 'data-testid', 'ext-more-item-sop');

            // Escape closes menu and restores focus to the ⋯ trigger button
            cy.focused().type('{esc}');
            cy.get('[data-testid="ext-tabs-more-btn"]').should('have.attr', 'aria-expanded', 'false');
            cy.get('[data-testid="ext-tabs-more-menu"]').should('not.be.visible');
            cy.focused().should('have.attr', 'data-testid', 'ext-tabs-more-btn');
        });

        it('hides the ⋯ button on wide viewports where all 8 tabs fit and localizes aria-label across 4 languages', () => {
            cy.viewport(2200, 900);

            const LocaleHarness = () => {
                const { setLanguage } = useLanguage();
                return (
                    <div>
                        {(['en', 'es', 'fr', 'el'] as Locale[]).map((loc) => (
                            <button
                                key={loc}
                                type="button"
                                data-testid={`overflow-set-locale-${loc}`}
                                onClick={() => setLanguage(loc)}
                            >
                                {loc}
                            </button>
                        ))}
                        <RuntimeExtensionsManager />
                    </div>
                );
            };

            cy.mount(
                <LanguageProvider>
                    <LocaleHarness />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);

            // Wide viewport: all 8 tabs fit and ⋯ trigger is hidden
            cy.get('[data-testid="extensions-tab-diagnostics"]').should('be.visible');
            cy.get('[data-testid="ext-tabs-more-btn"]').should('not.be.visible').and('have.attr', 'hidden');

            // Narrow viewport: ⋯ trigger appears with localized 4-language aria-label
            cy.viewport(960, 720);
            cy.get('[data-testid="ext-tabs-more-btn"]')
                .should('be.visible')
                .and('have.attr', 'aria-label', 'More extension categories');

            cy.get('[data-testid="overflow-set-locale-es"]').click({ force: true });
            cy.get('[data-testid="ext-tabs-more-btn"]')
                .should('have.attr', 'aria-label', 'Más categorías de extensiones');

            cy.get('[data-testid="overflow-set-locale-fr"]').click({ force: true });
            cy.get('[data-testid="ext-tabs-more-btn"]')
                .should('have.attr', 'aria-label', 'Autres catégories d’extensions');

            cy.get('[data-testid="overflow-set-locale-el"]').click({ force: true });
            cy.get('[data-testid="ext-tabs-more-btn"]')
                .should('have.attr', 'aria-label', 'Περισσότερες κατηγορίες επεκτάσεων');
        });
    });

    describe('Characterization Coverage Across All 8 Extension Domains', () => {
        let originalUrl = '';

        beforeEach(() => {
            window.localStorage.setItem('language', 'en');
            originalUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
            cy.viewport(2200, 900);
            cy.intercept({ method: 'GET', pathname: '/sensorhub/session' }, {
                statusCode: 200,
                body: ADMIN_SESSION,
            }).as('sessionMe');
        });

        afterEach(() => {
            if (originalUrl) {
                window.history.replaceState({}, '', originalUrl);
            }
        });

        it('switches cleanly across all 8 extension tabs and honors ?tab= query params', () => {
            window.history.replaceState({}, '', '/extensions?tab=trusted-certs');
            cy.intercept('GET', '**/oscar/extensions/status', {
                statusCode: 200,
                body: MOCK_STATUS,
            }).as('extStatus');
            cy.intercept('GET', '**/oscar/extensions/diagnostics/export', {
                statusCode: 200,
                body: {
                    schema: 'org.oscar.diagnostics-pack',
                    version: 1,
                    packId: 'default',
                    packVersion: '1.0.0',
                    displayName: 'Default',
                    description: '',
                    disabledRuleIds: [],
                    ruleParameterOverrides: {},
                    activeRuleCatalog: [],
                },
            }).as('diagExport');

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);

            // Initial query param selects trusted-certs
            cy.get('[data-testid="ext-tab-trusted-certs"]').should('have.attr', 'aria-selected', 'true');
            cy.contains('Composite TLS Truststore Status').should('be.visible');

            const domainChecks: Array<{ tabTestId: string; expectedHeading: string }> = [
                { tabTestId: 'ext-tab-ocr', expectedHeading: 'Active OCR Engine & Plate Rules' },
                { tabTestId: 'ext-tab-maps', expectedHeading: 'Active Basemap Configuration' },
                { tabTestId: 'ext-tab-spectroscopy', expectedHeading: 'Active Secondary Spectroscopy Engine' },
                { tabTestId: 'ext-tab-trusted-certs', expectedHeading: 'Composite TLS Truststore Status' },
                { tabTestId: 'ext-tab-policy-packs', expectedHeading: 'Active Disposition Codes & Policy' },
                { tabTestId: 'ext-tab-eml', expectedHeading: 'EML Alarm Assessment Runtime' },
                { tabTestId: 'ext-tab-uff', expectedHeading: 'Cargo NII Share Status' },
                { tabTestId: 'extensions-tab-diagnostics', expectedHeading: 'Active Predictive Maintenance Rules & Advisors' },
            ];

            domainChecks.forEach(({ tabTestId, expectedHeading }) => {
                cy.get(`[data-testid="${tabTestId}"]`).click();
                cy.get(`[data-testid="${tabTestId}"]`).should('have.attr', 'aria-selected', 'true');
                cy.contains(expectedHeading).should('be.visible');
            });
        });

        it('handles OCR template download, upload, cancel-reset, and confirm-reset flows', () => {
            const customOcrStatus = {
                ...MOCK_STATUS,
                ocr: {
                    ...MOCK_STATUS.ocr,
                    activeSource: 'custom',
                    customActive: true,
                    fileName: 'regional-ocr-pack.zip',
                    engineId: 'CustomRegionalOcrEngine',
                    versionId: '2.0.0',
                    plateRuleSetId: 'eu-latin-v2',
                    plateRuleDescription: 'Regional EU Plate Rules',
                },
            };

            cy.intercept('GET', '**/oscar/extensions/status', {
                statusCode: 200,
                body: MOCK_STATUS,
            }).as('extStatus');

            cy.intercept('GET', '**/oscar/extensions/templates/ocr-pack.zip', {
                statusCode: 200,
                headers: { 'content-type': 'application/zip' },
                body: 'PK-mock',
            }).as('ocrTemplate');

            cy.intercept('POST', '**/oscar/extensions/ocr/upload*', (req) => {
                expect(req.url).to.include('/ocr/upload?filename=regional-ocr-pack.zip');
                expect(req.headers['x-requested-with']).to.equal('OSCAR-Viewer');
                req.reply({ statusCode: 200, body: customOcrStatus });
            }).as('uploadOcr');

            let resetCount = 0;
            cy.intercept('POST', '**/oscar/extensions/ocr/action', (req) => {
                resetCount += 1;
                expect(req.body).to.deep.equal({ action: 'reset' });
                req.reply({ statusCode: 200, body: MOCK_STATUS });
            }).as('resetOcr');

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);

            cy.get('[data-testid="ext-ocr-template-btn"]').click();
            cy.wait('@ocrTemplate');

            cy.get('[data-testid="ext-upload-btn-ocr"]')
                .closest('.oscar-ext-dropzone')
                .find('input[type="file"]')
                .selectFile(
                    {
                        contents: Cypress.Buffer.from('mock-zip'),
                        fileName: 'regional-ocr-pack.zip',
                        mimeType: 'application/zip',
                    },
                    { force: true }
                );

            cy.wait('@uploadOcr');
            cy.contains('Activated "regional-ocr-pack.zip" for OCR Models & Engines.').should('be.visible');
            cy.contains('CustomRegionalOcrEngine (v2.0.0)').should('be.visible');

            // Cancel dialog does NOT invoke reset API
            cy.get('[data-testid="ext-ocr-reset-btn"]').click();
            cy.get('dialog[open]').should('be.visible').contains('button', 'Cancel').click();
            cy.get('dialog[open]').should('not.exist');
            cy.then(() => {
                expect(resetCount).to.equal(0);
            });

            // Confirm dialog invokes reset API
            cy.get('[data-testid="ext-ocr-reset-btn"]').click();
            cy.get('[data-testid="ext-dialog-confirm-btn"]').click();
            cy.wait('@resetOcr');
            cy.contains('OCR Models & Engines: updated.').should('be.visible');
            cy.get('[data-testid="ext-ocr-reset-btn"]').should('not.exist');
        });

        it('handles Offline Maps upload options, default basemap toggle, pack activation, and pack deletion', () => {
            const twoPackStatus = {
                ...MOCK_STATUS,
                maps: {
                    ...MOCK_STATUS.maps,
                    storedPacks: [
                        ...MOCK_STATUS.maps.storedPacks,
                        {
                            fileName: 'west-port.pmtiles',
                            displayName: 'West Port',
                            sizeBytes: 10485760,
                            sha256: '111222333',
                            header: null,
                            uploadedAt: '2026-11-20T12:00:00Z',
                        },
                    ],
                },
            };

            cy.intercept('GET', '**/oscar/extensions/status', {
                statusCode: 200,
                body: twoPackStatus,
            }).as('extStatus');

            cy.intercept('POST', '**/oscar/extensions/maps/upload*', (req) => {
                expect(req.url).to.include('filename=north-corridor.pmtiles');
                expect(req.url).to.include('displayName=North+Corridor');
                expect(req.url).to.include('defaultBasemap=false');
                req.reply({ statusCode: 200, body: twoPackStatus });
            }).as('uploadMap');

            cy.intercept('POST', '**/oscar/extensions/maps/action', (req) => {
                if (req.body.action === 'set-default') {
                    req.reply({
                        statusCode: 200,
                        body: {
                            ...twoPackStatus,
                            maps: { ...twoPackStatus.maps, defaultBasemap: req.body.defaultBasemap },
                        },
                    });
                } else if (req.body.action === 'activate') {
                    req.reply({
                        statusCode: 200,
                        body: {
                            ...twoPackStatus,
                            maps: {
                                ...twoPackStatus.maps,
                                activeFileName: req.body.fileName,
                                displayName: 'West Port',
                            },
                        },
                    });
                } else if (req.body.action === 'delete-pack') {
                    req.reply({
                        statusCode: 200,
                        body: {
                            ...twoPackStatus,
                            maps: {
                                ...twoPackStatus.maps,
                                storedPacks: twoPackStatus.maps.storedPacks.filter(
                                    (p) => p.fileName !== req.body.fileName
                                ),
                            },
                        },
                    });
                }
            }).as('mapAction');

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);
            cy.get('[data-testid="ext-tab-maps"]').click();

            // Toggle active default basemap checkbox
            cy.contains('label', 'Use as default basemap on Map view').find('input[type="checkbox"]').click();
            cy.wait('@mapAction').its('request.body').should('deep.equal', {
                action: 'set-default',
                defaultBasemap: false,
            });

            // Activate non-active stored pack
            cy.contains('tr', 'west-port.pmtiles').contains('button', 'Activate').click();
            cy.wait('@mapAction').its('request.body').should('deep.equal', {
                action: 'activate',
                fileName: 'west-port.pmtiles',
            });

            // Delete stored pack via native confirmation dialog
            cy.get('button[aria-label="Delete west-port.pmtiles"]').click();
            cy.get('dialog[open]').should('contain.text', 'Delete west-port.pmtiles?');
            cy.get('[data-testid="ext-dialog-confirm-btn"]').click();
            cy.wait('@mapAction').its('request.body').should('deep.equal', {
                action: 'delete-pack',
                fileName: 'west-port.pmtiles',
            });

            // Upload a PMTiles file with custom display name and defaultBasemap unchecked
            cy.contains('label', 'Optional Layer Display Name')
                .parent()
                .find('input')
                .type('North Corridor');
            cy.contains('label', 'Make active default basemap immediately upon upload')
                .find('input[type="checkbox"]')
                .click();
            cy.get('[data-testid="ext-upload-btn-maps"]')
                .closest('.oscar-ext-dropzone')
                .find('input[type="file"]')
                .selectFile(
                    {
                        contents: Cypress.Buffer.from('pmtiles-mock'),
                        fileName: 'north-corridor.pmtiles',
                        mimeType: 'application/octet-stream',
                    },
                    { force: true }
                );
            cy.wait('@uploadMap');
            // Display name input resets after successful upload
            cy.contains('label', 'Optional Layer Display Name')
                .parent()
                .find('input')
                .should('have.value', '');
        });

        it('handles Spectroscopy template download, override upload, mode toggle, and reset', () => {
            const customSpecStatus = {
                ...MOCK_STATUS,
                spectroscopy: {
                    ...MOCK_STATUS.spectroscopy,
                    activeSource: 'custom',
                    customActive: true,
                    fileName: 'site-isotopes.json',
                    algorithmId: 'LocalPhotopeakEngine',
                    executionMode: 'override',
                    isotopeCount: 42,
                },
            };

            cy.intercept('GET', '**/oscar/extensions/status', {
                statusCode: 200,
                body: MOCK_STATUS,
            }).as('extStatus');

            cy.intercept('GET', '**/oscar/extensions/templates/isotope-library.json', {
                statusCode: 200,
                headers: { 'content-type': 'application/json' },
                body: { isotopes: [] },
            }).as('specTemplate');

            cy.intercept('POST', '**/oscar/extensions/spectroscopy/upload*', (req) => {
                expect(req.url).to.include('filename=site-isotopes.json');
                expect(req.url).to.include('executionMode=override');
                req.reply({ statusCode: 200, body: customSpecStatus });
            }).as('uploadSpec');

            cy.intercept('POST', '**/oscar/extensions/spectroscopy/action', (req) => {
                if (req.body.action === 'set-mode') {
                    req.reply({
                        statusCode: 200,
                        body: {
                            ...customSpecStatus,
                            spectroscopy: {
                                ...customSpecStatus.spectroscopy,
                                executionMode: req.body.executionMode,
                            },
                        },
                    });
                } else {
                    req.reply({ statusCode: 200, body: MOCK_STATUS });
                }
            }).as('specAction');

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);
            cy.get('[data-testid="ext-tab-spectroscopy"]').click();

            cy.contains('button', 'Download Isotope Library Template (.json)').click();
            cy.wait('@specTemplate');

            cy.contains('label', 'Always run locally in Override Mode').find('input[type="checkbox"]').click();
            cy.get('[data-testid="ext-upload-btn-spectroscopy"]')
                .closest('.oscar-ext-dropzone')
                .find('input[type="file"]')
                .selectFile(
                    {
                        contents: Cypress.Buffer.from('{"isotopes":[]}'),
                        fileName: 'site-isotopes.json',
                        mimeType: 'application/json',
                    },
                    { force: true }
                );
            cy.wait('@uploadSpec');
            cy.contains('42').should('be.visible');

            cy.contains('button', 'Switch Mode to Fallback').click();
            cy.wait('@specAction').its('request.body').should('deep.equal', {
                action: 'set-mode',
                executionMode: 'fallback',
            });

            cy.get('[role="tabpanel"]:not([hidden])').contains('button', 'Reset to Shipped Default').click();
            cy.get('[data-testid="ext-dialog-confirm-btn"]').click();
            cy.wait('@specAction').its('request.body').should('deep.equal', { action: 'reset' });
        });

        it('handles Trusted CA upload, single certificate removal, and truststore reset', () => {
            const withCertStatus = {
                ...MOCK_STATUS,
                trustedCerts: {
                    ...MOCK_STATUS.trustedCerts,
                    activeSource: 'custom',
                    customActive: true,
                    customCertificateCount: 1,
                    customCertificates: [
                        {
                            id: 'cert-1',
                            fileName: 'agency-root-ca.pem',
                            subject: 'CN=Agency Root CA',
                            issuer: 'CN=Agency Root CA',
                            serialHex: '01AB',
                            notBefore: '2025-01-01T00:00:00Z',
                            notAfter: '2035-01-01T00:00:00Z',
                            sha256Fingerprint: 'deadbeef1234',
                            caCertificate: true,
                        },
                    ],
                },
            };

            cy.intercept('GET', '**/oscar/extensions/status', {
                statusCode: 200,
                body: MOCK_STATUS,
            }).as('extStatus');

            cy.intercept('POST', '**/oscar/extensions/trusted-certs/upload*', (req) => {
                expect(req.url).to.include('filename=agency-root-ca.pem');
                req.reply({ statusCode: 200, body: withCertStatus });
            }).as('uploadCert');

            cy.intercept('POST', '**/oscar/extensions/trusted-certs/action', (req) => {
                if (req.body.action === 'delete-cert') {
                    req.reply({
                        statusCode: 200,
                        body: {
                            ...withCertStatus,
                            trustedCerts: {
                                ...withCertStatus.trustedCerts,
                                customCertificateCount: 0,
                                customCertificates: [],
                            },
                        },
                    });
                } else {
                    req.reply({ statusCode: 200, body: MOCK_STATUS });
                }
            }).as('certAction');

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);
            cy.get('[data-testid="ext-tab-trusted-certs"]').click();
            cy.contains('140').should('be.visible');

            cy.get('[data-testid="ext-upload-btn-trusted-certs"]')
                .closest('.oscar-ext-dropzone')
                .find('input[type="file"]')
                .selectFile(
                    {
                        contents: Cypress.Buffer.from('-----BEGIN CERTIFICATE-----\nMOCK\n-----END CERTIFICATE-----'),
                        fileName: 'agency-root-ca.pem',
                        mimeType: 'application/x-pem-file',
                    },
                    { force: true }
                );
            cy.wait('@uploadCert');
            cy.contains('CN=Agency Root CA').should('be.visible');
            cy.contains('2035-01-01').should('be.visible');

            cy.get('button[aria-label="Remove certificate agency-root-ca.pem"]').click();
            cy.get('dialog[open]').should('contain.text', 'Remove agency-root-ca.pem?');
            cy.get('[data-testid="ext-dialog-confirm-btn"]').click();
            cy.wait('@certAction').its('request.body').should('deep.equal', {
                action: 'delete-cert',
                fileName: 'agency-root-ca.pem',
            });

            cy.get('[role="tabpanel"]:not([hidden])').contains('button', 'Reset to Shipped Default').click();
            cy.get('[data-testid="ext-dialog-confirm-btn"]').click();
            cy.wait('@certAction').its('request.body').should('deep.equal', { action: 'reset' });
        });

        it('handles Policy Packs template download, export, upload, and reset', () => {
            cy.intercept('GET', '**/oscar/extensions/status', {
                statusCode: 200,
                body: MOCK_STATUS,
            }).as('extStatus');

            cy.intercept('GET', '**/oscar/extensions/templates/policy-pack.json', {
                statusCode: 200,
                headers: { 'content-type': 'application/json' },
                body: { packId: 'template', codes: [] },
            }).as('policyTemplate');

            cy.intercept('GET', '**/oscar/extensions/policy-packs/export', {
                statusCode: 200,
                headers: { 'content-type': 'application/json' },
                body: { packId: 'port-authority-v1', codes: [] },
            }).as('policyExport');

            cy.intercept('POST', '**/oscar/extensions/policy-packs/upload*', (req) => {
                expect(req.url).to.include('filename=custom-policy.json');
                req.reply({ statusCode: 200, body: MOCK_STATUS });
            }).as('uploadPolicy');

            cy.intercept('POST', '**/oscar/extensions/policy-packs/action', (req) => {
                expect(req.body).to.deep.equal({ action: 'reset' });
                req.reply({
                    statusCode: 200,
                    body: {
                        ...MOCK_STATUS,
                        policyPacks: {
                            ...MOCK_STATUS.policyPacks,
                            activeSource: 'builtin',
                            customActive: false,
                            activePack: null,
                            effectiveCustomCodes: [],
                        },
                    },
                });
            }).as('resetPolicy');

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);
            cy.get('[data-testid="ext-tab-policy-packs"]').click();
            cy.contains('Port Secondary Inspection').should('be.visible');
            cy.contains('Code 101').should('be.visible');

            cy.contains('button', 'Download Template (.json)').click();
            cy.wait('@policyTemplate');

            cy.contains('button', 'Export Active Policy (.json)').click();
            cy.wait('@policyExport');

            cy.get('[data-testid="ext-upload-btn-policy-packs"]')
                .closest('.oscar-ext-dropzone')
                .find('input[type="file"]')
                .selectFile(
                    {
                        contents: Cypress.Buffer.from('{"packId":"custom"}'),
                        fileName: 'custom-policy.json',
                        mimeType: 'application/json',
                    },
                    { force: true }
                );
            cy.wait('@uploadPolicy');

            cy.get('[role="tabpanel"]:not([hidden])').contains('button', 'Reset to Shipped Default').click();
            cy.get('[data-testid="ext-dialog-confirm-btn"]').click();
            cy.wait('@resetPolicy');
            cy.contains('Effective Custom Codes (0):').should('be.visible');
        });

        it('handles EML plugin upload and confirmed unload', () => {
            const loadedEmlStatus = {
                ...MOCK_STATUS,
                eml: {
                    loaded: true,
                    customActive: true,
                    activeSource: 'custom',
                    fileName: 'ernie-vm250-bundle.zip',
                    sha256: 'abc999',
                    versionId: '4.2.1',
                    collimatedModelId: 'vm250-collimated',
                    uncollimatedModelId: 'vm250-uncollimated',
                    loadedAt: '2026-12-01T00:00:00Z',
                    lastError: '',
                },
            };

            cy.intercept('GET', '**/oscar/extensions/status', {
                statusCode: 200,
                body: MOCK_STATUS,
            }).as('extStatus');

            cy.intercept('POST', '**/oscar/extensions/eml/upload*', (req) => {
                expect(req.url).to.include('filename=ernie-vm250-bundle.zip');
                req.reply({ statusCode: 200, body: loadedEmlStatus });
            }).as('uploadEml');

            cy.intercept('POST', '**/oscar/extensions/eml/action', (req) => {
                expect(req.body).to.deep.equal({ action: 'unload' });
                req.reply({ statusCode: 200, body: MOCK_STATUS });
            }).as('unloadEml');

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);
            cy.get('[data-testid="ext-tab-eml"]').click();
            cy.contains('No external EML alarm assessment archive is currently loaded.').should('be.visible');

            cy.get('[data-testid="ext-upload-btn-eml"]')
                .closest('.oscar-ext-dropzone')
                .find('input[type="file"]')
                .selectFile(
                    {
                        contents: Cypress.Buffer.from('eml-mock'),
                        fileName: 'ernie-vm250-bundle.zip',
                        mimeType: 'application/zip',
                    },
                    { force: true }
                );
            cy.wait('@uploadEml');
            cy.contains('vm250-collimated / vm250-uncollimated').should('be.visible');

            cy.contains('button', 'Unload EML Plugin').click();
            cy.get('dialog[open]').should('contain.text', 'Unload EML Plugin?');
            cy.get('[data-testid="ext-dialog-confirm-btn"]').click();
            cy.wait('@unloadEml');
            cy.contains('No external EML alarm assessment archive is currently loaded.').should('be.visible');
        });

        it('handles Cargo NII SMB configuration save, password reveal toggle, refresh index, and disable', () => {
            const enabledUffStatus = {
                ...MOCK_STATUS,
                uff: {
                    ...MOCK_STATUS.uff,
                    enabled: true,
                    customActive: true,
                    activeSource: 'custom',
                    sourceType: 'smb',
                    shareUrl: '\\\\nas.example.test\\oscar-uff',
                    subPath: 'daily',
                    domain: 'PORTDOMAIN',
                    username: 'nii-reader',
                    passwordConfigured: true,
                    correlationWindowMinutes: 90,
                    allowFuzzyOcrMatch: false,
                    indexedCount: 128,
                    uff2Count: 40,
                    uff3Count: 88,
                    scanners: ['EAGLE-P60'],
                    lastRefreshAt: '2026-12-06T12:00:00Z',
                    lastRefreshDurationMs: 250,
                },
            };

            cy.intercept('GET', '**/oscar/extensions/status', {
                statusCode: 200,
                body: MOCK_STATUS,
            }).as('extStatus');

            cy.intercept('POST', '**/oscar/extensions/uff/action', (req) => {
                if (req.body.action === 'save-config') {
                    req.reply({ statusCode: 200, body: enabledUffStatus });
                } else if (req.body.action === 'refresh') {
                    req.reply({ statusCode: 200, body: enabledUffStatus });
                } else if (req.body.action === 'reset') {
                    req.reply({ statusCode: 200, body: MOCK_STATUS });
                }
            }).as('uffAction');

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);
            cy.get('[data-testid="ext-tab-uff"]').click();

            cy.get('[data-testid="uff-ext-enabled-checkbox"]').find('input[type="checkbox"]').click();
            cy.get('[data-testid="uff-ext-share-url"]').type('\\\\nas.example.test\\oscar-uff');
            cy.get('[data-testid="uff-ext-subpath"]').type('daily');
            cy.get('[data-testid="uff-ext-domain"]').type('PORTDOMAIN');
            cy.get('[data-testid="uff-ext-username"]').type('nii-reader');
            cy.get('[data-testid="uff-ext-password"]').type('synthetic-pass-only');
            cy.get('[data-testid="uff-ext-password"]').should('have.attr', 'type', 'password');
            cy.get('button[aria-label="Show SMB password"]').click();
            cy.get('[data-testid="uff-ext-password"]').should('have.attr', 'type', 'text');
            cy.get('[data-testid="uff-ext-window-min"]').type('{selectall}90');
            cy.get('[data-testid="uff-ext-fuzzy-checkbox"]').find('input[type="checkbox"]').click();

            cy.get('[data-testid="uff-ext-save-btn"]').click();
            cy.wait('@uffAction').its('request.body').should('deep.equal', {
                action: 'save-config',
                enabled: true,
                sourceType: 'smb',
                shareUrl: '\\\\nas.example.test\\oscar-uff',
                subPath: 'daily',
                localPath: '',
                domain: 'PORTDOMAIN',
                username: 'nii-reader',
                password: 'synthetic-pass-only',
                correlationWindowMinutes: 90,
                allowFuzzyOcrMatch: false,
            });

            cy.get('[data-testid="uff-ext-password"]').should('have.value', '');
            cy.get('[data-testid="uff-ext-indexed-count"]').should('contain.text', '128');
            cy.contains('EAGLE-P60').should('be.visible');

            cy.get('[data-testid="uff-ext-refresh-index-btn"]').click();
            cy.wait('@uffAction').its('request.body').should('deep.equal', { action: 'refresh' });

            cy.get('[data-testid="uff-ext-disable-btn"]').click();
            cy.wait('@uffAction').its('request.body').should('deep.equal', { action: 'reset' });
            cy.get('[data-testid="uff-ext-disabled-note"]').should('be.visible');

            // Toggle to Local Host Directory mode and confirm local path input renders
            cy.get('[data-testid="uff-ext-source-local"]').check();
            cy.get('[data-testid="uff-ext-local-path"]').should('be.visible');
        });

        it('surfaces upload validation errors in an accessible alert banner', () => {
            cy.intercept('GET', '**/oscar/extensions/status', {
                statusCode: 200,
                body: MOCK_STATUS,
            }).as('extStatus');

            cy.intercept('POST', '**/oscar/extensions/ocr/upload*', {
                statusCode: 400,
                body: { error: 'Invalid OCR manifest checksum' },
            }).as('uploadOcrFail');

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);
            cy.get('[data-testid="ext-upload-btn-ocr"]')
                .closest('.oscar-ext-dropzone')
                .find('input[type="file"]')
                .selectFile(
                    {
                        contents: Cypress.Buffer.from('corrupt'),
                        fileName: 'bad-ocr.zip',
                        mimeType: 'application/zip',
                    },
                    { force: true }
                );

            cy.wait('@uploadOcrFail');
            cy.get('[role="alert"]').should('be.visible').and('contain.text', 'Invalid OCR manifest checksum');
        });

        it('manages Organization SOP packs (upload, live playbook preview, reset confirmation, and graceful 404 fallback)', () => {
            cy.intercept('GET', '**/oscar/extensions/status', {
                statusCode: 200,
                body: MOCK_STATUS,
            }).as('extStatus');

            const customPack = {
                schema: 'org.oscar.sop-pack',
                schemaVersion: 1,
                organizationName: 'Port of Harbor Customs Authority',
                siteName: 'North Container Terminal',
                revision: 'Rev 2026.4',
                effectiveDate: '2026-12-01',
                summary: 'Terminal-specific radiation portal triage steps.',
                contacts: [
                    { role: 'Shift Duty Officer', channel: 'VHF Ch. 16 / Ext. 4401', hours: '24/7' },
                ],
                scenarios: [
                    {
                        id: 'gamma-alarm',
                        title: 'Gamma Point-Source Alarm',
                        severity: 'high',
                        trigger: 'Gamma CPS above NSIGMA',
                        steps: ['Verify 5 retained frames', 'Divert to Secondary Bay B'],
                        doNot: ['Do NOT clear without secondary RIID scan'],
                        recommendedCodes: [1, 3, 4],
                        escalation: 'Notify Shift Duty Officer on VHF Ch. 16.',
                    },
                ],
                dispositionGuidance: [
                    {
                        code: 3,
                        category: 'Innocent',
                        label: 'Medical Isotope Found',
                        whenToUse: 'Confirmed medical radioisotope in passenger.',
                        example: 'Tc-99m cardiac stress test',
                        doNotConfuseWith: 'Industrial point sources (Code 1/2)',
                    },
                ],
            };

            cy.intercept('GET', '**/oscar/extensions/sop', {
                statusCode: 404,
                body: { error: 'Not Found' },
            }).as('getSopFallback');

            cy.intercept('POST', '**/oscar/extensions/sop*', {
                statusCode: 200,
                body: {
                    activeSource: 'custom',
                    customActive: true,
                    fileName: 'harbor-sop.json',
                    sha256: 'deadbeef1234',
                    pack: customPack,
                },
            }).as('uploadSop');

            cy.intercept('DELETE', '**/oscar/extensions/sop', {
                statusCode: 200,
                body: { activeSource: 'builtin', customActive: false },
            }).as('resetSop');

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus']);
            cy.get('[data-testid="ext-tab-sop"]').click();
            cy.wait('@getSopFallback');

            // Graceful 404 fallback renders shipped baseline SOP & preview cleanly
            cy.get('[data-testid="sop-extension-panel"]').should('be.visible');
            cy.get('[data-testid="sop-backend-fallback-alert"]').should('be.visible');
            cy.get('[data-testid="sop-status-org-name"]').should('contain.text', 'OSCAR Standardized Baseline');
            cy.get('[data-testid="ext-sop-live-preview"]').should('be.visible');
            cy.get('[data-testid="ext-sop-download-template-btn"]').should('be.visible');
            cy.get('[data-testid="ext-sop-export-active-btn"]').should('be.visible');

            // Uploading a validated custom SOP updates status card and live preview immediately
            cy.get('[data-testid="ext-sop-upload-input"]').selectFile(
                {
                    contents: Cypress.Buffer.from(JSON.stringify(customPack)),
                    fileName: 'harbor-sop.json',
                    mimeType: 'application/json',
                },
                { force: true }
            );
            cy.wait('@uploadSop');
            cy.get('[data-testid="sop-status-org-name"]').should('contain.text', 'Port of Harbor Customs Authority');
            cy.get('[data-testid="ext-sop-live-preview"]')
                .should('contain.text', 'Port of Harbor Customs Authority')
                .and('contain.text', 'VHF Ch. 16 / Ext. 4401')
                .and('contain.text', 'Do NOT clear without secondary RIID scan');

            // Reset opens native <dialog> confirmation and reverts to shipped default
            cy.get('[data-testid="ext-sop-reset-btn"]').should('be.visible').click();
            cy.get('[data-testid="ext-sop-confirm-reset-btn"]').should('be.visible').click();
            cy.wait('@resetSop');
            cy.get('[data-testid="sop-status-org-name"]').should('contain.text', 'OSCAR Standardized Baseline');
        });

        it('customizes Site Training Flow via point-and-click controls (hide Cargo UFF, promote OCR, site note, auto-hide) and POSTs validated trainingFlow JSON', () => {
            cy.viewport(1280, 900);
            const priorUrl = `${window.location.pathname}${window.location.search}${window.location.hash}`;
            window.history.replaceState({}, '', '/extensions?tab=sop');
            cy.intercept('GET', '**/oscar/extensions/status', {
                statusCode: 200,
                body: MOCK_STATUS,
            }).as('extStatus');

            const initialSopBody = {
                activeSource: 'builtin',
                customActive: false,
                backendSupported: true,
                siteFeatures: {
                    cargoUffEnabled: false,
                },
                pack: {
                    schema: 'org.oscar.sop-pack',
                    version: 1,
                    packId: 'default-standard-sop',
                    organizationName: 'Standard Radiation Portal SOP (Default)',
                    siteName: 'Default Operational Baseline',
                    revision: '1.0',
                    effectiveDate: '2026-01-01',
                    summary: 'Baseline SOP',
                    contacts: [{ role: 'Shift Supervisor', channel: 'Radio Ch. 1', whenToContact: 'Alarms' }],
                    scenarios: [
                        {
                            id: 'gamma-alarm',
                            title: 'Gamma Alarm',
                            severity: 'high',
                            summary: 'Primary gamma alarm',
                            trigger: 'Gamma > NSIGMA',
                            steps: ['Inspect frames'],
                            doNot: ['Do NOT clear without review'],
                            recommendedCodes: [3, 4],
                        },
                    ],
                    dispositionGuidance: [
                        {
                            code: 3,
                            group: 'Innocent Alarm',
                            label: 'Code 3: Medical Isotope Found',
                            whenToUse: 'Medical patient',
                            example: 'Tc-99m',
                        },
                    ],
                    trainingFlow: {
                        autoHideDisabledFeatures: false,
                        hiddenLabIds: [],
                        promotedSpecialtyLabIds: [],
                        siteNotesByLabId: {},
                    },
                },
            };

            cy.intercept('GET', '**/oscar/extensions/sop', {
                statusCode: 200,
                body: initialSopBody,
            }).as('getSop');

            let savedPayload: any = null;
            cy.intercept('POST', '**/oscar/extensions/sop*', (req) => {
                savedPayload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
                expect(req.headers['x-requested-with']).to.equal('OSCAR-Viewer');
                req.reply({
                    statusCode: 200,
                    body: {
                        activeSource: 'custom',
                        customActive: true,
                        fileName: 'organization-sop.json',
                        sha256: 'feedface1234',
                        siteFeatures: { cargoUffEnabled: false },
                        pack: savedPayload,
                    },
                });
            }).as('saveTrainingFlow');

            cy.mount(
                <LanguageProvider>
                    <RuntimeExtensionsManager />
                </LanguageProvider>
            );

            cy.wait(['@sessionMe', '@extStatus', '@getSop']);
            cy.get('[data-testid="ext-tab-sop"]').should('have.attr', 'aria-selected', 'true');

            cy.get('[data-testid="sop-training-flow-editor"]').should('be.visible');
            cy.get('[data-testid="sop-flow-server-feature-status"]').should('contain.text', 'Disabled');
            cy.get('[data-testid="sop-flow-save-btn"]').should('be.disabled');
            cy.get('[data-testid="sop-flow-summary"]')
                .should('contain.text', 'Operator Core: 5')
                .and('contain.text', 'Optional Specialty: 9')
                .and('contain.text', 'Hidden: 0');

            // Cargo X-Ray (op-5) must appear first in the optional modules list
            cy.get('[data-testid^="sop-flow-row-"]').first().should('have.attr', 'data-testid', 'sop-flow-row-op-5');

            // Hide Cargo X-Ray (op-5) & Promote Vehicle OCR (op-4) into Operator Core
            cy.get('[data-testid="sop-flow-btn-op-5-hidden"]').click();
            cy.get('[data-testid="sop-flow-btn-op-4-core"]').click();
            cy.get('[data-testid="sop-flow-summary"]')
                .should('contain.text', 'Operator Core: 6')
                .and('contain.text', 'Optional Specialty: 7')
                .and('contain.text', 'Hidden: 1');

            // Toggle auto-hide disabled features
            cy.get('[data-testid="sop-flow-autohide-toggle"]').find('input[type="checkbox"]').click();

            // Per-lab site note validation rejects HTML/script tags, then accepts plain text on op-2
            cy.get('[data-testid="sop-flow-notes-section"]').should('be.visible');
            cy.get('[data-testid="sop-flow-note-lab-select"]').should('have.value', 'op-2');
            cy.get('[data-testid="sop-flow-note-input"]').type('<script>alert(1)</script>');
            cy.get('[data-testid="sop-flow-note-apply-btn"]').should('be.disabled');
            cy.get('[data-testid="sop-flow-notes-section"]').should('contain.text', 'plain text only');

            cy.get('[data-testid="sop-flow-note-input"]')
                .clear()
                .type('Divert gamma alarms over 500 cps to Bay 2.');
            cy.get('[data-testid="sop-flow-note-apply-btn"]').should('not.be.disabled').click();
            cy.get('[data-testid="sop-flow-saved-note-op-2"]')
                .should('be.visible')
                .and('contain.text', 'Divert gamma alarms over 500 cps to Bay 2.');

            // Save Training Flow POSTs validated JSON with exact trainingFlow contract & zero siteFeatures leakage
            cy.get('[data-testid="sop-flow-save-btn"]').should('not.be.disabled').click();
            cy.wait('@saveTrainingFlow').then(() => {
                expect(savedPayload).to.be.an('object');
                expect(savedPayload.siteFeatures).to.equal(undefined);
                expect(savedPayload.trainingFlow).to.deep.equal({
                    autoHideDisabledFeatures: true,
                    hiddenLabIds: ['op-5'],
                    promotedSpecialtyLabIds: ['op-4'],
                    siteNotesByLabId: {
                        'op-2': 'Divert gamma alarms over 500 cps to Bay 2.',
                    },
                });
            });

            cy.get('[data-testid="sop-flow-save-btn"]').should('be.disabled');

            // Reset Flow to Defaults clears editor state and re-enables Save to publish default flow
            cy.get('[data-testid="sop-flow-reset-btn"]').should('not.be.disabled').click();
            cy.get('[data-testid="sop-flow-summary"]')
                .should('contain.text', 'Operator Core: 5')
                .and('contain.text', 'Optional Specialty: 9')
                .and('contain.text', 'Hidden: 0');
            cy.get('[data-testid="sop-flow-saved-note-op-2"]').should('not.exist');
            cy.get('[data-testid="sop-flow-save-btn"]').should('not.be.disabled');

            // Verify zero horizontal overflow at 1280px and restore URL cleanly
            cy.document().then((doc) => {
                expect(doc.documentElement.scrollWidth).to.be.at.most(1280 + 2);
                window.history.replaceState({}, '', priorUrl);
            });
        });
    });
});
