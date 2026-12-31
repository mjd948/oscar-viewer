import { Stack } from "@mui/material";
import { DateTimePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import type { PickersLocaleText } from "@mui/x-date-pickers/locales";
import React, { useEffect, useRef, useState } from "react";
import dayjs, { Dayjs } from "dayjs";
import 'dayjs/locale/el';
import 'dayjs/locale/es';
import 'dayjs/locale/fr';
import { elGR, enUS, esES, frFR } from '@mui/x-date-pickers/locales';
import { useLanguage } from '@/app/contexts/LanguageContext';
import { getLocaleMeta } from '@/lib/i18n/localeRegistry';

type PickerLocaleTextPack = Partial<PickersLocaleText>;

const EAGER_PICKER_LOCALES: Record<string, PickerLocaleTextPack> = {
    en: enUS.components.MuiLocalizationProvider.defaultProps.localeText,
    es: esES.components.MuiLocalizationProvider.defaultProps.localeText,
    fr: frFR.components.MuiLocalizationProvider.defaultProps.localeText,
    el: elGR.components.MuiLocalizationProvider.defaultProps.localeText,
};

const LOADED_PICKER_LOCALES = new Map<string, PickerLocaleTextPack>();

const LAZY_PICKER_LOCALE_LOADERS: Record<string, () => Promise<PickerLocaleTextPack>> = {
    bn: () => import('@mui/x-date-pickers/locales').then((m) => m.bnBD.components.MuiLocalizationProvider.defaultProps.localeText),
    pt: () => import('@mui/x-date-pickers/locales').then((m) => m.ptBR.components.MuiLocalizationProvider.defaultProps.localeText),
    ru: () => import('@mui/x-date-pickers/locales').then((m) => m.ruRU.components.MuiLocalizationProvider.defaultProps.localeText),
    ur: () => import('@mui/x-date-pickers/locales').then((m) => m.urPK.components.MuiLocalizationProvider.defaultProps.localeText),
    zh: () => import('@mui/x-date-pickers/locales').then((m) => m.zhCN.components.MuiLocalizationProvider.defaultProps.localeText),
};

const LOADED_DAYJS_LOCALES = new Set<string>(['en', 'es', 'fr', 'el']);

const LAZY_DAYJS_LOADERS: Record<string, () => Promise<unknown>> = {
    ar: () => import('dayjs/locale/ar'),
    bn: () => import('dayjs/locale/bn'),
    de: () => import('dayjs/locale/de'),
    fa: () => import('dayjs/locale/fa'),
    he: () => import('dayjs/locale/he'),
    hi: () => import('dayjs/locale/hi'),
    it: () => import('dayjs/locale/it'),
    ja: () => import('dayjs/locale/ja'),
    ko: () => import('dayjs/locale/ko'),
    pt: () => import('dayjs/locale/pt'),
    'pt-br': () => import('dayjs/locale/pt-br'),
    ru: () => import('dayjs/locale/ru'),
    tr: () => import('dayjs/locale/tr'),
    ur: () => import('dayjs/locale/ur'),
    vi: () => import('dayjs/locale/vi'),
    zh: () => import('dayjs/locale/zh'),
    'zh-cn': () => import('dayjs/locale/zh-cn'),
    'zh-tw': () => import('dayjs/locale/zh-tw'),
};

const DATE_PICKER_STACK_SX = {
    width: "100%",
    justifyContent: "stretch",
} as const;

const DATE_PICKER_FIELD_SX = {
    width: "100%",
} as const;

function resolveImmediatePickerLocaleText(language: string): PickerLocaleTextPack {
    return EAGER_PICKER_LOCALES[language] ?? LOADED_PICKER_LOCALES.get(language) ?? EAGER_PICKER_LOCALES.en;
}

export default function NationalDatePicker({ onCustomStartChange, onCustomEndChange, disabled }: {
    onCustomStartChange?: (value: string) => void;
    onCustomEndChange?: (value: string) => void;
    disabled?: boolean;
}) {
    const { language, t } = useLanguage();
    const meta = getLocaleMeta(language);
    const targetDayjsLocale = (meta.dayjsLocale || 'en').toLowerCase();
    const [activeAdapterLocale, setActiveAdapterLocale] = useState<string>(
        LOADED_DAYJS_LOCALES.has(targetDayjsLocale) ? targetDayjsLocale : 'en',
    );
    const [pickerLocaleText, setPickerLocaleText] = useState<PickerLocaleTextPack>(
        () => resolveImmediatePickerLocaleText(language),
    );

    useEffect(() => {
        if (LOADED_DAYJS_LOCALES.has(targetDayjsLocale)) {
            setActiveAdapterLocale(targetDayjsLocale);
            return;
        }
        const loader = LAZY_DAYJS_LOADERS[targetDayjsLocale];
        if (!loader) {
            setActiveAdapterLocale('en');
            return;
        }
        let cancelled = false;
        loader()
            .then(() => {
                LOADED_DAYJS_LOCALES.add(targetDayjsLocale);
                if (!cancelled) {
                    setActiveAdapterLocale(targetDayjsLocale);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setActiveAdapterLocale('en');
                }
            });
        return () => {
            cancelled = true;
        };
    }, [targetDayjsLocale]);

    useEffect(() => {
        const immediate = EAGER_PICKER_LOCALES[language] ?? LOADED_PICKER_LOCALES.get(language);
        if (immediate) {
            setPickerLocaleText(immediate);
            return;
        }
        const loader = LAZY_PICKER_LOCALE_LOADERS[language];
        if (!loader) {
            setPickerLocaleText(EAGER_PICKER_LOCALES.en);
            return;
        }
        let cancelled = false;
        loader()
            .then((pack) => {
                LOADED_PICKER_LOCALES.set(language, pack);
                if (!cancelled) {
                    setPickerLocaleText(pack);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setPickerLocaleText(EAGER_PICKER_LOCALES.en);
                }
            });
        return () => {
            cancelled = true;
        };
    }, [language]);

    const [startTime, setStartTime] = useState<Dayjs | null>(() =>
        dayjs().subtract(1, 'year').second(0).millisecond(0),
    );
    const [endTime, setEndTime] = useState<Dayjs | null>(() =>
        dayjs().add(1, 'hour').second(0).millisecond(0),
    );

    const onCustomStartChangeRef = useRef(onCustomStartChange);
    const onCustomEndChangeRef = useRef(onCustomEndChange);
    onCustomStartChangeRef.current = onCustomStartChange;
    onCustomEndChangeRef.current = onCustomEndChange;

    // Synchronize the visibly pre-filled default custom range with parent state on mount
    // so clicking Generate Report works immediately without re-typing.
    useEffect(() => {
        if (startTime?.isValid()) {
            onCustomStartChangeRef.current?.(startTime.toDate().toISOString());
        }
        if (endTime?.isValid()) {
            onCustomEndChangeRef.current?.(endTime.toDate().toISOString());
        }
        // Intentionally run once on mount for initial defaults.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleStartTimeChange = (newValue: Dayjs | null) => {
        if (!newValue || !newValue.isValid()) return;
        const normalized = newValue.second(0).millisecond(0);

        setStartTime(normalized);

        if (endTime && normalized.isAfter(endTime)) {
            setEndTime(normalized);
            onCustomEndChange?.(normalized.toDate().toISOString());
        }

        onCustomStartChange?.(normalized.toDate().toISOString());
    };

    const handleEndTimeChange = (newValue: Dayjs | null) => {
        if (!newValue || !newValue.isValid()) return;
        const normalized = newValue.second(0).millisecond(0);

        if (startTime && normalized.isBefore(startTime))
            return;

        setEndTime(normalized);
        onCustomEndChange?.(normalized.toDate().toISOString());
    };

    return (
        <LocalizationProvider
            dateAdapter={AdapterDayjs}
            adapterLocale={activeAdapterLocale}
            localeText={pickerLocaleText}
        >
            <Stack direction="row" spacing={2} sx={DATE_PICKER_STACK_SX}>
                <DateTimePicker
                    label={t('startDate')}
                    value={startTime}
                    onChange={handleStartTimeChange}
                    disabled={disabled}
                    sx={DATE_PICKER_FIELD_SX}
                />
                <DateTimePicker
                    label={t('endDate')}
                    value={endTime}
                    onChange={handleEndTimeChange}
                    disabled={disabled}
                    sx={DATE_PICKER_FIELD_SX}
                />
            </Stack>
        </LocalizationProvider>
    );
}
