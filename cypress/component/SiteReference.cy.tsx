/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from 'react';
import { ThemeProvider } from '@mui/material';
import { LanguageProvider } from '../../src/app/contexts/LanguageContext';
import { getTheme } from '../../src/app/style/theme';
import { RtlCacheBoundary } from '../../src/app/style/RtlProvider';
import AdminWorkspace from '../../src/app/_components/admin/AdminWorkspace';
import type { OscarSessionInfo } from '../../src/lib/data/oscar/AuthSessionApi';
import type { SiteReferenceDocument } from '../../src/lib/data/oscar/AdminApi';

const ADMIN_SESSION: OscarSessionInfo = {
    username: 'admin',
    roles: ['admin'],
    isAdmin: true,
    canAdjudicate: true,
    allowedOperationalViews: [],
    hasViewRestrictions: false,
} as OscarSessionInfo;

const SAMPLE_SITE_REF: SiteReferenceDocument = {
    schemaVersion: 1,
    generatedAt: '2026-12-12T20:00:00Z',
    lang: 'en',
    dir: 'ltr',
    collectionMode: 'live',
    level1Overview: {
        siteName: 'ORNL Border Checkpoint Alpha',
        nodeId: 'ORNL-ALPHA',
        deploymentName: 'OSCAR 4.5.0',
        oscarVersion: '4.5.0',
        deploymentMode: 'MODE_2_LAN_FEDERATION',
        deploymentModeDetail: 'Mode 2: LAN Multi-Site Federation & OIDC',
        assetCounts: {
            lanes: 2,
            operationalViews: 1,
            rpms: 2,
            cameras: 2,
            webRelaysEnabled: 1,
            webRelaysTotal: 1,
            ocrEnabledLanes: 1,
            mobileDetectors: 1,
            cargoUffShares: 1,
            genericModules: 3,
            totalModules: 6,
            accountsTotal: 3,
            accountsByRole: { admin: 1, operator: 1, viewer: 0, federation: 1 },
        },
        healthPosture: {
            overallStatus: 'OK',
            modulesRunning: 6,
            modulesWithErrors: 0,
            hostStatus: 'OK',
            storageStatus: 'OK',
            upsStatus: 'ONLINE',
            tlsStatus: 'OK',
            tlsDaysRemaining: 320,
            backupStatus: 'OK',
        },
        topologySvg:
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 200" role="img"><title>ORNL Border Checkpoint Alpha</title><rect x="0" y="0" width="960" height="200" fill="#f8fafc"/></svg>',
    },
    level2OperationalViews: [
        {
            viewKey: 'east-gate',
            laneCount: 2,
            rpmCount: 2,
            cameraCount: 2,
            webRelayEnabledCount: 1,
            ocrEnabledCount: 1,
            onlineCount: 2,
            faultCount: 0,
            lanes: [
                {
                    laneId: 'lane-1',
                    laneName: 'Lane 01',
                    uniqueID: 'urn:osh:system:lane:01',
                    rpmType: 'RAPISCAN',
                    rpmEndpoint: '192.0.2.101:1601',
                    cameraCount: 1,
                    cameraSummary: 'CUSTOM@192.0.2.200',
                    webRelayEnabled: true,
                    webRelayMode: 'AUTO',
                    webRelayReachable: true,
                    ocrEnabled: true,
                    emlEnabled: true,
                    state: 'STARTED',
                    operationalHealth: 'ONLINE',
                },
            ],
        },
    ],
    level3DeviceInventory: {
        rpms: [
            {
                moduleId: 'rpm-1',
                laneId: 'lane-1',
                laneName: 'Lane 01',
                operationalViews: ['east-gate'],
                driver: 'RapiscanSensor',
                model: 'RAPISCAN',
                host: '192.0.2.101',
                port: 1601,
                protocol: 'TCP',
                emlEnabled: true,
                enabled: true,
                autoStart: true,
                state: 'STARTED',
                liveStatus: 'ONLINE',
                lastError: null,
            },
        ],
        cameras: [
            {
                cameraId: 'cam-1',
                cameraName: 'Lane 01 Camera 1',
                parentLaneId: 'lane-1',
                parentLaneName: 'Lane 01',
                operationalViews: ['east-gate'],
                driver: 'FFMPEGSensor',
                cameraType: 'CUSTOM',
                host: '192.0.2.200',
                port: 554,
                sanitizedStreamUrl: 'rtsp://192.0.2.200:554/cam_01',
                lowBitrateStreamUrl: '',
                authConfigured: true,
                mediaMtxRelayPath: '127.0.0.1:8554/cam_01',
                ocrAttached: true,
                liveCodec: 'H264',
                liveResolution: '1920x1080',
                liveFps: 30,
                state: 'STARTED',
                streamingHealth: 'STREAMING',
            },
        ],
        webRelays: [
            {
                laneId: 'lane-1',
                laneName: 'Lane 01',
                operationalViews: ['east-gate'],
                enabled: true,
                mode: 'AUTO',
                primaryHost: '192.0.2.92',
                primaryPort: 80,
                ancillaryEnabled: false,
                ancillaryHost: '',
                ancillaryPort: 80,
                channelMap: 'R1-R4',
                failSafeMode: 'PASS_THROUGH',
                authConfigured: true,
                primaryReachable: true,
                primaryLatencyMs: 8,
                ancillaryReachable: null,
            },
        ],
        mobileAndSecondary: [],
        cargoUffShares: [
            {
                enabled: true,
                sourceType: 'smb',
                protocol: 'SMBv2/SMBv3',
                sanitizedHost: '192.0.2.60',
                sanitizedSharePath: 'smb://192.0.2.60/oscar-uff',
                subPath: 'cargo',
                authConfigured: true,
                correlationWindowMinutes: 60,
                allowFuzzyOcrMatch: true,
                indexHealth: 'HEALTHY',
                indexedFileCount: 1200,
            },
        ],
        genericSensorsAndModules: [
            {
                moduleId: 'weather-1',
                name: 'Perimeter Weather Station',
                category: 'sensors',
                moduleClass: 'com.example.WeatherSensor',
                configClass: 'com.example.WeatherConfig',
                enabled: true,
                autoStart: true,
                state: 'STARTED',
                lastError: null,
                sanitizedEndpoints: ['192.0.2.88:9090'],
            },
        ],
    },
    level4Infrastructure: {
        host: {
            osPrettyName: 'Ubuntu 24.04.3 LTS',
            architecture: 'x86_64',
            runtimeMode: 'linux-docker',
            cpuModel: 'AMD Ryzen',
            cpuCores: 32,
            memoryTotalBytes: 68719476736,
            shmBytes: 2147483648,
            hostHealthStatus: 'OK',
            hostHealthFresh: true,
            containerImageTags: { oscar: 'ghcr.io/ornl/oscar:4.5.0' },
        },
        storage: {
            databaseEngine: 'PostgreSQL 19 + PostGIS',
            storageMode: 'PARQUET_PRIMARY',
            hotRetentionDays: 2,
            parquetPrimaryDelayMinutes: 5,
            videoRetentionDays: 0,
            frameRetentionEnabled: true,
            frameRetentionCount: 5,
            secondaryFrameRetentionDays: 30,
            storagePressureTriggerPct: 85,
            storagePressureTargetPct: 80,
            filesystems: {},
            usbBackupStatus: 'OK',
            usbBackupTargetLabel: 'OSCAR-BACKUP',
            usbBackupMode: 'continual-hourly',
            upsStatus: 'ONLINE',
            upsModel: 'APC Smart-UPS',
            upsBatteryPct: 100,
            tlsStatus: 'OK',
            tlsDaysRemaining: 320,
            tlsSelfSigned: false,
        },
        portBoundaryMatrix: [
            {
                service: 'Nginx HTTPS Gateway',
                port: 443,
                protocol: 'TCP/TLS 1.3',
                direction: 'Inbound',
                networkBoundary: 'LAN / Operator Subnet',
                purpose: 'OSCAR Viewer & /admin',
            },
        ],
        accounts: [
            { username: 'admin', displayName: 'Administrator', roles: ['admin'], accountType: 'interactive' },
            { username: 'operator1', displayName: 'Gate Operator', roles: ['operator'], accountType: 'interactive' },
            { username: 'svc-fed-hq', displayName: 'HQ Federation', roles: ['viewer'], accountType: 'federation' },
        ],
        accountsByRole: { admin: 1, operator: 1, viewer: 0, federation: 1 },
        quickReference: {
            viewerUrl: 'https://<site-host>/',
            adminUrl: 'https://<site-host>/admin/',
            healthUrl: 'https://<site-host>/health/',
            usersUrl: 'https://<site-host>/users/',
            cliStatusCommand: './oscar.sh status',
            cliSiteReferenceCommand: './oscar.sh site-reference --format html',
            cliSupportBundleCommand: './oscar.sh support-bundle',
            cliBackupCommand: './oscar.sh backup',
        },
    },
    redactionVerification: {
        applied: true,
        totalRedactions: 7,
        leakedSecretPatternsDetected: 0,
        verifiedZeroSecrets: true,
    },
};

describe('Built-In Zero-Secret Site Architecture & Network Reference', () => {
    it('renders all 4 logical levels, SVG topology, complete device tables, and zero-secret badge', () => {
        cy.intercept('GET', '/sensorhub/oscar/admin/site-reference*format=json*', {
            statusCode: 200,
            body: SAMPLE_SITE_REF,
        }).as('getSiteRef');

        const theme = getTheme('light', 'ltr');
        cy.mount(
            <LanguageProvider>
                <RtlCacheBoundary direction="ltr">
                    <ThemeProvider theme={theme}>
                        <AdminWorkspace sessionOverride={ADMIN_SESSION} initialTab="siteReference" />
                    </ThemeProvider>
                </RtlCacheBoundary>
            </LanguageProvider>
        );

        cy.wait('@getSiteRef');
        cy.get('[data-testid="siteref-zero-secrets-badge"]').should('be.visible');
        cy.get('[data-testid="siteref-level-1"]').should('contain.text', 'ORNL Border Checkpoint Alpha');
        cy.get('[data-testid="siteref-topology-svg"] svg[role="img"]').should('exist');
        cy.get('[data-testid="siteref-level-2"]').should('contain.text', 'east-gate');
        cy.get('[data-testid="siteref-cameras-table"]')
            .should('contain.text', 'rtsp://192.0.2.200:554/cam_01')
            .and('contain.text', '127.0.0.1:8554/cam_01')
            .and('contain.text', 'H264 1920x1080');
        cy.get('[data-testid="siteref-webrelays-table"]').should('contain.text', '192.0.2.92:80');
        cy.get('[data-testid="siteref-uff-table"]').should('contain.text', 'smb://192.0.2.60/oscar-uff');
        cy.get('[data-testid="siteref-generic-modules-table"]').should(
            'contain.text',
            'Perimeter Weather Station'
        );
        cy.get('[data-testid="siteref-ports-table"]').should('contain.text', '443');
        cy.get('[data-testid="siteref-accounts-table"]')
            .should('contain.text', 'admin')
            .and('contain.text', 'svc-fed-hq');
    });
});
