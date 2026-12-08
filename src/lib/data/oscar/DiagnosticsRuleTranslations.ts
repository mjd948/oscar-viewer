/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import type { Locale } from '@/app/contexts/LanguageContext';
import { getLoadedRulesPack, loadLocaleBundle } from '@/lib/i18n/localeLoader';
import type {
    DiagnosticsRuleCatalogItem,
    DiagnosticsRuleParamCatalogItem,
} from '@/lib/data/oscar/RuntimeExtensionsApi';

/**
 * Ensures the rules translation pack for `language` is loaded into memory.
 * `LanguageProvider` preloads the active locale automatically; standalone unit
 * tests may await this helper before calling synchronous lookup functions.
 */
export async function preloadDiagnosticRuleTranslations(language: Locale): Promise<void> {
    await loadLocaleBundle(language);
}

export function localizeDiagnosticUnit(unit: string | null | undefined, language: Locale): string {
    const trimmed = (unit ?? '').trim();
    if (!trimmed || language === 'en') {
        return trimmed;
    }
    const table = getLoadedRulesPack(language).units;
    return table?.[trimmed] ?? table?.[trimmed.toLowerCase()] ?? trimmed;
}

export function localizeDiagnosticRule(
    rule: Pick<DiagnosticsRuleCatalogItem, 'ruleId' | 'displayName' | 'description'>,
    language: Locale,
): { displayName: string; description: string } {
    if (language === 'en') {
        return {
            displayName: rule.displayName,
            description: rule.description,
        };
    }
    const entry = getLoadedRulesPack(language).rules?.[rule.ruleId];
    if (!entry) {
        return {
            displayName: rule.displayName,
            description: rule.description,
        };
    }
    return {
        displayName: entry.displayName || rule.displayName,
        description: entry.description || rule.description,
    };
}

export function localizeDiagnosticRuleParam(
    ruleId: string,
    param: Pick<DiagnosticsRuleParamCatalogItem, 'name' | 'description' | 'unit'>,
    language: Locale,
): { description: string; unit: string } {
    const localizedUnit = localizeDiagnosticUnit(param.unit, language);
    if (language === 'en') {
        return {
            description: param.description,
            unit: localizedUnit,
        };
    }
    const localizedDesc = getLoadedRulesPack(language).rules?.[ruleId]?.params?.[param.name];
    return {
        description: localizedDesc || param.description,
        unit: localizedUnit,
    };
}
