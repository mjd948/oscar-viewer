"use client";

import * as React from 'react';
import {
    Box,
    Divider,
    FormControlLabel,
    Menu,
    Slider,
    Stack,
    Switch,
    ToggleButton,
    ToggleButtonGroup,
    Typography,
} from '@mui/material';
import {useTheme} from '@mui/material/styles';
import DarkModeRoundedIcon from '@mui/icons-material/DarkModeRounded';
import LightModeRoundedIcon from '@mui/icons-material/LightModeRounded';
import SettingsBrightnessRoundedIcon from '@mui/icons-material/SettingsBrightnessRounded';
import VolumeDown from '@mui/icons-material/VolumeDown';
import VolumeUp from '@mui/icons-material/VolumeUp';
import LanguageSelector from '@/app/_components/LanguageSelector';
import {type ThemePreference, useThemeMode} from '@/app/contexts/ThemeModeContext';

export interface NavbarSettingsMenuProps {
    anchorEl: HTMLElement | null;
    open: boolean;
    onClose: () => void;
    notificationsEnabled: NotificationPermission;
    onToggleNotifications: () => void;
    alarmBannerEnabled: boolean;
    onAlarmBannerChange: (checked: boolean) => void;
    visualUnreadAlert: boolean;
    onVisualUnreadAlertChange: (checked: boolean) => void;
    continuousAlarmAudio: boolean;
    onContinuousAlarmAudioChange: (checked: boolean) => void;
    volumeValue: number;
    onVolumeChange: (event: Event, newValue: number | number[]) => void;
    t: (key: string, params?: Record<string, string | number>) => string;
}

export function NavbarSettingsMenu({
    anchorEl,
    open,
    onClose,
    notificationsEnabled,
    onToggleNotifications,
    alarmBannerEnabled,
    onAlarmBannerChange,
    visualUnreadAlert,
    onVisualUnreadAlertChange,
    continuousAlarmAudio,
    onContinuousAlarmAudioChange,
    volumeValue,
    onVolumeChange,
    t,
}: NavbarSettingsMenuProps) {
    const theme = useTheme();
    const {preference: themePreference, resolvedMode, setPreference: setThemePreference} = useThemeMode();
    const settingsMenuHorizontal = theme.direction === 'rtl' ? 'left' : 'right';

    return (
        <Menu
            id="settings-menu"
            anchorEl={anchorEl}
            open={open}
            onClose={onClose}
            anchorOrigin={{vertical: 'bottom', horizontal: settingsMenuHorizontal}}
            transformOrigin={{vertical: 'top', horizontal: settingsMenuHorizontal}}
            slotProps={{
                paper: {sx: {inlineSize: 320, maxInlineSize: 'calc(100dvw - 16px)'}},
                list: {'aria-labelledby': 'settings-button'},
            }}
        >
            <Box sx={{px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider'}}>
                <Typography variant="h6">{t('settings')}</Typography>
            </Box>
            <Box sx={{p: 2}}>
                <Typography variant="subtitle2" gutterBottom>
                    {t('notificationPreferences')}
                </Typography>
                <Stack direction="column" spacing={1.5} sx={{mt: 1.5}}>
                    <FormControlLabel
                        control={
                            <Switch
                                checked={notificationsEnabled === 'granted'}
                                onChange={onToggleNotifications}
                                size="small"
                                disabled={notificationsEnabled === 'granted'}
                            />
                        }
                        label={
                            <Box sx={{marginInlineStart: 2}}>
                                <Typography variant="body2" sx={{fontWeight: 500}}>
                                    {t('browserNotificationPermission')}
                                </Typography>
                            </Box>
                        }
                    />
                    <FormControlLabel
                        sx={{alignItems: 'flex-start', m: 0}}
                        control={
                            <Switch
                                checked={alarmBannerEnabled}
                                onChange={(_event, checked) => onAlarmBannerChange(checked)}
                                size="small"
                                data-testid="toggle-alarm-banner"
                                slotProps={{input: {'aria-label': t('alarmBannerSetting')}}}
                            />
                        }
                        label={
                            <Box sx={{marginInlineStart: 1.5}}>
                                <Typography variant="body2" sx={{fontWeight: 500}}>
                                    {t('alarmBannerSetting')}
                                </Typography>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: 'text.secondary',
                                        display: 'block',
                                        whiteSpace: 'normal',
                                        lineHeight: 1.3,
                                    }}>
                                    {t('alarmBannerSettingHint')}
                                </Typography>
                            </Box>
                        }
                    />
                    <FormControlLabel
                        sx={{alignItems: 'flex-start', m: 0}}
                        control={
                            <Switch
                                checked={visualUnreadAlert}
                                onChange={(_event, checked) => onVisualUnreadAlertChange(checked)}
                                size="small"
                                data-testid="toggle-visual-unread-alert"
                                slotProps={{input: {'aria-label': t('visualUnreadAlert')}}}
                            />
                        }
                        label={
                            <Box sx={{marginInlineStart: 1.5}}>
                                <Typography variant="body2" sx={{fontWeight: 500}}>
                                    {t('visualUnreadAlert')}
                                </Typography>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: 'text.secondary',
                                        display: 'block',
                                        whiteSpace: 'normal',
                                        lineHeight: 1.3,
                                    }}>
                                    {t('visualUnreadAlertHint')}
                                </Typography>
                            </Box>
                        }
                    />
                    <FormControlLabel
                        sx={{alignItems: 'flex-start', m: 0}}
                        control={
                            <Switch
                                checked={continuousAlarmAudio}
                                onChange={(_event, checked) => onContinuousAlarmAudioChange(checked)}
                                size="small"
                                data-testid="toggle-continuous-alarm-audio"
                                slotProps={{input: {'aria-label': t('continuousAlarmAudio')}}}
                            />
                        }
                        label={
                            <Box sx={{marginInlineStart: 1.5}}>
                                <Typography variant="body2" sx={{fontWeight: 500}}>
                                    {t('continuousAlarmAudio')}
                                </Typography>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: 'text.secondary',
                                        display: 'block',
                                        whiteSpace: 'normal',
                                        lineHeight: 1.3,
                                    }}>
                                    {t('continuousAlarmAudioHint')}
                                </Typography>
                            </Box>
                        }
                    />
                </Stack>
            </Box>
            <Divider />
            <Box sx={{p: 2}}>
                <Typography variant="subtitle2" gutterBottom>
                    {t('alarmVolume')}
                </Typography>
                <Stack spacing={2} direction="row" sx={{alignItems: 'center', mt: 1.5}}>
                    <VolumeDown fontSize="small" color="action" aria-hidden="true" />
                    <Slider
                        aria-label={t('alarmVolume')}
                        value={volumeValue}
                        onChange={onVolumeChange}
                        valueLabelDisplay="auto"
                        min={0}
                        max={100}
                        size="small"
                    />
                    <VolumeUp fontSize="small" aria-hidden="true" />
                </Stack>
            </Box>
            <Divider />
            <Box sx={{p: 2}} onClick={(event) => event.stopPropagation()}>
                <Typography variant="subtitle2" gutterBottom>
                    {t('appearanceTheme')}
                </Typography>
                <ToggleButtonGroup
                    exclusive
                    fullWidth
                    size="small"
                    value={themePreference}
                    onChange={(_event, next: ThemePreference | null) => {
                        if (next) {
                            setThemePreference(next);
                        }
                    }}
                    aria-label={t('appearanceTheme')}
                    data-testid="settings-theme-mode-group"
                    sx={{
                        '& .MuiToggleButton-root': {
                            textTransform: 'none',
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            gap: 0.5,
                            py: 0.6,
                            minBlockSize: 36,
                            '@media (pointer: coarse)': {minBlockSize: 44},
                        },
                    }}
                >
                    <ToggleButton value="system" data-testid="theme-mode-system">
                        <SettingsBrightnessRoundedIcon fontSize="small" aria-hidden="true" />
                        {t('themeModeSystem')}
                    </ToggleButton>
                    <ToggleButton value="light" data-testid="theme-mode-light">
                        <LightModeRoundedIcon fontSize="small" aria-hidden="true" />
                        {t('themeModeLight')}
                    </ToggleButton>
                    <ToggleButton value="dark" data-testid="theme-mode-dark">
                        <DarkModeRoundedIcon fontSize="small" aria-hidden="true" />
                        {t('themeModeDark')}
                    </ToggleButton>
                </ToggleButtonGroup>
                {themePreference === 'system' && (
                    <Typography
                        variant="caption"
                        data-testid="theme-mode-system-current"
                        sx={{color: 'text.secondary', display: 'block', mt: 0.75}}
                    >
                        {t('themeModeSystemCurrent', {
                            mode: resolvedMode === 'dark' ? t('themeModeDark') : t('themeModeLight'),
                        })}
                    </Typography>
                )}
            </Box>
            <Divider />
            <Box sx={{p: 2}} onClick={(event) => event.stopPropagation()}>
                <Typography variant="subtitle2" gutterBottom>
                    {t('languageSelector')}
                </Typography>
                <LanguageSelector
                    variant="full"
                    testId="settings-language-selector"
                    fullWidth
                />
            </Box>
        </Menu>
    );
}
