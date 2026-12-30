/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

export type UiPack = Record<string, string>;
export type DiagnosticsPack = Record<string, string>;

export interface BuiltinRuleLocaleEntry {
    displayName: string;
    description: string;
    params: Record<string, string>;
}

export interface RulesPack {
    rules: Record<string, BuiltinRuleLocaleEntry>;
    units: Record<string, string>;
}

export interface HelpSectionItemPack {
    title: string;
    summary: string;
    troubleshooting?: string[];
}

export interface GlossaryEntryPack {
    term: string;
    meaning: string;
}

export interface HelpContentPack {
    dialogTitle: string;
    dialogSubtitle: string;
    tabs: {
        pages: string;
        reports: string;
        glossary: string;
        links: string;
        sop: string;
    };
    pagesIntro: string;
    troubleshootingHeading?: string;
    pages: HelpSectionItemPack[];
    reportsIntro: string;
    reports: HelpSectionItemPack[];
    formatsTitle: string;
    formats: HelpSectionItemPack[];
    glossaryIntro: string;
    glossaryTermHeader: string;
    glossaryMeaningHeader: string;
    glossary: GlossaryEntryPack[];
    linksIntro: string;
    adminLinkLabel: string;
    adminLinkDesc: string;
    videoGuidesLinkLabel: string;
    videoGuidesLinkDesc: string;
    supportBundleTitle: string;
    supportBundleDesc: string;
    supportBundlePrivacyNote: string;
    supportBundleButtonLabel: string;
    supportBundleCombinedSuccess: string;
    supportBundleClientFallback: string;
    supportBundleUnexpectedError: string;
    closeLabel: string;
}

export interface HelpPack {
    helpDialog: {
        content: HelpContentPack;
        systemUpdateShortcut: {
            title: string;
            desc: string;
            button: string;
        };
        topBarToolsCardTitle: string;
    };
    whatsNew: {
        ui: {
            tabLabel: string;
            heading: string;
            intro: string;
            newBadge: string;
            markReadBtn: string;
            upToDateLabel: string;
            openHelpSectionBtn: Record<'0' | '1' | '2' | '3', string>;
            audienceLabels: Record<'all' | 'operator' | 'supervisor' | 'admin', string>;
            viewWhatsNewAfterUpgradeBtn: string;
        };
        releases: Record<
            string,
            {
                title: string;
                subtitle: string;
                items: Record<
                    string,
                    {
                        title: string;
                        summary: string;
                        routeLabel?: string;
                    }
                >;
            }
        >;
    };
    videoGuides: {
        ui: {
            contextualStripLabel: string;
            watchButtonLabel: string;
            watchButtonAriaLabelWithContext: string;
            watchButtonAriaLabelSimple: string;
            closeVideoLabel: string;
            captionsNote: string;
            localCatalogCardTitle: string;
            localCatalogCardDesc: string;
            openLocalCatalogButtonLabel: string;
            openGithubCatalogButtonLabel: string;
            inAppCatalogHeading: string;
            inAppCatalogHint: string;
            tracks: Record<'A' | 'B' | 'C', string>;
        };
        entries: Record<
            string,
            {
                title: string;
                summary: string;
            }
        >;
    };
    platformIcons: Record<
        string,
        {
            symbolName: string;
            locationNote: string;
            highlightLabel: string;
        }
    >;
}

export interface TrainingLabPackEntry {
    chipLabel: string;
    title: string;
    screenshotCaption: string;
    whyItMatters: string;
    steps: string[];
    keyTerms: Array<{ term: string; meaning: string }>;
    commonPitfalls: string[];
    objectiveSummary: string;
    injectActionLabels?: string[];
    sampleFileLabels?: string[];
    copySnippetLabels?: string[];
    spotlightLabels?: Record<string, string>;
}

export interface TrainingPack {
    coachUi: Record<string, string>;
    tracks: Record<
        string,
        {
            shortLabel: string;
            title: string;
            subtitle: string;
            roleScope: string;
        }
    >;
    labs: Record<string, TrainingLabPackEntry>;
    launcher: Record<string, string>;
}

export interface SopDefaultContactLocale {
    role: string;
    channel: string;
    whenToContact: string;
}

export interface SopDefaultScenarioLocale {
    title: string;
    summary: string;
    trigger: string;
    steps: string[];
    doNot: string[];
    escalation: string;
}

export interface SopDefaultDispositionLocale {
    group: string;
    label: string;
    whenToUse: string;
    example: string;
    doNotConfuseWith: string;
}

export interface SopDefaultPackLocale {
    organizationName: string;
    siteName: string;
    summary: string;
    notes: string;
    contacts: {
        shiftSupervisor: SopDefaultContactLocale;
        secondaryInspection: SopDefaultContactLocale;
        maintenance: SopDefaultContactLocale;
        reachback: SopDefaultContactLocale;
    };
    scenarios: {
        'neutron-snm': SopDefaultScenarioLocale;
        'gamma-point-source': SopDefaultScenarioLocale;
        'norm-and-extended': SopDefaultScenarioLocale;
        'detector-fault-offline': SopDefaultScenarioLocale;
        'ups-power-loss': SopDefaultScenarioLocale;
        'hub-network-offline': SopDefaultScenarioLocale;
    };
    dispositionGroups: {
        real: string;
        innocent: string;
        falseAlarm: string;
        testMaintenance: string;
        tamperFault: string;
        other: string;
    };
    dispositionGuidance: Record<
        '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | '11',
        SopDefaultDispositionLocale
    >;
}

export interface AdminPack {
    extensions: {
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
        tabs: Record<string, string>;
    };
    diagnosticsExtension: Record<string, any>;
    sopExtension?: Record<string, any>;
    sopPlaybook?: Record<string, any>;
    sopDefaultPack?: SopDefaultPackLocale;
    usersAccess: Record<string, any>;
    onboarding: Record<string, string>;
    tlsTrust: {
        title: string;
        subtitle: string;
        downloadCaBtn: string;
        downloadLeafBtn: string;
        downloadChainBtn: string;
        badgeCaReady: string;
        badgeSelfSigned: string;
        fingerprintLabel: string;
        selfSignedMobileNote: string;
        tunnelTip: string;
        howToSummary: string;
        guides: Array<{ os: string; steps: string }>;
    };
    authInvite: {
        allFacilityLanes: string;
        mailSubject: string;
        welcomeLine: string;
        usernameLine: string;
        roleScopeLine: string;
        step1Line: string;
        step2Line: string;
        tempPasswordLine: string;
        expiresLine: string;
    };
    cargoUffPicker: Record<string, string>;
    cargoUffViewer: Record<string, string>;
    usbBackup: Record<string, any>;
    systemUpdate: Record<string, any>;
    adminConsole?: Record<string, string>;
    overflowTabs: {
        defaultMoreLabel: string;
        moreShortLabel?: string;
    };
}

export interface LocaleBundle {
    ui: UiPack;
    diagnostics: DiagnosticsPack;
    rules: RulesPack;
    help: HelpPack;
    training: TrainingPack;
    admin: AdminPack;
}
