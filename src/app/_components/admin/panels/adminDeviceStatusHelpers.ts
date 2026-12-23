"use client";

/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import { useEffect, useRef, useState } from 'react';
import type {
    AdminLaneCameraSummary,
    AdminLaneSummary,
    AdminMobileDetectorSummary,
} from '@/lib/data/oscar/AdminApi';

export const TRANSITIONAL_POLL_INTERVAL_MS = 2000;
export const TRANSITIONAL_POLL_MAX_MS = 15000;

const TRANSITIONAL_STATES = new Set(['INITIALIZING', 'STARTING', 'STOPPING']);

export type AdminNoticeState = {
    severity: 'success' | 'warning';
    message: string;
};

export type DeviceChipColor = 'success' | 'warning' | 'error' | 'info' | 'default';

export interface DeviceChipBadge {
    label: string;
    color: DeviceChipColor;
}

export interface EffectiveStateDisplay {
    label: string;
    color: DeviceChipColor;
    errorCaption: string | null;
    statusCaption: string | null;
}

export interface DeviceTelemetryFields {
    state?: string;
    started?: boolean;
    connected?: boolean;
    lastError?: string | null;
    statusMessage?: string | null;
    recovering?: boolean;
}

export function isTransitionalState(state?: string | null): boolean {
    if (!state) return false;
    return TRANSITIONAL_STATES.has(state.trim().toUpperCase());
}

export function normalizeErrorText(text?: string | null): string {
    if (!text) return '';
    return text.replace(/\s+/g, ' ').trim();
}

export function truncateText(text: string, maxLen = 140): string {
    if (text.length <= maxLen) return text;
    return `${text.slice(0, maxLen - 1).trimEnd()}…`;
}

export function isLaneTransitional(lane?: Partial<AdminLaneSummary> | null): boolean {
    if (!lane) return false;
    return (
        isTransitionalState(lane.state) ||
        isTransitionalState(lane.rpm?.state) ||
        (lane.cameras ?? []).some((c) => isTransitionalState(c.state))
    );
}

export function isParentModuleStopped(
    started?: boolean,
    state?: string | null
): boolean {
    const stateUpper = (state ?? '').trim().toUpperCase();
    return !started && (stateUpper === 'STOPPED' || stateUpper === 'STOPPING');
}

export function isCameraStopped(
    cam: AdminLaneCameraSummary,
    parentStarted: boolean
): boolean {
    const stateUpper = (cam.state ?? '').trim().toUpperCase();
    if (stateUpper === 'STOPPED' || stateUpper === 'STOPPING') {
        return true;
    }
    if (stateUpper === 'LOADED') {
        // Preserve explicit module init failures (currentError) on a running lane;
        // unstarted LOADED cameras without errors or on a stopped lane are treated as stopped.
        return !parentStarted || !normalizeErrorText(cam.lastError);
    }
    return !parentStarted && stateUpper !== 'INITIALIZING' && stateUpper !== 'STARTING';
}

export function isMobileDetectorTransitional(
    det?: Partial<AdminMobileDetectorSummary> | null
): boolean {
    if (!det || det.detector?.type === 'OSCAR_MIKE_PHONE') return false;
    return isTransitionalState(det.state) || isTransitionalState(det.detector?.state);
}

export function resolveDeviceConnectionChip(
    device: DeviceTelemetryFields | undefined,
    parentStarted: boolean,
    copy: Record<string, string>,
    parentState?: string | null
): DeviceChipBadge | null {
    if (!device) return null;
    const err = normalizeErrorText(device.lastError);
    const stateUpper = (device.state ?? '').trim().toUpperCase();
    const hasTelemetry =
        device.connected !== undefined ||
        device.recovering !== undefined ||
        Boolean(stateUpper) ||
        Boolean(err);
    if (!hasTelemetry) {
        return null;
    }

    if (device.connected === true && !err && !device.recovering) {
        return {
            label: copy.deviceStatusConnected || 'Connected',
            color: 'success',
        };
    }
    if (stateUpper === 'INITIALIZING' || stateUpper === 'STARTING') {
        return {
            label: copy.deviceStatusConnecting || 'Connecting...',
            color: 'info',
        };
    }
    if (
        isParentModuleStopped(parentStarted, parentState) ||
        (!parentStarted && (stateUpper === 'STOPPED' || stateUpper === 'STOPPING'))
    ) {
        return {
            label: copy.deviceStatusOffline || 'Offline',
            color: 'default',
        };
    }
    if (device.recovering === true) {
        return {
            label: copy.deviceStatusReconnecting || 'Reconnecting',
            color: 'warning',
        };
    }
    if (err) {
        return {
            label: copy.deviceStatusConnectionFailed || 'Connection failed',
            color: 'error',
        };
    }
    if (device.connected === false) {
        const isStopped =
            stateUpper === 'STOPPED' ||
            stateUpper === 'LOADED' ||
            stateUpper === 'STOPPING' ||
            (device.started === false && !parentStarted);
        return {
            label: copy.deviceStatusOffline || 'Offline',
            color: isStopped ? 'default' : 'warning',
        };
    }
    if (stateUpper === 'STOPPING') {
        return {
            label: copy.deviceStatusOffline || 'Offline',
            color: 'default',
        };
    }
    return null;
}

export function resolveCameraConnectionChip(
    cam: AdminLaneCameraSummary,
    parentStarted: boolean,
    copy: Record<string, string>
): DeviceChipBadge | null {
    const err = normalizeErrorText(cam.lastError);
    const stateUpper = (cam.state ?? '').trim().toUpperCase();
    if (stateUpper === 'INITIALIZING' || stateUpper === 'STARTING') {
        return {
            label: copy.deviceStatusConnecting || 'Connecting...',
            color: 'info',
        };
    }
    if (isCameraStopped(cam, parentStarted)) {
        if (
            cam.connected === false ||
            stateUpper === 'STOPPED' ||
            stateUpper === 'STOPPING'
        ) {
            return {
                label: copy.deviceStatusOffline || 'Offline',
                color: 'default',
            };
        }
        return null;
    }
    if (err) {
        return {
            label: copy.deviceStatusError || 'Error',
            color: 'error',
        };
    }
    if (cam.connected === false) {
        return {
            label: copy.deviceStatusOffline || 'Offline',
            color: 'warning',
        };
    }
    return null;
}

export function resolveLaneEffectiveState(
    lane: AdminLaneSummary,
    copy: Record<string, string>
): EffectiveStateDisplay {
    const laneTransitional = isTransitionalState(lane.state);
    if (isParentModuleStopped(lane.started, lane.state)) {
        return {
            label: lane.state,
            color: laneTransitional ? 'info' : 'default',
            errorCaption: null,
            statusCaption: null,
        };
    }

    const laneError = normalizeErrorText(lane.lastError);
    const rpmError = normalizeErrorText(lane.rpm?.lastError);
    const rpmStatus = normalizeErrorText(lane.rpm?.statusMessage);
    const cameras = lane.cameras ?? [];
    const camErrors = lane.started
        ? cameras
              .filter(
                  (c) => !isCameraStopped(c, lane.started) && !isTransitionalState(c.state)
              )
              .map((c) => normalizeErrorText(c.lastError))
              .filter(Boolean)
        : [];
    const offlineCam = cameras.find(
        (c) =>
            c.connected === false &&
            !isCameraStopped(c, lane.started) &&
            !isTransitionalState(c.state)
    );
    const offlineCamStatus = normalizeErrorText(offlineCam?.statusMessage);
    const rpmTransitional = isTransitionalState(lane.rpm?.state);
    const transCam = cameras.find((c) => isTransitionalState(c.state));

    if (laneError || rpmError) {
        return {
            label: copy.stateConnectionFailed || 'Connection Failed',
            color: 'error',
            errorCaption: rpmError || laneError,
            statusCaption: null,
        };
    }
    if (camErrors.length > 0) {
        return {
            label: copy.stateDegraded || 'Degraded',
            color: 'warning',
            errorCaption: camErrors[0],
            statusCaption: null,
        };
    }
    if (laneTransitional) {
        return {
            label: lane.state,
            color: 'info',
            errorCaption: null,
            statusCaption: rpmStatus || null,
        };
    }
    if (rpmTransitional) {
        return {
            label: copy.deviceStatusConnecting || 'Connecting...',
            color: 'info',
            errorCaption: null,
            statusCaption: rpmStatus || null,
        };
    }
    if (transCam) {
        return {
            label: copy.deviceStatusConnecting || 'Connecting...',
            color: 'info',
            errorCaption: null,
            statusCaption: normalizeErrorText(transCam.statusMessage) || null,
        };
    }
    if (
        lane.started &&
        (lane.rpm?.recovering || lane.rpm?.connected === false || Boolean(offlineCam))
    ) {
        return {
            label: copy.stateDegraded || 'Degraded',
            color: 'warning',
            errorCaption: null,
            statusCaption: rpmStatus || offlineCamStatus || null,
        };
    }
    return {
        label: lane.state,
        color: lane.started ? 'success' : 'default',
        errorCaption: null,
        statusCaption: null,
    };
}

export function resolveMobileEffectiveState(
    det: AdminMobileDetectorSummary,
    copy: Record<string, string>
): EffectiveStateDisplay {
    const detTransitional = isTransitionalState(det.state);
    if (isParentModuleStopped(det.started, det.state)) {
        return {
            label: det.state,
            color: detTransitional ? 'info' : 'default',
            errorCaption: null,
            statusCaption: null,
        };
    }

    const detError = normalizeErrorText(det.lastError);
    if (det.detector?.type === 'OSCAR_MIKE_PHONE') {
        if (detError) {
            return {
                label: copy.stateConnectionFailed || 'Connection Failed',
                color: 'error',
                errorCaption: detError,
                statusCaption: null,
            };
        }
        return {
            label: det.state,
            color: det.started ? 'success' : 'default',
            errorCaption: null,
            statusCaption: null,
        };
    }

    const subError = normalizeErrorText(det.detector?.lastError);
    const subStatus = normalizeErrorText(det.detector?.statusMessage);
    const subTransitional = isTransitionalState(det.detector?.state);

    if (detError || subError) {
        return {
            label: copy.stateConnectionFailed || 'Connection Failed',
            color: 'error',
            errorCaption: subError || detError,
            statusCaption: null,
        };
    }
    if (detTransitional) {
        return {
            label: det.state,
            color: 'info',
            errorCaption: null,
            statusCaption: subStatus || null,
        };
    }
    if (subTransitional) {
        return {
            label: copy.deviceStatusConnecting || 'Connecting...',
            color: 'info',
            errorCaption: null,
            statusCaption: subStatus || null,
        };
    }
    if (det.started && (det.detector?.recovering || det.detector?.connected === false)) {
        return {
            label: copy.stateDegraded || 'Degraded',
            color: 'warning',
            errorCaption: null,
            statusCaption: subStatus || null,
        };
    }
    return {
        label: det.state,
        color: det.started ? 'success' : 'default',
        errorCaption: null,
        statusCaption: null,
    };
}

function extractLaneError(lane?: Partial<AdminLaneSummary> | null): string {
    if (!lane) return '';
    if (!isTransitionalState(lane.rpm?.state)) {
        const rpmErr = normalizeErrorText(lane.rpm?.lastError);
        if (rpmErr) return rpmErr;
    }
    const laneErr = normalizeErrorText(lane.lastError);
    if (laneErr) return laneErr;
    const camErr = (lane.cameras ?? [])
        .filter(
            (c) =>
                !isTransitionalState(c.state) &&
                !isCameraStopped(c, Boolean(lane.started))
        )
        .map((c) => normalizeErrorText(c.lastError))
        .find(Boolean);
    return camErr ?? '';
}

export function buildLaneActionNotice(
    latestLane: AdminLaneSummary | undefined,
    responseLane: Partial<AdminLaneSummary> | undefined,
    defaultSuccessMessage: string,
    copy: Record<string, string>,
    isStopAction = false
): AdminNoticeState {
    if (isStopAction) {
        return { severity: 'success', message: defaultSuccessMessage };
    }
    const primary = latestLane ?? responseLane;
    const err = extractLaneError(primary) || extractLaneError(responseLane);
    if (err) {
        const template =
            copy.configSavedConnectionFailedNotice ||
            'Configuration saved, but device connection failed: {error}';
        return {
            severity: 'warning',
            message: template.replace('{error}', truncateText(err, 200)),
        };
    }
    if (isLaneTransitional(primary)) {
        return {
            severity: 'warning',
            message:
                copy.configSavedInitializingNotice ||
                'Configuration saved. Device connection is still initializing — status will refresh automatically.',
        };
    }
    if (
        primary &&
        (primary.rpm?.connected === false ||
            (primary.cameras ?? []).some((c) => c.connected === false))
    ) {
        return {
            severity: 'warning',
            message:
                copy.configSavedDeviceOfflineNotice ||
                'Configuration saved, but one or more devices are currently offline.',
        };
    }
    return { severity: 'success', message: defaultSuccessMessage };
}

function extractMobileError(det?: Partial<AdminMobileDetectorSummary> | null): string {
    if (!det) return '';
    const subErr = normalizeErrorText(det.detector?.lastError);
    if (subErr) return subErr;
    return normalizeErrorText(det.lastError);
}

export function buildMobileActionNotice(
    latestDet: AdminMobileDetectorSummary | undefined,
    responseDet: Partial<AdminMobileDetectorSummary> | undefined,
    defaultSuccessMessage: string,
    copy: Record<string, string>,
    isStopAction = false
): AdminNoticeState {
    if (isStopAction) {
        return { severity: 'success', message: defaultSuccessMessage };
    }
    const primary = latestDet ?? responseDet;
    const err = extractMobileError(primary) || extractMobileError(responseDet);
    if (err) {
        const template =
            copy.configSavedConnectionFailedNotice ||
            'Configuration saved, but device connection failed: {error}';
        return {
            severity: 'warning',
            message: template.replace('{error}', truncateText(err, 200)),
        };
    }
    if (primary?.detector?.type === 'OSCAR_MIKE_PHONE') {
        return { severity: 'success', message: defaultSuccessMessage };
    }
    if (isMobileDetectorTransitional(primary)) {
        return {
            severity: 'warning',
            message:
                copy.configSavedInitializingNotice ||
                'Configuration saved. Device connection is still initializing — status will refresh automatically.',
        };
    }
    if (primary?.detector?.connected === false) {
        return {
            severity: 'warning',
            message:
                copy.configSavedDeviceOfflineNotice ||
                'Configuration saved, but one or more devices are currently offline.',
        };
    }
    return { severity: 'success', message: defaultSuccessMessage };
}

/**
 * Bounded transitional auto-refresh: polls via `setTimeout` every 2 s up to
 * 15 s max ONLY while at least one device is in INITIALIZING / STARTING /
 * STOPPING, stopping immediately once settled (zero steady-state polling).
 */
export function useBoundedTransitionalRefresh(
    hasTransitional: boolean,
    onRefresh: (signal: AbortSignal) => Promise<unknown>,
    resetGeneration: number
): void {
    const pollStartRef = useRef<number | null>(null);
    const prevGenerationRef = useRef<number>(resetGeneration);
    const [tick, setTick] = useState(0);

    useEffect(() => {
        if (prevGenerationRef.current !== resetGeneration) {
            prevGenerationRef.current = resetGeneration;
            pollStartRef.current = null;
        }
        if (!hasTransitional) {
            pollStartRef.current = null;
            return;
        }
        const now = Date.now();
        if (pollStartRef.current === null) {
            pollStartRef.current = now;
        }
        const elapsed = now - pollStartRef.current;
        if (elapsed >= TRANSITIONAL_POLL_MAX_MS) {
            return;
        }
        const remaining = TRANSITIONAL_POLL_MAX_MS - elapsed;
        const delay = Math.min(TRANSITIONAL_POLL_INTERVAL_MS, remaining);
        let cancelled = false;
        const controller = new AbortController();
        const timerId = window.setTimeout(() => {
            if (cancelled) return;
            void onRefresh(controller.signal).finally(() => {
                if (!cancelled) {
                    setTick((t) => t + 1);
                }
            });
        }, delay);
        return () => {
            cancelled = true;
            window.clearTimeout(timerId);
            controller.abort();
        };
    }, [hasTransitional, onRefresh, resetGeneration, tick]);
}
