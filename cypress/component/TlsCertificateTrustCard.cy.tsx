import React from 'react';
import { TlsCertificateTrustCard } from '../../src/app/_components/users/TlsCertificateTrustCard';
import { OnboardingPackDialog } from '../../src/app/_components/users/OnboardingInviteDialogs';
import {
    buildInviteMailtoUrl,
    buildStartupTextMessage,
    buildTrainingSandboxVideoUrl,
    EnrolledInviteCard,
} from '../../src/lib/data/oscar/AuthSessionApi';

describe('TlsCertificateTrustCard & Onboarding Email / Sandbox Video Invite', () => {
    it('renders Root CA certificate download button, SHA-256 fingerprint, full-chain link, and Android 11–17 Force stop guide', () => {
        cy.intercept('GET', '/sensorhub/oscar/diagnostics/tls-status', {
            statusCode: 200,
            body: {
                available: true,
                status: 'OK',
                daysRemaining: 800,
                subject: 'CN=oscar.local',
                issuer: 'CN=OSCAR Site Root CA',
                selfSigned: false,
                downloadAvailable: true,
                trustCertificateIsCa: true,
                trustCertificateSubject: 'CN=OSCAR Site Root CA',
                trustCertificateSha256: 'AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99',
                chainLength: 2,
            },
        }).as('tlsStatus');

        cy.mount(<TlsCertificateTrustCard locale="en" testIdPrefix="passkey-tls-cert" />);
        cy.wait('@tlsStatus');

        cy.get('[data-testid="passkey-tls-cert-type-chip"]').should('contain.text', 'Root CA (CA:TRUE)');
        cy.get('[data-testid="passkey-tls-cert-download-btn"]')
            .should('have.attr', 'href', '/sensorhub/oscar/diagnostics/tls-certificate')
            .and('have.attr', 'download', 'oscar-ca-certificate.crt');
        cy.get('[data-testid="passkey-tls-cert-download-chain-btn"]')
            .should('have.attr', 'href', '/sensorhub/oscar/diagnostics/tls-certificate?scope=chain');
        cy.get('[data-testid="passkey-tls-cert-fingerprint"]').should('contain.text', 'AA:BB:CC:DD');
        cy.get('[data-testid="passkey-tls-cert-mobile-ca-note"]').should('not.exist');

        cy.get('[data-testid="passkey-tls-cert-instructions"] summary').click();
        cy.get('[data-testid="passkey-tls-cert-instructions"]')
            .should('contain.text', 'Android (11–17 / Pixel & Samsung)')
            .and('contain.text', 'Settings → Apps → Chrome → Force stop')
            .and('contain.text', 'iOS / iPadOS')
            .and('contain.text', 'Windows 11 / 10')
            .and('contain.text', 'macOS')
            .and('contain.text', 'Linux / Ubuntu');
    });

    it('surfaces mobile CA guidance when only a self-signed server certificate is present and localizes across es/fr/el', () => {
        cy.intercept('GET', '/sensorhub/oscar/diagnostics/tls-status', {
            statusCode: 200,
            body: {
                available: true,
                status: 'OK',
                daysRemaining: 3600,
                subject: 'CN=oscar.local',
                issuer: 'CN=oscar.local',
                selfSigned: true,
                downloadAvailable: true,
                trustCertificateIsCa: false,
                trustCertificateSubject: 'CN=oscar.local',
                trustCertificateSha256: '11:22:33:44',
                chainLength: 1,
            },
        }).as('tlsSelfSigned');

        cy.mount(<TlsCertificateTrustCard locale="es" defaultExpanded testIdPrefix="help-tls-cert" />);
        cy.wait('@tlsSelfSigned');

        cy.get('[data-testid="help-tls-cert-download-btn"]')
            .should('have.attr', 'download', 'oscar-https-certificate.crt')
            .and('contain.text', 'Descargar Certificado HTTPS');
        cy.get('[data-testid="help-tls-cert-download-chain-btn"]').should('not.exist');
        cy.get('[data-testid="help-tls-cert-mobile-ca-note"]').should('be.visible').and('contain.text', 'CA:TRUE');
        cy.get('[data-testid="help-tls-cert-instructions"]')
            .should('contain.text', 'Android (11–17 / Pixel y Samsung)')
            .and('contain.text', 'Forzar detención');
    });

    it('renders 2-step Passkey + Training Sandbox video link and 1-click Email Invite mailto button in OnboardingPackDialog', () => {
        const card: EnrolledInviteCard = {
            user: {
                username: 'training.reviewer',
                displayName: 'Training Reviewer',
                role: 'operator',
                roles: ['operator'],
                enabled: true,
                mustChangePassword: false,
                allowedViews: [],
                authSource: 'local',
                passkeyCount: 0,
                activeSessions: 0,
                createdAt: Date.now(),
                lastLoginAt: 0,
            },
            createdNew: true,
            inviteToken: 'tok-abc-123',
            inviteExpiresAt: Date.now() + 7 * 86400 * 1000,
        };

        const origin = 'https://demo-site.example.org';
        const videoUrl = buildTrainingSandboxVideoUrl(origin);
        expect(videoUrl).to.equal('https://demo-site.example.org/video-guides/index.html#34-start-training-sandbox-and-academy');
        const msg = buildStartupTextMessage(card, origin, 'en');
        expect(msg).to.include('/login/enroll?token=tok-abc-123');
        expect(msg).to.include('#34-start-training-sandbox-and-academy');
        const mailto = buildInviteMailtoUrl('reviewer@example.org', card, origin, 'en');
        expect(mailto).to.match(/^mailto:reviewer%40example\.org\?subject=/);

        cy.mount(
            <OnboardingPackDialog
                open
                cards={[card]}
                locale="en"
                baseOrigin={origin}
                onBaseOriginChange={() => {}}
                onCopiedNotice={() => {}}
                onClose={() => {}}
            />,
        );

        cy.get('[data-testid="startup-message-training.reviewer"]')
            .should('contain.text', 'Step 1')
            .and('contain.text', 'Step 2')
            .and('contain.text', '#34-start-training-sandbox-and-academy');

        cy.get('[data-testid="invite-email-input-training.reviewer"]').type('reviewer@example.org');
        cy.get('[data-testid="email-invite-btn-training.reviewer"]')
            .should('have.attr', 'href')
            .and('include', 'mailto:reviewer%40example.org')
            .and('include', '34-start-training-sandbox-and-academy');
        cy.get('[data-testid="copy-video-link-btn-training.reviewer"]').should('be.visible');
    });
});
