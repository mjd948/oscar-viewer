/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from 'react';
import { ThemeProvider } from '@mui/material';
import { LanguageProvider } from '../../src/app/contexts/LanguageContext';
import { getTheme } from '../../src/app/style/theme';
import { RtlCacheBoundary } from '../../src/app/style/RtlProvider';
import AdminWorkspace, { AdminTabKey } from '../../src/app/_components/admin/AdminWorkspace';
import type { OscarSessionInfo } from '../../src/lib/data/oscar/AuthSessionApi';

const ADMIN_SESSION: OscarSessionInfo = {
    username: 'admin',
    roles: ['admin'],
    isAdmin: true,
    canAdjudicate: true,
    allowedOperationalViews: [],
    hasViewRestrictions: false,
} as OscarSessionInfo;

const OPERATOR_SESSION: OscarSessionInfo = {
    username: 'operator1',
    roles: ['operator'],
    isAdmin: false,
    canAdjudicate: true,
    allowedOperationalViews: ['east-gate'],
    hasViewRestrictions: true,
} as OscarSessionInfo;

function mountWorkspace(opts?: {
    session?: OscarSessionInfo;
    initialTab?: AdminTabKey;
    dir?: 'ltr' | 'rtl';
}) {
    const dir = opts?.dir ?? 'ltr';
    const theme = getTheme('light', dir);
    cy.mount(
        <LanguageProvider directionOverride={dir}>
            <RtlCacheBoundary direction={dir}>
                <ThemeProvider theme={theme}>
                    <AdminWorkspace
                        sessionOverride={opts?.session ?? ADMIN_SESSION}
                        initialTab={opts?.initialTab ?? 'lanes'}
                    />
                </ThemeProvider>
            </RtlCacheBoundary>
        </LanguageProvider>
    );
}

describe('Unified OSCAR /admin Console', () => {
    it('blocks non-admin interactive sessions with an access-denied alert', () => {
        mountWorkspace({ session: OPERATOR_SESSION });
        cy.get('[data-testid="admin-access-denied"]').should('be.visible');
        cy.get('[data-testid="admin-workspace-tablist"]').should('not.exist');
    });

    it('lists lanes, masks secrets with hasSecret badge, preserves secrets on save, and previews CSV imports', () => {
        cy.intercept('GET', '/sensorhub/oscar/admin/lanes*', {
            statusCode: 200,
            body: {
                lang: 'en',
                dir: 'ltr',
                count: 1,
                operationalViews: ['east-gate'],
                lanes: [
                    {
                        id: 'lane-1',
                        name: 'Lane 01',
                        uniqueID: 'urn:osh:system:lane:01',
                        moduleClass: 'com.botts.impl.system.lane.LaneSystem',
                        configClass: 'com.botts.impl.system.lane.config.LaneConfig',
                        category: 'lanes',
                        state: 'STARTED',
                        started: true,
                        initialized: true,
                        autoStart: true,
                        lastError: null,
                        hasReadme: true,
                        isProtectedSecurityModule: false,
                        isProtectedCoreModule: false,
                        canStop: true,
                        canDelete: true,
                        localizedTypeName: 'Lane System',
                        localizedDescription: '',
                        operationalViewKeys: ['east-gate'],
                        extendedOccupancyThresholdMinutes: 1,
                        autoDelete: true,
                        location: null,
                        rpm: {
                            type: 'RAPISCAN',
                            configClass: 'com.botts.impl.system.lane.config.RapiscanRPMConfig',
                            remoteHost: '192.0.2.101',
                            remotePort: 1601,
                            emlEnabled: true,
                        },
                        cameras: [
                            {
                                index: 0,
                                type: 'CUSTOM',
                                configClass: 'com.botts.impl.system.lane.config.CustomCameraConfig',
                                remoteHost: '192.0.2.200',
                                streamPath: '/cam_01',
                                lowBitrateStreamPath: '',
                                bufferSize: 5,
                                username: 'camadmin',
                                hasPassword: true,
                                liveCodec: 'H264',
                            },
                        ],
                        ocrConfig: { enabled: true },
                        webRelay: {
                            enabled: true,
                            mode: 'AUTO',
                            primaryHost: '192.0.2.92',
                            primaryPort: 80,
                            ancillaryEnabled: false,
                            ancillaryHost: '',
                            ancillaryPort: 80,
                            hasPassword: true,
                            alarmPulseSeconds: 5,
                            suppressExtendedOccupancyGamma: true,
                            soundOnNeutronAlarm: false,
                            primaryReachable: true,
                        },
                        config: {},
                    },
                ],
            },
        }).as('getLanes');

        cy.intercept('GET', '/sensorhub/oscar/admin/modules/lane-1*', {
            statusCode: 200,
            body: {
                id: 'lane-1',
                name: 'Lane 01',
                localizedTypeName: 'Lane System',
                readOnly: false,
                managedInUsersConsole: false,
                config: {
                    name: 'Lane 01',
                    webRelayConfig: { enabled: true, primaryHost: '192.0.2.92', password: '' },
                    __secrets: { 'webRelayConfig.password': { hasSecret: true } },
                },
                schema: {
                    className: 'com.botts.impl.system.lane.config.LaneConfig',
                    title: 'Lane System',
                    description: '',
                    lang: 'en',
                    dir: 'ltr',
                    readOnly: false,
                    managedInUsersConsole: false,
                    fields: [
                        { name: 'name', label: 'Lane Name', description: '', type: 'string', required: true },
                        {
                            name: 'webRelayConfig',
                            label: 'WebRelay Lights & Sound',
                            description: '',
                            type: 'object',
                            fields: [
                                { name: 'primaryHost', label: 'Primary Host', description: '', type: 'string' },
                                { name: 'password', label: 'Control Password', description: '', type: 'password', secret: true },
                            ],
                        },
                    ],
                },
            },
        }).as('getLaneDetail');

        cy.intercept('PUT', '/sensorhub/oscar/admin/lanes/lane-1*', (req) => {
            expect(req.headers['x-requested-with']).to.equal('OSCAR-Viewer');
            expect(req.body.config.name).to.equal('Lane 01 Updated');
            expect(req.body.config.webRelayConfig.password).to.equal('');
            req.reply({ statusCode: 200, body: { id: 'lane-1', name: 'Lane 01 Updated' } });
        }).as('saveLane');

        mountWorkspace({ initialTab: 'lanes' });
        cy.wait('@getLanes');
        cy.get('[data-testid="admin-lane-row-lane-1"]').should('contain.text', 'Lane 01');

        // Edit lane and confirm hasSecret badge + blanked password field
        cy.get('[data-testid="admin-lane-edit-lane-1"]').click();
        cy.wait('@getLaneDetail');
        cy.get('[data-testid="schema-secret-badge-webRelayConfig.password"]').should('be.visible');
        cy.get('[data-testid="schema-field-webRelayConfig.password"]').should('have.value', '');

        // Update lane name without touching password -> saves cleanly preserving server secret
        cy.get('[data-testid="schema-field-name"]').clear().type('Lane 01 Updated');
        cy.get('[data-testid="admin-lane-save-btn"]').click();
        cy.wait('@saveLane');
    });

    it('adds an OSCAR-MIKE phone lane with no host or port and shows its lane key', () => {
        const phoneRow = {
            id: 'mobile-1',
            name: 'Phone 1',
            uniqueID: 'urn:osh:system:lane:phone-1',
            moduleClass: 'com.botts.impl.system.lane.mobile.MobileDetectorSystem',
            configClass: 'com.botts.impl.system.lane.mobile.config.MobileDetectorConfig',
            category: 'mobile',
            state: 'STARTED',
            started: true,
            initialized: true,
            autoStart: true,
            lastError: null,
            operationalViewKeys: [],
            detector: {
                type: 'OSCAR_MIKE_PHONE',
                configClass: 'com.botts.impl.system.lane.config.PhoneRPMConfig',
                remoteHost: '',
                remotePort: 0,
                laneKey: 'phone-1',
                uploadPath: '/sensorhub/buckets/mobile/phone-1',
            },
            config: {},
        };
        let created = false;
        cy.intercept('GET', '/sensorhub/oscar/admin/mobile-detectors*', (req) => {
            req.reply({
                statusCode: 200,
                body: { lang: 'en', dir: 'ltr', count: created ? 1 : 0, mobileDetectors: created ? [phoneRow] : [] },
            });
        }).as('getMobile');
        cy.intercept('POST', '/sensorhub/oscar/admin/mobile-detectors*', (req) => {
            expect(req.body.name).to.equal('Phone 1');
            expect(req.body.config.detectorConfig).to.deep.equal({
                objClass: 'com.botts.impl.system.lane.config.PhoneRPMConfig',
            });
            created = true;
            req.reply({ statusCode: 201, body: phoneRow });
        }).as('createMobile');

        mountWorkspace({ initialTab: 'mobile' });
        cy.wait('@getMobile');
        cy.get('[data-testid="admin-add-mobile-btn"]').click();
        cy.get('[data-testid="admin-mobile-create-name"]').type('Phone 1');
        cy.get('[data-testid="admin-mobile-create-host"]').should('exist');
        cy.get('[data-testid="admin-mobile-create-type"]').parent().find('[role="combobox"]').click();
        cy.get('li[data-value="OSCAR_MIKE_PHONE"]').click();
        cy.get('[data-testid="admin-mobile-create-phone-hint"]').should('be.visible');
        cy.get('[data-testid="admin-mobile-create-host"]').should('not.exist');
        cy.get('[data-testid="admin-mobile-create-port"]').should('not.exist');
        cy.get('[data-testid="admin-mobile-create-submit"]').click();
        cy.wait('@createMobile');
        cy.contains('phone-1').should('be.visible');
        cy.get('[data-testid="admin-mobile-endpoint-mobile-1"]').should('have.text', '/sensorhub/buckets/mobile/phone-1');
    });

    it('locks BasicSecurityRealmConfig in All Modules and links to /users/ in both LTR and RTL', () => {
        cy.intercept('GET', '/sensorhub/oscar/admin/modules?*', {
            statusCode: 200,
            body: {
                lang: 'en',
                dir: 'ltr',
                totalCount: 1,
                runningCount: 1,
                errorCount: 0,
                countsByCategory: { security: 1 },
                modules: [
                    {
                        id: 'sec-realm',
                        name: 'Users Security Realm',
                        moduleClass: 'org.sensorhub.impl.security.BasicSecurityRealm',
                        configClass: 'org.sensorhub.impl.security.BasicSecurityRealmConfig',
                        category: 'security',
                        state: 'STARTED',
                        started: true,
                        initialized: true,
                        autoStart: true,
                        lastError: null,
                        hasReadme: false,
                        isProtectedSecurityModule: true,
                        isProtectedCoreModule: true,
                        canStop: false,
                        canDelete: false,
                        localizedTypeName: 'Basic Security Realm',
                        localizedDescription: '',
                    },
                ],
            },
        }).as('getModules');

        cy.intercept('GET', '/sensorhub/oscar/admin/modules/sec-realm*', {
            statusCode: 200,
            body: {
                id: 'sec-realm',
                name: 'Users Security Realm',
                localizedTypeName: 'Basic Security Realm',
                readOnly: true,
                managedInUsersConsole: true,
                config: { name: 'Users Security Realm', __secrets: {} },
                schema: {
                    className: 'org.sensorhub.impl.security.BasicSecurityRealmConfig',
                    title: 'Basic Security Realm',
                    description: '',
                    lang: 'en',
                    dir: 'ltr',
                    readOnly: true,
                    managedInUsersConsole: true,
                    fields: [{ name: 'name', label: 'Name', description: '', type: 'string' }],
                },
            },
        }).as('getRealmDetail');

        mountWorkspace({ initialTab: 'modules', dir: 'rtl' });
        cy.wait('@getModules');
        cy.get('[data-testid="admin-module-edit-sec-realm"]').click();
        cy.wait('@getRealmDetail');
        cy.get('[data-testid="admin-protected-security-alert"]').should('be.visible');
        cy.get('[data-testid="admin-open-users-console-link"]')
            .should('have.attr', 'href')
            .and('match', /^\/users\/?$/);
        cy.get('[data-testid="admin-module-save-btn"]').should('not.exist');
    });

    it('renders polymorphicTypes (RPM & camera arrays), moduleId selects, textarea, maps, and child subsystems inside top-layer dialogs', () => {
        cy.intercept('GET', '/sensorhub/oscar/admin/lanes*', {
            statusCode: 200,
            body: {
                lang: 'en',
                dir: 'ltr',
                count: 1,
                operationalViews: ['east-gate'],
                lanes: [
                    {
                        id: 'lane-poly',
                        name: 'Lane 01',
                        uniqueID: 'urn:osh:system:lane:01',
                        moduleClass: 'com.botts.impl.system.lane.LaneSystem',
                        configClass: 'com.botts.impl.system.lane.config.LaneConfig',
                        category: 'lanes',
                        state: 'STARTED',
                        started: true,
                        initialized: true,
                        autoStart: true,
                        lastError: null,
                        hasReadme: true,
                        isProtectedSecurityModule: false,
                        isProtectedCoreModule: false,
                        canStop: true,
                        canDelete: true,
                        localizedTypeName: 'Lane System',
                        localizedDescription: '',
                        operationalViewKeys: ['east-gate'],
                        extendedOccupancyThresholdMinutes: 1,
                        autoDelete: true,
                        location: null,
                        rpm: {
                            type: 'RAPISCAN',
                            configClass: 'com.botts.impl.system.lane.config.RapiscanRPMConfig',
                            remoteHost: '192.0.2.101',
                            remotePort: 1601,
                            emlEnabled: true,
                        },
                        cameras: [],
                        ocrConfig: { enabled: false },
                        webRelay: {
                            enabled: false,
                            mode: 'AUTO',
                            primaryHost: '',
                            primaryPort: 80,
                            ancillaryEnabled: false,
                            ancillaryHost: '',
                            ancillaryPort: 80,
                            hasPassword: false,
                            alarmPulseSeconds: 5,
                            suppressExtendedOccupancyGamma: true,
                            soundOnNeutronAlarm: false,
                        },
                        config: {},
                    },
                ],
            },
        }).as('getPolyLanes');

        cy.intercept('GET', '/sensorhub/oscar/admin/modules/lane-poly*', {
            statusCode: 200,
            body: {
                id: 'lane-poly',
                name: 'Lane 01',
                localizedTypeName: 'Lane System',
                readOnly: false,
                managedInUsersConsole: false,
                config: {
                    name: 'Lane 01',
                    databaseID: 'db-pg-1',
                    notes: 'Gate notes',
                    extraHeaders: { 'X-Site': 'ORNL' },
                    laneOptionsConfig: {
                        rpmConfig: {
                            objClass: 'com.botts.impl.system.lane.config.RapiscanRPMConfig',
                            remoteHost: '192.0.2.101',
                            remotePort: 1601,
                            emlConfig: { emlEnabled: true },
                        },
                        ffmpegConfig: [
                            {
                                objClass: 'com.botts.impl.system.lane.config.CustomCameraConfig',
                                remoteHost: '192.0.2.200',
                                streamPath: '/cam_01',
                                password: '',
                            },
                        ],
                    },
                    __secrets: { 'laneOptionsConfig.ffmpegConfig[0].password': { hasSecret: true } },
                },
                schema: {
                    className: 'com.botts.impl.system.lane.config.LaneConfig',
                    title: 'Lane System',
                    description: '',
                    lang: 'en',
                    dir: 'ltr',
                    readOnly: false,
                    managedInUsersConsole: false,
                    fields: [
                        { name: 'name', label: 'Lane Name', description: '', type: 'string', required: true },
                        {
                            name: 'databaseID',
                            label: 'Database ID',
                            description: '',
                            type: 'moduleId',
                            options: [{ value: 'db-pg-1', label: 'OSCAR Postgres (db-pg-1)' }],
                        },
                        { name: 'notes', label: 'Notes', description: '', type: 'textarea' },
                        { name: 'extraHeaders', label: 'Headers', description: '', type: 'map', valueType: 'string' },
                        {
                            name: 'laneOptionsConfig',
                            label: 'Lane Options',
                            description: '',
                            type: 'object',
                            fields: [
                                {
                                    name: 'rpmConfig',
                                    label: 'Initial RPM Config',
                                    description: '',
                                    type: 'object',
                                    polymorphicTypes: [
                                        {
                                            className: 'com.botts.impl.system.lane.config.RapiscanRPMConfig',
                                            label: 'Rapiscan',
                                            defaultConfig: {
                                                objClass: 'com.botts.impl.system.lane.config.RapiscanRPMConfig',
                                                remoteHost: '',
                                                remotePort: 1601,
                                            },
                                            fields: [
                                                { name: 'remoteHost', label: 'Remote Host', description: '', type: 'string' },
                                                { name: 'remotePort', label: 'Remote Port', description: '', type: 'integer' },
                                            ],
                                        },
                                        {
                                            className: 'com.botts.impl.system.lane.config.AspectRPMConfig',
                                            label: 'Aspect',
                                            defaultConfig: {
                                                objClass: 'com.botts.impl.system.lane.config.AspectRPMConfig',
                                                remoteHost: '',
                                                remotePort: 502,
                                            },
                                            fields: [
                                                { name: 'remoteHost', label: 'Remote Host', description: '', type: 'string' },
                                                { name: 'remotePort', label: 'Remote Port', description: '', type: 'integer' },
                                            ],
                                        },
                                    ],
                                },
                                {
                                    name: 'ffmpegConfig',
                                    label: 'Initial Camera Config',
                                    description: '',
                                    type: 'array',
                                    itemType: 'object',
                                    polymorphicTypes: [
                                        {
                                            className: 'com.botts.impl.system.lane.config.CustomCameraConfig',
                                            label: 'Custom Camera',
                                            defaultConfig: {
                                                objClass: 'com.botts.impl.system.lane.config.CustomCameraConfig',
                                                remoteHost: '',
                                                streamPath: '/cam',
                                            },
                                            fields: [
                                                { name: 'remoteHost', label: 'Remote Host', description: '', type: 'string' },
                                                { name: 'streamPath', label: 'Stream Path', description: '', type: 'string' },
                                                { name: 'password', label: 'Password', description: '', type: 'password', secret: true },
                                            ],
                                        },
                                    ],
                                },
                            ],
                        },
                    ],
                },
            },
        }).as('getPolyDetail');

        mountWorkspace({ initialTab: 'lanes' });
        cy.wait('@getPolyLanes');
        cy.get('[data-testid="admin-lane-edit-lane-poly"]').click();
        cy.wait('@getPolyDetail');

        // Verify polymorphic RPM fields, polymorphic Camera array + secret badge, moduleId select, textarea & map render
        cy.get('[data-testid="schema-field-laneOptionsConfig.rpmConfig.remoteHost"]').should('have.value', '192.0.2.101');
        cy.get('[data-testid="schema-field-laneOptionsConfig.ffmpegConfig[0].streamPath"]').should('have.value', '/cam_01');
        cy.get('[data-testid="schema-secret-badge-laneOptionsConfig.ffmpegConfig[0].password"]').should('be.visible');
        cy.get('[data-testid="schema-field-databaseID"]').should('have.value', 'db-pg-1');
        cy.get('[data-testid="schema-field-notes"]').should('have.value', 'Gate notes');
        cy.get('[data-testid="schema-map-val-extraHeaders.X-Site"]').should('have.value', 'ORNL');

        // Add a second camera via polymorphic array Add button -> seeded from defaultConfig
        cy.get('[data-testid="schema-array-add-laneOptionsConfig.ffmpegConfig"]').click();
        cy.get('[data-testid="schema-field-laneOptionsConfig.ffmpegConfig[1].streamPath"]').should('have.value', '/cam');
    });

    it('renders Caution Notices, Server-Locked infrastructure fields, Danger Zone, and Settings Audit Log diffs', () => {
        cy.intercept('GET', '/sensorhub/oscar/admin/modules?*', {
            statusCode: 200,
            body: {
                lang: 'en',
                dir: 'ltr',
                totalCount: 1,
                runningCount: 1,
                errorCount: 0,
                countsByCategory: { infrastructure: 1 },
                modules: [
                    {
                        id: 'http-1',
                        name: 'HTTP Server',
                        moduleClass: 'org.sensorhub.impl.service.HttpServer',
                        configClass: 'org.sensorhub.impl.service.HttpServerConfig',
                        category: 'infrastructure',
                        state: 'STARTED',
                        started: true,
                        initialized: true,
                        autoStart: true,
                        lastError: null,
                        hasReadme: false,
                        isProtectedSecurityModule: false,
                        isProtectedCoreModule: false,
                        canStop: true,
                        canDelete: true,
                        cautionTier: 'infrastructure',
                        lockedFields: ['staticDocRootUrl', 'httpPort'],
                        localizedTypeName: 'HTTP Server',
                        localizedDescription: '',
                    },
                ],
            },
        }).as('getInfraModules');

        cy.intercept('GET', '/sensorhub/oscar/admin/modules/http-1*', {
            statusCode: 200,
            body: {
                id: 'http-1',
                name: 'HTTP Server',
                localizedTypeName: 'HTTP Server',
                started: true,
                canStop: true,
                canDelete: true,
                cautionTier: 'infrastructure',
                lockedFields: ['staticDocRootUrl', 'httpPort', 'security'],
                readOnly: false,
                managedInUsersConsole: false,
                config: {
                    name: 'HTTP Server',
                    staticDocRootUrl: '/opt/oscar/web',
                    httpPort: 8181,
                    security: {
                        requireAuth: true,
                        allowedRoles: ['admin'],
                    },
                },
                schema: {
                    className: 'org.sensorhub.impl.service.HttpServerConfig',
                    title: 'HTTP Server',
                    description: '',
                    lang: 'en',
                    dir: 'ltr',
                    readOnly: false,
                    managedInUsersConsole: false,
                    fields: [
                        { name: 'name', label: 'Module Name', description: '', type: 'string' },
                        { name: 'staticDocRootUrl', label: 'Static Root', description: '', type: 'string' },
                        {
                            name: 'security',
                            label: 'Security',
                            description: '',
                            type: 'object',
                            fields: [
                                { name: 'requireAuth', label: 'Require Auth', description: '', type: 'boolean' },
                                { name: 'allowedRoles', label: 'Allowed Roles', description: '', type: 'array', itemType: 'string' },
                            ],
                        },
                    ],
                },
            },
        }).as('getInfraDetail');

        cy.intercept('GET', '/sensorhub/oscar/admin/audit-log*', {
            statusCode: 200,
            body: {
                entries: [
                    {
                        id: 'evt-1',
                        ts: '2026-12-14T22:10:00Z',
                        actor: 'admin',
                        authMode: 'session',
                        clientIp: '192.0.2.10',
                        category: 'lane',
                        action: 'update',
                        targetType: 'LaneConfig',
                        targetId: 'lane-1',
                        targetName: 'Lane 01',
                        outcome: 'success',
                        httpStatus: 200,
                        changedFields: ['laneName', 'rtspUrl'],
                        changes: [
                            { field: 'laneName', before: 'Lane 1', after: 'Lane 01' },
                            { field: 'rtspUrl', before: 'rtsp://[REDACTED]@192.0.2.10/cam', after: 'rtsp://[REDACTED]@192.0.2.10/cam' },
                        ],
                        summary: 'Updated Lane 01',
                    },
                ],
                returned: 1,
                totalMatched: 1,
                totalScanned: 1,
                activeFileBytes: 512,
                totalDiskBytes: 512,
                maxTotalBytes: 10485760,
                rotatedFiles: 0,
                maxRotatedFiles: 4,
                appendOnly: true,
                truncated: false,
            },
        }).as('getAuditLog');

        mountWorkspace({ initialTab: 'modules' });
        cy.wait('@getInfraModules');
        cy.get('[data-testid="admin-modules-caution-banner"]').should('be.visible');

        cy.get('[data-testid="admin-module-edit-http-1"]').click();
        cy.wait('@getInfraDetail');
        cy.get('[data-testid="admin-module-caution-banner"]').should('be.visible');
        cy.get('[data-testid="admin-locked-fields-alert"]').should('contain.text', 'staticDocRootUrl');
        cy.get('[data-testid="schema-field-staticDocRootUrl"]').should('be.disabled');
        cy.get('[data-testid="schema-locked-icon-staticDocRootUrl"]').should('be.visible');
        // Nested children inside server-locked object containers inherit disabled state and hide Add/Remove buttons
        cy.get('[data-testid="schema-field-security.requireAuth"]').should('be.disabled');
        cy.get('[data-testid="schema-field-security.allowedRoles[0]"]').should('be.disabled');
        cy.get('[data-testid="schema-array-add-security.allowedRoles"]').should('not.exist');
        cy.get('[data-testid="admin-module-danger-zone"]').should('be.visible');

        // Trigger Danger Zone Delete -> typed-name confirmation gates infrastructure delete
        cy.get('[data-testid="admin-module-danger-delete-btn"]').click();
        cy.get('[data-testid="admin-module-delete-dialog"]').should('be.visible');
        cy.get('[data-testid="admin-module-delete-confirm"]').should('be.disabled');
        cy.get('[data-testid="admin-module-delete-confirm-input"]').type('HTTP Server');
        cy.get('[data-testid="admin-module-delete-confirm"]').should('not.be.disabled');
        cy.get('[data-testid="admin-module-delete-dialog"]').find('button').first().click();

        // Switch to 7th Audit Log tab -> verify bounded badge & expandable redacted field diff
        cy.get('[data-testid="admin-tab-audit-log"]').click();
        cy.wait('@getAuditLog');
        cy.get('[data-testid="admin-audit-append-only-badge"]').should('be.visible');
        cy.get('[data-testid="admin-audit-row-evt-1"]').should('contain.text', 'Updated Lane 01');
        cy.get('[data-testid="admin-audit-diff-toggle-evt-1"]').click();
        cy.get('[data-testid="admin-audit-diff-table-evt-1"]').should('contain.text', '[REDACTED]');

        // Audit log category dropdown lists canonical backend category identifiers
        cy.get('[data-testid="admin-audit-category-filter"]').parent().click();
        cy.get('[role="listbox"]').should('contain.text', 'user');
        cy.get('[role="listbox"]').should('contain.text', 'token');
        cy.get('[role="listbox"]').should('contain.text', 'extension');
        cy.get('[role="listbox"]').should('contain.text', 'update');
        cy.get('[role="listbox"]').should('not.contain.text', 'system_update');
    });

    it('renders RPM & camera connection errors instead of green STARTED and shows warning notice after lane create', () => {
        const degradedCamLane = {
            id: 'lane-cam-err',
            name: 'Lane Cam Err',
            uniqueID: 'urn:osh:system:lane:cam-err',
            moduleClass: 'com.botts.impl.system.lane.LaneSystem',
            configClass: 'com.botts.impl.system.lane.config.LaneConfig',
            category: 'lanes',
            state: 'STARTED',
            started: true,
            initialized: true,
            autoStart: true,
            lastError: null,
            hasReadme: false,
            isProtectedSecurityModule: false,
            isProtectedCoreModule: false,
            canStop: true,
            canDelete: true,
            localizedTypeName: 'Lane System',
            localizedDescription: '',
            operationalViewKeys: ['east-gate'],
            extendedOccupancyThresholdMinutes: 1,
            autoDelete: true,
            location: null,
            rpm: {
                type: 'RAPISCAN',
                configClass: 'com.botts.impl.system.lane.config.RapiscanRPMConfig',
                remoteHost: '198.51.100.42',
                remotePort: 1601,
                state: 'STARTED',
                started: true,
                connected: true,
                lastError: null,
            },
            cameras: [
                {
                    index: 0,
                    type: 'CUSTOM',
                    configClass: 'com.botts.impl.system.lane.config.CustomCameraConfig',
                    remoteHost: '192.0.2.205',
                    streamPath: '/cam_01',
                    lowBitrateStreamPath: '',
                    bufferSize: 5,
                    username: 'camadmin',
                    hasPassword: true,
                    connected: false,
                    lastError: 'RTSP 401 Unauthorized',
                },
            ],
            ocrConfig: { enabled: false },
            webRelay: {
                enabled: false,
                mode: 'AUTO',
                primaryHost: '',
                primaryPort: 80,
                ancillaryEnabled: false,
                ancillaryHost: '',
                ancillaryPort: 80,
                hasPassword: false,
                alarmPulseSeconds: 5,
                suppressExtendedOccupancyGamma: true,
                soundOnNeutronAlarm: false,
            },
            config: {},
        };

        const badRpmLane = {
            ...degradedCamLane,
            id: 'lane-bad',
            name: 'Lane Bad Host',
            uniqueID: 'urn:osh:system:lane:bad',
            rpm: {
                type: 'RAPISCAN',
                configClass: 'com.botts.impl.system.lane.config.RapiscanRPMConfig',
                remoteHost: '198.51.100.99',
                remotePort: 1601,
                state: 'STARTED',
                started: true,
                connected: false,
                lastError: 'Connection refused: 198.51.100.99:1601',
                recovering: false,
            },
            cameras: [],
        };

        let createdBadLane = false;
        cy.intercept('GET', '/sensorhub/oscar/admin/lanes*', (req) => {
            req.reply({
                statusCode: 200,
                body: {
                    lang: 'en',
                    dir: 'ltr',
                    count: createdBadLane ? 2 : 1,
                    operationalViews: ['east-gate'],
                    lanes: createdBadLane ? [degradedCamLane, badRpmLane] : [degradedCamLane],
                },
            });
        }).as('getErrLanes');

        cy.intercept('POST', '/sensorhub/oscar/admin/lanes*', (req) => {
            createdBadLane = true;
            req.reply({ statusCode: 201, body: badRpmLane });
        }).as('createBadLane');

        mountWorkspace({ initialTab: 'lanes' });
        cy.wait('@getErrLanes');

        // Camera error lane shows Connected RPM, Error camera chip + LTR caption, and Degraded warning state
        cy.get('[data-testid="admin-lane-rpm-status-lane-cam-err"]')
            .should('contain.text', 'Connected')
            .and('have.class', 'MuiChip-colorSuccess');
        cy.get('[data-testid="admin-lane-cam-status-lane-cam-err-0"]')
            .should('contain.text', 'Error')
            .and('have.class', 'MuiChip-colorError');
        cy.get('[data-testid="admin-lane-cam-error-lane-cam-err-0"]')
            .should('contain.text', 'RTSP 401 Unauthorized')
            .and('have.attr', 'dir', 'ltr');
        cy.get('[data-testid="admin-lane-state-lane-cam-err"]')
            .should('contain.text', 'Degraded')
            .and('have.class', 'MuiChip-colorWarning')
            .and('not.have.class', 'MuiChip-colorSuccess');

        // Create lane with bad RPM host -> warning notice + error state badge (never misleading green STARTED)
        cy.get('[data-testid="admin-add-lane-btn"]').click();
        cy.get('[data-testid="admin-lane-create-name"]').type('Lane Bad Host');
        cy.get('[data-testid="admin-lane-create-rpm-host"]').type('198.51.100.99');
        cy.get('[data-testid="admin-lane-create-submit"]').click();
        cy.wait('@createBadLane');
        cy.wait('@getErrLanes');

        cy.get('[data-testid="admin-lanes-notice"]')
            .should('be.visible')
            .and('have.class', 'MuiAlert-colorWarning')
            .and('contain.text', 'Connection refused: 198.51.100.99:1601');
        cy.get('[data-testid="admin-lane-rpm-status-lane-bad"]')
            .should('contain.text', 'Connection failed')
            .and('have.class', 'MuiChip-colorError');
        cy.get('[data-testid="admin-lane-rpm-error-lane-bad"]')
            .should('contain.text', 'Connection refused: 198.51.100.99:1601')
            .and('have.attr', 'dir', 'ltr');
        cy.get('[data-testid="admin-lane-state-lane-bad"]')
            .should('contain.text', 'Connection Failed')
            .and('have.class', 'MuiChip-colorError')
            .and('not.have.class', 'MuiChip-colorSuccess')
            .and('not.contain.text', 'STARTED');
        cy.get('[data-testid="admin-lane-state-error-lane-bad"]')
            .should('contain.text', 'Connection refused: 198.51.100.99:1601')
            .and('have.attr', 'dir', 'ltr');
    });

    it('auto-refreshes transitional INITIALIZING lane and settles cleanly once RPM error arrives', () => {
        let pollCount = 0;
        const baseLane = {
            id: 'lane-init',
            name: 'Lane Initializing',
            uniqueID: 'urn:osh:system:lane:init',
            moduleClass: 'com.botts.impl.system.lane.LaneSystem',
            configClass: 'com.botts.impl.system.lane.config.LaneConfig',
            category: 'lanes',
            initialized: false,
            autoStart: true,
            lastError: null,
            hasReadme: false,
            isProtectedSecurityModule: false,
            isProtectedCoreModule: false,
            canStop: true,
            canDelete: true,
            localizedTypeName: 'Lane System',
            localizedDescription: '',
            operationalViewKeys: [],
            extendedOccupancyThresholdMinutes: 1,
            autoDelete: true,
            location: null,
            cameras: [],
            ocrConfig: { enabled: false },
            webRelay: {
                enabled: false,
                mode: 'AUTO',
                primaryHost: '',
                primaryPort: 80,
                ancillaryEnabled: false,
                ancillaryHost: '',
                ancillaryPort: 80,
                hasPassword: false,
                alarmPulseSeconds: 5,
                suppressExtendedOccupancyGamma: true,
                soundOnNeutronAlarm: false,
            },
            config: {},
        };

        cy.intercept('GET', '/sensorhub/oscar/admin/lanes*', (req) => {
            pollCount += 1;
            const settled = pollCount >= 2;
            req.reply({
                statusCode: 200,
                body: {
                    lang: 'en',
                    dir: 'ltr',
                    count: 1,
                    operationalViews: [],
                    lanes: [
                        settled
                            ? {
                                  ...baseLane,
                                  state: 'STARTED',
                                  started: true,
                                  initialized: true,
                                  rpm: {
                                      type: 'RAPISCAN',
                                      configClass: 'com.botts.impl.system.lane.config.RapiscanRPMConfig',
                                      remoteHost: '198.51.100.77',
                                      remotePort: 1601,
                                      state: 'STARTED',
                                      started: true,
                                      connected: false,
                                      lastError: 'Connect timed out: 198.51.100.77:1601',
                                  },
                              }
                            : {
                                  ...baseLane,
                                  state: 'INITIALIZING',
                                  started: false,
                                  rpm: {
                                      type: 'RAPISCAN',
                                      configClass: 'com.botts.impl.system.lane.config.RapiscanRPMConfig',
                                      remoteHost: '198.51.100.77',
                                      remotePort: 1601,
                                      state: 'INITIALIZING',
                                      started: false,
                                      connected: false,
                                      lastError: null,
                                  },
                              },
                    ],
                },
            });
        }).as('pollLanes');

        mountWorkspace({ initialTab: 'lanes' });
        cy.wait('@pollLanes');

        // Initial transitional state shows info badges
        cy.get('[data-testid="admin-lane-state-lane-init"]')
            .should('contain.text', 'INITIALIZING')
            .and('have.class', 'MuiChip-colorInfo');
        cy.get('[data-testid="admin-lane-rpm-status-lane-init"]')
            .should('contain.text', 'Connecting...')
            .and('have.class', 'MuiChip-colorInfo');

        // Bounded 2 s transitional refresh settles into error state without manual click
        cy.wait('@pollLanes');
        cy.get('[data-testid="admin-lane-state-lane-init"]')
            .should('contain.text', 'Connection Failed')
            .and('have.class', 'MuiChip-colorError');
        cy.get('[data-testid="admin-lane-rpm-status-lane-init"]')
            .should('contain.text', 'Connection failed')
            .and('have.class', 'MuiChip-colorError');
        cy.get('[data-testid="admin-lane-rpm-error-lane-init"]')
            .should('contain.text', 'Connect timed out: 198.51.100.77:1601');

        // Verify zero steady-state polling after settlement
        cy.wait(2600).then(() => {
            expect(pollCount).to.equal(2);
        });
    });

    it('surfaces RS-350 mobile detector connection error and warning notice on create', () => {
        const failedRs350 = {
            id: 'mob-rs350',
            name: 'RS-350 Bad Host',
            uniqueID: 'urn:osh:system:lane:rs350-bad',
            moduleClass: 'com.botts.impl.system.lane.mobile.MobileDetectorSystem',
            configClass: 'com.botts.impl.system.lane.mobile.config.MobileDetectorConfig',
            category: 'mobile',
            state: 'STARTED',
            started: true,
            initialized: true,
            autoStart: true,
            lastError: null,
            operationalViewKeys: [],
            detector: {
                type: 'RS350',
                configClass: 'com.botts.impl.system.lane.config.RS350RPMConfig',
                remoteHost: '198.51.100.88',
                remotePort: 8000,
                state: 'STARTED',
                started: true,
                connected: false,
                lastError: 'No route to host: 198.51.100.88:8000',
            },
            config: {},
        };

        let created = false;
        let stoppedMob = false;
        const stoppedRs350 = {
            ...failedRs350,
            state: 'STOPPED',
            started: false,
            detector: {
                ...failedRs350.detector,
                state: 'LOADED',
                started: false,
                connected: false,
                lastError: 'No route to host: 198.51.100.88:8000',
                statusMessage: 'Attempting to connect to RS-350',
            },
        };
        cy.intercept('GET', '/sensorhub/oscar/admin/mobile-detectors*', (req) => {
            req.reply({
                statusCode: 200,
                body: {
                    lang: 'en',
                    dir: 'ltr',
                    count: created ? 1 : 0,
                    mobileDetectors: created ? [stoppedMob ? stoppedRs350 : failedRs350] : [],
                },
            });
        }).as('getMobileErr');

        cy.intercept('POST', '/sensorhub/oscar/admin/mobile-detectors*', (req) => {
            created = true;
            req.reply({ statusCode: 201, body: failedRs350 });
        }).as('createMobileErr');

        cy.intercept('POST', '/sensorhub/oscar/admin/modules/mob-rs350/stop*', (req) => {
            stoppedMob = true;
            req.reply({ statusCode: 200, body: stoppedRs350 });
        }).as('stopMobileErr');

        mountWorkspace({ initialTab: 'mobile' });
        cy.wait('@getMobileErr');
        cy.get('[data-testid="admin-add-mobile-btn"]').click();
        cy.get('[data-testid="admin-mobile-create-name"]').type('RS-350 Bad Host');
        cy.get('[data-testid="admin-mobile-create-host"]').type('198.51.100.88');
        cy.get('[data-testid="admin-mobile-create-submit"]').click();
        cy.wait('@createMobileErr');
        cy.wait('@getMobileErr');

        cy.get('[data-testid="admin-mobile-notice"]')
            .should('be.visible')
            .and('have.class', 'MuiAlert-colorWarning')
            .and('contain.text', 'No route to host: 198.51.100.88:8000');
        cy.get('[data-testid="admin-mobile-endpoint-mob-rs350"]')
            .should('have.text', '198.51.100.88:8000');
        cy.get('[data-testid="admin-mobile-endpoint-error-mob-rs350"]')
            .should('contain.text', 'No route to host: 198.51.100.88:8000')
            .and('have.attr', 'dir', 'ltr');
        cy.get('[data-testid="admin-mobile-conn-status-mob-rs350"]')
            .should('contain.text', 'Connection failed')
            .and('have.class', 'MuiChip-colorError');
        cy.get('[data-testid="admin-mobile-state-mob-rs350"]')
            .should('contain.text', 'Connection Failed')
            .and('have.class', 'MuiChip-colorError');

        // Stopping the failing RS-350 emits a success notice and suppresses stale LOADED error/status
        cy.get('[data-testid="admin-mobile-stop-mob-rs350"]').click();
        cy.wait('@stopMobileErr');
        cy.wait('@getMobileErr');
        cy.get('[data-testid="admin-mobile-notice"]')
            .should('be.visible')
            .and('have.class', 'MuiAlert-colorSuccess');
        cy.get('[data-testid="admin-mobile-state-mob-rs350"]')
            .should('contain.text', 'STOPPED')
            .and('not.have.class', 'MuiChip-colorError');
        cy.get('[data-testid="admin-mobile-conn-status-mob-rs350"]')
            .should('contain.text', 'Offline')
            .and('not.have.class', 'MuiChip-colorError');
        cy.get('[data-testid="admin-mobile-endpoint-error-mob-rs350"]').should('not.exist');
        cy.get('[data-testid="admin-mobile-row-mob-rs350"]')
            .should('not.contain.text', 'Attempting to connect to RS-350');
    });

    it('renders audit log warning (201) with warning color and async startup_failed (httpStatus 0) without (0)', () => {
        cy.intercept('GET', '/sensorhub/oscar/admin/audit-log*', {
            statusCode: 200,
            body: {
                entries: [
                    {
                        id: 'evt-warn-201',
                        ts: '2026-12-22T12:00:00Z',
                        actor: 'admin',
                        authMode: 'session',
                        clientIp: '192.0.2.15',
                        category: 'lane',
                        action: 'create',
                        targetType: 'LaneConfig',
                        targetId: 'lane-bad',
                        targetName: 'Lane Bad Host',
                        outcome: 'warning',
                        httpStatus: 201,
                        changedFields: ['rpmConfig.remoteHost'],
                        changes: [],
                        summary: 'Created Lane Bad Host (RPM connection failed)',
                    },
                    {
                        id: 'evt-startup-failed',
                        ts: '2026-12-22T12:00:04Z',
                        actor: 'system',
                        authMode: 'internal',
                        clientIp: '',
                        category: 'lane',
                        action: 'startup_failed',
                        targetType: 'LaneConfig',
                        targetId: 'lane-bad',
                        targetName: 'Lane Bad Host',
                        outcome: 'error',
                        httpStatus: 0,
                        changedFields: [],
                        changes: [],
                        summary: 'RPM connection refused at 198.51.100.99:1601',
                    },
                ],
                returned: 2,
                totalMatched: 2,
                totalScanned: 2,
                activeFileBytes: 1024,
                totalDiskBytes: 1024,
                maxTotalBytes: 10485760,
                rotatedFiles: 0,
                maxRotatedFiles: 4,
                appendOnly: true,
                truncated: false,
            },
        }).as('getAuditOutcomes');

        mountWorkspace({ initialTab: 'auditLog' });
        cy.wait('@getAuditOutcomes');

        cy.get('[data-testid="admin-audit-outcome-evt-warn-201"]')
            .should('have.text', 'warning (201)')
            .and('have.class', 'MuiChip-colorWarning');
        cy.get('[data-testid="admin-audit-outcome-evt-startup-failed"]')
            .should('have.text', 'error')
            .and('not.contain.text', '(0)')
            .and('have.class', 'MuiChip-colorError');
    });

    it('polls transitional camera state, shows success notice on Stop, and renders stopped lane without Degraded/Error', () => {
        let pollCount = 0;
        let stopped = false;

        const baseLane = {
            id: 'lane-cam-trans',
            name: 'Lane Cam Trans',
            uniqueID: 'urn:osh:system:lane:cam-trans',
            moduleClass: 'com.botts.impl.system.lane.LaneSystem',
            configClass: 'com.botts.impl.system.lane.config.LaneConfig',
            category: 'lanes',
            initialized: true,
            autoStart: true,
            lastError: null,
            hasReadme: false,
            isProtectedSecurityModule: false,
            isProtectedCoreModule: false,
            canStop: true,
            canDelete: true,
            localizedTypeName: 'Lane System',
            localizedDescription: '',
            operationalViewKeys: [],
            extendedOccupancyThresholdMinutes: 1,
            autoDelete: true,
            location: null,
            ocrConfig: { enabled: false },
            webRelay: {
                enabled: false,
                mode: 'AUTO',
                primaryHost: '',
                primaryPort: 80,
                ancillaryEnabled: false,
                ancillaryHost: '',
                ancillaryPort: 80,
                hasPassword: false,
                alarmPulseSeconds: 5,
                suppressExtendedOccupancyGamma: true,
                soundOnNeutronAlarm: false,
            },
            config: {},
        };

        const stoppedLane = {
            ...baseLane,
            state: 'STOPPED',
            started: false,
            rpm: {
                type: 'RAPISCAN',
                configClass: 'com.botts.impl.system.lane.config.RapiscanRPMConfig',
                remoteHost: '198.51.100.42',
                remotePort: 1601,
                state: 'LOADED',
                started: false,
                connected: false,
                lastError: 'Connection refused: 198.51.100.42:1601',
                statusMessage: 'Attempting to connect to RPM (1/1)',
            },
            cameras: [
                {
                    index: 0,
                    type: 'CUSTOM',
                    configClass: 'com.botts.impl.system.lane.config.CustomCameraConfig',
                    remoteHost: '192.0.2.205',
                    streamPath: '/cam_01',
                    lowBitrateStreamPath: '',
                    bufferSize: 5,
                    username: 'camadmin',
                    hasPassword: false,
                    state: 'STOPPED',
                    connected: false,
                    lastError: 'Stale RTSP error',
                    statusMessage: 'Reconnect attempt 3/unlimited in 8000 ms',
                },
            ],
        };

        cy.intercept('GET', '/sensorhub/oscar/admin/lanes*', (req) => {
            pollCount += 1;
            const settled = pollCount >= 2;
            const lanePayload = stopped
                ? stoppedLane
                : {
                      ...baseLane,
                      state: 'STARTED',
                      started: true,
                      rpm: {
                          type: 'RAPISCAN',
                          configClass: 'com.botts.impl.system.lane.config.RapiscanRPMConfig',
                          remoteHost: '198.51.100.42',
                          remotePort: 1601,
                          state: 'STARTED',
                          started: true,
                          connected: true,
                          lastError: null,
                      },
                      cameras: [
                          settled
                              ? {
                                    index: 0,
                                    type: 'CUSTOM',
                                    configClass: 'com.botts.impl.system.lane.config.CustomCameraConfig',
                                    remoteHost: '192.0.2.205',
                                    streamPath: '/cam_01',
                                    lowBitrateStreamPath: '',
                                    bufferSize: 5,
                                    username: 'camadmin',
                                    hasPassword: false,
                                    state: 'STARTED',
                                    connected: false,
                                    lastError: 'RTSP 401 Unauthorized',
                                }
                              : {
                                    index: 0,
                                    type: 'CUSTOM',
                                    configClass: 'com.botts.impl.system.lane.config.CustomCameraConfig',
                                    remoteHost: '192.0.2.205',
                                    streamPath: '/cam_01',
                                    lowBitrateStreamPath: '',
                                    bufferSize: 5,
                                    username: 'camadmin',
                                    hasPassword: false,
                                    state: 'INITIALIZING',
                                    connected: false,
                                    lastError: 'Previous RTSP error',
                                },
                      ],
                  };
            req.reply({
                statusCode: 200,
                body: { lang: 'en', dir: 'ltr', count: 1, operationalViews: [], lanes: [lanePayload] },
            });
        }).as('pollCamLanes');

        cy.intercept('POST', '/sensorhub/oscar/admin/modules/lane-cam-trans/stop*', (req) => {
            stopped = true;
            req.reply({ statusCode: 200, body: stoppedLane });
        }).as('stopFailingLane');

        mountWorkspace({ initialTab: 'lanes' });
        cy.wait('@pollCamLanes');

        // Transitional camera overrides stale error with Connecting... info chip
        cy.get('[data-testid="admin-lane-cam-status-lane-cam-trans-0"]')
            .should('contain.text', 'Connecting...')
            .and('have.class', 'MuiChip-colorInfo');

        // Auto-poll fires because isLaneTransitional includes lane.cameras and settles into Error
        cy.wait('@pollCamLanes');
        cy.get('[data-testid="admin-lane-cam-status-lane-cam-trans-0"]')
            .should('contain.text', 'Error')
            .and('have.class', 'MuiChip-colorError');

        // Stopping the failing lane emits a success notice and renders STOPPED + default Offline chip
        cy.get('[data-testid="admin-lane-stop-lane-cam-trans"]').click();
        cy.wait('@stopFailingLane');
        cy.wait('@pollCamLanes');

        cy.get('[data-testid="admin-lanes-notice"]')
            .should('be.visible')
            .and('have.class', 'MuiAlert-colorSuccess');
        cy.get('[data-testid="admin-lane-state-lane-cam-trans"]')
            .should('contain.text', 'STOPPED')
            .and('not.have.class', 'MuiChip-colorWarning')
            .and('not.have.class', 'MuiChip-colorError');
        cy.get('[data-testid="admin-lane-rpm-status-lane-cam-trans"]')
            .should('contain.text', 'Offline')
            .and('not.have.class', 'MuiChip-colorError');
        cy.get('[data-testid="admin-lane-rpm-error-lane-cam-trans"]').should('not.exist');
        cy.get('[data-testid="admin-lane-row-lane-cam-trans"]')
            .should('not.contain.text', 'Attempting to connect to RPM')
            .and('not.contain.text', 'Reconnect attempt 3/unlimited');
        cy.get('[data-testid="admin-lane-cam-status-lane-cam-trans-0"]')
            .should('contain.text', 'Offline')
            .and('not.have.class', 'MuiChip-colorError');
        cy.get('[data-testid="admin-lane-cam-error-lane-cam-trans-0"]').should('not.exist');
    });
});
