/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import L from 'leaflet';
import { FetchSource, leafletRasterLayer, PMTiles } from 'pmtiles';
import { leafletLayer as protomapsVectorLayer } from 'protomaps-leaflet';
import { ActiveOfflineMapInfo } from '@/lib/data/oscar/RuntimeExtensionsApi';
import { escapeHtml } from '@/app/_components/maps/MapUtils';

export function resolveAbsolutePmTilesUrl(tileUrl: string): string {
    const trimmed = String(tileUrl ?? '').trim();
    if (!trimmed) {
        return '';
    }
    // Reject protocol-relative URLs (//evil.example/...) and unsafe schemes (javascript:, data:, etc.)
    if (trimmed.startsWith('//')) {
        return '';
    }
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
        try {
            const parsed = new URL(trimmed);
            if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
                return '';
            }
            if (parsed.username !== '' || parsed.password !== '') {
                return '';
            }
            return parsed.toString();
        } catch {
            return '';
        }
    }
    const path = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    if (typeof window !== 'undefined' && window.location?.origin) {
        return `${window.location.origin}${path}`;
    }
    return path;
}

/**
 * Builds an XSS-safe HTML attribution string for Leaflet's L.Control.Attribution
 * (which renders attribution text via innerHTML).
 */
export function buildPmTilesAttribution(
    info: Pick<ActiveOfflineMapInfo, 'displayName' | 'fileName'>
): string {
    const rawName = (info.displayName || info.fileName || 'Local').trim() || 'Local';
    return `Offline PMTiles (${escapeHtml(rawName)}) &copy; OpenStreetMap contributors`;
}

/**
 * Builds an XSS-safe layer label for Leaflet's L.control.layers
 * (which renders layer names via innerHTML).
 */
export function buildOfflineMapLayerLabel(
    info: Pick<ActiveOfflineMapInfo, 'displayName' | 'fileName'>
): string {
    const rawName = (info.displayName || info.fileName || 'PMTiles').trim() || 'PMTiles';
    return `Offline: ${escapeHtml(rawName)}`;
}

function resolveFetchCredentialsMode(resolvedUrl: string): 'include' | 'same-origin' {
    if (typeof window === 'undefined' || !window.location?.origin) {
        return 'same-origin';
    }
    try {
        const parsed = new URL(resolvedUrl, window.location.origin);
        return parsed.origin === window.location.origin ? 'include' : 'same-origin';
    } catch {
        return 'same-origin';
    }
}

export function isValidOfflineMapBounds(
    bounds: ActiveOfflineMapInfo['bounds']
): bounds is [[number, number], [number, number]] {
    if (!Array.isArray(bounds) || bounds.length !== 2) {
        return false;
    }
    const [sw, ne] = bounds;
    if (!Array.isArray(sw) || !Array.isArray(ne) || sw.length !== 2 || ne.length !== 2) {
        return false;
    }
    const [minLat, minLon] = sw;
    const [maxLat, maxLon] = ne;
    if (![minLat, minLon, maxLat, maxLon].every(Number.isFinite)) {
        return false;
    }
    return minLat < maxLat && minLon < maxLon && Math.abs(minLat) <= 90 && Math.abs(maxLat) <= 90
        && Math.abs(minLon) <= 180 && Math.abs(maxLon) <= 180;
}

/**
 * Constructs an authenticated, 100% air-gapped Leaflet layer backed by a local `.pmtiles` archive
 * (either Protomaps MVT vector tiles rendered on HTML5 Canvas or PNG/JPEG/WEBP raster tiles).
 */
export function createLeafletPmTilesLayer(
    info: ActiveOfflineMapInfo,
    language: string
): L.Layer | null {
    if (!info.active || !info.tileUrl) {
        return null;
    }
    if (typeof globalThis !== 'undefined' && !(globalThis as any).L) {
        (globalThis as any).L = L;
    }
    const resolvedUrl = resolveAbsolutePmTilesUrl(info.tileUrl);
    if (!resolvedUrl) {
        return null;
    }
    const source = new FetchSource(resolvedUrl, new Headers(), resolveFetchCredentialsMode(resolvedUrl));
    const pmInstance = new PMTiles(source);
    const maxDataZoom = typeof info.maxZoom === 'number' && info.maxZoom > 0 ? info.maxZoom : 15;
    const attribution = buildPmTilesAttribution(info);

    if ((info.tileType || 'mvt').toLowerCase() === 'mvt') {
        return protomapsVectorLayer({
            url: pmInstance as any,
            flavor: 'light',
            lang: language || 'en',
            maxDataZoom,
            maxZoom: 22,
            attribution,
        }) as unknown as L.Layer;
    }

    return leafletRasterLayer(pmInstance, {
        maxNativeZoom: maxDataZoom,
        maxZoom: 22,
        attribution,
    }) as L.Layer;
}
