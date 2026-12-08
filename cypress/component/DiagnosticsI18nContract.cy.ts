/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {
    formatObservedTelemetry,
    resolveLocalizedGuidance,
    type TranslateFn,
} from "../../src/lib/data/oscar/diagnosticsI18n";
import type {DiagnosticIndicator} from "../../src/lib/data/oscar/SubsystemDiagnosticsApi";
import type {Locale} from "../../src/app/contexts/LanguageContext";
import {interpolateTemplate, SUPPORTED_LOCALES} from "../../src/lib/i18n/localeRegistry";

import enDiag from "../../src/locales/en/diagnostics.json";
import esDiag from "../../src/locales/es/diagnostics.json";
import frDiag from "../../src/locales/fr/diagnostics.json";
import elDiag from "../../src/locales/el/diagnostics.json";
import zhDiag from "../../src/locales/zh/diagnostics.json";
import hiDiag from "../../src/locales/hi/diagnostics.json";
import arDiag from "../../src/locales/ar/diagnostics.json";
import bnDiag from "../../src/locales/bn/diagnostics.json";
import ptDiag from "../../src/locales/pt/diagnostics.json";
import ruDiag from "../../src/locales/ru/diagnostics.json";
import urDiag from "../../src/locales/ur/diagnostics.json";

const DIAG_PACKS: Record<Locale, Record<string, string>> = {
    en: enDiag,
    es: esDiag,
    fr: frDiag,
    el: elDiag,
    zh: zhDiag,
    hi: hiDiag,
    ar: arDiag,
    bn: bnDiag,
    pt: ptDiag,
    ru: ruDiag,
    ur: urDiag,
};

function makeTranslator(locale: Locale): TranslateFn {
    const pack = DIAG_PACKS[locale];
    return (key: string, params: Record<string, string | number> = {}) => {
        const template = pack[key] ?? enDiag[key as keyof typeof enDiag] ?? key;
        return interpolateTemplate(template, params);
    };
}

function makeBaseIndicator(overrides: Partial<DiagnosticIndicator>): DiagnosticIndicator {
    return {
        indicatorId: "ind-contract-test",
        dtcCode: "DIAG-HOST-STORAGE-THERMAL",
        domain: "HOST",
        severity: "MAINTENANCE",
        subsystemType: "STORAGE",
        targetUid: "host:server",
        targetLabel: "OSCAR Host Server",
        equipmentFamily: "HOST_SERVER",
        advisorId: "host-ups",
        ruleId: "oscar.builtin.host.storage-thermal-and-tls",
        ruleVersion: "4.1.0",
        state: "ACTIVE",
        firstSeenAt: "2026-12-01T00:00:00Z",
        lastSeenAt: "2026-12-07T00:00:00Z",
        resolvedAt: null,
        occurrenceCount: 1,
        windowDays: 30,
        observedText: "Raw backend fallback text",
        operatorImpact: "Raw backend impact",
        possibleCauses: ["Raw backend cause"],
        recommendedChecks: ["Raw backend check"],
        reachbackNotes: "Raw backend reachback",
        referenceTags: [],
        metrics: {},
        ...overrides,
    };
}

const TEST_LOCALES: Locale[] = ["en", "ar", "zh"];

describe("ORNL/oscar#224 Diagnostics i18n REST Metric Contract & Telemetry Accuracy", () => {
    it("emits ZERO SMART/NVMe warnings or causes for live Windows 11 stale-backup payload (nvmeIssue: false, nvmeWearPct: 0.0)", () => {
        const indicator = makeBaseIndicator({
            dtcCode: "DIAG-HOST-STORAGE-THERMAL",
            metrics: {
                nvmeIssue: false,
                nvmeWearPct: 0.0,
                thermalThrottle: false,
                thermalThrottleHours24h: 0,
                diskPressure: false,
                diskUsedPct: 54.1,
                staleBackup: true,
                backupAgeHours: 72.5,
                tlsExpiring: false,
                tlsDaysRemaining: 803,
            },
        });

        for (const loc of TEST_LOCALES) {
            const t = makeTranslator(loc);
            const observed = formatObservedTelemetry(indicator, t, loc);
            const guidance = resolveLocalizedGuidance(indicator, t, loc);

            expect(observed, `${loc} observed includes backup age`).to.include("72.5");
            expect(observed, `${loc} observed omits SMART/NVMe`).to.not.match(/SMART|NVMe|0\.0%/i);
            expect(observed, `${loc} observed omits disk/TLS`).to.not.match(/54\.1|803|TLS/);
            expect(observed, `${loc} observed has no unresolved placeholders`).to.not.match(/\{[A-Za-z0-9_]+\}/);

            expect(guidance.possibleCauses, `${loc} single backup cause`).to.deep.equal([
                t("diagAdvHostStorCauseBackup"),
            ]);
            expect(guidance.recommendedChecks, `${loc} single backup check`).to.deep.equal([
                t("diagAdvHostStorCheckBackup"),
            ]);
            expect(guidance.possibleCauses.join(" "), `${loc} no SMART cause`).to.not.include(
                t("diagAdvHostStorCauseSmart"),
            );
            expect(guidance.recommendedChecks.join(" "), `${loc} no SMART check`).to.not.include(
                t("diagAdvHostStorCheckSmart"),
            );
        }
    });

    it("suppresses healthy NIC and UFF contextual metrics when nicIssue/uffIssue are false", () => {
        const indicator = makeBaseIndicator({
            dtcCode: "DIAG-NET-CORRELATED-DROP",
            domain: "NETWORK",
            subsystemType: "NETWORK",
            targetUid: "site:network",
            targetLabel: "Site Network & Uplinks",
            equipmentFamily: "NETWORK_SWITCH",
            ruleId: "oscar.builtin.network.correlated-outage",
            metrics: {
                correlatedBurst: false,
                burstLanes: 0,
                nicIssue: false,
                nicSpeedMbps: 1000,
                nicLinkDowngraded: false,
                nicErrors24h: 0,
                nicDropped24h: 12,
                nicCarrierChanges24h: 1,
                ntpDrift: true,
                ntpOffsetMs: 920.0,
                uffIssue: false,
                uffErrors: 0,
                uffLatencyMs: 29.0,
                tunnelChurn: false,
                tunnelDrops24h: 0,
            },
        });

        for (const loc of TEST_LOCALES) {
            const t = makeTranslator(loc);
            const observed = formatObservedTelemetry(indicator, t, loc);
            const guidance = resolveLocalizedGuidance(indicator, t, loc);

            expect(observed, `${loc} observed includes NTP offset`).to.include("920");
            expect(observed, `${loc} observed omits healthy NIC 1000 Mbps`).to.not.include("1000");
            expect(observed, `${loc} observed omits healthy UFF 29 ms`).to.not.include("29");
            expect(observed, `${loc} observed omits UFF`).to.not.include("UFF");

            expect(guidance.possibleCauses).to.deep.equal([t("diagAdvHostNetCauseNtp")]);
            expect(guidance.recommendedChecks).to.deep.equal([t("diagAdvHostNetCheckNtp")]);
        }
    });

    it("suppresses sub-threshold UPS brownouts and outages when brownoutBurst/outageBurst are false", () => {
        const indicator = makeBaseIndicator({
            dtcCode: "DIAG-UPS-POWER-QUALITY",
            domain: "HOST",
            subsystemType: "UPS",
            targetUid: "host:ups",
            targetLabel: "Host UPS Power Protection",
            equipmentFamily: "UPS_POWER",
            ruleId: "oscar.builtin.host.ups-power-quality",
            metrics: {
                replaceBattery: true,
                brownoutBurst: false,
                brownouts30d: 1,
                outageBurst: false,
                outages7d: 1,
                outages30d: 2,
                runtimeDecay: false,
                upsRuntimeDecayPct: 3.5,
            },
        });

        for (const loc of TEST_LOCALES) {
            const t = makeTranslator(loc);
            const observed = formatObservedTelemetry(indicator, t, loc);
            const guidance = resolveLocalizedGuidance(indicator, t, loc);

            expect(observed).to.include(t("diagObsUpsReplaceBattery"));
            expect(observed).to.not.include("3.5");
            expect(observed).to.not.include(t("diagObsUpsBrownouts", {count: "1"}));
            expect(observed).to.not.include(t("diagObsUpsOutages", {count7d: "1", count30d: "2"}));
            expect(guidance.possibleCauses).to.deep.equal([t("diagAdvUpsCauseReplace")]);
            expect(guidance.recommendedChecks).to.deep.equal([t("diagAdvUpsCheckReplace")]);
        }
    });

    it("renders accurate DIAG-NET-CORRELATED-DROP NIC sub-reasons (downgrade, carrier flaps, RX drops, errors) without bogus 1000 Mbps / 0 errors", () => {
        const dropsAndFlaps = makeBaseIndicator({
            dtcCode: "DIAG-NET-CORRELATED-DROP",
            domain: "NETWORK",
            subsystemType: "NETWORK",
            targetUid: "site:network",
            targetLabel: "Site Network & Uplinks",
            equipmentFamily: "NETWORK_SWITCH",
            ruleId: "oscar.builtin.network.correlated-outage",
            metrics: {
                correlatedBurst: false,
                nicIssue: true,
                nicSpeedMbps: 1000,
                nicLinkDowngraded: false,
                nicErrors24h: 0,
                nicCarrierChanges24h: 5,
                nicDropped24h: 65000,
                ntpDrift: false,
                uffIssue: false,
                tunnelChurn: false,
            },
        });

        const linkDowngrade = makeBaseIndicator({
            dtcCode: "DIAG-NET-CORRELATED-DROP",
            domain: "NETWORK",
            subsystemType: "NETWORK",
            targetUid: "site:network",
            targetLabel: "Site Network & Uplinks",
            equipmentFamily: "NETWORK_SWITCH",
            ruleId: "oscar.builtin.network.correlated-outage",
            metrics: {
                correlatedBurst: false,
                nicIssue: true,
                nicLinkDowngraded: true,
                nicPriorSpeedMbps: 1000,
                nicSpeedMbps: 100,
                nicErrors24h: 0,
                nicCarrierChanges24h: 0,
                nicDropped24h: 0,
                ntpDrift: false,
                uffIssue: false,
                tunnelChurn: false,
            },
        });

        for (const loc of TEST_LOCALES) {
            const t = makeTranslator(loc);

            const obsDrops = formatObservedTelemetry(dropsAndFlaps, t, loc);
            expect(obsDrops, `${loc} drops+flaps includes carrier changes`).to.include("5");
            expect(obsDrops, `${loc} drops+flaps includes RX drops`).to.include("65000");
            expect(obsDrops, `${loc} drops+flaps never renders bogus 1000 Mbps`).to.not.include("1000");
            expect(obsDrops, `${loc} drops+flaps never renders bogus 0 errors`).to.not.include(
                t("diagObsNetNic", {speedMbps: "1000", errors: "0"}),
            );

            const obsDown = formatObservedTelemetry(linkDowngrade, t, loc);
            expect(obsDown, `${loc} downgrade includes prior 1000`).to.include("1000");
            expect(obsDown, `${loc} downgrade includes current 100`).to.include("100");
            expect(obsDown, `${loc} downgrade omits 0 errors`).to.not.include("0 hardware");
            expect(obsDown, `${loc} downgrade has no unresolved placeholders`).to.not.match(/\{[A-Za-z0-9_]+\}/);
        }
    });

    it("reads canonical seasonalAmplitudePct and priorSeasonalAmplitudePct in DIAG-GAMMA-SEASONAL", () => {
        const ampGrowth = makeBaseIndicator({
            dtcCode: "DIAG-GAMMA-SEASONAL",
            domain: "SENSORS",
            subsystemType: "GAMMA",
            targetUid: "urn:osh:system:lane:lane-07",
            targetLabel: "Lane07",
            equipmentFamily: "RAPISCAN_RPM",
            advisorId: "rapiscan-rpm",
            ruleId: "oscar.builtin.gamma.seasonal-stability",
            metrics: {
                triggerPath: "SEASONAL_AMPLITUDE_GROWTH",
                monthsAvailable: 24,
                seasonalAmplitudePct: 31.4,
                priorSeasonalAmplitudePct: 18.2,
                yoyAmplitudeDeltaPct: 13.2,
            },
        });

        const ampOnly = makeBaseIndicator({
            dtcCode: "DIAG-GAMMA-SEASONAL",
            domain: "SENSORS",
            subsystemType: "GAMMA",
            targetUid: "urn:osh:system:lane:lane-07",
            targetLabel: "Lane07",
            equipmentFamily: "RAPISCAN_RPM",
            advisorId: "rapiscan-rpm",
            ruleId: "oscar.builtin.gamma.seasonal-stability",
            metrics: {
                triggerPath: "SEASONAL_AMPLITUDE",
                monthsAvailable: 12,
                seasonalAmplitudePct: 29.6,
                peerAmplitudeRatio: 2.8,
            },
        });

        for (const loc of TEST_LOCALES) {
            const t = makeTranslator(loc);
            const obsGrowth = formatObservedTelemetry(ampGrowth, t, loc);
            expect(obsGrowth).to.include("13.2");
            expect(obsGrowth).to.include("18.2");
            expect(obsGrowth).to.include("31.4");

            const obsAmp = formatObservedTelemetry(ampOnly, t, loc);
            expect(obsAmp).to.include("29.6");
            expect(obsAmp).to.include("2.8");
        }
    });

    it("renders USB backup SSD wear cleanly both when USB-only and alongside NVMe telemetry", () => {
        const usbOnly = makeBaseIndicator({
            dtcCode: "DIAG-HOST-STORAGE-THERMAL",
            metrics: {
                nvmeIssue: true,
                usbBackupWearPct: 86.5,
                thermalThrottle: false,
                diskPressure: false,
                staleBackup: false,
                tlsExpiring: false,
            },
        });

        const nvmeAndUsb = makeBaseIndicator({
            dtcCode: "DIAG-HOST-STORAGE-THERMAL",
            metrics: {
                nvmeIssue: true,
                nvmeWearPct: 12.0,
                nvmeSparePct: 98.0,
                nvmeMediaErrors: 0,
                usbBackupWearPct: 85.0,
                thermalThrottle: false,
                diskPressure: false,
                staleBackup: false,
                tlsExpiring: false,
            },
        });

        for (const loc of TEST_LOCALES) {
            const t = makeTranslator(loc);
            const obsUsbOnly = formatObservedTelemetry(usbOnly, t, loc);
            expect(obsUsbOnly, `${loc} USB-only includes 86.5%`).to.include("86.5%");
            expect(obsUsbOnly, `${loc} USB-only includes USB`).to.include("USB");
            expect(obsUsbOnly, `${loc} USB-only never displays NVMe or —%`).to.not.match(/NVMe|—%/);

            const obsBoth = formatObservedTelemetry(nvmeAndUsb, t, loc);
            expect(obsBoth, `${loc} combined includes NVMe 12.0%`).to.include("12.0%");
            expect(obsBoth, `${loc} combined includes spare 98.0%`).to.include("98.0%");
            expect(obsBoth, `${loc} combined includes USB 85.0%`).to.include("85.0%");
            expect(obsBoth, `${loc} combined includes USB`).to.include("USB");
        }
    });

    it("collects BOTH rateShift and abnormalFano in DIAG-NEUTRON-DRIFT when both trigger together", () => {
        const dualTrigger = makeBaseIndicator({
            dtcCode: "DIAG-NEUTRON-DRIFT",
            domain: "SENSORS",
            subsystemType: "NEUTRON",
            targetUid: "urn:osh:system:lane:lane-03",
            targetLabel: "Lane03",
            equipmentFamily: "RAPISCAN_RPM",
            advisorId: "rapiscan-rpm",
            ruleId: "oscar.builtin.neutron.baseline-drift",
            metrics: {
                rateShift: true,
                shiftPct: 35.0,
                baselineMean: 1.0,
                recentMean: 1.35,
                abnormalFano: true,
                abnormalFanoHours: 30,
                worstFano: 4.2,
            },
        });

        const shiftOnlyWithSubthresholdFano = makeBaseIndicator({
            dtcCode: "DIAG-NEUTRON-DRIFT",
            domain: "SENSORS",
            subsystemType: "NEUTRON",
            targetUid: "urn:osh:system:lane:lane-03",
            targetLabel: "Lane03",
            equipmentFamily: "RAPISCAN_RPM",
            advisorId: "rapiscan-rpm",
            ruleId: "oscar.builtin.neutron.baseline-drift",
            metrics: {
                rateShift: true,
                shiftPct: 32.0,
                baselineMean: 1.0,
                recentMean: 1.32,
                abnormalFano: false,
                abnormalFanoHours: 5,
                worstFano: 3.4,
            },
        });

        for (const loc of TEST_LOCALES) {
            const t = makeTranslator(loc);
            const obsDual = formatObservedTelemetry(dualTrigger, t, loc);
            expect(obsDual, `${loc} dual includes shiftPct`).to.include("35.0");
            expect(obsDual, `${loc} dual includes baseline/recent`).to.include("1.00").and.include("1.35");
            expect(obsDual, `${loc} dual includes worstFano`).to.include("4.20");
            expect(obsDual, `${loc} dual includes abnormalFanoHours`).to.include("30");

            const obsShiftOnly = formatObservedTelemetry(shiftOnlyWithSubthresholdFano, t, loc);
            expect(obsShiftOnly).to.include("32.0");
            expect(obsShiftOnly, `${loc} suppresses subthreshold Fano when abnormalFano=false`).to.not.include("3.40");
        }
    });

    it("reads simultaneousTamperLaneLabels and batteryDepletionLaneLabels in DIAG-POWER-LOSS-TAMPER", () => {
        const withLabels = makeBaseIndicator({
            dtcCode: "DIAG-POWER-LOSS-TAMPER",
            domain: "SENSORS",
            subsystemType: "POWER",
            targetUid: "site:power",
            targetLabel: "Site AC Power / Portal Backup",
            equipmentFamily: "RAPISCAN_RPM",
            advisorId: "rapiscan-rpm",
            ruleId: "oscar.builtin.power.loss-tamper",
            metrics: {
                simultaneousTamperLanes: 3,
                simultaneousTamperLaneLabels: "Lane01, Lane02, Lane03",
                batteryDepletionLanes: 2,
                batteryDepletionLaneLabels: "Lane01, Lane02",
                shortBatteryRuntime: true,
                tamperToOfflineMinutes: 48.0,
            },
        });

        const countOnly = makeBaseIndicator({
            dtcCode: "DIAG-POWER-LOSS-TAMPER",
            domain: "SENSORS",
            subsystemType: "POWER",
            targetUid: "site:power",
            targetLabel: "Site AC Power / Portal Backup",
            equipmentFamily: "RAPISCAN_RPM",
            advisorId: "rapiscan-rpm",
            ruleId: "oscar.builtin.power.loss-tamper",
            metrics: {
                simultaneousTamperLanes: 0,
                batteryDepletionLanes: 2,
                shortBatteryRuntime: false,
            },
        });

        for (const loc of TEST_LOCALES) {
            const t = makeTranslator(loc);
            const obsLabels = formatObservedTelemetry(withLabels, t, loc);
            expect(obsLabels).to.include("Lane01, Lane02, Lane03");
            expect(obsLabels).to.include("Lane01, Lane02");
            expect(obsLabels).to.include("48");

            const obsCount = formatObservedTelemetry(countOnly, t, loc);
            expect(obsCount).to.include(t("diagObsPowerLossDepletionCount", {count: "2"}));
        }
    });

    it("renders clear peer-relative wording for peer-normalized longTermSlowRamp DIAG-GAMMA-DRIFT with and without peer median values", () => {
        const peerWithoutMedians = makeBaseIndicator({
            dtcCode: "DIAG-GAMMA-DRIFT",
            domain: "SENSORS",
            subsystemType: "GAMMA",
            targetUid: "urn:osh:system:lane:lane-05",
            targetLabel: "Lane05",
            equipmentFamily: "RAPISCAN_RPM",
            advisorId: "rapiscan-rpm",
            ruleId: "oscar.builtin.gamma.baseline-drift",
            metrics: {
                shiftPct: 20.0,
                baselineMean: 100.0,
                recentMean: 102.0,
                postTamper: false,
                longTermSlowRamp: true,
                peerNormalized: true,
                cleanDays: 90,
            },
        });

        const peerWithMedians = makeBaseIndicator({
            dtcCode: "DIAG-GAMMA-DRIFT",
            domain: "SENSORS",
            subsystemType: "GAMMA",
            targetUid: "urn:osh:system:lane:lane-05",
            targetLabel: "Lane05",
            equipmentFamily: "RAPISCAN_RPM",
            advisorId: "rapiscan-rpm",
            ruleId: "oscar.builtin.gamma.baseline-drift",
            metrics: {
                shiftPct: 20.0,
                baselineMean: 100.0,
                recentMean: 102.0,
                peerBaselineMean: 100.0,
                peerRecentMean: 85.0,
                postTamper: false,
                longTermSlowRamp: true,
                peerNormalized: true,
                cleanDays: 90,
            },
        });

        for (const loc of TEST_LOCALES) {
            const t = makeTranslator(loc);
            const obsNoMedians = formatObservedTelemetry(peerWithoutMedians, t, loc);
            expect(obsNoMedians).to.include("20.0");
            expect(obsNoMedians).to.include("90");
            expect(obsNoMedians).to.include("100.0").and.include("102.0");
            expect(obsNoMedians, `${loc} differs from non-peer-normalized wording`).to.not.equal(
                t("diagObsGammaDriftSlowRamp", {
                    direction: t("diagDirIncreased"),
                    shiftPct: "20.0",
                    cleanDays: "90",
                    baseline: "100.0",
                    recent: "102.0",
                }),
            );

            const obsWithMedians = formatObservedTelemetry(peerWithMedians, t, loc);
            expect(obsWithMedians).to.include("20.0");
            expect(obsWithMedians).to.include("100.0").and.include("102.0");
            expect(obsWithMedians).to.include("85.0");
        }
    });

    it("provides authentic non-English translations across all 11 locales for every newly added diagnostics key", () => {
        const newKeys = [
            "diagObsNetNicIssue",
            "diagObsNetNicDowngraded",
            "diagObsNetNicSpeedLow",
            "diagObsNetNicErrors",
            "diagObsNetNicCarrierChanges",
            "diagObsNetNicDropped",
            "diagObsHostSmartUsbOnly",
            "diagObsHostSmartWithUsb",
            "diagObsPowerLossSimultaneousWithLabels",
            "diagObsGammaDriftSlowRampPeer",
            "diagObsGammaDriftSlowRampPeerValues",
        ] as const;

        for (const locale of SUPPORTED_LOCALES) {
            const pack = DIAG_PACKS[locale];
            for (const key of newKeys) {
                const value = pack[key];
                expect(value, `${locale}.${key} exists`).to.be.a("string").and.not.be.empty;
                if (locale !== "en") {
                    expect(value, `${locale}.${key} must not copy English verbatim`).to.not.equal(enDiag[key]);
                }
            }
        }
    });
});
