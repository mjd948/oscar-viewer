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

const TOKEN_PATTERN = /(\{\{icon:[a-z-]+\}\}|`[^`]+`|\*\*[^*]+\*\*)/g;

/**
 * Renders plain text containing `inline code` backticks, **bold** emphasis,
 * and `{{icon:<key>}}` tokens with crisp inline MUI platform icons.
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
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return <strong key={idx}>{part.slice(2, -2)}</strong>;
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
}

interface ActiveSpotlightState {
    target: HTMLElement | null;
    overlay: HTMLDivElement | null;
    ring: HTMLDivElement | null;
    callout: HTMLDivElement | null;
    dismissTimer: number | null;
    delayTimer: number | null;
    rafId: number | null;
    settleTimer: number | null;
    cleanupListeners: (() => void) | null;
}

let activeSpotlight: ActiveSpotlightState | null = null;

function isElementVisiblyRendered(el: HTMLElement): boolean {
    if (typeof window === 'undefined') return false;
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
        return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
}

/**
 * Resolves a comma-separated CSS selector list in strict author priority order,
 * preferring the first visibly rendered match (`rect.width > 0 && rect.height > 0`),
 * then falling back to the first DOM match in priority order.
 */
export function resolvePrioritySpotlightTarget(selector: string): HTMLElement | null {
    if (!selector || typeof document === 'undefined') {
        return null;
    }
    const parts = selector
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean);
    if (parts.length === 0) {
        return null;
    }

    for (const part of parts) {
        try {
            const matches = document.querySelectorAll<HTMLElement>(part);
            for (let idx = 0; idx < matches.length; idx += 1) {
                const candidate = matches[idx];
                if (candidate && isElementVisiblyRendered(candidate)) {
                    return candidate;
                }
            }
        } catch {
            // Ignore malformed selector fragments
        }
    }

    for (const part of parts) {
        try {
            const fallback = document.querySelector<HTMLElement>(part);
            if (fallback) {
                return fallback;
            }
        } catch {
            // Ignore malformed selector fragments
        }
    }
    return null;
}

/**
 * Immediately clears any active spatial spotlight ring, callout pill, pending timers,
 * and `data-oscar-coach-spotlight` target markers.
 */
export function clearPlatformSpotlight(): void {
    if (typeof window !== 'undefined' && activeSpotlight) {
        if (activeSpotlight.dismissTimer !== null) {
            window.clearTimeout(activeSpotlight.dismissTimer);
        }
        if (activeSpotlight.delayTimer !== null) {
            window.clearTimeout(activeSpotlight.delayTimer);
        }
        if (activeSpotlight.settleTimer !== null) {
            window.clearTimeout(activeSpotlight.settleTimer);
        }
        if (activeSpotlight.rafId !== null) {
            window.cancelAnimationFrame(activeSpotlight.rafId);
        }
        activeSpotlight.cleanupListeners?.();
        activeSpotlight.target?.removeAttribute('data-oscar-coach-spotlight');
        activeSpotlight.overlay?.remove();
    }
    activeSpotlight = null;

    if (typeof document !== 'undefined') {
        document.querySelectorAll<HTMLElement>('[data-oscar-coach-spotlight="true"]').forEach((el) => {
            el.removeAttribute('data-oscar-coach-spotlight');
        });
        document.querySelectorAll<HTMLElement>('[data-testid="oscar-spotlight-overlay"]').forEach((el) => {
            el.remove();
        });
    }
}

function positionSpotlightOverlay(
    target: HTMLElement,
    ring: HTMLDivElement,
    callout: HTMLDivElement | null,
): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (!target.isConnected) {
        clearPlatformSpotlight();
        return;
    }
    const rect = target.getBoundingClientRect();
    const pad = 5;
    const vw = window.innerWidth || document.documentElement.clientWidth || 1280;
    const vh = window.innerHeight || document.documentElement.clientHeight || 720;

    const top = Math.max(2, rect.top - pad);
    const left = Math.max(2, rect.left - pad);
    const width = Math.max(20, Math.min(vw - left - 2, rect.width + pad * 2));
    const height = Math.max(20, Math.min(vh - top - 2, rect.height + pad * 2));

    ring.style.top = `${Math.round(top)}px`;
    ring.style.left = `${Math.round(left)}px`;
    ring.style.width = `${Math.round(width)}px`;
    ring.style.height = `${Math.round(height)}px`;

    if (!callout) return;
    const isRtl =
        document.documentElement.dir === 'rtl' ||
        window.getComputedStyle(document.documentElement).direction === 'rtl';
    const calloutRect = callout.getBoundingClientRect();
    const pillW = Math.min(Math.max(calloutRect.width || 220, 120), Math.max(160, vw - 24));
    const pillH = Math.max(calloutRect.height || 34, 28);
    const gap = 12;
    const margin = 10;

    let pillLeft = left;
    let pillTop = top + height + gap;

    const onLeftRail = !isRtl && rect.left < 140 && rect.right < vw * 0.4;
    const onRightRailRtl = isRtl && rect.right > vw - 140 && rect.left > vw * 0.6;

    if (onLeftRail && rect.right + gap + pillW <= vw - margin) {
        pillLeft = rect.right + gap;
        pillTop = rect.top + rect.height / 2 - pillH / 2;
    } else if (onRightRailRtl && rect.left - gap - pillW >= margin) {
        pillLeft = rect.left - gap - pillW;
        pillTop = rect.top + rect.height / 2 - pillH / 2;
    } else {
        pillLeft = isRtl ? rect.right - pillW : rect.left;
        if (top + height + gap + pillH > vh - margin && top - gap - pillH >= margin) {
            pillTop = top - gap - pillH;
        }
    }

    pillLeft = Math.max(margin, Math.min(vw - pillW - margin, pillLeft));
    pillTop = Math.max(margin, Math.min(vh - pillH - margin, pillTop));

    callout.style.top = `${Math.round(pillTop)}px`;
    callout.style.left = `${Math.round(pillLeft)}px`;
}

function applySpotlightPulse(target: HTMLElement, options?: { label?: string; durationMs?: number }): void {
    clearPlatformSpotlight();

    const prefersReducedMotion =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({
            behavior: prefersReducedMotion ? 'auto' : 'smooth',
            block: 'center',
            inline: 'nearest',
        });
    }
    target.setAttribute('data-oscar-coach-spotlight', 'true');

    const overlay = document.createElement('div');
    overlay.className = 'oscar-spotlight-portal';
    overlay.setAttribute('data-testid', 'oscar-spotlight-overlay');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.pointerEvents = 'none';
    overlay.style.zIndex = '9999';

    const ring = document.createElement('div');
    ring.className = 'oscar-spotlight-ring';
    ring.setAttribute('data-testid', 'oscar-spotlight-ring');
    ring.style.position = 'fixed';
    ring.style.pointerEvents = 'none';
    overlay.appendChild(ring);

    const trimmedLabel = options?.label?.trim() ?? '';
    let callout: HTMLDivElement | null = null;
    if (trimmedLabel) {
        callout = document.createElement('div');
        callout.className = 'oscar-spotlight-callout';
        callout.setAttribute('data-testid', 'oscar-spotlight-callout');
        callout.style.position = 'fixed';
        callout.style.pointerEvents = 'none';
        callout.textContent = trimmedLabel;
        overlay.appendChild(callout);
    }

    document.body.appendChild(overlay);

    const state: ActiveSpotlightState = {
        target,
        overlay,
        ring,
        callout,
        dismissTimer: null,
        delayTimer: null,
        rafId: null,
        settleTimer: null,
        cleanupListeners: null,
    };
    activeSpotlight = state;

    const schedulePosition = () => {
        if (activeSpotlight !== state) return;
        if (state.rafId !== null) {
            window.cancelAnimationFrame(state.rafId);
        }
        state.rafId = window.requestAnimationFrame(() => {
            state.rafId = null;
            if (activeSpotlight !== state) return;
            positionSpotlightOverlay(target, ring, callout);
        });
    };

    positionSpotlightOverlay(target, ring, callout);
    schedulePosition();
    state.settleTimer = window.setTimeout(schedulePosition, 260);

    const onDismiss = () => {
        if (activeSpotlight === state) {
            clearPlatformSpotlight();
        }
    };
    const onKeyDown = (event: KeyboardEvent) => {
        if (event.key === 'Escape') {
            onDismiss();
        }
    };

    target.addEventListener('click', onDismiss, { capture: true });
    window.addEventListener('scroll', schedulePosition, { capture: true, passive: true });
    window.addEventListener('resize', schedulePosition, { passive: true });
    window.addEventListener('keydown', onKeyDown, { capture: true });
    window.addEventListener('popstate', onDismiss);

    state.cleanupListeners = () => {
        target.removeEventListener('click', onDismiss, { capture: true });
        window.removeEventListener('scroll', schedulePosition, { capture: true });
        window.removeEventListener('resize', schedulePosition);
        window.removeEventListener('keydown', onKeyDown, { capture: true });
        window.removeEventListener('popstate', onDismiss);
    };

    const durationMs = options?.durationMs ?? 6_000;
    state.dismissTimer = window.setTimeout(onDismiss, durationMs);
}

/**
 * Highlights a platform navigation or tool control matching `selector` using a
 * viewport-level `position: fixed` spatial beacon portal with strict mutual exclusion.
 * Automatically opens the left navigation drawer on compact viewports when
 * targeting a `[data-testid^="nav-item-"]` item.
 */
export function triggerPlatformSpotlight(
    selector?: string,
    options?: { delayMs?: number; label?: string; durationMs?: number },
): boolean {
    if (!selector || typeof document === 'undefined' || typeof window === 'undefined') {
        return false;
    }
    clearPlatformSpotlight();

    const targetsNavDrawer = selector.includes('nav-item-');
    if (targetsNavDrawer) {
        window.dispatchEvent(new CustomEvent('oscar:open-nav-drawer'));
    }

    const immediate = resolvePrioritySpotlightTarget(selector);
    const waitMs = Math.max(options?.delayMs ?? 0, targetsNavDrawer ? 90 : 0);

    if (immediate && waitMs <= 0) {
        applySpotlightPulse(immediate, options);
        return true;
    }

    if (waitMs > 0) {
        if (immediate) {
            applySpotlightPulse(immediate, options);
        }
        const delayTimer = window.setTimeout(() => {
            const delayed = resolvePrioritySpotlightTarget(selector);
            if (delayed) {
                applySpotlightPulse(delayed, options);
            }
        }, waitMs);
        if (activeSpotlight) {
            activeSpotlight.delayTimer = delayTimer;
        } else {
            activeSpotlight = {
                target: null,
                overlay: null,
                ring: null,
                callout: null,
                dismissTimer: null,
                delayTimer,
                rafId: null,
                settleTimer: null,
                cleanupListeners: null,
            };
        }
        return Boolean(immediate) || targetsNavDrawer;
    }

    return false;
}
