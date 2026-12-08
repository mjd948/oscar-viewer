/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import { useEffect, useState } from 'react';
import enUi from '../../locales/en/ui.json';
import enDiagnostics from '../../locales/en/diagnostics.json';
import enRules from '../../locales/en/rules.json';
import enHelp from '../../locales/en/help.json';
import enTraining from '../../locales/en/training.json';
import enAdmin from '../../locales/en/admin.json';
import {
    DEFAULT_LOCALE,
    Locale,
    LOCALE_REGISTRY,
    resolveLocaleFallback,
} from './localeRegistry';
import type {
    AdminPack,
    DiagnosticsPack,
    HelpPack,
    LocaleBundle,
    RulesPack,
    TrainingPack,
    UiPack,
} from './localePackTypes';

const ENGLISH_BUNDLE: LocaleBundle = {
    ui: enUi as UiPack,
    diagnostics: enDiagnostics as DiagnosticsPack,
    rules: enRules as RulesPack,
    help: enHelp as unknown as HelpPack,
    training: enTraining as unknown as TrainingPack,
    admin: enAdmin as unknown as AdminPack,
};

const loadedBundles = new Map<Locale, LocaleBundle>([[DEFAULT_LOCALE, ENGLISH_BUNDLE]]);
const inFlightLoads = new Map<Locale, Promise<LocaleBundle>>();
const listeners = new Set<() => void>();

function notifyListeners(): void {
    listeners.forEach((fn) => {
        try {
            fn();
        } catch {
            // Isolate subscriber errors
        }
    });
}

export function subscribeLocaleLoader(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function unwrapJsonModule<T>(mod: any, fallback: T): T {
    if (!mod) {
        return fallback;
    }
    return (mod.default ?? mod) as T;
}

export function isLocaleBundleLoaded(locale: Locale): boolean {
    const resolved = resolveLocaleFallback(locale);
    return loadedBundles.has(resolved);
}

/**
 * Lazily loads all 6 per-locale JSON packs (`ui`, `diagnostics`, `rules`, `help`,
 * `training`, `admin`) for `locale`, caching the resolved bundle in memory.
 * English is statically bundled for instant zero-flash fallback.
 */
export async function loadLocaleBundle(locale: Locale): Promise<LocaleBundle> {
    const resolved = resolveLocaleFallback(locale);
    const existing = loadedBundles.get(resolved);
    if (existing) {
        return existing;
    }

    const pending = inFlightLoads.get(resolved);
    if (pending) {
        return pending;
    }

    const loadPromise = Promise.all([
        import(`../../locales/${resolved}/ui.json`).catch((): unknown => null),
        import(`../../locales/${resolved}/diagnostics.json`).catch((): unknown => null),
        import(`../../locales/${resolved}/rules.json`).catch((): unknown => null),
        import(`../../locales/${resolved}/help.json`).catch((): unknown => null),
        import(`../../locales/${resolved}/training.json`).catch((): unknown => null),
        import(`../../locales/${resolved}/admin.json`).catch((): unknown => null),
    ]).then(([uiMod, diagMod, rulesMod, helpMod, trainingMod, adminMod]) => {
        const bundle: LocaleBundle = {
            ui: unwrapJsonModule<UiPack>(uiMod, ENGLISH_BUNDLE.ui),
            diagnostics: unwrapJsonModule<DiagnosticsPack>(diagMod, ENGLISH_BUNDLE.diagnostics),
            rules: unwrapJsonModule<RulesPack>(rulesMod, ENGLISH_BUNDLE.rules),
            help: unwrapJsonModule<HelpPack>(helpMod, ENGLISH_BUNDLE.help),
            training: unwrapJsonModule<TrainingPack>(trainingMod, ENGLISH_BUNDLE.training),
            admin: unwrapJsonModule<AdminPack>(adminMod, ENGLISH_BUNDLE.admin),
        };
        loadedBundles.set(resolved, bundle);
        inFlightLoads.delete(resolved);
        notifyListeners();
        return bundle;
    });

    inFlightLoads.set(resolved, loadPromise);
    return loadPromise;
}

/**
 * Preloads all registered locale packs (useful for unit/component specs that
 * synchronously inspect every locale without mounting `<LanguageProvider>`).
 */
export async function preloadAllLocaleBundles(): Promise<void> {
    await Promise.all(LOCALE_REGISTRY.map((entry) => loadLocaleBundle(entry.code)));
}

export function getEnglishLocaleBundle(): LocaleBundle {
    return ENGLISH_BUNDLE;
}

export function getLoadedLocaleBundle(locale: Locale): LocaleBundle {
    const resolved = resolveLocaleFallback(locale);
    return loadedBundles.get(resolved) ?? ENGLISH_BUNDLE;
}

export function getLoadedUiPack(locale: Locale): UiPack {
    return getLoadedLocaleBundle(locale).ui;
}

export function getLoadedDiagnosticsPack(locale: Locale): DiagnosticsPack {
    return getLoadedLocaleBundle(locale).diagnostics;
}

export function getLoadedRulesPack(locale: Locale): RulesPack {
    return getLoadedLocaleBundle(locale).rules;
}

export function getLoadedHelpPack(locale: Locale): HelpPack {
    return getLoadedLocaleBundle(locale).help;
}

export function getLoadedTrainingPack(locale: Locale): TrainingPack {
    return getLoadedLocaleBundle(locale).training;
}

export function getLoadedAdminPack(locale: Locale): AdminPack {
    return getLoadedLocaleBundle(locale).admin;
}

/**
 * Ensures the JSON bundle for `locale` is loaded even when a component is mounted
 * standalone without `<LanguageProvider>`. Returns immediately when already cached.
 */
export function useLocaleBundle(locale: Locale): LocaleBundle {
    const resolved = resolveLocaleFallback(locale);
    const [, setTick] = useState(0);

    useEffect(() => {
        if (isLocaleBundleLoaded(resolved)) {
            return;
        }
        let cancelled = false;
        loadLocaleBundle(resolved).then(() => {
            if (!cancelled) {
                setTick((t) => t + 1);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [resolved]);

    return getLoadedLocaleBundle(resolved);
}
