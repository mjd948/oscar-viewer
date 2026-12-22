/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import { CargoUffAdminStatus } from '@/lib/data/oscar/CargoUffApi';
import {
    ActiveSopResponse,
    buildSopStarterTemplatePack,
    getDefaultSopPack,
    normalizeActiveSopResponse,
    OrganizationSopPack,
    SopDispositionGuideEntry,
    SopEscalationContact,
    SopExtensionStatus,
    SopScenario,
    SopSeverity,
    SopSiteFeatures,
    SopTrainingFlowConfig,
    validateSopPackCandidate,
} from '@/lib/data/oscar/DefaultSopPack';

export type {
    ActiveSopResponse,
    OrganizationSopPack,
    SopDispositionGuideEntry,
    SopEscalationContact,
    SopExtensionStatus,
    SopScenario,
    SopSeverity,
    SopSiteFeatures,
    SopTrainingFlowConfig,
};

export type ExtensionDomain =
    | 'ocr'
    | 'maps'
    | 'spectroscopy'
    | 'trusted-certs'
    | 'policy-packs'
    | 'eml'
    | 'uff'
    | 'diagnostics'
    | 'sop';

export interface OcrExtensionStatus {
    activeSource: 'builtin' | 'custom' | string;
    customActive: boolean;
    packageKind: string;
    fileName: string;
    sha256: string;
    engineId: string;
    versionId: string;
    fastRoiSupported: boolean;
    plateRuleSetId: string;
    plateRuleDescription: string;
    modelFiles: string[];
    loadedAt: string;
    lastError: string;
}

export interface PmTilesHeaderInfo {
    specVersion: number;
    tileType: 'mvt' | 'png' | 'jpeg' | 'webp' | 'avif' | string;
    tileTypeCode: number;
    tileCompression: string;
    minZoom: number;
    maxZoom: number;
    minLon: number;
    minLat: number;
    maxLon: number;
    maxLat: number;
    centerZoom: number;
    centerLon: number;
    centerLat: number;
    addressedTilesCount: number;
    tileEntriesCount: number;
}

export interface StoredMapPackInfo {
    fileName: string;
    displayName: string;
    sizeBytes: number;
    sha256: string;
    header: PmTilesHeaderInfo | null;
    uploadedAt: string;
}

export interface OfflineMapsAdminStatus {
    activeSource: 'builtin' | 'custom' | string;
    customActive: boolean;
    builtinDefaultLabel: string;
    activeFileName: string;
    displayName: string;
    defaultBasemap: boolean;
    sizeBytes: number;
    sha256: string;
    activatedAt: string;
    header: PmTilesHeaderInfo | null;
    tileUrl: string;
    storedPacks: StoredMapPackInfo[];
    lastError: string;
}

export interface ActiveOfflineMapInfo {
    active: boolean;
    fileName?: string;
    displayName?: string;
    defaultBasemap?: boolean;
    sizeBytes?: number;
    tileUrl?: string;
    tileType?: 'mvt' | 'png' | 'jpeg' | 'webp' | 'avif' | string;
    tileCompression?: string;
    minZoom?: number;
    maxZoom?: number;
    bounds?: [[number, number], [number, number]];
    center?: { lat: number; lon: number; zoom: number };
}

export interface SpectroscopyExtensionStatus {
    activeSource: 'builtin' | 'custom' | string;
    customActive: boolean;
    packageKind: string;
    fileName: string;
    sha256: string;
    algorithmId: string;
    versionId: string;
    executionMode: 'fallback' | 'override' | 'webid-primary' | string;
    isotopeCount: number;
    loadedAt: string;
    lastError: string;
}

export interface TrustedCertEntry {
    id: string;
    fileName: string;
    subject: string;
    issuer: string;
    serialHex: string;
    notBefore: string;
    notAfter: string;
    sha256Fingerprint: string;
    caCertificate: boolean;
}

export interface TrustedCertsExtensionStatus {
    activeSource: 'builtin' | 'custom' | string;
    customActive: boolean;
    systemTrustedIssuerCount: number;
    customCertificateCount: number;
    customCertificates: TrustedCertEntry[];
    generation: number;
    lastError: string;
}

export interface PolicyCodeEntry {
    code: number;
    label: string;
    labels?: Record<string, string>;
}

export interface ActivePolicyPackInfo {
    packId: string;
    version: string;
    agencyName: string;
    fileName: string;
    sha256: string;
    codes: PolicyCodeEntry[];
    operatorChecklist: string[];
    activatedAt: string;
}

export interface PolicyPacksExtensionStatus {
    activeSource: 'builtin' | 'custom' | string;
    customActive: boolean;
    builtinSummary: string;
    baseConfiguredCount: number;
    effectiveCustomCodes: Array<{ code: number; label: string }>;
    activePack: ActivePolicyPackInfo | null;
    lastError: string;
}

export interface EmlExtensionStatus {
    loaded: boolean;
    customActive: boolean;
    activeSource: string;
    fileName: string;
    sha256: string;
    archiveSha256?: string;
    verificationMode?: 'ed25519-signed' | 'sha256-allowlist' | 'jar-signed' | 'audit-only' | string;
    allowlistEnforced?: boolean;
    ed25519Enforced?: boolean;
    trustedCertPinned?: boolean;
    unsignedJarsDisabled?: boolean;
    versionId: string;
    collimatedModelId: string;
    uncollimatedModelId: string;
    loadedAt: string;
    lastError: string;
}

export interface DiagnosticsExtensionStatus {
    activeSource: 'builtin' | 'custom' | string;
    customActive: boolean;
    packageKind: 'builtin' | 'json-pack' | 'spi-jar' | 'hybrid-zip' | string;
    fileName: string;
    sha256: string;
    packId: string;
    packVersion: string;
    displayName: string;
    description: string;
    builtinRuleCount: number;
    customRuleCount: number;
    totalRuleCount: number;
    disabledRuleCount: number;
    disabledRuleIds: string[];
    parameterOverrideCount: number;
    overriddenRuleIds: string[];
    customRuleIds: string[];
    builtinAdvisorCount: number;
    customAdvisorCount: number;
    totalAdvisorCount: number;
    customAdvisorIds: string[];
    loadedAt: string | null;
    lastError: string;
}

export interface DiagnosticsRuleParamCatalogItem {
    name: string;
    type: 'DOUBLE' | 'INT' | 'BOOLEAN';
    defaultValue: number | boolean;
    effectiveValue: number | boolean;
    minValue: number | null;
    maxValue: number | null;
    unit: string;
    description: string;
}

export interface DiagnosticsRuleCatalogItem {
    ruleId: string;
    targetDtc: string;
    displayName: string;
    description: string;
    source: 'builtin' | 'extension';
    enabled: boolean;
    parameters: DiagnosticsRuleParamCatalogItem[];
}

export interface DiagnosticsExportPack {
    schema: string;
    version: number;
    packId: string;
    packVersion: string;
    displayName: string;
    description: string;
    usageNote?: string;
    disabledRuleIds: string[];
    ruleParameterOverrides: Record<string, Record<string, number>>;
    activeRuleCatalog: DiagnosticsRuleCatalogItem[];
}

export interface DiagnosticsDeltaPackPayload {
    schema: string;
    version: number;
    packId: string;
    packVersion: string;
    displayName: string;
    description: string;
    disabledRuleIds: string[];
    ruleParameterOverrides: Record<string, Record<string, number>>;
}

export interface DiagnosticsRuleParamValidationResult {
    valid: boolean;
    numericValue?: number;
    errorCode?: 'required' | 'notNumber' | 'notInteger' | 'belowMin' | 'aboveMax';
    min?: number;
    max?: number;
}

export interface RuntimeExtensionsFullStatus {
    ocr: OcrExtensionStatus;
    maps: OfflineMapsAdminStatus;
    spectroscopy: SpectroscopyExtensionStatus;
    trustedCerts: TrustedCertsExtensionStatus;
    policyPacks: PolicyPacksExtensionStatus;
    eml: EmlExtensionStatus;
    uff?: CargoUffAdminStatus;
    diagnostics?: DiagnosticsExtensionStatus;
    sop?: SopExtensionStatus;
}

const EXTENSIONS_BASES = ['/sensorhub/oscar/extensions', '/oscar/extensions'];

async function requestExtensionsEndpoint(subpath: string, init?: RequestInit): Promise<Response> {
    let lastResponse: Response | null = null;
    for (const base of EXTENSIONS_BASES) {
        const res = await fetch(`${base}${subpath}`, {
            credentials: 'include',
            ...init,
        });
        if (res.status !== 404) {
            return res;
        }
        lastResponse = res;
    }
    return lastResponse as Response;
}

async function parseJsonOrThrow<T>(res: Response, fallbackMsg: string): Promise<T> {
    let data: any = null;
    try {
        data = await res.json();
    } catch {
        // non-json error fallback
    }
    if (!res.ok) {
        throw new Error(data?.error || `${fallbackMsg} (HTTP ${res.status})`);
    }
    return data as T;
}

export async function fetchRuntimeExtensionsStatus(): Promise<RuntimeExtensionsFullStatus> {
    const res = await requestExtensionsEndpoint('/status', {
        method: 'GET',
        cache: 'no-store',
    });
    return parseJsonOrThrow<RuntimeExtensionsFullStatus>(res, 'Unable to load runtime extensions status');
}

export async function fetchActiveOfflineMapInfo(): Promise<ActiveOfflineMapInfo> {
    try {
        const res = await requestExtensionsEndpoint('/maps/active', {
            method: 'GET',
            cache: 'no-store',
        });
        if (!res.ok) {
            return { active: false };
        }
        const data = await res.json();
        return data && typeof data.active === 'boolean' ? (data as ActiveOfflineMapInfo) : { active: false };
    } catch {
        return { active: false };
    }
}

export async function submitRuntimeExtensionAction(
    domain: ExtensionDomain,
    payload: Record<string, unknown>
): Promise<RuntimeExtensionsFullStatus> {
    const res = await requestExtensionsEndpoint(`/${domain}/action`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'OSCAR-Viewer',
        },
        body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<RuntimeExtensionsFullStatus>(res, `Runtime extension action failed on ${domain}`);
}

export function uploadRuntimeExtensionWithProgress(
    domain: ExtensionDomain,
    file: File,
    extraParams?: Record<string, string>,
    onProgress?: (percent: number | null) => void
): Promise<RuntimeExtensionsFullStatus> {
    return new Promise((resolve, reject) => {
        const fileNameParam = domain === 'diagnostics' ? { fileName: file.name } : { filename: file.name };
        const params = new URLSearchParams({ ...fileNameParam, ...(extraParams ?? {}) });
        const url = `${EXTENSIONS_BASES[0]}/${domain}/upload?${params.toString()}`;

        const xhr = new XMLHttpRequest();
        xhr.open('POST', url, true);
        xhr.withCredentials = true;
        xhr.setRequestHeader('Content-Type', 'application/octet-stream');
        xhr.setRequestHeader('X-Requested-With', 'OSCAR-Viewer');
        xhr.setRequestHeader('X-File-Name', file.name);

        if (xhr.upload && onProgress) {
            xhr.upload.onprogress = (evt: ProgressEvent) => {
                if (evt.lengthComputable && evt.total > 0) {
                    onProgress(Math.min(100, Math.round((evt.loaded / evt.total) * 100)));
                } else {
                    onProgress(null);
                }
            };
        }

        xhr.onload = () => {
            let parsed: any = null;
            try {
                parsed = JSON.parse(xhr.responseText || '{}');
            } catch {
                // ignore parse error
            }
            if (xhr.status >= 200 && xhr.status < 300 && parsed) {
                resolve(parsed as RuntimeExtensionsFullStatus);
            } else {
                reject(new Error(parsed?.error || `Upload failed (HTTP ${xhr.status})`));
            }
        };

        xhr.onerror = () => {
            reject(new Error('Network error while uploading runtime extension package'));
        };

        xhr.send(file);
    });
}

export async function downloadExtensionArtifact(subpath: string, fallbackFileName: string): Promise<void> {
    const res = await requestExtensionsEndpoint(subpath, {
        method: 'GET',
        cache: 'no-store',
    });
    if (!res.ok) {
        let errText = '';
        try {
            const data = await res.json();
            errText = data?.error || '';
        } catch {
            // ignore
        }
        throw new Error(errText || `Download failed (HTTP ${res.status})`);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    try {
        const a = document.createElement('a');
        a.href = url;
        a.download = fallbackFileName;
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    } finally {
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
}

export function toBooleanRuleParam(value: number | boolean | string | undefined): boolean {
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    if (typeof value === 'string') {
        const lower = value.trim().toLowerCase();
        return lower === 'true' || lower === '1';
    }
    return false;
}

export function validateDiagnosticsRuleParam(
    param: DiagnosticsRuleParamCatalogItem,
    rawValue: string | boolean
): DiagnosticsRuleParamValidationResult {
    if (param.type === 'BOOLEAN') {
        const boolVal = typeof rawValue === 'boolean' ? rawValue : toBooleanRuleParam(rawValue);
        return { valid: true, numericValue: boolVal ? 1 : 0 };
    }
    const text = typeof rawValue === 'string' ? rawValue.trim() : String(rawValue ?? '').trim();
    if (!text) {
        return { valid: false, errorCode: 'required' };
    }
    const num = Number(text);
    if (!Number.isFinite(num)) {
        return { valid: false, errorCode: 'notNumber' };
    }
    if (param.type === 'INT' && !Number.isInteger(num)) {
        return { valid: false, errorCode: 'notInteger' };
    }
    if (param.minValue !== null && typeof param.minValue === 'number' && num < param.minValue) {
        return { valid: false, errorCode: 'belowMin', min: param.minValue };
    }
    if (param.maxValue !== null && typeof param.maxValue === 'number' && num > param.maxValue) {
        return { valid: false, errorCode: 'aboveMax', max: param.maxValue };
    }
    return { valid: true, numericValue: num };
}

export function isDiagnosticsRuleParamModified(
    param: DiagnosticsRuleParamCatalogItem,
    rawValue: string | boolean
): boolean {
    if (param.type === 'BOOLEAN') {
        return toBooleanRuleParam(rawValue) !== toBooleanRuleParam(param.defaultValue);
    }
    const checked = validateDiagnosticsRuleParam(param, rawValue);
    if (!checked.valid || typeof checked.numericValue !== 'number') {
        return true;
    }
    const defaultNum = Number(param.defaultValue);
    if (!Number.isFinite(defaultNum)) {
        return true;
    }
    if (param.type === 'INT') {
        return Math.round(checked.numericValue) !== Math.round(defaultNum);
    }
    return Math.abs(checked.numericValue - defaultNum) > 1e-9;
}

/**
 * Constructs a minimal, upgrade-safe delta-only `org.oscar.diagnostics-pack` v1 JSON payload.
 * Contains ONLY disabled rule IDs and parameters whose values differ from built-in defaults,
 * omitting unmodified defaults and omitting `activeRuleCatalog`.
 */
export function buildDiagnosticsDeltaPack(
    meta: Partial<Pick<DiagnosticsExportPack, 'packId' | 'packVersion' | 'displayName' | 'description'>>,
    catalog: DiagnosticsRuleCatalogItem[],
    draftEnabled: Record<string, boolean>,
    draftParams: Record<string, Record<string, string | boolean>>
): DiagnosticsDeltaPackPayload {
    const disabledRuleIds: string[] = [];
    const ruleParameterOverrides: Record<string, Record<string, number>> = {};

    for (const rule of catalog) {
        const enabled = draftEnabled[rule.ruleId] ?? rule.enabled;
        if (!enabled) {
            disabledRuleIds.push(rule.ruleId);
        }

        const ruleDraft = draftParams[rule.ruleId] ?? {};
        const overridesForRule: Record<string, number> = {};
        for (const param of rule.parameters ?? []) {
            const rawVal =
                Object.prototype.hasOwnProperty.call(ruleDraft, param.name)
                    ? ruleDraft[param.name]
                    : param.type === 'BOOLEAN'
                        ? toBooleanRuleParam(param.effectiveValue)
                        : String(param.effectiveValue);

            if (!isDiagnosticsRuleParamModified(param, rawVal)) {
                continue;
            }
            const checked = validateDiagnosticsRuleParam(param, rawVal);
            if (checked.valid && typeof checked.numericValue === 'number') {
                overridesForRule[param.name] =
                    param.type === 'INT' ? Math.round(checked.numericValue) : checked.numericValue;
            }
        }

        if (Object.keys(overridesForRule).length > 0) {
            ruleParameterOverrides[rule.ruleId] = overridesForRule;
        }
    }

    return {
        schema: 'org.oscar.diagnostics-pack',
        version: 1,
        packId: meta.packId?.trim() || 'oscar-site-diagnostics-pack',
        packVersion: meta.packVersion?.trim() || '1.0.0',
        displayName: meta.displayName?.trim() || 'OSCAR Site Predictive Maintenance Pack',
        description:
            meta.description?.trim()
            || 'Site-tuned predictive maintenance threshold overrides and disabled rules.',
        disabledRuleIds,
        ruleParameterOverrides,
    };
}

export async function fetchDiagnosticsExportPack(
    options?: { signal?: AbortSignal }
): Promise<DiagnosticsExportPack> {
    const res = await requestExtensionsEndpoint('/diagnostics/export', {
        method: 'GET',
        cache: 'no-store',
        signal: options?.signal,
    });
    const parsed = await parseJsonOrThrow<Partial<DiagnosticsExportPack>>(
        res,
        'Unable to load active predictive maintenance rule catalog'
    );
    return {
        schema: typeof parsed.schema === 'string' ? parsed.schema : 'org.oscar.diagnostics-pack',
        version: typeof parsed.version === 'number' ? parsed.version : 1,
        packId: typeof parsed.packId === 'string' ? parsed.packId : 'oscar-site-diagnostics-pack',
        packVersion: typeof parsed.packVersion === 'string' ? parsed.packVersion : '1.0.0',
        displayName: typeof parsed.displayName === 'string' ? parsed.displayName : 'OSCAR Site Predictive Maintenance Pack',
        description: typeof parsed.description === 'string' ? parsed.description : '',
        usageNote: typeof parsed.usageNote === 'string' ? parsed.usageNote : undefined,
        disabledRuleIds: Array.isArray(parsed.disabledRuleIds) ? parsed.disabledRuleIds : [],
        ruleParameterOverrides:
            parsed.ruleParameterOverrides && typeof parsed.ruleParameterOverrides === 'object'
                ? parsed.ruleParameterOverrides
                : {},
        activeRuleCatalog: Array.isArray(parsed.activeRuleCatalog) ? parsed.activeRuleCatalog : [],
    };
}

export async function uploadDiagnosticsRulePackJson(
    pack: DiagnosticsDeltaPackPayload,
    fileName = 'oscar-site-diagnostics-pack.json'
): Promise<RuntimeExtensionsFullStatus> {
    const params = new URLSearchParams({ fileName });
    const res = await requestExtensionsEndpoint(`/diagnostics/upload?${params.toString()}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'OSCAR-Viewer',
            'X-File-Name': fileName,
        },
        body: JSON.stringify(pack, null, 2),
    });
    return parseJsonOrThrow<RuntimeExtensionsFullStatus>(
        res,
        'Unable to save predictive maintenance rule pack'
    );
}

export const OSCAR_SOP_UPDATED_EVENT = 'oscar:sop-pack-updated';

function triggerJsonFileDownload(payload: unknown, fileName: string): void {
    if (typeof document === 'undefined') return;
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    try {
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    } finally {
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
}

function notifySopUpdated(): void {
    if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(OSCAR_SOP_UPDATED_EVENT));
    }
}

/**
 * Fetches the active Organization SOP Pack from `/sensorhub/oscar/extensions/sop`.
 * Gracefully falls back to OSCAR's shipped standardized default SOP when running
 * against an older backend that returns HTTP 404.
 */
export async function fetchActiveSop(
    options?: { signal?: AbortSignal }
): Promise<ActiveSopResponse> {
    try {
        const res = await requestExtensionsEndpoint('/sop', {
            method: 'GET',
            cache: 'no-store',
            signal: options?.signal,
        });
        if (!res || res.status === 404) {
            return {
                activeSource: 'builtin',
                customActive: false,
                backendSupported: false,
                pack: getDefaultSopPack(),
            };
        }
        if (!res.ok) {
            return {
                activeSource: 'builtin',
                customActive: false,
                backendSupported: true,
                lastError: `HTTP ${res.status}`,
                pack: getDefaultSopPack(),
            };
        }
        const parsed = await res.json();
        return normalizeActiveSopResponse(parsed, true);
    } catch (err: any) {
        if (err?.name === 'AbortError') {
            throw err;
        }
        return {
            activeSource: 'builtin',
            customActive: false,
            backendSupported: false,
            pack: getDefaultSopPack(),
        };
    }
}

/**
 * Validates and uploads a custom Organization SOP (.json) to `/sensorhub/oscar/extensions/sop`.
 */
export async function uploadSopPack(file: File): Promise<ActiveSopResponse> {
    const rawText = await file.text();
    let parsedJson: unknown;
    try {
        parsedJson = JSON.parse(rawText);
    } catch {
        throw new Error('Selected Organization SOP file is not valid JSON.');
    }
    const validation = validateSopPackCandidate(parsedJson);
    if ('error' in validation) {
        throw new Error(validation.error);
    }

    const params = new URLSearchParams({ fileName: file.name });
    let res = await requestExtensionsEndpoint(`/sop?${params.toString()}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'OSCAR-Viewer',
            'X-File-Name': file.name,
        },
        body: rawText,
    });
    if (res && res.status === 405) {
        res = await requestExtensionsEndpoint(`/sop/upload?${params.toString()}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'OSCAR-Viewer',
                'X-File-Name': file.name,
            },
            body: rawText,
        });
    }
    if (!res || res.status === 404) {
        throw new Error(
            'This OSCAR server release does not yet support uploading custom Organization SOP packs (/sensorhub/oscar/extensions/sop returned 404). Upgrade OSCAR to publish site-wide SOP overrides.'
        );
    }
    const body = await parseJsonOrThrow<Record<string, unknown>>(
        res,
        'Unable to upload Organization SOP pack'
    );
    notifySopUpdated();
    if (body && (body.pack || body.scenarios || body.organizationName)) {
        return normalizeActiveSopResponse(body, true);
    }
    return fetchActiveSop();
}

/**
 * Validates and persists a structured Organization SOP document directly as JSON
 * via `POST /sensorhub/oscar/extensions/sop?fileName=...` (used by the point-and-click
 * Site Training Flow customizer in `/extensions?tab=sop`).
 */
export async function saveSopPackDocument(
    pack: OrganizationSopPack,
    fileName = 'organization-sop.json'
): Promise<ActiveSopResponse> {
    const validation = validateSopPackCandidate(pack);
    if ('error' in validation) {
        throw new Error(validation.error);
    }
    const cleanFileName = fileName.trim().toLowerCase().endsWith('.json')
        ? fileName.trim()
        : 'organization-sop.json';
    const serialized = JSON.stringify(validation.pack, null, 2);

    const params = new URLSearchParams({ fileName: cleanFileName });
    let res = await requestExtensionsEndpoint(`/sop?${params.toString()}`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'OSCAR-Viewer',
            'X-File-Name': cleanFileName,
        },
        body: serialized,
    });
    if (res && res.status === 405) {
        res = await requestExtensionsEndpoint(`/sop/upload?${params.toString()}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'OSCAR-Viewer',
                'X-File-Name': cleanFileName,
            },
            body: serialized,
        });
    }
    if (!res || res.status === 404) {
        throw new Error(
            'This OSCAR server release does not yet support saving custom Organization SOP packs (/sensorhub/oscar/extensions/sop returned 404). Upgrade OSCAR to publish site-wide SOP and Training Flow overrides.'
        );
    }
    const body = await parseJsonOrThrow<Record<string, unknown>>(
        res,
        'Unable to save Organization SOP pack'
    );
    notifySopUpdated();
    if (body && (body.pack || body.scenarios || body.organizationName)) {
        return normalizeActiveSopResponse(body, true);
    }
    return fetchActiveSop();
}

/**
 * Resets the active Organization SOP back to OSCAR's shipped standardized default.
 */
export async function resetSopPack(): Promise<ActiveSopResponse> {
    let res = await requestExtensionsEndpoint('/sop', {
        method: 'DELETE',
        headers: {
            'X-Requested-With': 'OSCAR-Viewer',
        },
    });
    if (res && res.status === 405) {
        res = await requestExtensionsEndpoint('/sop/action', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'OSCAR-Viewer',
            },
            body: JSON.stringify({ action: 'reset' }),
        });
    }
    if (!res || res.status === 404) {
        return {
            activeSource: 'builtin',
            customActive: false,
            backendSupported: false,
            pack: getDefaultSopPack(),
        };
    }
    const body = await parseJsonOrThrow<Record<string, unknown>>(
        res,
        'Unable to reset Organization SOP pack'
    );
    notifySopUpdated();
    if (body && (body.pack || body.scenarios || body.organizationName)) {
        return normalizeActiveSopResponse(body, true);
    }
    return fetchActiveSop();
}

/**
 * Downloads the starter Organization SOP template (`oscar-sop-pack-template.json`)
 * from `/sensorhub/oscar/extensions/sop/template`, with graceful client-side fallback on 404.
 */
export async function downloadSopTemplate(
    fallbackFileName = 'oscar-sop-pack-template.json'
): Promise<void> {
    try {
        const res = await requestExtensionsEndpoint('/sop/template', {
            method: 'GET',
            cache: 'no-store',
        });
        if (res && res.ok) {
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            try {
                const a = document.createElement('a');
                a.href = url;
                a.download = fallbackFileName;
                a.rel = 'noopener noreferrer';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
            } finally {
                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
            }
            return;
        }
    } catch {
        // Fall through to shipped starter template download
    }
    triggerJsonFileDownload(buildSopStarterTemplatePack(), fallbackFileName);
}

export function exportActiveSopJson(
    pack: OrganizationSopPack,
    fileName = 'oscar-active-sop-pack.json'
): void {
    triggerJsonFileDownload(pack, fileName);
}
