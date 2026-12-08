import { elGR, enUS, esES, frFR } from '@mui/x-data-grid/locales';
import type { Locale } from '@/app/contexts/LanguageContext';
import { resolveLocaleFallback } from '@/lib/i18n/localeRegistry';

const intlLocales: Record<string, string> = {
    en: 'en-US',
    es: 'es-ES',
    fr: 'fr-FR',
    el: 'el-GR',
};

const dataGridLocales: Record<string, typeof enUS> = {
    en: enUS,
    es: esES,
    fr: frFR,
    el: elGR,
};

export const getIntlLocale = (language: Locale): string => {
    const resolved = resolveLocaleFallback(language);
    return intlLocales[resolved] ?? resolved ?? 'en-US';
};

export const getDataGridLocaleText = (language: Locale) => {
    const resolved = resolveLocaleFallback(language);
    return (dataGridLocales[resolved] ?? enUS).components.MuiDataGrid.defaultProps.localeText;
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
