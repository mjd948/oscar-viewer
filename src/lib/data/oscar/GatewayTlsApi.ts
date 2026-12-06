/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

export type GatewayTlsHealthState = 'OK' | 'WARNING' | 'CRITICAL' | 'EXPIRED' | 'UNAVAILABLE';

export interface GatewayTlsStatus {
    available: boolean;
    status: GatewayTlsHealthState;
    daysRemaining?: number;
    notBefore?: string;
    notAfter?: string;
    subject?: string;
    issuer?: string;
    selfSigned?: boolean;
    downloadAvailable?: boolean;
    trustCertificateIsCa?: boolean;
    trustCertificateSubject?: string;
    trustCertificateSha256?: string;
    chainLength?: number;
    sans?: string[];
    subjectAltNames?: string[];
}

const DIAGNOSTICS_BASES = ['/sensorhub/oscar/diagnostics', '/oscar/diagnostics'];

export function getGatewayTlsCertificateDownloadUrl(scope: 'trust' | 'chain' = 'trust'): string {
    return scope === 'chain'
        ? '/sensorhub/oscar/diagnostics/tls-certificate?scope=chain'
        : '/sensorhub/oscar/diagnostics/tls-certificate';
}

export async function fetchGatewayTlsStatusSafe(
    options?: { signal?: AbortSignal }
): Promise<GatewayTlsStatus | null> {
    try {
        for (const base of DIAGNOSTICS_BASES) {
            const init: RequestInit & { priority?: 'low' | 'high' | 'auto' } = {
                method: 'GET',
                credentials: 'include',
                cache: 'no-store',
                priority: 'low',
                signal: options?.signal,
            };
            const res = await fetch(`${base}/tls-status`, init);
            if (res.status === 404) {
                continue;
            }
            if (!res.ok) {
                return null;
            }
            const data = await res.json();
            if (data && typeof data.available === 'boolean' && typeof data.status === 'string') {
                return data as GatewayTlsStatus;
            }
            return null;
        }
        return null;
    } catch {
        return null;
    }
}
