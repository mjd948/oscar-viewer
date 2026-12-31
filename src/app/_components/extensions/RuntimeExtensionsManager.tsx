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
    Stack,
    Typography,
} from '@mui/material';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import DocumentScannerRoundedIcon from '@mui/icons-material/DocumentScannerRounded';
import MapRoundedIcon from '@mui/icons-material/MapRounded';
import ScienceRoundedIcon from '@mui/icons-material/ScienceRounded';
import SecurityRoundedIcon from '@mui/icons-material/SecurityRounded';
import FactCheckRoundedIcon from '@mui/icons-material/FactCheckRounded';
import MemoryRoundedIcon from '@mui/icons-material/MemoryRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import FolderSharedRoundedIcon from '@mui/icons-material/FolderSharedRounded';
import MonitorHeartRoundedIcon from '@mui/icons-material/MonitorHeartRounded';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import { useLanguage } from '@/app/contexts/LanguageContext';
import { getIntlLocale } from '@/app/utils/LocaleUtils';
import { fetchCurrentSession, OscarSessionInfo } from '@/lib/data/oscar/AuthSessionApi';
import { invalidateCargoUffActiveCache } from '@/lib/data/oscar/CargoUffApi';
import {
    ExtensionDomain,
    fetchRuntimeExtensionsStatus,
    RuntimeExtensionsFullStatus,
    submitRuntimeExtensionAction,
    uploadRuntimeExtensionWithProgress,
} from '@/lib/data/oscar/RuntimeExtensionsApi';
import OverflowTabs, { OverflowTabItem } from '@/app/_components/common/OverflowTabs';
import {
    EXT_COPY,
    ExtensionUploadHandler,
    PendingConfirmAction,
    TAB_ORDER,
} from '@/app/_components/extensions/extensionTypes';
import { parseExtensionTabFromLocation } from '@/app/_components/extensions/extensionFormatters';
import { ExtensionTabPanel } from '@/app/_components/extensions/ExtensionPanelShared';
import OcrExtensionPanel from '@/app/_components/extensions/panels/OcrExtensionPanel';
import MapsExtensionPanel from '@/app/_components/extensions/panels/MapsExtensionPanel';
import SpectroscopyExtensionPanel from '@/app/_components/extensions/panels/SpectroscopyExtensionPanel';
import CaExtensionPanel from '@/app/_components/extensions/panels/CaExtensionPanel';
import PolicyPackExtensionPanel from '@/app/_components/extensions/panels/PolicyPackExtensionPanel';
import EmlExtensionPanel from '@/app/_components/extensions/panels/EmlExtensionPanel';
import CargoNiiExtensionPanel from '@/app/_components/extensions/panels/CargoNiiExtensionPanel';
import DiagnosticsExtensionPanel from '@/app/_components/extensions/panels/DiagnosticsExtensionPanel';
import SopPackExtensionPanel from '@/app/_components/extensions/panels/SopPackExtensionPanel';
import './RuntimeExtensionsManager.css';

export default function RuntimeExtensionsManager() {
    const { language } = useLanguage();
    const copy = EXT_COPY[language] ?? EXT_COPY.en;
    const intlLocale = getIntlLocale(language);

    const baseId = React.useId();
    const progressId = `${baseId}-upload-progress`;
    const dialogTitleId = `${baseId}-confirm-title`;

    const [session, setSession] = React.useState<OscarSessionInfo | null>(null);
    const [status, setStatus] = React.useState<RuntimeExtensionsFullStatus | null>(null);
    const [statusSyncVersion, setStatusSyncVersion] = React.useState(0);
    const [loading, setLoading] = React.useState(true);
    const [activeTab, setActiveTab] = React.useState<ExtensionDomain>(() => parseExtensionTabFromLocation());
    const [uploading, setUploading] = React.useState(false);
    const [uploadPercent, setUploadPercent] = React.useState<number | null>(null);
    const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
    const [successMsg, setSuccessMsg] = React.useState<string | null>(null);
    const [diagnosticsRefreshNonce, setDiagnosticsRefreshNonce] = React.useState(0);

    const tabRefs = React.useRef<Record<ExtensionDomain, HTMLButtonElement | null>>({
        ocr: null,
        maps: null,
        spectroscopy: null,
        'trusted-certs': null,
        'policy-packs': null,
        eml: null,
        uff: null,
        diagnostics: null,
        sop: null,
    });
    const panelRefs = React.useRef<Record<ExtensionDomain, HTMLDivElement | null>>({
        ocr: null,
        maps: null,
        spectroscopy: null,
        'trusted-certs': null,
        'policy-packs': null,
        eml: null,
        uff: null,
        diagnostics: null,
        sop: null,
    });

    const dialogRef = React.useRef<HTMLDialogElement | null>(null);
    const pendingConfirmRef = React.useRef<PendingConfirmAction | null>(null);
    const [pendingConfirm, setPendingConfirm] = React.useState<PendingConfirmAction | null>(null);

    const loadAll = React.useCallback(async () => {
        setLoading(true);
        setErrorMsg(null);
        try {
            const sess = await fetchCurrentSession();
            setSession(sess);
            if (sess && sess.isAdmin === false) {
                setLoading(false);
                return;
            }
            const full = await fetchRuntimeExtensionsStatus();
            setStatus(full);
            setStatusSyncVersion((v) => v + 1);
        } catch (err: any) {
            setErrorMsg(err?.message || 'Unable to load runtime extensions status');
        } finally {
            setLoading(false);
        }
    }, []);

    React.useEffect(() => {
        const requestedTab = parseExtensionTabFromLocation();
        if (requestedTab !== 'ocr') {
            setActiveTab(requestedTab);
        }
        void loadAll();
    }, [loadAll]);

    const isUffIndexing = Boolean(status?.uff?.indexing);

    // Poll /extensions/status every 2s while async Cargo UFF indexing is active
    React.useEffect(() => {
        if (!isUffIndexing) {
            return;
        }
        let cancelled = false;
        let timerId: ReturnType<typeof setTimeout> | null = null;

        const pollUffStatus = async () => {
            if (cancelled) return;
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
                timerId = setTimeout(() => {
                    void pollUffStatus();
                }, 2_000);
                return;
            }
            try {
                const next = await fetchRuntimeExtensionsStatus();
                if (cancelled) return;
                setStatus(next);
                if (next.uff?.indexing) {
                    timerId = setTimeout(() => {
                        void pollUffStatus();
                    }, 2_000);
                } else {
                    invalidateCargoUffActiveCache();
                }
            } catch {
                if (!cancelled) {
                    timerId = setTimeout(() => {
                        void pollUffStatus();
                    }, 2_000);
                }
            }
        };

        timerId = setTimeout(() => {
            void pollUffStatus();
        }, 2_000);

        return () => {
            cancelled = true;
            if (timerId !== null) clearTimeout(timerId);
        };
    }, [isUffIndexing]);

    // Sync tab selection when find-in-page reveals a hidden="until-found" panel (modern-web-guidance: tabs)
    React.useEffect(() => {
        const cleanups: Array<() => void> = [];
        for (const domain of TAB_ORDER) {
            const el = panelRefs.current[domain];
            if (!el) continue;
            const onBeforeMatch = () => {
                setActiveTab(domain);
            };
            el.addEventListener('beforematch', onBeforeMatch);
            cleanups.push(() => el.removeEventListener('beforematch', onBeforeMatch));
        }
        return () => cleanups.forEach((fn) => fn());
    }, [status]);

    const selectTab = React.useCallback((domain: ExtensionDomain) => {
        setActiveTab(domain);
        setErrorMsg(null);
        setSuccessMsg(null);
    }, []);

    const openConfirmDialog = (action: PendingConfirmAction) => {
        pendingConfirmRef.current = action;
        setPendingConfirm(action);
        const dlg = dialogRef.current;
        if (dlg && typeof dlg.showModal === 'function' && !dlg.open) {
            dlg.returnValue = '';
            dlg.showModal();
        }
    };

    const handleDialogClose = async () => {
        const dlg = dialogRef.current;
        const choice = dlg?.returnValue || '';
        if (dlg) {
            dlg.returnValue = '';
        }
        const action = pendingConfirmRef.current;
        pendingConfirmRef.current = null;
        setPendingConfirm(null);
        if (choice !== 'confirm' || !action) {
            return;
        }
        setErrorMsg(null);
        setSuccessMsg(null);
        try {
            const updated = await submitRuntimeExtensionAction(action.domain, action.payload);
            setStatus(updated);
            if (action.domain === 'diagnostics') {
                setDiagnosticsRefreshNonce((n) => n + 1);
            }
            setSuccessMsg(`${copy.tabs[action.domain]}: updated.`);
        } catch (err: any) {
            setErrorMsg(err?.message || 'Action failed');
        }
    };

    const handleFileUpload: ExtensionUploadHandler = async (domain, file, extra, onSuccess) => {
        if (!file) return;
        setUploading(true);
        setUploadPercent(0);
        setErrorMsg(null);
        setSuccessMsg(null);
        try {
            const updated = await uploadRuntimeExtensionWithProgress(
                domain,
                file,
                extra ?? {},
                (pct) => {
                    setUploadPercent(pct);
                }
            );
            setStatus(updated);
            if (domain === 'diagnostics') {
                setDiagnosticsRefreshNonce((n) => n + 1);
            }
            onSuccess?.();
            setSuccessMsg(`Activated "${file.name}" for ${copy.tabs[domain]}.`);
        } catch (err: any) {
            setErrorMsg(err?.message || 'Package validation or upload failed');
        } finally {
            setUploading(false);
            setUploadPercent(null);
        }
    };

    const tabIcon = (domain: ExtensionDomain) => {
        switch (domain) {
            case 'ocr':
                return <DocumentScannerRoundedIcon fontSize="small" aria-hidden="true" />;
            case 'maps':
                return <MapRoundedIcon fontSize="small" aria-hidden="true" />;
            case 'spectroscopy':
                return <ScienceRoundedIcon fontSize="small" aria-hidden="true" />;
            case 'trusted-certs':
                return <SecurityRoundedIcon fontSize="small" aria-hidden="true" />;
            case 'policy-packs':
                return <FactCheckRoundedIcon fontSize="small" aria-hidden="true" />;
            case 'eml':
                return <MemoryRoundedIcon fontSize="small" aria-hidden="true" />;
            case 'uff':
                return <FolderSharedRoundedIcon fontSize="small" aria-hidden="true" />;
            case 'diagnostics':
                return <MonitorHeartRoundedIcon fontSize="small" aria-hidden="true" />;
            case 'sop':
                return <MenuBookRoundedIcon fontSize="small" aria-hidden="true" />;
        }
    };

    if (session && session.isAdmin === false) {
        return (
            <section className="oscar-ext-page">
                <Alert severity="warning" data-testid="ext-admin-required-alert">
                    {copy.adminRequired}
                </Alert>
            </section>
        );
    }

    return (
        <section className="oscar-ext-page" data-testid="runtime-extensions-page">
            <Stack
                direction={{ xs: 'column', sm: 'row' }}
                spacing={2}
                sx={{
                    justifyContent: "space-between",
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    mb: 2
                }}>
                <Box sx={{ minInlineSize: 0 }}>
                    <Stack direction="row" spacing={1.5} sx={{
                        alignItems: "center"
                    }}>
                        <ExtensionRoundedIcon color="primary" aria-hidden="true" sx={{ fontSize: 34, flexShrink: 0 }} />
                        <Typography variant="h4" component="h1" sx={{ fontWeight: 700 }}>
                            {copy.pageTitle}
                        </Typography>
                    </Stack>
                    <Typography
                        variant="body2"
                        sx={{
                            color: "text.secondary",
                            mt: 0.5
                        }}>
                        {copy.pageSubtitle}
                    </Typography>
                </Box>
                <Button
                    variant="outlined"
                    type="button"
                    startIcon={<RefreshRoundedIcon />}
                    onClick={() => void loadAll()}
                    disabled={loading || uploading}
                    data-testid="ext-refresh-btn"
                >
                    {copy.refreshBtn}
                </Button>
            </Stack>

            <Alert severity="info" sx={{ mb: 2.5 }}>
                {copy.upgradeSafeNote}
            </Alert>

            {uploading && (
                <Box sx={{ mb: 2 }}>
                    <label htmlFor={progressId} style={{ display: 'block', fontSize: '0.875rem', marginBottom: 6 }}>
                        {copy.uploadingLabel}
                        {uploadPercent !== null ? ` (${uploadPercent}%)` : ''}
                    </label>
                    <progress
                        id={progressId}
                        className="oscar-ext-progress"
                        max={100}
                        {...(uploadPercent !== null ? { value: uploadPercent } : {})}
                    />
                </Box>
            )}

            {errorMsg && (
                <Alert severity="error" role="alert" sx={{ mb: 2 }} onClose={() => setErrorMsg(null)}>
                    {errorMsg}
                </Alert>
            )}

            <div role="status" aria-live="polite">
                {successMsg && (
                    <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSuccessMsg(null)}>
                        {successMsg}
                    </Alert>
                )}
            </div>

            <OverflowTabs<ExtensionDomain>
                items={TAB_ORDER.map((domain): OverflowTabItem<ExtensionDomain> => ({
                    value: domain,
                    label: copy.tabs[domain],
                    icon: tabIcon(domain),
                    id: `${baseId}-tab-${domain}`,
                    testId: domain === 'diagnostics' ? 'extensions-tab-diagnostics' : `ext-tab-${domain}`,
                }))}
                value={activeTab}
                onChange={selectTab}
                ariaLabel={copy.tablistLabel}
                moreButtonAriaLabel={copy.moreTabsLabel}
                moreButtonTestId="ext-tabs-more-btn"
                moreMenuTestId="ext-tabs-more-menu"
                moreItemTestIdPrefix="ext-more-item"
                className="oscar-ext-tabs-bar"
                recheckKey={language}
                onTabRef={(domain, el) => {
                    tabRefs.current[domain] = el;
                }}
            />

            {status && (
                <>
                    {/* 1. OCR Models & Engines */}
                    <ExtensionTabPanel
                        baseId={baseId}
                        domain="ocr"
                        active={activeTab === 'ocr'}
                        panelRef={(el) => {
                            panelRefs.current.ocr = el;
                        }}
                    >
                        <OcrExtensionPanel
                            baseId={baseId}
                            copy={copy}
                            ocr={status.ocr}
                            uploading={uploading}
                            onUploadFile={handleFileUpload}
                            onOpenConfirmDialog={openConfirmDialog}
                        />
                    </ExtensionTabPanel>

                    {/* 2. Offline Regional Maps (.pmtiles) */}
                    <ExtensionTabPanel
                        baseId={baseId}
                        domain="maps"
                        active={activeTab === 'maps'}
                        panelRef={(el) => {
                            panelRefs.current.maps = el;
                        }}
                    >
                        <MapsExtensionPanel
                            baseId={baseId}
                            copy={copy}
                            maps={status.maps}
                            uploading={uploading}
                            onStatusChange={setStatus}
                            onUploadFile={handleFileUpload}
                            onOpenConfirmDialog={openConfirmDialog}
                        />
                    </ExtensionTabPanel>

                    {/* 3. Spectroscopy / Nuclide ID */}
                    <ExtensionTabPanel
                        baseId={baseId}
                        domain="spectroscopy"
                        active={activeTab === 'spectroscopy'}
                        panelRef={(el) => {
                            panelRefs.current.spectroscopy = el;
                        }}
                    >
                        <SpectroscopyExtensionPanel
                            baseId={baseId}
                            copy={copy}
                            spectroscopy={status.spectroscopy}
                            syncVersion={statusSyncVersion}
                            uploading={uploading}
                            onStatusChange={setStatus}
                            onUploadFile={handleFileUpload}
                            onOpenConfirmDialog={openConfirmDialog}
                        />
                    </ExtensionTabPanel>

                    {/* 4. Trusted CA Certificates */}
                    <ExtensionTabPanel
                        baseId={baseId}
                        domain="trusted-certs"
                        active={activeTab === 'trusted-certs'}
                        panelRef={(el) => {
                            panelRefs.current['trusted-certs'] = el;
                        }}
                    >
                        <CaExtensionPanel
                            baseId={baseId}
                            copy={copy}
                            trustedCerts={status.trustedCerts}
                            uploading={uploading}
                            onUploadFile={handleFileUpload}
                            onOpenConfirmDialog={openConfirmDialog}
                        />
                    </ExtensionTabPanel>

                    {/* 5. Adjudication Policy Packs */}
                    <ExtensionTabPanel
                        baseId={baseId}
                        domain="policy-packs"
                        active={activeTab === 'policy-packs'}
                        panelRef={(el) => {
                            panelRefs.current['policy-packs'] = el;
                        }}
                    >
                        <PolicyPackExtensionPanel
                            baseId={baseId}
                            copy={copy}
                            policyPacks={status.policyPacks}
                            uploading={uploading}
                            onUploadFile={handleFileUpload}
                            onOpenConfirmDialog={openConfirmDialog}
                        />
                    </ExtensionTabPanel>

                    {/* 6. EML Primary-Scan Alarm Assessment */}
                    <ExtensionTabPanel
                        baseId={baseId}
                        domain="eml"
                        active={activeTab === 'eml'}
                        panelRef={(el) => {
                            panelRefs.current.eml = el;
                        }}
                    >
                        <EmlExtensionPanel
                            baseId={baseId}
                            copy={copy}
                            eml={status.eml}
                            uploading={uploading}
                            onUploadFile={handleFileUpload}
                            onOpenConfirmDialog={openConfirmDialog}
                        />
                    </ExtensionTabPanel>

                    {/* 7. Cargo NII (WCO UFF 2.0 / 3.0) SMB & Drop-Folder Integration */}
                    <ExtensionTabPanel
                        baseId={baseId}
                        domain="uff"
                        active={activeTab === 'uff'}
                        panelRef={(el) => {
                            panelRefs.current.uff = el;
                        }}
                    >
                        <CargoNiiExtensionPanel
                            copy={copy}
                            intlLocale={intlLocale}
                            uff={status.uff}
                            syncVersion={statusSyncVersion}
                            onStatusChange={setStatus}
                            onError={setErrorMsg}
                            onSuccess={setSuccessMsg}
                        />
                    </ExtensionTabPanel>

                    {/* 8. Predictive Maintenance Rules & Advisors */}
                    <ExtensionTabPanel
                        baseId={baseId}
                        domain="diagnostics"
                        active={activeTab === 'diagnostics'}
                        testId="diagnostics-extension-panel"
                        panelRef={(el) => {
                            panelRefs.current.diagnostics = el;
                        }}
                    >
                        <DiagnosticsExtensionPanel
                            baseId={baseId}
                            language={language}
                            intlLocale={intlLocale}
                            copy={copy}
                            diagnostics={status.diagnostics}
                            isActive={activeTab === 'diagnostics'}
                            refreshNonce={diagnosticsRefreshNonce}
                            uploading={uploading}
                            onStatusChange={setStatus}
                            onUploadFile={handleFileUpload}
                            onOpenConfirmDialog={openConfirmDialog}
                            onError={setErrorMsg}
                        />
                    </ExtensionTabPanel>

                    {/* 9. Organization SOP & Triage Playbook */}
                    <ExtensionTabPanel
                        baseId={baseId}
                        domain="sop"
                        active={activeTab === 'sop'}
                        testId="sop-extension-tab-panel"
                        panelRef={(el) => {
                            panelRefs.current.sop = el;
                        }}
                    >
                        <SopPackExtensionPanel
                            baseId={baseId}
                            language={language}
                            copy={copy}
                            isActive={activeTab === 'sop'}
                            refreshNonce={statusSyncVersion}
                            uploading={uploading}
                            onError={setErrorMsg}
                            onSuccess={setSuccessMsg}
                        />
                    </ExtensionTabPanel>
                </>
            )}

            {/* Native modal confirmation <dialog> (modern-web-guidance: dialog) */}
            <dialog
                ref={dialogRef}
                aria-labelledby={dialogTitleId}
                className="oscar-ext-dialog"
                onClose={() => void handleDialogClose()}
            >
                <div className="oscar-ext-dialog-body">
                    <Typography id={dialogTitleId} variant="h6" component="h2" sx={{ fontWeight: 700, mb: 1 }}>
                        {pendingConfirm?.title || copy.confirmResetTitle}
                    </Typography>
                    <Typography
                        variant="body2"
                        sx={{
                            color: "text.secondary",
                            mb: 2.5
                        }}>
                        {pendingConfirm?.body || copy.confirmResetBody}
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
                                data-testid="ext-dialog-confirm-btn"
                            >
                                {pendingConfirm?.confirmLabel || copy.confirmResetAction}
                            </Button>
                        </Stack>
                    </form>
                </div>
            </dialog>
        </section>
    );
}
