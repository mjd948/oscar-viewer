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
});
