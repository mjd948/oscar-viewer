"use client";

import * as React from 'react';
import Link from 'next/link';
import {
    Badge,
    Box,
    Button,
    Chip,
    IconButton,
    Stack,
    Tooltip,
    Typography,
} from '@mui/material';
import HelpOutlineRoundedIcon from '@mui/icons-material/HelpOutlineRounded';
import ManageAccountsRoundedIcon from '@mui/icons-material/ManageAccountsRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import SettingsIcon from '@mui/icons-material/Settings';
import VolumeOffRoundedIcon from '@mui/icons-material/VolumeOffRounded';
import VolumeUpRoundedIcon from '@mui/icons-material/VolumeUpRounded';
import LanguageSelector from '@/app/_components/LanguageSelector';
import type {TrainingCoachUiStrings} from '@/lib/data/oscar/training/types';

export interface NavbarAccountAndUtilityControlsProps {
    sandboxMode: boolean;
    authenticatedUsername: string | null;
    displayName?: string | null;
    isReadOnly: boolean;
    scopedHref: (path: string) => string;
    onLogout: () => void;
    coachOpen: boolean;
    onToggleCoach: () => void;
    coachUi: TrainingCoachUiStrings;
    whatsNewUnread: boolean;
    onOpenHelp: () => void;
    onOpenSettings: (event: React.MouseEvent<HTMLButtonElement>) => void;
    visualUnreadAlert: boolean;
    continuousAlarmAudio: boolean;
    unreadAlarmCount: number;
    volumeValue?: number;
    onToggleAlarmAudioMute?: () => void;
    t: (key: string, params?: Record<string, string | number>) => string;
}

export function NavbarAccountAndUtilityControls({
    sandboxMode,
    authenticatedUsername,
    displayName,
    isReadOnly,
    scopedHref,
    onLogout,
    coachOpen,
    onToggleCoach,
    coachUi,
    whatsNewUnread,
    onOpenHelp,
    onOpenSettings,
    visualUnreadAlert,
    continuousAlarmAudio,
    unreadAlarmCount,
    volumeValue = 30,
    onToggleAlarmAudioMute,
    t,
}: NavbarAccountAndUtilityControlsProps) {
    const isAudioMuted = volumeValue <= 0;
    const audioAriaLabel = isAudioMuted ? t('alarmAudioUnmuteLabel') : t('alarmAudioMuteLabel');
    const audioTooltip = isAudioMuted
        ? t('alarmAudioStatusMuted')
        : continuousAlarmAudio
            ? t('alarmAudioStatusLatching', {volume: Math.round(volumeValue)})
            : t('alarmAudioStatusActive', {volume: Math.round(volumeValue)});
    const accountDisplayName = displayName || authenticatedUsername || '';
    const signedInAsLabel = authenticatedUsername
        ? t('signedInAs', {username: accountDisplayName})
        : '';
    return (
        <Stack
            direction="row"
            spacing={sandboxMode ? {xs: 0.25, sm: 0.5} : {xs: 0.25, sm: 1}}
            sx={{alignItems: 'center', flexShrink: 0}}>
            {authenticatedUsername && (
                <Tooltip title={signedInAsLabel} arrow placement="top">
                    <Button
                        component={Link}
                        prefetch={false}
                        href={scopedHref('/users')}
                        color="inherit"
                        size="small"
                        aria-label={signedInAsLabel}
                        startIcon={<ManageAccountsRoundedIcon fontSize="small" aria-hidden="true" />}
                        data-testid="navbar-user-account-btn"
                        sx={{
                            display: {xs: 'none', sm: 'inline-flex'},
                            textTransform: 'none',
                            maxInlineSize: sandboxMode
                                ? {sm: 112, md: 140, lg: 168, xl: 200}
                                : {sm: 140, md: 176, lg: 210},
                        }}
                    >
                        <Typography
                            component="span"
                            variant="body2"
                            noWrap
                            sx={{overflow: 'hidden', textOverflow: 'ellipsis'}}
                        >
                            <bdi>{accountDisplayName}</bdi>
                        </Typography>
                    </Button>
                </Tooltip>
            )}
            {isReadOnly && (
                <Chip
                    label={t('roleViewerBadge')}
                    size="small"
                    color="default"
                    variant="outlined"
                    sx={{display: {xs: 'none', md: 'inline-flex'}}}
                />
            )}
            <Button
                color="inherit"
                size="small"
                onClick={onLogout}
                sx={{display: {xs: 'none', sm: 'inline-flex'}}}
            >
                {t('logOut')}
            </Button>
            <LanguageSelector />
            {!sandboxMode && (
                <Tooltip title={coachUi.walkthroughButtonHint} arrow placement="top">
                    <Button
                        color={coachOpen ? 'primary' : 'inherit'}
                        variant={coachOpen ? 'contained' : 'outlined'}
                        size="small"
                        startIcon={<SchoolRoundedIcon fontSize="small" aria-hidden="true" />}
                        aria-pressed={coachOpen}
                        aria-label={coachUi.walkthroughButtonLabel}
                        data-testid="navbar-walkthrough-button"
                        onClick={onToggleCoach}
                        sx={{
                            display: {xs: 'none', sm: 'inline-flex'},
                            textTransform: 'none',
                            fontWeight: 600,
                            flexShrink: 0,
                            minBlockSize: '34px',
                            '@media (pointer: coarse)': {minBlockSize: '44px'},
                            px: {xs: 1, lg: 1.25},
                            '& .MuiButton-startIcon': {
                                marginInlineEnd: {xs: 0, lg: 0.75},
                                marginInlineStart: 0,
                            },
                        }}
                    >
                        <Box component="span" sx={{display: {xs: 'none', lg: 'inline'}}}>
                            {coachUi.walkthroughButtonLabel}
                        </Box>
                    </Button>
                </Tooltip>
            )}
            {onToggleAlarmAudioMute && (
                <Tooltip title={audioTooltip} arrow placement="top">
                    <IconButton
                        color={isAudioMuted ? 'error' : 'inherit'}
                        aria-label={audioAriaLabel}
                        aria-pressed={isAudioMuted}
                        data-testid="navbar-alarm-audio-toggle"
                        onClick={onToggleAlarmAudioMute}
                        sx={{
                            minInlineSize: 40,
                            minBlockSize: 40,
                            '@media (pointer: coarse)': {minInlineSize: 44, minBlockSize: 44},
                        }}
                    >
                        <Badge
                            color="warning"
                            variant="dot"
                            invisible={isAudioMuted || !continuousAlarmAudio}
                            data-testid="navbar-alarm-audio-latching-badge"
                        >
                            {isAudioMuted ? (
                                <VolumeOffRoundedIcon aria-hidden="true" />
                            ) : (
                                <VolumeUpRoundedIcon aria-hidden="true" />
                            )}
                        </Badge>
                    </IconButton>
                </Tooltip>
            )}
            <Tooltip title={t('operatorHelp')} arrow placement="top">
                <IconButton
                    color="inherit"
                    aria-label={t('operatorHelp')}
                    data-testid="navbar-help-button"
                    onClick={onOpenHelp}
                    sx={{minInlineSize: 44, minBlockSize: 44}}
                >
                    <Badge
                        color="info"
                        variant="dot"
                        invisible={!whatsNewUnread}
                        data-testid="navbar-help-whats-new-badge"
                    >
                        <HelpOutlineRoundedIcon aria-hidden="true" />
                    </Badge>
                </IconButton>
            </Tooltip>
            <Tooltip title={t('settings')} arrow placement="top">
                <IconButton
                    id="settings-button"
                    color="inherit"
                    aria-label={t('openSettings')}
                    data-testid="navbar-settings-button"
                    onClick={onOpenSettings}
                    sx={{minInlineSize: 44, minBlockSize: 44}}
                >
                    <Badge
                        color="warning"
                        badgeContent={(visualUnreadAlert || continuousAlarmAudio) ? unreadAlarmCount : 0}
                        invisible={!(visualUnreadAlert || continuousAlarmAudio) || unreadAlarmCount <= 0}
                        max={99}
                    >
                        <SettingsIcon aria-hidden="true" />
                    </Badge>
                </IconButton>
            </Tooltip>
        </Stack>
    );
}
