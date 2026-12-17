"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import {
    Alert,
    Box,
    Button,
    Chip,
    LinearProgress,
    Paper,
    Stack,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    Typography,
    useTheme,
} from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import ContactPhoneRoundedIcon from '@mui/icons-material/ContactPhoneRounded';
import GppBadRoundedIcon from '@mui/icons-material/GppBadRounded';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import PolicyRoundedIcon from '@mui/icons-material/PolicyRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import { useLanguage } from '@/app/contexts/LanguageContext';
import { getEnglishLocaleBundle, useLocaleBundle } from '@/lib/i18n/localeLoader';
import {
    ActiveSopResponse,
    fetchActiveSop,
    OSCAR_SOP_UPDATED_EVENT,
    SopSeverity,
} from '@/lib/data/oscar/RuntimeExtensionsApi';
import { getDefaultSopPack } from '@/lib/data/oscar/DefaultSopPack';
import { localizeSopPackForDisplay } from '@/lib/data/oscar/localizeSopPack';
import './SopPlaybookPanel.css';

export interface SopPlaybookUiCopy {
    shippedDefaultBadge: string;
    customOrgBadge: string;
    revisionLabel: string;
    effectiveDateLabel: string;
    scenariosHeading: string;
    contactsHeading: string;
    triggerLabel: string;
    stepsHeading: string;
    doNotHeading: string;
    recommendedCodesLabel: string;
    codeChipLabel: string;
    escalationLabel: string;
    dispositionTableHeading: string;
    dispositionTableSubtitle: string;
    colCode: string;
    colWhenToUse: string;
    colExample: string;
    colDoNotConfuse: string;
    showAllScenariosBtn: string;
    showFocusedScenariosBtn: string;
    fallbackNotice: string;
    severityLabels: Record<SopSeverity, string>;
}

const DEFAULT_SOP_PLAYBOOK_COPY: SopPlaybookUiCopy = {
    shippedDefaultBadge: 'Shipped Default SOP',
    customOrgBadge: 'Custom Organization SOP',
    revisionLabel: 'Revision',
    effectiveDateLabel: 'Effective',
    scenariosHeading: 'Triage Playbook Scenarios',
    contactsHeading: 'Escalation & Contacts',
    triggerLabel: 'Trigger:',
    stepsHeading: 'Action Checklist',
    doNotHeading: 'Do NOT',
    recommendedCodesLabel: 'Typical Disposition Codes:',
    codeChipLabel: 'Code {code}',
    escalationLabel: 'Escalation:',
    dispositionTableHeading: 'Disposition Codes (1–11) Practical Guide',
    dispositionTableSubtitle:
        'Use this reference alongside the Adjudication dropdown to avoid misclassifying NORM (Code 4), Declared Shipments (Code 5), False Alarms (Codes 6–7), and Real / Shielded Alarms (Codes 1–2).',
    colCode: 'Code & Category',
    colWhenToUse: 'When to Use',
    colExample: 'Practical Example',
    colDoNotConfuse: 'Do Not Confuse With',
    showAllScenariosBtn: 'Show all scenarios',
    showFocusedScenariosBtn: 'Show lab scenarios only',
    fallbackNotice:
        'Showing OSCAR’s shipped baseline SOP. Administrators can publish a custom Organization SOP (.json) under Runtime Extensions.',
    severityLabels: {
        critical: 'Critical',
        high: 'High Priority',
        medium: 'Standard',
        info: 'Guidance',
    },
};

export interface SopPlaybookPanelProps {
    /** Optional pre-loaded SOP response (e.g., inside RuntimeExtensionsManager). */
    sopResponse?: ActiveSopResponse | null;
    /** Compact layout for embedding inside TrainingCoachDock. */
    compact?: boolean;
    /** Optional scenario IDs to prioritize & auto-expand first. */
    focusScenarioIds?: readonly string[];
    /** Whether the Disposition Codes 1-11 section starts expanded in compact mode. */
    defaultOpenDispositionTable?: boolean;
    /** Hide escalation contacts card when space is tight. */
    hideContacts?: boolean;
    testId?: string;
}

function getDispositionGroupColor(group: string): 'error' | 'primary' | 'success' | 'warning' | 'default' {
    const g = group.toLowerCase();
    if (g.includes('real')) return 'error';
    if (g.includes('innocent')) return 'primary';
    if (g.includes('false')) return 'success';
    if (g.includes('tamper') || g.includes('fault')) return 'warning';
    return 'default';
}

export default function SopPlaybookPanel({
    sopResponse,
    compact = false,
    focusScenarioIds,
    defaultOpenDispositionTable = false,
    hideContacts = false,
    testId = 'sop-playbook-panel',
}: SopPlaybookPanelProps) {
    const { language, t } = useLanguage();
    const theme = useTheme();
    const bundle = useLocaleBundle(language);
    const enAdmin = getEnglishLocaleBundle().admin as Record<string, any>;
    const rawCopy = (bundle.admin as Record<string, any>)?.sopPlaybook ?? enAdmin?.sopPlaybook;
    const copy: SopPlaybookUiCopy = React.useMemo(() => {
        const mergedSeverity = {
            ...DEFAULT_SOP_PLAYBOOK_COPY.severityLabels,
            ...(enAdmin?.sopPlaybook?.severityLabels ?? {}),
            ...(rawCopy?.severityLabels ?? {}),
        };
        return {
            ...DEFAULT_SOP_PLAYBOOK_COPY,
            ...(enAdmin?.sopPlaybook ?? {}),
            ...(rawCopy ?? {}),
            severityLabels: mergedSeverity,
        };
    }, [enAdmin, rawCopy]);

    const isControlled = sopResponse !== undefined;
    const [fetchedSop, setFetchedSop] = React.useState<ActiveSopResponse>(() => ({
        activeSource: 'builtin',
        customActive: false,
        backendSupported: true,
        pack: getDefaultSopPack(),
    }));
    const [loading, setLoading] = React.useState(!isControlled);
    const [showAllInCompact, setShowAllInCompact] = React.useState(false);

    React.useEffect(() => {
        if (isControlled) {
            setLoading(false);
            return;
        }
        let cancelled = false;
        const controller = new AbortController();

        const load = () => {
            setLoading(true);
            fetchActiveSop({ signal: controller.signal })
                .then((res) => {
                    if (!cancelled) {
                        setFetchedSop(res);
                    }
                })
                .catch(() => {
                    // Abort or fallback already handled inside fetchActiveSop
                })
                .finally(() => {
                    if (!cancelled) {
                        setLoading(false);
                    }
                });
        };

        load();
        const onSopUpdated = () => load();
        if (typeof window !== 'undefined') {
            window.addEventListener(OSCAR_SOP_UPDATED_EVENT, onSopUpdated);
        }
        return () => {
            cancelled = true;
            controller.abort();
            if (typeof window !== 'undefined') {
                window.removeEventListener(OSCAR_SOP_UPDATED_EVENT, onSopUpdated);
            }
        };
    }, [isControlled]);

    const activeSop: ActiveSopResponse = sopResponse ?? fetchedSop;
    const pack = React.useMemo(
        () => localizeSopPackForDisplay(
            activeSop,
            language,
            bundle.admin.sopDefaultPack,
            getEnglishLocaleBundle().admin.sopDefaultPack,
        ),
        [activeSop, bundle.admin.sopDefaultPack, language],
    );
    const focusSet = React.useMemo(
        () => new Set(focusScenarioIds ?? []),
        [focusScenarioIds],
    );

    const visibleScenarios = React.useMemo(() => {
        if (!compact || showAllInCompact || focusSet.size === 0) {
            return pack.scenarios;
        }
        const matched = pack.scenarios.filter((s) => focusSet.has(s.id));
        return matched.length > 0 ? matched : pack.scenarios;
    }, [compact, focusSet, pack.scenarios, showAllInCompact]);

    const hasFilteredScenarios =
        compact && focusSet.size > 0 && visibleScenarios.length < pack.scenarios.length;

    const formatCodeChip = (code: number): string =>
        copy.codeChipLabel.replace('{code}', String(code));

    const resolveCodeLabel = (code: number, fallbackLabel: string): string => {
        if (!activeSop.customActive && code >= 1 && code <= 11) {
            const localizedPackLabel = language !== 'en'
                ? bundle.admin.sopDefaultPack?.dispositionGuidance?.[String(code) as keyof NonNullable<typeof bundle.admin.sopDefaultPack>['dispositionGuidance']]?.label
                : undefined;
            if (localizedPackLabel && localizedPackLabel.trim()) {
                return localizedPackLabel;
            }
            const key = `adjudicationCode.${code}`;
            const localized = t(key);
            if (localized && localized !== key) {
                return localized;
            }
        }
        return fallbackLabel;
    };

    return (
        <div
            className="oscar-sop-root"
            data-color-scheme={theme.palette.mode}
            data-compact={compact ? 'true' : 'false'}
            data-testid={testId}
        >
            <Stack spacing={compact ? 1.25 : 2}>
                {loading && <LinearProgress />}

                {/* Active Organization SOP Banner */}
                <div className="oscar-sop-header-card" data-testid={`${testId}-header`}>
                    <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        sx={{
                            alignItems: "center",
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            mb: 0.75
                        }}>
                        <Stack
                            direction="row"
                            spacing={0.75}
                            sx={{
                                alignItems: "center",
                                minInlineSize: 0
                            }}>
                            {activeSop.customActive ? (
                                <VerifiedUserRoundedIcon color="primary" fontSize="small" aria-hidden="true" />
                            ) : (
                                <MenuBookRoundedIcon color="success" fontSize="small" aria-hidden="true" />
                            )}
                            <Typography
                                variant={compact ? 'subtitle2' : 'subtitle1'}
                                component="h3"
                                data-testid={`${testId}-org-name`}
                                sx={{
                                    fontWeight: 700,
                                    lineHeight: 1.25
                                }}>
                                {pack.organizationName}
                            </Typography>
                        </Stack>
                        <Chip
                            size="small"
                            icon={
                                activeSop.customActive ? (
                                    <PolicyRoundedIcon fontSize="small" />
                                ) : (
                                    <CheckCircleRoundedIcon fontSize="small" />
                                )
                            }
                            color={activeSop.customActive ? 'primary' : 'success'}
                            variant={activeSop.customActive ? 'filled' : 'outlined'}
                            label={activeSop.customActive ? copy.customOrgBadge : copy.shippedDefaultBadge}
                            data-testid={`${testId}-source-badge`}
                            sx={{ fontWeight: 700, height: 24 }}
                        />
                    </Stack>

                    <Stack
                        direction="row"
                        spacing={1.5}
                        useFlexGap
                        sx={{
                            flexWrap: "wrap",
                            mb: 0.5
                        }}>
                        {pack.siteName && (
                            <Typography
                                variant="caption"
                                sx={{
                                    fontWeight: 600,
                                    color: 'var(--sop-text-secondary)'
                                }}>
                                {pack.siteName}
                            </Typography>
                        )}
                        <Typography variant="caption" sx={{ color: 'var(--sop-text-secondary)' }}>
                            <strong>{copy.revisionLabel}:</strong> {pack.revision}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'var(--sop-text-secondary)' }}>
                            <strong>{copy.effectiveDateLabel}:</strong> {pack.effectiveDate}
                        </Typography>
                    </Stack>

                    {!compact && (
                        <Typography variant="body2" sx={{ color: 'var(--sop-text-secondary)', lineHeight: 1.45 }}>
                            {pack.summary}
                        </Typography>
                    )}
                </div>

                {!activeSop.customActive && !compact && (
                    <Alert severity="info" variant="outlined" sx={{ py: 0.5 }} data-testid={`${testId}-default-note`}>
                        <Typography variant="caption">{copy.fallbackNotice}</Typography>
                    </Alert>
                )}

                {/* Escalation & Contacts */}
                {!hideContacts && pack.contacts.length > 0 && (
                    <Box data-testid={`${testId}-contacts`}>
                        <Stack
                            direction="row"
                            spacing={0.75}
                            sx={{
                                alignItems: "center",
                                mb: 0.75
                            }}>
                            <ContactPhoneRoundedIcon fontSize="small" color="primary" aria-hidden="true" />
                            <Typography variant={compact ? 'caption' : 'subtitle2'} sx={{
                                fontWeight: 700
                            }}>
                                {copy.contactsHeading}
                            </Typography>
                        </Stack>
                        <div className="oscar-sop-contacts-grid">
                            {pack.contacts.map((contact, idx) => (
                                <div key={`${contact.role}-${idx}`} className="oscar-sop-contact-tile">
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            fontWeight: 800,
                                            display: 'block',
                                            lineHeight: 1.3
                                        }}>
                                        {contact.role}
                                    </Typography>
                                    {contact.channel && (
                                        <Typography
                                            variant="caption"
                                            sx={{ display: 'block', fontWeight: 600, mt: 0.25, opacity: 0.95 }}
                                        >
                                            {contact.channel}
                                        </Typography>
                                    )}
                                    {contact.whenToContact && (
                                        <Typography
                                            variant="caption"
                                            sx={{ display: 'block', mt: 0.35, lineHeight: 1.35, opacity: 0.9 }}
                                        >
                                            {contact.whenToContact}
                                        </Typography>
                                    )}
                                </div>
                            ))}
                        </div>
                    </Box>
                )}

                {/* Triage Scenarios */}
                <Box data-testid={`${testId}-scenarios`}>
                    <Stack
                        direction="row"
                        spacing={1}
                        sx={{
                            alignItems: "center",
                            justifyContent: "space-between",
                            mb: 0.75
                        }}>
                        <Typography variant={compact ? 'caption' : 'subtitle2'} sx={{
                            fontWeight: 700
                        }}>
                            {copy.scenariosHeading} ({visibleScenarios.length})
                        </Typography>
                        {(hasFilteredScenarios || (compact && showAllInCompact && focusSet.size > 0)) && (
                            <Button
                                type="button"
                                size="small"
                                variant="text"
                                onClick={() => setShowAllInCompact((prev) => !prev)}
                                data-testid={`${testId}-toggle-all-scenarios`}
                                sx={{ textTransform: 'none', fontSize: '0.74rem', minHeight: 24, py: 0 }}
                            >
                                {showAllInCompact ? copy.showFocusedScenariosBtn : copy.showAllScenariosBtn}
                            </Button>
                        )}
                    </Stack>

                    <Stack spacing={1}>
                        {visibleScenarios.map((scenario, idx) => {
                            const defaultOpen =
                                focusSet.has(scenario.id) || (!compact && idx === 0);
                            return (
                                <details
                                    key={scenario.id}
                                    className="oscar-sop-scenario"
                                    open={defaultOpen}
                                    data-testid={`${testId}-scenario-${scenario.id}`}
                                >
                                    <summary className="oscar-sop-scenario-summary">
                                        <span className="oscar-sop-scenario-title-group">
                                            <span
                                                className="oscar-sop-severity-badge"
                                                data-severity={scenario.severity}
                                            >
                                                {copy.severityLabels[scenario.severity] ?? scenario.severity}
                                            </span>
                                            <span>{scenario.title}</span>
                                        </span>
                                    </summary>
                                    <div className="oscar-sop-scenario-body">
                                        {scenario.summary && (
                                            <Typography
                                                variant="body2"
                                                sx={{ fontSize: compact ? '0.78rem' : '0.84rem', color: 'var(--sop-text-secondary)' }}
                                            >
                                                {scenario.summary}
                                            </Typography>
                                        )}
                                        {scenario.trigger && (
                                            <Typography variant="caption" sx={{ color: 'var(--sop-text-secondary)' }}>
                                                <strong>{copy.triggerLabel}</strong> {scenario.trigger}
                                            </Typography>
                                        )}
                                        {scenario.steps.length > 0 && (
                                            <Box>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        fontWeight: 700,
                                                        display: 'block',
                                                        mb: 0.5,
                                                        color: 'var(--sop-text)'
                                                    }}>
                                                    {copy.stepsHeading}
                                                </Typography>
                                                <ol className="oscar-sop-steps-list">
                                                    {scenario.steps.map((step, sIdx) => (
                                                        <li key={sIdx}>{step}</li>
                                                    ))}
                                                </ol>
                                            </Box>
                                        )}
                                        {scenario.doNot.length > 0 && (
                                            <div
                                                className="oscar-sop-donot-box"
                                                role="note"
                                                data-testid={`${testId}-donot-${scenario.id}`}
                                            >
                                                <div className="oscar-sop-donot-title">
                                                    <GppBadRoundedIcon sx={{ fontSize: 16 }} aria-hidden="true" />
                                                    <span>{copy.doNotHeading}</span>
                                                </div>
                                                <ul className="oscar-sop-donot-list">
                                                    {scenario.doNot.map((rule, rIdx) => (
                                                        <li key={rIdx}>{rule}</li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                        {scenario.recommendedCodes && scenario.recommendedCodes.length > 0 && (
                                            <Stack
                                                direction="row"
                                                spacing={0.5}
                                                useFlexGap
                                                sx={{
                                                    alignItems: "center",
                                                    flexWrap: "wrap"
                                                }}>
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        fontWeight: 700,
                                                        color: 'var(--sop-text-secondary)'
                                                    }}>
                                                    {copy.recommendedCodesLabel}
                                                </Typography>
                                                {scenario.recommendedCodes.map((code) => (
                                                    <Chip
                                                        key={code}
                                                        size="small"
                                                        variant="outlined"
                                                        label={formatCodeChip(code)}
                                                        sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }}
                                                    />
                                                ))}
                                            </Stack>
                                        )}
                                        {scenario.escalation && (
                                            <div className="oscar-sop-escalation-line">
                                                <strong>{copy.escalationLabel}</strong> {scenario.escalation}
                                            </div>
                                        )}
                                    </div>
                                </details>
                            );
                        })}
                    </Stack>
                </Box>

                {/* Disposition Codes 1-11 Practical Examples Table */}
                {pack.dispositionGuidance.length > 0 && (
                    <details
                        className="oscar-sop-scenario"
                        open={!compact || defaultOpenDispositionTable}
                        data-testid={`${testId}-disposition-table`}
                    >
                        <summary className="oscar-sop-scenario-summary">
                            <span>{copy.dispositionTableHeading}</span>
                        </summary>
                        <div className="oscar-sop-scenario-body">
                            <Typography variant="caption" sx={{ color: 'var(--sop-text-secondary)' }}>
                                {copy.dispositionTableSubtitle}
                            </Typography>
                            <TableContainer
                                component={Paper}
                                variant="outlined"
                                sx={{ maxInlineSize: '100%', overflowX: 'auto' }}
                            >
                                <Table size="small" aria-label={copy.dispositionTableHeading}>
                                    <TableHead>
                                        <TableRow>
                                            <TableCell sx={{ fontWeight: 700, minInlineSize: compact ? 110 : 170 }}>
                                                {copy.colCode}
                                            </TableCell>
                                            <TableCell sx={{ fontWeight: 700, minInlineSize: compact ? 140 : 200 }}>
                                                {copy.colWhenToUse}
                                            </TableCell>
                                            {!compact && (
                                                <TableCell sx={{ fontWeight: 700, minInlineSize: 180 }}>
                                                    {copy.colExample}
                                                </TableCell>
                                            )}
                                            <TableCell sx={{ fontWeight: 700, minInlineSize: compact ? 130 : 180 }}>
                                                {copy.colDoNotConfuse}
                                            </TableCell>
                                        </TableRow>
                                    </TableHead>
                                    <TableBody>
                                        {pack.dispositionGuidance.map((entry) => (
                                            <TableRow key={entry.code} hover>
                                                <TableCell sx={{ verticalAlign: 'top' }}>
                                                    <Stack spacing={0.4} sx={{
                                                        alignItems: "flex-start"
                                                    }}>
                                                        <Typography
                                                            variant="caption"
                                                            sx={{
                                                                fontWeight: 700,
                                                                lineHeight: 1.3
                                                            }}>
                                                            {resolveCodeLabel(entry.code, entry.label)}
                                                        </Typography>
                                                        {entry.group && (
                                                            <Chip
                                                                size="small"
                                                                variant="outlined"
                                                                color={getDispositionGroupColor(entry.canonicalGroup)}
                                                                label={entry.group}
                                                                sx={{ height: 18, fontSize: '0.66rem', fontWeight: 700 }}
                                                            />
                                                        )}
                                                    </Stack>
                                                </TableCell>
                                                <TableCell sx={{ verticalAlign: 'top' }}>
                                                    <Typography variant="caption" sx={{ display: 'block', lineHeight: 1.4 }}>
                                                        {entry.whenToUse}
                                                    </Typography>
                                                    {compact && entry.example && (
                                                        <Typography
                                                            variant="caption"
                                                            sx={{
                                                                color: "text.secondary",
                                                                display: 'block',
                                                                mt: 0.35,
                                                                fontStyle: 'italic',
                                                                lineHeight: 1.35
                                                            }}>
                                                            {entry.example}
                                                        </Typography>
                                                    )}
                                                </TableCell>
                                                {!compact && (
                                                    <TableCell sx={{ verticalAlign: 'top' }}>
                                                        <Typography variant="caption" sx={{ display: 'block', lineHeight: 1.4 }}>
                                                            {entry.example}
                                                        </Typography>
                                                    </TableCell>
                                                )}
                                                <TableCell sx={{ verticalAlign: 'top' }}>
                                                    <Typography
                                                        variant="caption"
                                                        sx={{
                                                            display: 'block',
                                                            lineHeight: 1.4,
                                                            color: entry.doNotConfuseWith ? 'var(--sop-danger-heading)' : 'text.secondary',
                                                            fontWeight: entry.doNotConfuseWith ? 600 : 400,
                                                        }}
                                                    >
                                                        {entry.doNotConfuseWith || '—'}
                                                    </Typography>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </TableContainer>
                        </div>
                    </details>
                )}
            </Stack>
        </div>
    );
}
