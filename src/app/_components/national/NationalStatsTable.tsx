import {INationalTableData} from "../../../../types/new-types";
import {DataGrid, GridColDef} from "@mui/x-data-grid";
import {Box, Chip, Tooltip, Typography} from "@mui/material";
import {BuildRounded, CheckCircleOutlineRounded, SensorsOffRounded} from "@mui/icons-material";
import CustomToolbar from "@/app/_components/CustomToolbar";
import {useLanguage} from '@/app/contexts/LanguageContext';
import {getDataGridLocaleText} from '@/app/utils/LocaleUtils';
import {formatDtcTitle} from '@/lib/data/oscar/diagnosticsI18n';


export default function StatTable(selectedTimeRangeCounts: {selectedTimeRangeCounts: INationalTableData[]}){
    const {language, t} = useLanguage();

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
                    return <Typography variant="body2" color="text.disabled">—</Typography>;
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
                        sx={{fontWeight: 700}}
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
                    return <Typography variant="body2" color="text.disabled">—</Typography>;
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
                        sx={{fontWeight: 700}}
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
    ]

    return (
        <Box sx={{height: 800, width: '100%', overflowX: 'auto'}}>
            <DataGrid
                key={language}
                localeText={getDataGridLocaleText(language)}
                rows={selectedTimeRangeCounts.selectedTimeRangeCounts ?? []}
                columns={columns}
                initialState={{
                    pagination: {
                        paginationModel: {
                            pageSize: 20,
                        },
                    },
                }}
                pageSizeOptions={[20]}
                slots={{toolbar: CustomToolbar}}
                autosizeOnMount
                autosizeOptions={{
                    expand: true,
                    includeOutliers: true,
                    includeHeaders: true,
                }}
                sx={{
                    border: "none",
                    width: "100%"
                }}
            />
        </Box>
    )
}
