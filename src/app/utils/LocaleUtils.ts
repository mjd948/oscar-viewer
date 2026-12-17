import { useEffect, useState } from 'react';
import { elGR, enUS, esES, frFR } from '@mui/x-data-grid/locales';
import type { GridLocaleText } from '@mui/x-data-grid';
import type { Locale } from '@/app/contexts/LanguageContext';
import { resolveLocaleFallback } from '@/lib/i18n/localeRegistry';

type DataGridLocalePack = Partial<GridLocaleText>;

const intlLocales: Record<string, string> = {
    en: 'en-US',
    es: 'es-ES',
    fr: 'fr-FR',
    el: 'el-GR',
    zh: 'zh-CN',
    hi: 'hi-IN',
    ar: 'ar-SA',
    bn: 'bn-BD',
    pt: 'pt-BR',
    ru: 'ru-RU',
    ur: 'ur-PK',
};

const eagerDataGridLocales: Record<string, DataGridLocalePack> = {
    en: enUS.components.MuiDataGrid.defaultProps.localeText,
    es: esES.components.MuiDataGrid.defaultProps.localeText,
    fr: frFR.components.MuiDataGrid.defaultProps.localeText,
    el: elGR.components.MuiDataGrid.defaultProps.localeText,
};

const loadedLazyDataGridLocales = new Map<string, DataGridLocalePack>();

/**
 * Lazy-loads MUI X v9 DataGrid locale packs for OSCAR's additional UI locales
 * (6 of 7 tier-ui languages are built into @mui/x-data-grid/locales; Hindi falls
 * back gracefully to enUS) so English/core bundles incur zero extra initial weight.
 */
const LAZY_DATAGRID_LOCALE_LOADERS: Record<string, () => Promise<DataGridLocalePack>> = {
    ar: () => import('@mui/x-data-grid/locales').then((m) => m.arSD.components.MuiDataGrid.defaultProps.localeText),
    bn: () => import('@mui/x-data-grid/locales').then((m) => m.bnBD.components.MuiDataGrid.defaultProps.localeText),
    pt: () => import('@mui/x-data-grid/locales').then((m) => m.ptBR.components.MuiDataGrid.defaultProps.localeText),
    ru: () => import('@mui/x-data-grid/locales').then((m) => m.ruRU.components.MuiDataGrid.defaultProps.localeText),
    ur: () => import('@mui/x-data-grid/locales').then((m) => m.urPK.components.MuiDataGrid.defaultProps.localeText),
    zh: () => import('@mui/x-data-grid/locales').then((m) => m.zhCN.components.MuiDataGrid.defaultProps.localeText),
};

export const getIntlLocale = (language: Locale): string => {
    if (intlLocales[language]) return intlLocales[language];
    const resolved = resolveLocaleFallback(language);
    return intlLocales[resolved] ?? resolved ?? 'en-US';
};

export const getDataGridLocaleText = (language: Locale): DataGridLocalePack => {
    const direct = eagerDataGridLocales[language] ?? loadedLazyDataGridLocales.get(language);
    if (direct) return direct;
    const resolved = resolveLocaleFallback(language);
    return eagerDataGridLocales[resolved] ?? loadedLazyDataGridLocales.get(resolved) ?? eagerDataGridLocales.en;
};

export const loadDataGridLocaleText = async (language: Locale): Promise<DataGridLocalePack> => {
    const cached = eagerDataGridLocales[language] ?? loadedLazyDataGridLocales.get(language);
    if (cached) return cached;
    const loader = LAZY_DATAGRID_LOCALE_LOADERS[language];
    if (!loader) {
        return getDataGridLocaleText(language);
    }
    try {
        const pack = await loader();
        loadedLazyDataGridLocales.set(language, pack);
        return pack;
    } catch {
        return getDataGridLocaleText(language);
    }
};

export const useDataGridLocaleText = (language: Locale): DataGridLocalePack => {
    const [localeText, setLocaleText] = useState<DataGridLocalePack>(() => getDataGridLocaleText(language));

    useEffect(() => {
        const immediate = eagerDataGridLocales[language] ?? loadedLazyDataGridLocales.get(language);
        if (immediate) {
            setLocaleText(immediate);
            return;
        }
        if (!LAZY_DATAGRID_LOCALE_LOADERS[language]) {
            setLocaleText(getDataGridLocaleText(language));
            return;
        }
        let cancelled = false;
        void loadDataGridLocaleText(language).then((pack) => {
            if (!cancelled) {
                setLocaleText(pack);
            }
        });
        return () => {
            cancelled = true;
        };
    }, [language]);

    return localeText;
};

export const formatOccupancyStatus = (
    value: string | undefined | null,
    t: (key: string, params?: Record<string, string | number>) => string,
    fallbackKey?: string,
): string => {
    if (value === 'Gamma & Neutron') return t('gammaAndNeutron');
    if (value === 'Gamma') return t('gamma');
    if (value === 'Neutron') return t('neutron');
    if (value === 'None') return t('none');
    if (value) return value;
    return fallbackKey ? t(fallbackKey) : '';
};
