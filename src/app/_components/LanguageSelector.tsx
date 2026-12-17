"use client";

import React from 'react';
import {
    Box,
    Button,
    FormControl,
    Menu,
    MenuItem,
    Select,
    SelectChangeEvent,
    useMediaQuery,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { useLanguage } from '@/app/contexts/LanguageContext';
import type { Locale } from '@/app/contexts/LanguageContext';
import { getLocaleMeta, LOCALE_REGISTRY } from '@/lib/i18n/localeRegistry';
import LanguageIcon from '@mui/icons-material/Language';

export interface LanguageSelectorProps {
    /**
     * `"auto"` (default) renders the full MUI Select on `md`+ (`>= 900px`) viewports
     * and a compact touch-friendly globe + uppercase locale-code menu button below `md`.
     * `"full"` always renders the full Select dropdown (e.g. inside drawers/settings).
     * `"compact"` always renders the compact touch button + Menu.
     */
    variant?: 'auto' | 'full' | 'compact';
    /** Root `data-testid` on the trigger or FormControl. Defaults to `"navbar-language-selector"`. */
    testId?: string;
    /** Stretch the `"full"` Select to 100% inline size inside menus and drawers. */
    fullWidth?: boolean;
    /** Optional callback fired after a locale is chosen (e.g. to close a drawer). */
    onLanguageSelected?: (lang: Locale) => void;
}

export default function LanguageSelector({
    variant = 'auto',
    testId = 'navbar-language-selector',
    fullWidth = false,
    onLanguageSelected,
}: LanguageSelectorProps) {
    const { language, setLanguage, t } = useLanguage();
    const theme = useTheme();
    const isMdUp = useMediaQuery(theme.breakpoints.up('md'));
    const [menuAnchorEl, setMenuAnchorEl] = React.useState<null | HTMLElement>(null);
    const triggerId = React.useId();
    const menuId = React.useId();
    const selectId = React.useId();

    const isCompact = variant === 'compact' || (variant === 'auto' && !isMdUp);
    const menuOpen = Boolean(menuAnchorEl);
    const menuHorizontal = theme.direction === 'rtl' ? 'left' : 'right';

    const handleSelectChange = (event: SelectChangeEvent) => {
        const nextLocale = event.target.value as Locale;
        setLanguage(nextLocale);
        onLanguageSelected?.(nextLocale);
    };

    const handleMenuSelect = (nextLocale: Locale) => {
        setMenuAnchorEl(null);
        setLanguage(nextLocale);
        onLanguageSelected?.(nextLocale);
    };

    if (isCompact) {
        return (
            <>
                <Button
                    id={triggerId}
                    color="inherit"
                    size="small"
                    data-testid={testId}
                    aria-label={t('languageSelector')}
                    aria-haspopup="listbox"
                    aria-expanded={menuOpen ? 'true' : undefined}
                    aria-controls={menuOpen ? menuId : undefined}
                    onClick={(event) => setMenuAnchorEl(event.currentTarget)}
                    sx={{
                        minInlineSize: 44,
                        minBlockSize: 44,
                        px: 0.75,
                        gap: 0.5,
                        flexShrink: 0,
                        textTransform: 'uppercase',
                        fontSize: '0.75rem',
                        fontWeight: 700,
                        lineHeight: 1,
                        letterSpacing: '0.02em',
                    }}
                >
                    <LanguageIcon fontSize="small" aria-hidden="true" />
                    <Box component="span" aria-hidden="true">
                        {language.toUpperCase()}
                    </Box>
                </Button>
                <Menu
                    id={menuId}
                    anchorEl={menuAnchorEl}
                    open={menuOpen}
                    onClose={() => setMenuAnchorEl(null)}
                    anchorOrigin={{
                        vertical: 'bottom',
                        horizontal: menuHorizontal,
                    }}
                    transformOrigin={{
                        vertical: 'top',
                        horizontal: menuHorizontal,
                    }}
                    slotProps={{
                        paper: {
                            sx: {
                                minInlineSize: 180,
                                maxInlineSize: 'calc(100dvw - 16px)',
                                maxBlockSize: 'calc(100dvh - 80px)',
                            },
                        },
                        list: {
                            'aria-labelledby': triggerId,
                            role: 'listbox',
                        },
                    }}
                >
                    {LOCALE_REGISTRY.map((entry) => (
                        <MenuItem
                            key={entry.code}
                            role="option"
                            aria-selected={entry.code === language}
                            selected={entry.code === language}
                            lang={entry.code}
                            dir={entry.dir}
                            data-testid={`language-option-${entry.code}`}
                            sx={{ minBlockSize: 44 }}
                            onClick={() => handleMenuSelect(entry.code)}
                        >
                            {entry.nativeName}
                        </MenuItem>
                    ))}
                </Menu>
            </>
        );
    }

    return (
        <FormControl
            size="small"
            variant="standard"
            fullWidth={fullWidth}
            data-testid={testId}
            sx={{
                m: fullWidth ? 0 : 1,
                minInlineSize: fullWidth ? '100%' : 120,
            }}
        >
            <Select
                id={testId === 'navbar-language-selector' ? 'language-select' : selectId}
                value={language}
                onChange={handleSelectChange}
                displayEmpty
                inputProps={{ 'aria-label': t('languageSelector') }}
                startAdornment={<LanguageIcon aria-hidden="true" sx={{ marginInlineEnd: 1 }} />}
                renderValue={(selected) => getLocaleMeta(selected).nativeName}
                sx={{
                    minBlockSize: fullWidth ? 44 : undefined,
                    '@media (pointer: coarse)': { minBlockSize: 44 },
                }}
            >
                {LOCALE_REGISTRY.map((entry) => (
                    <MenuItem
                        key={entry.code}
                        value={entry.code}
                        lang={entry.code}
                        dir={entry.dir}
                        data-testid={`language-option-${entry.code}`}
                        sx={{ minBlockSize: 44 }}
                    >
                        {entry.nativeName}
                    </MenuItem>
                ))}
            </Select>
        </FormControl>
    );
}
