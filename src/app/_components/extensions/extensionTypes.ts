/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import { Locale } from '@/app/contexts/LanguageContext';
import { ExtensionDomain } from '@/lib/data/oscar/RuntimeExtensionsApi';
import { getEnglishLocaleBundle, getLoadedAdminPack } from '@/lib/i18n/localeLoader';

export interface ExtUiCopy {
    pageTitle: string;
    pageSubtitle: string;
    adminRequired: string;
    upgradeSafeNote: string;
    tablistLabel: string;
    moreTabsLabel: string;
    refreshBtn: string;
    shippedDefaultBadge: string;
    customOverrideBadge: string;
    notLoadedBadge: string;
    resetToDefaultBtn: string;
    uploadBtn: string;
    uploadingLabel: string;
    cancelBtn: string;
    confirmResetTitle: string;
    confirmResetBody: string;
    confirmResetAction: string;
    emlVerificationEd25519: string;
    emlVerificationAllowlist: string;
    emlVerificationSignedJar: string;
    emlVerificationSignedJarUnpinned: string;
    emlVerificationAdminTrust: string;
    ocrActiveCardTitle?: string;
    ocrEngineLabel?: string;
    ocrPackageLabel?: string;
    ocrPlateRulesLabel?: string;
    ocrFastRoiLabel?: string;
    ocrFastRoiEnabled?: string;
    ocrFastRoiStandardOnly?: string;
    ocrActiveModelFilesLabel?: string;
    ocrDownloadStarterPackBtn?: string;
    ocrUploadCardTitle?: string;
    ocrUploadHint?: string;
    ocrSpecSummary?: string;
    ocrSpecBody?: string;
    ocrSpecExampleAria?: string;
    tabs: Record<ExtensionDomain, string>;
}

export function getExtUiCopy(locale: Locale): ExtUiCopy {
    const pack = getLoadedAdminPack(locale).extensions;
    const en = getEnglishLocaleBundle().admin.extensions;
    const src = pack ?? en;
    return {
        ...en,
        ...src,
        tabs: {
            ...(en.tabs as Record<ExtensionDomain, string>),
            ...(src.tabs as Record<ExtensionDomain, string>),
        },
    };
}

export const EXT_COPY: Record<Locale, ExtUiCopy> = new Proxy(
    {} as Record<Locale, ExtUiCopy>,
    {
        get(_target, prop) {
            if (typeof prop !== 'string') return undefined;
            return getExtUiCopy(prop);
        },
    },
);

export const TAB_ORDER: ExtensionDomain[] = [
    'ocr',
    'maps',
    'spectroscopy',
    'trusted-certs',
    'policy-packs',
    'eml',
    'uff',
    'diagnostics',
    'sop',
];

export const VALID_EXTENSION_TABS = new Set<ExtensionDomain>(TAB_ORDER);

export interface PendingConfirmAction {
    domain: ExtensionDomain;
    payload: Record<string, unknown>;
    title: string;
    body: string;
    confirmLabel: string;
}

export type ExtensionUploadHandler = (
    domain: ExtensionDomain,
    file: File | null | undefined,
    extra?: Record<string, string>,
    onSuccess?: () => void
) => Promise<void>;
