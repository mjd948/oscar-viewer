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
    Card,
    CardContent,
    Chip,
    Divider,
    FormControlLabel,
    IconButton,
    Stack,
    Switch,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    Tooltip,
    Typography,
    useTheme,
} from '@mui/material';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import EditNoteRoundedIcon from '@mui/icons-material/EditNoteRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import { Locale } from '@/app/contexts/LanguageContext';
import { getEnglishLocaleBundle, useLocaleBundle, useTrainingPack } from '@/lib/i18n/localeLoader';
import { interpolateTemplate } from '@/lib/i18n/localeRegistry';
import {
    ActiveSopResponse,
    containsUnsafeSopMarkup,
    getDefaultTrainingFlow,
    normalizeSopTrainingFlow,
    SOP_MAX_SITE_NOTE_LENGTH,
    SopTrainingFlowConfig,
} from '@/lib/data/oscar/DefaultSopPack';
import {
    getTrainingLabsForLocale,
    TRAINING_TRACKS,
} from '@/lib/data/oscar/TrainingCurriculum';
import {
    CoreTrainingTrackId,
    getOptionalModulePlacement,
    isDefaultTrainingFlow,
    isModuleAutoHiddenByFeatures,
    isTrainingFlowEqual,
    OPTIONAL_TRAINING_MODULES,
    resolveEffectiveCurriculum,
    setOptionalModulePlacement,
    TrainingModulePlacement,
} from '@/lib/data/oscar/training/flowResolver';
import { stripMarkdownAndIconTokens } from '@/lib/data/oscar/training/interactions';

export interface SopTrainingFlowCopy {
    cardTitle: string;
    cardSubtitle: string;
    autoHideLabel: string;
    autoHideStatusEnabled: string;
    autoHideStatusDisabled: string;
    autoHideStatusUnknown: string;
    modulesHeading: string;
    homeTrackOperator: string;
    homeTrackSupervisor: string;
    homeTrackAdmin: string;
    modeOptional: string;
    modeCore: string;
    modeHidden: string;
    autoHiddenBadge: string;
    summaryOperatorCore: string;
    summarySupervisorCore: string;
    summaryAdminCore: string;
    summarySpecialty: string;
    summaryHidden: string;
    summaryNotes: string;
    notesHeading: string;
    notesSubtitle: string;
    noteLabSelectLabel: string;
    noteInputLabel: string;
    noteInputPlaceholder: string;
    noteApplyBtn: string;
    noteClearBtn: string;
    noteCharsRemaining: string;
    noteUnsafeMarkupError: string;
    noteTooLongError: string;
    savedNotesEmpty: string;
    savedNotesHeading: string;
    deleteNoteAria: string;
    editNoteBtn: string;
    saveBtn: string;
    savingBtn: string;
    resetBtn: string;
    saveSuccessMsg: string;
    unsavedChangesHint: string;
}

export const DEFAULT_SOP_TRAINING_FLOW_COPY: SopTrainingFlowCopy = {
    cardTitle: 'Customize Site Training Flow',
    cardSubtitle:
        'Tailor OSCAR Training Coach to your site without editing JSON — hide optional equipment labs you do not operate (such as Cargo X-Ray / WCO UFF), promote site-mandatory modules into Core role tracks, or add per-lab site procedure notes.',
    autoHideLabel: 'Auto-hide labs for features disabled on this server',
    autoHideStatusEnabled:
        'Server check: Cargo X-Ray (WCO UFF) is currently Enabled on this server.',
    autoHideStatusDisabled:
        'Server check: Cargo X-Ray (WCO UFF) is currently Disabled on this server — auto-hide will hide Lab S.1 unless promoted to Core.',
    autoHideStatusUnknown:
        'Server check: Feature availability is reported automatically when connected to OSCAR 4.3.9+.',
    modulesHeading: 'Optional Workflow Modules (9 Specialty Labs)',
    homeTrackOperator: 'Operator',
    homeTrackSupervisor: 'Supervisor',
    homeTrackAdmin: 'Admin',
    modeOptional: 'Optional Specialty',
    modeCore: 'Promote to Core',
    modeHidden: 'Hide from Training',
    autoHiddenBadge: 'Auto-hidden (UFF disabled)',
    summaryOperatorCore: 'Operator Core: {count}',
    summarySupervisorCore: 'Supervisor Core: {count}',
    summaryAdminCore: 'Admin Core: {count}',
    summarySpecialty: 'Optional Specialty: {count}',
    summaryHidden: 'Hidden: {count}',
    summaryNotes: 'Site Notes: {count}',
    notesHeading: 'Per-Lab Site Procedure Notes',
    notesSubtitle:
        'Attach concise plain-text reminders (up to 500 characters) displayed inside the matching lab in Training Coach.',
    noteLabSelectLabel: 'Training Lab',
    noteInputLabel: 'Site Procedure Note (plain text, max 500 chars)',
    noteInputPlaceholder:
        'Example: Divert gamma alarms over 500 cps to Secondary Bay 2 and notify Gatehouse Lead on Channel 4.',
    noteApplyBtn: 'Apply Note',
    noteClearBtn: 'Clear',
    noteCharsRemaining: '{count} / 500',
    noteUnsafeMarkupError:
        'Site notes must be plain text only — HTML or script tags are not permitted.',
    noteTooLongError: 'Site note exceeds the 500-character limit.',
    savedNotesEmpty: 'No per-lab site notes added yet.',
    savedNotesHeading: 'Saved Site Notes ({count})',
    deleteNoteAria: 'Delete site note for {lab}',
    editNoteBtn: 'Edit',
    saveBtn: 'Save Training Flow',
    savingBtn: 'Saving Training Flow…',
    resetBtn: 'Reset Flow to Defaults',
    saveSuccessMsg: 'Saved site training flow customization.',
    unsavedChangesHint:
        'Unsaved training flow changes — click Save Training Flow to publish across all consoles.',
};

export interface SopTrainingFlowEditorProps {
    language: Locale;
    activeSop: ActiveSopResponse;
    busy: boolean;
    onSaveTrainingFlow: (nextFlow: SopTrainingFlowConfig, successMsg: string) => Promise<void>;
}

export default function SopTrainingFlowEditor({
    language,
    activeSop,
    busy,
    onSaveTrainingFlow,
}: SopTrainingFlowEditorProps) {
    const theme = useTheme();
    const isDark = theme.palette.mode === 'dark';
    const bundle = useLocaleBundle(language);
    const { loaded: trainingPackLoaded } = useTrainingPack(language);
    const enAdmin = getEnglishLocaleBundle().admin as Record<string, any>;

    const flowCopy: SopTrainingFlowCopy = React.useMemo(
        () => ({
            ...DEFAULT_SOP_TRAINING_FLOW_COPY,
            ...(enAdmin?.sopTrainingFlow ?? {}),
            ...((bundle.admin as Record<string, any>)?.sopTrainingFlow ?? {}),
        }),
        [bundle.admin, enAdmin],
    );

    const savedFlow = React.useMemo(
        () => normalizeSopTrainingFlow(activeSop.pack.trainingFlow),
        [activeSop.pack.trainingFlow],
    );

    const [draftFlow, setDraftFlow] = React.useState<SopTrainingFlowConfig>(savedFlow);
    const [selectedNoteLabId, setSelectedNoteLabId] = React.useState<string>('op-2');
    const [noteInput, setNoteInput] = React.useState<string>(
        () => savedFlow.siteNotesByLabId['op-2'] ?? '',
    );
    const [savingLocal, setSavingLocal] = React.useState<boolean>(false);

    // Resync draft whenever the persisted active SOP pack changes (load, upload, save, reset)
    React.useEffect(() => {
        setDraftFlow(savedFlow);
        setNoteInput((prev) => {
            const persisted = savedFlow.siteNotesByLabId[selectedNoteLabId];
            return persisted !== undefined ? persisted : '';
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [savedFlow]);

    const localizedLabs = React.useMemo(
        () => getTrainingLabsForLocale(language),
        [language, trainingPackLoaded],
    );
    const localizedLabById = React.useMemo(
        () => new Map(localizedLabs.map((l) => [l.id, l])),
        [localizedLabs],
    );

    const previewCurriculum = React.useMemo(
        () =>
            resolveEffectiveCurriculum(
                TRAINING_TRACKS,
                localizedLabs,
                draftFlow,
                activeSop.siteFeatures,
            ),
        [activeSop.siteFeatures, draftFlow, localizedLabs],
    );

    // Ensure selectedNoteLabId stays on a visible lab (defaulting to op-2 when available)
    React.useEffect(() => {
        if (
            previewCurriculum.labs.length > 0
            && !previewCurriculum.labs.some((l) => l.id === selectedNoteLabId)
        ) {
            const fallbackId = previewCurriculum.labs.some((l) => l.id === 'op-2')
                ? 'op-2'
                : previewCurriculum.labs[0]!.id;
            setSelectedNoteLabId(fallbackId);
            setNoteInput(draftFlow.siteNotesByLabId[fallbackId] ?? '');
        }
    }, [draftFlow.siteNotesByLabId, previewCurriculum.labs, selectedNoteLabId]);

    const handleSelectNoteLab = (labId: string) => {
        setSelectedNoteLabId(labId);
        setNoteInput(draftFlow.siteNotesByLabId[labId] ?? '');
    };

    const trimmedNote = noteInput.trim();
    const noteValidationError = React.useMemo(() => {
        if (!trimmedNote) return null;
        if (trimmedNote.length > SOP_MAX_SITE_NOTE_LENGTH) {
            return flowCopy.noteTooLongError;
        }
        if (containsUnsafeSopMarkup(trimmedNote)) {
            return flowCopy.noteUnsafeMarkupError;
        }
        return null;
    }, [flowCopy.noteTooLongError, flowCopy.noteUnsafeMarkupError, trimmedNote]);

    const handleApplyNote = () => {
        if (noteValidationError) return;
        setDraftFlow((prev) => {
            const nextNotes = { ...prev.siteNotesByLabId };
            if (trimmedNote) {
                nextNotes[selectedNoteLabId] = trimmedNote;
            } else {
                delete nextNotes[selectedNoteLabId];
            }
            return normalizeSopTrainingFlow({
                ...prev,
                siteNotesByLabId: nextNotes,
            });
        });
    };

    const handleClearCurrentNote = () => {
        setNoteInput('');
        setDraftFlow((prev) => {
            if (!(selectedNoteLabId in prev.siteNotesByLabId)) {
                return prev;
            }
            const nextNotes = { ...prev.siteNotesByLabId };
            delete nextNotes[selectedNoteLabId];
            return normalizeSopTrainingFlow({
                ...prev,
                siteNotesByLabId: nextNotes,
            });
        });
    };

    const handleDeleteSavedNote = (labId: string) => {
        setDraftFlow((prev) => {
            const nextNotes = { ...prev.siteNotesByLabId };
            delete nextNotes[labId];
            return normalizeSopTrainingFlow({
                ...prev,
                siteNotesByLabId: nextNotes,
            });
        });
        if (labId === selectedNoteLabId) {
            setNoteInput('');
        }
    };

    const handlePlacementChange = (labId: string, mode: TrainingModulePlacement | null) => {
        if (!mode) return;
        setDraftFlow((prev) => setOptionalModulePlacement(prev, labId, mode));
    };

    const handleToggleAutoHide = (checked: boolean) => {
        setDraftFlow((prev) =>
            normalizeSopTrainingFlow({
                ...prev,
                autoHideDisabledFeatures: checked,
            }),
        );
    };

    const handleResetDraft = () => {
        const def = getDefaultTrainingFlow();
        setDraftFlow(def);
        setNoteInput('');
    };

    const isDirty = !isTrainingFlowEqual(draftFlow, savedFlow);
    const isDefaultDraft = isDefaultTrainingFlow(draftFlow);
    const isSaving = busy || savingLocal;

    const handleSave = async () => {
        if (!isDirty || isSaving) return;
        setSavingLocal(true);
        try {
            await onSaveTrainingFlow(draftFlow, flowCopy.saveSuccessMsg);
        } finally {
            setSavingLocal(false);
        }
    };

    const homeTrackLabel = (trackId: CoreTrainingTrackId): string => {
        if (trackId === 'operator') return flowCopy.homeTrackOperator;
        if (trackId === 'supervisor') return flowCopy.homeTrackSupervisor;
        return flowCopy.homeTrackAdmin;
    };

    const operatorCount = previewCurriculum.labs.filter((l) => l.trackId === 'operator').length;
    const supervisorCount = previewCurriculum.labs.filter((l) => l.trackId === 'supervisor').length;
    const adminCount = previewCurriculum.labs.filter((l) => l.trackId === 'administrator').length;
    const specialtyCount = previewCurriculum.labs.filter((l) => l.trackId === 'specialty').length;
    const hiddenCount = previewCurriculum.hiddenLabIds.length;
    const savedNoteEntries = Object.entries(draftFlow.siteNotesByLabId);

    const serverFeatureStatusText =
        activeSop.siteFeatures?.cargoUffEnabled === true
            ? flowCopy.autoHideStatusEnabled
            : activeSop.siteFeatures?.cargoUffEnabled === false
                ? flowCopy.autoHideStatusDisabled
                : flowCopy.autoHideStatusUnknown;

    return (
        <Card variant="outlined" data-testid="sop-training-flow-editor">
            <CardContent>
                <Stack spacing={2}>
                    {/* Header */}
                    <Box>
                        <Stack
                            direction="row"
                            spacing={1}
                            sx={{
                                alignItems: "center",
                                mb: 0.5
                            }}>
                            <SchoolRoundedIcon color="primary" fontSize="small" aria-hidden="true" />
                            <Typography variant="h6" component="h2" sx={{ fontWeight: 700 }}>
                                {flowCopy.cardTitle}
                            </Typography>
                        </Stack>
                        <Typography
                            variant="body2"
                            sx={{
                                color: "text.secondary",
                                lineHeight: 1.45
                            }}>
                            {flowCopy.cardSubtitle}
                        </Typography>
                    </Box>

                    {/* Auto-Hide Disabled Features Switch */}
                    <Box
                        sx={{
                            p: 1.5,
                            borderRadius: 2,
                            bgcolor: isDark ? 'rgba(30, 41, 59, 0.72)' : '#f8fafc',
                            border: '1px solid',
                            borderColor: isDark ? '#334155' : '#cbd5e1',
                        }}
                    >
                        <FormControlLabel
                            control={
                                <Switch
                                    checked={draftFlow.autoHideDisabledFeatures}
                                    disabled={isSaving}
                                    onChange={(e) => handleToggleAutoHide(e.target.checked)}
                                    data-testid="sop-flow-autohide-toggle"
                                />
                            }
                            label={
                                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                    {flowCopy.autoHideLabel}
                                </Typography>
                            }
                            sx={{ m: 0 }}
                        />
                        <Typography
                            variant="caption"
                            data-testid="sop-flow-server-feature-status"
                            sx={{
                                color: "text.secondary",
                                display: 'block',
                                mt: 0.5,
                                paddingInlineStart: 1
                            }}>
                            {serverFeatureStatusText}
                        </Typography>
                    </Box>

                    {/* Live Curriculum Summary Chips */}
                    <Stack
                        direction="row"
                        spacing={1}
                        useFlexGap
                        data-testid="sop-flow-summary"
                        sx={{
                            flexWrap: "wrap"
                        }}
                    >
                        <Chip
                            size="small"
                            variant="outlined"
                            label={interpolateTemplate(flowCopy.summaryOperatorCore, { count: operatorCount })}
                            sx={{ fontWeight: 600 }}
                        />
                        <Chip
                            size="small"
                            variant="outlined"
                            label={interpolateTemplate(flowCopy.summarySupervisorCore, { count: supervisorCount })}
                            sx={{ fontWeight: 600 }}
                        />
                        <Chip
                            size="small"
                            variant="outlined"
                            label={interpolateTemplate(flowCopy.summaryAdminCore, { count: adminCount })}
                            sx={{ fontWeight: 600 }}
                        />
                        <Chip
                            size="small"
                            variant="outlined"
                            color={specialtyCount > 0 ? 'primary' : 'default'}
                            label={interpolateTemplate(flowCopy.summarySpecialty, { count: specialtyCount })}
                            sx={{ fontWeight: 600 }}
                        />
                        <Chip
                            size="small"
                            variant={hiddenCount > 0 ? 'filled' : 'outlined'}
                            color={hiddenCount > 0 ? 'warning' : 'default'}
                            label={interpolateTemplate(flowCopy.summaryHidden, { count: hiddenCount })}
                            sx={{ fontWeight: 600 }}
                        />
                        {savedNoteEntries.length > 0 && (
                            <Chip
                                size="small"
                                variant="outlined"
                                color="info"
                                label={interpolateTemplate(flowCopy.summaryNotes, { count: savedNoteEntries.length })}
                                sx={{ fontWeight: 600 }}
                            />
                        )}
                    </Stack>

                    <Divider />

                    {/* Compact List of All 9 Optional Workflow Modules */}
                    <Box>
                        <Typography variant="subtitle2" component="h3" sx={{ fontWeight: 700, mb: 1.25 }}>
                            {flowCopy.modulesHeading}
                        </Typography>
                        <Stack spacing={1}>
                            {OPTIONAL_TRAINING_MODULES.map((mod) => {
                                const lab = localizedLabById.get(mod.labId);
                                const labTitle = lab
                                    ? stripMarkdownAndIconTokens(lab.title)
                                    : mod.labId;
                                const placement = getOptionalModulePlacement(draftFlow, mod.labId);
                                const autoHidden =
                                    placement === 'optional'
                                    && isModuleAutoHiddenByFeatures(
                                        mod.labId,
                                        draftFlow,
                                        activeSop.siteFeatures,
                                    );
                                return (
                                    <Box
                                        key={mod.labId}
                                        data-testid={`sop-flow-row-${mod.labId}`}
                                        sx={{
                                            display: 'flex',
                                            flexWrap: 'wrap',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 1.25,
                                            px: 1.5,
                                            py: 1,
                                            borderRadius: 1.5,
                                            bgcolor: isDark ? 'rgba(15, 23, 42, 0.55)' : '#f8fafc',
                                            border: '1px solid',
                                            borderColor:
                                                placement === 'hidden' || autoHidden
                                                    ? (isDark ? '#b45309' : '#f59e0b')
                                                    : placement === 'core'
                                                        ? (isDark ? '#15803d' : '#86efac')
                                                        : (isDark ? '#334155' : '#e2e8f0'),
                                            minInlineSize: 0,
                                        }}
                                    >
                                        <Stack
                                            direction="row"
                                            spacing={1}
                                            useFlexGap
                                            sx={{
                                                alignItems: "center",
                                                flexWrap: "wrap",
                                                flex: '1 1 260px',
                                                minInlineSize: 0
                                            }}>
                                            <Chip
                                                size="small"
                                                variant="outlined"
                                                label={homeTrackLabel(mod.homeCoreTrack)}
                                                sx={{
                                                    height: 22,
                                                    fontSize: '0.72rem',
                                                    fontWeight: 700,
                                                    flexShrink: 0,
                                                    color: isDark ? '#e2e8f0' : '#0f172a',
                                                    borderColor: isDark ? '#64748b' : '#94a3b8',
                                                }}
                                            />
                                            <Typography
                                                variant="body2"
                                                sx={{
                                                    fontWeight: 600,
                                                    lineHeight: 1.35,
                                                    minInlineSize: 0,
                                                    color:
                                                        placement === 'hidden' || autoHidden
                                                            ? 'text.secondary'
                                                            : 'text.primary',
                                                    textDecoration:
                                                        placement === 'hidden' || autoHidden
                                                            ? 'line-through'
                                                            : 'none',
                                                }}
                                            >
                                                {labTitle}
                                            </Typography>
                                            {autoHidden && (
                                                <Chip
                                                    size="small"
                                                    color="warning"
                                                    variant="outlined"
                                                    label={flowCopy.autoHiddenBadge}
                                                    data-testid={`sop-flow-autohidden-${mod.labId}`}
                                                    sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }}
                                                />
                                            )}
                                        </Stack>

                                        <ToggleButtonGroup
                                            exclusive
                                            size="small"
                                            value={placement}
                                            disabled={isSaving}
                                            onChange={(_e, nextMode: TrainingModulePlacement | null) =>
                                                handlePlacementChange(mod.labId, nextMode)
                                            }
                                            aria-label={labTitle}
                                            data-testid={`sop-flow-mode-${mod.labId}`}
                                            sx={{
                                                flexShrink: 0,
                                                flexWrap: 'wrap',
                                                '& .MuiToggleButton-root': {
                                                    textTransform: 'none',
                                                    fontSize: '0.75rem',
                                                    fontWeight: 600,
                                                    px: 1.1,
                                                    py: 0.45,
                                                    whiteSpace: 'nowrap',
                                                    color: isDark ? '#e2e8f0' : '#1e293b',
                                                    borderColor: isDark ? '#475569' : '#cbd5e1',
                                                },
                                            }}
                                        >
                                            <ToggleButton
                                                value="optional"
                                                data-testid={`sop-flow-btn-${mod.labId}-optional`}
                                                sx={{
                                                    '&.Mui-selected, &.Mui-selected:hover': {
                                                        bgcolor: isDark ? '#1e3a8a' : '#dbeafe',
                                                        color: isDark ? '#eff6ff' : '#1e3a8a',
                                                        borderColor: isDark ? '#60a5fa' : '#2563eb',
                                                    },
                                                }}
                                            >
                                                {flowCopy.modeOptional}
                                            </ToggleButton>
                                            <ToggleButton
                                                value="core"
                                                data-testid={`sop-flow-btn-${mod.labId}-core`}
                                                sx={{
                                                    '&.Mui-selected, &.Mui-selected:hover': {
                                                        bgcolor: isDark ? '#14532d' : '#dcfce7',
                                                        color: isDark ? '#f0fdf4' : '#14532d',
                                                        borderColor: isDark ? '#4ade80' : '#15803d',
                                                    },
                                                }}
                                            >
                                                {flowCopy.modeCore}
                                            </ToggleButton>
                                            <ToggleButton
                                                value="hidden"
                                                data-testid={`sop-flow-btn-${mod.labId}-hidden`}
                                                sx={{
                                                    '&.Mui-selected, &.Mui-selected:hover': {
                                                        bgcolor: isDark ? '#7c2d12' : '#ffedd5',
                                                        color: isDark ? '#fff7ed' : '#7c2d12',
                                                        borderColor: isDark ? '#fb923c' : '#c2410c',
                                                    },
                                                }}
                                            >
                                                {flowCopy.modeHidden}
                                            </ToggleButton>
                                        </ToggleButtonGroup>
                                    </Box>
                                );
                            })}
                        </Stack>
                    </Box>

                    <Divider />

                    {/* Per-Lab Site Procedure Notes Section */}
                    <Box data-testid="sop-flow-notes-section">
                        <Stack
                            direction="row"
                            spacing={0.75}
                            sx={{
                                alignItems: "center",
                                mb: 0.5
                            }}>
                            <EditNoteRoundedIcon color="primary" fontSize="small" aria-hidden="true" />
                            <Typography variant="subtitle2" component="h3" sx={{ fontWeight: 700 }}>
                                {flowCopy.notesHeading}
                            </Typography>
                        </Stack>
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                display: 'block',
                                mb: 1.5
                            }}>
                            {flowCopy.notesSubtitle}
                        </Typography>

                        <Stack spacing={1.25}>
                            <TextField
                                select
                                size="small"
                                fullWidth
                                label={flowCopy.noteLabSelectLabel}
                                value={selectedNoteLabId}
                                disabled={isSaving}
                                onChange={(e) => handleSelectNoteLab(e.target.value)}
                                slotProps={{
                                    htmlInput: { 'data-testid': 'sop-flow-note-lab-select' },
                                    select: { native: true }
                                }}>
                                {previewCurriculum.labs.map((lab) => (
                                    <option key={lab.id} value={lab.id}>
                                        {`${lab.badge} ${stripMarkdownAndIconTokens(lab.title)}`}
                                    </option>
                                ))}
                            </TextField>

                            <TextField
                                multiline
                                minRows={2}
                                maxRows={4}
                                size="small"
                                fullWidth
                                label={flowCopy.noteInputLabel}
                                placeholder={flowCopy.noteInputPlaceholder}
                                value={noteInput}
                                disabled={isSaving}
                                error={Boolean(noteValidationError)}
                                helperText={
                                    noteValidationError
                                    ?? interpolateTemplate(flowCopy.noteCharsRemaining, {
                                        count: noteInput.length,
                                    })
                                }
                                onChange={(e) => setNoteInput(e.target.value)}
                                slotProps={{
                                    htmlInput: {
                                        maxLength: SOP_MAX_SITE_NOTE_LENGTH,
                                        'data-testid': 'sop-flow-note-input',
                                    }
                                }}
                            />

                            <Stack direction="row" spacing={1} useFlexGap sx={{
                                flexWrap: "wrap"
                            }}>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    color="primary"
                                    disabled={
                                        isSaving
                                        || Boolean(noteValidationError)
                                        || (trimmedNote === (draftFlow.siteNotesByLabId[selectedNoteLabId] ?? ''))
                                    }
                                    onClick={handleApplyNote}
                                    data-testid="sop-flow-note-apply-btn"
                                >
                                    {flowCopy.noteApplyBtn}
                                </Button>
                                {(noteInput.length > 0 || Boolean(draftFlow.siteNotesByLabId[selectedNoteLabId])) && (
                                    <Button
                                        type="button"
                                        size="small"
                                        variant="text"
                                        color="inherit"
                                        disabled={isSaving}
                                        onClick={handleClearCurrentNote}
                                        data-testid="sop-flow-note-clear-btn"
                                    >
                                        {flowCopy.noteClearBtn}
                                    </Button>
                                )}
                            </Stack>

                            {savedNoteEntries.length === 0 ? (
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        fontStyle: 'italic'
                                    }}>
                                    {flowCopy.savedNotesEmpty}
                                </Typography>
                            ) : (
                                <Box>
                                    <Typography
                                        variant="caption"
                                        sx={{ display: 'block', fontWeight: 700, mb: 0.75, color: 'text.secondary' }}
                                    >
                                        {interpolateTemplate(flowCopy.savedNotesHeading, {
                                            count: savedNoteEntries.length,
                                        })}
                                    </Typography>
                                    <Stack spacing={0.75}>
                                        {savedNoteEntries.map(([labId, noteText]) => {
                                            const resolved = previewCurriculum.labs.find((l) => l.id === labId);
                                            const fallbackLab = localizedLabById.get(labId);
                                            const badge = resolved?.badge ?? fallbackLab?.badge ?? labId;
                                            const title = resolved
                                                ? stripMarkdownAndIconTokens(resolved.title)
                                                : fallbackLab
                                                    ? stripMarkdownAndIconTokens(fallbackLab.title)
                                                    : labId;
                                            const labelText = `${badge} ${title}`;
                                            return (
                                                <Box
                                                    key={labId}
                                                    data-testid={`sop-flow-saved-note-${labId}`}
                                                    sx={{
                                                        display: 'flex',
                                                        alignItems: 'flex-start',
                                                        justifyContent: 'space-between',
                                                        gap: 1,
                                                        px: 1.25,
                                                        py: 0.9,
                                                        borderRadius: 1.5,
                                                        bgcolor: isDark ? '#172554' : '#eff6ff',
                                                        border: '1px solid',
                                                        borderColor: isDark ? '#3b82f6' : '#93c5fd',
                                                        borderInlineStartWidth: '4px',
                                                    }}
                                                >
                                                    <Box sx={{ minInlineSize: 0, flex: 1 }}>
                                                        <Typography
                                                            variant="caption"
                                                            sx={{
                                                                display: 'block',
                                                                fontWeight: 700,
                                                                color: isDark ? '#bfdbfe' : '#1e3a8a',
                                                            }}
                                                        >
                                                            {labelText}
                                                        </Typography>
                                                        <Typography
                                                            variant="body2"
                                                            sx={{
                                                                fontSize: '0.82rem',
                                                                lineHeight: 1.4,
                                                                color: isDark ? '#f8fafc' : '#0f172a',
                                                                overflowWrap: 'anywhere',
                                                            }}
                                                        >
                                                            {noteText}
                                                        </Typography>
                                                    </Box>
                                                    <Stack
                                                        direction="row"
                                                        spacing={0.25}
                                                        sx={{
                                                            alignItems: "center",
                                                            flexShrink: 0
                                                        }}>
                                                        <Button
                                                            type="button"
                                                            size="small"
                                                            variant="text"
                                                            disabled={isSaving}
                                                            onClick={() => handleSelectNoteLab(labId)}
                                                            sx={{ minWidth: 'auto', px: 0.75, fontSize: '0.75rem' }}
                                                        >
                                                            {flowCopy.editNoteBtn}
                                                        </Button>
                                                        <Tooltip
                                                            title={interpolateTemplate(flowCopy.deleteNoteAria, {
                                                                lab: labelText,
                                                            })}
                                                        >
                                                            <span>
                                                                <IconButton
                                                                    type="button"
                                                                    size="small"
                                                                    color="error"
                                                                    disabled={isSaving}
                                                                    aria-label={interpolateTemplate(
                                                                        flowCopy.deleteNoteAria,
                                                                        { lab: labelText },
                                                                    )}
                                                                    onClick={() => handleDeleteSavedNote(labId)}
                                                                    data-testid={`sop-flow-note-delete-${labId}`}
                                                                >
                                                                    <DeleteOutlineRoundedIcon fontSize="small" />
                                                                </IconButton>
                                                            </span>
                                                        </Tooltip>
                                                    </Stack>
                                                </Box>
                                            );
                                        })}
                                    </Stack>
                                </Box>
                            )}
                        </Stack>
                    </Box>

                    {isDirty && (
                        <Alert severity="info" variant="outlined" sx={{ py: 0.35 }}>
                            <Typography variant="caption" sx={{ fontWeight: 600 }}>
                                {flowCopy.unsavedChangesHint}
                            </Typography>
                        </Alert>
                    )}

                    {/* Save & Reset Action Footer */}
                    <Stack direction="row" spacing={1.25} useFlexGap sx={{
                        flexWrap: "wrap"
                    }}>
                        <Button
                            type="button"
                            variant="contained"
                            color="primary"
                            size="small"
                            startIcon={<SaveRoundedIcon aria-hidden="true" />}
                            disabled={!isDirty || isSaving}
                            onClick={() => void handleSave()}
                            data-testid="sop-flow-save-btn"
                        >
                            {isSaving ? flowCopy.savingBtn : flowCopy.saveBtn}
                        </Button>
                        <Button
                            type="button"
                            variant="outlined"
                            color="warning"
                            size="small"
                            startIcon={<RestartAltRoundedIcon aria-hidden="true" />}
                            disabled={isSaving || isDefaultDraft}
                            onClick={handleResetDraft}
                            data-testid="sop-flow-reset-btn"
                        >
                            {flowCopy.resetBtn}
                        </Button>
                    </Stack>
                </Stack>
            </CardContent>
        </Card>
    );
}
