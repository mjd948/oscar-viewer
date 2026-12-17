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
    CircularProgress,
    Divider,
    FormControlLabel,
    InputAdornment,
    Paper,
    Stack,
    Switch,
    TextField,
    Typography,
    useTheme,
} from '@mui/material';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import SaveRoundedIcon from '@mui/icons-material/SaveRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import ClearRoundedIcon from '@mui/icons-material/ClearRounded';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import BlockRoundedIcon from '@mui/icons-material/BlockRounded';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import { useLanguage } from '@/app/contexts/LanguageContext';
import {
    buildDiagnosticsDeltaPack,
    DiagnosticsExportPack,
    DiagnosticsRuleCatalogItem,
    DiagnosticsRuleParamCatalogItem,
    fetchDiagnosticsExportPack,
    isDiagnosticsRuleParamModified,
    RuntimeExtensionsFullStatus,
    submitRuntimeExtensionAction,
    toBooleanRuleParam,
    uploadDiagnosticsRulePackJson,
    validateDiagnosticsRuleParam,
} from '@/lib/data/oscar/RuntimeExtensionsApi';
import {
    localizeDiagnosticRule,
    localizeDiagnosticRuleParam,
} from '@/lib/data/oscar/DiagnosticsRuleTranslations';
import './RuntimeExtensionsManager.css';

export interface DiagnosticsVisualRuleEditorProps {
    /** Only load the active catalog while the Diagnostics tab is visible (defaults to true for standalone usage). */
    active?: boolean;
    /** Optional callback notified with refreshed RuntimeExtensionsFullStatus after save or reset. */
    onStatusUpdated?: (status: RuntimeExtensionsFullStatus) => void;
    /** Optional nonce incremented by parent when external raw uploads/resets occur. */
    refreshNonce?: number;
}

type RuleFilterMode = 'all' | 'modified' | 'disabled';

function buildInitialDraftState(catalog: DiagnosticsRuleCatalogItem[]): {
    enabledMap: Record<string, boolean>;
    paramsMap: Record<string, Record<string, string | boolean>>;
} {
    const enabledMap: Record<string, boolean> = {};
    const paramsMap: Record<string, Record<string, string | boolean>> = {};
    for (const rule of catalog) {
        enabledMap[rule.ruleId] = rule.enabled !== false;
        const pMap: Record<string, string | boolean> = {};
        for (const param of rule.parameters ?? []) {
            if (param.type === 'BOOLEAN') {
                pMap[param.name] = toBooleanRuleParam(param.effectiveValue);
            } else {
                pMap[param.name] = String(param.effectiveValue ?? param.defaultValue ?? '');
            }
        }
        paramsMap[rule.ruleId] = pMap;
    }
    return { enabledMap, paramsMap };
}

function formatDefaultParamValue(
    param: DiagnosticsRuleParamCatalogItem,
    onLabel: string,
    offLabel: string,
    localizedUnit?: string
): string {
    if (param.type === 'BOOLEAN') {
        return toBooleanRuleParam(param.defaultValue) ? onLabel : offLabel;
    }
    const base = String(param.defaultValue);
    const unit = localizedUnit !== undefined ? localizedUnit : param.unit;
    return unit ? `${base} ${unit}` : base;
}

export default function DiagnosticsVisualRuleEditor({
    active = true,
    onStatusUpdated,
    refreshNonce = 0,
}: DiagnosticsVisualRuleEditorProps) {
    const { language, t } = useLanguage();
    const theme = useTheme();
    const idPrefix = React.useId();
    const formHeadingId = `${idPrefix}-heading`;
    const resetDialogTitleId = `${idPrefix}-reset-dialog-title`;

    const [packMeta, setPackMeta] = React.useState<DiagnosticsExportPack | null>(null);
    const [catalog, setCatalog] = React.useState<DiagnosticsRuleCatalogItem[]>([]);
    const [draftEnabled, setDraftEnabled] = React.useState<Record<string, boolean>>({});
    const [draftParams, setDraftParams] = React.useState<Record<string, Record<string, string | boolean>>>({});
    const [initialSnapshotJson, setInitialSnapshotJson] = React.useState<string>('');

    const [loading, setLoading] = React.useState<boolean>(false);
    const [saving, setSaving] = React.useState<boolean>(false);
    const [resetting, setResetting] = React.useState<boolean>(false);
    const [loadError, setLoadError] = React.useState<string | null>(null);
    const [actionError, setActionError] = React.useState<string | null>(null);
    const [actionSuccess, setActionSuccess] = React.useState<string | null>(null);

    const [searchQuery, setSearchQuery] = React.useState<string>('');
    const [filterMode, setFilterMode] = React.useState<RuleFilterMode>('all');

    const resetDialogRef = React.useRef<HTMLDialogElement | null>(null);
    const paramInputRefs = React.useRef<Record<string, HTMLInputElement | null>>({});

    const loadCatalog = React.useCallback(
        async (signal?: AbortSignal) => {
            setLoading(true);
            setLoadError(null);
            try {
                const pack = await fetchDiagnosticsExportPack({ signal });
                if (signal?.aborted) return;
                const rules = Array.isArray(pack.activeRuleCatalog) ? pack.activeRuleCatalog : [];
                const initial = buildInitialDraftState(rules);
                setPackMeta(pack);
                setCatalog(rules);
                setDraftEnabled(initial.enabledMap);
                setDraftParams(initial.paramsMap);
                setInitialSnapshotJson(JSON.stringify(initial));
            } catch (err: any) {
                if (signal?.aborted || err?.name === 'AbortError') return;
                setLoadError(
                    t('diagRuleEditorLoadError', {
                        error: err?.message || 'HTTP error',
                    })
                );
            } finally {
                if (!signal?.aborted) {
                    setLoading(false);
                }
            }
        },
        [t]
    );

    React.useEffect(() => {
        if (!active) return;
        const controller = new AbortController();
        void loadCatalog(controller.signal);
        return () => controller.abort();
    }, [active, refreshNonce, loadCatalog]);

    // Compute live validation errors across every parameter of every rule
    const validationErrors = React.useMemo(() => {
        const errors: Record<string, string> = {};
        for (const rule of catalog) {
            const ruleDraft = draftParams[rule.ruleId] ?? {};
            for (const param of rule.parameters ?? []) {
                const rawVal = Object.prototype.hasOwnProperty.call(ruleDraft, param.name)
                    ? ruleDraft[param.name]
                    : param.type === 'BOOLEAN'
                        ? toBooleanRuleParam(param.effectiveValue)
                        : String(param.effectiveValue ?? '');
                const check = validateDiagnosticsRuleParam(param, rawVal);
                if (!check.valid) {
                    const key = `${rule.ruleId}::${param.name}`;
                    switch (check.errorCode) {
                        case 'required':
                            errors[key] = t('diagRuleEditorErrRequired');
                            break;
                        case 'notNumber':
                            errors[key] = t('diagRuleEditorErrNotNumber');
                            break;
                        case 'notInteger':
                            errors[key] = t('diagRuleEditorErrNotInteger');
                            break;
                        case 'belowMin':
                            errors[key] = t('diagRuleEditorErrBelowMin', { min: check.min ?? 0 });
                            break;
                        case 'aboveMax':
                            errors[key] = t('diagRuleEditorErrAboveMax', { max: check.max ?? 0 });
                            break;
                        default:
                            errors[key] = t('diagRuleEditorErrNotNumber');
                            break;
                    }
                }
            }
        }
        return errors;
    }, [catalog, draftParams, t]);

    const invalidKeys = React.useMemo(() => Object.keys(validationErrors), [validationErrors]);
    const hasValidationErrors = invalidKeys.length > 0;

    // Live per-rule & aggregate diff counts against shipped built-in defaults
    const diffSummary = React.useMemo(() => {
        let disabledCount = 0;
        let overriddenParamCount = 0;
        const modifiedRuleIds = new Set<string>();
        const disabledRuleIds = new Set<string>();

        for (const rule of catalog) {
            const isEnabled = draftEnabled[rule.ruleId] ?? rule.enabled !== false;
            if (!isEnabled) {
                disabledCount += 1;
                disabledRuleIds.add(rule.ruleId);
                modifiedRuleIds.add(rule.ruleId);
            }
            const ruleDraft = draftParams[rule.ruleId] ?? {};
            for (const param of rule.parameters ?? []) {
                const rawVal = Object.prototype.hasOwnProperty.call(ruleDraft, param.name)
                    ? ruleDraft[param.name]
                    : param.type === 'BOOLEAN'
                        ? toBooleanRuleParam(param.effectiveValue)
                        : String(param.effectiveValue ?? '');
                if (isDiagnosticsRuleParamModified(param, rawVal)) {
                    overriddenParamCount += 1;
                    modifiedRuleIds.add(rule.ruleId);
                }
            }
        }

        return {
            disabledCount,
            overriddenParamCount,
            modifiedRuleIds,
            disabledRuleIds,
        };
    }, [catalog, draftEnabled, draftParams]);

    const hasUnsavedChanges = React.useMemo(() => {
        if (!initialSnapshotJson) return false;
        return JSON.stringify({ enabledMap: draftEnabled, paramsMap: draftParams }) !== initialSnapshotJson;
    }, [draftEnabled, draftParams, initialSnapshotJson]);

    const filteredCatalog = React.useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return catalog.filter((rule) => {
            if (filterMode === 'modified' && !diffSummary.modifiedRuleIds.has(rule.ruleId)) {
                return false;
            }
            if (filterMode === 'disabled' && !diffSummary.disabledRuleIds.has(rule.ruleId)) {
                return false;
            }
            if (!q) return true;
            const localizedRule = localizeDiagnosticRule(rule, language);
            const paramText = (rule.parameters ?? [])
                .map((p) => {
                    const locParam = localizeDiagnosticRuleParam(rule.ruleId, p, language);
                    return `${p.name} ${p.description} ${p.unit} ${locParam.description} ${locParam.unit}`;
                })
                .join(' ');
            const haystack = `${rule.displayName} ${localizedRule.displayName} ${rule.ruleId} ${rule.targetDtc} ${rule.description} ${localizedRule.description} ${paramText}`.toLowerCase();
            return haystack.includes(q);
        });
    }, [catalog, diffSummary, filterMode, language, searchQuery]);

    const handleToggleRule = (ruleId: string, enabled: boolean) => {
        setActionError(null);
        setActionSuccess(null);
        setDraftEnabled((prev) => ({ ...prev, [ruleId]: enabled }));
    };

    const handleParamChange = (ruleId: string, paramName: string, value: string | boolean) => {
        setActionError(null);
        setActionSuccess(null);
        setDraftParams((prev) => ({
            ...prev,
            [ruleId]: {
                ...(prev[ruleId] ?? {}),
                [paramName]: value,
            },
        }));
    };

    const handleResetSingleRule = (rule: DiagnosticsRuleCatalogItem) => {
        setActionError(null);
        setActionSuccess(null);
        setDraftEnabled((prev) => ({ ...prev, [rule.ruleId]: true }));
        const defaultsForRule: Record<string, string | boolean> = {};
        for (const param of rule.parameters ?? []) {
            defaultsForRule[param.name] =
                param.type === 'BOOLEAN'
                    ? toBooleanRuleParam(param.defaultValue)
                    : String(param.defaultValue ?? '');
        }
        setDraftParams((prev) => ({ ...prev, [rule.ruleId]: defaultsForRule }));
    };

    const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setActionError(null);
        setActionSuccess(null);

        if (hasValidationErrors) {
            setActionError(t('diagRuleEditorValidationSummary', { count: invalidKeys.length }));
            const firstKey = invalidKeys[0];
            if (firstKey) {
                paramInputRefs.current[firstKey]?.focus();
            }
            return;
        }

        const deltaPack = buildDiagnosticsDeltaPack(
            packMeta ?? {},
            catalog,
            draftEnabled,
            draftParams
        );

        setSaving(true);
        try {
            const updatedStatus = await uploadDiagnosticsRulePackJson(
                deltaPack,
                'oscar-site-diagnostics-pack.json'
            );
            onStatusUpdated?.(updatedStatus);
            const overrideCount = Object.values(deltaPack.ruleParameterOverrides).reduce(
                (sum, paramsObj) => sum + Object.keys(paramsObj).length,
                0
            );
            setActionSuccess(
                t('diagRuleEditorSaveSuccess', {
                    disabled: deltaPack.disabledRuleIds.length,
                    overridden: overrideCount,
                })
            );
            await loadCatalog();
        } catch (err: any) {
            setActionError(
                t('diagRuleEditorSaveError', {
                    error: err?.message || 'HTTP error',
                })
            );
        } finally {
            setSaving(false);
        }
    };

    const openResetAllDialog = () => {
        const dlg = resetDialogRef.current;
        if (dlg && typeof dlg.showModal === 'function' && !dlg.open) {
            dlg.returnValue = '';
            dlg.showModal();
        }
    };

    const handleResetDialogClose = async () => {
        const dlg = resetDialogRef.current;
        const choice = dlg?.returnValue || '';
        if (dlg) {
            dlg.returnValue = '';
        }
        if (choice !== 'confirm') {
            return;
        }
        setActionError(null);
        setActionSuccess(null);
        setResetting(true);
        try {
            const updatedStatus = await submitRuntimeExtensionAction('diagnostics', { action: 'reset' });
            onStatusUpdated?.(updatedStatus);
            setActionSuccess(t('diagRuleEditorResetAllSuccess'));
            await loadCatalog();
        } catch (err: any) {
            setActionError(
                t('diagRuleEditorResetError', {
                    error: err?.message || 'HTTP error',
                })
            );
        } finally {
            setResetting(false);
        }
    };

    const buildRangeHelperText = (param: DiagnosticsRuleParamCatalogItem): string => {
        const parts: string[] = [];
        if (param.minValue !== null && param.maxValue !== null) {
            parts.push(t('diagRuleEditorRangeHelper', { min: param.minValue, max: param.maxValue }));
        } else if (param.minValue !== null) {
            parts.push(t('diagRuleEditorRangeMinHelper', { min: param.minValue }));
        } else if (param.maxValue !== null) {
            parts.push(t('diagRuleEditorRangeMaxHelper', { max: param.maxValue }));
        }
        if (param.type === 'INT') {
            parts.push(t('diagRuleEditorIntegerHelper'));
        }
        return parts.join(' · ');
    };

    const totalModifiedCount = diffSummary.disabledCount + diffSummary.overriddenParamCount;
    const isBusy = loading || saving || resetting;

    return (
        <Card
            variant="outlined"
            data-testid="diagnostics-visual-rule-editor"
            sx={{ borderRadius: 2 }}
        >
            <CardContent>
                <Box component="form" onSubmit={handleSave} aria-labelledby={formHeadingId} noValidate>
                    {/* Header & primary action bar */}
                    <Stack
                        direction={{ xs: 'column', lg: 'row' }}
                        spacing={1.5}
                        sx={{
                            justifyContent: "space-between",
                            alignItems: { xs: 'flex-start', lg: 'center' },
                            mb: 1.5
                        }}>
                        <Stack
                            direction="row"
                            spacing={1.25}
                            sx={{
                                alignItems: "flex-start",
                                minInlineSize: 0
                            }}>
                            <TuneRoundedIcon color="primary" sx={{ mt: 0.25 }} aria-hidden="true" />
                            <Box sx={{ minInlineSize: 0 }}>
                                <Typography id={formHeadingId} variant="h6" component="h2" sx={{
                                    fontWeight: 700
                                }}>
                                    {t('diagRuleEditorTitle')}
                                </Typography>
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>
                                    {t('diagRuleEditorSubtitle')}
                                </Typography>
                            </Box>
                        </Stack>

                        <Stack
                            direction="row"
                            spacing={1}
                            useFlexGap
                            sx={{
                                alignItems: "center",
                                flexWrap: "wrap"
                            }}>
                            <Chip
                                size="small"
                                color={totalModifiedCount > 0 ? 'primary' : 'default'}
                                variant={totalModifiedCount > 0 ? 'filled' : 'outlined'}
                                icon={
                                    totalModifiedCount > 0
                                        ? <EditRoundedIcon aria-hidden="true" />
                                        : <CheckCircleOutlineRoundedIcon aria-hidden="true" />
                                }
                                label={t('diagRuleEditorModifiedSummary', {
                                    disabled: diffSummary.disabledCount,
                                    overridden: diffSummary.overriddenParamCount,
                                })}
                                data-testid="visual-editor-modified-count"
                                sx={{ fontWeight: 600 }}
                            />
                            {hasUnsavedChanges && (
                                <Chip
                                    size="small"
                                    color="warning"
                                    variant="outlined"
                                    label={t('diagRuleEditorUnsavedChanges')}
                                    data-testid="visual-editor-unsaved-chip"
                                />
                            )}
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                startIcon={<RefreshRoundedIcon aria-hidden="true" />}
                                disabled={isBusy}
                                onClick={() => void loadCatalog()}
                                data-testid="visual-editor-refresh-btn"
                            >
                                {t('diagRuleEditorRefreshBtn')}
                            </Button>
                            <Button
                                type="button"
                                size="small"
                                variant="outlined"
                                color="warning"
                                startIcon={<RestartAltRoundedIcon aria-hidden="true" />}
                                disabled={isBusy}
                                onClick={openResetAllDialog}
                                data-testid="visual-editor-reset-all-btn"
                            >
                                {t('diagRuleEditorResetAllBtn')}
                            </Button>
                            <Button
                                type="submit"
                                size="small"
                                variant="contained"
                                color="primary"
                                startIcon={
                                    saving
                                        ? <CircularProgress size={16} color="inherit" aria-hidden="true" />
                                        : <SaveRoundedIcon aria-hidden="true" />
                                }
                                disabled={isBusy || hasValidationErrors || catalog.length === 0}
                                data-testid="visual-editor-save-btn"
                            >
                                {saving ? t('diagRuleEditorSavingBtn') : t('diagRuleEditorSaveBtn')}
                            </Button>
                        </Stack>
                    </Stack>

                    {/* Alerts & live announcements */}
                    {loadError && (
                        <Alert severity="error" role="alert" sx={{ mb: 1.5 }} data-testid="visual-editor-load-error">
                            {loadError}
                        </Alert>
                    )}
                    {actionError && (
                        <Alert severity="error" role="alert" sx={{ mb: 1.5 }} data-testid="visual-editor-action-error">
                            {actionError}
                        </Alert>
                    )}
                    {hasValidationErrors && !actionError && (
                        <Alert severity="warning" role="alert" sx={{ mb: 1.5 }} data-testid="visual-editor-validation-alert">
                            {t('diagRuleEditorValidationSummary', { count: invalidKeys.length })}
                        </Alert>
                    )}
                    {actionSuccess && (
                        <Alert
                            severity="success"
                            role="status"
                            aria-live="polite"
                            sx={{ mb: 1.5 }}
                            data-testid="visual-editor-action-success"
                        >
                            {actionSuccess}
                        </Alert>
                    )}

                    <Divider sx={{ mb: 1.75 }} />

                    {/* Search & filter controls wrapped in semantic <search> landmark */}
                    <Box
                        component="search"
                        aria-label={t('diagRuleEditorSearchRegionLabel')}
                        sx={{ mb: 2 }}
                    >
                        <Stack
                            direction={{ xs: 'column', md: 'row' }}
                            spacing={1.25}
                            sx={{
                                alignItems: { xs: 'stretch', md: 'center' },
                                justifyContent: "space-between"
                            }}>
                            <TextField
                                size="small"
                                label={t('diagRuleEditorSearchLabel')}
                                placeholder={t('diagRuleEditorSearchPlaceholder')}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                sx={{ minInlineSize: { xs: '100%', md: 320 }, flex: '1 1 320px', maxInlineSize: 480 }}
                                slotProps={{
                                    input: {
                                        startAdornment: (
                                            <InputAdornment position="start">
                                                <SearchRoundedIcon fontSize="small" aria-hidden="true" />
                                            </InputAdornment>
                                        ),
                                        endAdornment: searchQuery ? (
                                            <InputAdornment position="end">
                                                <Button
                                                    type="button"
                                                    size="small"
                                                    onClick={() => setSearchQuery('')}
                                                    aria-label={t('diagRuleEditorCancelBtn')}
                                                    sx={{ minInlineSize: 28, p: 0.5 }}
                                                >
                                                    <ClearRoundedIcon fontSize="small" aria-hidden="true" />
                                                </Button>
                                            </InputAdornment>
                                        ) : undefined,
                                    },

                                    htmlInput: {
                                        'data-testid': 'visual-editor-search-input',
                                        autoCorrect: 'off',
                                        autoCapitalize: 'none',
                                        spellCheck: false,
                                    }
                                }} />

                            <Stack
                                direction="row"
                                spacing={0.75}
                                useFlexGap
                                sx={{
                                    alignItems: "center",
                                    flexWrap: "wrap"
                                }}>
                                {(
                                    [
                                        {
                                            id: 'all' as const,
                                            label: t('diagRuleEditorFilterAll', { count: catalog.length }),
                                            testId: 'visual-editor-filter-all',
                                        },
                                        {
                                            id: 'modified' as const,
                                            label: t('diagRuleEditorFilterModified', {
                                                count: diffSummary.modifiedRuleIds.size,
                                            }),
                                            testId: 'visual-editor-filter-modified',
                                        },
                                        {
                                            id: 'disabled' as const,
                                            label: t('diagRuleEditorFilterDisabled', {
                                                count: diffSummary.disabledRuleIds.size,
                                            }),
                                            testId: 'visual-editor-filter-disabled',
                                        },
                                    ]
                                ).map((btn) => {
                                    const selected = filterMode === btn.id;
                                    return (
                                        <Button
                                            key={btn.id}
                                            type="button"
                                            size="small"
                                            variant={selected ? 'contained' : 'outlined'}
                                            color={selected ? 'primary' : 'inherit'}
                                            aria-pressed={selected}
                                            onClick={() => setFilterMode(btn.id)}
                                            data-testid={btn.testId}
                                            sx={{
                                                borderRadius: '999px',
                                                textTransform: 'none',
                                                fontWeight: 600,
                                                minBlockSize: 32,
                                                '@media (pointer: coarse)': { minBlockSize: 44 },
                                            }}
                                        >
                                            {btn.label}
                                        </Button>
                                    );
                                })}
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        ms: 0.5
                                    }}>
                                    {t('diagRuleEditorShowingCount', {
                                        shown: filteredCatalog.length,
                                        total: catalog.length,
                                    })}
                                </Typography>
                            </Stack>
                        </Stack>
                    </Box>

                    {/* Body: loading, empty, or rule cards */}
                    {loading && catalog.length === 0 ? (
                        <Stack
                            direction="row"
                            spacing={1.5}
                            sx={{
                                alignItems: "center",
                                py: 3
                            }}>
                            <CircularProgress size={20} aria-hidden="true" />
                            <Typography variant="body2" sx={{
                                color: "text.secondary"
                            }}>
                                {t('diagRuleEditorLoading')}
                            </Typography>
                        </Stack>
                    ) : catalog.length === 0 ? (
                        <Alert severity="info" data-testid="visual-editor-empty-catalog">
                            {t('diagRuleEditorEmptyCatalog')}
                        </Alert>
                    ) : filteredCatalog.length === 0 ? (
                        <Alert severity="info" data-testid="visual-editor-no-matches">
                            {t('diagRuleEditorNoMatches')}
                        </Alert>
                    ) : (
                        <Stack spacing={1.5} data-testid="visual-editor-rule-list">
                            {filteredCatalog.map((rule) => {
                                const isEnabled = draftEnabled[rule.ruleId] ?? rule.enabled !== false;
                                const isRuleModified = diffSummary.modifiedRuleIds.has(rule.ruleId);
                                const ruleDraft = draftParams[rule.ruleId] ?? {};
                                const ruleHeadingId = `${idPrefix}-rule-${rule.ruleId}`;
                                const localizedRule = localizeDiagnosticRule(rule, language);

                                return (
                                    <Paper
                                        key={rule.ruleId}
                                        variant="outlined"
                                        data-testid={`visual-rule-card-${rule.ruleId}`}
                                        sx={{
                                            p: 1.75,
                                            borderRadius: 1.5,
                                            borderColor: !isEnabled
                                                ? 'warning.main'
                                                : isRuleModified
                                                    ? 'primary.main'
                                                    : 'divider',
                                            borderInlineStartWidth: isRuleModified ? 4 : 1,
                                            opacity: isEnabled ? 1 : 0.85,
                                        }}
                                    >
                                        <Stack spacing={1.25}>
                                            {/* Rule card header */}
                                            <Stack
                                                direction={{ xs: 'column', sm: 'row' }}
                                                spacing={1}
                                                sx={{
                                                    justifyContent: "space-between",
                                                    alignItems: { xs: 'flex-start', sm: 'center' }
                                                }}>
                                                <Box sx={{ minInlineSize: 0 }}>
                                                    <Stack
                                                        direction="row"
                                                        spacing={0.75}
                                                        useFlexGap
                                                        sx={{
                                                            alignItems: "center",
                                                            flexWrap: "wrap"
                                                        }}>
                                                        <Typography
                                                            id={ruleHeadingId}
                                                            variant="subtitle1"
                                                            component="h3"
                                                            sx={{
                                                                fontWeight: 700
                                                            }}
                                                        >
                                                            {localizedRule.displayName}
                                                        </Typography>
                                                        {rule.targetDtc && (
                                                            <Chip
                                                                size="small"
                                                                variant="outlined"
                                                                color={isEnabled ? 'primary' : 'warning'}
                                                                label={rule.targetDtc}
                                                                sx={{ fontFamily: 'monospace', fontWeight: 600 }}
                                                            />
                                                        )}
                                                        <Chip
                                                            size="small"
                                                            variant="outlined"
                                                            color={rule.source === 'extension' ? 'secondary' : 'default'}
                                                            icon={
                                                                rule.source === 'extension'
                                                                    ? <ExtensionRoundedIcon aria-hidden="true" />
                                                                    : undefined
                                                            }
                                                            label={
                                                                rule.source === 'extension'
                                                                    ? t('diagRuleEditorSourceExtension')
                                                                    : t('diagRuleEditorSourceBuiltin')
                                                            }
                                                        />
                                                        {!isEnabled && (
                                                            <Chip
                                                                size="small"
                                                                color="warning"
                                                                icon={<BlockRoundedIcon aria-hidden="true" />}
                                                                label={t('diagRuleEditorRuleDisabled')}
                                                            />
                                                        )}
                                                        {isEnabled && isRuleModified && (
                                                            <Chip
                                                                size="small"
                                                                color="info"
                                                                icon={<EditRoundedIcon aria-hidden="true" />}
                                                                label={t('diagRuleEditorRuleModifiedBadge')}
                                                            />
                                                        )}
                                                    </Stack>
                                                    <Typography
                                                        variant="caption"
                                                        component="div"
                                                        sx={{
                                                            color: "text.secondary",
                                                            fontFamily: 'monospace',
                                                            mt: 0.25
                                                        }}>
                                                        {rule.ruleId}
                                                    </Typography>
                                                </Box>

                                                <Stack
                                                    direction="row"
                                                    spacing={1}
                                                    sx={{
                                                        alignItems: "center",
                                                        flexShrink: 0
                                                    }}>
                                                    <Button
                                                        type="button"
                                                        size="small"
                                                        variant="text"
                                                        startIcon={<RestartAltRoundedIcon aria-hidden="true" />}
                                                        disabled={!isRuleModified || isBusy}
                                                        onClick={() => handleResetSingleRule(rule)}
                                                        aria-label={t('diagRuleEditorResetRuleAria', {
                                                            rule: localizedRule.displayName,
                                                        })}
                                                        data-testid={`rule-reset-${rule.ruleId}`}
                                                    >
                                                        {t('diagRuleEditorResetRuleBtn')}
                                                    </Button>
                                                    <FormControlLabel
                                                        sx={{ m: 0 }}
                                                        control={
                                                            <Switch
                                                                size="small"
                                                                checked={isEnabled}
                                                                disabled={isBusy}
                                                                onChange={(_e, checked) =>
                                                                    handleToggleRule(rule.ruleId, checked)
                                                                }
                                                                data-testid={`rule-toggle-${rule.ruleId}`}
                                                                slotProps={{
                                                                    input: {
                                                                        'aria-label': t('diagRuleEditorToggleRuleAria', {
                                                                            rule: localizedRule.displayName,
                                                                        }),
                                                                    }
                                                                }}
                                                            />
                                                        }
                                                        label={
                                                            <Typography variant="caption" sx={{
                                                                fontWeight: 600
                                                            }}>
                                                                {isEnabled
                                                                    ? t('diagRuleEditorRuleEnabled')
                                                                    : t('diagRuleEditorRuleDisabled')}
                                                            </Typography>
                                                        }
                                                    />
                                                </Stack>
                                            </Stack>

                                            {localizedRule.description && (
                                                <Typography variant="body2" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    {localizedRule.description}
                                                </Typography>
                                            )}

                                            {/* Parameters */}
                                            {(!rule.parameters || rule.parameters.length === 0) ? (
                                                <Typography variant="caption" sx={{
                                                    color: "text.secondary"
                                                }}>
                                                    {t('diagRuleEditorNoParameters')}
                                                </Typography>
                                            ) : (
                                                <Box
                                                    sx={{
                                                        display: 'grid',
                                                        gridTemplateColumns: 'repeat(auto-fit, minmax(min(280px, 100%), 1fr))',
                                                        gap: 1.5,
                                                        pt: 0.5,
                                                    }}
                                                >
                                                    {rule.parameters.map((param) => {
                                                        const errKey = `${rule.ruleId}::${param.name}`;
                                                        const paramError = validationErrors[errKey];
                                                        const rawVal = Object.prototype.hasOwnProperty.call(
                                                            ruleDraft,
                                                            param.name
                                                        )
                                                            ? ruleDraft[param.name]
                                                            : param.type === 'BOOLEAN'
                                                                ? toBooleanRuleParam(param.effectiveValue)
                                                                : String(param.effectiveValue ?? '');
                                                        const paramModified = isDiagnosticsRuleParamModified(param, rawVal);
                                                        const localizedParam = localizeDiagnosticRuleParam(
                                                            rule.ruleId,
                                                            param,
                                                            language
                                                        );
                                                        const defaultDisplay = formatDefaultParamValue(
                                                            param,
                                                            t('diagRuleEditorBooleanEnabled'),
                                                            t('diagRuleEditorBooleanDisabled'),
                                                            localizedParam.unit
                                                        );

                                                        if (param.type === 'BOOLEAN') {
                                                            const boolChecked = toBooleanRuleParam(rawVal);
                                                            return (
                                                                <Paper
                                                                    key={param.name}
                                                                    variant="outlined"
                                                                    sx={{
                                                                        p: 1.25,
                                                                        borderRadius: 1,
                                                                        borderColor: paramModified
                                                                            ? 'primary.main'
                                                                            : 'divider',
                                                                    }}
                                                                >
                                                                    <Stack spacing={0.5}>
                                                                        <Stack
                                                                            direction="row"
                                                                            spacing={1}
                                                                            sx={{
                                                                                justifyContent: "space-between",
                                                                                alignItems: "flex-start"
                                                                            }}>
                                                                            <FormControlLabel
                                                                                sx={{ m: 0, minInlineSize: 0 }}
                                                                                control={
                                                                                    <Switch
                                                                                        size="small"
                                                                                        checked={boolChecked}
                                                                                        disabled={isBusy}
                                                                                        onChange={(_e, checked) =>
                                                                                            handleParamChange(
                                                                                                rule.ruleId,
                                                                                                param.name,
                                                                                                checked
                                                                                            )
                                                                                        }
                                                                                        data-testid={`rule-param-${rule.ruleId}-${param.name}`}
                                                                                        slotProps={{
                                                                                            input: {
                                                                                                'aria-label': param.name,
                                                                                            }
                                                                                        }}
                                                                                    />
                                                                                }
                                                                                label={
                                                                                    <Typography
                                                                                        variant="body2"
                                                                                        sx={{
                                                                                            fontWeight: 600,
                                                                                            fontFamily: 'monospace',
                                                                                            overflowWrap: 'anywhere'
                                                                                        }}>
                                                                                        {param.name}
                                                                                    </Typography>
                                                                                }
                                                                            />
                                                                            <Chip
                                                                                size="small"
                                                                                variant="outlined"
                                                                                label={t('diagRuleEditorDefaultBadge', {
                                                                                    value: defaultDisplay,
                                                                                })}
                                                                                sx={{ flexShrink: 0 }}
                                                                            />
                                                                        </Stack>
                                                                        {localizedParam.description && (
                                                                            <Typography variant="caption" sx={{
                                                                                color: "text.secondary"
                                                                            }}>
                                                                                {localizedParam.description}
                                                                            </Typography>
                                                                        )}
                                                                    </Stack>
                                                                </Paper>
                                                            );
                                                        }

                                                        const rangeHelper = buildRangeHelperText(param);
                                                        const helperText = paramError
                                                            ? `${paramError}${rangeHelper ? ` (${rangeHelper})` : ''}`
                                                            : rangeHelper;
                                                        const paramLabelText = localizedParam.description || param.name;

                                                        return (
                                                            <Box
                                                                key={param.name}
                                                                sx={{
                                                                    minInlineSize: 0,
                                                                    display: 'flex',
                                                                    flexDirection: 'column',
                                                                }}
                                                            >
                                                                <Stack
                                                                    direction="row"
                                                                    spacing={1}
                                                                    sx={{
                                                                        justifyContent: "space-between",
                                                                        alignItems: "flex-start",
                                                                        mb: 0.75,
                                                                        flexGrow: 1
                                                                    }}>
                                                                    <Typography
                                                                        variant="caption"
                                                                        data-testid={`rule-param-label-${rule.ruleId}-${param.name}`}
                                                                        sx={{
                                                                            color: "text.secondary",
                                                                            lineHeight: 1.35,
                                                                            minInlineSize: 0,
                                                                            overflowWrap: 'break-word'
                                                                        }}>
                                                                        {paramLabelText}
                                                                    </Typography>
                                                                    <Chip
                                                                        size="small"
                                                                        variant="outlined"
                                                                        color={paramModified ? 'primary' : 'default'}
                                                                        label={t('diagRuleEditorDefaultBadge', {
                                                                            value: defaultDisplay,
                                                                        })}
                                                                        data-testid={`rule-param-default-${rule.ruleId}-${param.name}`}
                                                                        sx={{ flexShrink: 0, height: 22 }}
                                                                    />
                                                                </Stack>
                                                                <TextField
                                                                    fullWidth
                                                                    size="small"
                                                                    type="text"
                                                                    label={param.name}
                                                                    value={String(rawVal ?? '')}
                                                                    disabled={isBusy}
                                                                    error={Boolean(paramError)}
                                                                    helperText={helperText}
                                                                    onChange={(e) =>
                                                                        handleParamChange(
                                                                            rule.ruleId,
                                                                            param.name,
                                                                            e.target.value
                                                                        )
                                                                    }
                                                                    data-testid={`rule-param-${rule.ruleId}-${param.name}`}
                                                                    inputRef={(el: HTMLInputElement | null) => {
                                                                        paramInputRefs.current[errKey] = el;
                                                                    }}
                                                                    slotProps={{
                                                                        input: {
                                                                            endAdornment: localizedParam.unit ? (
                                                                                <InputAdornment position="end">
                                                                                    {localizedParam.unit}
                                                                                </InputAdornment>
                                                                            ) : undefined,
                                                                        },

                                                                        htmlInput: {
                                                                            inputMode:
                                                                                param.type === 'INT' ? 'numeric' : 'decimal',
                                                                            'aria-invalid': Boolean(paramError),
                                                                            autoCorrect: 'off',
                                                                            autoCapitalize: 'none',
                                                                            spellCheck: false,
                                                                        }
                                                                    }} />
                                                            </Box>
                                                        );
                                                    })}
                                                </Box>
                                            )}
                                        </Stack>
                                    </Paper>
                                );
                            })}
                        </Stack>
                    )}
                </Box>
            </CardContent>

            {/* Native modal <dialog> for Reset All confirmation (modern-web-guidance: dialog) */}
            <dialog
                ref={resetDialogRef}
                aria-labelledby={resetDialogTitleId}
                data-testid="visual-editor-reset-dialog"
                className="oscar-ext-dialog"
                style={{
                    backgroundColor: theme.palette.background.paper,
                    color: theme.palette.text.primary,
                    borderColor: theme.palette.divider,
                }}
                onClose={() => void handleResetDialogClose()}
            >
                <div className="oscar-ext-dialog-body">
                    <Typography
                        id={resetDialogTitleId}
                        variant="h6"
                        component="h1"
                        sx={{ fontWeight: 700, mb: 1 }}
                    >
                        {t('diagRuleEditorResetDialogTitle')}
                    </Typography>
                    <Typography
                        variant="body2"
                        sx={{
                            color: "text.secondary",
                            mb: 2.5
                        }}>
                        {t('diagRuleEditorResetDialogBody')}
                    </Typography>
                    <form method="dialog">
                        <Stack direction="row" spacing={1.5} sx={{
                            justifyContent: "flex-end"
                        }}>
                            <Button
                                type="submit"
                                value="cancel"
                                variant="outlined"
                                autoFocus
                                data-testid="visual-editor-reset-cancel-btn"
                            >
                                {t('diagRuleEditorCancelBtn')}
                            </Button>
                            <Button
                                type="submit"
                                value="confirm"
                                variant="contained"
                                color="warning"
                                data-testid="visual-editor-reset-confirm-btn"
                            >
                                {t('diagRuleEditorResetDialogConfirm')}
                            </Button>
                        </Stack>
                    </form>
                </div>
            </dialog>
        </Card>
    );
}
