/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import { Locale } from '@/app/contexts/LanguageContext';
import { getIntlLocale } from '@/app/utils/LocaleUtils';
import { EnrolledInviteCard, OscarUserRoleId } from '@/lib/data/oscar/AuthSessionApi';
import { getEnglishLocaleBundle, getLoadedAdminPack } from '@/lib/i18n/localeLoader';
import { interpolateTemplate } from '@/lib/i18n/localeRegistry';

export interface UsersBanner {
    severity: 'success' | 'error' | 'info' | 'warning';
    text: string;
}

export interface OneTimeTempPassword {
    username: string;
    password: string;
    card?: EnrolledInviteCard;
    isPhoneAccount?: boolean;
}

export interface OneTimeFedToken {
    id?: string;
    label: string;
    token: string;
}

export interface UsersUiCopy {
    pageTitle: string;
    pageSubtitle: string;
    tabs: {
        myAccount: string;
        users: string;
        federation: string;
        policy: string;
        recovery: string;
        systemUpdate: string;
        operatorOversight: string;
    };
    roles: Record<OscarUserRoleId, { label: string; desc: string }>;
    /** Shown when an administrator picks the OSCAR-MIKE phone upload role. */
    phoneAccountHint: string;
    accountSummaryTitle: string;
    staySignedInBadge: string;
    timedSessionBadge: (idleMin: number, maxHours: number) => string;
    allGatesScope: string;
    scopedGatesLabel: string;
    passkeysTitle: string;
    passkeysSubtitle: string;
    addPasskeyBtn: string;
    passkeyNicknameLabel: string;
    passkeyIpWarning: string;
    passkeyAlreadyExists: string;
    passkeyAddedSuccess: string;
    passkeyBlockedGuidance: string;
    noPasskeysYet: string;
    colName: string;
    colType: string;
    colCreated: string;
    colLastUsed: string;
    colActions: string;
    syncedBadge: string;
    deviceBoundBadge: string;
    renameBtn: string;
    removeBtn: string;
    changePasswordTitle: string;
    changePasswordDesc: string;
    currentPasswordLabel: string;
    newPasswordLabel: string;
    confirmPasswordLabel: string;
    showLabel: string;
    hideLabel: string;
    updatePasswordBtn: string;
    passwordUpdatedSuccess: string;
    passwordMismatchError: string;
    currentPasswordRequiredError: string;
    ssoAccountBadge: string;
    ssoManagedPasswordTitle: string;
    ssoManagedPasswordDesc: string;
    usersHeader: string;
    usersSubheader: string;
    addUserBtn: string;
    colUsername: string;
    colRole: string;
    colGateScope: string;
    colStatus: string;
    colSecurity: string;
    statusActive: string;
    statusDisabled: string;
    statusMustChangePw: string;
    editUserBtn: string;
    resetPwBtn: string;
    signOutDevicesBtn: string;
    deleteBtn: string;
    tempPasswordTitle: string;
    tempPasswordHint: string;
    copyBtn: string;
    copiedNotice: string;
    createUserDialogTitle: string;
    editUserDialogTitle: string;
    displayNameLabel: string;
    gateViewsInputLabel: string;
    gateViewsHelper: string;
    autoGenerateTempPwLabel: string;
    initialPasswordLabel: string;
    requirePwChangeOnLoginLabel: string;
    saveBtn: string;
    cancelBtn: string;
    fedHeader: string;
    fedSubheader: string;
    fedWhereToUseTitle: string;
    fedWhereToUseBody: string;
    openServersFedBtn: string;
    fedLabelInput: string;
    fedScopeInput: string;
    fedExpiryInput: string;
    fedNeverExpires: string;
    fed90Days: string;
    fed365Days: string;
    mintFedTokenBtn: string;
    newFedTokenTitle: string;
    newFedTokenHint: string;
    noFedTokens: string;
    revokeBtn: string;
    policyHeader: string;
    policySubheader: string;
    presetStaySignedInTitle: string;
    presetStaySignedInDesc: string;
    presetShiftKioskTitle: string;
    presetShiftKioskDesc: string;
    idleTimeoutLabel: string;
    maxTimeoutLabel: string;
    allowKeepSignedInLabel: string;
    oidcSectionTitle: string;
    oidcSectionDesc: string;
    enableOidcLabel: string;
    oidcProviderLabel: string;
    oidcIssuerLabel: string;
    oidcClientIdLabel: string;
    oidcClientSecretLabel: string;
    oidcAdminGroupLabel: string;
    oidcOperatorGroupLabel: string;
    oidcTrustedCaPathLabel: string;
    externalConsoleUrlLabel: string;
    externalConsoleUrlHelper: string;
    externalConsoleUrlError: string;
    openExternalSsoConsoleBtn: string;
    hubUpdatesCardTitle: string;
    hubUpdatesCardDesc: string;
    hubUpdatesOpenBtn: string;
    hubSitesOpenBtn: string;
    hubUsersOpenBtn: string;
    tunnelSsoTitle: string;
    tunnelSsoDesc: string;
    enableTunnelSsoLabel: string;
    tunnelHeaderLabel: string;
    tunnelGroupsHeaderLabel: string;
    tunnelSecretLabel: string;
    tunnelAutoViewerLabel: string;
    savePolicyBtn: string;
    policySavedSuccess: string;
    recoveryHeader: string;
    recoverySubheader: string;
    downloadChecklistBtn: string;
    confirmDeletePasskeyTitle: string;
    confirmDeletePasskeyBody: (name: string) => string;
    confirmDeleteUserTitle: string;
    confirmDeleteUserBody: (username: string) => string;
    confirmRevokeTokenTitle: string;
    confirmRevokeTokenBody: (label: string) => string;
}

export function getUsersAccessCopy(locale: Locale): UsersUiCopy {
    const raw = getLoadedAdminPack(locale).usersAccess;
    const en = getEnglishLocaleBundle().admin.usersAccess;
    const src = raw ?? en;
    const str = (key: string) => (src?.[key] ?? en[key] ?? '') as string;

    return {
        ...(en as unknown as UsersUiCopy),
        ...(src as unknown as UsersUiCopy),
        tabs: {
            ...en.tabs,
            ...(src.tabs ?? {}),
        },
        roles: {
            ...en.roles,
            ...(src.roles ?? {}),
        },
        timedSessionBadge: (idle, max) =>
            interpolateTemplate(str('timedSessionBadge'), { idle, max }),
        confirmDeletePasskeyBody: (name) =>
            interpolateTemplate(str('confirmDeletePasskeyBody'), { name }),
        confirmDeleteUserBody: (username) =>
            interpolateTemplate(str('confirmDeleteUserBody'), { username }),
        confirmRevokeTokenBody: (label) =>
            interpolateTemplate(str('confirmRevokeTokenBody'), { label }),
    };
}

export const USERS_ACCESS_COPY: Record<Locale, UsersUiCopy> = new Proxy(
    {} as Record<Locale, UsersUiCopy>,
    {
        get(_target, prop) {
            if (typeof prop !== 'string') return undefined;
            return getUsersAccessCopy(prop);
        },
    },
);

export function formatDateTime(epochMs: number, locale: Locale): string {
    if (!epochMs || epochMs <= 0) return '—';
    try {
        return new Intl.DateTimeFormat(getIntlLocale(locale), {
            dateStyle: 'medium',
            timeStyle: 'short',
        }).format(new Date(epochMs));
    } catch {
        return new Date(epochMs).toISOString();
    }
}

export function buildHubSectionUrl(
    baseUrl: string,
    sectionHash: '#sites' | '#users' | '#updates',
): string {
    try {
        const parsed = new URL(baseUrl);
        if ((parsed.pathname === '/' || parsed.pathname === '') && !parsed.hash) {
            return `${parsed.origin}/${sectionHash}`;
        }
    } catch {
        // Fall back to configured URL
    }
    return baseUrl;
}

export function buildRecoveryChecklistText(hostname: string): string {
    const lines = [
        '========================================================================',
        `OSCAR 4.3.0 — NON-IT INSTALL, BACKUP & HARDWARE REPLACEMENT CHECKLIST`,
        `Generated: ${new Date().toISOString()} | Node: ${hostname}`,
        '========================================================================',
        '',
        '1. KEEP THIS SEPARATE FROM THE SERVER:',
        '   - Copy secrets/backup-key.txt to an offline USB drive or supervisor safe.',
        '   - Keep at least two Administrator accounts (or one Passkey + one Password',
        '     saved in your facility safe) so a lost phone/YubiKey never locks you out.',
        '',
        '2. ROUTINE SINGLE-COMMAND BACKUP (INCLUDES ALL USERS, PASSKEYS & TUNNEL):',
        '   - Linux:   sudo bash oscar.sh backup && sudo bash oscar.sh backup-verify',
        '   - Windows: .\\oscar.bat backup   then   .\\oscar.bat backup-verify',
        '   What is inside the encrypted snapshot automatically:',
        '     * PostGIS database + immutable Parquet archive parity receipts',
        '     * All user accounts, roles, gate scopes, Passkeys & Federation Tokens',
        '     * TLS certificates (.env, secrets/, tls/)',
        '     * Encrypted Zero-Trust WireGuard remote-access tunnel state & config (remote-access/)',
        '',
        '3. FULL HARDWARE REPLACEMENT (IF SERVER FAILS):',
        '   Step A: Extract oscar-4.3.0.zip on the replacement Ubuntu 24.04/26.04 LTS or Windows 11 PC.',
        '   Step B: Attach your backup drive and place secrets/backup-key.txt in place.',
        '   Step C: Run:',
        '           Linux:   sudo bash oscar.sh restore --backup <BACKUP_ID> --confirm <BACKUP_ID>',
        '           Windows: .\\oscar.bat restore -BackupId <BACKUP_ID> -Confirm <BACKUP_ID>',
        '   Result: Every user account, Passkey, active session, lane configuration, historical',
        '           alarm, and Zero-Trust WireGuard tunnel reconnects automatically.',
        '',
    ];
    return lines.join('\n');
}
