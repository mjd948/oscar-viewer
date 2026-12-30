"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import { Box, useTheme } from '@mui/material';
import type { SxProps, Theme } from '@mui/material/styles';
import { getEnglishLocaleBundle, getLoadedAdminPack } from '@/lib/i18n/localeLoader';
import './OverflowTabs.css';

export interface OverflowTabItem<T extends string | number = string> {
    value: T;
    label: React.ReactNode;
    /** Optional override label rendered inside the overflow menu when `label` contains custom layout. */
    menuLabel?: React.ReactNode;
    icon?: React.ReactNode;
    badge?: React.ReactNode;
    id?: string;
    testId?: string;
    disabled?: boolean;
}

export interface OverflowTabsProps<T extends string | number = string> {
    items: readonly OverflowTabItem<T>[];
    value: T;
    onChange: (nextValue: T) => void;
    ariaLabel: string;
    /** Localized aria-label for the external icon-only "⋯" overflow trigger button. */
    moreButtonAriaLabel?: string;
    /** Optional data-testid applied to the role="tablist" container. */
    tablistTestId?: string;
    /** Optional data-testid applied to the "⋯" overflow trigger button. */
    moreButtonTestId?: string;
    /** Optional data-testid applied to the overflow popover container. */
    moreMenuTestId?: string;
    /** Optional prefix for overflow menu item test IDs (`${prefix}-${item.value}`). */
    moreItemTestIdPrefix?: string;
    /** Optional extra CSS class added to the outer wrapper bar. */
    className?: string;
    /** Optional MUI sx overrides applied to the outer wrapper bar. */
    sx?: SxProps<Theme>;
    /** Visual density ('default' = 44px tab height, 'compact' = 38px desktop / 44px coarse pointer). */
    size?: 'default' | 'compact';
    /** Whether to show the bottom border divider on the tab bar wrapper (default: true). */
    bordered?: boolean;
    /** Optional key whose changes force an immediate overflow re-measurement (e.g. locale or dialog `open`). */
    recheckKey?: string | number | boolean;
    /** Optional callback invoked when each tab button ref attaches or detaches. */
    onTabRef?: (value: T, el: HTMLButtonElement | null) => void;
}

function resolveDefaultMoreLabel(): string {
    const lang =
        typeof document !== 'undefined' && document.documentElement?.lang
            ? document.documentElement.lang
            : 'en';
    return (
        getLoadedAdminPack(lang).overflowTabs?.defaultMoreLabel ??
        getEnglishLocaleBundle().admin.overflowTabs.defaultMoreLabel
    );
}

function resolveMoreShortLabel(): string {
    const lang =
        typeof document !== 'undefined' && document.documentElement?.lang
            ? document.documentElement.lang
            : 'en';
    return (
        getLoadedAdminPack(lang).overflowTabs?.moreShortLabel ??
        getEnglishLocaleBundle().admin.overflowTabs.moreShortLabel ??
        'More'
    );
}

function isElementRtl(el?: HTMLElement | null): boolean {
    if (el && typeof getComputedStyle === 'function') {
        try {
            if (getComputedStyle(el).direction === 'rtl') {
                return true;
            }
        } catch {
            // Fall through to document check
        }
    }
    return typeof document !== 'undefined' && document.documentElement?.dir === 'rtl';
}

function setsEqual(a: Set<string>, b: Set<string>): boolean {
    if (a.size !== b.size) return false;
    for (const item of a) {
        if (!b.has(item)) return false;
    }
    return true;
}

function isPopoverOpen(el: HTMLElement | null): boolean {
    if (!el) return false;
    try {
        return el.matches(':popover-open');
    } catch {
        return el.classList.contains(':popover-open');
    }
}

function getVisibleEnabledMenuItems(group: HTMLElement): HTMLButtonElement[] {
    return Array.from(group.querySelectorAll<HTMLButtonElement>('button'))
        .filter((item) => item.closest('[focusgroup]') === group)
        .filter(
            (item) =>
                !item.hidden &&
                !item.disabled &&
                item.getAttribute('aria-disabled') !== 'true'
        );
}

function positionFallbackPopover(trigger: HTMLElement, popover: HTMLElement): void {
    const pad = 8;
    const gap = 4;
    const triggerRect = trigger.getBoundingClientRect();
    const popRect = popover.getBoundingClientRect();
    const popWidth = popRect.width || 240;
    const popHeight = popRect.height || 200;

    const isRtl = isElementRtl(trigger);
    // Align popover inline-end with trigger inline-end (right in LTR, left in RTL)
    let left = isRtl ? triggerRect.left : triggerRect.right - popWidth;
    let top = triggerRect.bottom + gap;

    if (top + popHeight > window.innerHeight - pad && triggerRect.top - gap - popHeight >= pad) {
        top = triggerRect.top - gap - popHeight;
    }

    const maxLeft = Math.max(pad, window.innerWidth - popWidth - pad);
    const maxTop = Math.max(pad, window.innerHeight - popHeight - pad);
    left = Math.max(pad, Math.min(left, maxLeft));
    top = Math.max(pad, Math.min(top, maxTop));

    popover.style.left = `${Math.round(left)}px`;
    popover.style.top = `${Math.round(top)}px`;
}

export default function OverflowTabs<T extends string | number = string>({
    items,
    value,
    onChange,
    ariaLabel,
    moreButtonAriaLabel,
    tablistTestId,
    moreButtonTestId = 'overflow-tabs-more-btn',
    moreMenuTestId = 'overflow-tabs-more-menu',
    moreItemTestIdPrefix = 'overflow-tabs-more-item',
    className,
    sx,
    size = 'default',
    bordered = true,
    recheckKey,
    onTabRef,
}: OverflowTabsProps<T>) {
    const theme = useTheme();
    const baseId = React.useId();
    const moreBtnId = `${baseId}-more-btn`;
    const moreMenuId = `${baseId}-more-menu`;

    const tabsBarRef = React.useRef<HTMLDivElement | null>(null);
    const tablistRef = React.useRef<HTMLDivElement | null>(null);
    const moreBtnRef = React.useRef<HTMLButtonElement | null>(null);
    const morePopoverRef = React.useRef<HTMLDivElement | null>(null);
    const moreMenuRef = React.useRef<HTMLDivElement | null>(null);
    const tabRefs = React.useRef<Map<string, HTMLButtonElement | null>>(new Map());

    const activeKey = String(value);
    const activeKeyRef = React.useRef<string>(activeKey);
    activeKeyRef.current = activeKey;

    const itemKeys = React.useMemo(() => items.map((item) => String(item.value)), [items]);
    const itemKeysRef = React.useRef<string[]>(itemKeys);
    itemKeysRef.current = itemKeys;
    const itemsSignature = itemKeys.join('|');
    const anyItemHasIcon = React.useMemo(() => items.some((item) => Boolean(item.icon)), [items]);

    const enterOnOpenRef = React.useRef(false);
    const pointerTriggerRef = React.useRef(false);

    const [overflowedKeys, setOverflowedKeys] = React.useState<Set<string>>(() => new Set());
    const [moreMenuOpen, setMoreMenuOpen] = React.useState(false);
    const [supportsCommandInvoker, setSupportsCommandInvoker] = React.useState(true);

    React.useEffect(() => {
        setSupportsCommandInvoker(
            typeof HTMLButtonElement !== 'undefined' && 'commandForElement' in HTMLButtonElement.prototype
        );
    }, []);

    const hideMorePopover = React.useCallback(() => {
        const pop = morePopoverRef.current;
        if (!pop) return;
        try {
            if (isPopoverOpen(pop) && typeof (pop as any).hidePopover === 'function') {
                (pop as any).hidePopover();
            }
        } catch {
            // Ignore when popover is already closed or unsupported
        }
    }, []);

    // Keep the selected tab visible in the tablist by displacing closest preceding non-selected tabs
    const revealSelected = React.useCallback((selectedKey: string) => {
        const tablist = tablistRef.current;
        if (!tablist) return;
        const selectedBtn = tabRefs.current.get(selectedKey);
        if (!selectedBtn) return;

        const keys = itemKeysRef.current;
        for (const key of keys) {
            tabRefs.current.get(key)?.classList.remove('oscar-overflow-tab--displaced');
        }

        const fits = (tab: HTMLElement): boolean => {
            const listRect = tablist.getBoundingClientRect();
            if (listRect.width <= 0) return true;
            const rect = tab.getBoundingClientRect();
            if (rect.width <= 0 && rect.height <= 0) return false;
            return rect.left >= listRect.left - 1 && rect.right <= listRect.right + 1;
        };

        const selectedIdx = keys.indexOf(selectedKey);
        if (selectedIdx <= 0) return;

        const beforeBtns = keys
            .slice(0, selectedIdx)
            .map((k) => tabRefs.current.get(k))
            .filter((el): el is HTMLButtonElement => Boolean(el));

        while (beforeBtns.length > 0 && !fits(selectedBtn)) {
            const displaced = beforeBtns.pop();
            if (displaced) {
                displaced.classList.add('oscar-overflow-tab--displaced');
            }
        }
    }, []);

    const syncOverflowFromGeometry = React.useCallback((selectedKey: string) => {
        const tablist = tablistRef.current;
        if (!tablist) return;
        const listRect = tablist.getBoundingClientRect();
        if (listRect.width <= 0) return;

        revealSelected(selectedKey);

        const curListRect = tablist.getBoundingClientRect();
        const nextOverflow = new Set<string>();
        for (const key of itemKeysRef.current) {
            const btn = tabRefs.current.get(key);
            if (!btn) continue;
            const displaced = btn.classList.contains('oscar-overflow-tab--displaced');
            const rect = btn.getBoundingClientRect();
            const fits =
                !displaced &&
                (rect.width > 0 || rect.height > 0) &&
                rect.left >= curListRect.left - 1 &&
                rect.right <= curListRect.right + 1;
            const overflowed = !fits;
            btn.classList.toggle('oscar-overflow-tab--clipped', overflowed);
            if (overflowed && key !== selectedKey) {
                nextOverflow.add(key);
            }
        }
        setOverflowedKeys((prev) => (setsEqual(prev, nextOverflow) ? prev : nextOverflow));
    }, [revealSelected]);

    // Detect tab overflow with IntersectionObserver (threshold: 1, rootMargin: '1px') + ResizeObserver re-check
    React.useEffect(() => {
        const tablist = tablistRef.current;
        const tabsBar = tabsBarRef.current;
        if (!tablist) return;

        const tabButtons = itemKeysRef.current
            .map((k) => tabRefs.current.get(k))
            .filter((el): el is HTMLButtonElement => Boolean(el));

        let io: IntersectionObserver | null = null;
        if (typeof IntersectionObserver !== 'undefined') {
            io = new IntersectionObserver(
                (entries) => {
                    for (const { target, intersectionRatio } of entries) {
                        const tab = target as HTMLButtonElement;
                        const overflowed = intersectionRatio < 1;
                        tab.classList.toggle('oscar-overflow-tab--clipped', overflowed);
                    }
                    const currentSelected = activeKeyRef.current;
                    const nextOverflow = new Set<string>();
                    for (const key of itemKeysRef.current) {
                        const btn = tabRefs.current.get(key);
                        if (
                            key !== currentSelected &&
                            btn &&
                            (btn.classList.contains('oscar-overflow-tab--clipped') ||
                                btn.classList.contains('oscar-overflow-tab--displaced'))
                        ) {
                            nextOverflow.add(key);
                        }
                    }
                    setOverflowedKeys((prev) => (setsEqual(prev, nextOverflow) ? prev : nextOverflow));
                    revealSelected(currentSelected);
                },
                { root: tablist, threshold: 1, rootMargin: '1px' }
            );
            for (const btn of tabButtons) {
                io.observe(btn);
            }
        }

        let ro: ResizeObserver | null = null;
        if (typeof ResizeObserver !== 'undefined') {
            ro = new ResizeObserver(() => {
                syncOverflowFromGeometry(activeKeyRef.current);
            });
            ro.observe(tablist);
            if (tabsBar) {
                ro.observe(tabsBar);
            }
            for (const btn of tabButtons) {
                ro.observe(btn);
            }
        }

        syncOverflowFromGeometry(activeKeyRef.current);

        return () => {
            io?.disconnect();
            ro?.disconnect();
        };
    }, [itemsSignature, recheckKey, revealSelected, syncOverflowFromGeometry]);

    // Synchronously reveal selected tab and re-sync overflow on selection, item count, or recheck changes
    React.useLayoutEffect(() => {
        syncOverflowFromGeometry(activeKey);
    }, [activeKey, itemsSignature, recheckKey, syncOverflowFromGeometry]);

    const hasOverflow = React.useMemo(
        () => itemKeys.some((key) => key !== activeKey && overflowedKeys.has(key)),
        [activeKey, itemKeys, overflowedKeys]
    );

    React.useEffect(() => {
        if (!hasOverflow && moreMenuOpen) {
            hideMorePopover();
        }
    }, [hasOverflow, moreMenuOpen, hideMorePopover]);

    // Popover toggle lifecycle: sync aria-expanded, position fallback when needed, and enter menu on keyboard open
    React.useEffect(() => {
        const popover = morePopoverRef.current;
        const menu = moreMenuRef.current;
        const trigger = moreBtnRef.current;
        if (!popover || !menu || !trigger) return;

        const onToggle = (event: Event) => {
            const toggleEvent = event as ToggleEvent;
            const open = toggleEvent.newState ? toggleEvent.newState === 'open' : isPopoverOpen(popover);
            setMoreMenuOpen(open);

            if (open) {
                if (typeof CSS === 'undefined' || !CSS.supports('position-area', 'block-end')) {
                    positionFallbackPopover(trigger, popover);
                }
                if (enterOnOpenRef.current) {
                    enterOnOpenRef.current = false;
                    pointerTriggerRef.current = false;
                    const visibleItems = getVisibleEnabledMenuItems(menu);
                    visibleItems[0]?.focus({ preventScroll: true });
                } else {
                    pointerTriggerRef.current = false;
                    if (document.activeElement !== trigger) {
                        trigger.focus({ preventScroll: true });
                    }
                }
            } else {
                enterOnOpenRef.current = false;
                pointerTriggerRef.current = false;
            }
        };

        popover.addEventListener('toggle', onToggle);
        return () => {
            popover.removeEventListener('toggle', onToggle);
        };
    }, []);

    // Focusgroup fallback (!('focusGroup' in HTMLElement.prototype)) + Home/End/Escape/Tab & outside focusin handling
    React.useEffect(() => {
        const popover = morePopoverRef.current;
        const menu = moreMenuRef.current;
        const trigger = moreBtnRef.current;
        if (!popover || !menu || !trigger) return;

        const hasNativeFocusGroup =
            typeof HTMLElement !== 'undefined' && 'focusGroup' in HTMLElement.prototype;

        if (!hasNativeFocusGroup) {
            menu.setAttribute('role', 'menu');
            menu.querySelectorAll<HTMLButtonElement>('button:not([role])').forEach((item) => {
                item.setAttribute('role', 'menuitem');
            });
        }

        const onMenuKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                event.preventDefault();
                event.stopPropagation();
                trigger.focus({ preventScroll: true });
                hideMorePopover();
                return;
            }

            if (event.key === 'Tab') {
                trigger.focus({ preventScroll: true });
                hideMorePopover();
                return;
            }

            const isArrowKey = event.key === 'ArrowDown' || event.key === 'ArrowUp';
            const isEdgeKey = event.key === 'Home' || event.key === 'End';
            if ((hasNativeFocusGroup && isArrowKey) || (!isArrowKey && !isEdgeKey)) {
                return;
            }

            const visibleItems = getVisibleEnabledMenuItems(menu);
            if (visibleItems.length === 0) return;
            const current = visibleItems.indexOf(document.activeElement as HTMLButtonElement);
            if (current < 0) return;

            const next =
                event.key === 'Home'
                    ? 0
                    : event.key === 'End'
                        ? visibleItems.length - 1
                        : (current + (event.key === 'ArrowUp' ? -1 : 1) + visibleItems.length) % visibleItems.length;

            event.preventDefault();
            event.stopImmediatePropagation();
            visibleItems[next]?.focus({ preventScroll: true });
        };

        const onDocumentFocusIn = (event: FocusEvent) => {
            if (!isPopoverOpen(popover)) return;
            const target = event.target as Node | null;
            if (!target) return;
            if (popover.contains(target) || trigger.contains(target)) return;
            hideMorePopover();
        };

        menu.addEventListener('keydown', onMenuKeyDown, true);
        document.addEventListener('focusin', onDocumentFocusIn);

        return () => {
            menu.removeEventListener('keydown', onMenuKeyDown, true);
            document.removeEventListener('focusin', onDocumentFocusIn);
        };
    }, [itemsSignature, hideMorePopover]);

    const activateTab = (nextValue: T, moveFocus: boolean) => {
        const nextKey = String(nextValue);
        activeKeyRef.current = nextKey;
        const btn = tabRefs.current.get(nextKey);
        if (btn) {
            btn.classList.remove('oscar-overflow-tab--clipped', 'oscar-overflow-tab--displaced');
            btn.setAttribute('aria-selected', 'true');
        }
        syncOverflowFromGeometry(nextKey);
        if (btn && moveFocus) {
            btn.focus({ preventScroll: true });
        }
        onChange(nextValue);
    };

    const handleMoreItemActivate = (nextValue: T) => {
        const nextKey = String(nextValue);
        activeKeyRef.current = nextKey;
        const tabBtn = tabRefs.current.get(nextKey);
        if (tabBtn) {
            tabBtn.classList.remove('oscar-overflow-tab--clipped', 'oscar-overflow-tab--displaced');
            tabBtn.setAttribute('aria-selected', 'true');
        }
        syncOverflowFromGeometry(nextKey);
        // Focus the newly selected tab BEFORE hiding the popover so focus never returns to the previous control
        if (tabBtn) {
            tabBtn.focus({ preventScroll: true });
        }
        hideMorePopover();
        onChange(nextValue);
    };

    const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
        const enabledIndices = items
            .map((item, i) => (item.disabled ? -1 : i))
            .filter((i) => i >= 0);
        if (enabledIndices.length === 0) return;

        const enabledPos = enabledIndices.indexOf(idx);
        const isRtl = isElementRtl(e.currentTarget);
        let targetIdx: number | null = null;
        if (e.key === 'ArrowRight') {
            targetIdx = enabledIndices[(enabledPos + (isRtl ? -1 : 1) + enabledIndices.length) % enabledIndices.length];
        } else if (e.key === 'ArrowLeft') {
            targetIdx = enabledIndices[(enabledPos + (isRtl ? 1 : -1) + enabledIndices.length) % enabledIndices.length];
        } else if (e.key === 'Home') {
            targetIdx = enabledIndices[0];
        } else if (e.key === 'End') {
            targetIdx = enabledIndices[enabledIndices.length - 1];
        }

        if (targetIdx !== null && items[targetIdx]) {
            e.preventDefault();
            activateTab(items[targetIdx].value, true);
        }
    };

    const handleMoreTriggerPointerDown = () => {
        pointerTriggerRef.current = true;
    };

    const handleMoreTriggerClick = () => {
        if (!supportsCommandInvoker && !pointerTriggerRef.current && !isPopoverOpen(morePopoverRef.current)) {
            enterOnOpenRef.current = true;
        }
    };

    const handleMoreTriggerKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
        const popover = morePopoverRef.current;
        const menu = moreMenuRef.current;
        if (!popover || !menu) return;

        if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (isPopoverOpen(popover)) {
                const visibleItems = getVisibleEnabledMenuItems(menu);
                visibleItems[0]?.focus({ preventScroll: true });
            } else {
                pointerTriggerRef.current = false;
                enterOnOpenRef.current = true;
                moreBtnRef.current?.click();
            }
        } else if (e.key === 'Enter' || e.key === ' ') {
            if (!isPopoverOpen(popover)) {
                pointerTriggerRef.current = false;
                enterOnOpenRef.current = true;
            }
        } else if (e.key === 'Escape' && isPopoverOpen(popover)) {
            e.preventDefault();
            e.stopPropagation();
            hideMorePopover();
        }
    };

    const handleMoreItemPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
        if (e.pointerType !== 'mouse') return;
        const item = e.currentTarget;
        if (document.activeElement !== item) {
            item.focus({ preventScroll: true });
        }
    };

    const resolvedMoreLabel = moreButtonAriaLabel || resolveDefaultMoreLabel();
    const resolvedMoreShortLabel = resolveMoreShortLabel();
    const overflowCount = itemKeys.filter((k) => k !== activeKey && overflowedKeys.has(k)).length;
    const invokerProps = supportsCommandInvoker
        ? ({ commandfor: moreMenuId, command: 'toggle-popover' } as any)
        : ({ popoverTarget: moreMenuId } as any);

    const wrapperClasses = [
        'oscar-overflow-tabs-bar',
        bordered ? 'oscar-overflow-tabs-bar--bordered' : '',
        size === 'compact' ? 'oscar-overflow-tabs-bar--compact' : '',
        className || '',
    ]
        .filter(Boolean)
        .join(' ');

    const themeVars = {
        '--ot-accent': theme.palette.primary.main,
        '--ot-divider': theme.palette.divider,
        '--ot-surface': theme.palette.background.paper,
        '--ot-text': theme.palette.text.primary,
        '--ot-text-muted': theme.palette.text.secondary,
        '--ot-hover': theme.palette.action.hover,
        '--ot-selected-bg': theme.palette.action.selected,
    } as React.CSSProperties;

    return (
        <Box ref={tabsBarRef} className={wrapperClasses} style={themeVars} sx={sx}>
            <div
                ref={tablistRef}
                role="tablist"
                aria-label={ariaLabel}
                className="oscar-overflow-tablist"
                data-testid={tablistTestId}
            >
                {items.map((item, idx) => {
                    const key = String(item.value);
                    const selected = key === activeKey;
                    return (
                        <button
                            key={key}
                            ref={(el) => {
                                if (el) {
                                    tabRefs.current.set(key, el);
                                } else {
                                    tabRefs.current.delete(key);
                                }
                                onTabRef?.(item.value, el);
                            }}
                            id={item.id || `${baseId}-tab-${key}`}
                            type="button"
                            role="tab"
                            aria-selected={selected}
                            tabIndex={selected ? 0 : -1}
                            disabled={item.disabled}
                            className="oscar-overflow-tab"
                            onClick={() => {
                                if (!item.disabled) activateTab(item.value, false);
                            }}
                            onKeyDown={(e) => handleTabKeyDown(e, idx)}
                            data-testid={item.testId}
                        >
                            {item.icon && (
                                <span className="oscar-overflow-tab-icon" aria-hidden="true">
                                    {item.icon}
                                </span>
                            )}
                            <span className="oscar-overflow-tab-label">{item.label}</span>
                            {item.badge && (
                                <span className="oscar-overflow-tab-badge">{item.badge}</span>
                            )}
                        </button>
                    );
                })}
            </div>

            {/* Outside role="tablist": a tablist may only contain tabs. Labeled pill shows exact overflow count. */}
            <button
                ref={moreBtnRef}
                id={moreBtnId}
                type="button"
                className="oscar-overflow-more-btn"
                hidden={!hasOverflow}
                aria-label={resolvedMoreLabel}
                aria-haspopup="menu"
                aria-expanded={moreMenuOpen}
                onPointerDown={handleMoreTriggerPointerDown}
                onClick={handleMoreTriggerClick}
                onKeyDown={handleMoreTriggerKeyDown}
                data-testid={moreButtonTestId}
                {...invokerProps}
            >
                <span aria-hidden="true">{`${resolvedMoreShortLabel} (${overflowCount}) ▾`}</span>
            </button>

            {/* Immediately after trigger so browsers add no implicit aria-details relationship. */}
            <div
                ref={morePopoverRef}
                id={moreMenuId}
                className="oscar-overflow-more-popover"
                data-testid={moreMenuTestId}
                {...({ popover: 'auto' } as any)}
            >
                {/* Nested inside popover: Chromium otherwise drops focusgroup keyboard behavior. */}
                <div
                    ref={moreMenuRef}
                    className="oscar-overflow-more-menu"
                    aria-labelledby={moreBtnId}
                    {...({ focusgroup: 'menu nomemory' } as any)}
                >
                    {items.map((item) => {
                        const key = String(item.value);
                        const isOverflowed = key !== activeKey && overflowedKeys.has(key);
                        return (
                            <button
                                key={key}
                                type="button"
                                className="oscar-overflow-more-item"
                                hidden={!isOverflowed}
                                disabled={item.disabled}
                                onPointerMove={handleMoreItemPointerMove}
                                onClick={() => {
                                    if (!item.disabled) handleMoreItemActivate(item.value);
                                }}
                                data-testid={`${moreItemTestIdPrefix}-${key}`}
                            >
                                {anyItemHasIcon && (
                                    <span className="oscar-overflow-more-item-icon" aria-hidden="true">
                                        {item.icon ?? null}
                                    </span>
                                )}
                                <span className="oscar-overflow-more-item-label">
                                    {item.menuLabel ?? item.label}
                                </span>
                                {item.badge && (
                                    <span className="oscar-overflow-more-item-badge">{item.badge}</span>
                                )}
                            </button>
                        );
                    })}
                </div>
            </div>
        </Box>
    );
}
