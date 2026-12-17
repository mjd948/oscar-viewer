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
    Divider,
    Grid,
    LinearProgress,
    Stack,
    Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded';
import { Locale } from '@/app/contexts/LanguageContext';
import { getEnglishLocaleBundle, useLocaleBundle } from '@/lib/i18n/localeLoader';
import {
    ActiveSopResponse,
    downloadSopTemplate,
    exportActiveSopJson,
    fetchActiveSop,
    resetSopPack,
    saveSopPackDocument,
    SopTrainingFlowConfig,
    uploadSopPack,
} from '@/lib/data/oscar/RuntimeExtensionsApi';
import { getDefaultSopPack } from '@/lib/data/oscar/DefaultSopPack';
import { localizeSopPackForDisplay } from '@/lib/data/oscar/localizeSopPack';
import { ExtUiCopy } from '@/app/_components/extensions/extensionTypes';
import {
    ExtensionDropzone,
    ExtensionSourceChip,
    FilenameDisplay,
} from '@/app/_components/extensions/ExtensionPanelShared';
import SopTrainingFlowEditor from '@/app/_components/extensions/panels/SopTrainingFlowEditor';
import SopPlaybookPanel from '@/app/_components/sop/SopPlaybookPanel';

export interface SopPackExtensionPanelProps {
    baseId: string;
    language: Locale;
    copy: ExtUiCopy;
    isActive: boolean;
    refreshNonce: number;
    uploading: boolean;
    onError: (msg: string | null) => void;
    onSuccess: (msg: string | null) => void;
}

export interface SopExtensionCopy {
    statusCardTitle: string;
    uploadCardTitle: string;
    organizationLabel: string;
    siteLabel: string;
    revisionLabel: string;
    effectiveDateLabel: string;
    fileLabel: string;
    sha256Label: string;
    scenariosCountLabel: string;
    dispositionCountLabel: string;
    downloadTemplateBtn: string;
    exportActiveBtn: string;
    dropzoneHint: string;
    uploadGuidance: string;
    backendUnsupportedNote: string;
    previewHeading: string;
    confirmResetTitle: string;
    confirmResetBody: string;
    uploadSuccessMsg: string;
    resetSuccessMsg: string;
}

const DEFAULT_SOP_EXT_COPY: SopExtensionCopy = {
    statusCardTitle: 'Active Organization SOP & Triage Playbook',
    uploadCardTitle: 'Upload Organization SOP Pack (.json)',
    organizationLabel: 'Organization:',
    siteLabel: 'Site / Facility:',
    revisionLabel: 'Revision:',
    effectiveDateLabel: 'Effective Date:',
    fileLabel: 'Package File:',
    sha256Label: 'SHA-256:',
    scenariosCountLabel: 'Playbook Scenarios:',
    dispositionCountLabel: 'Disposition Code Guides:',
    downloadTemplateBtn: 'Download Starter Template (.json)',
    exportActiveBtn: 'Export Active SOP (.json)',
    dropzoneHint:
        'Drop a schema-validated oscar-sop-pack.json file to publish your organization’s triage steps, escalation contacts, and disposition examples across Help (?) and Training Coach.',
    uploadGuidance:
        'Organization SOP packs persist upgrade-safe under /var/lib/oscar/extensions/sop/ and immediately update the live Operator Triage Playbook across every workstation. Resetting restores OSCAR’s shipped baseline SOP with zero downtime.',
    backendUnsupportedNote:
        'This backend release does not yet expose /sensorhub/oscar/extensions/sop (HTTP 404). Showing OSCAR’s shipped baseline SOP; you can still download the starter template and export the active JSON.',
    previewHeading: 'Live Interactive Playbook Preview (What Operators See)',
    confirmResetTitle: 'Reset Organization SOP to Shipped Default?',
    confirmResetBody:
        'OSCAR will remove your custom Organization SOP override and immediately revert Help (?) and Training Coach back to the shipped baseline Triage Playbook.',
    uploadSuccessMsg: 'Published custom Organization SOP pack.',
    resetSuccessMsg: 'Restored shipped baseline Organization SOP.',
};

export default function SopPackExtensionPanel({
    baseId,
    language,
    copy,
    isActive,
    refreshNonce,
    uploading,
    onError,
    onSuccess,
}: SopPackExtensionPanelProps) {
    const bundle = useLocaleBundle(language);
    const enAdmin = getEnglishLocaleBundle().admin as Record<string, any>;
    const sopCopy: SopExtensionCopy = React.useMemo(
        () => ({
            ...DEFAULT_SOP_EXT_COPY,
            ...(enAdmin?.sopExtension ?? {}),
            ...((bundle.admin as Record<string, any>)?.sopExtension ?? {}),
        }),
        [bundle.admin, enAdmin],
    );

    const [activeSop, setActiveSop] = React.useState<ActiveSopResponse>(() => ({
        activeSource: 'builtin',
        customActive: false,
        backendSupported: true,
        pack: getDefaultSopPack(),
    }));
    const [loading, setLoading] = React.useState(false);
    const [busy, setBusy] = React.useState(false);
    const [confirmResetOpen, setConfirmResetOpen] = React.useState(false);
    const resetDialogRef = React.useRef<HTMLDialogElement | null>(null);
    const resetTitleId = `${baseId}-sop-reset-title`;

    const loadSop = React.useCallback(async (signal?: AbortSignal) => {
        setLoading(true);
        try {
            const res = await fetchActiveSop({ signal });
            setActiveSop(res);
        } catch (err: any) {
            if (err?.name !== 'AbortError') {
                onError(err?.message || 'Unable to load active Organization SOP');
            }
        } finally {
            setLoading(false);
        }
    }, [onError]);

    React.useEffect(() => {
        if (!isActive) return;
        const controller = new AbortController();
        void loadSop(controller.signal);
        return () => controller.abort();
    }, [isActive, loadSop, refreshNonce]);

    const handleUploadSop = async (file: File | null | undefined) => {
        if (!file) return;
        setBusy(true);
        onError(null);
        onSuccess(null);
        try {
            const updated = await uploadSopPack(file);
            setActiveSop((prev) => ({
                ...updated,
                siteFeatures: updated.siteFeatures ?? prev.siteFeatures,
            }));
            onSuccess(`${sopCopy.uploadSuccessMsg} (${updated.pack.organizationName})`);
        } catch (err: any) {
            onError(err?.message || 'Unable to upload Organization SOP pack');
        } finally {
            setBusy(false);
        }
    };

    const handleSaveTrainingFlow = async (nextFlow: SopTrainingFlowConfig, successMsg: string) => {
        setBusy(true);
        onError(null);
        onSuccess(null);
        try {
            const updated = await saveSopPackDocument(
                {
                    ...activeSop.pack,
                    trainingFlow: nextFlow,
                },
                activeSop.fileName || 'organization-sop.json',
            );
            setActiveSop((prev) => ({
                ...updated,
                siteFeatures: updated.siteFeatures ?? prev.siteFeatures,
            }));
            onSuccess(`${successMsg} (${updated.pack.organizationName})`);
        } catch (err: any) {
            onError(err?.message || 'Unable to save site training flow');
        } finally {
            setBusy(false);
        }
    };

    const openResetConfirm = () => {
        setConfirmResetOpen(true);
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
        setConfirmResetOpen(false);
        if (choice !== 'confirm') {
            return;
        }
        setBusy(true);
        onError(null);
        onSuccess(null);
        try {
            const updated = await resetSopPack();
            setActiveSop(updated);
            onSuccess(sopCopy.resetSuccessMsg);
        } catch (err: any) {
            onError(err?.message || 'Unable to reset Organization SOP pack');
        } finally {
            setBusy(false);
        }
    };

    const handleDownloadTemplate = async () => {
        onError(null);
        try {
            await downloadSopTemplate('oscar-sop-pack-template.json');
        } catch (err: any) {
            onError(err?.message || 'Unable to download SOP template');
        }
    };

    const pack = activeSop.pack;
    const displayPack = React.useMemo(
        () => localizeSopPackForDisplay(
            activeSop,
            language,
            bundle.admin.sopDefaultPack,
            getEnglishLocaleBundle().admin.sopDefaultPack,
        ),
        [activeSop, bundle.admin.sopDefaultPack, language],
    );

    return (
        <Stack spacing={3} data-testid="sop-extension-panel">
            {(loading || busy) && <LinearProgress />}

            {!activeSop.backendSupported && (
                <Alert severity="info" data-testid="sop-backend-fallback-alert">
                    {sopCopy.backendUnsupportedNote}
                </Alert>
            )}

            <Grid container spacing={3}>
                <Grid
                    size={{
                        xs: 12,
                        md: 6
                    }}>
                    <Card variant="outlined" sx={{ height: '100%' }}>
                        <CardContent>
                            <Stack
                                direction="row"
                                spacing={1}
                                useFlexGap
                                sx={{
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                    mb: 1.5
                                }}>
                                <Typography variant="h6" component="h2">
                                    {sopCopy.statusCardTitle}
                                </Typography>
                                <ExtensionSourceChip copy={copy} customActive={activeSop.customActive} />
                            </Stack>
                            <Divider sx={{ mb: 1.5 }} />
                            <Stack spacing={0.75}>
                                <Typography variant="body2" data-testid="sop-status-org-name">
                                    <strong>{sopCopy.organizationLabel}</strong> {displayPack.organizationName}
                                </Typography>
                                {displayPack.siteName && (
                                    <Typography variant="body2">
                                        <strong>{sopCopy.siteLabel}</strong> {displayPack.siteName}
                                    </Typography>
                                )}
                                <Typography variant="body2" data-testid="sop-status-revision">
                                    <strong>{sopCopy.revisionLabel}</strong> {pack.revision}
                                </Typography>
                                <Typography variant="body2" data-testid="sop-status-effective-date">
                                    <strong>{sopCopy.effectiveDateLabel}</strong> {pack.effectiveDate}
                                </Typography>
                                <Typography variant="body2">
                                    <strong>{sopCopy.scenariosCountLabel}</strong> {pack.scenarios.length}
                                    {' · '}
                                    <strong>{sopCopy.dispositionCountLabel}</strong> {pack.dispositionGuidance.length}
                                </Typography>
                                {activeSop.fileName && (
                                    <Typography variant="body2" sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                                        <strong>{sopCopy.fileLabel}</strong>{' '}
                                        <FilenameDisplay value={activeSop.fileName} />
                                    </Typography>
                                )}
                                {activeSop.sha256 && (
                                    <Typography variant="caption" className="oscar-ext-sha" sx={{
                                        color: "text.secondary"
                                    }}>
                                        <strong>{sopCopy.sha256Label}</strong> {activeSop.sha256}
                                    </Typography>
                                )}
                            </Stack>

                            <Stack direction="row" spacing={1.25} sx={{ mt: 2, flexWrap: 'wrap', gap: 1 }}>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    type="button"
                                    startIcon={<DownloadRoundedIcon />}
                                    disabled={busy}
                                    onClick={() => void handleDownloadTemplate()}
                                    data-testid="ext-sop-download-template-btn"
                                >
                                    {sopCopy.downloadTemplateBtn}
                                </Button>
                                <Button
                                    variant="outlined"
                                    size="small"
                                    type="button"
                                    startIcon={<DownloadRoundedIcon />}
                                    disabled={busy}
                                    onClick={() => exportActiveSopJson(pack, 'oscar-active-sop-pack.json')}
                                    data-testid="ext-sop-export-active-btn"
                                >
                                    {sopCopy.exportActiveBtn}
                                </Button>
                                {activeSop.customActive && (
                                    <Button
                                        variant="outlined"
                                        color="warning"
                                        size="small"
                                        type="button"
                                        disabled={busy}
                                        startIcon={<RestartAltRoundedIcon />}
                                        onClick={openResetConfirm}
                                        data-testid="ext-sop-reset-btn"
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
                    <Card variant="outlined" sx={{ height: '100%' }}>
                        <CardContent>
                            <Typography variant="h6" component="h2" sx={{ mb: 1 }}>
                                {sopCopy.uploadCardTitle}
                            </Typography>
                            <Typography
                                variant="body2"
                                sx={{
                                    color: "text.secondary",
                                    mb: 1.5
                                }}>
                                {sopCopy.uploadGuidance}
                            </Typography>
                            <ExtensionDropzone
                                baseId={baseId}
                                domain="sop"
                                accept=".json,application/json"
                                hintText={sopCopy.dropzoneHint}
                                uploadBtnLabel={copy.uploadBtn}
                                uploading={uploading || busy}
                                onSelectFile={handleUploadSop}
                                testIds={{
                                    inputTestId: 'ext-sop-upload-input',
                                    buttonTestId: 'ext-sop-upload-btn',
                                }}
                            />
                        </CardContent>
                    </Card>
                </Grid>
            </Grid>

            <SopTrainingFlowEditor
                language={language}
                activeSop={activeSop}
                busy={busy || uploading}
                onSaveTrainingFlow={handleSaveTrainingFlow}
            />

            <Box>
                <Typography variant="h6" component="h2" sx={{ mb: 1.25, fontWeight: 700 }}>
                    {sopCopy.previewHeading}
                </Typography>
                <SopPlaybookPanel
                    sopResponse={activeSop}
                    testId="ext-sop-live-preview"
                />
            </Box>

            <dialog
                ref={resetDialogRef}
                aria-labelledby={resetTitleId}
                className="oscar-ext-dialog"
                data-open={confirmResetOpen ? 'true' : 'false'}
                onClose={() => void handleResetDialogClose()}
            >
                <div className="oscar-ext-dialog-body">
                    <Typography id={resetTitleId} variant="h6" component="h2" sx={{ fontWeight: 700, mb: 1 }}>
                        {sopCopy.confirmResetTitle}
                    </Typography>
                    <Typography
                        variant="body2"
                        sx={{
                            color: "text.secondary",
                            mb: 2.5
                        }}>
                        {sopCopy.confirmResetBody}
                    </Typography>
                    <form method="dialog">
                        <Stack direction="row" spacing={1.5} sx={{
                            justifyContent: "flex-end"
                        }}>
                            <Button type="submit" value="cancel" variant="outlined" autoFocus>
                                {copy.cancelBtn}
                            </Button>
                            <Button
                                type="submit"
                                value="confirm"
                                variant="contained"
                                color="warning"
                                data-testid="ext-sop-confirm-reset-btn"
                            >
                                {copy.confirmResetAction}
                            </Button>
                        </Stack>
                    </form>
                </div>
            </dialog>
        </Stack>
    );
}
