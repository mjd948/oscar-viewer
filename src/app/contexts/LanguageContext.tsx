"use client";

import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import {
    DEFAULT_LOCALE,
    getLocaleMeta,
    interpolateTemplate,
    isSupportedLocale,
    Locale,
    LocaleDirection,
    LocaleMetadata,
    LocaleTier,
    LocalizedRecord,
    resolveLocaleFallback,
} from '@/lib/i18n/localeRegistry';
import {
    getEnglishLocaleBundle,
    getLoadedLocaleBundle,
    isLocaleBundleLoaded,
    loadLocaleBundle,
} from '@/lib/i18n/localeLoader';

export type { Locale, LocaleDirection, LocaleMetadata, LocaleTier, LocalizedRecord };

type TranslationParams = Record<string, string | number>;

interface LanguageContextProps {
    language: Locale;
    direction: LocaleDirection;
    localeMeta: LocaleMetadata;
    setLanguage: (lang: Locale) => void;
    t: (key: string, params?: TranslationParams) => string;
}

const LanguageContext = createContext<LanguageContextProps | undefined>(undefined);

export function buildLanguageCookieString(lang: Locale, isHttps: boolean): string {
    const safeLang: Locale = isSupportedLocale(lang) ? lang : DEFAULT_LOCALE;
    return `osh-language=${safeLang}; Path=/; Max-Age=31536000; SameSite=Lax${isHttps ? '; Secure' : ''}`;
}

const applyDocumentLocaleAttributes = (lang: Locale, dirOverride?: LocaleDirection) => {
    if (typeof document === 'undefined') {
        return;
    }
    const meta = getLocaleMeta(lang);
    document.documentElement.lang = meta.code;
    document.documentElement.dir = dirOverride ?? meta.dir;
};

const persistLanguage = (lang: Locale, dirOverride?: LocaleDirection) => {
    const safeLang: Locale = resolveLocaleFallback(lang);
    if (typeof window !== 'undefined') {
        try {
            localStorage.setItem('language', safeLang);
        } catch {
            // Ignore storage restrictions
        }
        const isHttps = window.location?.protocol === 'https:';
        if (typeof document !== 'undefined') {
            document.cookie = buildLanguageCookieString(safeLang, isHttps);
        }
    }
    applyDocumentLocaleAttributes(safeLang, dirOverride);
};

export const LanguageProvider = ({
    children,
    directionOverride,
}: {
    children: ReactNode;
    /** Optional explicit direction override (primarily for RTL layout verification). */
    directionOverride?: LocaleDirection;
}) => {
    const [language, setLanguageState] = useState<Locale>(DEFAULT_LOCALE);
    const [isLoaded, setIsLoaded] = useState(false);
    const switchRequestRef = useRef(0);

    useEffect(() => {
        let cancelled = false;
        const cookieLanguage =
            typeof document !== 'undefined'
                ? document.cookie
                      .split('; ')
                      .find((cookie) => cookie.startsWith('osh-language='))
                      ?.split('=')[1]
                : undefined;
        let storedLanguage: string | null = null;
        try {
            storedLanguage = localStorage.getItem('language');
        } catch {
            storedLanguage = null;
        }
        const initialLanguage = resolveLocaleFallback(storedLanguage || cookieLanguage);

        const finishInit = () => {
            if (cancelled) {
                return;
            }
            setLanguageState(initialLanguage);
            persistLanguage(initialLanguage, directionOverride);
            setIsLoaded(true);
        };

        if (isLocaleBundleLoaded(initialLanguage)) {
            finishInit();
        } else {
            loadLocaleBundle(initialLanguage).then(finishInit);
        }

        return () => {
            cancelled = true;
        };
    }, [directionOverride]);

    useEffect(() => {
        if (isLoaded) {
            applyDocumentLocaleAttributes(language, directionOverride);
        }
    }, [isLoaded, language, directionOverride]);

    const setLanguage = (lang: Locale) => {
        const safeLang = resolveLocaleFallback(lang);
        const reqId = ++switchRequestRef.current;
        persistLanguage(safeLang, directionOverride);

        if (isLocaleBundleLoaded(safeLang)) {
            setLanguageState(safeLang);
            return;
        }

        loadLocaleBundle(safeLang).then(() => {
            if (switchRequestRef.current === reqId) {
                setLanguageState(safeLang);
            }
        });
    };

    const localeMeta = getLocaleMeta(language);
    const direction: LocaleDirection = directionOverride ?? localeMeta.dir;

    const t = (key: string, params: TranslationParams = {}) => {
        const activeBundle = getLoadedLocaleBundle(language);
        const englishBundle = getEnglishLocaleBundle();
        const template =
            activeBundle.ui[key] ??
            activeBundle.diagnostics[key] ??
            englishBundle.ui[key] ??
            englishBundle.diagnostics[key] ??
            key;
        return interpolateTemplate(template, params);
    };

    if (!isLoaded) {
        // Render nothing until locale preference + initial JSON pack are ready
        // to avoid hydration mismatches and flash-of-English on localized reloads.
        return null;
    }

    return (
        <LanguageContext.Provider value={{ language, direction, localeMeta, setLanguage, t }}>
            {children}
        </LanguageContext.Provider>
    );
};

export const useLanguage = () => {
    const context = useContext(LanguageContext);
    if (!context) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
};
