"use client";

/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, Stack, Typography } from '@mui/material';
import AccountTreeRoundedIcon from '@mui/icons-material/AccountTreeRounded';
import AdminPanelSettingsRoundedIcon from '@mui/icons-material/AdminPanelSettingsRounded';
import CommuteRoundedIcon from '@mui/icons-material/CommuteRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import HubRoundedIcon from '@mui/icons-material/HubRounded';
import MapRoundedIcon from '@mui/icons-material/MapRounded';
import SettingsApplicationsRoundedIcon from '@mui/icons-material/SettingsApplicationsRounded';
import WalkRoundedIcon from '@mui/icons-material/DirectionsWalkRounded';
import Link from 'next/link';
import { useLanguage } from '@/app/contexts/LanguageContext';
import { getEnglishLocaleBundle, useLocaleBundle } from '@/lib/i18n/localeLoader';
import { fetchCurrentSession, OscarSessionInfo } from '@/lib/data/oscar/AuthSessionApi';
import OverflowTabs, { OverflowTabItem } from '@/app/_components/common/OverflowTabs';
import AdminLanesPanel from './panels/AdminLanesPanel';
import AdminOscarServicePanel from './panels/AdminOscarServicePanel';
import AdminMobileDetectorsPanel from './panels/AdminMobileDetectorsPanel';
import AdminSiteDiagramPanel from './panels/AdminSiteDiagramPanel';
import AdminModulesCatalogPanel from './panels/AdminModulesCatalogPanel';
import SiteReferencePanel from './panels/SiteReferencePanel';
import AdminAuditLogPanel from './panels/AdminAuditLogPanel';
import type { SchemaFormLabels } from './SchemaDrivenConfigForm';
import './AdminWorkspace.css';

export type AdminTabKey =
    | 'lanes'
    | 'service'
    | 'mobile'
    | 'siteDiagram'
    | 'modules'
    | 'siteReference'
    | 'auditLog';

export interface AdminWorkspaceProps {
    embeddedInSandbox?: boolean;
    initialTab?: AdminTabKey;
    onDataChanged?: () => void;
    /** Optional session override for Cypress component tests. */
    sessionOverride?: OscarSessionInfo | null;
}

const VALID_TABS: ReadonlySet<string> = new Set([
    'lanes',
    'service',
    'mobile',
    'siteDiagram',
    'modules',
    'siteReference',
    'auditLog',
]);

function resolveInitialTab(propTab?: AdminTabKey): AdminTabKey {
    if (propTab && VALID_TABS.has(propTab)) {
        return propTab;
    }
    if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const queryTab = params.get('tab');
        if (queryTab && VALID_TABS.has(queryTab)) {
            return queryTab as AdminTabKey;
        }
    }
    return 'lanes';
}

export default function AdminWorkspace({
    embeddedInSandbox = false,
    initialTab,
    onDataChanged,
    sessionOverride,
}: AdminWorkspaceProps) {
    const { language } = useLanguage();
    const bundle = useLocaleBundle(language);
    const fallbackCopy = getEnglishLocaleBundle().admin.adminConsole ?? {};
    const copy = useMemo<Record<string, string>>(
        () => ({ ...fallbackCopy, ...(bundle.admin.adminConsole ?? {}) }),
        [fallbackCopy, bundle.admin.adminConsole]
    );

    const [activeTab, setActiveTab] = useState<AdminTabKey>(() => resolveInitialTab(initialTab));
    const [session, setSession] = useState<OscarSessionInfo | null | undefined>(
        sessionOverride !== undefined ? sessionOverride : undefined
    );

    useEffect(() => {
        if (sessionOverride !== undefined) {
            setSession(sessionOverride);
            return;
        }
        let cancelled = false;
        fetchCurrentSession()
            .then((info) => {
                if (!cancelled) setSession(info);
            })
            .catch(() => {
                if (!cancelled) setSession(null);
            });
        return () => {
            cancelled = true;
        };
    }, [sessionOverride]);

    const schemaLabels = useMemo<SchemaFormLabels>(
        () => ({
            managedInUsersAlert: copy.managedInUsersAlert,
            openUsersConsole: copy.openUsersConsole,
            secretStoredBadge: copy.secretStoredBadge,
            secretLeaveBlankHint: copy.secretLeaveBlankHint,
            clearSecretLabel: copy.clearSecretLabel,
            addItem: copy.addItem,
            removeItem: copy.removeItem,
            subtypeLabel: copy.subtypeLabel,
            noneSelected: copy.noneSelected,
            showPasswordAria: copy.showPasswordAria,
            hidePasswordAria: copy.hidePasswordAria,
            mapKeyLabel: copy.mapKeyLabel,
            mapValueLabel: copy.mapValueLabel,
            lockedInfraFieldBadge: copy.lockedInfraFieldBadge,
            lockedInfraBanner: copy.lockedInfraBanner,
        }),
        [copy]
    );

    const readmeLabels = useMemo(
        () => ({
            title: copy.moduleManualTitle,
            loading: copy.loading,
            unavailable: copy.moduleManualUnavailable,
            close: copy.close,
        }),
        [copy]
    );

    const tabItems = useMemo<OverflowTabItem<AdminTabKey>[]>(
        () => [
            {
                value: 'lanes',
                label: copy.tabLanes,
                icon: <CommuteRoundedIcon fontSize="small" aria-hidden="true" />,
                testId: 'admin-tab-lanes',
            },
            {
                value: 'service',
                label: copy.tabOscarService,
                icon: <SettingsApplicationsRoundedIcon fontSize="small" aria-hidden="true" />,
                testId: 'admin-tab-service',
            },
            {
                value: 'mobile',
                label: copy.tabMobileDetectors,
                icon: <WalkRoundedIcon fontSize="small" aria-hidden="true" />,
                testId: 'admin-tab-mobile',
            },
            {
                value: 'siteDiagram',
                label: copy.tabSiteDiagram,
                icon: <MapRoundedIcon fontSize="small" aria-hidden="true" />,
                testId: 'admin-tab-site-diagram',
            },
            {
                value: 'modules',
                label: copy.tabAllModules,
                icon: <HubRoundedIcon fontSize="small" aria-hidden="true" />,
                testId: 'admin-tab-modules',
            },
            {
                value: 'siteReference',
                label: copy.tabSiteReference,
                icon: <AccountTreeRoundedIcon fontSize="small" aria-hidden="true" />,
                testId: 'admin-tab-site-reference',
            },
            {
                value: 'auditLog',
                label: copy.tabAuditLog || 'Audit Log',
                icon: <HistoryRoundedIcon fontSize="small" aria-hidden="true" />,
                testId: 'admin-tab-audit-log',
            },
        ],
        [copy]
    );

    const handleTabChange = (next: AdminTabKey) => {
        setActiveTab(next);
        if (!embeddedInSandbox && typeof window !== 'undefined') {
            try {
                const url = new URL(window.location.href);
                url.searchParams.set('tab', next);
                window.history.replaceState({}, '', url.toString());
            } catch {
                // Non-fatal in test harnesses
            }
        }
    };

    if (session && session.isAdmin === false) {
        return (
            <Box sx={{ py: 3 }} data-testid="admin-access-denied">
                <Alert
                    severity="warning"
                    action={
                        <Button component={Link} nativeButton={false} href="/" size="small" variant="outlined">
                            {copy.returnToDashboard}
                        </Button>
                    }
                >
                    {copy.adminRequired}
                </Alert>
            </Box>
        );
    }

    return (
        <Stack
            spacing={2}
            sx={{ pb: embeddedInSandbox ? 1 : 3, minInlineSize: 0 }}
            data-testid={embeddedInSandbox ? 'admin-workspace-sandbox' : 'admin-workspace'}
        >
            {!embeddedInSandbox && (
                <Stack direction="row" spacing={1.5} sx={{
                    alignItems: "center"
                }}>
                    <AdminPanelSettingsRoundedIcon
                        color="primary"
                        sx={{ fontSize: 34 }}
                        aria-hidden="true"
                    />
                    <Box>
                        <Typography variant="h4" component="h1">
                            {copy.pageTitle}
                        </Typography>
                        <Typography variant="body2" sx={{
                            color: "text.secondary"
                        }}>
                            {copy.pageSubtitle}
                        </Typography>
                    </Box>
                </Stack>
            )}

            <OverflowTabs<AdminTabKey>
                items={tabItems}
                value={activeTab}
                onChange={handleTabChange}
                ariaLabel={copy.tablistLabel}
                moreButtonAriaLabel={copy.moreTabsLabel}
                tablistTestId="admin-workspace-tablist"
                moreButtonTestId="admin-workspace-more-tabs"
                size={embeddedInSandbox ? 'compact' : 'default'}
                recheckKey={`${language}-${embeddedInSandbox}`}
            />

            <Box sx={{ minInlineSize: 0 }}>
                {activeTab === 'lanes' && (
                    <AdminLanesPanel
                        locale={language}
                        copy={copy}
                        schemaLabels={schemaLabels}
                        onDataChanged={onDataChanged}
                    />
                )}
                {activeTab === 'service' && (
                    <AdminOscarServicePanel
                        locale={language}
                        copy={copy}
                        schemaLabels={schemaLabels}
                        readmeLabels={readmeLabels}
                        onNavigateTab={handleTabChange}
                        onDataChanged={onDataChanged}
                    />
                )}
                {activeTab === 'mobile' && (
                    <AdminMobileDetectorsPanel
                        locale={language}
                        copy={copy}
                        schemaLabels={schemaLabels}
                        onDataChanged={onDataChanged}
                    />
                )}
                {activeTab === 'siteDiagram' && (
                    <AdminSiteDiagramPanel copy={copy} onDataChanged={onDataChanged} />
                )}
                {activeTab === 'modules' && (
                    <AdminModulesCatalogPanel
                        locale={language}
                        copy={copy}
                        schemaLabels={schemaLabels}
                        readmeLabels={readmeLabels}
                        onDataChanged={onDataChanged}
                    />
                )}
                {activeTab === 'siteReference' && (
                    <SiteReferencePanel locale={language} copy={copy} />
                )}
                {activeTab === 'auditLog' && <AdminAuditLogPanel copy={copy} />}
            </Box>
        </Stack>
    );
}
