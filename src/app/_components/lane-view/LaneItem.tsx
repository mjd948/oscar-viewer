"use client";


import Paper from '@mui/material/Paper';
import CircleRoundedIcon from '@mui/icons-material/CircleRounded';
import {Stack, Typography} from '@mui/material';
import {useLanguage} from '@/app/contexts/LanguageContext';

export default function LaneItem(props: {
    id: number;
    name: string;
    status: string;
}) {
    const {t} = useLanguage();
    const statusKey = props.status.toLowerCase().replace(/[ -]/g, '');

    if (props.status == "none")
        return (<></>)
    return (
        <Paper key={props.id} variant='outlined' sx={{ cursor: 'pointer', padding: 1,
            backgroundColor: (
                props.status == "Alarm" ? "errorHighlight"
                    : props.status == 'Tamper' ? "secondaryHighlight"
                        : props.status === ('Fault - Gamma Low') ? 'infoHighlight'
                            : props.status === ('Fault - Neutron High') ? 'infoHighlight'
                                : props.status === ('Fault - Gamma High') ? 'infoHighlight'
                                    : props.status === ('Fault - Extended Occupancy') ? 'infoHighlight'
                                        : props.status === 'Scan' || props.status === 'Background' || props.status==='Online' ? 'successHighlight'
                                            : 'background.paper'
            )
        }}
        >
            <Stack
                direction="row"
                sx={{
                    justifyContent: "flex-start",
                    alignItems: "center",
                    gap: 2
                }}>
                <CircleRoundedIcon fontSize="large"
                    color={(
                        props.status === "Alarm" ? "error"
                            : props.status === 'Tamper' || props.status === 'Tamper Off' ? "secondary"
                                : props.status ==='Fault - Gamma Low' ? 'info'
                                    : props.status === 'Fault - Gamma High' ? 'info'
                                        : props.status === 'Fault - Neutron High' ? 'info'
                                            : props.status === 'Fault - Extended Occupancy' ? 'info'
                                                : props.status === 'Scan' || props.status === 'Background' || props.status==='Online' ? 'success'
                                                    : 'inherit'
                    )
                    }
                />
                <Typography variant="h6" sx={{
                    color: "text.primary"
                }}>{t('laneStatusValue', {lane: props.name, status: t(`status.${statusKey}`)})}</Typography>
            </Stack>
        </Paper>
    );
}
