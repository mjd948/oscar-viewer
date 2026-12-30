/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

export type UpsStatusCode =
    | 'UNCONFIGURED'
    | 'ONLINE'
    | 'ON_BATTERY'
    | 'LOW_BATTERY'
    | 'SHUTTING_DOWN'
    | 'COMMS_LOST'
    | 'STALE';

export interface UpsShutdownPolicy {
    autoShutdownEnabled?: boolean;
    minBatteryPct?: number | null;
    minRuntimeSeconds?: number | null;
    powerOffHost?: boolean;
}

export interface UpsPowerStatus {
    configured: boolean;
    available: boolean;
    stale: boolean;
    staleThresholdSeconds?: number;
    ageSeconds?: number;
    status: UpsStatusCode;
    driver?: string | null;
    upsName?: string | null;
    model?: string | null;
    rawStatus?: string | null;
    onBattery?: boolean;
    lowBattery?: boolean;
    replaceBattery?: boolean;
    overload?: boolean;
    shutdownInProgress?: boolean;
    batteryChargePct?: number | null;
    batteryRuntimeSeconds?: number | null;
    loadPct?: number | null;
    inputVoltage?: number | null;
    shutdownPolicy?: UpsShutdownPolicy | null;
    updatedAt?: string | null;
    checkedAt?: string | null;
    message?: string | null;
}

const DIAGNOSTICS_BASES = ['/sensorhub/oscar/diagnostics', '/oscar/diagnostics'];

export const OSCAR_UPS_STATUS_REFRESH_EVENT = 'oscar:ups-status-refresh';

export function dispatchUpsStatusRefreshEvent(): void {
    if (typeof window === 'undefined') {
        return;
    }
    window.dispatchEvent(new CustomEvent(OSCAR_UPS_STATUS_REFRESH_EVENT));
}

export function isUpsAlertState(status: UpsPowerStatus | null): boolean {
    if (!status || !status.configured) {
        return false;
    }
    return (
        status.status === 'ON_BATTERY' ||
        status.status === 'LOW_BATTERY' ||
        status.status === 'SHUTTING_DOWN' ||
        status.status === 'COMMS_LOST' ||
        status.status === 'STALE' ||
        Boolean(status.replaceBattery) ||
        Boolean(status.overload)
    );
}

export function isUpsCriticalState(status: UpsPowerStatus | null): boolean {
    if (!status || !status.configured) {
        return false;
    }
    return (
        status.status === 'LOW_BATTERY' ||
        status.status === 'SHUTTING_DOWN' ||
        Boolean(status.overload) ||
        Boolean(status.shutdownInProgress)
    );
}

export function formatUpsRuntime(
    seconds: number | null | undefined,
    labels: { hoursShort: string; minutesShort: string; secondsShort: string }
): string | null {
    if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
        return null;
    }
    if (seconds < 60) {
        return `${Math.round(seconds)} ${labels.secondsShort}`;
    }
    if (seconds < 3600) {
        return `${Math.round(seconds / 60)} ${labels.minutesShort}`;
    }
    let hours = Math.floor(seconds / 3600);
    let minutes = Math.round((seconds % 3600) / 60);
    if (minutes === 60) {
        hours += 1;
        minutes = 0;
    }
    if (minutes > 0) {
        return `${hours} ${labels.hoursShort} ${minutes} ${labels.minutesShort}`;
    }
    return `${hours} ${labels.hoursShort}`;
}

export async function fetchUpsStatusSafe(
    options?: { signal?: AbortSignal }
): Promise<UpsPowerStatus | null> {
    try {
        for (const base of DIAGNOSTICS_BASES) {
            const init: RequestInit & { priority?: 'low' | 'high' | 'auto' } = {
                method: 'GET',
                credentials: 'include',
                cache: 'no-store',
                priority: 'low',
                signal: options?.signal,
            };
            const res = await fetch(`${base}/ups-status`, init);
            if (res.status === 404) {
                continue;
            }
            if (!res.ok) {
                return null;
            }
            const data = await res.json();
            if (data && typeof data.configured === 'boolean' && typeof data.status === 'string') {
                return {
                    ...data,
                    available: Boolean(data.available),
                    stale: Boolean(data.stale),
                } as UpsPowerStatus;
            }
            return null;
        }
        return null;
    } catch {
        return null;
    }
}
