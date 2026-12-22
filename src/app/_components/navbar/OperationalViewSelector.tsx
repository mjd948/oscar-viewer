"use client";

import * as React from 'react';
import {
    Chip,
    FormControl,
    InputLabel,
    MenuItem,
    Select,
    SelectChangeEvent,
} from '@mui/material';
import {
    ALL_LANES_SELECT_VALUE,
    ScopedViewDropdownState,
} from '@/lib/data/oscar/OperationalView';

export interface OperationalViewSelectorProps {
    variant: 'navbar' | 'drawer';
    scopedViewDropdown: ScopedViewDropdownState;
    scopedSelectValue: string;
    activeViewKey: string | null;
    totalCatalogLaneCount: number;
    sandboxMode?: boolean;
    onRefreshViews?: () => void | Promise<void>;
    onChange: (event: SelectChangeEvent<string>) => void;
    t: (key: string, params?: Record<string, string | number>) => string;
}

export function OperationalViewSelector({
    variant,
    scopedViewDropdown,
    scopedSelectValue,
    activeViewKey,
    totalCatalogLaneCount,
    sandboxMode = false,
    onRefreshViews,
    onChange,
    t,
}: OperationalViewSelectorProps) {
    const labelId = React.useId();

    if (scopedViewDropdown.mode === 'badge' && activeViewKey) {
        return (
            <Chip
                label={t('operationalViewValue', {view: activeViewKey})}
                color="primary"
                variant="outlined"
                size="small"
                data-testid={variant === 'navbar' ? 'navbar-scoped-view-badge' : 'drawer-scoped-view-badge'}
                sx={
                    variant === 'navbar'
                        ? {flexShrink: 0, display: {xs: 'none', sm: 'inline-flex'}}
                        : {alignSelf: 'flex-start', maxInlineSize: '100%'}
                }
            />
        );
    }

    if (scopedViewDropdown.mode !== 'dropdown') {
        return null;
    }

    const isDrawer = variant === 'drawer';

    return (
        <FormControl
            size="small"
            fullWidth={isDrawer}
            sx={
                isDrawer
                    ? undefined
                    : {
                        display: {xs: 'none', md: 'inline-flex'},
                        flexShrink: 0,
                        minInlineSize: sandboxMode
                            ? {md: 132, lg: 148, xl: 176}
                            : {md: 168, lg: 184},
                        maxInlineSize: sandboxMode
                            ? {md: 164, lg: 196, xl: 240}
                            : {md: 220, lg: 260},
                    }
            }
        >
            <InputLabel id={labelId}>{t('scopedViewMenuLabel')}</InputLabel>
            <Select
                labelId={labelId}
                label={t('scopedViewMenuLabel')}
                value={scopedSelectValue}
                displayEmpty={scopedSelectValue === '' && Boolean(activeViewKey)}
                renderValue={
                    scopedSelectValue === '' && activeViewKey
                        ? () => activeViewKey
                        : undefined
                }
                onOpen={() => {
                    void onRefreshViews?.();
                }}
                onChange={onChange}
                data-testid={isDrawer ? 'drawer-scoped-view-select' : 'navbar-scoped-view-select'}
                sx={
                    isDrawer
                        ? {minBlockSize: 44}
                        : {
                            minBlockSize: '32px',
                            '@media (pointer: coarse)': {minBlockSize: '44px'},
                        }
                }
            >
                {scopedViewDropdown.includeAllLanes && (
                    <MenuItem
                        value={ALL_LANES_SELECT_VALUE}
                        data-testid={isDrawer ? undefined : 'navbar-scoped-view-option-all'}
                        sx={isDrawer ? {minBlockSize: 44} : undefined}
                    >
                        {totalCatalogLaneCount > 0
                            ? t('scopedViewAllLanesCount', {count: totalCatalogLaneCount})
                            : t('scopedViewAllLanes')}
                    </MenuItem>
                )}
                {scopedViewDropdown.options.map((option) => (
                    <MenuItem
                        key={option.key}
                        value={option.key}
                        data-testid={isDrawer ? undefined : `navbar-scoped-view-option-${option.key}`}
                        sx={isDrawer ? {minBlockSize: 44} : undefined}
                    >
                        {typeof option.laneCount === 'number'
                            ? t('scopedViewOptionWithCount', {view: option.key, count: option.laneCount})
                            : option.key}
                    </MenuItem>
                ))}
            </Select>
        </FormControl>
    );
}
