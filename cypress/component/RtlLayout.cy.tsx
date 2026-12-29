/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from 'react';
import { Box, ThemeProvider, useTheme } from '@mui/material';
import { LanguageProvider, useLanguage } from '../../src/app/contexts/LanguageContext';
import { getTheme } from '../../src/app/style/theme';
import { RtlCacheBoundary } from '../../src/app/style/RtlProvider';
import OverflowTabs, { OverflowTabItem } from '../../src/app/_components/common/OverflowTabs';
import {
    getLocaleMeta,
    isSupportedLocale,
    LOCALE_REGISTRY,
    resolveLocaleFallback,
    SUPPORTED_LOCALES,
    type LocaleDirection,
} from '../../src/lib/i18n/localeRegistry';

function RtlProbe({
    items,
    initialTab = 'tab-1',
}: {
    items: readonly OverflowTabItem<string>[];
    initialTab?: string;
}) {
    const { language, direction, localeMeta } = useLanguage();
    const theme = useTheme();
    const [tab, setTab] = React.useState(initialTab);

    return (
        <Box sx={{ p: 2, maxWidth: 420 }} data-testid="rtl-probe-root">
            <Box
                data-testid="rtl-meta-summary"
                data-lang={language}
                data-dir={direction}
                data-theme-dir={theme.direction}
                data-native-name={localeMeta.nativeName}
            >
                {`${language}:${direction}:${theme.direction}`}
            </Box>
            <Box
                data-testid="rtl-flipped-margin-box"
                sx={{ marginLeft: '24px', paddingLeft: '12px', display: 'inline-block' }}
            >
                RTL spacing probe
            </Box>
            <Box sx={{ width: 320, mt: 2 }} data-testid="rtl-tabs-container">
                <OverflowTabs
                    items={items}
                    value={tab}
                    onChange={setTab}
                    ariaLabel="RTL test tabs"
                    tablistTestId="rtl-tablist"
                    moreButtonTestId="rtl-more-btn"
                    moreMenuTestId="rtl-more-menu"
                    moreItemTestIdPrefix="rtl-more-item"
                />
            </Box>
        </Box>
    );
}

function ThemedDirectionHarness({
    directionOverride,
    items,
}: {
    directionOverride: LocaleDirection;
    items: readonly OverflowTabItem<string>[];
}) {
    const theme = React.useMemo(() => getTheme('light', directionOverride), [directionOverride]);
    return (
        <LanguageProvider directionOverride={directionOverride}>
            <RtlCacheBoundary direction={directionOverride}>
                <ThemeProvider theme={theme}>
                    <RtlProbe items={items} />
                </ThemeProvider>
            </RtlCacheBoundary>
        </LanguageProvider>
    );
}

const SAMPLE_TABS: OverflowTabItem<string>[] = [
    { value: 'tab-1', label: 'OCR Models & Engines', testId: 'rtl-tab-1' },
    { value: 'tab-2', label: 'Offline Maps (.pmtiles)', testId: 'rtl-tab-2' },
    { value: 'tab-3', label: 'Spectroscopy / Nuclide ID', testId: 'rtl-tab-3' },
    { value: 'tab-4', label: 'Trusted CA Certificates', testId: 'rtl-tab-4' },
    { value: 'tab-5', label: 'Cargo NII (WCO UFF)', testId: 'rtl-tab-5' },
    { value: 'tab-6', label: 'Predictive Maintenance', testId: 'rtl-tab-6' },
];

describe('Pluggable Locale Registry & Built-In RTL Layout Foundation', () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.localStorage.setItem('language', 'en');
    });

    afterEach(() => {
        document.documentElement.dir = 'ltr';
        document.documentElement.lang = 'en';
    });

    it('exposes declarative locale registry metadata and graceful region/unknown fallbacks', () => {
        expect(LOCALE_REGISTRY.length).to.be.at.least(4);
        expect(SUPPORTED_LOCALES).to.include.members(['en', 'es', 'fr', 'el']);

        for (const code of ['en', 'es', 'fr', 'el']) {
            expect(isSupportedLocale(code)).to.equal(true);
            const meta = getLocaleMeta(code);
            expect(meta.code).to.equal(code);
            expect(meta.tier).to.equal('full');
            expect(meta.dir).to.equal('ltr');
            expect(meta.hasManual).to.equal(true);
            expect(meta.hasPdfManual).to.equal(true);
            expect(meta.hasVideoCaptions).to.equal(true);
        }

        expect(isSupportedLocale('xx')).to.equal(false);
        expect(resolveLocaleFallback('es-MX')).to.equal('es');
        expect(resolveLocaleFallback('fr_CA')).to.equal('fr');
        expect(resolveLocaleFallback('el-GR')).to.equal('el');
        expect(resolveLocaleFallback('xx-UNKNOWN')).to.equal('en');
        expect(getLocaleMeta('xx-UNKNOWN').code).to.equal('en');
    });

    it('switches <html dir="rtl">, sets MUI theme.direction="rtl", flips Emotion margins, and keeps OverflowTabs popover within viewport bounds', () => {
        cy.viewport(800, 600);
        cy.mount(<ThemedDirectionHarness directionOverride="rtl" items={SAMPLE_TABS} />);

        cy.document().its('documentElement.dir').should('equal', 'rtl');
        cy.get('[data-testid="rtl-meta-summary"]')
            .should('have.attr', 'data-dir', 'rtl')
            .and('have.attr', 'data-theme-dir', 'rtl');

        // Verify stylis-plugin-rtl flipped Emotion's marginLeft: 24px -> computed marginRight: 24px
        cy.get('[data-testid="rtl-flipped-margin-box"]').should(($el) => {
            const style = window.getComputedStyle($el[0]);
            expect(style.direction).to.equal('rtl');
            expect(style.marginRight).to.equal('24px');
            expect(style.paddingRight).to.equal('12px');
        });

        // Verify OverflowTabs detects overflow in RTL, puts the "⋯" trigger at inline-end (left),
        // and opens the popover strictly within viewport bounds (no left-edge clipping)
        cy.get('[data-testid="rtl-more-btn"]').should('be.visible').then(($btn) => {
            const btnRect = $btn[0].getBoundingClientRect();
            const listRect = $btn[0].parentElement!.querySelector('[role="tablist"]')!.getBoundingClientRect();
            expect(btnRect.left).to.be.lessThan(listRect.right);
        });

        cy.get('[data-testid="rtl-more-btn"]').click();
        cy.get('[data-testid="rtl-more-menu"]').should('be.visible').then(($menu) => {
            const rect = $menu[0].getBoundingClientRect();
            expect(rect.width).to.be.greaterThan(100);
            expect(rect.left, 'RTL popover left edge must stay within viewport').to.be.at.least(0);
            expect(rect.right, 'RTL popover right edge must stay within viewport').to.be.at.most(800);
            expect(rect.top, 'RTL popover top edge must stay within viewport').to.be.at.least(0);
            expect(rect.bottom, 'RTL popover bottom edge must stay within viewport').to.be.at.most(600);
        });

        // Close popover and verify RTL keyboard arrow navigation (ArrowLeft moves forward to tab-2)
        cy.get('[data-testid="rtl-more-btn"]').click();
        cy.get('[data-testid="rtl-tab-1"]').focus().trigger('keydown', { key: 'ArrowLeft' });
        cy.get('[data-testid="rtl-tab-2"]').should('have.attr', 'aria-selected', 'true');
        cy.get('[data-testid="rtl-tab-2"]').trigger('keydown', { key: 'ArrowRight' });
        cy.get('[data-testid="rtl-tab-1"]').should('have.attr', 'aria-selected', 'true');
    });

    it('restores <html dir="ltr"> and standard LTR margins without Emotion RTL flipping in LTR mode', () => {
        cy.viewport(800, 600);
        cy.mount(<ThemedDirectionHarness directionOverride="ltr" items={SAMPLE_TABS} />);

        cy.document().its('documentElement.dir').should('equal', 'ltr');
        cy.get('[data-testid="rtl-meta-summary"]')
            .should('have.attr', 'data-dir', 'ltr')
            .and('have.attr', 'data-theme-dir', 'ltr');

        cy.get('[data-testid="rtl-flipped-margin-box"]').should(($el) => {
            const style = window.getComputedStyle($el[0]);
            expect(style.direction).to.equal('ltr');
            expect(style.marginLeft).to.equal('24px');
            expect(style.paddingLeft).to.equal('12px');
        });
    });

    it('registers all 11 UN & Top-10 world languages and lazily loads real Arabic (ar) and Urdu (ur) RTL packs', () => {
        expect(LOCALE_REGISTRY).to.have.length(11);
        expect(SUPPORTED_LOCALES).to.deep.equal(['en', 'es', 'fr', 'el', 'zh', 'hi', 'ar', 'bn', 'pt', 'ru', 'ur']);

        for (const code of ['zh', 'hi', 'ar', 'bn', 'pt', 'ru', 'ur']) {
            const meta = getLocaleMeta(code);
            expect(meta.tier).to.equal('full');
            expect(meta.hasManual).to.equal(true);
            expect(meta.hasVideoCaptions).to.equal(true);
            expect(meta.hasPdfManual).to.equal(true);
            expect(meta.dir).to.equal(code === 'ar' || code === 'ur' ? 'rtl' : 'ltr');
        }

        const LocaleLoadProbe = () => {
            const { language, direction, setLanguage, t } = useLanguage();
            return (
                <Box data-testid="live-locale-probe" data-lang={language} data-dir={direction}>
                    <span data-testid="live-locale-title">{t('dashboard')}</span>
                    <button type="button" data-testid="switch-to-ur" onClick={() => setLanguage('ur')}>UR</button>
                </Box>
            );
        };

        window.localStorage.setItem('language', 'ar');
        cy.mount(
            <LanguageProvider>
                <LocaleLoadProbe />
            </LanguageProvider>
        );
        cy.get('[data-testid="live-locale-probe"]')
            .should('have.attr', 'data-lang', 'ar')
            .and('have.attr', 'data-dir', 'rtl');
        cy.document().its('documentElement.dir').should('equal', 'rtl');
        cy.document().its('documentElement.lang').should('equal', 'ar');
        cy.get('[data-testid="live-locale-title"]').invoke('text').should('match', /[\u0600-\u06FF]/);

        cy.get('[data-testid="switch-to-ur"]').click();
        cy.get('[data-testid="live-locale-probe"]')
            .should('have.attr', 'data-lang', 'ur')
            .and('have.attr', 'data-dir', 'rtl');
        cy.document().its('documentElement.lang').should('equal', 'ur');
        cy.get('[data-testid="live-locale-title"]').invoke('text').should('match', /[\u0600-\u06FF]/);
    });
});
