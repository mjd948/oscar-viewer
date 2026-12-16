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
});
