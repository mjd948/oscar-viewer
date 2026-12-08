/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from "react";
import {ThemeProvider} from "@mui/material";
import {LanguageProvider, type Locale} from "../../src/app/contexts/LanguageContext";
import {getTheme} from "../../src/app/style/theme";
import SeasonalYoyAnalysisCard from "../../src/app/_components/health/SeasonalYoyAnalysisCard";
import SubsystemDiagnosticsConsole from "../../src/app/_components/health/SubsystemDiagnosticsConsole";
import LaneLongTermHealthSection from "../../src/app/_components/lane-view/LaneLongTermHealthSection";
import type {
    AssessmentRuleSummary,
    DiagnosticIndicator,
    LaneHealthTrendsResponse,
    LaneSeasonalAnalysis,
    SubsystemDiagnosticsResponse,
} from "../../src/lib/data/oscar/SubsystemDiagnosticsApi";
import {
    formatDtcTitle,
    formatObservedTelemetry,
    formatReferenceTag,
    formatRuleDescription,
    formatRuleDisplayName,
    resolveLocalizedGuidance,
    type TranslateFn,
} from "../../src/lib/data/oscar/diagnosticsI18n";
import enUiCatalog from "../../src/locales/en/ui.json";
import enDiagCatalog from "../../src/locales/en/diagnostics.json";
import esUiCatalog from "../../src/locales/es/ui.json";
import esDiagCatalog from "../../src/locales/es/diagnostics.json";
import frUiCatalog from "../../src/locales/fr/ui.json";
import frDiagCatalog from "../../src/locales/fr/diagnostics.json";
import elUiCatalog from "../../src/locales/el/ui.json";
import elDiagCatalog from "../../src/locales/el/diagnostics.json";

const enCatalog: Record<string, string> = {...enUiCatalog, ...enDiagCatalog};

const CATALOGS: Record<string, Record<string, string>> = {
    en: enCatalog,
    es: {...esUiCatalog, ...esDiagCatalog},
    fr: {...frUiCatalog, ...frDiagCatalog},
    el: {...elUiCatalog, ...elDiagCatalog},
};

function makeTranslator(locale: Locale): TranslateFn {
    const dict = CATALOGS[locale];
    return (key: string, params: Record<string, string | number> = {}) => {
        const template = dict[key];
        expect(template, `Missing translation key "${key}" in locale "${locale}"`).to.be.a("string").and.not.be.empty;
        return Object.entries(params).reduce(
            (text, [name, value]) => text.split(`{${name}}`).join(String(value)),
            template,
        );
    };
}

function wrapProviders(children: React.ReactNode, mode: "light" | "dark" = "light") {
    return (
        <ThemeProvider theme={getTheme(mode)}>
            <LanguageProvider>{children}</LanguageProvider>
        </ThemeProvider>
    );
}

const MULTI_YEAR_SEASONAL_ANALYSIS: LaneSeasonalAnalysis = {
    timeZoneId: "America/New_York",
    quietWindowLocal: "02:00-05:00",
    peakWindowLocal: "12:00-16:00",
    monthsAvailable: 24,
    yearsSpanned: 2,
    sufficientForSeasonal: true,
    sufficientForYoy: true,
    peerMode: "SITE_MEDIAN",
    latestAnnualAmplitudePct: 24.6,
    priorAnnualAmplitudePct: 16.2,
    yoyAmplitudeDeltaPct: 8.4,
    sitePeerAnnualAmplitudePct: 11.2,
    peerAmplitudeRatio: 2.2,
    yoyQuietBaselineDriftPct: 13.8,
    yoyPeerNormalizedDriftPct: 11.4,
    yoyPeakFanoDelta: 0.38,
    latestPeakFanoMedian: 1.72,
    priorPeakFanoMedian: 1.34,
    latestQuietFanoMedian: 1.09,
    latestPeakToQuietDeltaPct: 16.4,
    priorPeakToQuietDeltaPct: 9.1,
    yoyNeutronBaselineDriftPct: 1.2,
    matchedYoyMonthCount: 12,
    monthlySeries: [
        {
            month: "2025-01",
            year: 2025,
            monthOfYear: 1,
            cleanHours: 640,
            gammaBgMedian: 112.0,
            quietGammaBgMedian: 110.2,
            peakGammaBgMedian: 116.5,
            peakToQuietDeltaPct: 5.7,
            sitePeerGammaMedian: 111.0,
            gammaFanoMedian: 1.06,
            quietGammaFanoMedian: 1.02,
            peakGammaFanoMedian: 1.14,
            neutronBgMedian: 1.22,
            neutronFanoMedian: 1.01,
        },
        {
            month: "2025-07",
            year: 2025,
            monthOfYear: 7,
            cleanHours: 682,
            gammaBgMedian: 126.4,
            quietGammaBgMedian: 121.0,
            peakGammaBgMedian: 132.0,
            peakToQuietDeltaPct: 9.1,
            sitePeerGammaMedian: 118.5,
            gammaFanoMedian: 1.18,
            quietGammaFanoMedian: 1.05,
            peakGammaFanoMedian: 1.34,
            neutronBgMedian: 1.24,
            neutronFanoMedian: 1.02,
        },
        {
            month: "2026-01",
            year: 2026,
            monthOfYear: 1,
            cleanHours: 655,
            gammaBgMedian: 125.0,
            quietGammaBgMedian: 123.5,
            peakGammaBgMedian: 132.4,
            peakToQuietDeltaPct: 7.2,
            sitePeerGammaMedian: 113.2,
            gammaFanoMedian: 1.12,
            quietGammaFanoMedian: 1.06,
            peakGammaFanoMedian: 1.26,
            neutronBgMedian: 1.23,
            neutronFanoMedian: 1.03,
        },
        {
            month: "2026-07",
            year: 2026,
            monthOfYear: 7,
            cleanHours: 690,
            gammaBgMedian: 148.2,
            quietGammaBgMedian: 137.7,
            peakGammaBgMedian: 160.3,
            peakToQuietDeltaPct: 16.4,
            sitePeerGammaMedian: 120.8,
            gammaFanoMedian: 1.39,
            quietGammaFanoMedian: 1.09,
            peakGammaFanoMedian: 1.72,
            neutronBgMedian: 1.25,
            neutronFanoMedian: 1.04,
        },
    ],
    yoyMonthComparisons: [
        {
            monthOfYear: 1,
            latestMonth: "2026-01",
            priorMonth: "2025-01",
            latestQuietGamma: 123.5,
            priorQuietGamma: 110.2,
            yoyBaselineDriftPct: 12.1,
            peerNormalizedDriftPct: 9.9,
            latestPeakFano: 1.26,
            priorPeakFano: 1.14,
            yoyPeakFanoDelta: 0.12,
            latestPeakToQuietDeltaPct: 7.2,
            priorPeakToQuietDeltaPct: 5.7,
        },
        {
            monthOfYear: 7,
            latestMonth: "2026-07",
            priorMonth: "2025-07",
            latestQuietGamma: 137.7,
            priorQuietGamma: 121.0,
            yoyBaselineDriftPct: 13.8,
            peerNormalizedDriftPct: 11.4,
            latestPeakFano: 1.72,
            priorPeakFano: 1.34,
            yoyPeakFanoDelta: 0.38,
            latestPeakToQuietDeltaPct: 16.4,
            priorPeakToQuietDeltaPct: 9.1,
        },
    ],
};

const SHORT_HISTORY_SEASONAL_ANALYSIS: LaneSeasonalAnalysis = {
    timeZoneId: "UTC",
    quietWindowLocal: "02:00-05:00",
    peakWindowLocal: "12:00-16:00",
    monthsAvailable: 3,
    yearsSpanned: 1,
    sufficientForSeasonal: false,
    sufficientForYoy: false,
    peerMode: "SELF_BASELINE",
    latestAnnualAmplitudePct: null,
    priorAnnualAmplitudePct: null,
    yoyAmplitudeDeltaPct: null,
    sitePeerAnnualAmplitudePct: null,
    peerAmplitudeRatio: null,
    yoyQuietBaselineDriftPct: null,
    yoyPeerNormalizedDriftPct: null,
    yoyPeakFanoDelta: null,
    latestPeakFanoMedian: 1.14,
    priorPeakFanoMedian: null,
    latestQuietFanoMedian: 1.03,
    latestPeakToQuietDeltaPct: 4.8,
    priorPeakToQuietDeltaPct: null,
    yoyNeutronBaselineDriftPct: null,
    matchedYoyMonthCount: 0,
    monthlySeries: [
        {
            month: "2026-09",
            year: 2026,
            monthOfYear: 9,
            cleanHours: 610,
            gammaBgMedian: 118.0,
            quietGammaBgMedian: 116.2,
            peakGammaBgMedian: 121.5,
            peakToQuietDeltaPct: 4.6,
            sitePeerGammaMedian: null,
            gammaFanoMedian: 1.07,
            quietGammaFanoMedian: 1.02,
            peakGammaFanoMedian: 1.13,
        },
        {
            month: "2026-10",
            year: 2026,
            monthOfYear: 10,
            cleanHours: 635,
            gammaBgMedian: 119.4,
            quietGammaBgMedian: 117.1,
            peakGammaBgMedian: 122.9,
            peakToQuietDeltaPct: 5.0,
            sitePeerGammaMedian: null,
            gammaFanoMedian: 1.08,
            quietGammaFanoMedian: 1.04,
            peakGammaFanoMedian: 1.15,
        },
        {
            month: "2026-11",
            year: 2026,
            monthOfYear: 11,
            cleanHours: 620,
            gammaBgMedian: 118.7,
            quietGammaBgMedian: 116.8,
            peakGammaBgMedian: 122.4,
            peakToQuietDeltaPct: 4.8,
            sitePeerGammaMedian: null,
            gammaFanoMedian: 1.06,
            quietGammaFanoMedian: 1.03,
            peakGammaFanoMedian: 1.14,
        },
    ],
    yoyMonthComparisons: [],
};

function buildSeasonalIndicator(
    metrics: Record<string, string | number | boolean | null>,
    advisorId = "rapiscan-rpm",
): DiagnosticIndicator {
    return {
        indicatorId: "ind-gamma-seasonal-07",
        dtcCode: "DIAG-GAMMA-SEASONAL",
        domain: "SENSORS",
        severity: "MAINTENANCE",
        subsystemType: "GAMMA",
        targetUid: "urn:osh:system:lane:lane-07",
        targetLabel: "Lane07",
        equipmentFamily: "RAPISCAN_RPM",
        advisorId,
        ruleId: "oscar.builtin.gamma.seasonal-yoy-stability",
        ruleVersion: "4.1.2",
        state: "ACTIVE",
        firstSeenAt: "2026-07-01T06:00:00Z",
        lastSeenAt: "2026-07-31T18:00:00Z",
        resolvedAt: null,
        occurrenceCount: 12,
        windowDays: 365,
        observedText: "Raw English seasonal text that must be localized in non-English locales.",
        operatorImpact: "Raw English seasonal impact.",
        possibleCauses: ["Raw English seasonal cause"],
        recommendedChecks: ["Raw English seasonal check"],
        reachbackNotes: "Raw English seasonal reachback",
        referenceTags: ["SEASONAL-STABILITY", "YOY-AGING", "THERMAL-SENSITIVITY", "FANO-TREND"],
        metrics,
    };
}

describe("Seasonal & Year-over-Year Analysis UI + DIAG-GAMMA-SEASONAL 4-Language Localization", () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.localStorage.setItem("language", "en");
    });

    it("enforces exact 4-locale key and placeholder parity across en, es, fr, and el", () => {
        const enKeys = Object.keys(enCatalog).sort();
        const extractPlaceholders = (s: string) =>
            Array.from(s.matchAll(/\{([^}]+)\}/g)).map((m) => m[1]).sort().join(",");
        const seasonalKeySet = new Set(
            enKeys.filter((k) =>
                k.startsWith("diagSeasonal")
                || k.startsWith("diagObsSeasonal")
                || k.startsWith("diagAdvRapSeasonal")
                || k.startsWith("diagAdvGenSeasonal")
                || [
                    "diagDtcTitleGammaSeasonal",
                    "diagRuleDescGammaSeasonal",
                    "diagTagSeasonalStability",
                    "diagTagYoyAging",
                    "diagTagThermalSensitivity",
                    "diagTagFanoTrend",
                ].includes(k),
            ),
        );
        expect(seasonalKeySet.size).to.be.greaterThan(80);

        const errors: string[] = [];
        (["es", "fr", "el"] as const).forEach((locale) => {
            const cat = CATALOGS[locale];
            const localeKeys = Object.keys(cat).sort();
            if (localeKeys.length !== enKeys.length || localeKeys.some((k, idx) => k !== enKeys[idx])) {
                errors.push(`Key set mismatch for ${locale}`);
            }
            for (const key of enKeys) {
                const val = cat[key];
                if (typeof val !== "string" || val.trim().length === 0) {
                    errors.push(`Empty value for ${locale}.${key}`);
                    continue;
                }
                if (extractPlaceholders(val) !== extractPlaceholders(enCatalog[key])) {
                    errors.push(`Placeholder mismatch for ${locale}.${key}`);
                }
                if (seasonalKeySet.has(key) && val === enCatalog[key]) {
                    errors.push(`Untranslated English string for ${locale}.${key}`);
                }
            }
        });
        expect(errors, errors.join("\n")).to.deep.equal([]);
    });

    it("localizes DIAG-GAMMA-SEASONAL across en, es, fr, el for all 4 trigger paths, combined/fallback paths, tags, rules, and advisors", () => {
        const ruleSummary: AssessmentRuleSummary = {
            ruleId: "oscar.builtin.gamma.seasonal-yoy-stability",
            version: "4.1.2",
            displayName: "Seasonal / YoY Gamma Stability",
            description: "Raw English rule description",
            targetDtc: "DIAG-GAMMA-SEASONAL",
            priority: 40,
            builtIn: true,
            enabled: true,
            supportedFamilies: ["RAPISCAN_RPM", "ASPECT_RPM"],
            parameters: [],
        };

        const scenarios: Array<{name: string; metrics: Record<string, string | number | boolean | null>; expectedPatterns: RegExp[]}> = [
            {
                name: "YOY_BASELINE_DRIFT",
                metrics: {
                    triggerPath: "YOY_BASELINE_DRIFT",
                    yoyPeerNormalizedDriftPct: 11.4,
                    matchedYoyMonthCount: 12,
                    // Healthy contextual metrics must not leak as triggered clauses
                    latestAnnualAmplitudePct: 8.1,
                    yoyPeakFanoDelta: 0.03,
                },
                expectedPatterns: [/11\.4\s*%/, /\b12\b/],
            },
            {
                name: "SEASONAL_AMPLITUDE",
                metrics: {
                    triggerPath: "SEASONAL_AMPLITUDE",
                    latestAnnualAmplitudePct: 24.6,
                    peerAmplitudeRatio: 2.2,
                },
                expectedPatterns: [/24\.6\s*%/, /2\.2×/],
            },
            {
                name: "SEASONAL_AMPLITUDE_GROWTH",
                metrics: {
                    triggerPath: "SEASONAL_AMPLITUDE_GROWTH",
                    yoyAmplitudeDeltaPct: 8.4,
                    priorAnnualAmplitudePct: 16.2,
                    latestAnnualAmplitudePct: 24.6,
                },
                expectedPatterns: [/\+8\.4/, /16\.2\s*%/, /24\.6\s*%/],
            },
            {
                name: "YOY_FANO_DEGRADATION",
                metrics: {
                    triggerPath: "YOY_FANO_DEGRADATION",
                    yoyPeakFanoDelta: 0.38,
                    priorPeakFanoMedian: 1.34,
                    latestPeakFanoMedian: 1.72,
                },
                expectedPatterns: [/\+0\.38/, /1\.34/, /1\.72/],
            },
            {
                name: "COMBINED",
                metrics: {
                    triggerPath: "YOY_BASELINE_DRIFT+YOY_FANO_DEGRADATION",
                    yoyQuietBaselineDriftPct: -12.5,
                    matchedYoyMonthCount: 10,
                    yoyPeakFanoDelta: 0.41,
                    priorPeakFanoMedian: 1.20,
                    latestPeakFanoMedian: 1.61,
                },
                expectedPatterns: [/12\.5\s*%/, /\b10\b/, /\+0\.41/, /1\.61/],
            },
            {
                name: "FALLBACK_MONTHS",
                metrics: {
                    monthsAvailable: 18,
                },
                expectedPatterns: [/\b18\b/],
            },
        ];

        (["en", "es", "fr", "el"] as const).forEach((locale) => {
            const t = makeTranslator(locale);

            const title = formatDtcTitle("DIAG-GAMMA-SEASONAL", t);
            expect(title).to.not.include("DIAG-GAMMA-SEASONAL");
            expect(title).to.not.match(/^diag[A-Z]/);

            expect(formatRuleDisplayName(ruleSummary, t, locale)).to.equal(title);
            const ruleDesc = formatRuleDescription(ruleSummary, t, locale);
            expect(ruleDesc).to.not.equal("Raw English rule description");
            expect(ruleDesc).to.not.match(/\{[^}]+\}/);

            ["SEASONAL-STABILITY", "YOY-AGING", "THERMAL-SENSITIVITY", "FANO-TREND"].forEach((tag) => {
                const localizedTag = formatReferenceTag(tag, t);
                expect(localizedTag, `Raw tag returned for ${tag} in ${locale}`).to.not.equal(tag);
                expect(localizedTag).to.not.match(/^diagTag/);
            });

            scenarios.forEach(({name, metrics, expectedPatterns}) => {
                const ind = buildSeasonalIndicator(metrics, "rapiscan-rpm");
                const observed = formatObservedTelemetry(ind, t, locale);
                expect(observed, `${locale} ${name} observed`).to.not.include("Raw English");
                expect(observed, `${locale} ${name} uninterpolated placeholder`).to.not.match(/\{[^}]+\}/);
                expect(observed, `${locale} ${name} raw key`).to.not.match(/\bdiag[A-Z]\w+\b/);
                expectedPatterns.forEach((pattern) => {
                    expect(observed, `${locale} ${name} missing ${pattern}`).to.match(pattern);
                });
                if (name === "YOY_BASELINE_DRIFT") {
                    expect(observed).to.not.include("8.1");
                    expect(observed).to.not.include("0.03");
                }
            });

            (["rapiscan-rpm", "aspect-yantar", "generic-fallback"] as const).forEach((advisorId) => {
                const ind = buildSeasonalIndicator(
                    {
                        triggerPath: "YOY_FANO_DEGRADATION",
                        yoyPeakFanoDelta: 0.38,
                        priorPeakFanoMedian: 1.34,
                        latestPeakFanoMedian: 1.72,
                    },
                    advisorId,
                );
                const guidance = resolveLocalizedGuidance(ind, t, locale);
                expect(guidance.operatorImpact).to.be.a("string").and.not.include("Raw English");
                expect(guidance.possibleCauses.length).to.be.greaterThan(0);
                expect(guidance.recommendedChecks.length).to.be.greaterThan(0);
                expect(guidance.reachbackNotes).to.be.a("string").and.not.include("Raw English");
                for (const text of [
                    guidance.operatorImpact,
                    ...guidance.possibleCauses,
                    ...guidance.recommendedChecks,
                    guidance.reachbackNotes ?? "",
                ]) {
                    expect(text).to.not.match(/\{[^}]+\}/);
                    expect(text).to.not.match(/\bdiag[A-Z]\w+\b/);
                }
            });
        });

        // Verify live UI rendering of DIAG-GAMMA-SEASONAL card inside SubsystemDiagnosticsConsole in Greek
        const diagPayload: SubsystemDiagnosticsResponse = {
            schemaVersion: 1,
            generatedAt: "2026-07-31T18:05:00Z",
            windowDays: 365,
            activeWeatherNotice: null,
            exceptionStrip: {
                camerasDown: 0,
                rpmsOffline: 0,
                tampersActive: 0,
                activeMaintenanceCount: 1,
                criticalMaintenanceCount: 0,
                advisoryCount: 0,
                mobileWarningsCount: 0,
                hostWarningsCount: 0,
                affectedSummary: [],
            },
            fleetMatrix: {days: [], rows: []},
            correlatedOutageGroups: [],
            mobileUnits: [],
            hostSnapshot: {configured: false, available: false, stale: false},
            indicators: [
                buildSeasonalIndicator({
                    triggerPath: "SEASONAL_AMPLITUDE_GROWTH",
                    yoyAmplitudeDeltaPct: 8.4,
                    priorAnnualAmplitudePct: 16.2,
                    latestAnnualAmplitudePct: 24.6,
                }),
            ],
            serviceAnnotations: [],
            advisors: [{advisorId: "rapiscan-rpm", displayName: "Rapiscan / TSA RPM Advisor", supportedFamilies: ["RAPISCAN_RPM"]}],
        };

        window.localStorage.setItem("language", "el");
        cy.mount(wrapProviders(
            <SubsystemDiagnosticsConsole
                initialData={diagPayload}
                sectionMode="issues"
                hideBackfillBanner
            />,
        ));
        cy.get('[data-testid="dtc-card-DIAG-GAMMA-SEASONAL-Lane07"]').should("be.visible").within(() => {
            cy.get("> summary").should("contain.text", "Εποχική ή ετήσια μεταβολή σταθερότητας υποβάθρου γάμμα");
            cy.get('[data-testid="dtc-observed-telemetry"]')
                .should("contain.text", "+8.4")
                .and("contain.text", "16.2")
                .and("contain.text", "24.6")
                .and("not.contain.text", "Raw English");
            cy.contains("Εποχική σταθερότητα").should("be.visible");
            cy.contains("Τάση διασποράς Fano").should("be.visible");
        });
    });

    it("renders nothing when seasonalAnalysis is null or undefined for full backward compatibility", () => {
        cy.mount(wrapProviders(
            <div data-testid="null-wrapper">
                <SeasonalYoyAnalysisCard analysis={null} laneLabel="Lane07"/>
                <SeasonalYoyAnalysisCard analysis={undefined} laneLabel="Lane07"/>
            </div>,
        ));
        cy.get('[data-testid="null-wrapper"]').should("exist");
        cy.get('[data-testid="seasonal-yoy-analysis-card"]').should("not.exist");
    });

    it("renders multi-year SeasonalYoyAnalysisCard with 4 KPI tiles, Fano tooltip, Baseline & Thermal SVG chart, and YoY Fano + Table tab", () => {
        cy.mount(wrapProviders(
            <SeasonalYoyAnalysisCard analysis={MULTI_YEAR_SEASONAL_ANALYSIS} laneLabel="Lane07"/>,
            "light",
        ));

        cy.get('[data-testid="seasonal-yoy-analysis-card"]').should("be.visible");
        cy.get('[data-testid="seasonal-yoy-progress-notice"]').should("not.exist");
        cy.get('[data-testid="seasonal-window-subtitle"]')
            .should("contain.text", "America/New_York")
            .and("contain.text", "02:00-05:00")
            .and("contain.text", "12:00-16:00");
        cy.get('[data-testid="seasonal-peer-mode-chip"]').should("contain.text", "Site Peer Envelope");
        cy.get('[data-testid="seasonal-coverage-chip"]').should("contain.text", "24 mo / 2 yr");

        // 4 KPI summary tiles
        cy.get('[data-testid="seasonal-kpi-amplitude"]')
            .should("contain.text", "24.6%")
            .and("contain.text", "+8.4 pp YoY")
            .and("contain.text", "2.2× site peers");
        cy.get('[data-testid="seasonal-kpi-yoy-drift"]')
            .should("contain.text", "+11.4%")
            .and("contain.text", "12 matched mo")
            .and("contain.text", "+13.8%");
        cy.get('[data-testid="seasonal-kpi-thermal-shift"]')
            .should("contain.text", "+16.4%")
            .and("contain.text", "+9.1%");
        cy.get('[data-testid="seasonal-kpi-peak-fano"]')
            .should("contain.text", "1.72")
            .and("contain.text", "1.34")
            .and("contain.text", "+0.38");

        // Accessible tooltip explaining stationary within-hour 1 Hz Fano
        cy.get('[data-testid="seasonal-fano-info-btn"]').focus();
        cy.contains("stationary within-hour 1 Hz Fano").should("be.visible");

        // Tab 1: Baseline & Thermal SVG chart
        cy.get('[data-testid="seasonal-tab-baseline"]').should("have.attr", "aria-selected", "true");
        cy.get('[data-testid="seasonal-baseline-chart"]').should("be.visible").within(() => {
            cy.get('[data-testid="seasonal-baseline-quiet-line"]').should("exist");
            cy.get('[data-testid="seasonal-baseline-peak-line"]').should("exist");
            cy.get('[data-testid="seasonal-baseline-peer-line"]').should("exist");
            cy.get('[data-testid="seasonal-baseline-point-2026-07"]')
                .should("have.attr", "aria-label")
                .and("include", "137.7")
                .and("include", "160.3")
                .and("include", "+16.4%")
                .and("include", "690h");
        });

        // Switch to Tab 2: YoY Fano & Table
        cy.get('[data-testid="seasonal-tab-fano"]').click().should("have.attr", "aria-selected", "true");
        cy.get('[data-testid="seasonal-fano-chart"]').should("be.visible").within(() => {
            cy.get('[data-testid="seasonal-fano-peak-line"]').should("exist");
            cy.get('[data-testid="seasonal-fano-quiet-line"]').should("exist");
            cy.get('[data-testid="seasonal-fano-ref-ideal"]').should("contain.text", "1.0");
            cy.get('[data-testid="seasonal-fano-ref-advisory"]').should("contain.text", "1.6");
            cy.get('[data-testid="seasonal-fano-point-2026-07"]').should("exist");
        });

        // Same-Month YoY Comparison Table
        cy.get('[data-testid="seasonal-yoy-table"]').should("be.visible").within(() => {
            cy.get("caption").should("contain.text", "2 matched months");
            cy.get('thead th[scope="col"]').should("have.length", 6);
            cy.get('tbody th[scope="row"]').should("have.length", 2);
            cy.contains("2026-07 / 2025-07").should("be.visible");
            cy.contains("+13.8%").should("be.visible");
            cy.contains("+11.4%").should("be.visible");
            cy.contains("+0.38").should("be.visible");
        });
    });

    it("renders graceful < 9 months progress notice in dark mode while still plotting available months", () => {
        cy.mount(wrapProviders(
            <SeasonalYoyAnalysisCard analysis={SHORT_HISTORY_SEASONAL_ANALYSIS} laneLabel="Lane03"/>,
            "dark",
        ));

        cy.get('[data-testid="seasonal-yoy-analysis-card"]').should("be.visible");
        cy.get('[data-testid="seasonal-yoy-progress-notice"]')
            .should("be.visible")
            .and("contain.text", "3 of 9 months")
            .and("contain.text", "3/9 · 3/12");
        cy.get('[data-testid="seasonal-yoy-progress-notice"] [role="progressbar"]')
            .should("have.attr", "aria-valuenow", "33");
        cy.get('[data-testid="seasonal-peer-mode-chip"]').should("contain.text", "Self Baseline");
        cy.get('[data-testid="seasonal-coverage-chip"]').should("contain.text", "3 mo / 1 yr");

        // Still renders the 3 available monthly data points on Tab 1
        cy.get('[data-testid="seasonal-baseline-chart"]').should("be.visible").within(() => {
            cy.get('[data-testid="seasonal-baseline-point-2026-09"]').should("exist");
            cy.get('[data-testid="seasonal-baseline-point-2026-10"]').should("exist");
            cy.get('[data-testid="seasonal-baseline-point-2026-11"]').should("exist");
            cy.get('[data-testid="seasonal-baseline-peer-line"]').should("not.exist");
        });

        // Tab 2 shows Fano chart for the 3 months and calm empty YoY table notice
        cy.get('[data-testid="seasonal-tab-fano"]').click();
        cy.get('[data-testid="seasonal-fano-chart"]').should("be.visible");
        cy.get('[data-testid="seasonal-yoy-table-empty"]').should("be.visible");
        cy.get('[data-testid="seasonal-yoy-table"]').should("not.exist");
    });

    it("integrates SeasonalYoyAnalysisCard inside LaneLongTermHealthSection alongside DiurnalClockHeatmap", () => {
        const trendsWithSeasonal: LaneHealthTrendsResponse = {
            schemaVersion: 1,
            laneUid: "urn:osh:system:lane:lane-07",
            laneLabel: "Lane07",
            equipmentFamily: "RAPISCAN_RPM",
            days: 30,
            peerMode: "SITE_MEDIAN",
            laneSeries: [
                {bucketHourUtc: "2026-07-30T00:00:00Z", gammaBgMean: 135.2, neutronBgMean: 1.24},
                {bucketHourUtc: "2026-07-30T15:00:00Z", gammaBgMean: 162.1, neutronBgMean: 1.26},
            ],
            sitePeerRibbon: [
                {bucketHourUtc: "2026-07-30T00:00:00Z", p25: 118, p50: 120, p75: 123},
                {bucketHourUtc: "2026-07-30T15:00:00Z", p25: 119, p50: 121, p75: 124},
            ],
            diurnalMatrix: {
                dates: ["2026-07-29", "2026-07-30"],
                hoursUtc: [0, 6, 12, 18],
                deltaPctGrid: [
                    [0.2, 1.1, 14.5, 4.2],
                    [-0.4, 0.8, 16.2, 3.8],
                ],
            },
            seasonalAnalysis: MULTI_YEAR_SEASONAL_ANALYSIS,
            faultBarcodeTicks: [],
            serviceAnnotations: [],
            indicators: [
                buildSeasonalIndicator({
                    triggerPath: "YOY_BASELINE_DRIFT",
                    yoyPeerNormalizedDriftPct: 11.4,
                    matchedYoyMonthCount: 12,
                }),
            ],
        };

        cy.mount(wrapProviders(
            <LaneLongTermHealthSection
                laneUid="urn:osh:system:lane:lane-07"
                laneLabel="Lane07"
                initialTrends={trendsWithSeasonal}
            />,
        ));

        // Auto-expands on active MAINTENANCE DIAG-GAMMA-SEASONAL issue and displays both Diurnal and Seasonal cards
        cy.get('[data-testid="lane-diurnal-heatmap"]').should("be.visible");
        cy.get('[data-testid="seasonal-yoy-analysis-card"]').should("be.visible");

        // Backward compatibility: omitting seasonalAnalysis omits the card while preserving Diurnal
        cy.mount(wrapProviders(
            <LaneLongTermHealthSection
                laneUid="urn:osh:system:lane:lane-07"
                laneLabel="Lane07"
                initialTrends={{...trendsWithSeasonal, seasonalAnalysis: null}}
            />,
        ));
        cy.get('[data-testid="lane-diurnal-heatmap"]').should("be.visible");
        cy.get('[data-testid="seasonal-yoy-analysis-card"]').should("not.exist");
    });
});
