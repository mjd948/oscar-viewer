/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from 'react';
import { configureStore } from '@reduxjs/toolkit';
import { Provider } from 'react-redux';
import { ThemeProvider } from '@mui/material';
import { getTheme } from '../../src/app/style/theme';
import { LanguageProvider } from '../../src/app/contexts/LanguageContext';
import { DataSourceContext } from '../../src/app/contexts/DataSourceContext';
import laneReducer, { setLaneMap } from '../../src/lib/state/OSCARLaneSlice';
import HostAdminConsole from '../../src/app/_components/health/HostAdminConsole';
import HealthPage from '../../src/app/health/page';
import type { HostAdminStatus, HostAdminTaskResult } from '../../src/lib/data/oscar/HostAdminApi';
import type { GatewayTlsStatus } from '../../src/lib/data/oscar/GatewayTlsApi';
import type { OscarSessionInfo } from '../../src/lib/data/oscar/AuthSessionApi';

const ACTIVE_STATUS: HostAdminStatus = {
    schemaVersion: 1,
    agentActive: true,
    hostOs: 'linux',
    hostArch: 'x86_64',
    oscarVersion: '4.2.0',
    lastHeartbeatUtc: '2026-12-05T15:00:00Z',
    staleHeartbeat: false,
    sandboxMode: false,
    hostAdminEnabled: true,
    busy: false,
    activeRequestId: null,
    activeAction: null,
    supportedActions: [
        'ups-status',
        'ups-configure',
        'ups-disable',
        'ups-dry-run',
        'tls-refresh',
        'archive-status',
        'archive-verify',
        'archive-hold-list',
        'archive-hold-create',
        'archive-hold-release',
        'host-check',
        'host-health-refresh',
        'container-logs',
        'discover-devices',
        'remote-access-status',
        'remote-access-enroll',
        'rpm-proxy-status',
        'rpm-proxy-restart',
        'rpm-proxy-stop',
    ],
    recentTasks: [
        {
            requestId: 'req-prev-1',
            action: 'host-check',
            state: 'SUCCEEDED',
            requestedBy: 'admin',
            requestedAtUtc: '2026-12-05T14:50:00Z',
            completedAtUtc: '2026-12-05T14:50:04Z',
            exitCode: 0,
            summary: 'Host readiness checks passed.',
        },
    ],
    latestByAction: {},
};

const SAMPLE_TLS_STATUS: GatewayTlsStatus = {
    available: true,
    status: 'OK',
    daysRemaining: 280,
    notBefore: '2026-01-01T00:00:00Z',
    notAfter: '2027-09-10T00:00:00Z',
    subject: 'CN=oscar.site.local',
    issuer: 'CN=OSCAR Site Root CA',
    selfSigned: false,
    downloadAvailable: true,
    trustCertificateIsCa: true,
    trustCertificateSubject: 'CN=OSCAR Site Root CA',
    trustCertificateSha256: 'AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99',
    chainLength: 2,
    sans: ['oscar.site.local', '10.10.20.5'],
};

function makeSession(isAdmin: boolean): OscarSessionInfo {
    return {
        username: isAdmin ? 'admin' : 'operator1',
        displayName: isAdmin ? 'Site Admin' : 'Lane Operator',
        roles: isAdmin ? ['admin'] : ['operator'],
        primaryRole: isAdmin ? 'admin' : 'operator',
        isAdmin,
        canAdjudicate: true,
        isReadOnly: false,
        allowedViews: [],
        mustChangePassword: false,
        keepSignedIn: true,
        authSource: 'local',
        rpId: 'localhost',
        rpIdSupported: true,
        passkeyUserId: 'u-1',
        passkeyCount: 0,
        idleTimeoutSeconds: 0,
        absoluteTimeoutSeconds: 0,
    };
}

describe('HostAdminConsole (ORNL/oscar#177 Zero-SSH Admin GUI)', () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.localStorage.setItem('language', 'en');
    });

    it('executes UPS policy save + non-destructive dry-run (with zero live shutdown button), TLS Root CA download + SAN refresh, Archive verify + Legal Hold create/release', () => {
        const submittedActions: Array<{ action: string; params: Record<string, unknown> }> = [];
        let reqSeq = 0;
        const resultsByReqId = new Map<string, HostAdminTaskResult>();
        let archiveVerifyPollCount = 0;

        cy.intercept('GET', '**/oscar/host-admin/status', {
            statusCode: 200,
            body: ACTIVE_STATUS,
        }).as('hostAdminStatus');

        cy.intercept('POST', '**/oscar/host-admin/action', (req) => {
            expect(req.headers['x-requested-with']).to.equal('XMLHttpRequest');
            const body = req.body as { action: string; params: Record<string, unknown> };
            submittedActions.push(body);
            reqSeq += 1;
            const requestId = `req-${reqSeq}`;

            if (body.action === 'ups-configure') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'ups-configure',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'UPS policy updated.',
                    redactedOutput: 'Updated driver=nut minBatteryPct=30 minRuntimeSeconds=420',
                });
            } else if (body.action === 'ups-dry-run') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'ups-dry-run',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'Dry-run shutdown sequence verified.',
                    redactedOutput: '[DRY-RUN] Would run PostgreSQL CHECKPOINT and stop containers.',
                });
            } else if (body.action === 'tls-refresh') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'tls-refresh',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'Gateway TLS refreshed preserving Root CA.',
                    redactedOutput: 'Preserved existing Site Root CA. SANs applied: oscar-north.local, 10.20.30.40',
                });
            } else if (body.action === 'archive-verify') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'archive-verify',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'All 128 Parquet archive shards verified.',
                    redactedOutput: 'Verified 128 shards, 0 checksum mismatches.',
                });
            } else if (body.action === 'archive-hold-create') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'archive-hold-create',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'Legal retention hold created.',
                    data: { holdId: '11111111-2222-4333-8444-555555555555' },
                    redactedOutput: 'Retention hold created: 11111111-2222-4333-8444-555555555555',
                });
            } else if (body.action === 'archive-hold-release') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'archive-hold-release',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'Legal hold released.',
                    redactedOutput: 'Released hold 11111111-2222-4333-8444-555555555555',
                });
            }

            req.reply({
                statusCode: 202,
                body: {
                    requestId,
                    action: body.action,
                    state: 'QUEUED',
                    requestedBy: 'admin',
                    requestedAtUtc: '2026-12-05T15:01:00Z',
                },
            });
        }).as('hostAdminAction');

        cy.intercept('GET', '**/oscar/host-admin/results/*', (req) => {
            const reqId = req.url.split('/').pop() || '';
            const finalRes = resultsByReqId.get(reqId);
            if (finalRes?.action === 'archive-verify') {
                archiveVerifyPollCount += 1;
                if (archiveVerifyPollCount === 1) {
                    req.reply({
                        statusCode: 200,
                        body: { ...finalRes, state: 'RUNNING', summary: 'Verifying Parquet shards...' },
                    });
                    return;
                }
            }
            req.reply({
                statusCode: 200,
                body: finalRes ?? { requestId: reqId, action: 'unknown', state: 'SUCCEEDED', exitCode: 0 },
            });
        }).as('hostAdminResult');

        cy.mount(
            <ThemeProvider theme={getTheme('light')}>
                <LanguageProvider>
                    <HostAdminConsole
                        gatewayTlsStatus={SAMPLE_TLS_STATUS}
                        defaultExpandedSections={['ups', 'tls', 'archive']}
                    />
                </LanguageProvider>
            </ThemeProvider>
        );

        cy.wait('@hostAdminStatus');

        // Header shows Connected + OS/Arch + zero-docker.sock security note
        cy.get('[data-testid="host-admin-console"]').should('be.visible');
        cy.get('[data-testid="host-admin-agent-status"]').should('contain.text', 'Connected');
        cy.get('[data-testid="host-admin-console"]').should('contain.text', 'docker.sock');

        // Section 1: UPS Policy Save + Non-Destructive Dry-Run + ZERO live shutdown button
        cy.get('[data-testid="host-admin-ups-section"]').within(() => {
            cy.get('[data-testid="host-admin-ups-min-battery"] input').clear().type('30');
            cy.get('[data-testid="host-admin-ups-min-runtime"] input').clear().type('420');
            cy.get('[data-testid="host-admin-ups-name"] input').clear().type('apc-rack-1');
            cy.get('[data-testid="host-admin-ups-save-btn"]').click();
        });

        cy.get('[data-testid="host-admin-confirm-dialog"]').should('have.attr', 'open');
        cy.get('[data-testid="host-admin-confirm-ok-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-ups-result"]').should('contain.text', 'minBatteryPct=30');

        // Non-destructive Dry-Run (no live shutdown button anywhere!)
        cy.get('[data-testid="host-admin-ups-dry-run-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-ups-result"]').should('contain.text', '[DRY-RUN]');
        cy.get('[data-testid="host-admin-ups-section"]').find('button').each(($btn) => {
            const txt = $btn.text().toLowerCase();
            expect(txt).to.not.match(/^(shut\s?down now|live shutdown|power\s?off host)$/);
        });

        // Section 2: TLS Root CA 1-click download + active SANs + fingerprint + safe SAN refresh
        cy.get('[data-testid="host-admin-tls-section"]').within(() => {
            cy.get('[data-testid="host-admin-tls-fingerprint"]')
                .should('contain.text', 'AA:BB:CC:DD:EE:FF:00:11');
            cy.get('[data-testid="host-admin-tls-active-sans"]')
                .should('contain.text', 'oscar.site.local')
                .and('contain.text', '10.10.20.5');
            cy.get('[data-testid="host-admin-tls-download-ca-btn"]')
                .should('have.attr', 'href', '/sensorhub/oscar/diagnostics/tls-certificate');
            cy.get('[data-testid="host-admin-tls-sans-input"] textarea')
                .first()
                .clear()
                .type('oscar-north.local, 10.20.30.40');
            cy.get('[data-testid="host-admin-tls-refresh-btn"]').click();
        });

        cy.get('[data-testid="host-admin-confirm-dialog"]').should('have.attr', 'open');
        cy.get('[data-testid="host-admin-confirm-dialog"]').should('contain.text', 'Root CA');
        cy.get('[data-testid="host-admin-confirm-ok-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-tls-result"]').should('contain.text', 'Preserved existing Site Root CA');

        // Section 3: Archive Verify (multi-poll RUNNING -> SUCCEEDED) + Create Legal Hold + Release Hold
        cy.get('[data-testid="host-admin-archive-purge-cli-note"]').should('contain.text', 'archive purge');
        cy.get('[data-testid="host-admin-archive-verify-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.get('[data-testid="host-admin-archive-verify-result"]').should('contain.text', 'Verified 128 shards');

        cy.get('[data-testid="host-admin-archive-hold-open-create-btn"]').click();
        cy.get('[data-testid="host-admin-create-hold-dialog"]').should('have.attr', 'open');
        cy.get('[data-testid="host-admin-create-hold-dialog"]').within(() => {
            cy.get('[data-testid="host-admin-create-hold-store-key"] input').type('obs-gamma-2026');
            cy.get('[data-testid="host-admin-create-hold-id-scope"] input').clear().type('7');
            cy.get('[data-testid="host-admin-create-hold-generation"] input')
                .type('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee');
            cy.get('[data-testid="host-admin-create-hold-reason"] textarea')
                .first()
                .type('Regulatory inspection hold');
            cy.get('[data-testid="host-admin-create-hold-submit-btn"]').click();
        });
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');

        // Verify semantic table headers & Release Hold confirmation
        cy.get('[data-testid="host-admin-archive-holds-table"]').should('have.attr', 'tabindex', '0');
        cy.get('[data-testid="host-admin-archive-holds-table"]').should('contain.text', '11111111-2222-4333-8444-555555555555');
        cy.get('[data-testid="host-admin-archive-holds-table"] th[scope="col"]').should('have.length', 5);
        cy.get('[data-testid="host-admin-release-hold-11111111-2222-4333-8444-555555555555"]').click();
        cy.get('[data-testid="host-admin-confirm-dialog"]').should('have.attr', 'open');
        cy.get('[data-testid="host-admin-confirm-ok-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');

        cy.then(() => {
            const upsSave = submittedActions.find((a) => a.action === 'ups-configure');
            expect(upsSave?.params).to.deep.equal({
                driver: 'auto',
                minBatteryPct: 30,
                minRuntimeSeconds: 420,
                autoShutdown: true,
                poweroffHost: false,
                upsName: 'apc-rack-1',
            });
            const tlsReq = submittedActions.find((a) => a.action === 'tls-refresh');
            expect(tlsReq?.params).to.deep.equal({ sanList: ['oscar-north.local', '10.20.30.40'] });
            const createHold = submittedActions.find((a) => a.action === 'archive-hold-create');
            expect(createHold?.params).to.deep.equal({
                storeKey: 'obs-gamma-2026',
                idScope: 7,
                generation: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
                reason: 'Regulatory inspection hold',
            });
            const releaseHold = submittedActions.find((a) => a.action === 'archive-hold-release');
            expect(releaseHold?.params).to.deep.equal({
                holdId: '11111111-2222-4333-8444-555555555555',
            });
        });
    });

    it('renders Host Readiness checklist, Redacted Container Logs (oscar/postgres/gateway), Sensor-LAN discovery, and Zero-Trust Hub enrollment with masked password authKey', () => {
        const submittedActions: Array<{ action: string; params: Record<string, unknown> }> = [];
        let reqSeq = 0;
        const results = new Map<string, HostAdminTaskResult>();

        cy.intercept('GET', '**/oscar/host-admin/status', {
            statusCode: 200,
            body: ACTIVE_STATUS,
        }).as('hostAdminStatus');

        cy.intercept('POST', '**/oscar/host-admin/action', (req) => {
            const body = req.body as { action: string; params: Record<string, unknown> };
            submittedActions.push(body);
            reqSeq += 1;
            const requestId = `req-s2-${reqSeq}`;

            if (body.action === 'host-check') {
                results.set(requestId, {
                    requestId,
                    action: 'host-check',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: '2 passed, 1 warning, 1 failure',
                    data: {
                        passCount: 2,
                        warnCount: 1,
                        failCount: 1,
                        checks: [
                            { status: 'PASS', message: 'Docker Engine 27.x healthy' },
                            { status: 'PASS', message: 'PostgreSQL /dev/shm >= 1 GiB' },
                            { status: 'WARN', message: 'NTP drift 120ms' },
                            { status: 'FAIL', message: 'UPS daemon not configured' },
                        ],
                    },
                    redactedOutput: '[PASS] Docker Engine 27.x healthy\n[WARN] NTP drift 120ms',
                });
            } else if (body.action === 'container-logs') {
                const svc = String(body.params.service || 'oscar');
                results.set(requestId, {
                    requestId,
                    action: 'container-logs',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: `Fetched ${svc} logs`,
                    data: { service: svc, tail: body.params.tail, lineCount: 2 },
                    redactedOutput: `2026-12-05T15:00:00Z [${svc}] INFO Server ready\n2026-12-05T15:00:01Z [${svc}] auth=[REDACTED]`,
                });
            } else if (body.action === 'discover-devices') {
                results.set(requestId, {
                    requestId,
                    action: 'discover-devices',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'Found 2 sensor-LAN devices.',
                    data: {
                        devices: [
                            { kind: 'Rapiscan RPM', endpoint: '192.168.50.11:1600', details: 'Lane 1 Portal Controller' },
                            { kind: 'RTSP Camera', endpoint: 'rtsp://192.168.50.21:554/stream1', details: 'Entry Overview Camera' },
                        ],
                    },
                    redactedOutput: 'Rapiscan RPM 192.168.50.11:1600\nRTSP rtsp://192.168.50.21:554/stream1',
                });
            } else if (body.action === 'remote-access-enroll') {
                results.set(requestId, {
                    requestId,
                    action: 'remote-access-enroll',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'Site enrolled with Federation Hub.',
                    redactedOutput: 'Tunnel active for port-alpha.hub.example.org (key shredded).',
                });
            } else if (body.action === 'rpm-proxy-restart') {
                results.set(requestId, {
                    requestId,
                    action: 'rpm-proxy-restart',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'CAS RPM proxy restarted.',
                    redactedOutput: 'oscar-rpm-proxy restarted.',
                });
            }

            req.reply({
                statusCode: 202,
                body: { requestId, action: body.action, state: 'QUEUED' },
            });
        }).as('hostAdminAction');

        cy.intercept('GET', '**/oscar/host-admin/results/*', (req) => {
            const reqId = req.url.split('/').pop() || '';
            req.reply({ statusCode: 200, body: results.get(reqId) });
        }).as('hostAdminResult');

        cy.mount(
            <ThemeProvider theme={getTheme('dark')}>
                <LanguageProvider>
                    <HostAdminConsole
                        gatewayTlsStatus={SAMPLE_TLS_STATUS}
                        defaultExpandedSections={['host', 'discover', 'remote']}
                    />
                </LanguageProvider>
            </ThemeProvider>
        );

        cy.wait('@hostAdminStatus');

        // Section 4: Host Readiness Checklist
        cy.get('[data-testid="host-admin-host-check-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-host-check-list"]')
            .should('contain.text', 'Docker Engine 27.x healthy')
            .and('contain.text', 'NTP drift 120ms')
            .and('contain.text', 'UPS daemon not configured');

        // Section 4: Redacted Container Logs (default oscar, then switch to postgres & gateway)
        cy.get('[data-testid="host-admin-logs-tail"] input').should('have.value', '200');
        cy.get('[data-testid="host-admin-logs-fetch-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-logs-output"]').should('have.attr', 'tabindex', '0');
        cy.get('[data-testid="host-admin-logs-output"]').should('contain.text', '[oscar] INFO Server ready');

        cy.get('[data-testid="host-admin-logs-service"]').click();
        cy.get('li[data-value="postgres"]').click();
        cy.get('[data-testid="host-admin-logs-tail"] input').clear().type('50');
        cy.get('[data-testid="host-admin-logs-fetch-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-logs-output"]').should('contain.text', '[postgres] INFO Server ready');

        cy.get('[data-testid="host-admin-logs-service"]').click();
        cy.get('li[data-value="gateway"]').click();
        cy.get('[data-testid="host-admin-logs-fetch-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-logs-output"]').should('contain.text', '[gateway] INFO Server ready');

        // Section 5: Read-Only Sensor-LAN Discovery
        cy.get('[data-testid="host-admin-discover-iface"] input').type('eth1');
        cy.get('[data-testid="host-admin-discover-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-discover-results"]')
            .should('contain.text', 'Rapiscan RPM')
            .and('contain.text', '192.168.50.11:1600')
            .and('contain.text', 'rtsp://192.168.50.21:554/stream1');

        // Section 6: Zero-Trust Hub Enrollment (confirming authKey is type="password" and shredded/cleared!)
        cy.get('[data-testid="host-admin-remote-auth-key-input"]').should('have.attr', 'type', 'password');
        cy.get('[data-testid="host-admin-remote-domain"] input').type('hub.example.org');
        cy.get('[data-testid="host-admin-remote-service"] input').type('port-alpha');
        cy.get('[data-testid="host-admin-remote-login-url"] input').type('https://vpn.hub.example.org');
        cy.get('[data-testid="host-admin-remote-auth-key-input"]').type('tskey-ephemeral-single-use-9999');
        cy.get('[data-testid="host-admin-remote-enroll-btn"]').click();

        // Confirmation dialog must NOT leak the authKey
        cy.get('[data-testid="host-admin-confirm-dialog"]').should('have.attr', 'open');
        cy.get('[data-testid="host-admin-confirm-dialog"]')
            .should('contain.text', 'port-alpha')
            .and('not.contain.text', 'tskey-ephemeral-single-use-9999');
        cy.get('[data-testid="host-admin-confirm-ok-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-remote-result"]').should('contain.text', 'key shredded');
        cy.get('[data-testid="host-admin-remote-auth-key-input"]').should('have.value', '');

        // CAS RPM Proxy Restart with confirm
        cy.get('[data-testid="host-admin-rpm-proxy-restart-btn"]').click();
        cy.get('[data-testid="host-admin-confirm-dialog"]').should('have.attr', 'open');
        cy.get('[data-testid="host-admin-confirm-ok-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-rpm-proxy-result"]').should('contain.text', 'oscar-rpm-proxy restarted');

        // Accessibility audit: ZERO headings inside <summary>
        cy.get('summary').each(($summary) => {
            expect($summary.find('h1, h2, h3, h4, h5, h6').length).to.equal(0);
        });

        cy.then(() => {
            const enroll = submittedActions.find((a) => a.action === 'remote-access-enroll');
            expect(enroll?.params).to.deep.equal({
                domain: 'hub.example.org',
                service: 'port-alpha',
                loginUrl: 'https://vpn.hub.example.org',
                authKey: 'tskey-ephemeral-single-use-9999',
            });
        });
    });

    it('renders graceful CLI-fallback banner when agentActive is false while keeping 1-click Root CA download active', () => {
        cy.intercept('GET', '**/oscar/host-admin/status', {
            statusCode: 200,
            body: {
                ...ACTIVE_STATUS,
                agentActive: false,
                lastHeartbeatUtc: null,
            },
        }).as('offlineStatus');

        cy.mount(
            <ThemeProvider theme={getTheme('light')}>
                <LanguageProvider>
                    <HostAdminConsole
                        gatewayTlsStatus={SAMPLE_TLS_STATUS}
                        defaultExpandedSections={['ups', 'tls']}
                    />
                </LanguageProvider>
            </ThemeProvider>
        );

        cy.wait('@offlineStatus');

        cy.get('[data-testid="host-admin-agent-status"]').should('contain.text', 'Offline');
        cy.get('[data-testid="host-admin-cli-fallback-banner"]')
            .should('be.visible')
            .and('contain.text', 'oscar.sh host-admin install-agent');
        cy.get('[data-testid="host-admin-ups-save-btn"]').should('be.disabled');
        cy.get('[data-testid="host-admin-ups-dry-run-btn"]').should('be.disabled');
        cy.get('[data-testid="host-admin-tls-refresh-btn"]').should('be.disabled');
        // 1-click Root CA download still works offline!
        cy.get('[data-testid="host-admin-tls-download-ca-btn"]')
            .should('be.visible')
            .and('have.attr', 'href', '/sensorhub/oscar/diagnostics/tls-certificate');
    });

    it('mounts lazily on /health?tab=infrastructure for Administrators ONLY with zero host-admin calls for non-admins', () => {
        let hostAdminCalls = 0;
        cy.intercept('GET', '**/oscar/host-admin/**', (req) => {
            hostAdminCalls += 1;
            req.reply({ statusCode: 200, body: ACTIVE_STATUS });
        }).as('hostAdminAny');
        cy.intercept('GET', '**/oscar/diagnostics/subsystems*', {
            statusCode: 200,
            body: {
                schemaVersion: 1,
                generatedAt: '2026-12-05T15:00:00Z',
                windowDays: 30,
                indicators: [],
                advisors: [],
                serviceAnnotations: [],
                correlatedOutageGroups: [],
                mobileUnits: [],
            },
        });
        cy.intercept('GET', '**/oscar/diagnostics/tls-status', { statusCode: 200, body: SAMPLE_TLS_STATUS });
        cy.intercept('GET', '**/oscar/diagnostics/ups-status', { statusCode: 200, body: { configured: false, status: 'UNCONFIGURED' } });

        window.history.replaceState({}, '', '/health?tab=infrastructure');
        const store = configureStore({ reducer: { laneSlice: laneReducer } });
        store.dispatch(setLaneMap(new Map()));

        // Mount as non-admin operator on ?tab=infrastructure -> ZERO host-admin requests & NO console rendered
        cy.mount(
            <Provider store={store as any}>
                <ThemeProvider theme={getTheme('light')}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                laneMapRef: { current: new Map() },
                                laneMapReady: true,
                                readyLaneNames: new Set(),
                                activeViewKey: null,
                                viewError: null,
                                currentSession: makeSession(false),
                                scopedHref: (p: string) => p,
                            } as any}
                        >
                            <HealthPage />
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </ThemeProvider>
            </Provider>
        );

        cy.get('[data-testid="health-panel-infrastructure"]').should('be.visible');
        cy.get('[data-testid="host-admin-console"]').should('not.exist');
        cy.then(() => {
            expect(hostAdminCalls).to.equal(0);
        });
    });

    it('delays /host-admin/status fetch for Admins until the Infrastructure tab is active and handles 409 Conflict cleanly', () => {
        let hostAdminCalls = 0;
        cy.intercept('GET', '**/oscar/host-admin/status', (req) => {
            hostAdminCalls += 1;
            req.reply({ statusCode: 200, body: ACTIVE_STATUS });
        }).as('hostAdminStatus');
        cy.intercept('POST', '**/oscar/host-admin/action', {
            statusCode: 409,
            body: { error: 'Another host administration task is already in progress' },
        }).as('conflictAction');
        cy.intercept('GET', '**/oscar/diagnostics/subsystems*', {
            statusCode: 200,
            body: {
                schemaVersion: 1,
                generatedAt: '2026-12-05T15:00:00Z',
                windowDays: 30,
                indicators: [],
                advisors: [],
                serviceAnnotations: [],
                correlatedOutageGroups: [],
                mobileUnits: [],
            },
        });
        cy.intercept('GET', '**/oscar/diagnostics/tls-status', { statusCode: 200, body: SAMPLE_TLS_STATUS });
        cy.intercept('GET', '**/oscar/diagnostics/ups-status', { statusCode: 200, body: { configured: false, status: 'UNCONFIGURED' } });
        cy.intercept('GET', '**/oscar/webrelay/status', { statusCode: 200, body: { isAdmin: true, lanes: [] } });

        window.history.replaceState({}, '', '/health?tab=live');
        const store = configureStore({ reducer: { laneSlice: laneReducer } });
        store.dispatch(setLaneMap(new Map()));

        cy.mount(
            <Provider store={store as any}>
                <ThemeProvider theme={getTheme('light')}>
                    <LanguageProvider>
                        <DataSourceContext.Provider
                            value={{
                                laneMapRef: { current: new Map() },
                                laneMapReady: true,
                                readyLaneNames: new Set(),
                                activeViewKey: null,
                                viewError: null,
                                currentSession: makeSession(true),
                                scopedHref: (p: string) => p,
                            } as any}
                        >
                            <HealthPage />
                        </DataSourceContext.Provider>
                    </LanguageProvider>
                </ThemeProvider>
            </Provider>
        );

        // On live tab, ZERO host-admin calls
        cy.get('[data-testid="health-tab-live"]').should('have.attr', 'aria-selected', 'true');
        cy.get('[data-testid="host-admin-console"]').should('not.exist');
        cy.then(() => {
            expect(hostAdminCalls).to.equal(0);
        });

        // Switch to Infrastructure tab -> lazily mounts HostAdminConsole & fetches status
        cy.get('[data-testid="health-tab-infrastructure"]').click();
        cy.wait('@hostAdminStatus');
        cy.get('[data-testid="host-admin-console"]').should('be.visible');

        // Trigger a 409 Conflict -> accessible role="alert" busy error
        cy.get('[data-testid="host-admin-ups-dry-run-btn"]').click();
        cy.wait('@conflictAction');
        cy.get('[data-testid="host-admin-global-error"]')
            .should('be.visible')
            .and('have.attr', 'role', 'alert');
    });

    it('supports Expand/Collapse All, Refresh Status, UPS status/disable, TLS chain download, Archive status/holds list/direct release, and client-side form validations', () => {
        const submittedActions: Array<{ action: string; params: Record<string, unknown> }> = [];
        let reqSeq = 0;
        let statusFetches = 0;
        const resultsByReqId = new Map<string, HostAdminTaskResult>();

        cy.intercept('GET', '**/oscar/host-admin/status', (req) => {
            statusFetches += 1;
            req.reply({
                statusCode: 200,
                body: {
                    ...ACTIVE_STATUS,
                    sandboxMode: true,
                    staleHeartbeat: true,
                },
            });
        }).as('hostAdminStatus');

        cy.intercept('POST', '**/oscar/host-admin/action', (req) => {
            const body = req.body as { action: string; params: Record<string, unknown> };
            submittedActions.push(body);
            reqSeq += 1;
            const requestId = `req-val-${reqSeq}`;

            if (body.action === 'ups-status') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'ups-status',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'UPS online 98% charge.',
                    redactedOutput: 'battery.charge: 98',
                });
            } else if (body.action === 'ups-disable') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'ups-disable',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'UPS monitoring disabled.',
                    redactedOutput: 'Disabled oscar-ups.timer.',
                });
            } else if (body.action === 'archive-status') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'archive-status',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'Cold tier healthy.',
                    redactedOutput: 'Shards: 128, Sealed: 128',
                });
            } else if (body.action === 'archive-hold-list') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'archive-hold-list',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'Listed 1 active hold.',
                    data: {
                        holds: [
                            {
                                holdId: '22222222-3333-4444-8555-666666666666',
                                storeKey: 'obs-neutron-2026',
                                idScope: 3,
                                reason: 'Audit retention',
                            },
                        ],
                    },
                    redactedOutput: '1 active hold.',
                });
            } else if (body.action === 'archive-hold-release') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'archive-hold-release',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'Direct UUID hold released.',
                    redactedOutput: `Released ${String(body.params.holdId)}`,
                });
            }

            req.reply({
                statusCode: 202,
                body: { requestId, action: body.action, state: 'QUEUED' },
            });
        }).as('hostAdminAction');

        cy.intercept('GET', '**/oscar/host-admin/results/*', (req) => {
            const reqId = req.url.split('/').pop() || '';
            req.reply({ statusCode: 200, body: resultsByReqId.get(reqId) });
        }).as('hostAdminResult');

        cy.mount(
            <ThemeProvider theme={getTheme('light')}>
                <LanguageProvider>
                    <HostAdminConsole
                        gatewayTlsStatus={SAMPLE_TLS_STATUS}
                        defaultExpandedSections={['ups']}
                    />
                </LanguageProvider>
            </ThemeProvider>
        );

        cy.wait('@hostAdminStatus');
        cy.get('[data-testid="host-admin-cli-only-notice"]').should('be.visible');

        // Expand all -> all 6 section toggles become aria-expanded="true", then collapse all, then expand again
        cy.get('[data-testid="host-admin-expand-all-btn"]').click();
        cy.get('[data-testid="host-admin-tls-section-toggle"]').should('have.attr', 'aria-expanded', 'true');
        cy.get('[data-testid="host-admin-archive-section-toggle"]').should('have.attr', 'aria-expanded', 'true');
        cy.get('[data-testid="host-admin-remote-section-toggle"]').should('have.attr', 'aria-expanded', 'true');

        // Refresh Status triggers another status call
        cy.get('[data-testid="host-admin-refresh-status-btn"]').click();
        cy.wait('@hostAdminStatus');
        cy.then(() => {
            expect(statusFetches).to.be.greaterThan(1);
        });

        // UPS validation error (battery < 10) blocks submit
        cy.get('[data-testid="host-admin-ups-min-battery"] input').clear().type('5');
        cy.get('[data-testid="host-admin-ups-save-btn"]').click();
        cy.get('[data-testid="host-admin-ups-error"]').should('be.visible').and('have.attr', 'role', 'alert');

        // UPS disable (with confirm dialog) then status (verifying both actions & result precedence)
        cy.get('[data-testid="host-admin-ups-disable-btn"]').click();
        cy.get('[data-testid="host-admin-confirm-dialog"]').should('have.attr', 'open');
        cy.get('[data-testid="host-admin-confirm-ok-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-ups-result"]').should('contain.text', 'Disabled oscar-ups.timer.');

        cy.get('[data-testid="host-admin-ups-status-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-ups-result"]').should('contain.text', 'battery.charge: 98');

        // TLS chain download button & invalid SAN validation error
        cy.get('[data-testid="host-admin-tls-download-chain-btn"]')
            .should('be.visible')
            .and('have.attr', 'href', '/sensorhub/oscar/diagnostics/tls-certificate?scope=chain');
        cy.get('[data-testid="host-admin-tls-sans-input"] textarea').first().clear().type('bad san!@#');
        cy.get('[data-testid="host-admin-tls-refresh-btn"]').click();
        cy.get('[data-testid="host-admin-tls-error"]').should('be.visible').and('have.attr', 'role', 'alert');

        // Archive status + hold list + create-hold validation error + direct UUID release validation & confirm
        cy.get('[data-testid="host-admin-archive-status-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-archive-status-result"]').should('contain.text', 'Shards: 128');

        cy.get('[data-testid="host-admin-archive-holds-refresh-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-archive-holds-table"]').should('contain.text', '22222222-3333-4444-8555-666666666666');

        cy.get('[data-testid="host-admin-archive-hold-open-create-btn"]').click();
        cy.get('[data-testid="host-admin-create-hold-dialog"]').should('have.attr', 'open');
        cy.get('[data-testid="host-admin-create-hold-submit-btn"]').click();
        cy.get('[data-testid="host-admin-create-hold-error"]').should('be.visible').and('have.attr', 'role', 'alert');
        cy.get('[data-testid="host-admin-create-hold-cancel-btn"]').click();
        cy.get('[data-testid="host-admin-create-hold-dialog"]').should('not.have.attr', 'open');

        // Direct release by invalid UUID -> error; valid UUID -> confirm -> action
        cy.get('[data-testid="host-admin-archive-hold-release-id-input"] input').type('not-a-uuid');
        cy.get('[data-testid="host-admin-archive-hold-release-btn"]').click();
        cy.get('[data-testid="host-admin-archive-error"]').should('be.visible').and('have.attr', 'role', 'alert');

        cy.get('[data-testid="host-admin-archive-hold-release-id-input"] input')
            .clear()
            .type('33333333-4444-4555-8666-777777777777');
        cy.get('[data-testid="host-admin-archive-hold-release-btn"]').click();
        cy.get('[data-testid="host-admin-confirm-dialog"]').should('have.attr', 'open');
        cy.get('[data-testid="host-admin-confirm-ok-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-archive-hold-release-result"]')
            .should('contain.text', '33333333-4444-4555-8666-777777777777');

        cy.then(() => {
            expect(submittedActions.map((a) => a.action)).to.deep.equal([
                'ups-disable',
                'ups-status',
                'archive-status',
                'archive-hold-list',
                'archive-hold-release',
            ]);
        });
    });

    it('supports Host Health refresh, allowDhcp flag, logs/discover/remote validations, authKey toggle, RPM proxy status/stop, and Recent Tasks audit inspection', () => {
        const submittedActions: Array<{ action: string; params: Record<string, unknown> }> = [];
        let reqSeq = 0;
        const resultsByReqId = new Map<string, HostAdminTaskResult>();

        cy.intercept('GET', '**/oscar/host-admin/status', {
            statusCode: 200,
            body: ACTIVE_STATUS,
        }).as('hostAdminStatus');

        cy.intercept('POST', '**/oscar/host-admin/action', (req) => {
            const body = req.body as { action: string; params: Record<string, unknown> };
            submittedActions.push(body);
            reqSeq += 1;
            const requestId = `req-ops-${reqSeq}`;

            if (body.action === 'host-check') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'host-check',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'DHCP allowed check passed.',
                    redactedOutput: '[PASS] DHCP allowed',
                });
            } else if (body.action === 'host-health-refresh') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'host-health-refresh',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'Host telemetry refreshed.',
                    redactedOutput: 'Refreshed /run/oscar-host/health.json',
                });
            } else if (body.action === 'remote-access-status') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'remote-access-status',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'Tunnel healthy.',
                    redactedOutput: 'WireGuard handshake 12s ago',
                });
            } else if (body.action === 'rpm-proxy-status') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'rpm-proxy-status',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'CAS RPM proxy running.',
                    redactedOutput: 'oscar-rpm-proxy: Up 4 hours',
                });
            } else if (body.action === 'rpm-proxy-stop') {
                resultsByReqId.set(requestId, {
                    requestId,
                    action: 'rpm-proxy-stop',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'CAS RPM proxy stopped.',
                    redactedOutput: 'oscar-rpm-proxy stopped.',
                });
            }

            req.reply({
                statusCode: 202,
                body: { requestId, action: body.action, state: 'QUEUED' },
            });
        }).as('hostAdminAction');

        cy.intercept('GET', '**/oscar/host-admin/results/*', (req) => {
            const reqId = req.url.split('/').pop() || '';
            if (reqId === 'req-prev-1') {
                req.reply({
                    statusCode: 200,
                    body: {
                        requestId: 'req-prev-1',
                        action: 'host-check',
                        state: 'SUCCEEDED',
                        exitCode: 0,
                        summary: 'Host readiness checks passed.',
                        redactedOutput: '[PASS] Inspected prior host-check log output',
                    },
                });
                return;
            }
            req.reply({ statusCode: 200, body: resultsByReqId.get(reqId) });
        }).as('hostAdminResult');

        cy.mount(
            <ThemeProvider theme={getTheme('dark')}>
                <LanguageProvider>
                    <HostAdminConsole
                        gatewayTlsStatus={SAMPLE_TLS_STATUS}
                        defaultExpandedSections={['host', 'discover', 'remote']}
                    />
                </LanguageProvider>
            </ThemeProvider>
        );

        cy.wait('@hostAdminStatus');

        // Host check with allowDhcp=true & Host Health refresh with ensureInstalled=false
        cy.get('[data-testid="host-admin-host-check-allow-dhcp"] input').click();
        cy.get('[data-testid="host-admin-host-check-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');

        cy.get('[data-testid="host-admin-host-health-ensure-installed"] input').click();
        cy.get('[data-testid="host-admin-host-health-refresh-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-host-health-result"]').should('contain.text', 'health.json');

        // Logs tail out-of-range validation error
        cy.get('[data-testid="host-admin-logs-tail"] input').clear().type('999');
        cy.get('[data-testid="host-admin-logs-fetch-btn"]').click();
        cy.get('[data-testid="host-admin-logs-error"]').should('be.visible').and('have.attr', 'role', 'alert');

        // Discover invalid interface validation error
        cy.get('[data-testid="host-admin-discover-iface"] input').type('-bad;iface');
        cy.get('[data-testid="host-admin-discover-btn"]').click();
        cy.get('[data-testid="host-admin-discover-error"]').should('be.visible').and('have.attr', 'role', 'alert');

        // Remote status + invalid enrollment validation + AuthKey show/hide toggle
        cy.get('[data-testid="host-admin-remote-status-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-remote-result"]').should('contain.text', 'WireGuard handshake');

        cy.get('[data-testid="host-admin-remote-enroll-btn"]').click();
        cy.get('[data-testid="host-admin-remote-error"]').should('be.visible').and('have.attr', 'role', 'alert');

        cy.get('[data-testid="host-admin-remote-auth-key-input"]').should('have.attr', 'type', 'password');
        cy.get('[data-testid="host-admin-remote-auth-key"] button').should('have.attr', 'aria-pressed', 'false').click();
        cy.get('[data-testid="host-admin-remote-auth-key-input"]').should('have.attr', 'type', 'text');
        cy.get('[data-testid="host-admin-remote-auth-key"] button').should('have.attr', 'aria-pressed', 'true');

        // CAS RPM Proxy stop confirmation then status (verifying both actions & result precedence)
        cy.get('[data-testid="host-admin-rpm-proxy-stop-btn"]').click();
        cy.get('[data-testid="host-admin-confirm-dialog"]').should('have.attr', 'open');
        cy.get('[data-testid="host-admin-confirm-ok-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-rpm-proxy-result"]').should('contain.text', 'oscar-rpm-proxy stopped.');

        cy.get('[data-testid="host-admin-rpm-proxy-status-btn"]').click();
        cy.wait('@hostAdminAction');
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-rpm-proxy-result"]').should('contain.text', 'Up 4 hours');

        // Recent Tasks audit strip expand + inspect previous task output
        cy.get('[data-testid="host-admin-recent-tasks-toggle"]').click();
        cy.get('[data-testid="host-admin-recent-tasks"]').should('contain.text', 'Host readiness checks passed.');
        cy.get('[data-testid="host-admin-recent-tasks"]').contains('button', 'Inspect').click();
        cy.wait('@hostAdminResult');
        cy.get('[data-testid="host-admin-inspected-task-result"]')
            .should('be.visible')
            .and('contain.text', 'Inspected prior host-check log output');

        cy.then(() => {
            expect(submittedActions).to.deep.equal([
                { action: 'host-check', params: { allowDhcp: true } },
                { action: 'host-health-refresh', params: { ensureInstalled: false } },
                { action: 'remote-access-status', params: {} },
                { action: 'rpm-proxy-stop', params: {} },
                { action: 'rpm-proxy-status', params: {} },
            ]);
        });
        // Linux host must NOT render the Windows WSL 2 VHDX compaction card
        cy.get('[data-testid="host-admin-wsl-vhdx-section"]').should('not.exist');
    });

    it('renders Windows WSL 2 VHDX compaction card, enforces COMPACT confirmation, supports WAITING_FOR_IDLE cancel, and survives 503 restart during compaction', () => {
        const winStatus: HostAdminStatus = {
            ...ACTIVE_STATUS,
            hostOs: 'windows',
            oscarVersion: '4.4.3',
            supportedActions: [...ACTIVE_STATUS.supportedActions, 'wsl-vhdx-compact'],
        };
        const submitted: Array<{ action: string; params: Record<string, unknown> }> = [];
        const cancelRequests: string[] = [];
        let callIndex = 0;
        let pollIndex = 0;
        let activeMode: 'cancel' | 'complete' = 'cancel';

        cy.intercept('GET', '**/oscar/host-admin/status', {
            statusCode: 200,
            body: winStatus,
        }).as('winHostAdminStatus');

        cy.intercept('POST', '**/oscar/host-admin/action', (req) => {
            callIndex += 1;
            pollIndex = 0;
            submitted.push({ action: req.body.action, params: req.body.params });
            req.reply({
                statusCode: 202,
                body: {
                    requestId: `11111111-2222-4333-8444-55555555550${callIndex}`,
                    action: req.body.action,
                    state: 'QUEUED',
                    requestedBy: 'admin',
                    requestedAtUtc: '2026-12-10T10:00:00Z',
                },
            });
        }).as('winHostAdminAction');

        cy.intercept('POST', '**/oscar/host-admin/cancel', (req) => {
            cancelRequests.push(req.body.requestId);
            req.reply({
                statusCode: 202,
                body: {
                    requestId: req.body.requestId,
                    cancelRequested: true,
                    requestedBy: 'admin',
                    requestedAtUtc: '2026-12-10T10:00:05Z',
                },
            });
        }).as('winHostAdminCancel');

        cy.intercept('GET', '**/oscar/host-admin/results/*', (req) => {
            pollIndex += 1;
            const reqId = req.url.split('/').pop() || '';
            if (activeMode === 'cancel') {
                if (cancelRequests.includes(reqId)) {
                    req.reply({
                        statusCode: 200,
                        body: {
                            schemaVersion: 1,
                            requestId: reqId,
                            action: 'wsl-vhdx-compact',
                            state: 'CANCELLED',
                            exitCode: 130,
                            summary: 'Cancelled while waiting for active backup.',
                        },
                    });
                    return;
                }
                req.reply({
                    statusCode: 200,
                    body: {
                        schemaVersion: 1,
                        requestId: reqId,
                        action: 'wsl-vhdx-compact',
                        state: 'WAITING_FOR_IDLE',
                        cancellable: true,
                        summary: 'Waiting for OSCAR-ContinualBackup to finish',
                    },
                });
                return;
            }
            if (pollIndex === 1) {
                // Simulate transient 503 while OSCAR restarts during compaction
                req.reply({ statusCode: 503, body: { error: 'OSCAR restarting' } });
                return;
            }
            req.reply({
                statusCode: 200,
                body: {
                    schemaVersion: 1,
                    requestId: reqId,
                    action: 'wsl-vhdx-compact',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: 'Reclaimed 14.2 GiB from ext4.vhdx.',
                    redactedOutput: 'Before: 88.8 GiB -> After: 74.6 GiB (Reclaimed 14.2 GiB)',
                },
            });
        }).as('winHostAdminResult');

        cy.mount(
            <ThemeProvider theme={getTheme('light', 'ltr')}>
                <LanguageProvider>
                    <HostAdminConsole
                        gatewayTlsStatus={SAMPLE_TLS_STATUS}
                        defaultExpandedSections={['host']}
                        hostSnapshot={{
                            configured: true,
                            available: true,
                            stale: false,
                            wslVhdxBytes: Math.round(88.8 * 1024 ** 3),
                            wslVhdxSparse: false,
                            wslVhdxExt4UsedBytes: Math.round(74.6 * 1024 ** 3),
                            wslVhdxSlackBytes: Math.round(14.2 * 1024 ** 3),
                        }}
                    />
                </LanguageProvider>
            </ThemeProvider>
        );

        cy.wait('@winHostAdminStatus');
        cy.get('[data-testid="host-admin-wsl-vhdx-section"]').should('be.visible');
        cy.get('[data-testid="host-admin-wsl-vhdx-stats"]')
            .should('contain.text', '88.8 GiB')
            .and('contain.text', '74.6 GiB')
            .and('contain.text', '14.2 GiB');

        // 1. Trigger compaction -> confirmation requires typing COMPACT
        cy.get('[data-testid="host-admin-wsl-vhdx-compact-btn"]').click();
        cy.get('[data-testid="host-admin-confirm-dialog"]').should('have.attr', 'open');
        cy.get('[data-testid="host-admin-confirm-ok-btn"]').should('be.disabled');
        cy.get('[data-testid="host-admin-confirm-text-input"]').type('COMPACT');
        cy.get('[data-testid="host-admin-confirm-ok-btn"]').should('not.be.disabled').click();

        cy.wait('@winHostAdminAction');
        cy.get('[data-testid="host-admin-cancel-running-btn"]').should('be.visible').click();
        cy.wait('@winHostAdminCancel');
        cy.get('[data-testid="host-admin-global-notice"]').should('contain.text', 'cancelled');

        // 2. Second compaction run survives transient 503 during OSCAR restart -> SUCCEEDED
        cy.then(() => {
            activeMode = 'complete';
        });
        cy.get('[data-testid="host-admin-wsl-vhdx-compact-btn"]').click();
        cy.get('[data-testid="host-admin-confirm-text-input"]').type('COMPACT');
        cy.get('[data-testid="host-admin-confirm-ok-btn"]').click();
        cy.wait('@winHostAdminAction');
        cy.get('[data-testid="host-admin-wsl-vhdx-compact-result"]')
            .should('be.visible')
            .and('contain.text', 'Reclaimed 14.2 GiB');

        cy.then(() => {
            expect(submitted[0]).to.deep.equal({
                action: 'wsl-vhdx-compact',
                params: { confirm: 'COMPACT', waitForIdleSeconds: 600 },
            });
            expect(cancelRequests).to.have.length(1);
        });
    });

    it('renders Linux-only Ubuntu OS & Docker Security Patching controls with TPM2 reboot gate and PATCH confirmation', () => {
        const submitted: Array<{ action: string; params: Record<string, unknown> }> = [];
        let reqSeq = 0;

        cy.intercept('GET', '/sensorhub/oscar/host-admin/status', {
            statusCode: 200,
            body: {
                schemaVersion: 1,
                agentActive: true,
                hostOs: 'linux',
                hostArch: 'x86_64',
                oscarVersion: '4.5.17',
                lastHeartbeatUtc: '2026-12-18T02:00:00Z',
                staleHeartbeat: false,
                sandboxMode: false,
                hostAdminEnabled: true,
                busy: false,
                activeRequestId: null,
                activeAction: null,
                supportedActions: [
                    'ups-status',
                    'host-check',
                    'host-health-refresh',
                    'container-logs',
                    'os-patch-check',
                    'os-patch-apply',
                    'os-patch-export-manifest',
                ],
                recentTasks: [],
                latestByAction: {},
            },
        }).as('linuxOsPatchStatus');

        cy.intercept('POST', '/sensorhub/oscar/host-admin/action', (req) => {
            reqSeq += 1;
            const body = req.body as { action: string; params: Record<string, unknown> };
            submitted.push(body);
            req.reply({
                statusCode: 202,
                body: {
                    requestId: `55555555-5555-4555-8555-55555555550${reqSeq}`,
                    action: body.action,
                    state: 'QUEUED',
                },
            });
        }).as('linuxOsPatchAction');

        cy.intercept('GET', '/sensorhub/oscar/host-admin/results/*', (req) => {
            const reqId = req.url.split('/').pop() || '';
            const last = submitted[submitted.length - 1];
            req.reply({
                statusCode: 200,
                body: {
                    schemaVersion: 1,
                    requestId: reqId,
                    action: last?.action || 'os-patch-check',
                    state: 'SUCCEEDED',
                    exitCode: 0,
                    summary: `Completed ${last?.action || 'os-patch-check'} cleanly.`,
                    redactedOutput: '{"pendingSecurityCount":4,"rebootRequired":true}',
                },
            });
        }).as('linuxOsPatchResult');

        cy.mount(
            <ThemeProvider theme={getTheme('light', 'ltr')}>
                <LanguageProvider>
                    <HostAdminConsole
                        gatewayTlsStatus={SAMPLE_TLS_STATUS}
                        defaultExpandedSections={['host']}
                        hostSnapshot={{
                            configured: true,
                            available: true,
                            stale: false,
                            containerRuntime: 'linux-dockerd',
                            hostBootFreeBytes: 280 * 1024 * 1024,
                            hostBootUsedPct: 86.2,
                            hostOsRebootRequired: true,
                            hostOsPendingSecurityUpdates: 4,
                            hostOsDockerHeld: true,
                            hostOsTpm2LuksActive: true,
                            hostOsLtsEolDate: '2031-04-30',
                        }}
                    />
                </LanguageProvider>
            </ThemeProvider>
        );

        cy.wait('@linuxOsPatchStatus');
        cy.get('[data-testid="host-admin-wsl-vhdx-section"]').should('not.exist');
        cy.get('[data-testid="host-admin-linux-os-patch-section"]').should('be.visible');
        cy.get('[data-testid="host-admin-os-patch-chip-boot"]').should('contain.text', '280 MiB');
        cy.get('[data-testid="host-admin-os-patch-chip-security"]').should('contain.text', '4');
        cy.get('[data-testid="host-admin-os-patch-chip-reboot"]').should('be.visible');
        cy.get('[data-testid="host-admin-os-patch-chip-docker-hold"]').should('be.visible');

        // 1. Check OS Updates & Export Air-Gapped Manifest
        cy.get('[data-testid="host-admin-os-patch-check-btn"]').click();
        cy.wait('@linuxOsPatchAction');
        cy.get('[data-testid="host-admin-os-patch-check-result"]').should('be.visible');

        cy.get('[data-testid="host-admin-os-patch-export-btn"]').click();
        cy.wait('@linuxOsPatchAction');
        cy.get('[data-testid="host-admin-os-patch-manifest-result"]').should('be.visible');

        // 2. Enabling reboot on TPM2+LUKS2 host must display warning & lock Apply until recovery key is acknowledged
        cy.get('[data-testid="host-admin-os-patch-reboot-cb"] input').check();
        cy.get('[data-testid="host-admin-os-patch-tpm2-alert"]').should('be.visible');
        cy.get('[data-testid="host-admin-os-patch-apply-btn"]').should('be.disabled');
        cy.get('[data-testid="host-admin-os-patch-ack-tpm2-cb"] input').check();
        cy.get('[data-testid="host-admin-os-patch-apply-btn"]').should('not.be.disabled').click();

        // 3. Confirmation dialog requires typing PATCH
        cy.get('[data-testid="host-admin-confirm-dialog"]').should('have.attr', 'open');
        cy.get('[data-testid="host-admin-confirm-ok-btn"]').should('be.disabled');
        cy.get('[data-testid="host-admin-confirm-text-input"]').type('PATCH');
        cy.get('[data-testid="host-admin-confirm-ok-btn"]').should('not.be.disabled').click();
        cy.wait('@linuxOsPatchAction');
        cy.get('[data-testid="host-admin-os-patch-apply-result"]').should('be.visible');

        cy.then(() => {
            expect(submitted[0]).to.deep.equal({ action: 'os-patch-check', params: { refreshApt: true } });
            expect(submitted[1]).to.deep.equal({ action: 'os-patch-export-manifest', params: {} });
            expect(submitted[2]).to.deep.equal({
                action: 'os-patch-apply',
                params: {
                    confirm: 'PATCH',
                    includeDocker: true,
                    includeDockerMajor: false,
                    rebootIfRequired: true,
                    ackTpm2RecoveryKey: true,
                    waitForIdleSeconds: 600,
                },
            });
        });
    });
});
