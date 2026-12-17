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
    TextField,
    Typography,
    useTheme,
} from '@mui/material';
import Inventory2RoundedIcon from '@mui/icons-material/Inventory2Rounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import GavelRoundedIcon from '@mui/icons-material/GavelRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import {
    extractArchiveHolds,
    HOST_ADMIN_STORE_KEY_RE,
    HOST_ADMIN_UUID_RE,
    type HostAdminTaskResult,
    validateHoldReason,
} from '@/lib/data/oscar/HostAdminApi';
import {
    CollapsibleAdminSection,
    type CreatedHoldSummary,
    HostAdminResultOutputBox,
    type HostAdminRunActionFn,
    type HostAdminRunningTask,
    type HostAdminTranslateFn,
    type PendingConfirmRequest,
    translateHostAdminTaskState,
} from '@/app/_components/health/host-admin/hostAdminShared';

export interface HostAdminArchiveCardProps {
    idPrefix: string;
    t: HostAdminTranslateFn;
    expanded: boolean;
    onToggle: () => void;
    actionsDisabled: boolean;
    runningTask: HostAdminRunningTask | null;
    tableHeaderBg: string;
    archiveStatusResult: HostAdminTaskResult | undefined;
    archiveVerifyResult: HostAdminTaskResult | undefined;
    archiveHoldListResult: HostAdminTaskResult | undefined;
    archiveHoldCreateResult: HostAdminTaskResult | undefined;
    archiveHoldReleaseResult: HostAdminTaskResult | undefined;
    runAction: HostAdminRunActionFn;
    openConfirm: (req: PendingConfirmRequest) => void;
}

export default function HostAdminArchiveCard({
    idPrefix,
    t,
    expanded,
    onToggle,
    actionsDisabled,
    runningTask,
    tableHeaderBg,
    archiveStatusResult,
    archiveVerifyResult,
    archiveHoldListResult,
    archiveHoldCreateResult,
    archiveHoldReleaseResult,
    runAction,
    openConfirm,
}: HostAdminArchiveCardProps) {
    const theme = useTheme();
    const createHoldDialogRef = React.useRef<HTMLDialogElement | null>(null);

    const [releaseHoldIdInput, setReleaseHoldIdInput] = React.useState<string>('');
    const [archiveFormError, setArchiveFormError] = React.useState<string | null>(null);
    const [createdHoldIds, setCreatedHoldIds] = React.useState<CreatedHoldSummary[]>([]);
    const [holdStoreKey, setHoldStoreKey] = React.useState<string>('');
    const [holdIdScope, setHoldIdScope] = React.useState<string>('0');
    const [holdGeneration, setHoldGeneration] = React.useState<string>('');
    const [holdReason, setHoldReason] = React.useState<string>('');
    const [createHoldError, setCreateHoldError] = React.useState<string | null>(null);

    const mergedArchiveHolds = React.useMemo(() => {
        const fromList = extractArchiveHolds(archiveHoldListResult);
        const byId = new Map(fromList.map((item) => [item.holdId, item]));
        for (const created of createdHoldIds) {
            if (!byId.has(created.holdId)) {
                byId.set(created.holdId, created);
            }
        }
        return Array.from(byId.values());
    }, [archiveHoldListResult, createdHoldIds]);

    const openCreateHoldDialog = () => {
        setCreateHoldError(null);
        const dlg = createHoldDialogRef.current;
        if (dlg && typeof dlg.showModal === 'function' && !dlg.open) {
            dlg.returnValue = '';
            dlg.showModal();
        }
    };

    const handleCreateHoldSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setCreateHoldError(null);
        const storeKey = holdStoreKey.trim();
        if (!storeKey || storeKey.startsWith('-') || !HOST_ADMIN_STORE_KEY_RE.test(storeKey)) {
            setCreateHoldError(t('hostAdminArchiveErrStoreKey'));
            return;
        }
        const scopeNum = Number(holdIdScope.trim());
        if (!Number.isInteger(scopeNum) || scopeNum < 0 || scopeNum > 2147483647) {
            setCreateHoldError(t('hostAdminArchiveErrIdScope'));
            return;
        }
        const gen = holdGeneration.trim();
        if (!HOST_ADMIN_UUID_RE.test(gen)) {
            setCreateHoldError(t('hostAdminArchiveErrGeneration'));
            return;
        }
        const reason = holdReason.trim();
        if (!validateHoldReason(reason)) {
            setCreateHoldError(t('hostAdminArchiveErrReason'));
            return;
        }

        createHoldDialogRef.current?.close('submitted');
        const res = await runAction('archive-hold-create', {
            storeKey,
            idScope: scopeNum,
            generation: gen,
            reason,
        });
        if (res?.state === 'SUCCEEDED') {
            const createdId = typeof res.data?.holdId === 'string' ? res.data.holdId : '';
            if (createdId) {
                setCreatedHoldIds((prev) => [
                    { holdId: createdId, storeKey, idScope: scopeNum, generation: gen, reason },
                    ...prev.filter((h) => h.holdId !== createdId),
                ]);
            }
            setHoldStoreKey('');
            setHoldIdScope('0');
            setHoldGeneration('');
            setHoldReason('');
        }
    };

    const triggerReleaseHold = (holdId: string) => {
        const trimmed = holdId.trim();
        setArchiveFormError(null);
        if (!HOST_ADMIN_UUID_RE.test(trimmed)) {
            setArchiveFormError(t('hostAdminArchiveErrHoldId'));
            return;
        }
        openConfirm({
            title: t('hostAdminArchiveReleaseConfirmTitle'),
            body: t('hostAdminArchiveReleaseConfirmBody', { holdId: trimmed }),
            confirmLabel: t('hostAdminArchiveHoldReleaseBtn'),
            confirmColor: 'warning',
            onConfirm: async () => {
                const res = await runAction('archive-hold-release', { holdId: trimmed });
                if (res?.state === 'SUCCEEDED') {
                    setCreatedHoldIds((prev) => prev.filter((h) => h.holdId !== trimmed));
                    setReleaseHoldIdInput('');
                }
            },
        });
    };

    return (
        <>
            <CollapsibleAdminSection
                id={`${idPrefix}-sec-archive`}
                testId="host-admin-archive-section"
                title={t('hostAdminArchiveSectionTitle')}
                description={t('hostAdminArchiveSectionDesc')}
                icon={<Inventory2RoundedIcon color="primary" fontSize="small" aria-hidden="true" />}
                expanded={expanded}
                onToggle={onToggle}
            >
                <Stack spacing={1.5}>
                    <Stack direction="row" spacing={1} useFlexGap sx={{
                        flexWrap: "wrap"
                    }}>
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            startIcon={<RefreshRoundedIcon aria-hidden="true" />}
                            disabled={actionsDisabled}
                            onClick={() => void runAction('archive-status', {})}
                            data-testid="host-admin-archive-status-btn"
                        >
                            {t('hostAdminArchiveStatusBtn')}
                        </Button>
                        <Button
                            type="button"
                            size="small"
                            variant="contained"
                            startIcon={<VerifiedUserRoundedIcon aria-hidden="true" />}
                            disabled={actionsDisabled}
                            onClick={() => void runAction('archive-verify', {})}
                            data-testid="host-admin-archive-verify-btn"
                        >
                            {t('hostAdminArchiveVerifyBtn')}
                        </Button>
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            startIcon={<GavelRoundedIcon aria-hidden="true" />}
                            disabled={actionsDisabled}
                            onClick={() => void runAction('archive-hold-list', {})}
                            data-testid="host-admin-archive-holds-refresh-btn"
                        >
                            {t('hostAdminArchiveHoldsRefreshBtn')}
                        </Button>
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            color="secondary"
                            disabled={actionsDisabled}
                            onClick={openCreateHoldDialog}
                            data-testid="host-admin-archive-hold-open-create-btn"
                        >
                            {t('hostAdminArchiveHoldCreateOpenBtn')}
                        </Button>
                    </Stack>

                    {runningTask?.action === 'archive-verify' && (
                        <Alert severity="info" variant="outlined" data-testid="host-admin-archive-verify-progress">
                            {t('hostAdminArchiveVerifyProgress', {
                                state: translateHostAdminTaskState(runningTask.state, t),
                            })}
                        </Alert>
                    )}

                    <HostAdminResultOutputBox result={archiveStatusResult} testId="host-admin-archive-status-result" t={t} />
                    <HostAdminResultOutputBox result={archiveVerifyResult} testId="host-admin-archive-verify-result" t={t} />
                    <HostAdminResultOutputBox result={archiveHoldCreateResult} testId="host-admin-archive-hold-create-result" t={t} />
                    <HostAdminResultOutputBox result={archiveHoldReleaseResult} testId="host-admin-archive-hold-release-result" t={t} />

                    {/* Legal Holds Table */}
                    {mergedArchiveHolds.length > 0 ? (
                        <div
                            className="oscar-host-admin-table-wrap"
                            tabIndex={0}
                            role="region"
                            aria-label={t('hostAdminArchiveHoldsTableLabel')}
                            data-testid="host-admin-archive-holds-table"
                        >
                            <table className="oscar-host-admin-table">
                                <thead>
                                    <tr style={{ backgroundColor: tableHeaderBg }}>
                                        <th scope="col">{t('hostAdminArchiveColHoldId')}</th>
                                        <th scope="col">{t('hostAdminArchiveColStoreKey')}</th>
                                        <th scope="col">{t('hostAdminArchiveColScope')}</th>
                                        <th scope="col">{t('hostAdminArchiveColReason')}</th>
                                        <th scope="col">{t('hostAdminArchiveColActions')}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {mergedArchiveHolds.map((hold) => (
                                        <tr key={hold.holdId}>
                                            <td style={{ fontFamily: 'monospace' }}>{hold.holdId}</td>
                                            <td>{hold.storeKey ?? '—'}</td>
                                            <td>{hold.idScope ?? '—'}</td>
                                            <td>{hold.reason ?? '—'}</td>
                                            <td>
                                                <Button
                                                    type="button"
                                                    size="small"
                                                    variant="outlined"
                                                    color="warning"
                                                    disabled={actionsDisabled}
                                                    onClick={() => triggerReleaseHold(hold.holdId)}
                                                    data-testid={`host-admin-release-hold-${hold.holdId}`}
                                                >
                                                    {t('hostAdminArchiveHoldReleaseBtn')}
                                                </Button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <Typography variant="body2" sx={{
                            color: "text.secondary"
                        }}>
                            {t('hostAdminArchiveHoldsEmpty')}
                        </Typography>
                    )}

                    {/* Direct release by UUID */}
                    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{
                        alignItems: { xs: 'stretch', sm: 'flex-start' }
                    }}>
                        <TextField
                            size="small"
                            label={t('hostAdminArchiveHoldReleaseByIdLabel')}
                            placeholder={t('hostAdminArchiveHoldReleaseByIdPlaceholder')}
                            value={releaseHoldIdInput}
                            disabled={actionsDisabled}
                            onChange={(e) => {
                                setReleaseHoldIdInput(e.target.value);
                                setArchiveFormError(null);
                            }}
                            sx={{ minInlineSize: { xs: '100%', sm: 320 } }}
                            data-testid="host-admin-archive-hold-release-id-input"
                            slotProps={{
                                htmlInput: {
                                    autoCorrect: 'off',
                                    autoCapitalize: 'none',
                                    spellCheck: false,
                                }
                            }}
                        />
                        <Button
                            type="button"
                            size="small"
                            variant="outlined"
                            color="warning"
                            disabled={actionsDisabled || !releaseHoldIdInput.trim()}
                            onClick={() => triggerReleaseHold(releaseHoldIdInput)}
                            data-testid="host-admin-archive-hold-release-btn"
                            sx={{ minBlockSize: 40 }}
                        >
                            {t('hostAdminArchiveHoldReleaseBtn')}
                        </Button>
                    </Stack>

                    {archiveFormError && (
                        <Alert severity="error" role="alert" data-testid="host-admin-archive-error">
                            {archiveFormError}
                        </Alert>
                    )}

                    <Alert
                        severity="info"
                        variant="outlined"
                        data-testid="host-admin-archive-purge-cli-note"
                    >
                        {t('hostAdminArchivePurgeCliNote')}
                    </Alert>
                </Stack>
            </CollapsibleAdminSection>

            {/* Native modal <dialog> for creating a Legal Retention Hold */}
            <dialog
                ref={createHoldDialogRef}
                aria-labelledby={`${idPrefix}-create-hold-title`}
                data-testid="host-admin-create-hold-dialog"
                className="oscar-host-admin-dialog"
                style={{
                    backgroundColor: theme.palette.background.paper,
                    color: theme.palette.text.primary,
                    borderColor: theme.palette.divider,
                }}
            >
                <div className="oscar-host-admin-dialog-body">
                    <Typography
                        id={`${idPrefix}-create-hold-title`}
                        variant="h6"
                        component="h1"
                        sx={{ fontWeight: 700, mb: 0.75 }}
                    >
                        {t('hostAdminArchiveCreateDialogTitle')}
                    </Typography>
                    <Typography
                        variant="body2"
                        sx={{
                            color: "text.secondary",
                            mb: 2
                        }}>
                        {t('hostAdminArchiveCreateDialogBody')}
                    </Typography>
                    <Box
                        component="form"
                        onSubmit={(e) => void handleCreateHoldSubmit(e)}
                        aria-labelledby={`${idPrefix}-create-hold-title`}
                        noValidate
                    >
                        <Stack spacing={1.5}>
                            <TextField
                                size="small"
                                required
                                label={t('hostAdminArchiveStoreKeyLabel')}
                                helperText={t('hostAdminArchiveStoreKeyHelper')}
                                value={holdStoreKey}
                                onChange={(e) => {
                                    setHoldStoreKey(e.target.value);
                                    setCreateHoldError(null);
                                }}
                                data-testid="host-admin-create-hold-store-key"
                                slotProps={{
                                    htmlInput: {
                                        autoCorrect: 'off',
                                        autoCapitalize: 'none',
                                        spellCheck: false,
                                    }
                                }}
                            />
                            <TextField
                                size="small"
                                required
                                type="text"
                                label={t('hostAdminArchiveIdScopeLabel')}
                                helperText={t('hostAdminArchiveIdScopeHelper')}
                                value={holdIdScope}
                                onChange={(e) => {
                                    setHoldIdScope(e.target.value);
                                    setCreateHoldError(null);
                                }}
                                data-testid="host-admin-create-hold-id-scope"
                                slotProps={{
                                    htmlInput: { inputMode: 'numeric', autoCorrect: 'off' }
                                }}
                            />
                            <TextField
                                size="small"
                                required
                                label={t('hostAdminArchiveGenerationLabel')}
                                helperText={t('hostAdminArchiveGenerationHelper')}
                                value={holdGeneration}
                                onChange={(e) => {
                                    setHoldGeneration(e.target.value);
                                    setCreateHoldError(null);
                                }}
                                data-testid="host-admin-create-hold-generation"
                                slotProps={{
                                    htmlInput: {
                                        autoCorrect: 'off',
                                        autoCapitalize: 'none',
                                        spellCheck: false,
                                    }
                                }}
                            />
                            <TextField
                                size="small"
                                required
                                multiline
                                minRows={2}
                                label={t('hostAdminArchiveReasonLabel')}
                                helperText={t('hostAdminArchiveReasonHelper')}
                                value={holdReason}
                                onChange={(e) => {
                                    setHoldReason(e.target.value);
                                    setCreateHoldError(null);
                                }}
                                data-testid="host-admin-create-hold-reason"
                            />
                            {createHoldError && (
                                <Alert severity="error" role="alert" data-testid="host-admin-create-hold-error">
                                    {createHoldError}
                                </Alert>
                            )}
                            <Stack
                                direction="row"
                                spacing={1.5}
                                sx={{
                                    justifyContent: "flex-end",
                                    pt: 0.5
                                }}>
                                <Button
                                    type="button"
                                    variant="outlined"
                                    autoFocus
                                    onClick={() => createHoldDialogRef.current?.close('cancel')}
                                    data-testid="host-admin-create-hold-cancel-btn"
                                >
                                    {t('hostAdminCancelBtn')}
                                </Button>
                                <Button
                                    type="submit"
                                    variant="contained"
                                    data-testid="host-admin-create-hold-submit-btn"
                                >
                                    {t('hostAdminArchiveCreateSubmitBtn')}
                                </Button>
                            </Stack>
                        </Stack>
                    </Box>
                </div>
            </dialog>
        </>
    );
}
