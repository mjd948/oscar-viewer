"use client";

import * as React from 'react';
import { Box } from '@mui/material';
import type { SvgIconComponent } from '@mui/icons-material';
import DashboardRoundedIcon from '@mui/icons-material/DashboardRounded';
import WarningRoundedIcon from '@mui/icons-material/WarningRounded';
import MonitorHeartRoundedIcon from '@mui/icons-material/MonitorHeartRounded';
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded';
import MediationIcon from '@mui/icons-material/Mediation';
import InsertChartIcon from '@mui/icons-material/InsertChart';
import QrCodeScannerRoundedIcon from '@mui/icons-material/QrCodeScannerRounded';
import ManageAccountsRoundedIcon from '@mui/icons-material/ManageAccountsRounded';
import UsbRoundedIcon from '@mui/icons-material/UsbRounded';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import CloudRoundedIcon from '@mui/icons-material/CloudRounded';
import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded';
import SettingsIcon from '@mui/icons-material/Settings';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import FilterCenterFocusRoundedIcon from '@mui/icons-material/FilterCenterFocusRounded';
import LanguageIcon from '@mui/icons-material/Language';
import MenuIcon from '@mui/icons-material/Menu';
import SplitscreenRoundedIcon from '@mui/icons-material/SplitscreenRounded';
import CampaignRoundedIcon from '@mui/icons-material/CampaignRounded';
import LayersRoundedIcon from '@mui/icons-material/LayersRounded';
import type { Locale } from '@/app/contexts/LanguageContext';
import { getEnglishLocaleBundle, getLoadedHelpPack } from '@/lib/i18n/localeLoader';

export type PlatformIconKey =
    | 'dashboard'
    | 'events'
    | 'health'
    | 'map'
    | 'national'
    | 'report'
    | 'alarm-transfer'
    | 'users'
    | 'usb-backups'
    | 'extensions'
    | 'servers'
    | 'help'
    | 'settings'
    | 'walkthrough'
    | 'scoped-view'
    | 'language'
    | 'menu'
    | 'split-admin'
    | 'webrelay'
    | 'uff'
    | 'qr';

export interface PlatformIconDefinition {
    key: PlatformIconKey;
    Icon: SvgIconComponent;
    spotlightSelector: string;
    symbolName: Record<Locale, string>;
    locationNote: Record<Locale, string>;
    highlightLabel: Record<Locale, string>;
}

function createIconFieldProxy(
    key: PlatformIconKey,
    field: 'symbolName' | 'locationNote' | 'highlightLabel',
): Record<Locale, string> {
    return new Proxy({} as Record<Locale, string>, {
        get(_target, prop) {
            if (typeof prop !== 'string') return undefined;
            const entry = getLoadedHelpPack(prop).platformIcons[key];
            const enEntry = getEnglishLocaleBundle().help.platformIcons[key];
            return entry?.[field] ?? enEntry?.[field] ?? '';
        },
    });
}

function makeIconDef(
    key: PlatformIconKey,
    Icon: SvgIconComponent,
    spotlightSelector: string,
): PlatformIconDefinition {
    return {
        key,
        Icon,
        spotlightSelector,
        symbolName: createIconFieldProxy(key, 'symbolName'),
        locationNote: createIconFieldProxy(key, 'locationNote'),
        highlightLabel: createIconFieldProxy(key, 'highlightLabel'),
    };
}

export const PLATFORM_ICONS: Record<PlatformIconKey, PlatformIconDefinition> = {
    dashboard: makeIconDef('dashboard', DashboardRoundedIcon, '[data-testid="nav-item-dashboard"]'),
    events: makeIconDef('events', WarningRoundedIcon, '[data-testid="nav-item-events"]'),
    health: makeIconDef('health', MonitorHeartRoundedIcon, '[data-testid="nav-item-health"]'),
    map: makeIconDef('map', LocationOnRoundedIcon, '[data-testid="nav-item-map"]'),
    national: makeIconDef('national', MediationIcon, '[data-testid="nav-item-national"]'),
    report: makeIconDef('report', InsertChartIcon, '[data-testid="nav-item-report"]'),
    'alarm-transfer': makeIconDef('alarm-transfer', QrCodeScannerRoundedIcon, '[data-testid="nav-item-alarm-transfer"]'),
    users: makeIconDef('users', ManageAccountsRoundedIcon, '[data-testid="nav-item-users"], [data-testid="navbar-user-account-btn"]'),
    'usb-backups': makeIconDef('usb-backups', UsbRoundedIcon, '[data-testid="nav-item-usb-backups"]'),
    extensions: makeIconDef('extensions', ExtensionRoundedIcon, '[data-testid="nav-item-extensions"]'),
    servers: makeIconDef('servers', CloudRoundedIcon, '[data-testid="nav-item-servers"]'),
    help: makeIconDef('help', HelpOutlineRoundedIcon, '[data-testid="navbar-help-button"]'),
    settings: makeIconDef('settings', SettingsIcon, '[data-testid="navbar-settings-button"]'),
    walkthrough: makeIconDef('walkthrough', SchoolRoundedIcon, '[data-testid="navbar-walkthrough-button"], [data-testid="navbar-training-coach-toggle"]'),
    'scoped-view': makeIconDef('scoped-view', FilterCenterFocusRoundedIcon, '[data-testid="navbar-scoped-view-select"], [data-testid="navbar-scoped-view-badge"]'),
    language: makeIconDef('language', LanguageIcon, '[data-testid="navbar-language-selector"]'),
    menu: makeIconDef('menu', MenuIcon, '[data-testid="navbar-drawer-toggle"]'),
    'split-admin': makeIconDef('split-admin', SplitscreenRoundedIcon, '[data-testid="training-toggle-split-admin"], [data-testid="training-refresher-admin-link"]'),
    webrelay: makeIconDef('webrelay', CampaignRoundedIcon, '[data-testid^="webrelay-open-lane-"], [data-testid="webrelay-open-header-btn"], [data-testid="lane-view-webrelay-btn"]'),
    uff: makeIconDef('uff', LayersRoundedIcon, '[data-testid="event-log-open-uff-btn"], [data-testid="vehicle-id-search-bar"]'),
    qr: makeIconDef('qr', QrCodeScannerRoundedIcon, '[data-testid="nav-item-alarm-transfer"]'),
};

export const CONSOLE_PAGE_CARD_ICON_KEYS: readonly PlatformIconKey[] = [
    'dashboard',
    'events',
    'health',
    'map',
    'national',
    'report',
    'alarm-transfer',
    'users',
    'servers',
    'usb-backups',
    'extensions',
];

export const TOP_BAR_TOOL_ICON_KEYS: readonly PlatformIconKey[] = [
    'menu',
    'scoped-view',
    'language',
    'walkthrough',
    'help',
    'settings',
];

export function isPlatformIconKey(value: string): value is PlatformIconKey {
    return Object.prototype.hasOwnProperty.call(PLATFORM_ICONS, value);
}

export function PlatformIconBadge({
    iconKey,
    size = 'inline',
}: {
    iconKey: PlatformIconKey;
    size?: 'inline' | 'card' | 'header';
}) {
    const def = PLATFORM_ICONS[iconKey];
    if (!def) return null;
    const { Icon } = def;

    if (size === 'header') {
        return (
            <Icon
                color="primary"
                aria-hidden="true"
                data-platform-icon={iconKey}
                sx={{ fontSize: 34, flexShrink: 0 }}
            />
        );
    }

    if (size === 'card') {
        return (
            <Box
                component="span"
                aria-hidden="true"
                data-platform-icon={iconKey}
                sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: 28,
                    height: 28,
                    borderRadius: 1,
                    bgcolor: 'primary.main',
                    color: 'primary.contrastText',
                    flexShrink: 0,
                }}
            >
                <Icon sx={{ fontSize: 18 }} />
            </Box>
        );
    }

    return (
        <Box
            component="span"
            className="oscar-inline-platform-icon"
            aria-hidden="true"
            data-platform-icon={iconKey}
            sx={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '1.38em',
                height: '1.38em',
                mx: '0.18em',
                verticalAlign: '-0.24em',
                borderRadius: '4px',
                bgcolor: 'rgba(25, 118, 210, 0.12)',
                color: 'primary.main',
                border: '1px solid rgba(25, 118, 210, 0.28)',
            }}
        >
            <Icon sx={{ fontSize: '0.95em' }} />
        </Box>
    );
}

const TOKEN_PATTERN = /(\{\{icon:[a-z-]+\}\}|`[^`]+`)/g;

/**
 * Renders plain text containing `inline code` backticks and `{{icon:<key>}}` tokens
 * with crisp inline MUI platform icons.
 */
export function renderTextWithIconsAndCode(text: string): React.ReactNode {
    const parts = text.split(TOKEN_PATTERN);
    return parts.map((part, idx) => {
        if (!part) return null;
        if (part.startsWith('{{icon:') && part.endsWith('}}')) {
            const rawKey = part.slice(7, -2);
            if (isPlatformIconKey(rawKey)) {
                return <PlatformIconBadge key={idx} iconKey={rawKey} size="inline" />;
            }
        }
        if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
            return (
                <code key={idx} className="oscar-coach-code">
                    {part.slice(1, -1)}
                </code>
            );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
}

function applySpotlightPulse(target: HTMLElement, durationMs = 3_500): void {
    target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    target.setAttribute('data-oscar-coach-spotlight', 'true');
    window.setTimeout(() => {
        target.removeAttribute('data-oscar-coach-spotlight');
    }, durationMs);
}

/**
 * Highlights a platform navigation or tool control matching `selector`.
 * Automatically opens the left navigation drawer on compact viewports when
 * targeting a `[data-testid^="nav-item-"]` item.
 */
export function triggerPlatformSpotlight(
    selector?: string,
    options?: { delayMs?: number },
): boolean {
    if (!selector || typeof document === 'undefined' || typeof window === 'undefined') {
        return false;
    }
    const targetsNavDrawer = selector.includes('nav-item-');
    if (targetsNavDrawer) {
        window.dispatchEvent(new CustomEvent('oscar:open-nav-drawer'));
    }

    const immediate = document.querySelector<HTMLElement>(selector);
    if (immediate && (!options?.delayMs || options.delayMs <= 0)) {
        applySpotlightPulse(immediate);
        return true;
    }

    const waitMs = Math.max(options?.delayMs ?? 0, targetsNavDrawer ? 90 : 0);
    if (waitMs > 0) {
        if (immediate) {
            applySpotlightPulse(immediate);
        }
        window.setTimeout(() => {
            const delayed = document.querySelector<HTMLElement>(selector);
            if (delayed) {
                applySpotlightPulse(delayed);
            }
        }, waitMs);
        return Boolean(immediate) || targetsNavDrawer;
    }

    return false;
}
