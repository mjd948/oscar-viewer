import { Stack } from "@mui/material";
import { DateTimePicker, LocalizationProvider } from "@mui/x-date-pickers";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import React, { useEffect, useState } from "react";
import dayjs, { Dayjs } from "dayjs";
import 'dayjs/locale/el';
import 'dayjs/locale/es';
import 'dayjs/locale/fr';
import { elGR, enUS, esES, frFR } from '@mui/x-date-pickers/locales';
import { useLanguage } from '@/app/contexts/LanguageContext';
import { getLocaleMeta } from '@/lib/i18n/localeRegistry';

const PICKER_LOCALES: Record<string, typeof enUS> = {
    en: enUS,
    es: esES,
    fr: frFR,
    el: elGR,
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

    const [startTime, setStartTime] = useState<Dayjs>(dayjs().subtract(1, 'year'));
    const [endTime, setEndTime] = useState<Dayjs>(dayjs().add(1, 'hour'));

    const handleStartTimeChange = (newValue: Dayjs) => {
        if (!newValue) return;

        setStartTime(newValue);

        if (newValue && endTime && newValue.isAfter(endTime))
            setEndTime(newValue);

        onCustomStartChange?.(newValue.toDate().toISOString());
    };

    const handleEndTimeChange = (newValue: Dayjs) => {
        if (!newValue) return;

        if (startTime && newValue && newValue.isBefore(startTime))
            return;

        setEndTime(newValue);
        onCustomEndChange?.(newValue.toDate().toISOString());
    };

    const pickerLocale = PICKER_LOCALES[language] ?? enUS;

    return (
        <LocalizationProvider
            dateAdapter={AdapterDayjs}
            adapterLocale={activeAdapterLocale}
            localeText={pickerLocale.components.MuiLocalizationProvider.defaultProps.localeText}
        >
            <Stack direction="row" spacing={2} width={"100%"} justifyContent={"stretch"}>
                <DateTimePicker
                    label={t('startDate')}
                    value={startTime}
                    onChange={handleStartTimeChange}
                    disabled={disabled}
                    sx={{ width: "100%" }}
                />
                <DateTimePicker
                    label={t('endDate')}
                    value={endTime}
                    onChange={handleEndTimeChange}
                    disabled={disabled}
                    sx={{ width: "100%" }}
                />
            </Stack>
        </LocalizationProvider>
    );
}
