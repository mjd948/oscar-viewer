/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from 'react';
import { ThemeProvider } from '@mui/material';
import { getTheme } from '../../src/app/style/theme';
import { LanguageProvider, Locale, useLanguage } from '../../src/app/contexts/LanguageContext';
import DiagnosticsVisualRuleEditor from '../../src/app/_components/extensions/DiagnosticsVisualRuleEditor';
import type {
    DiagnosticsExportPack,
    DiagnosticsRuleCatalogItem,
} from '../../src/lib/data/oscar/RuntimeExtensionsApi';

function build20RuleCatalog(): DiagnosticsRuleCatalogItem[] {
    const baseRules: DiagnosticsRuleCatalogItem[] = [
        {
            ruleId: 'oscar.builtin.gamma.diurnal-oscillation',
            targetDtc: 'DIAG-GAMMA-DIURNAL',
            displayName: 'Gamma Diurnal Oscillation',
            description: 'Flags abnormal 24-hour cyclic gamma background swings indicating thermal or PMT drift.',
            source: 'builtin',
            enabled: true,
            parameters: [
                {
                    name: 'diurnalAmplitudeThresholdPct',
                    type: 'DOUBLE',
                    defaultValue: 20.0,
                    effectiveValue: 20.0,
                    minValue: 5.0,
                    maxValue: 80.0,
                    unit: '%',
                    description: 'Peak-to-trough diurnal swing threshold',
                },
                {
                    name: 'minConsecutiveDays',
                    type: 'INT',
                    defaultValue: 3,
                    effectiveValue: 3,
                    minValue: 1,
                    maxValue: 30,
                    unit: 'days',
                    description: 'Minimum consecutive days above threshold',
                },
            ],
        },
        {
            ruleId: 'oscar.builtin.gamma.baseline-drift',
            targetDtc: 'DIAG-GAMMA-DRIFT',
            displayName: 'Gamma Baseline Drift',
            description: 'Detects short-term step shifts or multi-week monotonic gamma baseline ramps.',
            source: 'builtin',
            enabled: true,
            parameters: [
                {
                    name: 'shortTermShiftThresholdPct',
                    type: 'DOUBLE',
                    defaultValue: 15.0,
                    effectiveValue: 15.0,
                    minValue: 3.0,
                    maxValue: 60.0,
                    unit: '%',
                    description: 'Short-term 24h baseline shift',
                },
                {
                    name: 'longTermRampThresholdPct',
                    type: 'DOUBLE',
                    defaultValue: 8.0,
                    effectiveValue: 8.0,
                    minValue: 2.0,
                    maxValue: 40.0,
                    unit: '%',
                    description: 'Multi-week baseline ramp threshold',
                },
            ],
        },
        {
            ruleId: 'oscar.builtin.camera.optics-ocr',
            targetDtc: 'DIAG-CAM-OPTICS-OCR',
            displayName: 'Camera Optics & OCR Degradation',
            description: 'Monitors nighttime luminance and license-plate/container OCR confidence trends.',
            source: 'builtin',
            enabled: true,
            parameters: [
                {
                    name: 'minOcrConfidencePct',
                    type: 'DOUBLE',
                    defaultValue: 75.0,
                    effectiveValue: 75.0,
                    minValue: 20.0,
                    maxValue: 99.0,
                    unit: '%',
                    description: 'Minimum rolling OCR confidence',
                },
                {
                    name: 'requireNightWindow',
                    type: 'BOOLEAN',
                    defaultValue: true,
                    effectiveValue: true,
                    minValue: null,
                    maxValue: null,
                    unit: '',
                    description: 'Evaluate only during low-light hours',
                },
            ],
        },
    ];

    // Fill out to 20 total built-in rules
    for (let idx = 4; idx <= 20; idx++) {
        baseRules.push({
            ruleId: `oscar.builtin.subsystem.rule-${idx}`,
            targetDtc: `DIAG-RULE-${String(idx).padStart(2, '0')}`,
            displayName: `Predictive Rule #${idx}`,
            description: `Built-in subsystem health assessment rule #${idx}.`,
            source: 'builtin',
            enabled: true,
            parameters: [
                {
                    name: 'thresholdPct',
                    type: 'DOUBLE',
                    defaultValue: 10 + idx,
                    effectiveValue: 10 + idx,
                    minValue: 1,
                    maxValue: 100,
                    unit: '%',
                    description: `Threshold percentage for rule #${idx}`,
                },
            ],
        });
    }

    return baseRules;
}

function buildExportPack(rules: DiagnosticsRuleCatalogItem[]): DiagnosticsExportPack {
    return {
        schema: 'org.oscar.diagnostics-pack',
        version: 1,
        packId: 'oscar-site-diagnostics-pack',
        packVersion: '1.0.0',
        displayName: 'OSCAR Site Predictive Maintenance Pack',
        description: 'Exported active rules',
        usageNote: 'Keep overrides minimal.',
        disabledRuleIds: rules.filter((r) => !r.enabled).map((r) => r.ruleId),
        ruleParameterOverrides: {},
        activeRuleCatalog: rules,
    };
}

describe('DiagnosticsVisualRuleEditor (ORNL/oscar#177)', () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.localStorage.setItem('language', 'en');
    });

    it('renders all 20 built-in rules, supports search/filter, blocks out-of-range/NaN saves, and uploads a strict delta-only JSON pack', () => {
        const rules = build20RuleCatalog();
        const initialPack = buildExportPack(rules);
        let uploadedPayload: any = null;
        let exportCallCount = 0;

        cy.intercept('GET', '**/oscar/extensions/diagnostics/export', (req) => {
            exportCallCount += 1;
            if (exportCallCount === 1) {
                req.reply({ statusCode: 200, body: initialPack });
            } else {
                const updatedRules = rules.map((r) => {
                    if (r.ruleId === 'oscar.builtin.camera.optics-ocr') {
                        return { ...r, enabled: false };
                    }
                    if (r.ruleId === 'oscar.builtin.gamma.diurnal-oscillation') {
                        return {
                            ...r,
                            parameters: r.parameters.map((p) =>
                                p.name === 'diurnalAmplitudeThresholdPct'
                                    ? { ...p, effectiveValue: 32.5 }
                                    : p
                            ),
                        };
                    }
                    return r;
                });
                req.reply({
                    statusCode: 200,
                    body: {
                        ...initialPack,
                        disabledRuleIds: ['oscar.builtin.camera.optics-ocr'],
                        ruleParameterOverrides: {
                            'oscar.builtin.gamma.diurnal-oscillation': {
                                diurnalAmplitudeThresholdPct: 32.5,
                            },
                        },
                        activeRuleCatalog: updatedRules,
                    },
                });
            }
        }).as('exportPack');

        cy.intercept('POST', '**/oscar/extensions/diagnostics/upload*', (req) => {
            expect(req.url).to.include('fileName=oscar-site-diagnostics-pack.json');
            expect(req.headers['x-requested-with']).to.equal('OSCAR-Viewer');
            uploadedPayload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
            req.reply({
                statusCode: 200,
                body: {
                    diagnostics: {
                        activeSource: 'custom',
                        customActive: true,
                        packageKind: 'json-pack',
                        fileName: 'oscar-site-diagnostics-pack.json',
                        disabledRuleCount: 1,
                        disabledRuleIds: ['oscar.builtin.camera.optics-ocr'],
                        parameterOverrideCount: 1,
                        overriddenRuleIds: ['oscar.builtin.gamma.diurnal-oscillation'],
                    },
                },
            });
        }).as('uploadPack');

        const onStatusUpdated = cy.stub().as('onStatusUpdated');

        cy.mount(
            <ThemeProvider theme={getTheme('light')}>
                <LanguageProvider>
                    <DiagnosticsVisualRuleEditor onStatusUpdated={onStatusUpdated} />
                </LanguageProvider>
            </ThemeProvider>
        );

        cy.wait('@exportPack');

        // Confirm all 20 rules are rendered
        cy.get('[data-testid="diagnostics-visual-rule-editor"]').should('be.visible');
        cy.get('[data-testid^="visual-rule-card-"]').should('have.length', 20);
        cy.get('[data-testid="visual-editor-modified-count"]').should('contain.text', '0 disabled · 0 overridden');

        // Toggle camera-optics-ocr off
        cy.get('[data-testid="rule-toggle-oscar.builtin.camera.optics-ocr"] input[type="checkbox"]').click();
        cy.get('[data-testid="visual-editor-modified-count"]').should('contain.text', '1 disabled · 0 overridden');

        // Verify Disabled filter narrows list to 1 rule
        cy.get('[data-testid="visual-editor-filter-disabled"]').click();
        cy.get('[data-testid^="visual-rule-card-"]').should('have.length', 1);
        cy.get('[data-testid="visual-rule-card-oscar.builtin.camera.optics-ocr"]').should('be.visible');
        cy.get('[data-testid="visual-editor-filter-all"]').click();

        // Enter out-of-range value (> maxValue 80) -> blocks Save with validation error
        cy.get('[data-testid="rule-param-oscar.builtin.gamma.diurnal-oscillation-diurnalAmplitudeThresholdPct"] input')
            .clear()
            .type('999');
        cy.get('[data-testid="visual-editor-save-btn"]').should('be.disabled');
        cy.get('[data-testid="visual-editor-validation-alert"]').should('be.visible');
        cy.get('[data-testid="rule-param-oscar.builtin.gamma.diurnal-oscillation-diurnalAmplitudeThresholdPct"] input')
            .should('have.attr', 'aria-invalid', 'true');

        // Enter NaN value -> also blocks Save
        cy.get('[data-testid="rule-param-oscar.builtin.gamma.diurnal-oscillation-diurnalAmplitudeThresholdPct"] input')
            .clear()
            .type('abc');
        cy.get('[data-testid="visual-editor-save-btn"]').should('be.disabled');

        // Enter non-integer into INT field -> blocks Save
        cy.get('[data-testid="rule-param-oscar.builtin.gamma.diurnal-oscillation-diurnalAmplitudeThresholdPct"] input')
            .clear()
            .type('32.5');
        cy.get('[data-testid="rule-param-oscar.builtin.gamma.diurnal-oscillation-minConsecutiveDays"] input')
            .clear()
            .type('3.7');
        cy.get('[data-testid="visual-editor-save-btn"]').should('be.disabled');

        // Restore INT field to default (3) -> valid and Save enabled
        cy.get('[data-testid="rule-param-oscar.builtin.gamma.diurnal-oscillation-minConsecutiveDays"] input')
            .clear()
            .type('3');
        cy.get('[data-testid="visual-editor-save-btn"]').should('not.be.disabled');
        cy.get('[data-testid="visual-editor-modified-count"]').should('contain.text', '1 disabled · 1 overridden');

        // Verify Modified filter shows exactly the 2 modified rules
        cy.get('[data-testid="visual-editor-filter-modified"]').click();
        cy.get('[data-testid^="visual-rule-card-"]').should('have.length', 2);

        // Save rules and inspect strict delta-only JSON payload
        cy.get('[data-testid="visual-editor-save-btn"]').click();
        cy.wait('@uploadPack');
        cy.wait('@exportPack');

        cy.then(() => {
            expect(uploadedPayload).to.be.an('object');
            expect(uploadedPayload.schema).to.equal('org.oscar.diagnostics-pack');
            expect(uploadedPayload.version).to.equal(1);
            expect(uploadedPayload.disabledRuleIds).to.deep.equal(['oscar.builtin.camera.optics-ocr']);
            expect(uploadedPayload.ruleParameterOverrides).to.deep.equal({
                'oscar.builtin.gamma.diurnal-oscillation': {
                    diurnalAmplitudeThresholdPct: 32.5,
                },
            });
            // Must NOT include unmodified parameters, unmodified rules, or read-only activeRuleCatalog!
            expect(uploadedPayload).to.not.have.property('activeRuleCatalog');
            expect(uploadedPayload.ruleParameterOverrides['oscar.builtin.gamma.diurnal-oscillation'])
                .to.not.have.property('minConsecutiveDays');
            expect(Object.keys(uploadedPayload.ruleParameterOverrides)).to.have.length(1);
        });

        cy.get('@onStatusUpdated').should('have.been.calledOnce');
        cy.get('[data-testid="visual-editor-action-success"]').should('be.visible');
    });

    it('supports per-rule reset, Reset All confirmation dialog calling /diagnostics/action reset, and 4-language parity', () => {
        const rules = build20RuleCatalog().slice(0, 4);
        rules[0].parameters[0].effectiveValue = 45.0; // overridden on load
        const customPack = buildExportPack(rules);
        customPack.ruleParameterOverrides = {
            'oscar.builtin.gamma.diurnal-oscillation': { diurnalAmplitudeThresholdPct: 45.0 },
        };

        let resetCalled = false;
        cy.intercept('GET', '**/oscar/extensions/diagnostics/export', (req) => {
            if (!resetCalled) {
                req.reply({ statusCode: 200, body: customPack });
            } else {
                const fresh = build20RuleCatalog().slice(0, 4);
                req.reply({ statusCode: 200, body: buildExportPack(fresh) });
            }
        }).as('exportPack');

        cy.intercept('POST', '**/oscar/extensions/diagnostics/action', (req) => {
            expect(req.body).to.deep.equal({ action: 'reset' });
            resetCalled = true;
            req.reply({
                statusCode: 200,
                body: { diagnostics: { activeSource: 'builtin', customActive: false } },
            });
        }).as('resetAll');

        const LocaleHarness = () => {
            const { setLanguage } = useLanguage();
            return (
                <div>
                    {(['en', 'es', 'fr', 'el'] as Locale[]).map((loc) => (
                        <button
                            key={loc}
                            type="button"
                            data-testid={`set-loc-${loc}`}
                            onClick={() => setLanguage(loc)}
                        >
                            {loc}
                        </button>
                    ))}
                    <DiagnosticsVisualRuleEditor />
                </div>
            );
        };

        cy.mount(
            <ThemeProvider theme={getTheme('dark')}>
                <LanguageProvider>
                    <LocaleHarness />
                </LanguageProvider>
            </ThemeProvider>
        );

        cy.wait('@exportPack');
        cy.get('[data-testid="visual-editor-modified-count"]').should('contain.text', '0 disabled · 1 overridden');

        // Per-rule reset restores local draft to default (20)
        cy.get('[data-testid="rule-reset-oscar.builtin.gamma.diurnal-oscillation"]').click();
        cy.get('[data-testid="visual-editor-modified-count"]').should('contain.text', '0 disabled · 0 overridden');
        cy.get('[data-testid="rule-param-oscar.builtin.gamma.diurnal-oscillation-diurnalAmplitudeThresholdPct"] input')
            .should('have.value', '20');

        // Top-level Reset All opens native modal <dialog> and calls POST /diagnostics/action { action: "reset" }
        cy.get('[data-testid="visual-editor-reset-all-btn"]').click();
        cy.get('[data-testid="visual-editor-reset-dialog"]').should('have.attr', 'open');
        cy.get('[data-testid="visual-editor-reset-confirm-btn"]').click();
        cy.wait('@resetAll');
        cy.wait('@exportPack');
        cy.get('[data-testid="visual-editor-action-success"]').should('be.visible');

        // Switch across es / fr / el and verify localized titles
        cy.get('[data-testid="set-loc-es"]').click({ force: true });
        cy.get('[data-testid="diagnostics-visual-rule-editor"]')
            .should('contain.text', 'Editor visual de reglas y umbrales de mantenimiento predictivo');

        cy.get('[data-testid="set-loc-fr"]').click({ force: true });
        cy.get('[data-testid="diagnostics-visual-rule-editor"]')
            .should('contain.text', 'Éditeur visuel des règles et seuils de maintenance prédictive');

        cy.get('[data-testid="set-loc-el"]').click({ force: true });
        cy.get('[data-testid="diagnostics-visual-rule-editor"]')
            .should('contain.text', 'Οπτικός επεξεργαστής κανόνων και ορίων προβλεπτικής συντήρησης');
    });

    it('translates built-in rule titles, descriptions, parameter labels, and units in el/es/fr, wraps labels without ellipsis truncation, and preserves fallback for custom SPI rules', () => {
        const localizedCatalog: DiagnosticsRuleCatalogItem[] = [
            {
                ruleId: 'oscar.builtin.power.tamper-and-battery-survival',
                targetDtc: 'DIAG-POWER-LOSS-TAMPER',
                displayName: 'Site AC Power Loss & Portal Backup Battery Survival',
                description:
                    'Correlates multi-lane simultaneous tamper onset (<=30s), 5-9h backup depletion signatures, and <120m early backup battery collapse.',
                source: 'builtin',
                enabled: true,
                parameters: [
                    {
                        name: 'minSimultaneousLanes',
                        type: 'INT',
                        defaultValue: 2,
                        effectiveValue: 2,
                        minValue: 2,
                        maxValue: 20,
                        unit: 'lanes',
                        description: 'Minimum lanes firing tamper within 30s to classify site AC power interruption',
                    },
                    {
                        name: 'shortBatterySurvivalThresholdMin',
                        type: 'DOUBLE',
                        defaultValue: 120.0,
                        effectiveValue: 120.0,
                        minValue: 15.0,
                        maxValue: 360.0,
                        unit: 'min',
                        description:
                            'Backup battery survival duration threshold (minutes) below which aging battery capacity is flagged',
                    },
                ],
            },
            {
                ruleId: 'oscar.builtin.controller.config-and-reboot',
                targetDtc: 'DIAG-CONFIG-OR-REBOOT',
                displayName: 'Controller Configuration Drift, Mask Drop & Isolated Reboot',
                description:
                    'Detects SG2 detector channel mask reductions, controller setup parameter edits, clock skew, and isolated mid-day power cycles while filtering simultaneous >=3-lane site rollovers.',
                source: 'builtin',
                enabled: true,
                parameters: [
                    {
                        name: 'maintenanceReboots7dThreshold',
                        type: 'INT',
                        defaultValue: 3,
                        effectiveValue: 3,
                        minValue: 2,
                        maxValue: 20,
                        unit: 'reboots',
                        description: 'Isolated lane reboots in 7d escalating severity to MAINTENANCE',
                    },
                ],
            },
            {
                ruleId: 'custom.port.he3-surge',
                targetDtc: 'DIAG-CUSTOM-HE3',
                displayName: 'Port Alpha Custom He-3 Surge Rule',
                description: 'Site-specific third-party SPI detector surge check.',
                source: 'extension',
                enabled: true,
                parameters: [
                    {
                        name: 'customBurstWindow',
                        type: 'INT',
                        defaultValue: 4,
                        effectiveValue: 4,
                        minValue: 1,
                        maxValue: 60,
                        unit: 'pulses',
                        description: 'Site-specific surge burst pulse count',
                    },
                ],
            },
        ];

        cy.intercept('GET', '**/oscar/extensions/diagnostics/export', {
            statusCode: 200,
            body: buildExportPack(localizedCatalog),
        }).as('exportLocalizedPack');

        const LocaleHarness = () => {
            const { setLanguage } = useLanguage();
            return (
                <div>
                    {(['en', 'es', 'fr', 'el'] as Locale[]).map((loc) => (
                        <button
                            key={loc}
                            type="button"
                            data-testid={`set-i18n-loc-${loc}`}
                            onClick={() => setLanguage(loc)}
                        >
                            {loc}
                        </button>
                    ))}
                    <DiagnosticsVisualRuleEditor />
                </div>
            );
        };

        cy.mount(
            <ThemeProvider theme={getTheme('light')}>
                <LanguageProvider>
                    <LocaleHarness />
                </LanguageProvider>
            </ThemeProvider>
        );

        cy.wait('@exportLocalizedPack');

        // Verify long parameter labels wrap cleanly without nowrap/ellipsis truncation
        cy.get(
            '[data-testid="rule-param-label-oscar.builtin.power.tamper-and-battery-survival-shortBatterySurvivalThresholdMin"]'
        ).should(($el) => {
            const style = window.getComputedStyle($el[0]);
            expect(style.whiteSpace).to.not.equal('nowrap');
            expect(style.textOverflow).to.not.equal('ellipsis');
        });

        // Switch to Greek (el): verify translated rule titles, descriptions, parameter labels, and units
        cy.get('[data-testid="set-i18n-loc-el"]').click({ force: true });
        cy.get('[data-testid="visual-rule-card-oscar.builtin.power.tamper-and-battery-survival"]')
            .should('contain.text', 'Απώλεια ισχύος AC εγκατάστασης & αντοχή εφεδρικής μπαταρίας πύλης')
            .and('contain.text', 'Συσχετίζει ταυτόχρονη ενεργοποίηση παραβίασης')
            .and('contain.text', 'Ελάχιστες λωρίδες με ενεργοποίηση παραβίασης εντός 30 δευτ.')
            .and('contain.text', 'λωρίδες')
            .and('contain.text', 'λεπτά');
        cy.get('[data-testid="rule-param-default-oscar.builtin.power.tamper-and-battery-survival-minSimultaneousLanes"]')
            .should('contain.text', '2 λωρίδες');
        cy.get('[data-testid="rule-param-oscar.builtin.power.tamper-and-battery-survival-shortBatterySurvivalThresholdMin"]')
            .should('contain.text', 'λεπτά');
        cy.get('[data-testid="visual-rule-card-oscar.builtin.controller.config-and-reboot"]')
            .should('contain.text', 'Αλλαγή ρυθμίσεων ελεγκτή, απώλεια μάσκας & μεμονωμένη επανεκκίνηση')
            .and('contain.text', 'επανεκκινήσεις');

        // Custom third-party SPI rule falls back cleanly to backend displayName, description, and unit
        cy.get('[data-testid="visual-rule-card-custom.port.he3-surge"]')
            .should('contain.text', 'Port Alpha Custom He-3 Surge Rule')
            .and('contain.text', 'Site-specific third-party SPI detector surge check.')
            .and('contain.text', '4 pulses');

        // Search works by localized Greek text AND by canonical DTC code
        cy.get('[data-testid="visual-editor-search-input"]').clear().type('επανεκκίνηση');
        cy.get('[data-testid^="visual-rule-card-"]').should('have.length', 1);
        cy.get('[data-testid="visual-rule-card-oscar.builtin.controller.config-and-reboot"]').should('be.visible');

        cy.get('[data-testid="visual-editor-search-input"]').clear().type('DIAG-POWER-LOSS-TAMPER');
        cy.get('[data-testid^="visual-rule-card-"]').should('have.length', 1);
        cy.get('[data-testid="visual-rule-card-oscar.builtin.power.tamper-and-battery-survival"]').should('be.visible');
        cy.get('[data-testid="visual-editor-search-input"]').clear();

        // Switch to Spanish (es) and French (fr)
        cy.get('[data-testid="set-i18n-loc-es"]').click({ force: true });
        cy.get('[data-testid="visual-rule-card-oscar.builtin.power.tamper-and-battery-survival"]')
            .should('contain.text', 'Pérdida de alimentación CA del sitio y autonomía de batería de respaldo')
            .and('contain.text', '2 carriles');
        cy.get('[data-testid="visual-rule-card-oscar.builtin.controller.config-and-reboot"]')
            .should('contain.text', '3 reinicios');

        cy.get('[data-testid="set-i18n-loc-fr"]').click({ force: true });
        cy.get('[data-testid="visual-rule-card-oscar.builtin.power.tamper-and-battery-survival"]')
            .should('contain.text', 'Coupure secteur CA du site et autonomie de batterie de secours')
            .and('contain.text', '2 voies');
        cy.get('[data-testid="visual-rule-card-oscar.builtin.controller.config-and-reboot"]')
            .should('contain.text', '3 redémarrages');
    });
});
