/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import registryData from '@/locales/registry.json';

export type LocaleDirection = 'ltr' | 'rtl';
export type LocaleTier = 'full' | 'ui';

export interface LocaleMetadata {
    code: string;
    nativeName: string;
    englishName: string;
    dir: LocaleDirection;
    tier: LocaleTier;
    dayjsLocale: string;
    hasManual: boolean;
    hasPdfManual: boolean;
    hasVideoCaptions: boolean;
}

/**
 * Dynamic locale identifier backed by `src/locales/registry.json`.
 * Keeping `Locale` open (`string`) ensures adding new languages to `registry.json`
 * requires zero TypeScript edits for translators.
 */
export type Locale = string;

export type LocalizedRecord<T> = Partial<Record<Locale, T>> & { en: T };

export const DEFAULT_LOCALE: Locale = 'en';

export const LOCALE_REGISTRY: readonly LocaleMetadata[] = registryData as LocaleMetadata[];

export const SUPPORTED_LOCALES: readonly Locale[] = LOCALE_REGISTRY.map((entry) => entry.code);

const REGISTRY_BY_CODE = new Map<string, LocaleMetadata>(
    LOCALE_REGISTRY.map((entry) => [entry.code, entry]),
);

const REGISTRY_BY_LOWER = new Map<string, LocaleMetadata>(
    LOCALE_REGISTRY.map((entry) => [entry.code.toLowerCase(), entry]),
);

const DEFAULT_META: LocaleMetadata = REGISTRY_BY_CODE.get(DEFAULT_LOCALE) ?? {
    code: 'en',
    nativeName: 'English',
    englishName: 'English',
    dir: 'ltr',
    tier: 'full',
    dayjsLocale: 'en',
    hasManual: true,
    hasPdfManual: true,
    hasVideoCaptions: true,
};

export function isSupportedLocale(code: string | null | undefined): code is Locale {
    if (typeof code !== 'string' || !code.trim()) {
        return false;
    }
    return REGISTRY_BY_CODE.has(code.trim());
}

export function resolveLocaleFallback(code: string | null | undefined): Locale {
    if (typeof code !== 'string') {
        return DEFAULT_LOCALE;
    }
    const normalized = code.trim().replace(/_/g, '-');
    if (!normalized) {
        return DEFAULT_LOCALE;
    }
    const exact = REGISTRY_BY_CODE.get(normalized);
    if (exact) {
        return exact.code;
    }
    const lowerExact = REGISTRY_BY_LOWER.get(normalized.toLowerCase());
    if (lowerExact) {
        return lowerExact.code;
    }
    const baseSubtag = normalized.split('-')[0].toLowerCase();
    const baseMatch = REGISTRY_BY_LOWER.get(baseSubtag);
    if (baseMatch) {
        return baseMatch.code;
    }
    return DEFAULT_LOCALE;
}

export function getLocaleMeta(code: string | null | undefined): LocaleMetadata {
    const resolved = resolveLocaleFallback(code);
    return REGISTRY_BY_CODE.get(resolved) ?? DEFAULT_META;
}

export function resolveLocalized<T>(
    catalog: Partial<Record<string, T>> & { en: T },
    locale: Locale,
): T {
    if (catalog[locale] !== undefined) {
        return catalog[locale] as T;
    }
    const fallback = resolveLocaleFallback(locale);
    if (catalog[fallback] !== undefined) {
        return catalog[fallback] as T;
    }
    return catalog.en;
}

export function interpolateTemplate(
    template: string,
    params: Record<string, string | number> = {},
): string {
    return Object.entries(params).reduce(
        (text, [name, value]) => text.split(`{${name}}`).join(String(value)),
        template,
    );
}
