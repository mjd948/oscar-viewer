"use client";

import React from "react";
import {
    Alert,
    Box,
    Button,
    Chip,
    CircularProgress,
    FormControl,
    InputLabel,
    MenuItem,
    Select,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import CompareArrowsRoundedIcon from "@mui/icons-material/CompareArrowsRounded";
import ClearRoundedIcon from "@mui/icons-material/ClearRounded";
import LayersRoundedIcon from "@mui/icons-material/LayersRounded";

import {UffSearchMatch} from "@/lib/data/oscar/CargoUffApi";
import {
    DEFAULT_VEHICLE_SEARCH_LIMIT_PER_NODE,
    FederatedVehicleSearchResult,
    VehicleSearchWindowPreset,
} from "@/lib/data/oscar/VehicleSearch";
import {
    ActiveVehicleQuery,
    ComparisonDialogState,
    UffOmniboxStatus,
    VehicleFilteredSummary,
} from "@/app/_components/event-table/eventTableHelpers";

export interface EventTableVehicleSearchBarProps {
    isEventLog: boolean;
    isVehicleSearchMode: boolean;
    vehicleSearchInput: string;
    vehicleSearchMatchMode: "contains" | "equals" | "startsWith";
    vehicleSearchWindow: VehicleSearchWindowPreset;
    vehicleSearchLoading: boolean;
    vehicleSearchError: string | null;
    vehicleSearchResult: FederatedVehicleSearchResult | null;
    vehicleFilteredCount: number;
    vehicleFilteredSummary: VehicleFilteredSummary;
    activeVehicleQuery: ActiveVehicleQuery | null;
    uffOmniboxMatches: readonly UffSearchMatch[];
    uffOmniboxStatus: UffOmniboxStatus | null;
    locale: string;
    t: (key: string, values?: Record<string, unknown>) => string;
    onVehicleSearchInputChange: (value: string) => void;
    onVehicleSearchMatchModeChange: (value: "contains" | "equals" | "startsWith") => void;
    onVehicleSearchWindowChange: (value: VehicleSearchWindowPreset) => void;
    onVehicleSearchSubmit: (event?: React.FormEvent) => void;
    onVehicleSearchClear: () => void;
    onOpenUffViewer: (uffUuid: string) => void;
    onOpenComparisonDialog: (state: ComparisonDialogState) => void;
}

export default function EventTableVehicleSearchBar({
    isEventLog,
    isVehicleSearchMode,
    vehicleSearchInput,
    vehicleSearchMatchMode,
    vehicleSearchWindow,
    vehicleSearchLoading,
    vehicleSearchError,
    vehicleSearchResult,
    vehicleFilteredCount,
    vehicleFilteredSummary,
    activeVehicleQuery,
    uffOmniboxMatches,
    uffOmniboxStatus,
    locale,
    t,
    onVehicleSearchInputChange,
    onVehicleSearchMatchModeChange,
    onVehicleSearchWindowChange,
    onVehicleSearchSubmit,
    onVehicleSearchClear,
    onOpenUffViewer,
    onOpenComparisonDialog,
}: EventTableVehicleSearchBarProps) {
    return (
        <>
            {isEventLog && (
                <Box
                    component="search"
                    aria-label={t("vehicleSearchLandmark")}
                    data-testid="vehicle-id-search-bar"
                    sx={{
                        mb: 1,
                        p: 1.25,
                        borderRadius: 1,
                        border: "1px solid",
                        borderColor: "divider",
                        bgcolor: "background.paper",
                    }}
                >
                    <Box
                        component="form"
                        onSubmit={onVehicleSearchSubmit}
                        sx={{display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1}}
                    >
                        <TextField
                            size="small"
                            label={t("vehicleSearchInputLabel")}
                            placeholder={t("vehicleSearchPlaceholder")}
                            value={vehicleSearchInput}
                            onChange={event => onVehicleSearchInputChange(event.target.value)}
                            onKeyDown={event => {
                                if (
                                    event.key === "Enter"
                                    && (event.nativeEvent.isComposing || event.keyCode === 229)
                                ) {
                                    event.preventDefault();
                                }
                            }}
                            sx={{
                                minWidth: {xs: "100%", sm: 240},
                                flex: {sm: "1 1 240px", md: "0 1 320px"},
                            }}
                            slotProps={{
                                htmlInput: {
                                    autoCorrect: "off",
                                    autoCapitalize: "none",
                                    spellCheck: false,
                                    maxLength: 260,
                                    "data-testid": "vehicle-id-search-input",
                                }
                            }}
                        />
                        <FormControl size="small" sx={{minWidth: 144}}>
                            <InputLabel id="vehicle-search-match-mode-label">
                                {t("vehicleSearchMatchModeLabel")}
                            </InputLabel>
                            <Select
                                labelId="vehicle-search-match-mode-label"
                                label={t("vehicleSearchMatchModeLabel")}
                                value={vehicleSearchMatchMode}
                                onChange={event =>
                                    onVehicleSearchMatchModeChange(
                                        event.target.value as "contains" | "equals" | "startsWith",
                                    )
                                }
                                data-testid="vehicle-id-match-mode"
                            >
                                <MenuItem value="contains">{t("filterOperator.contains")}</MenuItem>
                                <MenuItem value="equals">{t("filterOperator.equals")}</MenuItem>
                                <MenuItem value="startsWith">{t("filterOperator.startsWith")}</MenuItem>
                            </Select>
                        </FormControl>
                        <FormControl size="small" sx={{minWidth: 132}}>
                            <InputLabel id="vehicle-search-window-label">
                                {t("vehicleSearchWindowLabel")}
                            </InputLabel>
                            <Select
                                labelId="vehicle-search-window-label"
                                label={t("vehicleSearchWindowLabel")}
                                value={vehicleSearchWindow}
                                onChange={event =>
                                    onVehicleSearchWindowChange(event.target.value as VehicleSearchWindowPreset)
                                }
                                data-testid="vehicle-id-search-window"
                            >
                                <MenuItem value="24h">{t("timeWindow24h")}</MenuItem>
                                <MenuItem value="15d">{t("timeWindow15d")}</MenuItem>
                                <MenuItem value="30d">{t("timeWindow30d")}</MenuItem>
                                <MenuItem value="all">{t("timeWindowAll")}</MenuItem>
                            </Select>
                        </FormControl>
                        <Button
                            type="submit"
                            variant="contained"
                            size="small"
                            startIcon={<SearchRoundedIcon />}
                            disabled={vehicleSearchLoading}
                            data-testid="vehicle-id-search-submit"
                        >
                            {t("vehicleSearchButton")}
                        </Button>
                        {(vehicleSearchInput.length > 0 || isVehicleSearchMode) && (
                            <Button
                                type="button"
                                variant="outlined"
                                size="small"
                                startIcon={<ClearRoundedIcon />}
                                onClick={onVehicleSearchClear}
                                data-testid="vehicle-id-search-clear"
                            >
                                {t("clear")}
                            </Button>
                        )}
                        {(isVehicleSearchMode && (vehicleSearchResult || uffOmniboxMatches.length > 0)) && (
                            <Stack
                                direction="row"
                                spacing={1}
                                useFlexGap
                                sx={{
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                    ml: {md: "auto"}
                                }}>
                                {uffOmniboxMatches.length > 0 && (
                                    <Stack
                                        direction="row"
                                        spacing={0.75}
                                        useFlexGap
                                        data-testid="event-log-uff-match-strip"
                                        sx={{
                                            alignItems: "center",
                                            flexWrap: "wrap"
                                        }}>
                                        <Chip
                                            size="small"
                                            color="secondary"
                                            variant="outlined"
                                            label={t("uffOmniboxMatchedChip", {
                                                version: uffOmniboxMatches[0]!.uffVersion,
                                                scanner: uffOmniboxMatches[0]!.scannerId || "NII",
                                                count: uffOmniboxMatches.length,
                                            })}
                                            data-testid="event-log-uff-match-chip"
                                        />
                                        <Button
                                            type="button"
                                            variant="contained"
                                            color="primary"
                                            size="small"
                                            startIcon={<LayersRoundedIcon />}
                                            onClick={() => onOpenUffViewer(uffOmniboxMatches[0]!.uffUuid)}
                                            data-testid="event-log-open-uff-btn"
                                        >
                                            {t("openCargoXray")}
                                        </Button>
                                    </Stack>
                                )}
                                {vehicleSearchResult && (
                                    <Chip
                                        size="small"
                                        color={vehicleFilteredCount > 0 ? "primary" : "default"}
                                        variant="outlined"
                                        label={t("vehicleSearchSummaryChip", {
                                            passes: vehicleFilteredSummary.passes,
                                            lanes: vehicleFilteredSummary.distinctLanes,
                                            nodes: vehicleFilteredSummary.distinctNodes,
                                        })}
                                        data-testid="vehicle-search-summary-chip"
                                    />
                                )}
                                {vehicleSearchResult && vehicleSearchResult.passes.length > 0 && (
                                    <Button
                                        type="button"
                                        variant="contained"
                                        color="secondary"
                                        size="small"
                                        startIcon={<CompareArrowsRoundedIcon />}
                                        onClick={() =>
                                            onOpenComparisonDialog({
                                                vehicleId: activeVehicleQuery?.vehicleId ?? vehicleSearchInput,
                                                matchMode: activeVehicleQuery?.matchMode ?? vehicleSearchMatchMode,
                                                initialResult: vehicleSearchResult,
                                            })
                                        }
                                        data-testid="vehicle-search-compare-btn"
                                    >
                                        {t("vehicleComparePassesButton", {
                                            count: vehicleSearchResult.passes.length,
                                        })}
                                    </Button>
                                )}
                            </Stack>
                        )}
                    </Box>
                    {vehicleSearchError && (
                        <Alert severity="error" sx={{mt: 1}}>
                            {vehicleSearchError}
                        </Alert>
                    )}
                    {vehicleSearchResult && vehicleSearchResult.unreachableNodes.length > 0 && (
                        <Alert severity="warning" sx={{mt: 1}}>
                            {t("vehicleUnreachableNodesWarning", {
                                nodes: vehicleSearchResult.unreachableNodes
                                    .map(node => node.nodeName)
                                    .join(", "),
                            })}
                        </Alert>
                    )}
                    {isVehicleSearchMode && uffOmniboxStatus && ((uffOmniboxStatus.indexing && (uffOmniboxStatus.totalIndexed ?? 0) === 0) || uffOmniboxStatus.truncated || Boolean(uffOmniboxStatus.lastError)) && (
                        <Alert
                            severity={uffOmniboxStatus.lastError || uffOmniboxStatus.truncated ? "warning" : "info"}
                            role="status"
                            icon={
                                uffOmniboxStatus.indexing && (uffOmniboxStatus.totalIndexed ?? 0) === 0 && !uffOmniboxStatus.lastError && !uffOmniboxStatus.truncated
                                    ? <CircularProgress size={14} aria-label={t("uffIndexingInProgress")} />
                                    : undefined
                            }
                            data-testid="event-table-uff-status-notice"
                            sx={{mt: 1, "& .MuiAlert-message": {textWrap: "pretty"}}}
                        >
                            <Stack spacing={0.5}>
                                {uffOmniboxStatus.indexing && (uffOmniboxStatus.totalIndexed ?? 0) === 0 && (
                                    <span>{t("eventTableUffIndexingNotice")}</span>
                                )}
                                {uffOmniboxStatus.truncated && (
                                    <span>
                                        {t("eventTableUffTruncatedNotice", {
                                            maxIndexed: (
                                                uffOmniboxStatus.maxIndexedFiles ?? uffOmniboxStatus.totalIndexed ?? 0
                                            ).toLocaleString(locale),
                                            discovered: (
                                                uffOmniboxStatus.discoveredTotal ?? uffOmniboxStatus.totalIndexed ?? 0
                                            ).toLocaleString(locale),
                                        })}
                                    </span>
                                )}
                                {uffOmniboxStatus.lastError && (
                                    <span>
                                        {t("eventTableUffStaleNotice", {error: uffOmniboxStatus.lastError})}
                                    </span>
                                )}
                            </Stack>
                        </Alert>
                    )}
                    {isVehicleSearchMode && vehicleSearchResult?.truncated && (
                        <Alert
                            severity="info"
                            role="status"
                            data-testid="vehicle-search-truncated-notice"
                            sx={{mt: 1, "& .MuiAlert-message": {textWrap: "pretty"}}}
                        >
                            {t("vehicleSearchTruncatedNotice", {
                                limit: (vehicleSearchResult.limitPerNode ?? DEFAULT_VEHICLE_SEARCH_LIMIT_PER_NODE).toLocaleString(locale),
                                shown: vehicleFilteredCount.toLocaleString(locale),
                            })}
                        </Alert>
                    )}
                </Box>
            )}
            {!isEventLog && isVehicleSearchMode && vehicleSearchResult && vehicleSearchResult.passes.length > 0 && (
                <Alert
                    severity="info"
                    role="status"
                    sx={{mb: 1}}
                    action={
                        <Button
                            type="button"
                            color="inherit"
                            size="small"
                            startIcon={<CompareArrowsRoundedIcon />}
                            onClick={() =>
                                onOpenComparisonDialog({
                                    vehicleId: activeVehicleQuery?.vehicleId ?? "",
                                    matchMode: activeVehicleQuery?.matchMode ?? "contains",
                                    initialResult: vehicleSearchResult,
                                })
                            }
                            data-testid="vehicle-search-compare-btn"
                        >
                            {t("vehicleComparePassesButton", {
                                count: vehicleSearchResult.passes.length,
                            })}
                        </Button>
                    }
                >
                    <Stack spacing={0.25}>
                        <span>
                            {t("vehicleSearchSummaryChip", {
                                passes: vehicleFilteredSummary.passes,
                                lanes: vehicleFilteredSummary.distinctLanes,
                                nodes: vehicleFilteredSummary.distinctNodes,
                            })}
                        </span>
                        {vehicleSearchResult.truncated && (
                            <Typography
                                variant="caption"
                                data-testid="vehicle-search-truncated-notice"
                                sx={{
                                    color: "text.secondary",
                                    textWrap: "pretty"
                                }}>
                                {t("vehicleSearchTruncatedNotice", {
                                    limit: (vehicleSearchResult.limitPerNode ?? DEFAULT_VEHICLE_SEARCH_LIMIT_PER_NODE).toLocaleString(locale),
                                    shown: vehicleFilteredCount.toLocaleString(locale),
                                })}
                            </Typography>
                        )}
                    </Stack>
                </Alert>
            )}
        </>
    );
}
