/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

export type SopSeverity = 'critical' | 'high' | 'medium' | 'info';

export interface SopEscalationContact {
    role: string;
    channel: string;
    whenToContact: string;
}

export interface SopScenario {
    id: string;
    title: string;
    severity: SopSeverity;
    summary: string;
    trigger: string;
    steps: string[];
    doNot: string[];
    recommendedCodes?: number[];
    escalation?: string;
}

export interface SopDispositionGuideEntry {
    code: number;
    group: string;
    label: string;
    whenToUse: string;
    example: string;
    doNotConfuseWith?: string;
}

export interface SopTrainingFlowConfig {
    autoHideDisabledFeatures: boolean;
    hiddenLabIds: string[];
    promotedSpecialtyLabIds: string[];
    siteNotesByLabId: Record<string, string>;
}

export interface SopSiteFeatures {
    cargoUffEnabled?: boolean;
    webRelayConfigured?: boolean;
    mobileDetectorConfigured?: boolean;
    upsConfigured?: boolean;
}

export interface OrganizationSopPack {
    schema: string;
    version: number;
    packId: string;
    organizationName: string;
    siteName?: string;
    revision: string;
    effectiveDate: string;
    summary: string;
    contacts: SopEscalationContact[];
    scenarios: SopScenario[];
    dispositionGuidance: SopDispositionGuideEntry[];
    trainingFlow?: SopTrainingFlowConfig;
    notes?: string;
}

export interface SopExtensionStatus {
    activeSource: 'builtin' | 'custom' | string;
    customActive: boolean;
    fileName?: string;
    sha256?: string;
    organizationName?: string;
    revision?: string;
    effectiveDate?: string;
    trainingFlowCustomized?: boolean;
    hiddenLabCount?: number;
    promotedLabCount?: number;
    loadedAt?: string | null;
    lastError?: string;
}

export interface ActiveSopResponse {
    activeSource: 'builtin' | 'custom' | string;
    customActive: boolean;
    fileName?: string;
    sha256?: string;
    loadedAt?: string | null;
    lastError?: string;
    backendSupported: boolean;
    siteFeatures?: SopSiteFeatures;
    pack: OrganizationSopPack;
}

export const SOP_PACK_SCHEMA = 'org.oscar.sop-pack';
export const SOP_LAB_ID_PATTERN = /^[a-z0-9-]{2,64}$/;
export const SOP_MAX_HIDDEN_LABS = 22;
export const SOP_MAX_PROMOTED_LABS = 16;
export const SOP_MAX_SITE_NOTES_BY_LAB = 32;
export const SOP_MAX_SITE_NOTE_LENGTH = 500;

const SCRIPT_OPEN_RE = /<\s*\/?\s*script\b/i;
const HTML_TAG_RE = /<\/?[A-Za-z][A-Za-z0-9:-]*(?:\s+[^>]*)?\/?>/;
const DANGEROUS_URI_RE = /(?:javascript|vbscript)\s*:|data\s*:\s*text\/html/i;
const INLINE_EVENT_HANDLER_RE = /\bon(?:error|load|click|mouseover|focus|blur|input|submit|change|keydown|keyup)\s*=/i;

export function containsUnsafeSopMarkup(value: string): boolean {
    if (!value) return false;
    return (
        value.includes('<!--')
        || value.includes('-->')
        || value.includes('--!>')
        || SCRIPT_OPEN_RE.test(value)
        || HTML_TAG_RE.test(value)
        || DANGEROUS_URI_RE.test(value)
        || INLINE_EVENT_HANDLER_RE.test(value)
    );
}

export function getDefaultTrainingFlow(): SopTrainingFlowConfig {
    return {
        autoHideDisabledFeatures: false,
        hiddenLabIds: [],
        promotedSpecialtyLabIds: [],
        siteNotesByLabId: {},
    };
}

export function isTrainingFlowCustomized(flow?: SopTrainingFlowConfig | null): boolean {
    if (!flow) return false;
    return (
        flow.autoHideDisabledFeatures === true
        || flow.hiddenLabIds.length > 0
        || flow.promotedSpecialtyLabIds.length > 0
        || Object.keys(flow.siteNotesByLabId).length > 0
    );
}

export const SHIPPED_DEFAULT_SOP_PACK: OrganizationSopPack = {
    schema: SOP_PACK_SCHEMA,
    version: 1,
    packId: 'oscar-standard-default-sop',
    organizationName: 'OSCAR Standardized Baseline Triage Playbook',
    siteName: 'Default Operational Template (Replace with Site SOP)',
    revision: '1.0',
    effectiveDate: '2026-01-01',
    summary:
        'Plain-language baseline radiation portal triage procedures shipped with OSCAR. Administrators can upload a site-specific Organization SOP (.json) under Runtime Extensions to tailor escalation channels, secondary inspection rules, and local disposition guidance across every console.',
    contacts: [
        {
            role: 'Shift Supervisor / Gatehouse Lead',
            channel: 'Primary Gatehouse Radio / Shift Desk Extension',
            whenToContact:
                'Any Neutron or Gamma+Neutron alarm, shielded/suspicious cargo, unresolved primary alarm, or lane cabinet tamper.',
        },
        {
            role: 'Secondary Inspection / Radiation Safety Officer (RSO)',
            channel: 'Secondary Inspection Bay Hotline / RSO On-Call',
            whenToContact:
                'Vehicle diverted for handheld RIID (.n42) spectroscopy, Cargo X-Ray High-Z verification, or confirmed Code 1/2 Real Alarm.',
        },
        {
            role: 'Site Maintenance Technician / NMT Support',
            channel: 'Maintenance Dispatch / NMT Handoff Package',
            whenToContact:
                'Persistent Gamma High/Low or Neutron High faults, offline RPM/camera streams, or predictive diagnostics warnings on /health.',
        },
        {
            role: 'Reachback / National Operations Desk',
            channel: 'Reachback Phone / Air-Gapped QR Alarm Transfer',
            whenToContact:
                'Unidentified or SNM isotope spectra (U-235, Pu-239), shielded anomalies, or cross-site multi-pass escalations.',
        },
    ],
    scenarios: [
        {
            id: 'gamma-alarm',
            title: 'Primary Gamma Alarm (Gamma Only)',
            severity: 'high',
            summary:
                'Actionable gamma-only alarm appearing bold in the Dashboard queue. Review video, count profile, and container/plate identity before deciding whether to clear or divert to secondary.',
            trigger: 'Dashboard active alarm row with Status = Gamma (unadjudicated).',
            steps: [
                'Click the bold alarm row on Dashboard (/) to open Event Preview or full Event Details.',
                'Inspect all 5 retained camera frames (frame-01 through frame-05) and confirm the vehicle, container, or pedestrian that triggered the portal.',
                'Compare the gamma count curve against background (NSIGMA): check whether counts are broad/uniform across cargo (possible NORM) or a sharp localized spike (possible point source or medical patient).',
                'Verify any OCR-suggested Container ID / License Plate, check Multi-Pass Vehicle History if present, and inspect correlated Cargo X-Ray (WCO UFF) when enabled.',
                'If the source is verified innocent (medical or manifested NORM/declared shipment), record the matching Disposition Code and shift notes; otherwise set Secondary Inspection = Requested and divert the vehicle.',
            ],
            doNot: [
                'Do NOT click Acknowledge and walk away — Acknowledge only clears the bold unread dot and never adjudicates the alarm.',
                'Do NOT select Code 4 (NORM) or Code 6/7 (False Alarm) without verifying cargo/manifest or secondary handheld confirmation.',
                'Do NOT release a vehicle with an unexplained sharp gamma spike or High-Z X-ray shielding anomaly without secondary inspection.',
            ],
            recommendedCodes: [3, 4, 5, 6, 7],
            escalation: 'Escalate to Secondary Inspection / Shift Supervisor if cause cannot be confirmed at primary.',
        },
        {
            id: 'neutron-alarm',
            title: 'Neutron or Combined Gamma & Neutron Alarm',
            severity: 'critical',
            summary:
                'Highest-priority radiation alarm indicating possible Special Nuclear Material (SNM) or an unshielded neutron source. OSCAR never auto-clears Neutron alarms.',
            trigger: 'Dashboard top-priority row or red Global Active Alarm Banner with Status = Neutron or Gamma & Neutron.',
            steps: [
                'Hold the vehicle immediately at the gate or escort directly to the Secondary Inspection bay following site security posture.',
                'Notify the Shift Supervisor and Radiation Safety Officer (RSO) immediately — never handle a Neutron alarm solo.',
                'Open Event Details to verify the max neutron count rate, neutron background, camera frames, and any correlated Cargo X-Ray High-Z shielding.',
                'Keep Secondary Inspection = Requested until handheld RIID/neutron-detector survey and .n42 spectrum verification complete.',
                'Attach the secondary .n42 spectrum, tag identified isotopes, record complete notes, and submit the verified Disposition Code with supervisor sign-off.',
            ],
            doNot: [
                'Do NOT bulk-adjudicate or clear a Neutron alarm without verified secondary handheld neutron/RIID measurements.',
                'Do NOT assume a Neutron alarm is benign NORM or medical — medical isotopes and typical NORM cargo do not emit neutrons.',
                'Do NOT release the vehicle if the portal reports simultaneous Gamma suppression (shielding) alongside Neutron counts.',
            ],
            recommendedCodes: [1, 2, 5, 7],
            escalation: 'Mandatory immediate escalation to Shift Supervisor, RSO, and Reachback Desk if SNM is suspected.',
        },
        {
            id: 'norm-medical-innocent',
            title: 'Suspected NORM Cargo (Code 4), Medical Isotope (Code 3) & EML Auto-Release (Code 9999)',
            severity: 'medium',
            summary:
                'Distinguish routine innocent alarms from real threats and understand how Enhanced Machine Learning (EML) auto-clears spatially uniform NORM.',
            trigger: 'Uniform gamma rise across bulk cargo, patient in passenger vehicle, or Code 9999 audit row in Events (/event-log).',
            steps: [
                'For passenger vehicles or drivers reporting recent nuclear medicine procedures (e.g., Tc-99m, I-131, F-18), follow local privacy/verification procedure and record Code 3 (Medical Isotope Found) with Secondary Inspection status.',
                'For commercial bulk loads (fertilizer, ceramic tile, granite, kitty litter), verify the uniform count profile and shipping manifest before recording Code 4 (NORM Found).',
                'For licensed industrial/medical radioactive transport carrying valid shipping papers and placards, record Code 5 (Declared Shipment of Radioactive Material) — NOT Code 4 or False Alarm.',
                'Spot-check automated Code 9999 (EML Non-Threat) passes in Events (/event-log); supervisors can override any Code 9999 row with a manual adjudication if intelligence warrants.',
            ],
            doNot: [
                'Do NOT classify a declared/manifested radioactive shipment as Code 6/7 False Alarm — always use Code 5.',
                'Do NOT assume a passenger claiming a medical procedure is cleared if neutron counts are elevated or secondary survey locates the source in the trunk/cargo.',
            ],
            recommendedCodes: [3, 4, 5, 9999],
            escalation: 'Divert to Secondary Inspection if manifest, vehicle occupancy, or count profile contradicts expected medical/NORM behavior.',
        },
        {
            id: 'detector-fault-tamper',
            title: 'Detector Fault (GH / GL / NH), Offline Lane or Cabinet Tamper (TT)',
            severity: 'high',
            summary:
                'A faulted, tampered, or offline lane cannot be trusted to clear traffic cleanly. Inspect Status of Health (/health) and protect lane integrity first.',
            trigger: 'Red Fault - Gamma High/Low, Fault - Neutron High, Tamper: Active, or Offline RPM/Camera badge on /health or Dashboard.',
            steps: [
                'Open Status of Health (/health) immediately to confirm which subsystem (RPM, camera, tamper switch, or host) is affected.',
                'Treat clean passes on a faulted or offline lane as UNVERIFIED until lane health is restored; divert traffic to an operational lane if available.',
                'For Tamper (TT), physically inspect the detector pillar cabinet and notify the Shift Supervisor before clicking Clear Tamper.',
                'Open Maintenance Issues (/health?tab=issues) to read plain-language diagnostic causes and recommended checks, then Defer to Maintenance or export an NMT Maintenance Handoff package.',
            ],
            doNot: [
                'Do NOT clear a Cabinet Tamper remotely without physical verification that the enclosure is secure and undisturbed.',
                'Do NOT mark a broken detector Resolved before a technician physically completes the repair — use Defer to Maintenance so the issue remains tracked on /health.',
            ],
            recommendedCodes: [9, 10],
            escalation: 'Notify Shift Supervisor immediately on Tamper (Code 10 if unauthorized) and Site Maintenance / NMT for hardware faults.',
        },
        {
            id: 'extended-occupancy',
            title: 'Extended Occupancy / Stalled Vehicle (Code 9998)',
            severity: 'medium',
            summary:
                'Vehicles parked or crawling inside a portal past the configured threshold trigger Fault - Extended Occupancy and auto-clear gamma-only exits as Code 9998.',
            trigger: 'Amber/red Fault - Extended Occupancy badge on /health or Code 9998 row in Events (/event-log).',
            steps: [
                'Check the live lane camera (/lane-view) to confirm whether a vehicle is stalled in traffic or an occupancy beam sensor is blocked.',
                'Confirm there is NO Neutron trigger — OSCAR automatically suppresses gamma-only extended holds as Code 9998, while Neutron triggers always escalate to Dashboard.',
                'Once traffic clears, verify the lane returns to Online / Background on Status of Health (/health).',
                'If Fault - Extended Occupancy persists with an empty lane, log a Maintenance check for misaligned or dirty occupancy sensors.',
            ],
            doNot: [
                'Do NOT ignore recurring Extended Occupancy faults on an empty lane — blocked occupancy sensors can mask subsequent vehicle transits.',
            ],
            recommendedCodes: [9998, 9],
            escalation: 'Escalate to Maintenance if the lane remains stuck in occupancy after the vehicle exits.',
        },
        {
            id: 'ups-power-hub-offline',
            title: 'UPS Power Loss, Graceful Shutdown & Federation Hub / Network Outage',
            severity: 'critical',
            summary:
                'Keep screening and evidentiary records safe during facility power loss or WAN/Federation Hub disconnections.',
            trigger: 'Global red/amber UPS Power-Loss Banner across OSCAR Viewer, or remote Federation Hub / OIDC SSO unreachable.',
            steps: [
                'When the global UPS Power-Loss Banner appears, check remaining battery charge and estimated runtime in Status of Health (/health?tab=infrastructure).',
                'Finish and submit any in-progress adjudications promptly before battery reaches the configured controlled-shutdown threshold (OSCAR automatically runs PostgreSQL CHECKPOINT and syncs disks cleanly).',
                'If the internet, VPN, or Federation Hub SSO (Authentik/OIDC) goes down, continue operating locally on the LAN using your local OSCAR password or offline FIDO2 Passkey.',
                'To share priority alarm packets with reachback or secondary booths during a network outage, export an offline QR code or .oscar-alarm.json bundle via Alarm Transfer (/alarm-transfer).',
            ],
            doNot: [
                'Do NOT pull the server power cord or force-reboot the host while OSCAR is performing a graceful UPS shutdown.',
                'Do NOT wait for cloud/Hub SSO recovery during an active alarm — local OSCAR credentials and Passkeys work 100% offline.',
            ],
            recommendedCodes: [1, 2, 11],
            escalation: 'Alert Site Facilities / Electrical Maintenance and Shift Supervisor immediately on sustained utility power loss.',
        },
    ],
    dispositionGuidance: [
        {
            code: 1,
            group: 'Real Alarm',
            label: 'Code 1: Contraband Found',
            whenToUse: 'Secondary inspection confirmed illicit, undeclared, or prohibited radioactive/nuclear material (e.g., SNM or contraband source).',
            example: 'Handheld RIID confirmed unmanifested U-235, Pu-239, or concealed Cs-137 source inside cargo.',
            doNotConfuseWith: 'Never use for declared/licensed shipments (Code 5) or verified benign NORM (Code 4).',
        },
        {
            code: 2,
            group: 'Real Alarm',
            label: 'Code 2: Other (Real Alarm)',
            whenToUse: 'Confirmed real radioactive source or high-suspicion shielded/undeclared industrial anomaly requiring security action outside Code 1.',
            example: 'Undeclared industrial gauge (Ir-192/Co-60) or dense shielded anomaly held for RSO/reachback resolution.',
            doNotConfuseWith: 'Do NOT downgrade shielded/suspicious cargo to Code 6/7 False Alarm.',
        },
        {
            code: 3,
            group: 'Innocent Alarm',
            label: 'Code 3: Medical Isotope Found',
            whenToUse: 'Gamma alarm traced to a driver, passenger, or patient treated with a diagnostic or therapeutic medical isotope.',
            example: 'Passenger vehicle driver with recent cardiac stress test (Tc-99m) or thyroid treatment (I-131) confirmed by secondary check.',
            doNotConfuseWith: 'Never use if neutron counts are elevated or the source is located in commercial cargo rather than a person.',
        },
        {
            code: 4,
            group: 'Innocent Alarm',
            label: 'Code 4: NORM Found',
            whenToUse: 'Gamma alarm confirmed as Naturally Occurring Radioactive Material (benign natural isotopes in bulk cargo).',
            example: 'Container of potash fertilizer (K-40), ceramic tile, granite slabs, or cat litter matching uniform gamma profile and manifest.',
            doNotConfuseWith: 'Distinct from Code 5 (licensed/declared radioactive shipment) and Code 6/7 (no radioactive material found / false alarm).',
        },
        {
            code: 5,
            group: 'Innocent Alarm',
            label: 'Code 5: Declared Shipment of Radioactive Material',
            whenToUse: 'Authorized, properly manifested and placarded commercial/medical/industrial radioactive shipment verified against transport paperwork.',
            example: 'Licensed radiopharmaceutical delivery or manifested industrial radiography camera with matching UN transport documents.',
            doNotConfuseWith: 'Distinct from Code 4 (unregulated natural NORM) and Code 6/7 (false alarm — real radiation IS present here, just legally declared).',
        },
        {
            code: 6,
            group: 'False Alarm',
            label: 'Code 6: Physical Inspection Negative',
            whenToUse: 'Physical secondary inspection of the vehicle/cargo found NO radioactive source and NO undeclared shielding explaining the alarm.',
            example: 'Empty flatbed or inspected van thoroughly checked with zero source found after transient portal spike.',
            doNotConfuseWith: 'Do NOT use if dense shielding prevented thorough inspection or if suspicions remain unresolved — escalate under Code 2 or Code 11 with notes.',
        },
        {
            code: 7,
            group: 'False Alarm',
            label: 'Code 7: RIID/ASP Indicates Background Only',
            whenToUse: 'Secondary handheld RIID or spectroscopic portal measured strictly ambient background with no elevated isotope signature.',
            example: 'Heavy rain/radon washout or momentary detector noise where handheld RIID confirms background-only readings across the entire vehicle.',
            doNotConfuseWith: 'Requires actual RIID/ASP background measurement — do NOT use for unresolved alarms where no secondary scan was completed.',
        },
        {
            code: 8,
            group: 'False Alarm',
            label: 'Code 8: Other (False Alarm)',
            whenToUse: 'Confirmed false alarm caused by an identified non-source factor outside Codes 6 and 7.',
            example: 'Adjacent lane cross-talk from a verified medical vehicle passing the neighboring portal at the same second.',
            doNotConfuseWith: 'Document the exact verified cause clearly in shift notes.',
        },
        {
            code: 9,
            group: 'Test/Maintenance',
            label: 'Code 9: Authorized Test, Maintenance, or Training Activity',
            whenToUse: 'Scheduled detector calibration, check-source verification, technician service test, or authorized training drill.',
            example: 'Technician walking a check source through Lane 01 during logged preventive maintenance.',
            doNotConfuseWith: 'Never use without confirmed authorization from the Shift Supervisor or maintenance schedule.',
        },
        {
            code: 10,
            group: 'Tamper/Fault',
            label: 'Code 10: Unauthorized Activity',
            whenToUse: 'Unauthorized opening of a detector cabinet, physical tampering, or deliberate interference with portal equipment.',
            example: 'Cabinet tamper switch (TT) triggered with no authorized maintenance ticket on record.',
            doNotConfuseWith: 'Use Code 9 for authorized technician cabinet access; notify security immediately for Code 10.',
        },
        {
            code: 11,
            group: 'Other',
            label: 'Code 11: Other',
            whenToUse: 'Exceptional or site-specific cases not covered by Codes 1–10 (including unresolved escalations pending external agency follow-up if your site lacks a custom 101+ code).',
            example: 'Vehicle departed lane before secondary diversion; security alert broadcast and supervisor incident number logged.',
            doNotConfuseWith: 'Always include full explanatory notes and incident/ticket references — never leave blank.',
        },
    ],
    trainingFlow: {
        autoHideDisabledFeatures: false,
        hiddenLabIds: [],
        promotedSpecialtyLabIds: [],
        siteNotesByLabId: {},
    },
    notes: 'Administrators can customize every scenario, contact channel, and disposition example by uploading an Organization SOP Pack (.json) in Runtime Extensions -> Organization SOP.',
};

export function getDefaultSopPack(): OrganizationSopPack {
    return {
        ...SHIPPED_DEFAULT_SOP_PACK,
        contacts: SHIPPED_DEFAULT_SOP_PACK.contacts.map((c) => ({ ...c })),
        scenarios: SHIPPED_DEFAULT_SOP_PACK.scenarios.map((s) => ({
            ...s,
            steps: [...s.steps],
            doNot: [...s.doNot],
            recommendedCodes: s.recommendedCodes ? [...s.recommendedCodes] : undefined,
        })),
        dispositionGuidance: SHIPPED_DEFAULT_SOP_PACK.dispositionGuidance.map((d) => ({ ...d })),
        trainingFlow: getDefaultTrainingFlow(),
    };
}

function asNonEmptyString(value: unknown, fallback = ''): string {
    return typeof value === 'string' && value.trim().length > 0 ? value.trim() : fallback;
}

function asStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    return value
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter((item) => item.length > 0);
}

function normalizeSeverity(value: unknown): SopSeverity {
    const raw = typeof value === 'string' ? value.trim().toLowerCase() : '';
    if (raw === 'critical' || raw === 'high' || raw === 'medium' || raw === 'info') {
        return raw;
    }
    if (raw === 'warn' || raw === 'warning') return 'medium';
    if (raw === 'error' || raw === 'urgent') return 'critical';
    return 'medium';
}

export function normalizeSopTrainingFlow(raw: unknown): SopTrainingFlowConfig {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        return getDefaultTrainingFlow();
    }
    const obj = raw as Record<string, unknown>;
    const autoHideDisabledFeatures = obj.autoHideDisabledFeatures === true;

    const hiddenSet = new Set<string>();
    if (Array.isArray(obj.hiddenLabIds)) {
        for (const item of obj.hiddenLabIds) {
            if (typeof item !== 'string') continue;
            const id = item.trim();
            if (SOP_LAB_ID_PATTERN.test(id)) {
                hiddenSet.add(id);
                if (hiddenSet.size >= SOP_MAX_HIDDEN_LABS) break;
            }
        }
    }

    const promotedSet = new Set<string>();
    if (Array.isArray(obj.promotedSpecialtyLabIds)) {
        for (const item of obj.promotedSpecialtyLabIds) {
            if (typeof item !== 'string') continue;
            const id = item.trim();
            if (SOP_LAB_ID_PATTERN.test(id) && !hiddenSet.has(id)) {
                promotedSet.add(id);
                if (promotedSet.size >= SOP_MAX_PROMOTED_LABS) break;
            }
        }
    }

    const siteNotesByLabId: Record<string, string> = {};
    if (obj.siteNotesByLabId && typeof obj.siteNotesByLabId === 'object' && !Array.isArray(obj.siteNotesByLabId)) {
        for (const [key, val] of Object.entries(obj.siteNotesByLabId as Record<string, unknown>)) {
            if (Object.keys(siteNotesByLabId).length >= SOP_MAX_SITE_NOTES_BY_LAB) break;
            const labId = key.trim();
            if (!SOP_LAB_ID_PATTERN.test(labId)) continue;
            if (typeof val !== 'string') continue;
            const note = val.trim();
            if (!note || note.length > SOP_MAX_SITE_NOTE_LENGTH || containsUnsafeSopMarkup(note)) continue;
            siteNotesByLabId[labId] = note;
        }
    }

    return {
        autoHideDisabledFeatures,
        hiddenLabIds: Array.from(hiddenSet),
        promotedSpecialtyLabIds: Array.from(promotedSet),
        siteNotesByLabId,
    };
}

export function normalizeSopSiteFeatures(raw: unknown): SopSiteFeatures | undefined {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        return undefined;
    }
    const obj = raw as Record<string, unknown>;
    const features: SopSiteFeatures = {};
    if (typeof obj.cargoUffEnabled === 'boolean') {
        features.cargoUffEnabled = obj.cargoUffEnabled;
    }
    return features;
}

export function normalizeSopPack(raw: unknown): OrganizationSopPack {
    const def = getDefaultSopPack();
    if (!raw || typeof raw !== 'object') {
        return def;
    }
    const obj = raw as Record<string, unknown>;

    const rawContacts = Array.isArray(obj.contacts)
        ? obj.contacts
        : Array.isArray(obj.escalationContacts)
            ? obj.escalationContacts
            : null;
    const contacts: SopEscalationContact[] = rawContacts
        ? rawContacts
            .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
            .map((c) => ({
                role: asNonEmptyString(c.role ?? c.name, 'Contact'),
                channel: asNonEmptyString(c.channel ?? c.contact ?? c.phone, ''),
                whenToContact: asNonEmptyString(c.whenToContact ?? c.purpose ?? c.notes, ''),
            }))
            .filter((c) => c.role || c.channel)
        : def.contacts;

    const rawScenarios = Array.isArray(obj.scenarios)
        ? obj.scenarios
        : Array.isArray(obj.playbooks)
            ? obj.playbooks
            : null;
    const scenarios: SopScenario[] = rawScenarios && rawScenarios.length > 0
        ? rawScenarios
            .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
            .map((s, idx) => ({
                id: asNonEmptyString(s.id, `scenario-${idx + 1}`),
                title: asNonEmptyString(s.title, `Scenario ${idx + 1}`),
                severity: normalizeSeverity(s.severity),
                summary: asNonEmptyString(s.summary ?? s.description, ''),
                trigger: asNonEmptyString(s.trigger ?? s.whenTriggered, ''),
                steps: asStringArray(s.steps ?? s.checklist),
                doNot: asStringArray(s.doNot ?? s.prohibitions ?? s.neverDo),
                recommendedCodes: Array.isArray(s.recommendedCodes)
                    ? s.recommendedCodes
                        .map((n) => Number(n))
                        .filter((n) => Number.isFinite(n))
                    : undefined,
                escalation: asNonEmptyString(s.escalation, '') || undefined,
            }))
        : def.scenarios;

    const rawDisp = Array.isArray(obj.dispositionGuidance)
        ? obj.dispositionGuidance
        : Array.isArray(obj.dispositionCodes)
            ? obj.dispositionCodes
            : null;
    const dispositionGuidance: SopDispositionGuideEntry[] = rawDisp && rawDisp.length > 0
        ? rawDisp
            .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
            .map((d) => ({
                code: Number.isFinite(Number(d.code)) ? Math.trunc(Number(d.code)) : 0,
                group: asNonEmptyString(d.group, ''),
                label: asNonEmptyString(d.label, `Code ${d.code}`),
                whenToUse: asNonEmptyString(d.whenToUse ?? d.guidance ?? d.description, ''),
                example: asNonEmptyString(d.example, ''),
                doNotConfuseWith: asNonEmptyString(d.doNotConfuseWith ?? d.distinction, '') || undefined,
            }))
            .filter((d) => d.code > 0)
        : def.dispositionGuidance;

    return {
        schema: asNonEmptyString(obj.schema, SOP_PACK_SCHEMA),
        version: typeof obj.version === 'number' && Number.isFinite(obj.version) ? obj.version : 1,
        packId: asNonEmptyString(obj.packId, def.packId),
        organizationName: asNonEmptyString(
            obj.organizationName ?? obj.agencyName ?? obj.orgName,
            def.organizationName,
        ),
        siteName: asNonEmptyString(obj.siteName, '') || undefined,
        revision: asNonEmptyString(obj.revision ?? obj.packVersion, def.revision),
        effectiveDate: asNonEmptyString(obj.effectiveDate, def.effectiveDate),
        summary: asNonEmptyString(obj.summary ?? obj.description, def.summary),
        contacts: contacts.length > 0 ? contacts : def.contacts,
        scenarios,
        dispositionGuidance,
        trainingFlow: normalizeSopTrainingFlow(obj.trainingFlow),
        notes: asNonEmptyString(obj.notes, '') || undefined,
    };
}

export function normalizeActiveSopResponse(raw: unknown, backendSupported = true): ActiveSopResponse {
    const defPack = getDefaultSopPack();
    if (!raw || typeof raw !== 'object') {
        return {
            activeSource: 'builtin',
            customActive: false,
            backendSupported,
            pack: defPack,
        };
    }
    const obj = raw as Record<string, unknown>;
    const rawPack = obj.pack && typeof obj.pack === 'object'
        ? obj.pack
        : obj.activePack && typeof obj.activePack === 'object'
            ? obj.activePack
            : obj.sop && typeof obj.sop === 'object'
                ? obj.sop
                : obj;
    const rawPackRecord = rawPack && typeof rawPack === 'object' && !Array.isArray(rawPack)
        ? (rawPack as Record<string, unknown>)
        : null;
    const mergedRawPack = rawPackRecord && !('trainingFlow' in rawPackRecord) && obj.trainingFlow !== undefined
        ? { ...rawPackRecord, trainingFlow: obj.trainingFlow }
        : rawPack;
    const pack = normalizeSopPack(mergedRawPack);
    const siteFeatures = normalizeSopSiteFeatures(
        obj.siteFeatures ?? rawPackRecord?.siteFeatures,
    );
    const customActive = typeof obj.customActive === 'boolean'
        ? obj.customActive
        : (typeof obj.activeSource === 'string' && obj.activeSource.toLowerCase() === 'custom')
            || (pack.packId !== SHIPPED_DEFAULT_SOP_PACK.packId
                && pack.organizationName !== SHIPPED_DEFAULT_SOP_PACK.organizationName)
            || isTrainingFlowCustomized(pack.trainingFlow);
    const activeSource = asNonEmptyString(obj.activeSource, customActive ? 'custom' : 'builtin');

    return {
        activeSource,
        customActive,
        fileName: asNonEmptyString(obj.fileName, '') || undefined,
        sha256: asNonEmptyString(obj.sha256, '') || undefined,
        loadedAt: typeof obj.loadedAt === 'string' ? obj.loadedAt : null,
        lastError: asNonEmptyString(obj.lastError, '') || undefined,
        backendSupported,
        siteFeatures,
        pack,
    };
}

export function buildSopStarterTemplatePack(): OrganizationSopPack {
    const base = getDefaultSopPack();
    return {
        ...base,
        packId: 'site-organization-sop-v1',
        organizationName: 'Your Port / Facility Organization Name',
        siteName: 'Primary Screening Facility (Replace with Site Name)',
        revision: '1.0',
        effectiveDate: new Date().toISOString().slice(0, 10),
        trainingFlow: getDefaultTrainingFlow(),
        notes: 'Customize contacts, scenario steps, Do NOT warnings, local Disposition Code examples, and trainingFlow rules, then upload via Runtime Extensions -> Organization SOP.',
    };
}

function validateTrainingFlowCandidate(raw: unknown): string | null {
    if (raw === undefined || raw === null) {
        return null;
    }
    if (typeof raw !== 'object' || Array.isArray(raw)) {
        return 'SOP "trainingFlow" must be a JSON object.';
    }
    const tf = raw as Record<string, unknown>;
    if (
        tf.autoHideDisabledFeatures !== undefined
        && tf.autoHideDisabledFeatures !== null
        && typeof tf.autoHideDisabledFeatures !== 'boolean'
    ) {
        return 'SOP "trainingFlow.autoHideDisabledFeatures" must be a boolean.';
    }

    const validateIdList = (field: 'hiddenLabIds' | 'promotedSpecialtyLabIds', maxItems: number): string | null => {
        const val = tf[field];
        if (val === undefined || val === null) return null;
        if (!Array.isArray(val)) {
            return `SOP "trainingFlow.${field}" must be a JSON array.`;
        }
        if (val.length > maxItems) {
            return `SOP "trainingFlow.${field}" exceeds maximum count (${maxItems}).`;
        }
        for (let i = 0; i < val.length; i += 1) {
            const item = val[i];
            if (typeof item !== 'string' || !SOP_LAB_ID_PATTERN.test(item.trim())) {
                return `Invalid lab ID in "trainingFlow.${field}[${i}]": expected 2-64 lowercase alphanumeric/hyphen characters.`;
            }
        }
        return null;
    };

    const hiddenErr = validateIdList('hiddenLabIds', SOP_MAX_HIDDEN_LABS);
    if (hiddenErr) return hiddenErr;
    const promotedErr = validateIdList('promotedSpecialtyLabIds', SOP_MAX_PROMOTED_LABS);
    if (promotedErr) return promotedErr;

    if (tf.siteNotesByLabId !== undefined && tf.siteNotesByLabId !== null) {
        if (typeof tf.siteNotesByLabId !== 'object' || Array.isArray(tf.siteNotesByLabId)) {
            return 'SOP "trainingFlow.siteNotesByLabId" must be a JSON object.';
        }
        const entries = Object.entries(tf.siteNotesByLabId as Record<string, unknown>);
        if (entries.length > SOP_MAX_SITE_NOTES_BY_LAB) {
            return `SOP "trainingFlow.siteNotesByLabId" exceeds maximum count (${SOP_MAX_SITE_NOTES_BY_LAB}).`;
        }
        for (const [labId, noteVal] of entries) {
            if (!SOP_LAB_ID_PATTERN.test(labId)) {
                return `Invalid lab ID key in "trainingFlow.siteNotesByLabId": "${labId}".`;
            }
            if (typeof noteVal !== 'string' || noteVal.trim().length === 0) {
                return `SOP "trainingFlow.siteNotesByLabId.${labId}" must be a non-empty plain-text string.`;
            }
            if (noteVal.trim().length > SOP_MAX_SITE_NOTE_LENGTH) {
                return `SOP "trainingFlow.siteNotesByLabId.${labId}" exceeds ${SOP_MAX_SITE_NOTE_LENGTH} characters.`;
            }
            if (containsUnsafeSopMarkup(noteVal)) {
                return `Rejected disallowed HTML/script markup in "trainingFlow.siteNotesByLabId.${labId}".`;
            }
        }
    }

    return null;
}

export function validateSopPackCandidate(raw: unknown): { valid: true; pack: OrganizationSopPack } | { valid: false; error: string } {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        return { valid: false, error: 'Organization SOP pack must be a valid JSON object.' };
    }
    const obj = raw as Record<string, unknown>;
    const orgName = asNonEmptyString(obj.organizationName ?? obj.agencyName ?? obj.orgName, '');
    if (!orgName) {
        return { valid: false, error: 'Missing required "organizationName" string in SOP pack JSON.' };
    }
    const trainingFlowErr = validateTrainingFlowCandidate(obj.trainingFlow);
    if (trainingFlowErr) {
        return { valid: false, error: trainingFlowErr };
    }
    const hasScenarios = Array.isArray(obj.scenarios) && obj.scenarios.length > 0;
    const hasDisp = Array.isArray(obj.dispositionGuidance) && obj.dispositionGuidance.length > 0;
    const normalizedFlow = normalizeSopTrainingFlow(obj.trainingFlow);
    if (!hasScenarios && !hasDisp && !isTrainingFlowCustomized(normalizedFlow)) {
        return {
            valid: false,
            error: 'SOP pack JSON must contain at least one entry in "scenarios", "dispositionGuidance", or customized "trainingFlow".',
        };
    }
    return { valid: true, pack: normalizeSopPack(obj) };
}
