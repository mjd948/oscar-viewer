"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import {
    Box,
    Button,
    Card,
    CardContent,
    Checkbox,
    Divider,
    FormControlLabel,
    Grid,
    Stack,
    Switch,
    TextField,
    Typography,
} from '@mui/material';
import {
    normalizeTrustedHttpsConsoleUrl,
    SecurityPolicySummary,
} from '@/lib/data/oscar/AuthSessionApi';
import { UsersUiCopy } from '@/app/_components/users/usersAccessTypes';

export interface SignInSsoPolicyPanelProps {
    copy: UsersUiCopy;
    policyDraft: SecurityPolicySummary;
    setPolicyDraft: React.Dispatch<React.SetStateAction<SecurityPolicySummary | null>>;
    oidcSecretDraft: string;
    setOidcSecretDraft: React.Dispatch<React.SetStateAction<string>>;
    tunnelSecretDraft: string;
    setTunnelSecretDraft: React.Dispatch<React.SetStateAction<string>>;
    externalConsoleUrlError: string | null;
    setExternalConsoleUrlError: React.Dispatch<React.SetStateAction<string | null>>;
    onSavePolicy: (e: React.FormEvent) => Promise<void>;
}

export default function SignInSsoPolicyPanel({
    copy,
    policyDraft,
    setPolicyDraft,
    oidcSecretDraft,
    setOidcSecretDraft,
    tunnelSecretDraft,
    setTunnelSecretDraft,
    externalConsoleUrlError,
    setExternalConsoleUrlError,
    onSavePolicy,
}: SignInSsoPolicyPanelProps) {
    return (
        <Box component="form" onSubmit={onSavePolicy}>
            <Stack spacing={3}>
                <Box>
                    <Typography variant="h6">{copy.policyHeader}</Typography>
                    <Typography variant="body2" sx={{
                        color: "text.secondary"
                    }}>
                        {copy.policySubheader}
                    </Typography>
                </Box>

                <Grid container spacing={2}>
                    <Grid
                        size={{
                            xs: 12,
                            md: 6
                        }}>
                        <Card
                            variant="outlined"
                            sx={{
                                borderColor:
                                    policyDraft.idleTimeoutSeconds === 0 && policyDraft.absoluteTimeoutSeconds === 0
                                        ? 'primary.main'
                                        : 'divider',
                                borderWidth:
                                    policyDraft.idleTimeoutSeconds === 0 && policyDraft.absoluteTimeoutSeconds === 0 ? 2 : 1,
                            }}
                        >
                            <CardContent>
                                <Stack spacing={1}>
                                    <Typography variant="subtitle1" sx={{
                                        fontWeight: 700
                                    }}>
                                        {copy.presetStaySignedInTitle}
                                    </Typography>
                                    <Typography variant="body2" sx={{
                                        color: "text.secondary"
                                    }}>
                                        {copy.presetStaySignedInDesc}
                                    </Typography>
                                    <Box>
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            onClick={() =>
                                                setPolicyDraft({
                                                    ...policyDraft,
                                                    idleTimeoutSeconds: 0,
                                                    absoluteTimeoutSeconds: 0,
                                                    allowKeepSignedIn: true,
                                                })
                                            }
                                        >
                                            Apply Preset
                                        </Button>
                                    </Box>
                                </Stack>
                            </CardContent>
                        </Card>
                    </Grid>
                    <Grid
                        size={{
                            xs: 12,
                            md: 6
                        }}>
                        <Card
                            variant="outlined"
                            sx={{
                                borderColor:
                                    policyDraft.idleTimeoutSeconds === 1800 && policyDraft.absoluteTimeoutSeconds === 28800
                                        ? 'primary.main'
                                        : 'divider',
                                borderWidth:
                                    policyDraft.idleTimeoutSeconds === 1800 && policyDraft.absoluteTimeoutSeconds === 28800 ? 2 : 1,
                            }}
                        >
                            <CardContent>
                                <Stack spacing={1}>
                                    <Typography variant="subtitle1" sx={{
                                        fontWeight: 700
                                    }}>
                                        {copy.presetShiftKioskTitle}
                                    </Typography>
                                    <Typography variant="body2" sx={{
                                        color: "text.secondary"
                                    }}>
                                        {copy.presetShiftKioskDesc}
                                    </Typography>
                                    <Box>
                                        <Button
                                            size="small"
                                            variant="outlined"
                                            onClick={() =>
                                                setPolicyDraft({
                                                    ...policyDraft,
                                                    idleTimeoutSeconds: 1800,
                                                    absoluteTimeoutSeconds: 28800,
                                                })
                                            }
                                        >
                                            Apply Preset
                                        </Button>
                                    </Box>
                                </Stack>
                            </CardContent>
                        </Card>
                    </Grid>
                </Grid>

                <Grid container spacing={2}>
                    <Grid
                        size={{
                            xs: 12,
                            sm: 6
                        }}>
                        <TextField
                            fullWidth
                            type="number"
                            size="small"
                            label={copy.idleTimeoutLabel}
                            value={policyDraft.idleTimeoutSeconds}
                            onChange={(e) =>
                                setPolicyDraft({ ...policyDraft, idleTimeoutSeconds: Math.max(0, Number(e.target.value) || 0) })
                            }
                        />
                    </Grid>
                    <Grid
                        size={{
                            xs: 12,
                            sm: 6
                        }}>
                        <TextField
                            fullWidth
                            type="number"
                            size="small"
                            label={copy.maxTimeoutLabel}
                            value={policyDraft.absoluteTimeoutSeconds}
                            onChange={(e) =>
                                setPolicyDraft({ ...policyDraft, absoluteTimeoutSeconds: Math.max(0, Number(e.target.value) || 0) })
                            }
                        />
                    </Grid>
                    <Grid size={12}>
                        <FormControlLabel
                            control={
                                <Switch
                                    checked={policyDraft.allowKeepSignedIn}
                                    onChange={(_e, checked) => setPolicyDraft({ ...policyDraft, allowKeepSignedIn: checked })}
                                />
                            }
                            label={copy.allowKeepSignedInLabel}
                        />
                    </Grid>
                </Grid>

                <Divider />

                {/* Corporate OIDC SSO */}
                <Stack spacing={2}>
                    <Box>
                        <Typography variant="h6">{copy.oidcSectionTitle}</Typography>
                        <Typography variant="body2" sx={{
                            color: "text.secondary"
                        }}>
                            {copy.oidcSectionDesc}
                        </Typography>
                    </Box>
                    <FormControlLabel
                        control={
                            <Switch
                                checked={policyDraft.oidcEnabled}
                                onChange={(_e, checked) => setPolicyDraft({ ...policyDraft, oidcEnabled: checked })}
                            />
                        }
                        label={copy.enableOidcLabel}
                    />
                    {policyDraft.oidcEnabled && (
                        <Grid container spacing={2}>
                            <Grid
                                size={{
                                    xs: 12,
                                    sm: 6
                                }}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    label={copy.oidcProviderLabel}
                                    value={policyDraft.oidcProviderName}
                                    onChange={(e) => setPolicyDraft({ ...policyDraft, oidcProviderName: e.target.value })}
                                />
                            </Grid>
                            <Grid
                                size={{
                                    xs: 12,
                                    sm: 6
                                }}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    label={copy.oidcIssuerLabel}
                                    placeholder="https://idp.example.org/realms/facility"
                                    value={policyDraft.oidcIssuerUrl}
                                    onChange={(e) => setPolicyDraft({ ...policyDraft, oidcIssuerUrl: e.target.value })}
                                />
                            </Grid>
                            <Grid
                                size={{
                                    xs: 12,
                                    sm: 6
                                }}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    label={copy.oidcClientIdLabel}
                                    value={policyDraft.oidcClientId}
                                    onChange={(e) => setPolicyDraft({ ...policyDraft, oidcClientId: e.target.value })}
                                />
                            </Grid>
                            <Grid
                                size={{
                                    xs: 12,
                                    sm: 6
                                }}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    type="password"
                                    label={copy.oidcClientSecretLabel}
                                    value={oidcSecretDraft}
                                    onChange={(e) => setOidcSecretDraft(e.target.value)}
                                />
                            </Grid>
                            <Grid
                                size={{
                                    xs: 12,
                                    sm: 6
                                }}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    label={copy.oidcAdminGroupLabel}
                                    value={policyDraft.oidcAdminGroup}
                                    onChange={(e) => setPolicyDraft({ ...policyDraft, oidcAdminGroup: e.target.value })}
                                />
                            </Grid>
                            <Grid
                                size={{
                                    xs: 12,
                                    sm: 6
                                }}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    label={copy.oidcOperatorGroupLabel}
                                    value={policyDraft.oidcOperatorGroup}
                                    onChange={(e) => setPolicyDraft({ ...policyDraft, oidcOperatorGroup: e.target.value })}
                                    slotProps={{
                                        htmlInput: { spellCheck: false, autoCorrect: 'off', autoCapitalize: 'none' }
                                    }}
                                />
                            </Grid>
                            <Grid size={12}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    label={copy.oidcTrustedCaPathLabel}
                                    placeholder="/opt/oscar/trusted_certificates"
                                    value={policyDraft.oidcTrustedCaCertificatePath ?? ''}
                                    onChange={(e) =>
                                        setPolicyDraft({ ...policyDraft, oidcTrustedCaCertificatePath: e.target.value })
                                    }
                                    slotProps={{
                                        htmlInput: {
                                            spellCheck: false,
                                            autoCorrect: 'off',
                                            autoCapitalize: 'none',
                                            'data-testid': 'oidc-trusted-ca-path-input',
                                        }
                                    }}
                                />
                            </Grid>
                        </Grid>
                    )}
                    <TextField
                        fullWidth
                        size="small"
                        label={copy.externalConsoleUrlLabel}
                        placeholder="https://auth.hub.example.org/if/admin/"
                        value={policyDraft.externalIdentityConsoleUrl ?? ''}
                        error={Boolean(externalConsoleUrlError)}
                        helperText={externalConsoleUrlError || copy.externalConsoleUrlHelper}
                        onChange={(e) => {
                            if (externalConsoleUrlError) {
                                setExternalConsoleUrlError(null);
                            }
                            setPolicyDraft({ ...policyDraft, externalIdentityConsoleUrl: e.target.value });
                        }}
                        onBlur={() => {
                            const raw = (policyDraft.externalIdentityConsoleUrl ?? '').trim();
                            if (raw && !normalizeTrustedHttpsConsoleUrl(raw)) {
                                setExternalConsoleUrlError(copy.externalConsoleUrlError);
                            }
                        }}
                        slotProps={{
                            htmlInput: {
                                spellCheck: false,
                                autoCorrect: 'off',
                                autoCapitalize: 'none',
                                'data-testid': 'external-sso-console-url-input',
                            }
                        }}
                    />
                </Stack>

                <Divider />

                {/* Trusted Tunnel SSO */}
                <Stack spacing={2}>
                    <Box>
                        <Typography variant="h6">{copy.tunnelSsoTitle}</Typography>
                        <Typography variant="body2" sx={{
                            color: "text.secondary"
                        }}>
                            {copy.tunnelSsoDesc}
                        </Typography>
                    </Box>
                    <FormControlLabel
                        control={
                            <Switch
                                checked={policyDraft.trustedTunnelSsoEnabled}
                                onChange={(_e, checked) =>
                                    setPolicyDraft({
                                        ...policyDraft,
                                        trustedTunnelSsoEnabled: checked,
                                        trustedTunnelUserHeader:
                                            policyDraft.trustedTunnelUserHeader || 'X-Authentik-Username',
                                        trustedTunnelGroupsHeader:
                                            policyDraft.trustedTunnelGroupsHeader || 'X-Authentik-Groups',
                                    })
                                }
                                slotProps={{
                                    input: { 'data-testid': 'enable-tunnel-sso-switch' } as React.InputHTMLAttributes<HTMLInputElement>
                                }}
                            />
                        }
                        label={copy.enableTunnelSsoLabel}
                    />
                    {policyDraft.trustedTunnelSsoEnabled && (
                        <Grid container spacing={2}>
                            <Grid
                                size={{
                                    xs: 12,
                                    sm: 4
                                }}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    label={copy.tunnelHeaderLabel}
                                    placeholder="X-Authentik-Username"
                                    value={policyDraft.trustedTunnelUserHeader ?? 'X-Authentik-Username'}
                                    onChange={(e) => setPolicyDraft({ ...policyDraft, trustedTunnelUserHeader: e.target.value })}
                                    slotProps={{
                                        htmlInput: {
                                            spellCheck: false,
                                            autoCorrect: 'off',
                                            autoCapitalize: 'none',
                                            'data-testid': 'tunnel-user-header-input',
                                        }
                                    }}
                                />
                            </Grid>
                            <Grid
                                size={{
                                    xs: 12,
                                    sm: 4
                                }}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    label={copy.tunnelGroupsHeaderLabel}
                                    placeholder="X-Authentik-Groups"
                                    value={policyDraft.trustedTunnelGroupsHeader ?? 'X-Authentik-Groups'}
                                    onChange={(e) => setPolicyDraft({ ...policyDraft, trustedTunnelGroupsHeader: e.target.value })}
                                    slotProps={{
                                        htmlInput: {
                                            spellCheck: false,
                                            autoCorrect: 'off',
                                            autoCapitalize: 'none',
                                            'data-testid': 'tunnel-groups-header-input',
                                        }
                                    }}
                                />
                            </Grid>
                            <Grid
                                size={{
                                    xs: 12,
                                    sm: 4
                                }}>
                                <TextField
                                    fullWidth
                                    size="small"
                                    type="password"
                                    label={copy.tunnelSecretLabel}
                                    value={tunnelSecretDraft}
                                    onChange={(e) => setTunnelSecretDraft(e.target.value)}
                                />
                            </Grid>
                            <Grid size={12}>
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            checked={policyDraft.trustedTunnelAutoProvisionViewer}
                                            onChange={(_e, checked) =>
                                                setPolicyDraft({ ...policyDraft, trustedTunnelAutoProvisionViewer: checked })
                                            }
                                        />
                                    }
                                    label={copy.tunnelAutoViewerLabel}
                                />
                            </Grid>
                        </Grid>
                    )}
                </Stack>

                <Box>
                    <Button type="submit" variant="contained">
                        {copy.savePolicyBtn}
                    </Button>
                </Box>
            </Stack>
        </Box>
    );
}
