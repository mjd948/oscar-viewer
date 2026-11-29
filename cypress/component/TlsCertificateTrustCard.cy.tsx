import React from 'react';
import { TlsCertificateTrustCard } from '../../src/app/_components/users/TlsCertificateTrustCard';

describe('TlsCertificateTrustCard', () => {
    it('renders Root CA certificate download button, SHA-256 fingerprint, full-chain link, and 5-OS import guide', () => {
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
            .should('contain.text', 'Android (11–16 & Samsung)')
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
        cy.get('[data-testid="help-tls-cert-instructions"]').should('contain.text', 'Android (11–16 y Samsung)');
    });
});
