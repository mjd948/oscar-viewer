"use client";

import * as React from 'react';
import dynamic from 'next/dynamic';
import Box from '@mui/material/Box';
import Toolbar from '@mui/material/Toolbar';
import CssBaseline from '@mui/material/CssBaseline';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import MenuIcon from '@mui/icons-material/Menu';
import {Alert, Stack} from '@mui/material';
import AlarmAudio from '@/app/_components/AlarmAudio';
import GlobalAlarmStreamMonitor from '@/app/hooks/useGlobalAlarmStreamMonitor';
import {HeaderSlotProvider} from '@/app/_components/layout/HeaderSlot';
import {UpsStatusContext} from '@/app/contexts/UpsStatusContext';
import {UpsGlobalAlertBanner} from '@/app/_components/health/UpsStatusPanel';
import GlobalActiveAlarmBanner from '@/app/_components/GlobalActiveAlarmBanner';
import {AppBar, DrawerHeader} from './navbar/navbarStyles';
import {useNavbarShellServices} from './navbar/useNavbarShellServices';
import {NavbarSandboxBadges} from './navbar/NavbarSandboxBadges';
import {OperationalViewSelector} from './navbar/OperationalViewSelector';
import {NavbarAccountAndUtilityControls} from './navbar/NavbarAccountAndUtilityControls';
import {NavbarSettingsMenu} from './navbar/NavbarSettingsMenu';
import {NavbarNavigationDrawer} from './navbar/NavbarNavigationDrawer';

const HelpDialog = dynamic(() => import('@/app/_components/HelpDialog'), {ssr: false});
const TrainingCoachDock = dynamic(() => import('@/app/_components/sandbox/TrainingCoachDock'), {ssr: false});
const AddPageDialog = dynamic(() => import('@/app/_components/layout/AddPageDialog'), {ssr: false});
const SandboxSplitAdminShell = dynamic(() => import('./navbar/SandboxSplitAdminShell'), {ssr: false});

export default function Navbar({
    children,
    onAcademyRedirect,
}: {
    children: React.ReactNode;
    onAcademyRedirect?: (url: string) => void;
}) {
    const shell = useNavbarShellServices();
    const {t, coachUi, sandboxStatus} = shell;
    const CoachDockComponent = shell.trainingCoachDockComponent ?? TrainingCoachDock;

    const upsContextValue = React.useMemo(
        () => ({
            provided: true,
            upsStatus: shell.upsStatus,
            refreshUpsStatusNow: shell.refreshUpsStatusNow,
            globalUpsBannerActive: shell.globalUpsBannerActive,
        }),
        [shell.globalUpsBannerActive, shell.refreshUpsStatusNow, shell.upsStatus],
    );

    return (
        <Box sx={{display: 'flex', minInlineSize: 0, maxInlineSize: '100%'}}>
            <CssBaseline />
            <AppBar
                position="fixed"
                open={shell.drawerOpen}
                elevation={0}
                sx={{
                    backgroundColor: 'background.default',
                    color: 'text.primary',
                    borderBottom: sandboxStatus.sandboxMode ? '2px solid #f59e0b' : 'solid',
                    borderColor: sandboxStatus.sandboxMode ? '#f59e0b' : 'action.selected',
                    displayPrint: 'none',
                }}
                isDesktop={shell.isDesktop}
            >
                <Toolbar sx={{px: {xs: 1, sm: 2}, minBlockSize: {xs: 56, sm: 64}}}>
                    <IconButton
                        color="inherit"
                        aria-label={t('openDrawer')}
                        data-testid="navbar-drawer-toggle"
                        onClick={shell.handleDrawerOpen}
                        sx={{
                            marginInlineEnd: sandboxStatus.sandboxMode
                                ? {xs: 0.5, sm: 1, lg: 1.5}
                                : {xs: 0.5, sm: 2, md: 4},
                            minInlineSize: 44,
                            minBlockSize: 44,
                            flexShrink: 0,
                            ...(shell.drawerOpen && {display: 'none'}),
                        }}
                    >
                        <MenuIcon aria-hidden="true" />
                    </IconButton>
                    <Stack
                        direction="row"
                        sx={{
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flex: '1 1 0%',
                            minInlineSize: 0,
                            gap: sandboxStatus.sandboxMode ? {xs: 0.5, sm: 0.75} : {xs: 0.5, sm: 1},
                        }}>
                        <Stack
                            direction="row"
                            spacing={sandboxStatus.sandboxMode ? {xs: 0.5, sm: 0.75} : {xs: 0.5, sm: 1}}
                            sx={{alignItems: 'center', minInlineSize: 0, flexShrink: 1}}>
                            <Typography variant="h6" noWrap component="div" data-testid="navbar-app-title" sx={{flexShrink: 0}}>
                                {t('appTitle')}
                            </Typography>
                            <NavbarSandboxBadges
                                sandboxStatus={sandboxStatus}
                                coachUi={coachUi}
                                isAcademySession={shell.isAcademySession}
                                activePresenceBrowsers={shell.activePresenceBrowsers}
                                activePresenceUsers={shell.activePresenceUsers}
                                presenceParticipantList={shell.presenceParticipantList}
                                sandboxIndicatorTooltip={shell.sandboxIndicatorTooltip}
                                coachOpen={shell.coachOpen}
                                onToggleCoach={() => shell.setCoachOpen((prev) => !prev)}
                            />
                        </Stack>
                        <Box
                            ref={shell.setHeaderSlot}
                            data-testid="page-header-slot"
                            sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1,
                                flex: '1 1 0%',
                                minInlineSize: 0,
                                overflow: 'hidden',
                            }}
                        />
                        <OperationalViewSelector
                            variant="navbar"
                            scopedViewDropdown={shell.scopedViewDropdown}
                            scopedSelectValue={shell.scopedSelectValue}
                            activeViewKey={shell.activeViewKey}
                            totalCatalogLaneCount={shell.totalCatalogLaneCount}
                            sandboxMode={Boolean(sandboxStatus.sandboxMode)}
                            onRefreshViews={shell.refreshOperationalViews}
                            onChange={shell.handleScopedViewChange}
                            t={t}
                        />
                        <NavbarAccountAndUtilityControls
                            sandboxMode={Boolean(sandboxStatus.sandboxMode)}
                            authenticatedUsername={shell.authenticatedUsername}
                            displayName={shell.currentSession?.displayName}
                            isReadOnly={Boolean(shell.currentSession?.isReadOnly)}
                            scopedHref={shell.scopedHref}
                            onLogout={() => void shell.handleLogout()}
                            coachOpen={shell.coachOpen}
                            onToggleCoach={() => shell.setCoachOpen((prev) => !prev)}
                            coachUi={coachUi}
                            whatsNewUnread={shell.whatsNewUnread}
                            onOpenHelp={() => {
                                shell.setHelpInitialTab(0);
                                shell.setHelpDialogOpen(true);
                            }}
                            onOpenSettings={shell.handleSettingsMenuOpen}
                            visualUnreadAlert={shell.visualUnreadAlert}
                            continuousAlarmAudio={shell.continuousAlarmAudio}
                            unreadAlarmCount={shell.unreadAlarmCount}
                            volumeValue={shell.volumeValue}
                            onToggleAlarmAudioMute={shell.handleToggleAlarmAudioMute}
                            t={t}
                        />
                    </Stack>
                </Toolbar>
            </AppBar>

            {shell.helpDialogOpen && (
                <HelpDialog
                    open={shell.helpDialogOpen}
                    initialTab={shell.helpInitialTab}
                    whatsNewUnread={shell.whatsNewUnread}
                    onWhatsNewViewed={() => shell.setWhatsNewUnread(false)}
                    onClose={() => shell.setHelpDialogOpen(false)}
                    isAdmin={shell.currentSession?.isAdmin !== false}
                    onOpenGuidedWalkthrough={() => {
                        shell.setHelpDialogOpen(false);
                        shell.setCoachOpen(true);
                    }}
                    activePathname={shell.pathname ?? undefined}
                    nodes={shell.configuredNodes}
                    stateSummary={{
                        configuredNodeCount: shell.configuredNodes.length,
                        activeViewKey: shell.activeViewKey ?? null,
                        viewError: shell.viewError ?? null,
                        unreadAlarmCount: shell.unreadAlarmCount,
                        authenticatedUserPresent: Boolean(shell.authenticatedUsername),
                    }}
                />
            )}

            <NavbarSettingsMenu
                anchorEl={shell.settingsAnchorEl}
                open={shell.settingsMenuOpen}
                onClose={shell.handleSettingsMenuClose}
                notificationsEnabled={shell.notificationsEnabled}
                onToggleNotifications={() => void shell.handleNotifications()}
                alarmBannerEnabled={shell.alarmBannerEnabled}
                onAlarmBannerChange={shell.setAlarmBannerEnabled}
                visualUnreadAlert={shell.visualUnreadAlert}
                onVisualUnreadAlertChange={shell.setVisualUnreadAlert}
                continuousAlarmAudio={shell.continuousAlarmAudio}
                onContinuousAlarmAudioChange={shell.setContinuousAlarmAudio}
                volumeValue={shell.volumeValue}
                onVolumeChange={shell.handleVolumeChange}
                t={t}
            />

            <NavbarNavigationDrawer
                isDesktop={shell.isDesktop}
                drawerOpen={shell.drawerOpen}
                onDrawerClose={shell.handleDrawerClose}
                isAdmin={shell.currentSession?.isAdmin !== false}
                scopedHref={shell.scopedHref}
                navPages={shell.navPages}
                onOpenAddPage={() => shell.setAddPageDialogOpen(true)}
                scopedViewDropdown={shell.scopedViewDropdown}
                scopedSelectValue={shell.scopedSelectValue}
                activeViewKey={shell.activeViewKey}
                totalCatalogLaneCount={shell.totalCatalogLaneCount}
                onRefreshViews={shell.refreshOperationalViews}
                onScopedViewChange={shell.handleScopedViewChange}
                sandboxMode={Boolean(sandboxStatus.sandboxMode)}
                coachOpen={shell.coachOpen}
                onToggleCoach={() => shell.setCoachOpen((prev) => !prev)}
                coachUi={coachUi}
                authenticatedUsername={shell.authenticatedUsername}
                displayName={shell.currentSession?.displayName}
                onLogout={() => void shell.handleLogout()}
                t={t}
            />

            <Box sx={{display: 'none'}}>
                <AlarmAudio />
                <GlobalAlarmStreamMonitor pathname={shell.pathname ?? undefined} />
            </Box>

            {shell.addPageDialogOpen && (
                <AddPageDialog open={shell.addPageDialogOpen} onClose={() => shell.setAddPageDialogOpen(false)} />
            )}

            <UpsStatusContext.Provider value={upsContextValue}>
                <HeaderSlotProvider node={shell.headerSlot}>
                    <Box
                        component="main"
                        sx={(theme) => ({
                            height: '100%',
                            flex: '1 1 0%',
                            minInlineSize: 0,
                            overflowX: 'clip',
                            '@media print': {
                                overflow: 'visible',
                                height: 'auto',
                            },
                            transition: theme.transitions.create(['margin'], {
                                easing: theme.transitions.easing.sharp,
                                duration: theme.transitions.duration.standard,
                            }),
                        })}
                    >
                        <DrawerHeader sx={{displayPrint: 'none'}} />
                        <Box sx={{p: 2, minInlineSize: 0, boxSizing: 'border-box', '@media print': {p: 0}}}>
                            <GlobalActiveAlarmBanner onNavigate={(href) => shell.router.push(href)} />
                            <UpsGlobalAlertBanner status={shell.upsStatus} />
                            {shell.viewError && (
                                <Alert severity="error" sx={{mb: 2}}>
                                    {shell.viewError === 'invalid'
                                        ? t('operationalViewInvalid')
                                        : shell.viewError === 'unauthorized'
                                            ? t('operationalViewUnauthorized', {view: shell.activeViewKey ?? ''})
                                            : t('operationalViewEmpty', {view: shell.activeViewKey ?? ''})}
                                </Alert>
                            )}
                            {sandboxStatus.sandboxMode && shell.splitAdminOpen ? (
                                <SandboxSplitAdminShell
                                    adminConsoleLabel={t('adminConsole')}
                                    sandboxBadge={coachUi.sandboxBadge}
                                    closeSplitAdminLabel={coachUi.closeSplitAdminLabel}
                                    onClose={() => shell.setSplitAdminOpen(false)}
                                    onRefreshSandboxStatus={shell.refreshSandboxStatus}
                                />
                            ) : (
                                children
                            )}
                        </Box>
                    </Box>
                </HeaderSlotProvider>
            </UpsStatusContext.Provider>

            {shell.coachOpen && (
                <CoachDockComponent
                    status={sandboxStatus}
                    activePathname={shell.pathname ?? '/'}
                    onStatusUpdated={shell.applyNextSandboxStatus}
                    onRefreshRequested={shell.refreshSandboxStatus}
                    onNavigateRoute={(route) => shell.router.push(shell.scopedHref(route))}
                    splitAdminOpen={shell.splitAdminOpen}
                    onToggleSplitAdmin={shell.setSplitAdminOpen}
                    onMinimize={() => shell.setCoachOpen(false)}
                    onAcademyRedirect={onAcademyRedirect}
                />
            )}
        </Box>
    );
}
