"use client";

/*
 * Copyright (c) 2024. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from "react";
import {
    Alert,
    Button,
    Chip,
    CircularProgress,
    Paper,
    Stack,
    Typography,
} from "@mui/material";
import CompareArrowsRoundedIcon from "@mui/icons-material/CompareArrowsRounded";
import LayersRoundedIcon from "@mui/icons-material/LayersRounded";
import {UffSearchMatch} from "@/lib/data/oscar/CargoUffApi";
import {FederatedVehicleSearchResult} from "@/lib/data/oscar/VehicleSearch";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import {
    AdjudicationTranslateFn,
    UffStatusState,
    UffViewerTarget,
} from "./adjudicationDetailTypes";

export interface MediaOcrCorrelationPanelProps {
    language: string;
    t: AdjudicationTranslateFn;
    showRelatedPassesBanner: boolean;
    relatedVehicleResult: FederatedVehicleSearchResult | null;
    effectiveCorrelationVehicleId: string;
    onOpenVehicleComparison: () => void;
    uffEnabled: boolean;
    uffStatus: UffStatusState | null;
    correlatedUffMatches: UffSearchMatch[];
    isReadOnlyViewer: boolean;
    linkingUffUuid: string | null;
    onOpenUffViewer: (target: UffViewerTarget) => void;
    onLinkUff: (uffUuid: string) => void;
}

export function MediaOcrCorrelationPanel({
    language,
    t,
    showRelatedPassesBanner,
    relatedVehicleResult,
    effectiveCorrelationVehicleId,
    onOpenVehicleComparison,
    uffEnabled,
    uffStatus,
    correlatedUffMatches,
    isReadOnlyViewer,
    linkingUffUuid,
    onOpenUffViewer,
    onLinkUff,
}: MediaOcrCorrelationPanelProps) {
    return (
        <>
            {showRelatedPassesBanner && relatedVehicleResult && (
                <Paper
                    variant="outlined"
                    data-testid="vehicle-related-passes-banner"
                    sx={{
                        p: 2,
                        borderColor: "secondary.main",
                        bgcolor: "action.hover",
                    }}
                >
                    <Stack
                        direction={{xs: "column", md: "row"}}
                        spacing={1.5}
                        sx={{
                            alignItems: {xs: "flex-start", md: "center"},
                            justifyContent: "space-between",
                        }}>
                        <Stack spacing={0.75}>
                            <Typography variant="subtitle1" sx={{fontWeight: 700}}>
                                {t("vehicleCorrelationBannerTitle", {
                                    vehicleId:
                                        relatedVehicleResult.formattedVehicleId
                                        || effectiveCorrelationVehicleId,
                                })}
                            </Typography>
                            <Typography
                                variant="caption"
                                data-testid="vehicle-related-window-note"
                                sx={{color: "text.secondary", textWrap: "pretty"}}>
                                {relatedVehicleResult.truncated
                                    ? t("vehicleRelatedWindowTruncatedSummary", {
                                        limit: relatedVehicleResult.limitPerNode ?? 200,
                                    })
                                    : t("vehicleRelatedWindowSummary")}
                            </Typography>
                            <Stack
                                direction="row"
                                spacing={1}
                                useFlexGap
                                sx={{flexWrap: "wrap", alignItems: "center"}}>
                                <Chip
                                    size="small"
                                    color="primary"
                                    variant="outlined"
                                    label={t("vehicleSearchSummaryChip", {
                                        passes: relatedVehicleResult.summary.totalPasses,
                                        lanes: relatedVehicleResult.summary.distinctLanes,
                                        nodes: relatedVehicleResult.summary.distinctNodes,
                                    })}
                                />
                                {relatedVehicleResult.summary.openAlarmPasses > 0 && (
                                    <Chip
                                        size="small"
                                        color="warning"
                                        label={t("vehicleCorrelationOpenAlarms", {
                                            count: relatedVehicleResult.summary.openAlarmPasses,
                                        })}
                                    />
                                )}
                                {relatedVehicleResult.summary.spectroscopicPasses > 0 && (
                                    <Chip
                                        size="small"
                                        color="info"
                                        variant="outlined"
                                        label={t("vehicleCorrelationSpectroscopic", {
                                            count: relatedVehicleResult.summary.spectroscopicPasses,
                                        })}
                                    />
                                )}
                                {relatedVehicleResult.summary.confirmedIsotopes.length > 0 && (
                                    <Chip
                                        size="small"
                                        color="secondary"
                                        variant="outlined"
                                        label={relatedVehicleResult.summary.confirmedIsotopes.join(", ")}
                                    />
                                )}
                            </Stack>
                        </Stack>
                        <Button
                            type="button"
                            variant="contained"
                            color="secondary"
                            size="small"
                            startIcon={<CompareArrowsRoundedIcon/>}
                            onClick={onOpenVehicleComparison}
                            data-testid="open-vehicle-pass-comparison"
                            sx={{whiteSpace: "nowrap"}}
                        >
                            {t("vehicleComparePassesButton", {
                                count: relatedVehicleResult.passes.length,
                            })}
                        </Button>
                    </Stack>
                </Paper>
            )}

            {uffEnabled && uffStatus && ((uffStatus.indexing && (uffStatus.indexedCount ?? 0) === 0) || uffStatus.truncated || Boolean(uffStatus.lastError)) && (
                <Stack spacing={1}>
                    {uffStatus.indexing && (uffStatus.indexedCount ?? 0) === 0 && (
                        <Alert
                            severity="info"
                            role="status"
                            icon={<CircularProgress size={14} aria-label={t("uffIndexingInProgress")}/>}
                            data-testid="adjudication-uff-indexing-notice"
                            sx={{py: 0.25, "& .MuiAlert-message": {textWrap: "pretty"}}}
                        >
                            {t("adjudicationUffIndexingNotice")}
                        </Alert>
                    )}
                    {uffStatus.truncated && (
                        <Alert
                            severity="warning"
                            role="status"
                            data-testid="adjudication-uff-truncated-notice"
                            sx={{py: 0.25, "& .MuiAlert-message": {textWrap: "pretty"}}}
                        >
                            {t("adjudicationUffTruncatedNotice", {
                                indexed: (uffStatus.indexedCount ?? uffStatus.maxIndexedFiles ?? 0).toLocaleString(getIntlLocale(language)),
                                discovered: (uffStatus.discoveredTotal ?? uffStatus.indexedCount ?? 0).toLocaleString(getIntlLocale(language)),
                            })}
                        </Alert>
                    )}
                    {uffStatus.lastError && (
                        <Alert
                            severity="warning"
                            role="status"
                            data-testid="adjudication-uff-stale-notice"
                            sx={{py: 0.25, "& .MuiAlert-message": {textWrap: "pretty"}}}
                        >
                            {t("adjudicationUffStaleNotice", {error: uffStatus.lastError})}
                        </Alert>
                    )}
                </Stack>
            )}

            {uffEnabled && correlatedUffMatches.length > 0 && (
                <Paper
                    variant="outlined"
                    data-testid="correlated-cargo-uff-banner"
                    sx={{
                        p: 1.5,
                        borderColor: "primary.main",
                        bgcolor: "action.hover",
                    }}
                >
                    <Stack
                        direction={{xs: "column", md: "row"}}
                        spacing={1.5}
                        useFlexGap
                        sx={{
                            alignItems: {xs: "flex-start", md: "center"},
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            minInlineSize: 0,
                        }}>
                        <Stack
                            direction="row"
                            spacing={1}
                            useFlexGap
                            sx={{
                                alignItems: "center",
                                flexWrap: "wrap",
                                minInlineSize: 0,
                                flex: "1 1 240px",
                            }}>
                            <LayersRoundedIcon color="primary" fontSize="small"/>
                            <Typography variant="body2" sx={{fontWeight: 700}}>
                                {t("cargoUffCorrelatedTitle", {count: correlatedUffMatches.length})}
                            </Typography>
                            {typeof uffStatus?.totalMatches === "number" && uffStatus.totalMatches > correlatedUffMatches.length && (
                                <Chip
                                    size="small"
                                    color="info"
                                    variant="outlined"
                                    label={t("adjudicationUffMatchesSubset", {
                                        shown: correlatedUffMatches.length.toLocaleString(getIntlLocale(language)),
                                        total: uffStatus.totalMatches.toLocaleString(getIntlLocale(language)),
                                    })}
                                    data-testid="adjudication-uff-matches-subset"
                                />
                            )}
                            <Chip
                                size="small"
                                color="primary"
                                label={`UFF ${correlatedUffMatches[0]!.uffVersion} · ${correlatedUffMatches[0]!.scannerId || "NII"}`}
                            />
                            {correlatedUffMatches[0]!.fuzzyMatch && (
                                <Chip
                                    size="small"
                                    color="warning"
                                    label={`OCR ±1: ${correlatedUffMatches[0]!.matchedIdentifier}`}
                                />
                            )}
                            {correlatedUffMatches[0]!.goodsDescription && (
                                <Chip
                                    size="small"
                                    variant="outlined"
                                    label={`HS ${correlatedUffMatches[0]!.hsCode}: ${correlatedUffMatches[0]!.goodsDescription}`}
                                />
                            )}
                        </Stack>
                        <Stack
                            direction="row"
                            spacing={1}
                            useFlexGap
                            sx={{flexWrap: "wrap", flexShrink: 0, minInlineSize: 0}}>
                            <Button
                                type="button"
                                size="small"
                                variant="contained"
                                color="primary"
                                startIcon={<LayersRoundedIcon/>}
                                onClick={() => onOpenUffViewer({open: true, uffUuid: correlatedUffMatches[0]!.uffUuid})}
                                data-testid="open-correlated-cargo-uff-btn"
                                sx={{whiteSpace: "nowrap"}}
                            >
                                {t("openCargoXray")}
                            </Button>
                            {!isReadOnlyViewer && (
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    color="secondary"
                                    disabled={linkingUffUuid === correlatedUffMatches[0]!.uffUuid}
                                    onClick={() => onLinkUff(correlatedUffMatches[0]!.uffUuid)}
                                    data-testid="link-correlated-cargo-uff-btn"
                                    sx={{whiteSpace: "nowrap"}}
                                >
                                    {t("linkCargoUffShort")}
                                </Button>
                            )}
                        </Stack>
                    </Stack>
                </Paper>
            )}
        </>
    );
}
