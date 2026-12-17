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
    Grid,
    Stack,
    Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import Link from 'next/link';
import { Locale } from '@/app/contexts/LanguageContext';
import { getEnglishLocaleBundle, useLocaleBundle } from '@/lib/i18n/localeLoader';
import { interpolateTemplate } from '@/lib/i18n/localeRegistry';
import {
    DiagnosticsExtensionStatus,
    downloadExtensionArtifact,
    RuntimeExtensionsFullStatus,
} from '@/lib/data/oscar/RuntimeExtensionsApi';
import DiagnosticsVisualRuleEditor from '@/app/_components/extensions/DiagnosticsVisualRuleEditor';
import {
    ExtensionUploadHandler,
    ExtUiCopy,
    PendingConfirmAction,
} from '@/app/_components/extensions/extensionTypes';
import {
    ExtensionDropzone,
    ExtensionSourceChip,
    FilenameDisplay,
} from '@/app/_components/extensions/ExtensionPanelShared';

interface DiagnosticsExtCopy {
    statusCardTitle: string;
    uploadCardTitle: string;
    kpiRulesLabel: string;
    kpiRulesBreakdown: (builtin: number, custom: number) => string;
    kpiAdvisorsLabel: string;
    kpiAdvisorsBreakdown: (builtin: number, custom: number) => string;
    kpiOverridesLabel: string;
    kpiOverridesCaption: string;
    kpiDisabledLabel: string;
    kpiDisabledCaption: string;
    packageKindLabels: Record<string, string>;
    activePackLabel: string;
    fileLabel: string;
    sha256Label: string;
    loadedAtLabel: string;
    customRulesHeading: string;
    customAdvisorsHeading: string;
    overriddenRulesHeading: string;
    disabledRulesHeading: string;
    builtinSummaryNote: string;
    downloadTemplateBtn: string;
    exportConfigBtn: string;
    openHealthBtn: string;
    uploadGuidance: string;
    dropzoneHint: string;
    specSummary: string;
    specBody: string;
    specAriaLabel: string;
}

function buildDiagnosticsExtCopy(raw: Record<string, any>): DiagnosticsExtCopy {
    const en = getEnglishLocaleBundle().admin.diagnosticsExtension;
    const src = raw ?? en;
    const str = (key: string) => (src?.[key] ?? en[key] ?? '') as string;
    return {
        ...(en as unknown as DiagnosticsExtCopy),
        ...(src as unknown as DiagnosticsExtCopy),
        packageKindLabels: {
            ...en.packageKindLabels,
            ...(src.packageKindLabels ?? {}),
        },
        kpiRulesBreakdown: (builtin, custom) =>
            interpolateTemplate(str('kpiRulesBreakdown'), { builtin, custom }),
        kpiAdvisorsBreakdown: (builtin, custom) =>
            interpolateTemplate(str('kpiAdvisorsBreakdown'), { builtin, custom }),
    };
}

const DEFAULT_DIAGNOSTICS_STATUS: DiagnosticsExtensionStatus = {
    activeSource: 'builtin',
    customActive: false,
    packageKind: 'builtin',
    fileName: '',
    sha256: '',
    packId: '',
    packVersion: '',
    displayName: '',
    description: '',
    builtinRuleCount: 19,
    customRuleCount: 0,
    totalRuleCount: 19,
    disabledRuleCount: 0,
    disabledRuleIds: [],
    parameterOverrideCount: 0,
    overriddenRuleIds: [],
    customRuleIds: [],
    builtinAdvisorCount: 6,
    customAdvisorCount: 0,
    totalAdvisorCount: 6,
    customAdvisorIds: [],
    loadedAt: null,
    lastError: '',
};

export interface DiagnosticsExtensionPanelProps {
    baseId: string;
    language: Locale;
    intlLocale: string;
    copy: ExtUiCopy;
    diagnostics?: DiagnosticsExtensionStatus;
    isActive: boolean;
    refreshNonce: number;
    uploading: boolean;
    onStatusChange: (status: RuntimeExtensionsFullStatus) => void;
    onUploadFile: ExtensionUploadHandler;
    onOpenConfirmDialog: (action: PendingConfirmAction) => void;
    onError: (message: string | null) => void;
}

export default function DiagnosticsExtensionPanel({
    baseId,
    language,
    intlLocale,
    copy,
    diagnostics,
    isActive,
    refreshNonce,
    uploading,
    onStatusChange,
    onUploadFile,
    onOpenConfirmDialog,
    onError,
}: DiagnosticsExtensionPanelProps) {
    const bundle = useLocaleBundle(language);
    const diagCopy = buildDiagnosticsExtCopy(bundle.admin.diagnosticsExtension);
    const diag = diagnostics ?? DEFAULT_DIAGNOSTICS_STATUS;
    const customRuleIds = Array.isArray(diag.customRuleIds) ? diag.customRuleIds : [];
    const customAdvisorIds = Array.isArray(diag.customAdvisorIds) ? diag.customAdvisorIds : [];
    const overriddenRuleIds = Array.isArray(diag.overriddenRuleIds) ? diag.overriddenRuleIds : [];
    const disabledRuleIds = Array.isArray(diag.disabledRuleIds) ? diag.disabledRuleIds : [];
    const pkgKindLabel = diagCopy.packageKindLabels[diag.packageKind] || diag.packageKind;
    const loadedAtFormatted = (() => {
        if (!diag.loadedAt) return '';
        const parsed = new Date(diag.loadedAt);
        if (Number.isNaN(parsed.getTime())) return diag.loadedAt;
        try {
            return new Intl.DateTimeFormat(intlLocale, {
                dateStyle: 'medium',
                timeStyle: 'short',
            }).format(parsed);
        } catch {
            return diag.loadedAt;
        }
    })();

    return (
        <Grid container spacing={3}>
            <Grid size={12}>
                <DiagnosticsVisualRuleEditor
                    active={isActive}
                    refreshNonce={refreshNonce}
                    onStatusUpdated={onStatusChange}
                />
            </Grid>

            <Grid
                size={{
                    xs: 12,
                    md: 6
                }}>
                <Card variant="outlined">
                    <CardContent>
                        <Stack
                            direction="row"
                            useFlexGap
                            spacing={1}
                            sx={{
                                justifyContent: "space-between",
                                alignItems: "center",
                                flexWrap: "wrap",
                                mb: 1.5
                            }}>
                            <Typography variant="h6" component="h2">
                                {diagCopy.statusCardTitle}
                            </Typography>
                            <Stack
                                direction="row"
                                spacing={0.75}
                                useFlexGap
                                sx={{
                                    alignItems: "center",
                                    flexWrap: "wrap"
                                }}>
                                <ExtensionSourceChip copy={copy} customActive={diag.customActive} />
                                {diag.customActive && diag.packageKind && (
                                    <Chip
                                        size="small"
                                        variant="outlined"
                                        color="info"
                                        label={pkgKindLabel}
                                        data-testid="diagnostics-package-kind-chip"
                                    />
                                )}
                            </Stack>
                        </Stack>
                        <Divider sx={{ mb: 1.5 }} />

                        {/* KPI Summary Grid */}
                        <div className="oscar-ext-kpi-grid" data-testid="diagnostics-kpi-grid">
                            <div className="oscar-ext-kpi-tile" data-testid="diagnostics-kpi-rules">
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        display: "block"
                                    }}>
                                    {diagCopy.kpiRulesLabel}
                                </Typography>
                                <div className="oscar-ext-kpi-value">{diag.totalRuleCount}</div>
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {diagCopy.kpiRulesBreakdown(diag.builtinRuleCount, diag.customRuleCount)}
                                </Typography>
                            </div>
                            <div className="oscar-ext-kpi-tile" data-testid="diagnostics-kpi-advisors">
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        display: "block"
                                    }}>
                                    {diagCopy.kpiAdvisorsLabel}
                                </Typography>
                                <div className="oscar-ext-kpi-value">{diag.totalAdvisorCount}</div>
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {diagCopy.kpiAdvisorsBreakdown(diag.builtinAdvisorCount, diag.customAdvisorCount)}
                                </Typography>
                            </div>
                            <div className="oscar-ext-kpi-tile" data-testid="diagnostics-kpi-overrides">
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        display: "block"
                                    }}>
                                    {diagCopy.kpiOverridesLabel}
                                </Typography>
                                <div className="oscar-ext-kpi-value">{diag.parameterOverrideCount}</div>
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {diagCopy.kpiOverridesCaption}
                                </Typography>
                            </div>
                            <div className="oscar-ext-kpi-tile" data-testid="diagnostics-kpi-disabled">
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        display: "block"
                                    }}>
                                    {diagCopy.kpiDisabledLabel}
                                </Typography>
                                <div className="oscar-ext-kpi-value">{diag.disabledRuleCount}</div>
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {diagCopy.kpiDisabledCaption}
                                </Typography>
                            </div>
                        </div>

                        {diag.customActive ? (
                            <Stack spacing={1.25} data-testid="diagnostics-custom-details">
                                {(diag.displayName || diag.packId || diag.packVersion) && (
                                    <Typography variant="body2">
                                        <strong>{diagCopy.activePackLabel}</strong>{' '}
                                        {diag.displayName || diag.packId}
                                        {diag.packId && (
                                            <>
                                                {' '}(<code>{diag.packId}</code>
                                                {diag.packVersion ? ` v${diag.packVersion}` : ''})
                                            </>
                                        )}
                                        {!diag.packId && diag.packVersion ? ` (v${diag.packVersion})` : ''}
                                    </Typography>
                                )}
                                {diag.description && (
                                    <Typography variant="body2" sx={{
                                        color: "text.secondary"
                                    }}>
                                        {diag.description}
                                    </Typography>
                                )}
                                {diag.fileName && (
                                    <Typography variant="body2">
                                        <strong>{diagCopy.fileLabel}</strong>{' '}
                                        <FilenameDisplay value={diag.fileName} />
                                    </Typography>
                                )}
                                {diag.sha256 && (
                                    <Typography variant="body2" component="div" data-testid="diagnostics-sha256">
                                        <strong>{diagCopy.sha256Label}</strong>{' '}
                                        <code className="oscar-ext-sha">{diag.sha256}</code>
                                    </Typography>
                                )}
                                {loadedAtFormatted && (
                                    <Typography variant="caption" sx={{
                                        color: "text.secondary"
                                    }}>
                                        <strong>{diagCopy.loadedAtLabel}</strong> {loadedAtFormatted}
                                    </Typography>
                                )}

                                {customRuleIds.length > 0 && (
                                    <Box data-testid="diagnostics-custom-rules-list">
                                        <Typography
                                            variant="caption"
                                            sx={{
                                                color: "text.secondary",
                                                display: "block",
                                                mb: 0.5
                                            }}>
                                            {diagCopy.customRulesHeading} ({customRuleIds.length})
                                        </Typography>
                                        <Stack direction="row" spacing={0.75} useFlexGap sx={{
                                            flexWrap: "wrap"
                                        }}>
                                            {customRuleIds.map((id) => (
                                                <Chip key={id} size="small" color="primary" variant="outlined" label={id} />
                                            ))}
                                        </Stack>
                                    </Box>
                                )}

                                {customAdvisorIds.length > 0 && (
                                    <Box data-testid="diagnostics-custom-advisors-list">
                                        <Typography
                                            variant="caption"
                                            sx={{
                                                color: "text.secondary",
                                                display: "block",
                                                mb: 0.5
                                            }}>
                                            {diagCopy.customAdvisorsHeading} ({customAdvisorIds.length})
                                        </Typography>
                                        <Stack direction="row" spacing={0.75} useFlexGap sx={{
                                            flexWrap: "wrap"
                                        }}>
                                            {customAdvisorIds.map((id) => (
                                                <Chip key={id} size="small" color="secondary" variant="outlined" label={id} />
                                            ))}
                                        </Stack>
                                    </Box>
                                )}

                                {overriddenRuleIds.length > 0 && (
                                    <Box data-testid="diagnostics-overridden-rules-list">
                                        <Typography
                                            variant="caption"
                                            sx={{
                                                color: "text.secondary",
                                                display: "block",
                                                mb: 0.5
                                            }}>
                                            {diagCopy.overriddenRulesHeading} ({overriddenRuleIds.length})
                                        </Typography>
                                        <Stack direction="row" spacing={0.75} useFlexGap sx={{
                                            flexWrap: "wrap"
                                        }}>
                                            {overriddenRuleIds.map((id) => (
                                                <Chip key={id} size="small" color="info" variant="outlined" label={id} />
                                            ))}
                                        </Stack>
                                    </Box>
                                )}

                                {disabledRuleIds.length > 0 && (
                                    <Box data-testid="diagnostics-disabled-rules-list">
                                        <Typography
                                            variant="caption"
                                            sx={{
                                                color: "text.secondary",
                                                display: "block",
                                                mb: 0.5
                                            }}>
                                            {diagCopy.disabledRulesHeading} ({disabledRuleIds.length})
                                        </Typography>
                                        <Stack direction="row" spacing={0.75} useFlexGap sx={{
                                            flexWrap: "wrap"
                                        }}>
                                            {disabledRuleIds.map((id) => (
                                                <Chip key={id} size="small" color="warning" variant="outlined" label={id} />
                                            ))}
                                        </Stack>
                                    </Box>
                                )}
                            </Stack>
                        ) : (
                            <Typography variant="body2" data-testid="diagnostics-builtin-note" sx={{
                                color: "text.secondary"
                            }}>
                                {diagCopy.builtinSummaryNote}
                            </Typography>
                        )}

                        {diag.lastError && (
                            <Alert severity="warning" sx={{ mt: 1.5 }} data-testid="diagnostics-last-error">
                                {diag.lastError}
                            </Alert>
                        )}

                        <Stack
                            direction="row"
                            spacing={1.25}
                            useFlexGap
                            sx={{
                                flexWrap: "wrap",
                                mt: 2
                            }}>
                            <Button
                                variant="outlined"
                                size="small"
                                type="button"
                                startIcon={<DownloadRoundedIcon aria-hidden="true" />}
                                onClick={() =>
                                    void downloadExtensionArtifact(
                                        '/templates/diagnostics-pack.json',
                                        'oscar-diagnostics-pack-template.json'
                                    ).catch((err: any) =>
                                        onError(err?.message || 'Unable to download starter rule pack')
                                    )
                                }
                                data-testid="diagnostics-download-template-btn"
                            >
                                {diagCopy.downloadTemplateBtn}
                            </Button>
                            <Button
                                variant="outlined"
                                size="small"
                                type="button"
                                startIcon={<DownloadRoundedIcon aria-hidden="true" />}
                                onClick={() =>
                                    void downloadExtensionArtifact(
                                        '/diagnostics/export',
                                        'oscar-diagnostics-pack.json'
                                    ).catch((err: any) =>
                                        onError(err?.message || 'Unable to export active diagnostics config')
                                    )
                                }
                                data-testid="diagnostics-export-config-btn"
                            >
                                {diagCopy.exportConfigBtn}
                            </Button>
                            <Button
                                component={Link}
                                href="/health?tab=issues"
                                variant="outlined"
                                size="small"
                                endIcon={<OpenInNewRoundedIcon aria-hidden="true" />}
                                data-testid="diagnostics-open-health-btn"
                            >
                                {diagCopy.openHealthBtn}
                            </Button>
                            {diag.customActive && (
                                <Button
                                    variant="outlined"
                                    color="warning"
                                    size="small"
                                    type="button"
                                    startIcon={<RestartAltRoundedIcon aria-hidden="true" />}
                                    onClick={() =>
                                        onOpenConfirmDialog({
                                            domain: 'diagnostics',
                                            payload: { action: 'reset' },
                                            title: copy.confirmResetTitle,
                                            body: copy.confirmResetBody,
                                            confirmLabel: copy.confirmResetAction,
                                        })
                                    }
                                    data-testid="diagnostics-reset-default-btn"
                                >
                                    {copy.resetToDefaultBtn}
                                </Button>
                            )}
                        </Stack>
                    </CardContent>
                </Card>
            </Grid>

            <Grid
                size={{
                    xs: 12,
                    md: 6
                }}>
                <Card variant="outlined">
                    <CardContent>
                        <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>
                            {diagCopy.uploadCardTitle}
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{
                                color: "text.secondary",
                                mb: 1.75
                            }}>
                            {diagCopy.uploadGuidance}
                        </Typography>
                        <ExtensionDropzone
                            baseId={baseId}
                            domain="diagnostics"
                            accept=".json,.jar,.zip"
                            hintText={diagCopy.dropzoneHint}
                            uploadBtnLabel={copy.uploadBtn}
                            uploading={uploading}
                            onSelectFile={(file) => onUploadFile('diagnostics', file)}
                            testIds={{
                                inputTestId: 'diagnostics-extension-file-input',
                                buttonTestId: 'diagnostics-extension-upload-btn',
                            }}
                        />
                        <details className="oscar-ext-details">
                            <summary>{diagCopy.specSummary}</summary>
                            <Typography variant="body2" sx={{ mt: 1 }}>
                                {diagCopy.specBody}
                            </Typography>
                            <pre
                                className="oscar-ext-codeblock"
                                tabIndex={0}
                                role="region"
                                aria-label={diagCopy.specAriaLabel}
                            >
                                <code>{`{
  "packId": "site-predictive-tuning-v1",
  "packVersion": "1.0.0",
  "displayName": "Site Predictive Threshold Pack",
  "ruleOverrides": {
    "gamma-diurnal-drift": {
      "enabled": true,
      "parameters": { "amplitudeThresholdPct": 30.0 }
    },
    "camera-optics-ocr": {
      "enabled": false
    }
  }
}`}</code>
                            </pre>
                        </details>
                    </CardContent>
                </Card>
            </Grid>
        </Grid>
    );
}
