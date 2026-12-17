import {INationalTableData} from "../../../../types/new-types";
import {DataGrid, GridColDef} from "@mui/x-data-grid";
import {Box, Chip, Stack, Tooltip, Typography} from "@mui/material";
import BuildRounded from "@mui/icons-material/BuildRounded";
import CheckCircleOutlineRounded from "@mui/icons-material/CheckCircleOutlineRounded";
import SensorsOffRounded from "@mui/icons-material/SensorsOffRounded";
import TrendingDownRounded from "@mui/icons-material/TrendingDownRounded";
import TrendingFlatRounded from "@mui/icons-material/TrendingFlatRounded";
import TrendingUpRounded from "@mui/icons-material/TrendingUpRounded";
import CustomToolbar from "@/app/_components/CustomToolbar";
import {useLanguage} from '@/app/contexts/LanguageContext';
import {getIntlLocale, useDataGridLocaleText} from '@/app/utils/LocaleUtils';
import {formatDtcTitle} from '@/lib/data/oscar/diagnosticsI18n';

const DISABLED_DASH_SX = {color: "text.disabled"} as const;
const UPTIME_STACK_SX = {alignItems: "center"} as const;
const UPTIME_CHIP_SX = {fontWeight: 700, height: 22, fontSize: "0.7rem", fontVariantNumeric: "tabular-nums"} as const;
const TREND_STACK_SX = {alignItems: "center", flexWrap: "wrap"} as const;
const TREND_CHIP_SX = {height: 22, fontSize: "0.68rem", fontWeight: 600} as const;
const BOLD_CHIP_SX = {fontWeight: 700} as const;
const NATIONAL_GRID_CONTAINER_SX = {height: 800, width: '100%', overflowX: 'auto'} as const;
const NATIONAL_GRID_SX = {border: "none", width: "100%"} as const;
const NATIONAL_SLOTS = {toolbar: CustomToolbar} as const;

export default function StatTable(selectedTimeRangeCounts: {selectedTimeRangeCounts: INationalTableData[]}){
    const {language, t} = useLanguage();
    const intlLocale = getIntlLocale(language);
    const dataGridLocaleText = useDataGridLocaleText(language);
    const rows = selectedTimeRangeCounts.selectedTimeRangeCounts ?? [];

    const hasUptimeSla = rows.some(
        (row) => typeof row.rpmUptimePct30d === "number" || typeof row.cameraUptimePct30d === "number",
    );
    const hasTopDtcTrends = rows.some(
        (row) => Array.isArray(row.topDtcTrends) && row.topDtcTrends.length > 0,
    );

    const uptimeChipColor = (pct: number): "success" | "warning" | "error" =>
        pct >= 99 ? "success" : pct >= 95 ? "warning" : "error";

    const reliabilityColumns: GridColDef<INationalTableData>[] = [];
    if (hasUptimeSla) {
        reliabilityColumns.push({
            field: 'rpmUptimePct30d',
            headerName: t('diagNationalUptime30d'),
            minWidth: 210,
            flex: 1.2,
            renderCell: (params) => {
                const rpm = params.row.rpmUptimePct30d;
                const cam = params.row.cameraUptimePct30d;
                if (typeof rpm !== 'number' && typeof cam !== 'number') {
                    return (
                        <Typography variant="body2" sx={DISABLED_DASH_SX}>—</Typography>
                    );
                }
                const fmt = (v: number) => `${new Intl.NumberFormat(intlLocale, {minimumFractionDigits: 1, maximumFractionDigits: 2}).format(v)}%`;
                const tooltipParts: string[] = [];
                if (typeof params.row.laneCount === "number") {
                    tooltipParts.push(`${t("benchmarkColLanes")}: ${params.row.laneCount}`);
                }
                if (typeof params.row.observedHours30d === "number") {
                    tooltipParts.push(`${t("analyticsColObservedHours")}: ${Math.round(params.row.observedHours30d)}`);
                }
                if (typeof params.row.dtcRatePer1000LaneHours === "number") {
                    tooltipParts.push(`${t("benchmarkColDtcRate")}: ${params.row.dtcRatePer1000LaneHours.toFixed(2)}`);
                }
                const content = (
                    <Stack direction="row" spacing={0.5} data-testid="national-site-uptime-chips" sx={UPTIME_STACK_SX}>
                        {typeof rpm === 'number' && (
                            <Chip
                                size="small"
                                color={uptimeChipColor(rpm)}
                                variant="outlined"
                                label={t("diagNationalRpmUptimeChip", {pct: fmt(rpm)})}
                                sx={UPTIME_CHIP_SX}
                            />
                        )}
                        {typeof cam === 'number' && (
                            <Chip
                                size="small"
                                color={uptimeChipColor(cam)}
                                variant="outlined"
                                label={t("diagNationalCamUptimeChip", {pct: fmt(cam)})}
                                sx={UPTIME_CHIP_SX}
                            />
                        )}
                    </Stack>
                );
                return tooltipParts.length > 0 ? (
                    <Tooltip title={tooltipParts.join(" · ")} arrow>{content}</Tooltip>
                ) : content;
            },
        });
    }
    if (hasTopDtcTrends) {
        reliabilityColumns.push({
            field: 'topDtcTrends',
            headerName: t('diagNationalTopDtcTrends'),
            minWidth: 240,
            flex: 1.4,
            sortable: false,
            renderCell: (params) => {
                const trends = params.row.topDtcTrends ?? [];
                if (trends.length === 0) {
                    return (
                        <Typography variant="body2" sx={DISABLED_DASH_SX}>—</Typography>
                    );
                }
                return (
                    <Stack
                        direction="row"
                        spacing={0.5}
                        data-testid="national-top-dtc-trends"
                        sx={TREND_STACK_SX}>
                        {trends.slice(0, 2).map((trend) => {
                            const icon = trend.trendDirection === "UP"
                                ? <TrendingUpRounded fontSize="small" aria-hidden="true"/>
                                : trend.trendDirection === "DOWN"
                                    ? <TrendingDownRounded fontSize="small" aria-hidden="true"/>
                                    : <TrendingFlatRounded fontSize="small" aria-hidden="true"/>;
                            const color: "error" | "success" | "default" =
                                trend.trendDirection === "UP"
                                    ? "error"
                                    : trend.trendDirection === "DOWN"
                                        ? "success"
                                        : "default";
                            return (
                                <Tooltip
                                    key={trend.dtcCode}
                                    arrow
                                    title={`${trend.dtcCode}: ${trend.ratePer1000Hours.toFixed(2)} / 1k h (${trend.activeCount})`}
                                >
                                    <Chip
                                        size="small"
                                        color={color}
                                        variant="outlined"
                                        icon={icon}
                                        label={`${formatDtcTitle(trend.dtcCode, t)} (${trend.ratePer1000Hours.toFixed(1)})`}
                                        sx={TREND_CHIP_SX}
                                    />
                                </Tooltip>
                            );
                        })}
                    </Stack>
                );
            },
        });
    }

    const columns: GridColDef<INationalTableData>[] = [
        {
            field: 'site',
            headerName: t('nodeId'),
            type: 'string',
            minWidth: 150,
            flex: 1,
        },
        {
            field: 'activeMaintenanceCount',
            headerName: t('diagNationalActiveMaintenance'),
            minWidth: 170,
            flex: 1,
            renderCell: (params) => {
                const count = params.row.activeMaintenanceCount;
                if (typeof count !== 'number') {
                    return (
                        <Typography variant="body2" sx={DISABLED_DASH_SX}>—</Typography>
                    );
                }
                const critical = (params.row.criticalMaintenanceCount ?? 0) > 0;
                const topCodes = params.row.topDtcCodes ?? [];
                const chipColor = count === 0 ? "success" : critical ? "error" : "warning";
                const chipVariant = count === 0 ? "outlined" : "filled";
                const chip = (
                    <Chip
                        size="small"
                        color={chipColor}
                        variant={chipVariant}
                        icon={
                            count === 0
                                ? <CheckCircleOutlineRounded fontSize="small" aria-hidden="true"/>
                                : <BuildRounded fontSize="small" aria-hidden="true"/>
                        }
                        label={String(count)}
                        data-testid="national-maintenance-count"
                        sx={BOLD_CHIP_SX}
                    />
                );
                return topCodes.length > 0 ? (
                    <Tooltip title={topCodes.map((code) => formatDtcTitle(code, t)).join(', ')} arrow>{chip}</Tooltip>
                ) : chip;
            },
        },
        {
            field: 'offlineSubsystemsCount',
            headerName: t('diagNationalOfflineSubsystems'),
            minWidth: 170,
            flex: 1,
            renderCell: (params) => {
                const count = params.row.offlineSubsystemsCount;
                if (typeof count !== 'number') {
                    return (
                        <Typography variant="body2" sx={DISABLED_DASH_SX}>—</Typography>
                    );
                }
                const chipColor = count === 0 ? "success" : "error";
                const chipVariant = count === 0 ? "outlined" : "filled";
                return (
                    <Chip
                        size="small"
                        color={chipColor}
                        variant={chipVariant}
                        icon={
                            count === 0
                                ? <CheckCircleOutlineRounded fontSize="small" aria-hidden="true"/>
                                : <SensorsOffRounded fontSize="small" aria-hidden="true"/>
                        }
                        label={String(count)}
                        data-testid="national-offline-subsystems-count"
                        sx={BOLD_CHIP_SX}
                    />
                );
            },
        },
        {
            field: 'numGammaAlarms',
            headerName: t('gammaAlarms'),
            valueFormatter: (value) => {
                return typeof value === 'number' ? value : 0;
            },
            minWidth: 150,
            flex: 1,
        },
        {
            field: 'numNeutronAlarms',
            headerName: t('neutronAlarms'),
            valueFormatter: (value) => {
                return typeof value === 'number' ? value : 0;
            },
            minWidth: 165,
            flex: 1,
        },
        {
            field: 'numGammaNeutronAlarms',
            headerName: t('gammaNeutronAlarms'),
            valueFormatter: (value) => {
                return typeof value === 'number' ? value : 0;
            },
            minWidth: 195,
            flex: 1.2,
        },
        {
            field: 'numOccupancies',
            headerName: t('occupancies'),
            valueFormatter: (value) => {
                return typeof value === 'number' ? value : 0;
            },
            minWidth: 150,
            flex: 1,
        },
        {
            field: 'numTampers',
            headerName: t('tamper'),
            valueFormatter: (value) => {
                return typeof value === 'number' ? value : 0;
            },
            minWidth: 150,
            flex: 1,
        },
        {
            field: 'numGammaFaults',
            headerName: t('gammaFaults'),
            valueFormatter: (value) => {
                return typeof value === 'number' ? value : 0;
            },
            minWidth: 150,
            flex: 1,
        },
        {
            field: 'numNeutronFaults',
            headerName: t('neutronFaults'),
            valueFormatter: (value) => {
                return typeof value === 'number' ? value : 0;
            },
            minWidth: 150,
            flex: 1,
        },
        {
            field: 'numFaults',
            headerName: t('faults'),
            valueFormatter: (value) => {
                return typeof value === 'number' ? value : 0;
            },
            minWidth: 150,
            flex: 1,
        },
        ...reliabilityColumns,
    ]

    return (
        <Box sx={NATIONAL_GRID_CONTAINER_SX}>
            <DataGrid
                key={language}
                localeText={dataGridLocaleText}
                rows={selectedTimeRangeCounts.selectedTimeRangeCounts ?? []}
                columns={columns}
                columnBufferPx={2400}
                initialState={{
                    pagination: {
                        paginationModel: {
                            pageSize: 20,
                        },
                    },
                }}
                pageSizeOptions={[20]}
                showToolbar
                slots={NATIONAL_SLOTS}
                autosizeOnMount
                autosizeOptions={{
                    expand: true,
                    includeOutliers: true,
                    includeHeaders: true,
                }}
                sx={NATIONAL_GRID_SX}
            />
        </Box>
    )
}
