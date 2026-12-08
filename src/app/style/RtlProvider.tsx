"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from 'react';
import createCache, { type EmotionCache } from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import { prefixer } from 'stylis';
import rtlPlugin from 'stylis-plugin-rtl';
import type { LocaleDirection } from '@/lib/i18n/localeRegistry';

let cachedRtlEmotionCache: EmotionCache | null = null;

/**
 * Lazily instantiates the Emotion RTL cache so LTR locales incur zero
 * `stylis-plugin-rtl` runtime overhead.
 */
export function getRtlEmotionCache(): EmotionCache {
    if (!cachedRtlEmotionCache) {
        cachedRtlEmotionCache = createCache({
            key: 'muirtl',
            stylisPlugins: [prefixer, rtlPlugin],
        });
    }
    return cachedRtlEmotionCache;
}

export function RtlCacheBoundary({
    direction,
    children,
}: {
    direction: LocaleDirection;
    children: React.ReactNode;
}) {
    if (direction !== 'rtl') {
        return <>{children}</>;
    }
    return <CacheProvider value={getRtlEmotionCache()}>{children}</CacheProvider>;
}
