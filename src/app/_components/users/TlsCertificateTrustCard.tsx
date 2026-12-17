'use client';

import React from 'react';
import {
    Alert,
    Box,
    Button,
    Chip,
    Paper,
    Stack,
    Typography,
} from '@mui/material';
import DownloadRoundedIcon from '@mui/icons-material/DownloadRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import type { Locale } from '@/app/contexts/LanguageContext';
import { getEnglishLocaleBundle, useLocaleBundle } from '@/lib/i18n/localeLoader';
import {
    fetchGatewayTlsStatusSafe,
    GatewayTlsStatus,
    getGatewayTlsCertificateDownloadUrl,
} from '@/lib/data/oscar/GatewayTlsApi';

interface OsTrustGuide {
    os: string;
    steps: string;
}

interface TlsTrustCopy {
    title: string;
    subtitle: string;
    downloadCaBtn: string;
    downloadLeafBtn: string;
    downloadChainBtn: string;
    badgeCaReady: string;
    badgeSelfSigned: string;
    fingerprintLabel: string;
    selfSignedMobileNote: string;
    tunnelTip: string;
    howToSummary: string;
    guides: OsTrustGuide[];
}

export interface TlsCertificateTrustCardProps {
    locale: Locale;
    defaultExpanded?: boolean;
    compact?: boolean;
    testIdPrefix?: string;
}

export function TlsCertificateTrustCard({
    locale,
    defaultExpanded = false,
    compact = false,
    testIdPrefix = 'tls-cert-trust',
}: TlsCertificateTrustCardProps) {
    const bundle = useLocaleBundle(locale);
    const copy: TlsTrustCopy = bundle.admin.tlsTrust ?? getEnglishLocaleBundle().admin.tlsTrust;
    const [tlsStatus, setTlsStatus] = React.useState<GatewayTlsStatus | null>(null);

    React.useEffect(() => {
        const controller = new AbortController();
        fetchGatewayTlsStatusSafe({ signal: controller.signal })
            .then((res) => {
                if (res) {
                    setTlsStatus(res);
                }
            })
            .catch(() => {});
        return () => controller.abort();
    }, []);

    const isCa = Boolean(tlsStatus?.trustCertificateIsCa);
    const hasChain = (tlsStatus?.chainLength ?? 0) > 1;
    const downloadUrl = getGatewayTlsCertificateDownloadUrl('trust');
    const chainUrl = getGatewayTlsCertificateDownloadUrl('chain');
    const suggestedFilename = isCa ? 'oscar-ca-certificate.crt' : 'oscar-https-certificate.crt';

    return (
        <Paper
            variant="outlined"
            sx={{ p: compact ? 1.75 : 2, bgcolor: 'action.hover' }}
            data-testid={`${testIdPrefix}-card`}
        >
            <Stack spacing={1.25} sx={{
                alignItems: "flex-start"
            }}>
                <Stack
                    direction="row"
                    spacing={1}
                    useFlexGap
                    sx={{
                        alignItems: "center",
                        flexWrap: "wrap"
                    }}>
                    <VerifiedUserRoundedIcon fontSize="small" color="primary" aria-hidden="true" />
                    <Typography variant="subtitle2" sx={{
                        fontWeight: 700
                    }}>
                        {copy.title}
                    </Typography>
                    {tlsStatus?.available && (
                        <Chip
                            size="small"
                            color={isCa ? 'success' : 'info'}
                            variant="outlined"
                            label={isCa ? copy.badgeCaReady : copy.badgeSelfSigned}
                            data-testid={`${testIdPrefix}-type-chip`}
                        />
                    )}
                </Stack>

                <Typography variant="body2" sx={{
                    color: "text.secondary"
                }}>
                    {copy.subtitle}
                </Typography>

                <Stack
                    direction="row"
                    spacing={1}
                    useFlexGap
                    sx={{
                        flexWrap: "wrap",
                        alignItems: "center"
                    }}>
                    <Button
                        component="a"
                        href={downloadUrl}
                        download={suggestedFilename}
                        variant="outlined"
                        size="small"
                        startIcon={<DownloadRoundedIcon fontSize="small" aria-hidden="true" />}
                        data-testid={`${testIdPrefix}-download-btn`}
                        sx={{ textTransform: 'none', minHeight: 36 }}
                    >
                        {isCa ? copy.downloadCaBtn : copy.downloadLeafBtn}
                    </Button>
                    {hasChain && (
                        <Button
                            component="a"
                            href={chainUrl}
                            download="oscar-https-chain.crt"
                            variant="text"
                            size="small"
                            data-testid={`${testIdPrefix}-download-chain-btn`}
                            sx={{ textTransform: 'none', minHeight: 36 }}
                        >
                            {copy.downloadChainBtn}
                        </Button>
                    )}
                </Stack>

                {tlsStatus?.trustCertificateSha256 && (
                    <Typography
                        variant="caption"
                        data-testid={`${testIdPrefix}-fingerprint`}
                        sx={{
                            color: "text.secondary",
                            fontFamily: 'monospace',
                            wordBreak: 'break-all'
                        }}>
                        {copy.fingerprintLabel}: {tlsStatus.trustCertificateSha256}
                    </Typography>
                )}

                {tlsStatus?.available && !isCa && (
                    <Alert severity="info" sx={{ width: '100%', py: 0.25 }} data-testid={`${testIdPrefix}-mobile-ca-note`}>
                        <Typography variant="caption">{copy.selfSignedMobileNote}</Typography>
                    </Alert>
                )}

                <Box
                    component="details"
                    open={defaultExpanded}
                    data-testid={`${testIdPrefix}-instructions`}
                    sx={{
                        width: '100%',
                        border: 1,
                        borderColor: 'divider',
                        borderRadius: 1,
                        bgcolor: 'background.paper',
                    }}
                >
                    <Box
                        component="summary"
                        sx={{
                            px: 1.5,
                            py: 1,
                            cursor: 'pointer',
                            fontWeight: 600,
                            fontSize: '0.85rem',
                            userSelect: 'none',
                        }}
                    >
                        {copy.howToSummary}
                    </Box>
                    <Stack spacing={1} sx={{ px: 1.5, pb: 1.5, pt: 0.5 }}>
                        {copy.guides.map((g) => (
                            <Box key={g.os}>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 700,
                                        display: 'block'
                                    }}>
                                    {g.os}
                                </Typography>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        display: 'block',
                                        lineHeight: 1.45
                                    }}>
                                    {g.steps}
                                </Typography>
                            </Box>
                        ))}
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                fontStyle: 'italic',
                                pt: 0.25
                            }}>
                            {copy.tunnelTip}
                        </Typography>
                    </Stack>
                </Box>
            </Stack>
        </Paper>
    );
}
