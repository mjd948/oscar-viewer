/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from 'react';
import { Box, CssBaseline, ThemeProvider } from '@mui/material';
import { LanguageProvider } from '../../src/app/contexts/LanguageContext';
import { getTheme } from '../../src/app/style/theme';
import { RtlCacheBoundary } from '../../src/app/style/RtlProvider';
import SopPlaybookPanel from '../../src/app/_components/sop/SopPlaybookPanel';
import type { ActiveSopResponse } from '../../src/lib/data/oscar/DefaultSopPack';
import { localizeSopPackForDisplay } from '../../src/lib/data/oscar/localizeSopPack';
import {
    getEnglishLocaleBundle,
    getLoadedLocaleBundle,
    preloadAllLocaleBundles,
} from '../../src/lib/i18n/localeLoader';
import { SUPPORTED_LOCALES, type LocaleDirection } from '../../src/lib/i18n/localeRegistry';

function buildBackendDefaultSopResponse(customActive = false): ActiveSopResponse {
    const enDefault = getEnglishLocaleBundle().admin.sopDefaultPack!;
    return {
        activeSource: customActive ? 'custom' : 'builtin',
        customActive,
        backendSupported: true,
        pack: {
            schema: 'org.oscar.sop-pack',
            version: 1,
            packId: 'default-standard-sop',
            organizationName: enDefault.organizationName,
            siteName: enDefault.siteName,
            revision: '1.0',
            effectiveDate: '2026-01-01',
            summary: enDefault.summary,
            contacts: [
                { ...enDefault.contacts.shiftSupervisor },
                { ...enDefault.contacts.secondaryInspection },
                { ...enDefault.contacts.maintenance },
                { ...enDefault.contacts.reachback },
            ],
            scenarios: (
                [
                    'neutron-snm',
                    'gamma-point-source',
                    'norm-and-extended',
                    'detector-fault-offline',
                    'ups-power-loss',
                    'hub-network-offline',
                ] as const
            ).map((id) => ({
                id,
                severity: id === 'neutron-snm' || id === 'ups-power-loss' ? 'critical' : 'high',
                title: enDefault.scenarios[id].title,
                summary: enDefault.scenarios[id].summary,
                trigger: enDefault.scenarios[id].trigger,
                steps: [...enDefault.scenarios[id].steps],
                doNot: [...enDefault.scenarios[id].doNot],
                recommendedCodes: id === 'neutron-snm' ? [1, 2, 5, 7] : [3, 4, 5],
                escalation: enDefault.scenarios[id].escalation,
            })),
            dispositionGuidance: (['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'] as const).map(
                (codeStr) => ({
                    code: Number(codeStr),
                    ...enDefault.dispositionGuidance[codeStr],
                }),
            ),
            trainingFlow: {
                autoHideDisabledFeatures: false,
                hiddenLabIds: [],
                promotedSpecialtyLabIds: [],
                siteNotesByLabId: {},
            },
            notes: enDefault.notes,
        },
    };
}

function mountSopPanel(
    sopResponse: ActiveSopResponse,
    lang: string,
    direction: LocaleDirection = lang === 'ar' || lang === 'ur' ? 'rtl' : 'ltr',
) {
    window.localStorage.setItem('language', lang);
    const theme = getTheme('dark', direction);
    cy.mount(
        <LanguageProvider directionOverride={direction}>
            <RtlCacheBoundary direction={direction}>
                <ThemeProvider theme={theme}>
                    <CssBaseline />
                    <Box sx={{ p: 2, backgroundColor: 'background.default' }}>
                        <SopPlaybookPanel sopResponse={sopResponse} testId="sop-i18n-test" />
                    </Box>
                </ThemeProvider>
            </RtlCacheBoundary>
        </LanguageProvider>,
    );
}

describe('Organization SOP 11-Language Localization & Custom Verbatim Preservation (#285)', () => {
    before(() => {
        cy.wrap(preloadAllLocaleBundles(), { timeout: 15_000 });
    });

    beforeEach(() => {
        window.localStorage.clear();
        window.localStorage.setItem('language', 'en');
    });

    afterEach(() => {
        document.documentElement.dir = 'ltr';
        document.documentElement.lang = 'en';
    });

    it('localizes all 6 default scenarios, 4 contacts, and 11 disposition guides across all 10 non-English languages', () => {
        const defaultSop = buildBackendDefaultSopResponse(false);
        const enPack = getEnglishLocaleBundle().admin.sopDefaultPack!;

        for (const locale of SUPPORTED_LOCALES) {
            if (locale === 'en') continue;
            const target = getLoadedLocaleBundle(locale).admin.sopDefaultPack;
            expect(target, `${locale} sopDefaultPack must exist`).to.exist;

            const localized = localizeSopPackForDisplay(defaultSop, locale, target, enPack);
            expect(localized.organizationName, `${locale} organizationName translated`).to.not.equal(
                enPack.organizationName,
            );
            expect(localized.contacts).to.have.length(4);
            expect(localized.contacts[0].role, `${locale} contact role translated`).to.not.equal(
                enPack.contacts.shiftSupervisor.role,
            );
            expect(localized.scenarios).to.have.length(6);
            localized.scenarios.forEach((sc) => {
                const enSc = enPack.scenarios[sc.id as keyof typeof enPack.scenarios];
                expect(sc.title, `${locale}/${sc.id} title translated`).to.not.equal(enSc.title);
                expect(sc.steps[0], `${locale}/${sc.id} step[0] translated`).to.not.equal(enSc.steps[0]);
                expect(sc.doNot[0], `${locale}/${sc.id} doNot[0] translated`).to.not.equal(enSc.doNot[0]);
            });
            expect(localized.dispositionGuidance).to.have.length(11);
            expect(localized.dispositionGuidance[0].canonicalGroup).to.equal('Real Alarm');
            expect(localized.dispositionGuidance[0].group, `${locale} disposition group translated`).to.not.equal(
                'Real Alarm',
            );
            expect(localized.dispositionGuidance[3].whenToUse, `${locale} code 4 translated`).to.not.equal(
                enPack.dispositionGuidance['4'].whenToUse,
            );
        }
    });

    it('renders localized Spanish default SOP in SopPlaybookPanel with translated Code chips and preserved semantic group colors', () => {
        const defaultSop = buildBackendDefaultSopResponse(false);
        mountSopPanel(defaultSop, 'es', 'ltr');

        cy.get('[data-testid="sop-i18n-test-org-name"]')
            .should('contain.text', 'POE estándar de pórticos de radiación')
            .and('not.contain.text', 'Standard Radiation Portal SOP');

        cy.get('[data-testid="sop-i18n-test-contacts"]')
            .should('contain.text', 'Supervisor de turno')
            .and('not.contain.text', 'Primary Gatehouse Radio');

        cy.get('[data-testid="sop-i18n-test-scenario-neutron-snm"]')
            .should('contain.text', 'Alarma de Neutrones')
            .and('contain.text', 'Código 1')
            .and('not.contain.text', 'Code 1');

        // Semantic group chip retains MUI error styling despite translated Spanish label
        cy.get('[data-testid="sop-i18n-test-disposition-table"]')
            .should('contain.text', 'Alarma real')
            .find('.MuiChip-colorError')
            .should('have.length.at.least', 2);
    });

    it('renders localized Arabic (ar) RTL default SOP cleanly with dir="rtl"', () => {
        const defaultSop = buildBackendDefaultSopResponse(false);
        mountSopPanel(defaultSop, 'ar', 'rtl');

        cy.document().its('documentElement.dir').should('equal', 'rtl');
        cy.get('[data-testid="sop-i18n-test-org-name"]')
            .invoke('text')
            .should('match', /[\u0600-\u06FF]/);
        cy.get('[data-testid="sop-i18n-test-scenario-neutron-snm"]')
            .should('contain.text', 'الرمز 1')
            .and('not.contain.text', 'Hold the vehicle immediately');
    });

    it('renders localized Urdu (ur) RTL default SOP cleanly with dir="rtl"', () => {
        const defaultSop = buildBackendDefaultSopResponse(false);
        mountSopPanel(defaultSop, 'ur', 'rtl');

        cy.document().its('documentElement.dir').should('equal', 'rtl');
        cy.get('[data-testid="sop-i18n-test-org-name"]')
            .invoke('text')
            .should('match', /[\u0600-\u06FF]/);
        cy.get('[data-testid="sop-i18n-test-scenario-neutron-snm"]')
            .should('contain.text', 'کوڈ 1')
            .and('not.contain.text', 'Hold the vehicle immediately');
    });

    it('preserves custom site-authored SOP prose 100% verbatim in non-English locales while still translating unmodified defaults on trainingFlow-only customizations', () => {
        const customSop: ActiveSopResponse = {
            activeSource: 'custom',
            customActive: true,
            fileName: 'port-savannah-sop.json',
            backendSupported: true,
            pack: {
                ...buildBackendDefaultSopResponse(true).pack,
                packId: 'port-savannah-v2',
                organizationName: 'Port of Savannah Radiation Screening Command',
                siteName: 'Garden City Container Terminal',
                contacts: [
                    {
                        role: 'Terminal Gate Commander',
                        channel: 'VHF Channel 14 / Ext 5510',
                        whenToContact: 'Call immediately on all Gate 4 Neutron alarms.',
                    },
                ],
                scenarios: [
                    {
                        id: 'neutron-snm',
                        severity: 'critical',
                        title: 'Savannah Gate 4 Custom Neutron Escalation',
                        summary: 'Site-specific Neutron isolation procedure for Terminal Gate 4.',
                        trigger: 'Gate 4 Neutron alert',
                        steps: ['Escort vehicle to Secondary Bay B-2 immediately.'],
                        doNot: ['Never clear Bay B-2 without Harbor RSO signature.'],
                        recommendedCodes: [1, 2],
                        escalation: 'Call Harbor Police Desk Ext 9110.',
                    },
                ],
                dispositionGuidance: [
                    {
                        code: 4,
                        group: 'Innocent Alarm',
                        label: 'Code 4: Savannah Local Clay & Fertilizer NORM',
                        whenToUse: 'Verified bulk Georgia kaolin clay or potash shipment.',
                        example: 'Port berth 8 bulk clay flatbed.',
                        doNotConfuseWith: 'Never use for containerized industrial gauges.',
                    },
                ],
            },
        };

        mountSopPanel(customSop, 'es', 'ltr');
        cy.get('[data-testid="sop-i18n-test-org-name"]')
            .should('contain.text', 'Port of Savannah Radiation Screening Command');
        cy.get('[data-testid="sop-i18n-test-contacts"]')
            .should('contain.text', 'Terminal Gate Commander')
            .and('contain.text', 'VHF Channel 14 / Ext 5510');
        cy.get('[data-testid="sop-i18n-test-scenario-neutron-snm"]')
            .should('contain.text', 'Savannah Gate 4 Custom Neutron Escalation')
            .and('contain.text', 'Escort vehicle to Secondary Bay B-2 immediately.');
        cy.get('[data-testid="sop-i18n-test-disposition-table"]')
            .should('contain.text', 'Verified bulk Georgia kaolin clay or potash shipment.');

        // TrainingFlow-only customization: customActive=true, but default SOP prose is unchanged -> translates cleanly in Arabic
        const trainingFlowOnlySop = buildBackendDefaultSopResponse(true);
        trainingFlowOnlySop.pack.trainingFlow = {
            autoHideDisabledFeatures: true,
            hiddenLabIds: ['s1-cargo-uff'],
            promotedSpecialtyLabIds: [],
            siteNotesByLabId: { '1.4-adjudicate-alarm': 'Custom Bay 7 note' },
        };
        const localizedAr = localizeSopPackForDisplay(
            trainingFlowOnlySop,
            'ar',
            getLoadedLocaleBundle('ar').admin.sopDefaultPack,
            getEnglishLocaleBundle().admin.sopDefaultPack,
        );
        expect(localizedAr.organizationName).to.match(/[\u0600-\u06FF]/);
        expect(localizedAr.scenarios[0].title).to.match(/[\u0600-\u06FF]/);
        expect(localizedAr.trainingFlow?.siteNotesByLabId['1.4-adjudicate-alarm']).to.equal('Custom Bay 7 note');
    });
});
