/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

export type AdminApiErrorCode =
    | 'UNAUTHORIZED'
    | 'FORBIDDEN'
    | 'NOT_FOUND'
    | 'BAD_REQUEST'
    | 'CONFLICT'
    | 'PAYLOAD_TOO_LARGE'
    | 'UNAVAILABLE'
    | 'UNKNOWN';

export class AdminApiError extends Error {
    public readonly status: number;
    public readonly code: AdminApiErrorCode;

    constructor(message: string, status: number, code: AdminApiErrorCode) {
        super(message);
        this.name = 'AdminApiError';
        this.status = status;
        this.code = code;
    }
}

export interface AdminSubsystemSummary {
    memberKey: string;
    id: string;
    name: string;
    moduleClass: string;
    state: string;
    started: boolean;
    lastError: string | null;
    connected?: boolean | null;
    statusMessage?: string | null;
}

export type AdminCautionTier = 'infrastructure' | 'service' | 'none';

export interface AdminModuleSummary {
    id: string;
    name: string;
    moduleClass: string;
    configClass: string;
    category: string;
    state: string;
    started: boolean;
    initialized: boolean;
    autoStart: boolean;
    lastError: string | null;
    statusMessage?: string | null;
    hasReadme: boolean;
    isProtectedSecurityModule: boolean;
    isProtectedCoreModule: boolean;
    canStop: boolean;
    canDelete: boolean;
    cautionTier?: AdminCautionTier;
    lockedFields?: string[];
    localizedTypeName: string;
    localizedDescription: string;
    subsystems?: AdminSubsystemSummary[];
    subsystemsCount?: number;
}

export interface AdminModulesListResponse {
    lang: string;
    dir: 'ltr' | 'rtl';
    totalCount: number;
    runningCount: number;
    errorCount: number;
    countsByCategory: Record<string, number>;
    modules: AdminModuleSummary[];
}

export interface AdminSchemaOption {
    value: string;
    label: string;
}

export interface AdminSchemaSubtype {
    className: string;
    label: string;
    fields: AdminSchemaField[];
    defaultConfig?: Record<string, unknown>;
}

export interface AdminSchemaField {
    name: string;
    label: string;
    description: string;
    type:
        | 'string'
        | 'textarea'
        | 'password'
        | 'boolean'
        | 'integer'
        | 'number'
        | 'enum'
        | 'object'
        | 'array'
        | 'map'
        | 'moduleId'
        | 'module_id';
    required?: boolean;
    secret?: boolean;
    readOnly?: boolean;
    javaType?: string;
    min?: number;
    max?: number;
    minLength?: number;
    maxLength?: number;
    pattern?: string;
    valueType?: string;
    options?: AdminSchemaOption[];
    fields?: AdminSchemaField[];
    polymorphicTypes?: AdminSchemaSubtype[];
    subtypes?: AdminSchemaSubtype[];
    itemType?: string;
    itemFields?: AdminSchemaField[];
    itemSubtypes?: AdminSchemaSubtype[];
}

export interface AdminModuleSchema {
    className: string;
    title: string;
    description: string;
    lang: string;
    dir: 'ltr' | 'rtl';
    readOnly: boolean;
    managedInUsersConsole: boolean;
    fields: AdminSchemaField[];
}

export interface AdminSecretMetadata {
    hasSecret: boolean;
}

export type AdminSanitizedConfig = Record<string, unknown> & {
    __secrets?: Record<string, AdminSecretMetadata>;
    __clearSecrets?: string[];
};

export interface AdminModuleDetail extends AdminModuleSummary {
    readOnly: boolean;
    managedInUsersConsole: boolean;
    config: AdminSanitizedConfig;
    schema: AdminModuleSchema;
    emlStatus?: Record<string, unknown>;
}

export interface AdminModuleTypeItem {
    moduleClass: string;
    configClass: string;
    name: string;
    description: string;
    version: string;
    provider: string;
    category: string;
    hasReadme: boolean;
}

export interface AdminModuleTypesResponse {
    lang: string;
    dir: 'ltr' | 'rtl';
    count: number;
    types: AdminModuleTypeItem[];
}

export interface AdminModuleReadmeResponse {
    moduleId: string;
    moduleName: string;
    configClass: string;
    available: boolean;
    markdown: string;
    lang: string;
    dir: 'ltr' | 'rtl';
}

export interface AdminLaneCameraSummary {
    index: number;
    type: string;
    configClass: string;
    remoteHost: string;
    streamPath: string;
    lowBitrateStreamPath: string;
    bufferSize: number;
    username: string;
    hasPassword: boolean;
    moduleId?: string;
    moduleName?: string;
    state?: string;
    mediaMtxRelayPath?: string | null;
    liveCodec?: string | null;
    liveResolution?: string | null;
    liveFps?: number | null;
    sanitizedStreamUrl?: string;
    authConfigured?: boolean;
    connected?: boolean;
    lastError?: string | null;
    statusMessage?: string | null;
}

export interface AdminLaneWebRelaySummary {
    enabled: boolean;
    mode: string;
    primaryHost: string;
    primaryPort: number;
    ancillaryEnabled: boolean;
    ancillaryHost: string;
    ancillaryPort: number;
    hasPassword: boolean;
    alarmPulseSeconds: number;
    suppressExtendedOccupancyGamma: boolean;
    soundOnNeutronAlarm: boolean;
    primaryReachable?: boolean;
    primaryLatencyMs?: number | null;
    manualLatchActive?: boolean;
    lastActionSummary?: string;
}

export interface AdminLaneSummary extends AdminModuleSummary {
    uniqueID: string;
    operationalViewKeys: string[];
    extendedOccupancyThresholdMinutes: number;
    autoDelete: boolean;
    location: { lat: number; lon: number; alt: number } | null;
    rpm: {
        type: string;
        configClass: string;
        remoteHost: string;
        remotePort: number | null;
        emlEnabled?: boolean;
        isCollimated?: boolean;
        laneWidth?: number;
        addressFrom?: number;
        addressTo?: number;
        moduleId?: string;
        state?: string;
        started?: boolean;
        connected?: boolean;
        lastError?: string | null;
        statusMessage?: string | null;
        recovering?: boolean;
    };
    cameras: AdminLaneCameraSummary[];
    ocrConfig: Record<string, unknown> | null;
    webRelay: AdminLaneWebRelaySummary;
    config: AdminSanitizedConfig;
}

export interface AdminLanesListResponse {
    lang: string;
    dir: 'ltr' | 'rtl';
    count: number;
    operationalViews: string[];
    lanes: AdminLaneSummary[];
}

export interface AdminMobileDetectorSummary extends AdminModuleSummary {
    uniqueID: string;
    operationalViewKeys: string[];
    detector: {
        type: string;
        configClass: string;
        remoteHost: string;
        remotePort: number | null;
        /** OSCAR-MIKE phones only: the lane id to enter in the app. */
        laneKey?: string;
        /** OSCAR-MIKE phones only: where the phone uploads, under the node root. */
        uploadPath?: string;
        /** OSCAR-MIKE phones only: true when explicit local allowedUsers are configured. */
        hasAllowedUsers?: boolean;
        /** OSCAR-MIKE phones only: number of active enabled lane-bound oscar_mob_* tokens. */
        activeTokenCount?: number;
        /** OSCAR-MIKE phones only: true when uploads are authorized via token or allowedUsers. */
        paired?: boolean;
        moduleId?: string;
        state?: string;
        started?: boolean;
        connected?: boolean;
        lastError?: string | null;
        statusMessage?: string | null;
        recovering?: boolean;
    };
    config: AdminSanitizedConfig;
}

export interface AdminMobileDetectorsListResponse {
    lang: string;
    dir: 'ltr' | 'rtl';
    count: number;
    mobileDetectors: AdminMobileDetectorSummary[];
}

export interface SpreadsheetPreviewLane {
    name: string;
    uniqueID: string;
    operationalViewKeys: string[];
    rpmType: string;
    rpmHost: string;
    cameraCount: number;
}

export interface SpreadsheetRetentionChange {
    field: string;
    current: unknown;
    proposed: unknown;
}

export interface SpreadsheetPreviewResponse {
    valid: boolean;
    totalRows: number;
    newLaneCount: number;
    skippedLaneCount: number;
    newLanes: SpreadsheetPreviewLane[];
    skippedLanes: SpreadsheetPreviewLane[];
    retentionChanges: SpreadsheetRetentionChange[];
    ok?: boolean;
    storedFilename?: string;
    importedCount?: number;
}

export interface SiteDiagramLanePin {
    laneId: string;
    name: string;
    uniqueID: string;
    lat: number | null;
    lon: number | null;
    alt: number | null;
}

export interface SiteDiagramStateResponse {
    siteDiagramPath: string;
    imageUrl: string;
    hasValidBounds: boolean;
    lowerLeftBound: { lat: number; lon: number } | null;
    upperRightBound: { lat: number; lon: number } | null;
    lanePins: SiteDiagramLanePin[];
}

export interface SiteReferenceDocument {
    schemaVersion: number;
    generatedAt: string;
    lang: string;
    dir: 'ltr' | 'rtl';
    collectionMode: string;
    level1Overview: {
        siteName: string;
        nodeId: string;
        deploymentName: string;
        oscarVersion: string;
        deploymentMode: string;
        deploymentModeDetail: string;
        assetCounts: {
            lanes: number;
            operationalViews: number;
            rpms: number;
            cameras: number;
            webRelaysEnabled: number;
            webRelaysTotal: number;
            ocrEnabledLanes: number;
            mobileDetectors: number;
            cargoUffShares: number;
            genericModules: number;
            totalModules: number;
            accountsTotal: number;
            accountsByRole: Record<string, number>;
        };
        healthPosture: {
            overallStatus: string;
            modulesRunning: number;
            modulesWithErrors: number;
            hostStatus: string;
            storageStatus: string;
            upsStatus: string;
            tlsStatus: string;
            tlsDaysRemaining: number | null;
            backupStatus: string;
        };
        topologySvg: string;
    };
    level2OperationalViews: Array<{
        viewKey: string;
        laneCount: number;
        rpmCount: number;
        cameraCount: number;
        webRelayEnabledCount: number;
        ocrEnabledCount: number;
        onlineCount: number;
        faultCount: number;
        lanes: Array<{
            laneId: string;
            laneName: string;
            uniqueID: string;
            rpmType: string;
            rpmEndpoint: string;
            cameraCount: number;
            cameraSummary: string;
            webRelayEnabled: boolean;
            webRelayMode: string;
            webRelayReachable: boolean | null;
            ocrEnabled: boolean;
            emlEnabled: boolean;
            state: string;
            operationalHealth: string;
        }>;
    }>;
    level3DeviceInventory: {
        rpms: Array<{
            moduleId: string;
            laneId: string;
            laneName: string;
            operationalViews: string[];
            driver: string;
            model: string;
            host: string;
            port: number | null;
            protocol: string;
            emlEnabled: boolean;
            enabled: boolean;
            autoStart: boolean;
            state: string;
            liveStatus: string;
            lastError: string | null;
        }>;
        cameras: Array<{
            cameraId: string;
            cameraName: string;
            parentLaneId: string;
            parentLaneName: string;
            operationalViews: string[];
            driver: string;
            cameraType: string;
            host: string;
            port: number | null;
            sanitizedStreamUrl: string;
            lowBitrateStreamUrl: string;
            authConfigured: boolean;
            mediaMtxRelayPath: string | null;
            ocrAttached: boolean;
            liveCodec: string | null;
            liveResolution: string | null;
            liveFps: number | null;
            state: string;
            streamingHealth: string;
        }>;
        webRelays: Array<{
            laneId: string;
            laneName: string;
            operationalViews: string[];
            enabled: boolean;
            mode: string;
            primaryHost: string;
            primaryPort: number;
            ancillaryEnabled: boolean;
            ancillaryHost: string;
            ancillaryPort: number;
            channelMap: string;
            failSafeMode: string;
            authConfigured: boolean;
            primaryReachable: boolean | null;
            primaryLatencyMs: number | null;
            ancillaryReachable: boolean | null;
        }>;
        mobileAndSecondary: Array<{
            moduleId: string;
            name: string;
            category: string;
            driver: string;
            model: string;
            host: string;
            port: number | null;
            sanitizedEndpoint: string;
            gpsLocationEnabled: boolean;
            operationalViews: string[];
            state: string;
            lastError: string | null;
        }>;
        cargoUffShares: Array<{
            enabled: boolean;
            sourceType: string;
            protocol: string;
            sanitizedHost: string;
            sanitizedSharePath: string;
            subPath: string;
            authConfigured: boolean;
            correlationWindowMinutes: number;
            allowFuzzyOcrMatch: boolean;
            indexHealth: string;
            indexedFileCount: number | null;
        }>;
        genericSensorsAndModules: Array<{
            moduleId: string;
            name: string;
            category: string;
            moduleClass: string;
            configClass: string;
            enabled: boolean;
            autoStart: boolean;
            state: string;
            lastError: string | null;
            sanitizedEndpoints: string[];
        }>;
    };
    level4Infrastructure: {
        host: {
            osPrettyName: string;
            architecture: string;
            runtimeMode: string;
            cpuModel: string | null;
            cpuCores: number | null;
            memoryTotalBytes: number | null;
            shmBytes: number | null;
            hostHealthStatus: string;
            hostHealthFresh: boolean | null;
            containerImageTags: Record<string, string>;
        };
        storage: {
            databaseEngine: string;
            storageMode: string;
            hotRetentionDays: number | null;
            parquetPrimaryDelayMinutes: number | null;
            videoRetentionDays: number | null;
            frameRetentionEnabled: boolean | null;
            frameRetentionCount: number | null;
            secondaryFrameRetentionDays: number | null;
            storagePressureTriggerPct: number | null;
            storagePressureTargetPct: number | null;
            filesystems: Record<
                string,
                {
                    path: string;
                    exists: boolean;
                    totalBytes: number | null;
                    usableBytes: number | null;
                    usedPercent: number | null;
                }
            >;
            usbBackupStatus: string;
            usbBackupTargetLabel: string | null;
            usbBackupMode: string | null;
            upsStatus: string;
            upsModel: string | null;
            upsBatteryPct: number | null;
            tlsStatus: string;
            tlsDaysRemaining: number | null;
            tlsSelfSigned: boolean | null;
        };
        portBoundaryMatrix: Array<{
            service: string;
            port: number;
            protocol: string;
            direction: string;
            networkBoundary: string;
            purpose: string;
        }>;
        accounts: Array<{
            username: string;
            displayName: string;
            roles: string[];
            accountType: string;
        }>;
        accountsByRole: Record<string, number>;
        quickReference: {
            viewerUrl: string;
            adminUrl: string;
            healthUrl: string;
            usersUrl: string;
            cliStatusCommand: string;
            cliSiteReferenceCommand: string;
            cliSupportBundleCommand: string;
            cliBackupCommand: string;
        };
    };
    redactionVerification: {
        applied: boolean;
        totalRedactions: number;
        leakedSecretPatternsDetected: number;
        verifiedZeroSecrets: boolean;
    };
}

const ADMIN_API_BASES = ['/sensorhub/oscar/admin', '/oscar/admin'];

function classifyStatus(status: number): AdminApiErrorCode {
    if (status === 401) return 'UNAUTHORIZED';
    if (status === 403) return 'FORBIDDEN';
    if (status === 404) return 'NOT_FOUND';
    if (status === 409) return 'CONFLICT';
    if (status === 413) return 'PAYLOAD_TOO_LARGE';
    if (status === 400 || status === 422) return 'BAD_REQUEST';
    if (status === 502 || status === 503 || status === 504) return 'UNAVAILABLE';
    return 'UNKNOWN';
}

async function requestAdminEndpoint(subpath: string, init?: RequestInit): Promise<Response> {
    let lastResponse: Response | null = null;
    for (const base of ADMIN_API_BASES) {
        const headers = new Headers(init?.headers ?? {});
        if (!headers.has('X-Requested-With')) {
            headers.set('X-Requested-With', 'OSCAR-Viewer');
        }
        const resp = await fetch(`${base}${subpath}`, {
            credentials: 'same-origin',
            cache: 'no-store',
            ...init,
            headers,
        });
        if (resp.status !== 404) {
            return resp;
        }
        lastResponse = resp;
    }
    return lastResponse as Response;
}

async function parseJsonOrThrow<T>(resp: Response): Promise<T> {
    const text = await resp.text();
    let parsed: any = null;
    if (text.trim()) {
        try {
            parsed = JSON.parse(text);
        } catch {
            parsed = null;
        }
    }
    if (!resp.ok) {
        const msg =
            (parsed && typeof parsed.error === 'string' && parsed.error) ||
            text.trim() ||
            `HTTP ${resp.status}`;
        throw new AdminApiError(msg, resp.status, classifyStatus(resp.status));
    }
    return parsed as T;
}

function langQuery(lang?: string): string {
    return lang ? `?lang=${encodeURIComponent(lang)}` : '';
}

export async function fetchAdminModules(
    lang?: string,
    signal?: AbortSignal
): Promise<AdminModulesListResponse> {
    const resp = await requestAdminEndpoint(`/modules${langQuery(lang)}`, { method: 'GET', signal });
    return parseJsonOrThrow<AdminModulesListResponse>(resp);
}

export async function fetchAdminModuleDetail(
    moduleId: string,
    lang?: string,
    signal?: AbortSignal
): Promise<AdminModuleDetail> {
    const resp = await requestAdminEndpoint(
        `/modules/${encodeURIComponent(moduleId)}${langQuery(lang)}`,
        { method: 'GET', signal }
    );
    return parseJsonOrThrow<AdminModuleDetail>(resp);
}

export async function updateAdminModuleConfig(
    moduleId: string,
    config: AdminSanitizedConfig,
    applyAndRestart = true,
    lang?: string
): Promise<AdminModuleDetail> {
    const resp = await requestAdminEndpoint(
        `/modules/${encodeURIComponent(moduleId)}/config${langQuery(lang)}`,
        {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ config, applyAndRestart }),
        }
    );
    return parseJsonOrThrow<AdminModuleDetail>(resp);
}

export async function runAdminModuleLifecycle(
    moduleId: string,
    action: 'init' | 'start' | 'stop' | 'restart',
    lang?: string
): Promise<AdminModuleSummary> {
    const resp = await requestAdminEndpoint(
        `/modules/${encodeURIComponent(moduleId)}/${action}${langQuery(lang)}`,
        { method: 'POST' }
    );
    return parseJsonOrThrow<AdminModuleSummary>(resp);
}

export async function deleteAdminModule(
    moduleId: string
): Promise<{ ok: boolean; deletedId: string; deletedName: string }> {
    const resp = await requestAdminEndpoint(`/modules/${encodeURIComponent(moduleId)}`, {
        method: 'DELETE',
    });
    return parseJsonOrThrow(resp);
}

export async function fetchAdminModuleTypes(
    lang?: string,
    signal?: AbortSignal
): Promise<AdminModuleTypesResponse> {
    const resp = await requestAdminEndpoint(`/module-types${langQuery(lang)}`, {
        method: 'GET',
        signal,
    });
    return parseJsonOrThrow<AdminModuleTypesResponse>(resp);
}

export async function createAdminModule(
    payload: {
        moduleClass: string;
        name: string;
        autoStart?: boolean;
        config?: Record<string, unknown>;
    },
    lang?: string
): Promise<AdminModuleDetail> {
    const resp = await requestAdminEndpoint(`/modules${langQuery(lang)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<AdminModuleDetail>(resp);
}

export async function fetchAdminModuleReadme(
    moduleId: string,
    lang?: string,
    signal?: AbortSignal
): Promise<AdminModuleReadmeResponse> {
    const resp = await requestAdminEndpoint(
        `/modules/${encodeURIComponent(moduleId)}/readme${langQuery(lang)}`,
        { method: 'GET', signal }
    );
    return parseJsonOrThrow<AdminModuleReadmeResponse>(resp);
}

export async function fetchOscarServiceDetail(
    lang?: string,
    signal?: AbortSignal
): Promise<AdminModuleDetail> {
    const resp = await requestAdminEndpoint(`/service${langQuery(lang)}`, { method: 'GET', signal });
    return parseJsonOrThrow<AdminModuleDetail>(resp);
}

export async function updateOscarServiceConfig(
    config: AdminSanitizedConfig,
    applyAndRestart = true,
    lang?: string
): Promise<AdminModuleDetail> {
    const resp = await requestAdminEndpoint(`/service${langQuery(lang)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config, applyAndRestart }),
    });
    return parseJsonOrThrow<AdminModuleDetail>(resp);
}

export async function fetchAdminLanes(
    lang?: string,
    signal?: AbortSignal
): Promise<AdminLanesListResponse> {
    const resp = await requestAdminEndpoint(`/lanes${langQuery(lang)}`, { method: 'GET', signal });
    return parseJsonOrThrow<AdminLanesListResponse>(resp);
}

export async function createAdminLane(
    payload: { name: string; autoStart?: boolean; config?: Record<string, unknown> },
    lang?: string
): Promise<AdminLaneSummary> {
    const resp = await requestAdminEndpoint(`/lanes${langQuery(lang)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<AdminLaneSummary>(resp);
}

export async function updateAdminLane(
    laneId: string,
    config: AdminSanitizedConfig,
    applyAndRestart = true,
    lang?: string
): Promise<AdminLaneSummary> {
    const resp = await requestAdminEndpoint(`/lanes/${encodeURIComponent(laneId)}${langQuery(lang)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config, applyAndRestart }),
    });
    return parseJsonOrThrow<AdminLaneSummary>(resp);
}

export async function deleteAdminLane(
    laneId: string
): Promise<{ ok: boolean; deletedId: string; deletedName: string }> {
    const resp = await requestAdminEndpoint(`/lanes/${encodeURIComponent(laneId)}`, {
        method: 'DELETE',
    });
    return parseJsonOrThrow(resp);
}

export async function exportLanesSpreadsheetCsv(): Promise<{ blob: Blob; filename: string }> {
    const resp = await requestAdminEndpoint('/spreadsheet/export', { method: 'GET' });
    if (!resp.ok) {
        await parseJsonOrThrow(resp);
    }
    const blob = await resp.blob();
    return { blob, filename: 'oscar-lanes-config.csv' };
}

export async function previewLanesSpreadsheetCsv(csv: string): Promise<SpreadsheetPreviewResponse> {
    const resp = await requestAdminEndpoint('/spreadsheet/preview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ csv }),
    });
    return parseJsonOrThrow<SpreadsheetPreviewResponse>(resp);
}

export async function importLanesSpreadsheetCsv(
    filename: string,
    csv: string
): Promise<SpreadsheetPreviewResponse> {
    const resp = await requestAdminEndpoint(
        `/spreadsheet/import?filename=${encodeURIComponent(filename || 'config.csv')}`,
        {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ csv }),
        }
    );
    return parseJsonOrThrow<SpreadsheetPreviewResponse>(resp);
}

export async function fetchMobileDetectors(
    lang?: string,
    signal?: AbortSignal
): Promise<AdminMobileDetectorsListResponse> {
    const resp = await requestAdminEndpoint(`/mobile-detectors${langQuery(lang)}`, {
        method: 'GET',
        signal,
    });
    return parseJsonOrThrow<AdminMobileDetectorsListResponse>(resp);
}

export async function createMobileDetector(
    payload: { name: string; autoStart?: boolean; config?: Record<string, unknown> },
    lang?: string
): Promise<AdminMobileDetectorSummary> {
    const resp = await requestAdminEndpoint(`/mobile-detectors${langQuery(lang)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<AdminMobileDetectorSummary>(resp);
}

export async function updateMobileDetector(
    moduleId: string,
    config: AdminSanitizedConfig,
    applyAndRestart = true,
    lang?: string
): Promise<AdminMobileDetectorSummary> {
    const resp = await requestAdminEndpoint(
        `/mobile-detectors/${encodeURIComponent(moduleId)}${langQuery(lang)}`,
        {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ config, applyAndRestart }),
        }
    );
    return parseJsonOrThrow<AdminMobileDetectorSummary>(resp);
}

export async function deleteMobileDetector(
    moduleId: string
): Promise<{ ok: boolean; deletedId: string; deletedName: string }> {
    const resp = await requestAdminEndpoint(`/mobile-detectors/${encodeURIComponent(moduleId)}`, {
        method: 'DELETE',
    });
    return parseJsonOrThrow(resp);
}

export async function fetchSiteDiagramState(
    signal?: AbortSignal
): Promise<SiteDiagramStateResponse> {
    const resp = await requestAdminEndpoint('/site-diagram', { method: 'GET', signal });
    return parseJsonOrThrow<SiteDiagramStateResponse>(resp);
}

export async function updateSiteDiagramBounds(payload: {
    lowerLeftBound?: { lat: number; lon: number };
    upperRightBound?: { lat: number; lon: number };
    lanePins?: Array<{ laneId: string; lat: number; lon: number; alt?: number }>;
}): Promise<SiteDiagramStateResponse> {
    const resp = await requestAdminEndpoint('/site-diagram/bounds', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
    });
    return parseJsonOrThrow<SiteDiagramStateResponse>(resp);
}

export async function uploadSiteDiagramFile(
    file: File,
    bounds?: { lowerLat: number; lowerLon: number; upperLat: number; upperLon: number }
): Promise<SiteDiagramStateResponse> {
    const params = new URLSearchParams();
    params.set('filename', file.name || 'site-diagram.png');
    if (bounds) {
        params.set('lowerLat', String(bounds.lowerLat));
        params.set('lowerLon', String(bounds.lowerLon));
        params.set('upperLat', String(bounds.upperLat));
        params.set('upperLon', String(bounds.upperLon));
    }
    const resp = await requestAdminEndpoint(`/site-diagram/upload?${params.toString()}`, {
        method: 'POST',
        headers: { 'Content-Type': file.type || 'application/octet-stream' },
        body: file,
    });
    return parseJsonOrThrow<SiteDiagramStateResponse>(resp);
}

export async function fetchSiteReferenceJson(
    lang?: string,
    signal?: AbortSignal
): Promise<SiteReferenceDocument> {
    const q = new URLSearchParams({ format: 'json' });
    if (lang) q.set('lang', lang);
    const resp = await requestAdminEndpoint(`/site-reference?${q.toString()}`, {
        method: 'GET',
        signal,
    });
    return parseJsonOrThrow<SiteReferenceDocument>(resp);
}

export async function fetchSiteReferenceHtml(
    lang?: string,
    download = false,
    signal?: AbortSignal
): Promise<{ html: string; filename: string }> {
    const q = new URLSearchParams({ format: 'html', download: download ? 'true' : 'false' });
    if (lang) q.set('lang', lang);
    const resp = await requestAdminEndpoint(`/site-reference?${q.toString()}`, {
        method: 'GET',
        signal,
    });
    if (!resp.ok) {
        await parseJsonOrThrow(resp);
    }
    const html = await resp.text();
    const disp = resp.headers.get('Content-Disposition') ?? '';
    const match = disp.match(/filename="([^"]+)"/i);
    const filename = match?.[1] ?? `oscar-site-reference-${lang || 'en'}.html`;
    return { html, filename };
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    try {
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } finally {
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
}

export interface AdminAuditFieldChange {
    field: string;
    before: string;
    after: string;
}

export interface AdminAuditLogEntry {
    id: string;
    ts: string;
    actor: string;
    authMode: string;
    clientIp: string;
    category: string;
    action: string;
    targetType: string;
    targetId: string;
    targetName: string;
    outcome: 'success' | 'warning' | 'denied' | 'error' | string;
    httpStatus: number;
    changedFields: string[];
    changes: AdminAuditFieldChange[];
    summary: string;
}

export interface AdminAuditLogResponse {
    entries: AdminAuditLogEntry[];
    returned: number;
    totalMatched: number;
    totalScanned: number;
    activeFileBytes: number;
    totalDiskBytes: number;
    maxTotalBytes: number;
    rotatedFiles: number;
    maxRotatedFiles: number;
    appendOnly: boolean;
    truncated: boolean;
}

export interface AdminAuditLogQueryParams {
    limit?: number;
    offset?: number;
    category?: string;
    actor?: string;
    action?: string;
    q?: string;
}

export async function fetchAdminAuditLog(
    params: AdminAuditLogQueryParams = {},
    signal?: AbortSignal
): Promise<AdminAuditLogResponse> {
    const q = new URLSearchParams();
    if (params.limit) q.set('limit', String(params.limit));
    if (params.offset) q.set('offset', String(params.offset));
    if (params.category) q.set('category', params.category);
    if (params.actor) q.set('actor', params.actor);
    if (params.action) q.set('action', params.action);
    if (params.q) q.set('q', params.q);
    const qs = q.toString();
    const resp = await requestAdminEndpoint(`/audit-log${qs ? `?${qs}` : ''}`, {
        method: 'GET',
        signal,
    });
    return parseJsonOrThrow<AdminAuditLogResponse>(resp);
}

export async function downloadAdminAuditLog(
    format: 'json' | 'csv',
    params: AdminAuditLogQueryParams = {}
): Promise<string> {
    const q = new URLSearchParams();
    q.set('format', format);
    q.set('download', 'true');
    q.set('limit', String(params.limit ?? 500));
    if (params.category) q.set('category', params.category);
    if (params.actor) q.set('actor', params.actor);
    if (params.action) q.set('action', params.action);
    if (params.q) q.set('q', params.q);
    const resp = await requestAdminEndpoint(`/audit-log?${q.toString()}`, { method: 'GET' });
    if (!resp.ok) {
        await parseJsonOrThrow(resp);
    }
    const text = await resp.text();
    const disp = resp.headers.get('Content-Disposition') ?? '';
    const match = disp.match(/filename="([^"]+)"/i);
    const ts = new Date().toISOString().replace(/[:.]/g, '').slice(0, 15) + 'Z';
    const filename = match?.[1] ?? `oscar-settings-audit-${ts}.${format}`;
    const mime = format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json;charset=utf-8';
    triggerBlobDownload(new Blob([text], { type: mime }), filename);
    return filename;
}

export async function downloadSiteReference(
    format: 'html' | 'json',
    lang?: string
): Promise<string> {
    if (format === 'html') {
        const { html, filename } = await fetchSiteReferenceHtml(lang, true);
        triggerBlobDownload(new Blob([html], { type: 'text/html;charset=utf-8' }), filename);
        return filename;
    }
    const doc = await fetchSiteReferenceJson(lang);
    const ts = new Date().toISOString().replace(/[:.]/g, '').slice(0, 15) + 'Z';
    const filename = `oscar-site-reference-${doc.lang || lang || 'en'}-${ts}.json`;
    triggerBlobDownload(
        new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json;charset=utf-8' }),
        filename
    );
    return filename;
}
