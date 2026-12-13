/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import type {
    ActiveSopResponse,
    OrganizationSopPack,
    SopDispositionGuideEntry,
    SopEscalationContact,
    SopScenario,
} from '@/lib/data/oscar/DefaultSopPack';
import { SHIPPED_DEFAULT_SOP_PACK } from '@/lib/data/oscar/DefaultSopPack';
import type {
    SopDefaultContactLocale,
    SopDefaultDispositionLocale,
    SopDefaultPackLocale,
    SopDefaultScenarioLocale,
} from '@/lib/i18n/localePackTypes';

export type CanonicalScenarioKey = keyof SopDefaultPackLocale['scenarios'];
export type CanonicalContactKey = keyof SopDefaultPackLocale['contacts'];
export type CanonicalDispositionCodeKey = keyof SopDefaultPackLocale['dispositionGuidance'];
export type CanonicalDispositionGroupKey = keyof SopDefaultPackLocale['dispositionGroups'];

export interface LocalizedSopDispositionEntry extends SopDispositionGuideEntry {
    /** Canonical English/semantic group key preserved so chip colors remain stable across all 11 locales. */
    canonicalGroup: string;
}

export interface LocalizedSopPack extends Omit<OrganizationSopPack, 'dispositionGuidance'> {
    dispositionGuidance: LocalizedSopDispositionEntry[];
}

const SCENARIO_ID_TO_CANONICAL: Record<string, CanonicalScenarioKey> = {
    'neutron-snm': 'neutron-snm',
    'neutron-alarm': 'neutron-snm',
    'gamma-point-source': 'gamma-point-source',
    'gamma-alarm': 'gamma-point-source',
    'norm-and-extended': 'norm-and-extended',
    'norm-medical-innocent': 'norm-and-extended',
    'extended-occupancy': 'norm-and-extended',
    'detector-fault-offline': 'detector-fault-offline',
    'detector-fault-tamper': 'detector-fault-offline',
    'ups-power-loss': 'ups-power-loss',
    'ups-power-hub-offline': 'ups-power-loss',
    'hub-network-offline': 'hub-network-offline',
};

const CONTACT_ORDER: readonly CanonicalContactKey[] = [
    'shiftSupervisor',
    'secondaryInspection',
    'maintenance',
    'reachback',
];

const DISPOSITION_CODE_SET = new Set<string>(['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11']);

function norm(value: string | undefined | null): string {
    return (value ?? '').trim().replace(/\s+/g, ' ');
}

function normArray(items: readonly string[] | undefined | null): string[] {
    return (items ?? []).map((item) => norm(item)).filter((item) => item.length > 0);
}

function arraysMatchNormalized(a: readonly string[], b: readonly string[]): boolean {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
        if (a[i] !== b[i]) return false;
    }
    return true;
}

function matchesAnyNormalized(value: string | undefined, candidates: readonly (string | undefined)[]): boolean {
    const target = norm(value);
    if (!target) return false;
    return candidates.some((c) => norm(c) === target);
}

function resolveCanonicalGroupKey(rawGroup: string | undefined, code: number): CanonicalDispositionGroupKey | null {
    const g = norm(rawGroup).toLowerCase();
    if (g.includes('real')) return 'real';
    if (g.includes('innocent')) return 'innocent';
    if (g.includes('false')) return 'falseAlarm';
    if (g.includes('test') || g.includes('maint')) return 'testMaintenance';
    if (g.includes('tamper') || g.includes('fault')) return 'tamperFault';
    if (g === 'other') return 'other';
    if (code === 1 || code === 2) return 'real';
    if (code >= 3 && code <= 5) return 'innocent';
    if (code >= 6 && code <= 8) return 'falseAlarm';
    if (code === 9) return 'testMaintenance';
    if (code === 10) return 'tamperFault';
    if (code === 11) return 'other';
    return null;
}

const CANONICAL_GROUP_ENGLISH_LABELS: Record<CanonicalDispositionGroupKey, string> = {
    real: 'Real Alarm',
    innocent: 'Innocent Alarm',
    falseAlarm: 'False Alarm',
    testMaintenance: 'Test/Maintenance',
    tamperFault: 'Tamper/Fault',
    other: 'Other',
};

function findFrontendContact(index: number): SopEscalationContact | undefined {
    return SHIPPED_DEFAULT_SOP_PACK.contacts[index];
}

function findFrontendScenariosForCanonical(canonicalId: CanonicalScenarioKey): SopScenario[] {
    return SHIPPED_DEFAULT_SOP_PACK.scenarios.filter(
        (s) => SCENARIO_ID_TO_CANONICAL[s.id] === canonicalId,
    );
}

function findFrontendDisposition(code: number): SopDispositionGuideEntry | undefined {
    return SHIPPED_DEFAULT_SOP_PACK.dispositionGuidance.find((d) => d.code === code);
}

function matchContactKey(
    contact: SopEscalationContact,
    index: number,
    enDefault: SopDefaultPackLocale | undefined,
): CanonicalContactKey | null {
    const targetRole = norm(contact.role);
    for (let i = 0; i < CONTACT_ORDER.length; i += 1) {
        const key = CONTACT_ORDER[i];
        const enContact = enDefault?.contacts[key];
        const feContact = findFrontendContact(i);
        if (
            (enContact && norm(enContact.role) === targetRole)
            || (feContact && norm(feContact.role) === targetRole)
        ) {
            return key;
        }
    }
    if (index >= 0 && index < CONTACT_ORDER.length) {
        return CONTACT_ORDER[index];
    }
    return null;
}

function localizeField(
    rawValue: string,
    localizedValue: string | undefined,
    isBuiltinPack: boolean,
    englishDefaultCandidates: readonly (string | undefined)[],
): string {
    if (!localizedValue || !localizedValue.trim()) {
        return rawValue;
    }
    if (isBuiltinPack) {
        return localizedValue;
    }
    if (matchesAnyNormalized(rawValue, englishDefaultCandidates)) {
        return localizedValue;
    }
    return rawValue;
}

function localizeStringList(
    rawList: readonly string[],
    localizedList: readonly string[] | undefined,
    isBuiltinPack: boolean,
    englishDefaultLists: readonly (readonly string[] | undefined)[],
): string[] {
    if (!localizedList || localizedList.length === 0) {
        return [...rawList];
    }
    if (isBuiltinPack) {
        return [...localizedList];
    }
    const rawNorm = normArray(rawList);
    const matchesDefault = englishDefaultLists.some(
        (cand) => cand && arraysMatchNormalized(rawNorm, normArray(cand)),
    );
    return matchesDefault ? [...localizedList] : [...rawList];
}

function localizeContact(
    contact: SopEscalationContact,
    index: number,
    isBuiltinPack: boolean,
    targetLocale: SopDefaultPackLocale,
    enDefault: SopDefaultPackLocale | undefined,
): SopEscalationContact {
    const key = matchContactKey(contact, index, enDefault);
    if (!key) return contact;

    const loc: SopDefaultContactLocale | undefined = targetLocale.contacts[key];
    if (!loc) return contact;

    const enC = enDefault?.contacts[key];
    const feC = findFrontendContact(CONTACT_ORDER.indexOf(key));

    // When custom pack is active, only localize contact fields that match shipped English defaults
    return {
        role: localizeField(contact.role, loc.role, isBuiltinPack, [enC?.role, feC?.role]),
        channel: localizeField(contact.channel, loc.channel, isBuiltinPack, [enC?.channel, feC?.channel]),
        whenToContact: localizeField(
            contact.whenToContact,
            loc.whenToContact,
            isBuiltinPack,
            [enC?.whenToContact, feC?.whenToContact],
        ),
    };
}

function localizeScenario(
    scenario: SopScenario,
    isBuiltinPack: boolean,
    targetLocale: SopDefaultPackLocale,
    enDefault: SopDefaultPackLocale | undefined,
): SopScenario {
    const canonicalId = SCENARIO_ID_TO_CANONICAL[scenario.id];
    if (!canonicalId) {
        return scenario;
    }

    const loc: SopDefaultScenarioLocale | undefined = targetLocale.scenarios[canonicalId];
    if (!loc) {
        return scenario;
    }

    const enS = enDefault?.scenarios[canonicalId];
    const feMatches = findFrontendScenariosForCanonical(canonicalId);

    // For extended-occupancy fallback in frontend default pack, do not overwrite with merged norm-and-extended
    // unless the backend built-in pack is active or the field matches an exact default English string.
    const isExactBackendId = scenario.id === canonicalId;
    const allowBuiltinDirect = isBuiltinPack && (isExactBackendId || feMatches.length === 1);

    return {
        ...scenario,
        title: localizeField(
            scenario.title,
            loc.title,
            allowBuiltinDirect,
            [enS?.title, ...feMatches.map((s) => s.title)],
        ),
        summary: localizeField(
            scenario.summary,
            loc.summary,
            allowBuiltinDirect,
            [enS?.summary, ...feMatches.map((s) => s.summary)],
        ),
        trigger: localizeField(
            scenario.trigger,
            loc.trigger,
            allowBuiltinDirect,
            [enS?.trigger, ...feMatches.map((s) => s.trigger)],
        ),
        steps: localizeStringList(
            scenario.steps,
            loc.steps,
            allowBuiltinDirect,
            [enS?.steps, ...feMatches.map((s) => s.steps)],
        ),
        doNot: localizeStringList(
            scenario.doNot,
            loc.doNot,
            allowBuiltinDirect,
            [enS?.doNot, ...feMatches.map((s) => s.doNot)],
        ),
        escalation: scenario.escalation !== undefined
            ? localizeField(
                scenario.escalation,
                loc.escalation,
                allowBuiltinDirect,
                [enS?.escalation, ...feMatches.map((s) => s.escalation)],
            )
            : undefined,
    };
}

function localizeDispositionEntry(
    entry: SopDispositionGuideEntry,
    isBuiltinPack: boolean,
    targetLocale: SopDefaultPackLocale,
    enDefault: SopDefaultPackLocale | undefined,
): LocalizedSopDispositionEntry {
    const canonicalGroupKey = resolveCanonicalGroupKey(entry.group, entry.code);
    const canonicalGroup = canonicalGroupKey
        ? CANONICAL_GROUP_ENGLISH_LABELS[canonicalGroupKey]
        : entry.group;

    const codeKey = String(entry.code) as CanonicalDispositionCodeKey;
    if (!DISPOSITION_CODE_SET.has(codeKey)) {
        return {
            ...entry,
            canonicalGroup,
        };
    }

    const loc: SopDefaultDispositionLocale | undefined = targetLocale.dispositionGuidance[codeKey];
    if (!loc) {
        return {
            ...entry,
            canonicalGroup,
        };
    }

    const enD = enDefault?.dispositionGuidance[codeKey];
    const feD = findFrontendDisposition(entry.code);
    const localizedGroupFromMap = canonicalGroupKey
        ? targetLocale.dispositionGroups?.[canonicalGroupKey]
        : undefined;

    return {
        ...entry,
        canonicalGroup,
        group: localizeField(
            entry.group,
            loc.group || localizedGroupFromMap,
            isBuiltinPack,
            [enD?.group, feD?.group, canonicalGroup],
        ),
        label: localizeField(
            entry.label,
            loc.label,
            isBuiltinPack,
            [enD?.label, feD?.label],
        ),
        whenToUse: localizeField(
            entry.whenToUse,
            loc.whenToUse,
            isBuiltinPack,
            [enD?.whenToUse, feD?.whenToUse],
        ),
        example: localizeField(
            entry.example,
            loc.example,
            isBuiltinPack,
            [enD?.example, feD?.example],
        ),
        doNotConfuseWith: entry.doNotConfuseWith !== undefined
            ? localizeField(
                entry.doNotConfuseWith,
                loc.doNotConfuseWith,
                isBuiltinPack,
                [enD?.doNotConfuseWith, feD?.doNotConfuseWith],
            )
            : undefined,
    };
}

/**
 * Localizes unmodified shipped Organization SOP playbook content into the active
 * UI language while preserving all site-authored custom SOP prose 100% verbatim.
 *
 * - In English (`en`), returns the pack with canonical group tags intact and zero mutation.
 * - In non-English locales (`es`, `fr`, `el`, `zh`, `hi`, `ar`, `bn`, `pt`, `ru`, `ur`),
 *   translates built-in defaults (`customActive === false`) and any unmodified default fields
 *   inside partially customized packs (such as `trainingFlow`-only customizations), while
 *   keeping every custom-edited string untouched.
 */
export function localizeSopPackForDisplay(
    activeSop: ActiveSopResponse,
    language: string,
    targetLocale: SopDefaultPackLocale | undefined,
    enDefault: SopDefaultPackLocale | undefined,
): LocalizedSopPack {
    const pack = activeSop.pack;
    const baseEntries: LocalizedSopDispositionEntry[] = pack.dispositionGuidance.map((entry) => {
        const key = resolveCanonicalGroupKey(entry.group, entry.code);
        return {
            ...entry,
            canonicalGroup: key ? CANONICAL_GROUP_ENGLISH_LABELS[key] : entry.group,
        };
    });

    if (language === 'en' || !targetLocale) {
        return {
            ...pack,
            dispositionGuidance: baseEntries,
        };
    }

    const isBuiltinPack = !activeSop.customActive;
    const defaultOrgCandidates = [
        enDefault?.organizationName,
        'Standard Radiation Portal SOP (Default)',
        SHIPPED_DEFAULT_SOP_PACK.organizationName,
    ];
    const defaultSiteCandidates = [
        enDefault?.siteName,
        'Default Operational Baseline (Replace with Site SOP)',
        SHIPPED_DEFAULT_SOP_PACK.siteName,
    ];
    const defaultSummaryCandidates = [
        enDefault?.summary,
        SHIPPED_DEFAULT_SOP_PACK.summary,
    ];
    const defaultNotesCandidates = [
        enDefault?.notes,
        SHIPPED_DEFAULT_SOP_PACK.notes,
    ];

    return {
        ...pack,
        organizationName: localizeField(
            pack.organizationName,
            targetLocale.organizationName,
            isBuiltinPack,
            defaultOrgCandidates,
        ),
        siteName: pack.siteName !== undefined
            ? localizeField(pack.siteName, targetLocale.siteName, isBuiltinPack, defaultSiteCandidates)
            : undefined,
        summary: localizeField(pack.summary, targetLocale.summary, isBuiltinPack, defaultSummaryCandidates),
        notes: pack.notes !== undefined
            ? localizeField(pack.notes, targetLocale.notes, isBuiltinPack, defaultNotesCandidates)
            : undefined,
        contacts: pack.contacts.map((contact, idx) =>
            localizeContact(contact, idx, isBuiltinPack, targetLocale, enDefault),
        ),
        scenarios: pack.scenarios.map((scenario) =>
            localizeScenario(scenario, isBuiltinPack, targetLocale, enDefault),
        ),
        dispositionGuidance: pack.dispositionGuidance.map((entry) =>
            localizeDispositionEntry(entry, isBuiltinPack, targetLocale, enDefault),
        ),
    };
}
