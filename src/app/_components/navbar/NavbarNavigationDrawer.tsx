"use client";

import * as React from 'react';
import Link from 'next/link';
import {useTheme} from '@mui/material/styles';
import Box from '@mui/material/Box';
import MuiDrawer from '@mui/material/Drawer';
import List from '@mui/material/List';
import Divider from '@mui/material/Divider';
import IconButton from '@mui/material/IconButton';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Typography from '@mui/material/Typography';
import {Button, SelectChangeEvent, Tooltip} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import AdminPanelSettingsRoundedIcon from '@mui/icons-material/AdminPanelSettingsRounded';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CloudRoundedIcon from '@mui/icons-material/CloudRounded';
import DashboardCustomizeRoundedIcon from '@mui/icons-material/DashboardCustomizeRounded';
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import InsertChart from '@mui/icons-material/InsertChart';
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import ManageAccountsRoundedIcon from '@mui/icons-material/ManageAccountsRounded';
import MediationIcon from '@mui/icons-material/Mediation';
import MonitorHeartRoundedIcon from '@mui/icons-material/MonitorHeartRounded';
import QrCodeScannerRoundedIcon from '@mui/icons-material/QrCodeScannerRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import UsbRoundedIcon from '@mui/icons-material/UsbRounded';
import WarningRoundedIcon from '@mui/icons-material/WarningRounded';
import LanguageSelector from '@/app/_components/LanguageSelector';
import {getPageIcon} from '@/app/_components/layout/PageIcons';
import type {ScopedViewDropdownState} from '@/lib/data/oscar/OperationalView';
import type {PageConfig} from '@/lib/layout/PageConfigTypes';
import type {TrainingCoachUiStrings} from '@/lib/data/oscar/training/types';
import {Drawer, DrawerHeader, drawerWidthMobile} from './navbarStyles';
import {OperationalViewSelector} from './OperationalViewSelector';

export interface NavbarNavigationDrawerProps {
    isDesktop: boolean;
    drawerOpen: boolean;
    onDrawerClose: () => void;
    isAdmin: boolean;
    scopedHref: (path: string) => string;
    navPages: PageConfig[];
    onOpenAddPage: () => void;
    scopedViewDropdown: ScopedViewDropdownState;
    scopedSelectValue: string;
    activeViewKey: string | null;
    totalCatalogLaneCount: number;
    onRefreshViews?: () => void | Promise<void>;
    onScopedViewChange: (event: SelectChangeEvent<string>) => void;
    sandboxMode: boolean;
    coachOpen: boolean;
    onToggleCoach: () => void;
    coachUi: TrainingCoachUiStrings;
    authenticatedUsername: string | null;
    displayName?: string | null;
    onLogout: () => void;
    t: (key: string, params?: Record<string, string | number>) => string;
}

export function NavbarNavigationDrawer({
    isDesktop,
    drawerOpen,
    onDrawerClose,
    isAdmin,
    scopedHref,
    navPages,
    onOpenAddPage,
    scopedViewDropdown,
    scopedSelectValue,
    activeViewKey,
    totalCatalogLaneCount,
    onRefreshViews,
    onScopedViewChange,
    sandboxMode,
    coachOpen,
    onToggleCoach,
    coachUi,
    authenticatedUsername,
    displayName,
    onLogout,
    t,
}: NavbarNavigationDrawerProps) {
    const theme = useTheme();
    const collapsedTooltipPlacement = theme.direction === 'rtl' ? 'left' : 'right';
    const showDrawerCloseButton = !isDesktop || drawerOpen;

    const menuItems = [
        {title: t('dashboard'), icon: <DashboardRoundedIcon />, href: '/', testId: 'nav-item-dashboard'},
        {title: t('events'), icon: <WarningRoundedIcon />, href: '/event-log/', testId: 'nav-item-events'},
        {title: t('stateOfHealth'), icon: <MonitorHeartRoundedIcon />, href: '/health/', testId: 'nav-item-health'},
        {title: t('map'), icon: <LocationOnRoundedIcon />, href: '/map/', testId: 'nav-item-map'},
        {title: t('national'), icon: <MediationIcon />, href: '/national-view/', testId: 'nav-item-national'},
        {title: t('reportGenerator'), icon: <InsertChart />, href: '/report/', testId: 'nav-item-report'},
        {title: t('alarmTransfer'), icon: <QrCodeScannerRoundedIcon />, href: '/alarm-transfer/', testId: 'nav-item-alarm-transfer'},
    ];

    const settingsItems = [
        ...(isAdmin
            ? [{title: t('adminConsole'), icon: <AdminPanelSettingsRoundedIcon />, href: '/admin/', testId: 'nav-item-admin'}]
            : []),
        {title: t('usersAndAccess'), icon: <ManageAccountsRoundedIcon />, href: '/users/', testId: 'nav-item-users'},
        ...(isAdmin
            ? [
                {title: t('usbBackups'), icon: <UsbRoundedIcon />, href: '/usb-backups/', testId: 'nav-item-usb-backups'},
                {title: t('runtimeExtensions'), icon: <ExtensionRoundedIcon />, href: '/extensions/', testId: 'nav-item-extensions'},
            ]
            : []),
        {title: t('servers'), icon: <CloudRoundedIcon />, href: '/servers/', testId: 'nav-item-servers'},
    ];

    const drawerContent = (
        <>
            <DrawerHeader>
                {showDrawerCloseButton && (
                    <IconButton
                        onClick={onDrawerClose}
                        aria-label={t('closeDrawer')}
                        data-testid="drawer-close-btn"
                        sx={{minInlineSize: 44, minBlockSize: 44}}
                    >
                        {theme.direction === 'rtl'
                            ? <ChevronRightIcon aria-hidden="true" />
                            : <ChevronLeftIcon aria-hidden="true" />}
                    </IconButton>
                )}
            </DrawerHeader>
            <Divider />
            <List>
                {menuItems.map((item) => (
                    <ListItem key={item.testId} disablePadding sx={{display: 'block'}}>
                        <Tooltip
                            title={!drawerOpen ? item.title : ''}
                            placement={collapsedTooltipPlacement}
                            arrow
                            disableHoverListener={drawerOpen}
                            disableFocusListener={drawerOpen}
                            disableTouchListener={drawerOpen}
                        >
                            <ListItemButton
                                component={Link}
                                href={scopedHref(item.href)}
                                prefetch={false}
                                onClick={!isDesktop ? onDrawerClose : undefined}
                                aria-label={!drawerOpen ? item.title : undefined}
                                data-testid={item.testId}
                                sx={{
                                    minHeight: 48,
                                    justifyContent: drawerOpen ? 'initial' : 'center',
                                    px: 2.5,
                                }}
                            >
                                <ListItemIcon
                                    sx={{
                                        minWidth: 0,
                                        mr: drawerOpen ? 2 : 'auto',
                                        justifyContent: 'center',
                                    }}
                                >
                                    {item.icon}
                                </ListItemIcon>
                                <ListItemText
                                    primary={item.title}
                                    sx={{opacity: drawerOpen ? 1 : 0, display: drawerOpen ? 'block' : 'none'}}
                                />
                            </ListItemButton>
                        </Tooltip>
                    </ListItem>
                ))}
            </List>
            <Divider />
            <List>
                <ListItem
                    disablePadding
                    sx={{display: 'block'}}
                    secondaryAction={drawerOpen ? (
                        <Tooltip title={t('addPage')}>
                            <IconButton
                                edge="end"
                                size="small"
                                aria-label={t('addPage')}
                                data-testid="add-page-button"
                                onClick={onOpenAddPage}
                            >
                                <AddRoundedIcon fontSize="small" />
                            </IconButton>
                        </Tooltip>
                    ) : undefined}
                >
                    <Tooltip
                        title={!drawerOpen ? t('customDashboards') : ''}
                        placement={collapsedTooltipPlacement}
                        arrow
                        disableHoverListener={drawerOpen}
                        disableFocusListener={drawerOpen}
                        disableTouchListener={drawerOpen}
                    >
                        <ListItemButton
                            component={Link}
                            href={scopedHref('/dashboards')}
                            prefetch={false}
                            onClick={!isDesktop ? onDrawerClose : undefined}
                            aria-label={!drawerOpen ? t('customDashboards') : undefined}
                            data-testid="nav-item-custom-dashboards"
                            sx={{
                                minHeight: 48,
                                justifyContent: drawerOpen ? 'initial' : 'center',
                                px: 2.5,
                            }}
                        >
                            <ListItemIcon
                                sx={{
                                    minWidth: 0,
                                    mr: drawerOpen ? 2 : 'auto',
                                    justifyContent: 'center',
                                }}
                            >
                                <DashboardCustomizeRoundedIcon />
                            </ListItemIcon>
                            <ListItemText
                                primary={t('customDashboards')}
                                sx={{opacity: drawerOpen ? 1 : 0, display: drawerOpen ? 'block' : 'none'}}
                            />
                        </ListItemButton>
                    </Tooltip>
                </ListItem>
                {navPages.map((page) => (
                    <ListItem key={page.id} disablePadding sx={{display: 'block'}}>
                        <Tooltip
                            title={!drawerOpen ? page.title : ''}
                            placement={collapsedTooltipPlacement}
                            arrow
                            disableHoverListener={drawerOpen}
                            disableFocusListener={drawerOpen}
                            disableTouchListener={drawerOpen}
                        >
                            <ListItemButton
                                component={Link}
                                href={scopedHref(`/dashboards/?id=${encodeURIComponent(page.id)}`)}
                                prefetch={false}
                                onClick={!isDesktop ? onDrawerClose : undefined}
                                aria-label={!drawerOpen ? page.title : undefined}
                                data-testid={`nav-custom-page-${page.id}`}
                                sx={{
                                    minHeight: 40,
                                    justifyContent: drawerOpen ? 'initial' : 'center',
                                    pl: drawerOpen ? 4 : 2.5,
                                    pr: 2.5,
                                }}
                            >
                                <ListItemIcon
                                    sx={{
                                        minWidth: 0,
                                        mr: drawerOpen ? 1.5 : 'auto',
                                        justifyContent: 'center',
                                    }}
                                >
                                    {getPageIcon(page.icon)}
                                </ListItemIcon>
                                <ListItemText
                                    primary={page.title}
                                    sx={{opacity: drawerOpen ? 1 : 0, display: drawerOpen ? 'block' : 'none'}}
                                    slotProps={{primary: {noWrap: true, variant: 'body2'}}}
                                />
                            </ListItemButton>
                        </Tooltip>
                    </ListItem>
                ))}
            </List>
            <Divider />
            <List>
                {settingsItems.map((item) => (
                    <ListItem key={item.testId} disablePadding sx={{display: 'block'}}>
                        <Tooltip
                            title={!drawerOpen ? item.title : ''}
                            placement={collapsedTooltipPlacement}
                            arrow
                            disableHoverListener={drawerOpen}
                            disableFocusListener={drawerOpen}
                            disableTouchListener={drawerOpen}
                        >
                            <ListItemButton
                                component={Link}
                                href={scopedHref(item.href)}
                                prefetch={false}
                                onClick={!isDesktop ? onDrawerClose : undefined}
                                aria-label={!drawerOpen ? item.title : undefined}
                                data-testid={item.testId}
                                sx={{
                                    minHeight: 48,
                                    justifyContent: drawerOpen ? 'initial' : 'center',
                                    px: 2.5,
                                }}
                            >
                                <ListItemIcon
                                    sx={{
                                        minWidth: 0,
                                        mr: drawerOpen ? 2 : 'auto',
                                        justifyContent: 'center',
                                    }}
                                >
                                    {item.icon}
                                </ListItemIcon>
                                <ListItemText
                                    primary={item.title}
                                    sx={{opacity: drawerOpen ? 1 : 0, display: drawerOpen ? 'block' : 'none'}}
                                />
                            </ListItemButton>
                        </Tooltip>
                    </ListItem>
                ))}
            </List>
            <Divider />
        </>
    );

    const mobileDrawerFooter = (
        <Box
            data-testid="mobile-drawer-footer"
            sx={{p: 2, display: 'flex', flexDirection: 'column', gap: 1.5}}
        >
            <OperationalViewSelector
                variant="drawer"
                scopedViewDropdown={scopedViewDropdown}
                scopedSelectValue={scopedSelectValue}
                activeViewKey={activeViewKey}
                totalCatalogLaneCount={totalCatalogLaneCount}
                onRefreshViews={onRefreshViews}
                onChange={(event) => {
                    onScopedViewChange(event);
                    onDrawerClose();
                }}
                t={t}
            />
            {sandboxMode && (
                <Button
                    size="small"
                    fullWidth
                    variant={coachOpen ? 'contained' : 'outlined'}
                    color="warning"
                    startIcon={<SchoolRoundedIcon fontSize="small" aria-hidden="true" />}
                    onClick={() => {
                        onDrawerClose();
                        onToggleCoach();
                    }}
                    data-testid="drawer-training-coach-toggle"
                    sx={{justifyContent: 'flex-start', textTransform: 'none', fontWeight: 700, minBlockSize: 44}}
                >
                    {coachUi.coachButtonLabel}
                </Button>
            )}
            {!sandboxMode && (
                <Button
                    size="small"
                    fullWidth
                    color={coachOpen ? 'primary' : 'inherit'}
                    variant={coachOpen ? 'contained' : 'outlined'}
                    startIcon={<SchoolRoundedIcon fontSize="small" aria-hidden="true" />}
                    aria-pressed={coachOpen}
                    onClick={() => {
                        onDrawerClose();
                        onToggleCoach();
                    }}
                    data-testid="drawer-walkthrough-button"
                    sx={{justifyContent: 'flex-start', textTransform: 'none', fontWeight: 600, minBlockSize: 44}}
                >
                    {coachUi.walkthroughButtonLabel}
                </Button>
            )}
            <Box>
                <Typography variant="caption" sx={{color: 'text.secondary', display: 'block', mb: 0.5}}>
                    {t('languageSelector')}
                </Typography>
                <LanguageSelector
                    variant="full"
                    testId="drawer-language-selector"
                    fullWidth
                    onLanguageSelected={onDrawerClose}
                />
            </Box>
            {authenticatedUsername && (
                <Button
                    component={Link}
                    prefetch={false}
                    href={scopedHref('/users')}
                    onClick={onDrawerClose}
                    color="inherit"
                    variant="outlined"
                    size="small"
                    fullWidth
                    startIcon={<ManageAccountsRoundedIcon fontSize="small" aria-hidden="true" />}
                    data-testid="drawer-user-account-btn"
                    sx={{justifyContent: 'flex-start', textTransform: 'none', minBlockSize: 44}}
                >
                    <Typography variant="body2" noWrap sx={{overflow: 'hidden', textOverflow: 'ellipsis'}}>
                        {t('signedInAs', {username: displayName || authenticatedUsername})}
                    </Typography>
                </Button>
            )}
            <Button
                color="inherit"
                variant="outlined"
                size="small"
                fullWidth
                startIcon={<LogoutRoundedIcon fontSize="small" aria-hidden="true" />}
                onClick={() => {
                    onDrawerClose();
                    onLogout();
                }}
                data-testid="drawer-logout-btn"
                sx={{justifyContent: 'flex-start', minBlockSize: 44}}
            >
                {t('logOut')}
            </Button>
        </Box>
    );

    if (isDesktop) {
        return (
            <Drawer variant="permanent" open={drawerOpen} sx={{displayPrint: 'none'}}>
                {drawerContent}
            </Drawer>
        );
    }

    return (
        <MuiDrawer
            variant="temporary"
            open={drawerOpen}
            onClose={onDrawerClose}
            sx={{
                displayPrint: 'none',
                '& .MuiDrawer-paper': {
                    width: drawerWidthMobile,
                    maxInlineSize: 'calc(100dvw - 48px)',
                },
            }}
        >
            {drawerContent}
            {mobileDrawerFooter}
        </MuiDrawer>
    );
}
