/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import { ExtensionDomain } from '@/lib/data/oscar/RuntimeExtensionsApi';
import { VALID_EXTENSION_TABS } from '@/app/_components/extensions/extensionTypes';

export function parseExtensionTabFromLocation(): ExtensionDomain {
    if (typeof window === 'undefined') {
        return 'ocr';
    }
    try {
        const raw = new URLSearchParams(window.location.search).get('tab')?.trim().toLowerCase() ?? '';
        if (VALID_EXTENSION_TABS.has(raw as ExtensionDomain)) {
            return raw as ExtensionDomain;
        }
    } catch {
        // Ignore malformed URLs in embedded test harnesses
    }
    return 'ocr';
}

export function formatBytes(bytes?: number): string {
    if (!bytes || bytes <= 0) return '0 B';
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let idx = 0;
    let val = bytes;
    while (val >= 1024 && idx < units.length - 1) {
        val /= 1024;
        idx++;
    }
    return `${val.toFixed(idx === 0 ? 0 : 2)} ${units[idx]}`;
}

export function splitFileStemAndExt(name: string): { stem: string; ext: string } {
    if (!name) return { stem: '', ext: '' };
    const lower = name.toLowerCase();
    if (lower.endsWith('.tar.gz')) {
        return { stem: name.slice(0, -7), ext: name.slice(-7) };
    }
    const dot = name.lastIndexOf('.');
    if (dot <= 0) return { stem: name, ext: '' };
    return { stem: name.slice(0, dot), ext: name.slice(dot) };
}
