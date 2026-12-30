/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

export type SandboxTrackId = "operator" | "supervisor" | "administrator" | "specialty";

export type SandboxScenarioId =
    | "clean_pass"
    | "gamma_alarm"
    | "medical_pass"
    | "neutron_alarm"
    | "gamma_neutron_alarm"
    | "norm_eml"
    | "extended_occupancy"
    | "fault_gamma_high"
    | "fault_tamper"
    | "clear_faults"
    | "stage_webrelay_demo"
    | "ups_on_battery"
    | "ups_low_battery"
    | "ups_restore"
    | "seed_health_demo"
    | "mystery_triage";

export interface SandboxLoopbackEndpoints {
    rapiscanHost: string;
    rapiscanPort1: number;
    rapiscanPort2: number;
    cameraType: string;
    cameraHost: string;
    cameraPath1: string;
    cameraPath2: string;
    rtspUrl1: string;
    rtspLive: boolean;
    containerId1: string;
    containerId2: string;
    plate1: string;
    webRelayHost?: string;
    webRelayPort1?: number;
    webRelayPort2?: number;
    rs350Host?: string;
    rs350Port?: number;
    localUffSamplePath: string;
}

export interface SandboxSampleInfo {
    fileName: string;
    label: string;
    usedIn: string;
}

export interface SandboxVerificationSnapshot {
    configuredLaneCount: number;
    onlineLaneCount: number;
    lanesWithCameraCount: number;
    lanesWithOcrCount: number;
    operationalViewCount: number;
    operationalViews?: string[];
    totalOccupancies: number;
    gammaAlarmCount: number;
    neutronAlarmCount: number;
    emlCode9999Count: number;
    extendedCode9998Count: number;
    activeFaultOrTamper: boolean;
    operatorAdjudicatedCount: number;
    adjudicatedWithEvidenceCount: number;
    adjudicatedWithVehicleIdCount: number;
    multiPassVehicleCount: number;
    generatedReportCount: number;
    offlineMapActive: boolean;
    policyPackActive: boolean;
    sopPackActive?: boolean;
    cargoUffEnabled: boolean;
    cargoUffIndexedCount: number;
    webRelayConfiguredCount?: number;
    webRelayOnlineCount?: number;
    mobileDetectorCount?: number;
    onlineMobileDetectorCount?: number;
    mobileDetectorConfigured?: boolean;
    practiceUserOrTokenCount?: number;
    upsConfigured?: boolean;
    upsDrillTriggered?: boolean;
    simulatedUpsState?: string;
    healthActiveIndicatorCount?: number;
    healthAcknowledgedCount?: number;
    mysteryDrillsCompletedCount?: number;
    mysteryDrillActive?: boolean;
}

export interface AcademyPoolStatus {
    ok?: boolean;
    status?: string;
    activeSessions?: number;
    maxSessions?: number;
    effectiveMaxSessions?: number;
    configuredMaxSessions?: number;
    limitingFactor?: string;
    capacityReason?: string;
    queueLength?: number;
    waitingCount?: number;
    draining?: boolean;
    drainReason?: string;
    drainDeadlineEpoch?: number;
    idleRemainingSeconds?: number;
    remainingSeconds?: number;
}

export interface MysteryTriageGradeResult {
    ok: boolean;
    drillId: string;
    revealedScenario: string;
    chosenCode: number;
    acceptedCodes: number[];
    codeMatch: boolean;
    secondaryInspectionRecommended: boolean;
    secondaryInspectionStatus: string;
    secondaryMatch: boolean;
    passed: boolean;
    sopOrganization: string;
    rationale: string;
    completedCount: number;
}

export interface SandboxPresenceParticipant {
    username: string;
    browserCount: number;
    activeTrack?: string | null;
}

export interface SandboxPresenceSnapshot {
    sessionMode: "shared" | "dedicated";
    activeBrowsers: number;
    activeUsers: number;
    participants: SandboxPresenceParticipant[];
    truncatedParticipants?: number;
    ttlSeconds: number;
}

export interface SandboxActiveStatus {
    sandboxMode: boolean;
    watermark?: string;
    activeTrack?: SandboxTrackId;
    stagingInProgress?: boolean;
    busyOccupancy?: boolean;
    stageStatusMessage?: string;
    startedEpochSeconds?: number;
    expiresEpochSeconds?: number;
    remainingSeconds?: number;
    ttlMinutes?: number;
    canExtend?: boolean;
    archiveEnabled?: boolean;
    academyMode?: boolean;
    sessionMode?: "shared" | "dedicated";
    academyOwner?: string | null;
    idleTtlMinutes?: number | null;
    academyControlBase?: string | null;
    presence?: SandboxPresenceSnapshot | null;
    loopbackEndpoints?: SandboxLoopbackEndpoints;
    samples?: SandboxSampleInfo[];
    verification?: SandboxVerificationSnapshot;
}

export interface AcademySessionActionResult {
    ok: boolean;
    redirectUrl: string;
    message?: string;
}

export interface SandboxHostStatus {
    agentActive: boolean;
    sandboxRunning: boolean;
    canStopOrReset?: boolean;
    httpsPort: number;
    ttlMinutes: number;
    expiresAt?: string;
    expiresEpochSeconds?: number;
    availableRamMib?: number;
    remoteDomain?: string;
    remoteSandboxUrl?: string;
    linuxStartCommand: string;
    linuxStopCommand: string;
    linuxEnableBridgeCommand: string;
    windowsStartCommand: string;
    windowsStopCommand: string;
    windowsEnableBridgeCommand: string;
    activeJob?: {
        requestId: string;
        action: string;
        state: string;
        startedAt?: string;
        message?: string;
    };
}

export interface SandboxLaunchTarget {
    url: string;
    isRemoteTunnel: boolean;
    badgeLabel: string;
}

export function resolveSandboxLaunchTarget(
    hostStatus?: Pick<SandboxHostStatus, "httpsPort" | "remoteDomain" | "remoteSandboxUrl"> | null,
    locationHostname?: string,
): SandboxLaunchTarget {
    const port = hostStatus?.httpsPort ?? 8444;
    const currentHost = (locationHostname || "").trim();
    const currentLower = currentHost.toLowerCase();
    const remoteDomain = (hostStatus?.remoteDomain || "").trim().toLowerCase();
    const remoteUrl = (hostStatus?.remoteSandboxUrl || "").trim();

    if (
        remoteDomain &&
        remoteUrl.startsWith("https://") &&
        currentLower &&
        (currentLower === remoteDomain || currentLower.endsWith(`.${remoteDomain}`))
    ) {
        try {
            const parsed = new URL(remoteUrl);
            const parsedHostLower = parsed.hostname.toLowerCase();
            const isWithinRemoteDomain =
                parsedHostLower === remoteDomain || parsedHostLower.endsWith(`.${remoteDomain}`);
            if (
                parsed.protocol === "https:" &&
                parsed.username === "" &&
                parsed.password === "" &&
                isWithinRemoteDomain
            ) {
                return {
                    url: parsed.origin,
                    isRemoteTunnel: true,
                    badgeLabel: parsed.host,
                };
            }
        } catch {
            // Fall through to direct port target if remoteSandboxUrl is malformed
        }
    }

    const fallbackHost = currentHost || "localhost";
    return {
        url: `https://${fallbackHost}:${port}`,
        isRemoteTunnel: false,
        badgeLabel: `:${port}`,
    };
}

export interface SandboxShutdownSummary {
    remainingMinutes: number | null;
    durationText: string;
    expiresTimeText: string | null;
}

export function computeSandboxShutdownSummary(params: {
    remainingSeconds?: number;
    expiresEpochSeconds?: number;
    expiresAt?: string;
    ttlMinutes?: number;
    nowMs?: number;
}): SandboxShutdownSummary {
    const now = params.nowMs ?? Date.now();
    let targetMs: number | null = null;
    if (typeof params.expiresEpochSeconds === "number" && params.expiresEpochSeconds > 0) {
        targetMs = params.expiresEpochSeconds * 1000;
    } else if (params.expiresAt) {
        const parsed = Date.parse(params.expiresAt);
        if (!Number.isNaN(parsed)) {
            targetMs = parsed;
        }
    }

    let remainingMin: number | null = null;
    if (typeof params.remainingSeconds === "number") {
        remainingMin = Math.max(1, Math.ceil(params.remainingSeconds / 60));
    } else if (targetMs !== null) {
        remainingMin = Math.max(1, Math.ceil((targetMs - now) / 60_000));
    }

    const fallbackMin = params.ttlMinutes ?? 120;
    const mins = remainingMin ?? fallbackMin;
    const hours = Math.floor(mins / 60);
    const rem = mins % 60;
    const durationText = hours > 0 ? (rem > 0 ? `${hours}h ${rem}m` : `${hours}h`) : `${mins}m`;

    let expiresTimeText: string | null = null;
    if (targetMs !== null) {
        try {
            expiresTimeText = new Date(targetMs).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
            });
        } catch {
            expiresTimeText = params.expiresAt ?? null;
        }
    }

    return {
        remainingMinutes: remainingMin,
        durationText,
        expiresTimeText,
    };
}

export interface CompletedLabSubmission {
    trackId: string;
    labId: string;
    canonicalId?: string;
    canonicalTitle?: string;
    title: string;
    status: "verified" | "completed";
}

export const SANDBOX_WATERMARK_TEXT = "TRAINING SANDBOX — NON-OPERATIONAL";

export const OSCAR_SANDBOX_TELEMETRY_EVENT = "oscar:sandbox-telemetry-mutated";
export const OSCAR_SANDBOX_EVENTS_EVENT = "oscar:sandbox-events-mutated";
export const OSCAR_SANDBOX_LANES_EVENT = "oscar:sandbox-lanes-changed";

export function dispatchSandboxRefreshEvents(opts: {
    telemetry?: boolean;
    events?: boolean;
    lanes?: boolean;
    resetForSandboxInjection?: boolean;
}): void {
    if (typeof window === "undefined") return;
    if (opts.lanes) {
        window.dispatchEvent(new CustomEvent(OSCAR_SANDBOX_LANES_EVENT));
    }
    if (opts.telemetry) {
        window.dispatchEvent(new CustomEvent(OSCAR_SANDBOX_TELEMETRY_EVENT));
    }
    if (opts.events) {
        window.dispatchEvent(
            new CustomEvent(OSCAR_SANDBOX_EVENTS_EVENT, {
                detail: { resetForSandboxInjection: Boolean(opts.resetForSandboxInjection) },
            }),
        );
    }
}

let runtimeSandboxActiveFlag = false;

export function isTrainingSandboxRuntimeActive(): boolean {
    return runtimeSandboxActiveFlag;
}

export function setTrainingSandboxRuntimeActiveForTests(active: boolean): void {
    runtimeSandboxActiveFlag = active;
}

const SANDBOX_BASE = "/sensorhub/oscar/sandbox";
export const SANDBOX_TAB_ID_STORAGE_KEY = "oscar.sandbox.tabId";
const SANDBOX_TAB_ID_PATTERN = /^[A-Za-z0-9._-]{8,64}$/;
let inMemoryFallbackTabId: string | null = null;

function generateSandboxTabId(): string {
    try {
        if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
            const uuid = crypto.randomUUID();
            if (SANDBOX_TAB_ID_PATTERN.test(uuid)) {
                return uuid;
            }
        }
        if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
            const bytes = new Uint8Array(16);
            crypto.getRandomValues(bytes);
            const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
            return `tab-${hex}`;
        }
    } catch {
        // Fall through to alphanumeric fallback
    }
    const randA = Math.random().toString(36).slice(2, 10).padEnd(8, "0");
    const randB = Math.random().toString(36).slice(2, 10).padEnd(8, "0");
    const ts = Date.now().toString(36);
    return `tab-${ts}-${randA}${randB}`.slice(0, 48);
}

export function getOrCreateSandboxTabId(): string {
    if (typeof window !== "undefined") {
        try {
            const existing = window.sessionStorage.getItem(SANDBOX_TAB_ID_STORAGE_KEY);
            if (existing && SANDBOX_TAB_ID_PATTERN.test(existing)) {
                return existing;
            }
            const generated = generateSandboxTabId();
            window.sessionStorage.setItem(SANDBOX_TAB_ID_STORAGE_KEY, generated);
            return generated;
        } catch {
            // Ignore storage errors in restricted browsing modes
        }
    }
    if (!inMemoryFallbackTabId || !SANDBOX_TAB_ID_PATTERN.test(inMemoryFallbackTabId)) {
        inMemoryFallbackTabId = generateSandboxTabId();
    }
    return inMemoryFallbackTabId;
}

export function normalizeSameOriginRelativePath(rawPath: string | null | undefined): string | null {
    if (typeof rawPath !== "string") {
        return null;
    }
    const trimmed = rawPath.trim();
    if (
        !trimmed.startsWith("/") ||
        trimmed.startsWith("//") ||
        /[\s\\]/.test(trimmed) ||
        /[\u0000-\u001f\u007f]/.test(trimmed)
    ) {
        return null;
    }
    return trimmed;
}

export function isDedicatedAcademySession(
    status: Pick<SandboxActiveStatus, "academyMode" | "sessionMode" | "presence"> | null | undefined,
): boolean {
    if (!status) return false;
    const effectiveMode = status.sessionMode ?? status.presence?.sessionMode ?? "shared";
    return Boolean(status.academyMode) || effectiveMode === "dedicated";
}

export function formatSandboxParticipantList(
    presence: SandboxPresenceSnapshot | null | undefined,
    moreLabel: (count: number) => string,
): string {
    if (!presence || !Array.isArray(presence.participants) || presence.participants.length === 0) {
        return "";
    }
    const items = presence.participants
        .filter((p) => p && typeof p.username === "string" && p.username.trim().length > 0)
        .map((p) => {
            const name = p.username.trim();
            return p.browserCount > 1 ? `${name} (${p.browserCount})` : name;
        });
    const truncated =
        typeof presence.truncatedParticipants === "number" && presence.truncatedParticipants > 0
            ? presence.truncatedParticipants
            : 0;
    if (truncated > 0) {
        items.push(moreLabel(truncated));
    }
    return items.join(", ");
}

export async function postSandboxPresenceHeartbeat(
    tabId: string,
    activeTrack?: string,
    leaving?: boolean,
): Promise<SandboxPresenceSnapshot | null> {
    const normalizedTabId = typeof tabId === "string" ? tabId.trim() : "";
    if (!SANDBOX_TAB_ID_PATTERN.test(normalizedTabId)) {
        return null;
    }
    const body: { tabId: string; activeTrack?: string; leaving?: boolean } = {
        tabId: normalizedTabId,
    };
    if (typeof activeTrack === "string" && activeTrack.trim()) {
        body.activeTrack = activeTrack.trim();
    }
    if (leaving) {
        body.leaving = true;
    }
    try {
        const response = await fetch(`${SANDBOX_BASE}/presence`, {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json",
                "X-Requested-With": "XMLHttpRequest",
            },
            keepalive: Boolean(leaving),
            body: JSON.stringify(body),
        });
        if (!response.ok) {
            return null;
        }
        const parsed = (await response.json()) as Partial<SandboxPresenceSnapshot> | null;
        if (!parsed || typeof parsed.activeBrowsers !== "number") {
            return null;
        }
        return {
            sessionMode: parsed.sessionMode === "dedicated" ? "dedicated" : "shared",
            activeBrowsers: parsed.activeBrowsers,
            activeUsers: typeof parsed.activeUsers === "number" ? parsed.activeUsers : 0,
            participants: Array.isArray(parsed.participants) ? parsed.participants : [],
            truncatedParticipants:
                typeof parsed.truncatedParticipants === "number" ? parsed.truncatedParticipants : undefined,
            ttlSeconds: typeof parsed.ttlSeconds === "number" ? parsed.ttlSeconds : 45,
        };
    } catch {
        return null;
    }
}

async function postAcademySessionControl(
    controlBase: string,
    action: "reset" | "end",
    fallbackRedirectUrl: string,
): Promise<AcademySessionActionResult> {
    const normalized = normalizeSameOriginRelativePath(controlBase);
    const trimmedBase = normalized ? normalized.replace(/\/+$/, "") : null;
    if (
        !trimmedBase ||
        !trimmedBase.startsWith("/") ||
        trimmedBase.startsWith("//") ||
        trimmedBase.includes("?") ||
        trimmedBase.includes("#")
    ) {
        throw new Error("Invalid Academy session control path.");
    }
    const response = await fetch(`${trimmedBase}/${action}`, {
        method: "POST",
        credentials: "same-origin",
        headers: {
            "Accept": "application/json",
            "X-Requested-With": "XMLHttpRequest",
        },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(
            typeof payload?.error === "string"
                ? payload.error
                : `Academy session ${action} failed (${response.status})`,
        );
    }
    const redirectUrl =
        normalizeSameOriginRelativePath(payload?.redirectUrl) ?? fallbackRedirectUrl;
    return {
        ok: true,
        redirectUrl,
        message: typeof payload?.message === "string" ? payload.message : undefined,
    };
}

export async function resetAcademySession(controlBase: string): Promise<AcademySessionActionResult> {
    return postAcademySessionControl(controlBase, "reset", "/_academy/starting");
}

export async function endAcademySession(controlBase: string): Promise<AcademySessionActionResult> {
    return postAcademySessionControl(controlBase, "end", "/_academy/ended");
}

/**
 * Derives the read-only Academy pool status endpoint (`/_academy/api/status`) from
 * `academyControlBase` (`/_academy/api/session`) — NEVER appends `?ensure=1`,
 * NEVER touches idle TTL, and NEVER respawns an ended session.
 */
export function resolveAcademyPoolStatusUrl(controlBase: string | null | undefined): string | null {
    const normalized = normalizeSameOriginRelativePath(controlBase);
    if (!normalized) return null;
    const trimmed = normalized.replace(/\/+$/, "");
    if (trimmed.endsWith("/session")) {
        return `${trimmed.slice(0, -"/session".length)}/status`;
    }
    return "/_academy/api/status";
}

export async function fetchAcademyPoolStatus(
    controlBase: string,
    signal?: AbortSignal,
): Promise<AcademyPoolStatus | null> {
    const url = resolveAcademyPoolStatusUrl(controlBase);
    if (!url) return null;
    try {
        const response = await fetch(url, {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store",
            headers: { Accept: "application/json" },
            signal,
        });
        if (!response.ok && response.status !== 503) {
            return null;
        }
        const payload = (await response.json()) as AcademyPoolStatus | null;
        return payload && typeof payload === "object" ? payload : null;
    } catch {
        return null;
    }
}

export async function gradeMysteryTriageDrill(params: {
    drillId?: string | null;
    adjudicationCode: number;
    secondaryInspectionStatus: string;
}): Promise<MysteryTriageGradeResult> {
    const response = await fetch(`${SANDBOX_BASE}/mystery-grade`, {
        method: "POST",
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({
            drillId: params.drillId ?? undefined,
            adjudicationCode: params.adjudicationCode,
            secondaryInspectionStatus: params.secondaryInspectionStatus,
        }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(
            typeof payload?.error === "string"
                ? payload.error
                : `Mystery triage grading failed (${response.status})`,
        );
    }
    return payload as MysteryTriageGradeResult;
}

export async function fetchSandboxActiveStatus(signal?: AbortSignal): Promise<SandboxActiveStatus> {
    const response = await fetch(`${SANDBOX_BASE}/active`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal,
    });
    if (!response.ok) {
        return { sandboxMode: false };
    }
    const parsed = (await response.json()) as SandboxActiveStatus;
    runtimeSandboxActiveFlag = Boolean(parsed?.sandboxMode);
    return parsed;
}

export async function injectSandboxScenario(
    scenario: SandboxScenarioId,
    laneSlot: 1 | 2 = 1,
): Promise<{
    ok: boolean;
    message: string;
    drillId?: string;
    hidden?: boolean;
    estimatedDurationSeconds?: number;
}> {
    const wireScenario = scenario === "medical_pass" ? "medical_alarm" : scenario;
    const response = await fetch(`${SANDBOX_BASE}/inject`, {
        method: "POST",
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({ scenario: wireScenario, laneSlot }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
        if (scenario === "medical_pass" && response.status === 400) {
            const fallbackRes = await fetch(`${SANDBOX_BASE}/inject`, {
                method: "POST",
                credentials: "include",
                headers: {
                    "Content-Type": "application/json",
                    "Accept": "application/json",
                    "X-Requested-With": "XMLHttpRequest",
                },
                body: JSON.stringify({ scenario: "gamma_alarm", laneSlot }),
            });
            const fallbackPayload = await fallbackRes.json().catch(() => ({}));
            if (fallbackRes.ok) {
                return {
                    ok: true,
                    message:
                        typeof fallbackPayload?.message === "string"
                            ? fallbackPayload.message
                            : "Simulated medical isotope gamma alarm on DemoLane01.",
                };
            }
        }
        throw new Error(typeof payload?.error === "string" ? payload.error : `Scenario injection failed (${response.status})`);
    }
    return payload;
}

export async function stageSandboxTrack(track: SandboxTrackId): Promise<SandboxActiveStatus> {
    const response = await fetch(`${SANDBOX_BASE}/stage-track`, {
        method: "POST",
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify({ track }),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
        if (track === "specialty" && response.status === 400) {
            const current = await fetchSandboxActiveStatus();
            if ((current.verification?.configuredLaneCount ?? 0) === 0) {
                const staged = await stageSandboxTrack("operator");
                return {
                    ...staged,
                    stageStatusMessage: "Specialty add-on environment ready on DemoLane01.",
                };
            }
            return {
                ...current,
                stageStatusMessage: "Specialty add-on modules ready using your active sandbox lanes.",
            };
        }
        throw new Error(typeof payload?.error === "string" ? payload.error : `Track staging failed (${response.status})`);
    }
    runtimeSandboxActiveFlag = Boolean(payload?.sandboxMode);
    return payload as SandboxActiveStatus;
}

export function buildSandboxSampleDownloadUrl(fileName: string): string {
    return `${SANDBOX_BASE}/samples/${encodeURIComponent(fileName)}`;
}

export async function downloadTrainingCertificatePdf(
    traineeName: string,
    completedLabs: CompletedLabSubmission[],
    totalVisibleLabs?: number,
): Promise<{ sha256?: string }> {
    const payload: Record<string, unknown> = { traineeName, completedLabs };
    if (typeof totalVisibleLabs === "number" && Number.isFinite(totalVisibleLabs) && totalVisibleLabs > 0) {
        payload.totalVisibleLabs = Math.floor(totalVisibleLabs);
    }
    const response = await fetch(`${SANDBOX_BASE}/certificate`, {
        method: "POST",
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(payload),
    });
    if (!response.ok) {
        const err = await response.json().catch(() => ({}));
        throw new Error(typeof err?.error === "string" ? err.error : `Certificate download failed (${response.status})`);
    }
    const sha256 = response.headers.get("X-OSCAR-Certificate-SHA256") ?? undefined;
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    try {
        const a = document.createElement("a");
        a.href = url;
        a.download = "oscar-training-completion-record.pdf";
        document.body.appendChild(a);
        a.click();
        a.remove();
    } finally {
        setTimeout(() => URL.revokeObjectURL(url), 2_000);
    }
    return { sha256 };
}

export async function fetchSandboxHostStatus(signal?: AbortSignal): Promise<SandboxHostStatus | null> {
    const response = await fetch(`${SANDBOX_BASE}/host`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
        headers: { Accept: "application/json" },
        signal,
    });
    if (!response.ok) {
        return null;
    }
    return (await response.json()) as SandboxHostStatus;
}

export async function submitSandboxHostAction(
    action: "start" | "stop" | "reset" | "extend" | "refresh-status",
    httpsPort = 8444,
    ttlMinutes = 120,
    extendMinutes = 120,
): Promise<SandboxHostStatus> {
    const bodyPayload: Record<string, unknown> = { action, httpsPort, ttlMinutes };
    if (action === "extend") {
        bodyPayload.extendMinutes = extendMinutes;
    }
    const response = await fetch(`${SANDBOX_BASE}/host`, {
        method: "POST",
        credentials: "include",
        headers: {
            "Content-Type": "application/json",
            "Accept": "application/json",
            "X-Requested-With": "XMLHttpRequest",
        },
        body: JSON.stringify(bodyPayload),
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(typeof payload?.error === "string" ? payload.error : `Host sandbox command failed (${response.status})`);
    }
    return payload as SandboxHostStatus;
}
