"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import {
    Alert,
    Box,
    LinearProgress,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import OverflowTabs, { OverflowTabItem } from '@/app/_components/common/OverflowTabs';
import KeyRoundedIcon from '@mui/icons-material/KeyRounded';
import PersonAddAlt1RoundedIcon from '@mui/icons-material/PersonAddAlt1Rounded';
import VpnKeyRoundedIcon from '@mui/icons-material/VpnKeyRounded';
import ShieldRoundedIcon from '@mui/icons-material/ShieldRounded';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import SystemUpdateAltRoundedIcon from '@mui/icons-material/SystemUpdateAltRounded';
import AssessmentRoundedIcon from '@mui/icons-material/AssessmentRounded';
import { PlatformIconBadge } from '@/app/_components/common/PlatformIcons';
import OperatorOversightPanel from '@/app/_components/national/OperatorOversightPanel';
import { useLanguage } from '@/app/contexts/LanguageContext';
import { DataSourceContext } from '@/app/contexts/DataSourceContext';
import {
    adminUpdateSecurityPolicy,
    AdminOverviewResponse,
    EnrolledInviteCard,
    fetchAdminOverview,
    fetchCurrentSession,
    fetchMyPasskeys,
    isExternalSsoAuthSource,
    isPasskeyRegistrationSupported,
    normalizeTrustedHttpsConsoleUrl,
    OscarSessionInfo,
    PasskeyListResponse,
    SecurityPolicySummary,
} from '@/lib/data/oscar/AuthSessionApi';
import {
    BulkEnrollDialog,
    OnboardingPackDialog,
    useBulkStrings,
} from '@/app/_components/users/OnboardingInviteDialogs';
import {
    buildRecoveryChecklistText,
    OneTimeFedToken,
    OneTimeTempPassword,
    USERS_ACCESS_COPY,
    UsersBanner,
} from '@/app/_components/users/usersAccessTypes';
import MyAccountPasskeysPanel from '@/app/_components/users/panels/MyAccountPasskeysPanel';
import UsersRolesPanel from '@/app/_components/users/panels/UsersRolesPanel';
import FederationTokensPanel from '@/app/_components/users/panels/FederationTokensPanel';
import SignInSsoPolicyPanel from '@/app/_components/users/panels/SignInSsoPolicyPanel';
import BackupRecoveryPanel from '@/app/_components/users/panels/BackupRecoveryPanel';
import SystemUpdateHubPanel from '@/app/_components/users/panels/SystemUpdateHubPanel';

export default function UsersAccessManager() {
    const { language: locale } = useLanguage();
    const copy = USERS_ACCESS_COPY[locale] || USERS_ACCESS_COPY.en;
    const bulkCopy = useBulkStrings(locale);
    const dataSourceCtx = React.useContext(DataSourceContext);
    const scopedHref = dataSourceCtx?.scopedHref ?? ((p: string) => p);

    const [activeTab, setActiveTab] = React.useState(0);
    const appliedInitialTabQueryRef = React.useRef(false);
    const [loading, setLoading] = React.useState(true);
    const [banner, setBanner] = React.useState<UsersBanner | null>(null);

    const [session, setSession] = React.useState<OscarSessionInfo | null>(null);
    const [passkeySupported, setPasskeySupported] = React.useState(false);
    const [passkeyData, setPasskeyData] = React.useState<PasskeyListResponse | null>(null);
    const [showPasswords, setShowPasswords] = React.useState(false);

    // Admin state
    const [overview, setOverview] = React.useState<AdminOverviewResponse | null>(null);
    const [oneTimeTempPassword, setOneTimeTempPassword] = React.useState<OneTimeTempPassword | null>(null);
    const [oneTimeFedToken, setOneTimeFedToken] = React.useState<OneTimeFedToken | null>(null);
    const [bulkDialogOpen, setBulkDialogOpen] = React.useState(false);
    const [onboardingPackCards, setOnboardingPackCards] = React.useState<EnrolledInviteCard[]>([]);
    const [inviteBaseOrigin, setInviteBaseOrigin] = React.useState<string>(() =>
        typeof window !== 'undefined' ? window.location.origin : 'https://oscar.local',
    );

    // Policy state
    const [policyDraft, setPolicyDraft] = React.useState<SecurityPolicySummary | null>(null);
    const [oidcSecretDraft, setOidcSecretDraft] = React.useState('[UNCHANGED]');
    const [tunnelSecretDraft, setTunnelSecretDraft] = React.useState('[UNCHANGED]');
    const [externalConsoleUrlError, setExternalConsoleUrlError] = React.useState<string | null>(null);

    const loadAll = React.useCallback(async () => {
        setLoading(true);
        try {
            const [sess, pkSupported, pkList] = await Promise.all([
                fetchCurrentSession(),
                isPasskeyRegistrationSupported(),
                fetchMyPasskeys().catch((): null => null),
            ]);
            setSession(sess);
            setPasskeySupported(pkSupported);
            if (pkList) setPasskeyData(pkList);

            if (sess?.isAdmin) {
                const adminData = await fetchAdminOverview();
                setOverview(adminData);
                setPolicyDraft(adminData.policy);
                setOidcSecretDraft(adminData.policy.oidcHasClientSecret ? '[UNCHANGED]' : '');
                setTunnelSecretDraft(adminData.policy.trustedTunnelHasSharedSecret ? '[UNCHANGED]' : '');
            }
        } catch (err: any) {
            setBanner({ severity: 'error', text: err?.message || 'Failed to load account settings.' });
        } finally {
            setLoading(false);
        }
    }, []);

    React.useEffect(() => {
        loadAll();
    }, [loadAll]);

    const copyText = async (text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setBanner({ severity: 'success', text: copy.copiedNotice });
        } catch {
            // Fallback selection handled visually
        }
    };

    const handleSavePolicy = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!policyDraft) return;
        const rawConsoleUrl = (policyDraft.externalIdentityConsoleUrl ?? '').trim();
        if (rawConsoleUrl && !normalizeTrustedHttpsConsoleUrl(rawConsoleUrl)) {
            setExternalConsoleUrlError(copy.externalConsoleUrlError);
            setBanner({ severity: 'error', text: copy.externalConsoleUrlError });
            return;
        }
        setExternalConsoleUrlError(null);
        setBanner(null);
        try {
            const saved = await adminUpdateSecurityPolicy({
                ...policyDraft,
                externalIdentityConsoleUrl: rawConsoleUrl ? normalizeTrustedHttpsConsoleUrl(rawConsoleUrl) ?? '' : '',
                oidcClientSecret: oidcSecretDraft,
                trustedTunnelSharedSecret: tunnelSecretDraft,
            });
            setPolicyDraft(saved);
            setOidcSecretDraft(saved.oidcHasClientSecret ? '[UNCHANGED]' : '');
            setTunnelSecretDraft(saved.trustedTunnelHasSharedSecret ? '[UNCHANGED]' : '');
            setBanner({ severity: 'success', text: copy.policySavedSuccess });
            await dataSourceCtx?.refreshSession();
        } catch (err: any) {
            setBanner({ severity: 'error', text: err?.message || 'Could not save policy.' });
        }
    };

    const handleDownloadRecoveryChecklist = () => {
        const hostname = typeof window !== 'undefined' ? window.location.hostname : 'oscar.local';
        const blob = new Blob([buildRecoveryChecklistText(hostname)], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `oscar-recovery-checklist-${hostname}.txt`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const isAdmin = Boolean(session?.isAdmin);
    const isExternalSsoAccount = isExternalSsoAuthSource(session?.authSource);

    React.useEffect(() => {
        if (!isAdmin || appliedInitialTabQueryRef.current || typeof window === 'undefined') {
            return;
        }
        const qTab = new URLSearchParams(window.location.search).get('tab')?.toLowerCase();
        if (qTab === 'update' || qTab === 'system-update') {
            appliedInitialTabQueryRef.current = true;
            setActiveTab(5);
        } else if (qTab === 'recovery') {
            appliedInitialTabQueryRef.current = true;
            setActiveTab(4);
        } else if (qTab === 'oversight' || qTab === 'operator-oversight') {
            appliedInitialTabQueryRef.current = true;
            setActiveTab(6);
        }
    }, [isAdmin]);

    const rpSupported = passkeyData ? passkeyData.rpIdSupported : Boolean(session?.rpIdSupported);
    const validExternalConsoleUrl = normalizeTrustedHttpsConsoleUrl(
        policyDraft?.externalIdentityConsoleUrl ?? overview?.policy?.externalIdentityConsoleUrl,
    );

    return (
        <Stack spacing={2.5} sx={{ maxWidth: 1360, mx: 'auto', width: '100%' }}>
            <Box>
                <Stack
                    direction="row"
                    spacing={1.5}
                    sx={{
                        alignItems: "center",
                        mb: 0.5
                    }}>
                    <PlatformIconBadge iconKey="users" size="header" />
                    <Typography variant="h4" sx={{
                        fontWeight: 700
                    }}>
                        {copy.pageTitle}
                    </Typography>
                </Stack>
                <Typography variant="body1" sx={{
                    color: "text.secondary"
                }}>
                    {copy.pageSubtitle}
                </Typography>
            </Box>

            {loading && <LinearProgress />}

            {banner && (
                <Alert severity={banner.severity} onClose={() => setBanner(null)}>
                    {banner.text}
                </Alert>
            )}

            <Paper variant="outlined" sx={{ borderRadius: 2 }}>
                <OverflowTabs<number>
                    items={[
                        {
                            value: 0,
                            icon: <KeyRoundedIcon fontSize="small" />,
                            label: copy.tabs.myAccount,
                        },
                        ...(isAdmin
                            ? ([
                                {
                                    value: 1,
                                    icon: <PersonAddAlt1RoundedIcon fontSize="small" />,
                                    label: copy.tabs.users,
                                },
                                {
                                    value: 2,
                                    icon: <VpnKeyRoundedIcon fontSize="small" />,
                                    label: copy.tabs.federation,
                                },
                                {
                                    value: 3,
                                    icon: <ShieldRoundedIcon fontSize="small" />,
                                    label: copy.tabs.policy,
                                },
                                {
                                    value: 4,
                                    icon: <DownloadRoundedIcon fontSize="small" />,
                                    label: copy.tabs.recovery,
                                },
                                {
                                    value: 5,
                                    icon: <SystemUpdateAltRoundedIcon fontSize="small" />,
                                    label: copy.tabs.systemUpdate,
                                    testId: 'users-tab-system-update',
                                },
                                {
                                    value: 6,
                                    icon: <AssessmentRoundedIcon fontSize="small" />,
                                    label: copy.tabs.operatorOversight,
                                    testId: 'users-tab-operator-oversight',
                                },
                            ] as OverflowTabItem<number>[])
                            : []),
                    ]}
                    value={activeTab}
                    onChange={(next) => setActiveTab(next)}
                    ariaLabel={copy.pageTitle}
                    moreButtonTestId="users-tabs-more-btn"
                    moreMenuTestId="users-tabs-more-menu"
                    moreItemTestIdPrefix="users-more-item"
                    recheckKey={`${locale}-${isAdmin}`}
                    sx={{ px: 1 }}
                />

                <Box sx={{ p: { xs: 2, md: 3 } }}>
                    {activeTab === 0 && (
                        <MyAccountPasskeysPanel
                            locale={locale}
                            copy={copy}
                            session={session}
                            isExternalSsoAccount={isExternalSsoAccount}
                            rpSupported={rpSupported}
                            passkeySupported={passkeySupported}
                            passkeyData={passkeyData}
                            onPasskeyDataChange={setPasskeyData}
                            validExternalConsoleUrl={validExternalConsoleUrl}
                            showPasswords={showPasswords}
                            onToggleShowPasswords={() => setShowPasswords((prev) => !prev)}
                            onSetBanner={setBanner}
                            onRefreshSession={dataSourceCtx?.refreshSession}
                        />
                    )}

                    {isAdmin && activeTab === 1 && overview && (
                        <UsersRolesPanel
                            locale={locale}
                            copy={copy}
                            bulkCopy={bulkCopy}
                            session={session}
                            passkeyData={passkeyData}
                            users={overview.users}
                            validExternalConsoleUrl={validExternalConsoleUrl}
                            oneTimeTempPassword={oneTimeTempPassword}
                            setOneTimeTempPassword={setOneTimeTempPassword}
                            showPasswords={showPasswords}
                            onOpenBulkEnroll={() => setBulkDialogOpen(true)}
                            onOpenOnboardingPack={setOnboardingPackCards}
                            onCopyText={copyText}
                            onSetBanner={setBanner}
                            onReloadAll={loadAll}
                            onRefreshSession={dataSourceCtx?.refreshSession}
                        />
                    )}

                    {isAdmin && activeTab === 2 && overview && (
                        <FederationTokensPanel
                            locale={locale}
                            copy={copy}
                            federationTokens={overview.federationTokens}
                            mobileTokens={overview.mobileTokens ?? []}
                            scopedHref={scopedHref}
                            oneTimeFedToken={oneTimeFedToken}
                            setOneTimeFedToken={setOneTimeFedToken}
                            onCopyText={copyText}
                            onSetBanner={setBanner}
                            onReloadAll={loadAll}
                        />
                    )}

                    {isAdmin && activeTab === 3 && policyDraft && (
                        <SignInSsoPolicyPanel
                            copy={copy}
                            policyDraft={policyDraft}
                            setPolicyDraft={setPolicyDraft}
                            oidcSecretDraft={oidcSecretDraft}
                            setOidcSecretDraft={setOidcSecretDraft}
                            tunnelSecretDraft={tunnelSecretDraft}
                            setTunnelSecretDraft={setTunnelSecretDraft}
                            externalConsoleUrlError={externalConsoleUrlError}
                            setExternalConsoleUrlError={setExternalConsoleUrlError}
                            onSavePolicy={handleSavePolicy}
                        />
                    )}

                    {isAdmin && activeTab === 4 && overview && (
                        <BackupRecoveryPanel
                            copy={copy}
                            recovery={overview.recovery}
                            onDownloadRecoveryChecklist={handleDownloadRecoveryChecklist}
                            onOpenSystemUpdateTab={() => setActiveTab(5)}
                        />
                    )}

                    {isAdmin && activeTab === 5 && (
                        <SystemUpdateHubPanel
                            copy={copy}
                            isAdmin={isAdmin}
                            validExternalConsoleUrl={validExternalConsoleUrl}
                        />
                    )}

                    {isAdmin && activeTab === 6 && (
                        <OperatorOversightPanel
                            reportHref={scopedHref('/report?reportType=OPERATOR_ASSESSMENT')}
                        />
                    )}
                </Box>
            </Paper>

            {/* Bulk Roster Upload & Paste Dialog */}
            <BulkEnrollDialog
                open={bulkDialogOpen}
                locale={locale}
                existingUsernames={new Set((overview?.users || []).map((u) => u.username.toLowerCase()))}
                baseOrigin={inviteBaseOrigin}
                onBaseOriginChange={setInviteBaseOrigin}
                onClose={() => setBulkDialogOpen(false)}
                onEnrolled={async (cards, summaryMessage, rowErrors) => {
                    setBulkDialogOpen(false);
                    setOnboardingPackCards(cards);
                    if (rowErrors.length > 0) {
                        setBanner({
                            severity: 'warning',
                            text: `${summaryMessage} (${rowErrors.length} row error(s)).`,
                        });
                    } else {
                        setBanner({ severity: 'success', text: summaryMessage });
                    }
                    await loadAll();
                }}
            />

            {/* Ready-to-Send Startup Messages & 1-Tap Passkey/Password QR Pack */}
            <OnboardingPackDialog
                open={onboardingPackCards.length > 0}
                cards={onboardingPackCards}
                locale={locale}
                baseOrigin={inviteBaseOrigin}
                onBaseOriginChange={setInviteBaseOrigin}
                onCopiedNotice={() => setBanner({ severity: 'success', text: copy.copiedNotice })}
                onClose={() => setOnboardingPackCards([])}
            />
        </Stack>
    );
}
