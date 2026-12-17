"use client";

/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, { useState } from 'react';
import {
    Alert,
    Box,
    Button,
    Checkbox,
    Chip,
    FormControlLabel,
    IconButton,
    InputAdornment,
    MenuItem,
    Stack,
    Switch,
    TextField,
    Typography,
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded';
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded';
import LockRoundedIcon from '@mui/icons-material/LockRounded';
import Link from 'next/link';
import { mergeAdminDialogSelectSlotProps, useAdminDialogContainer } from './AdminDialog';
import type {
    AdminModuleSchema,
    AdminSanitizedConfig,
    AdminSchemaField,
    AdminSchemaSubtype,
} from '@/lib/data/oscar/AdminApi';

export interface SchemaFormLabels {
    managedInUsersAlert: string;
    openUsersConsole: string;
    secretStoredBadge: string;
    secretLeaveBlankHint: string;
    clearSecretLabel: string;
    addItem: string;
    removeItem: string;
    subtypeLabel: string;
    noneSelected: string;
    showPasswordAria: string;
    hidePasswordAria: string;
    mapKeyLabel?: string;
    mapValueLabel?: string;
    lockedInfraFieldBadge?: string;
    lockedInfraBanner?: string;
}

export interface SchemaDrivenConfigFormProps {
    schema: AdminModuleSchema;
    value: AdminSanitizedConfig;
    onChange: (next: AdminSanitizedConfig) => void;
    disabled?: boolean;
    lockedFields?: string[];
    labels: SchemaFormLabels;
}

function cloneConfig<T>(obj: T): T {
    return JSON.parse(JSON.stringify(obj ?? {}));
}

function getValueAtPath(root: Record<string, unknown>, pathSegments: Array<string | number>): unknown {
    let cur: any = root;
    for (const seg of pathSegments) {
        if (cur == null) return undefined;
        cur = cur[seg];
    }
    return cur;
}

function setValueAtPath(
    root: AdminSanitizedConfig,
    pathSegments: Array<string | number>,
    nextValue: unknown
): AdminSanitizedConfig {
    const copy = cloneConfig(root);
    let cur: any = copy;
    for (let i = 0; i < pathSegments.length - 1; i++) {
        const seg = pathSegments[i];
        const nextSeg = pathSegments[i + 1];
        if (cur[seg] == null || typeof cur[seg] !== 'object') {
            cur[seg] = typeof nextSeg === 'number' ? [] : {};
        }
        cur = cur[seg];
    }
    cur[pathSegments[pathSegments.length - 1]] = nextValue;
    return copy;
}

function toDotPath(pathSegments: Array<string | number>): string {
    let out = '';
    for (const seg of pathSegments) {
        if (typeof seg === 'number') {
            out += `[${seg}]`;
        } else {
            out = out ? `${out}.${seg}` : seg;
        }
    }
    return out;
}

/**
 * Builds the initial JSON object when an administrator selects or adds a
 * polymorphic subtype (for example, Rapiscan/Aspect/RS-350/D5 RPM or
 * Sony/Axis/Custom camera), seeding from backend {@code defaultConfig} and
 * preserving compatible common fields (such as {@code remoteHost}/{@code remotePort})
 * when switching between sibling subtypes.
 */
function buildSubtypeSeed(
    subtype: AdminSchemaSubtype | undefined,
    className: string,
    previous?: Record<string, unknown>
): Record<string, unknown> {
    const base: Record<string, unknown> = subtype?.defaultConfig
        ? cloneConfig(subtype.defaultConfig)
        : { objClass: className };
    base.objClass = className;

    if (previous && subtype?.fields) {
        const allowedKeys = new Set(subtype.fields.map((f) => f.name));
        for (const carryKey of ['remoteHost', 'remotePort', 'username', 'bufferSize', 'lowBitrateStreamPath']) {
            if (
                allowedKeys.has(carryKey) &&
                previous[carryKey] !== undefined &&
                previous[carryKey] !== null &&
                previous[carryKey] !== ''
            ) {
                base[carryKey] = previous[carryKey];
            }
        }
    }
    return base;
}

function buildDefaultObjectFromFields(fields: AdminSchemaField[]): Record<string, unknown> {
    const obj: Record<string, unknown> = {};
    for (const f of fields) {
        if (f.type === 'boolean') obj[f.name] = false;
        else if (f.type === 'integer' || f.type === 'number') obj[f.name] = 0;
        else if (f.type === 'array') obj[f.name] = [];
        else if (f.type === 'object') obj[f.name] = {};
        else obj[f.name] = '';
    }
    return obj;
}

export default function SchemaDrivenConfigForm({
    schema,
    value,
    onChange,
    disabled = false,
    lockedFields,
    labels,
}: SchemaDrivenConfigFormProps) {
    const [visibleSecrets, setVisibleSecrets] = useState<Record<string, boolean>>({});
    const [newMapDrafts, setNewMapDrafts] = useState<Record<string, { key: string; val: string }>>({});
    const dialogContainer = useAdminDialogContainer();
    const buildSelectSlotProps = (testId: string) =>
        mergeAdminDialogSelectSlotProps(
            { htmlInput: { 'data-testid': testId } },
            dialogContainer,
        );

    const effectiveDisabled = disabled || schema.readOnly;
    const lockedFieldSet = new Set(lockedFields ?? []);
    const secretsMeta = value.__secrets ?? {};
    const clearSecretsList = Array.isArray(value.__clearSecrets) ? value.__clearSecrets : [];

    const toggleClearSecret = (dotPath: string, checked: boolean) => {
        const nextSet = new Set(clearSecretsList);
        if (checked) {
            nextSet.add(dotPath);
        } else {
            nextSet.delete(dotPath);
        }
        const copy = cloneConfig(value);
        copy.__clearSecrets = Array.from(nextSet);
        onChange(copy);
    };

    const renderField = (
        field: AdminSchemaField,
        pathSegments: Array<string | number>,
        parentDisabled = false
    ): React.ReactNode => {
        const dotPath = toDotPath(pathSegments);
        const fieldValue = getValueAtPath(value, pathSegments);
        const isServerLocked =
            lockedFieldSet.has(field.name) || lockedFieldSet.has(dotPath);
        const isDisabled = effectiveDisabled || parentDisabled || Boolean(field.readOnly) || isServerLocked;
        const effectiveLabel = isServerLocked
            ? `${field.label} (${labels.lockedInfraFieldBadge || 'Server-locked'})`
            : field.label;

        if (field.type === 'boolean') {
            return (
                <Box key={dotPath} sx={{ py: 0.25 }}>
                    <FormControlLabel
                        control={
                            <Switch
                                checked={Boolean(fieldValue)}
                                disabled={isDisabled}
                                onChange={(e) =>
                                    onChange(setValueAtPath(value, pathSegments, e.target.checked))
                                }
                                slotProps={{
                                    input: { 'data-testid': `schema-field-${dotPath}` } as any
                                }}
                            />
                        }
                        label={
                            <Box>
                                <Typography variant="body2" sx={{
                                    fontWeight: 600
                                }}>
                                    {effectiveLabel}
                                </Typography>
                                {field.description && (
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            color: "text.secondary",
                                            display: "block"
                                        }}>
                                        {field.description}
                                    </Typography>
                                )}
                            </Box>
                        }
                    />
                </Box>
            );
        }

        if (field.type === 'password' || field.secret) {
            const hasSecret = Boolean(secretsMeta[dotPath]?.hasSecret);
            const isCleared = clearSecretsList.includes(dotPath);
            const isVisible = Boolean(visibleSecrets[dotPath]);
            return (
                <Box key={dotPath}>
                    <Stack
                        direction="row"
                        spacing={1}
                        sx={{
                            alignItems: "center",
                            mb: 0.5
                        }}>
                        <Typography variant="body2" sx={{
                            fontWeight: 600
                        }}>
                            {effectiveLabel}
                        </Typography>
                        {isServerLocked && (
                            <Chip
                                size="small"
                                color="warning"
                                variant="outlined"
                                icon={<LockRoundedIcon fontSize="small" aria-hidden="true" />}
                                label={labels.lockedInfraFieldBadge || 'Server-locked'}
                                data-testid={`schema-locked-badge-${dotPath}`}
                            />
                        )}
                        {hasSecret && !isCleared && (
                            <Chip
                                size="small"
                                color="success"
                                variant="outlined"
                                icon={<LockRoundedIcon fontSize="small" aria-hidden="true" />}
                                label={labels.secretStoredBadge}
                                data-testid={`schema-secret-badge-${dotPath}`}
                            />
                        )}
                    </Stack>
                    <TextField
                        fullWidth
                        size="small"
                        type={isVisible ? 'text' : 'password'}
                        disabled={isDisabled || isCleared}
                        value={typeof fieldValue === 'string' ? fieldValue : ''}
                        placeholder={hasSecret ? labels.secretLeaveBlankHint : ''}
                        helperText={field.description}
                        autoComplete="new-password"
                        onChange={(e) =>
                            onChange(setValueAtPath(value, pathSegments, e.target.value))
                        }
                        slotProps={{
                            input: {
                                endAdornment: (
                                    <InputAdornment position="end">
                                        <IconButton
                                            type="button"
                                            size="small"
                                            aria-label={
                                                isVisible
                                                    ? labels.hidePasswordAria
                                                    : labels.showPasswordAria
                                            }
                                            onClick={() =>
                                                setVisibleSecrets((prev) => ({
                                                    ...prev,
                                                    [dotPath]: !prev[dotPath],
                                                }))
                                            }
                                        >
                                            {isVisible ? (
                                                <VisibilityOffRoundedIcon fontSize="small" aria-hidden="true" />
                                            ) : (
                                                <VisibilityRoundedIcon fontSize="small" aria-hidden="true" />
                                            )}
                                        </IconButton>
                                    </InputAdornment>
                                ),
                            },

                            htmlInput: { 'data-testid': `schema-field-${dotPath}` }
                        }} />
                    {hasSecret && !isDisabled && (
                        <FormControlLabel
                            control={
                                <Checkbox
                                    size="small"
                                    checked={isCleared}
                                    onChange={(e) => toggleClearSecret(dotPath, e.target.checked)}
                                    slotProps={{
                                        input: { 'data-testid': `schema-clear-secret-${dotPath}` } as any
                                    }}
                                />
                            }
                            label={
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {labels.clearSecretLabel}
                                </Typography>
                            }
                        />
                    )}
                </Box>
            );
        }

        if (field.type === 'enum' || field.type === 'moduleId' || field.type === 'module_id') {
            const options = field.options ?? [];
            const currentVal = typeof fieldValue === 'string' ? fieldValue : '';
            const hasMatchingOption =
                currentVal === '' || options.some((opt) => opt.value === currentVal);
            return (
                <TextField
                    key={dotPath}
                    select
                    fullWidth
                    size="small"
                    label={effectiveLabel}
                    required={Boolean(field.required)}
                    disabled={isDisabled}
                    value={currentVal}
                    helperText={field.description}
                    onChange={(e) =>
                        onChange(setValueAtPath(value, pathSegments, e.target.value || null))
                    }
                    slotProps={buildSelectSlotProps(`schema-field-${dotPath}`)}>
                    <MenuItem value="">
                        <em>{labels.noneSelected}</em>
                    </MenuItem>
                    {!hasMatchingOption && (
                        <MenuItem value={currentVal}>{currentVal}</MenuItem>
                    )}
                    {options.map((opt) => (
                        <MenuItem key={opt.value} value={opt.value}>
                            {opt.label}
                        </MenuItem>
                    ))}
                </TextField>
            );
        }

        if (field.type === 'integer' || field.type === 'number') {
            const strVal =
                typeof fieldValue === 'number' && Number.isFinite(fieldValue)
                    ? String(fieldValue)
                    : typeof fieldValue === 'string'
                      ? fieldValue
                      : '';
            return (
                <TextField
                    key={dotPath}
                    fullWidth
                    size="small"
                    type="number"
                    label={effectiveLabel}
                    required={Boolean(field.required)}
                    disabled={isDisabled}
                    value={strVal}
                    helperText={field.description}
                    onChange={(e) => {
                        const raw = e.target.value;
                        if (raw === '') {
                            onChange(setValueAtPath(value, pathSegments, 0));
                            return;
                        }
                        const num =
                            field.type === 'integer' ? parseInt(raw, 10) : parseFloat(raw);
                        if (Number.isFinite(num)) {
                            onChange(setValueAtPath(value, pathSegments, num));
                        }
                    }}
                    slotProps={{
                        input: isServerLocked
                            ? {
                                  endAdornment: (
                                      <InputAdornment position="end">
                                          <LockRoundedIcon
                                              fontSize="small"
                                              color="action"
                                              aria-hidden="true"
                                          />
                                      </InputAdornment>
                                  ),
                              }
                            : undefined,

                        htmlInput: {
                            step: field.type === 'integer' ? 1 : 'any',
                            ...(field.min !== undefined ? { min: field.min } : {}),
                            ...(field.max !== undefined ? { max: field.max } : {}),
                            'data-testid': `schema-field-${dotPath}`,
                        }
                    }} />
            );
        }

        if (field.type === 'textarea') {
            return (
                <TextField
                    key={dotPath}
                    fullWidth
                    multiline
                    minRows={3}
                    size="small"
                    label={effectiveLabel}
                    required={Boolean(field.required)}
                    disabled={isDisabled}
                    value={typeof fieldValue === 'string' ? fieldValue : fieldValue != null ? String(fieldValue) : ''}
                    helperText={field.description}
                    onChange={(e) => onChange(setValueAtPath(value, pathSegments, e.target.value))}
                    slotProps={{
                        htmlInput: {
                            ...(field.minLength !== undefined ? { minLength: field.minLength } : {}),
                            ...(field.maxLength !== undefined ? { maxLength: field.maxLength } : {}),
                            'data-testid': `schema-field-${dotPath}`,
                        }
                    }}
                />
            );
        }

        if (field.type === 'map') {
            const mapObj =
                fieldValue && typeof fieldValue === 'object' && !Array.isArray(fieldValue)
                    ? (fieldValue as Record<string, unknown>)
                    : {};
            const isComplex = field.valueType === 'complex' || Boolean(field.readOnly);
            const entries = Object.entries(mapObj);
            const draft = newMapDrafts[dotPath] ?? { key: '', val: '' };

            return (
                <fieldset key={dotPath} className="oscar-admin-fieldset">
                    <legend>
                        {effectiveLabel} ({entries.length})
                    </legend>
                    {field.description && (
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                display: "block",
                                mb: 1
                            }}>
                            {field.description}
                        </Typography>
                    )}
                    {isComplex ? (
                        <Box
                            component="pre"
                            data-testid={`schema-map-readonly-${dotPath}`}
                            sx={{
                                m: 0,
                                p: 1,
                                fontSize: '0.75rem',
                                overflowX: 'auto',
                                bgcolor: 'action.hover',
                                borderRadius: 1,
                            }}
                        >
                            {JSON.stringify(mapObj, null, 2)}
                        </Box>
                    ) : (
                        <Stack spacing={1}>
                            {entries.map(([k, v]) => (
                                <Stack
                                    key={`${dotPath}.${k}`}
                                    direction={{ xs: 'column', sm: 'row' }}
                                    spacing={1}
                                    sx={{
                                        alignItems: "center"
                                    }}
                                >
                                    <TextField
                                        size="small"
                                        label={labels.mapKeyLabel || 'Key'}
                                        disabled
                                        value={k}
                                        sx={{ minInlineSize: 160 }}
                                    />
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label={labels.mapValueLabel || 'Value'}
                                        disabled={isDisabled}
                                        value={v != null ? String(v) : ''}
                                        onChange={(e) => {
                                            const nextMap = { ...mapObj, [k]: coerceMapValue(e.target.value, field.valueType) };
                                            onChange(setValueAtPath(value, pathSegments, nextMap));
                                        }}
                                        slotProps={{
                                            htmlInput: { 'data-testid': `schema-map-val-${dotPath}.${k}` }
                                        }}
                                    />
                                    {!isDisabled && (
                                        <IconButton
                                            type="button"
                                            size="small"
                                            color="error"
                                            aria-label={labels.removeItem}
                                            onClick={() => {
                                                const nextMap = { ...mapObj };
                                                delete nextMap[k];
                                                onChange(setValueAtPath(value, pathSegments, nextMap));
                                            }}
                                        >
                                            <DeleteOutlineRoundedIcon fontSize="small" aria-hidden="true" />
                                        </IconButton>
                                    )}
                                </Stack>
                            ))}
                            {!isDisabled && (
                                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{
                                    alignItems: "center"
                                }}>
                                    <TextField
                                        size="small"
                                        label={labels.mapKeyLabel || 'Key'}
                                        value={draft.key}
                                        onChange={(e) =>
                                            setNewMapDrafts((prev) => ({
                                                ...prev,
                                                [dotPath]: { ...draft, key: e.target.value },
                                            }))
                                        }
                                        sx={{ minInlineSize: 160 }}
                                        slotProps={{
                                            htmlInput: { 'data-testid': `schema-map-add-key-${dotPath}` }
                                        }}
                                    />
                                    <TextField
                                        fullWidth
                                        size="small"
                                        label={labels.mapValueLabel || 'Value'}
                                        value={draft.val}
                                        onChange={(e) =>
                                            setNewMapDrafts((prev) => ({
                                                ...prev,
                                                [dotPath]: { ...draft, val: e.target.value },
                                            }))
                                        }
                                        slotProps={{
                                            htmlInput: { 'data-testid': `schema-map-add-val-${dotPath}` }
                                        }}
                                    />
                                    <Button
                                        type="button"
                                        size="small"
                                        variant="outlined"
                                        startIcon={<AddRoundedIcon fontSize="small" aria-hidden="true" />}
                                        disabled={!draft.key.trim()}
                                        onClick={() => {
                                            const keyTrim = draft.key.trim();
                                            if (!keyTrim) return;
                                            const nextMap = {
                                                ...mapObj,
                                                [keyTrim]: coerceMapValue(draft.val, field.valueType),
                                            };
                                            onChange(setValueAtPath(value, pathSegments, nextMap));
                                            setNewMapDrafts((prev) => ({
                                                ...prev,
                                                [dotPath]: { key: '', val: '' },
                                            }));
                                        }}
                                        data-testid={`schema-map-add-btn-${dotPath}`}
                                    >
                                        {labels.addItem}
                                    </Button>
                                </Stack>
                            )}
                        </Stack>
                    )}
                </fieldset>
            );
        }

        if (field.type === 'object') {
            const objVal =
                fieldValue && typeof fieldValue === 'object' && !Array.isArray(fieldValue)
                    ? (fieldValue as Record<string, unknown>)
                    : {};
            const subtypes = field.polymorphicTypes ?? field.subtypes ?? [];
            const selectedSubtypeClass =
                typeof objVal.objClass === 'string' ? objVal.objClass : '';
            const activeSubtype = subtypes.find((s) => s.className === selectedSubtypeClass);
            const childFields = activeSubtype?.fields ?? field.fields ?? [];

            return (
                <fieldset key={dotPath} className="oscar-admin-fieldset">
                    <legend>{effectiveLabel}</legend>
                    {field.description && (
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                display: "block",
                                mb: 1
                            }}>
                            {field.description}
                        </Typography>
                    )}
                    <Stack spacing={1.5}>
                        {subtypes.length > 0 && (
                            <TextField
                                select
                                fullWidth
                                size="small"
                                label={labels.subtypeLabel}
                                disabled={isDisabled}
                                value={selectedSubtypeClass}
                                onChange={(e) => {
                                    const nextCls = e.target.value;
                                    const targetSub = subtypes.find((s) => s.className === nextCls);
                                    onChange(
                                        setValueAtPath(
                                            value,
                                            pathSegments,
                                            nextCls ? buildSubtypeSeed(targetSub, nextCls, objVal) : null
                                        )
                                    );
                                }}
                                slotProps={buildSelectSlotProps(`schema-subtype-${dotPath}`)}>
                                <MenuItem value="">
                                    <em>{labels.noneSelected}</em>
                                </MenuItem>
                                {selectedSubtypeClass && !activeSubtype && (
                                    <MenuItem value={selectedSubtypeClass}>{selectedSubtypeClass}</MenuItem>
                                )}
                                {subtypes.map((st) => (
                                    <MenuItem key={st.className} value={st.className}>
                                        {st.label}
                                    </MenuItem>
                                ))}
                            </TextField>
                        )}
                        {childFields.map((child) =>
                            renderField(child, [...pathSegments, child.name], isDisabled)
                        )}
                    </Stack>
                </fieldset>
            );
        }

        if (field.type === 'array') {
            const arrVal = Array.isArray(fieldValue) ? fieldValue : [];
            const itemSubtypes = field.polymorphicTypes ?? field.itemSubtypes ?? [];
            const itemFields = field.itemFields ?? [];
            const isObjectItems =
                field.itemType === 'object' || itemSubtypes.length > 0 || itemFields.length > 0;

            return (
                <fieldset key={dotPath} className="oscar-admin-fieldset">
                    <legend>
                        {effectiveLabel} ({arrVal.length})
                    </legend>
                    {field.description && (
                        <Typography
                            variant="caption"
                            sx={{
                                color: "text.secondary",
                                display: "block",
                                mb: 1
                            }}>
                            {field.description}
                        </Typography>
                    )}
                    <Stack spacing={1.25}>
                        {arrVal.map((item, idx) => {
                            const itemPath = [...pathSegments, idx];
                            if (!isObjectItems) {
                                return (
                                    <Stack key={`${dotPath}[${idx}]`} direction="row" spacing={1} sx={{
                                        alignItems: "center"
                                    }}>
                                        {field.itemType === 'enum' && (field.options?.length ?? 0) > 0 ? (
                                            <TextField
                                                select
                                                fullWidth
                                                size="small"
                                                disabled={isDisabled}
                                                value={item != null ? String(item) : ''}
                                                onChange={(e) =>
                                                    onChange(setValueAtPath(value, itemPath, e.target.value))
                                                }
                                                slotProps={buildSelectSlotProps(`schema-field-${dotPath}[${idx}]`)}>
                                                {(field.options ?? []).map((opt) => (
                                                    <MenuItem key={opt.value} value={opt.value}>
                                                        {opt.label}
                                                    </MenuItem>
                                                ))}
                                            </TextField>
                                        ) : field.itemType === 'boolean' ? (
                                            <Switch
                                                checked={Boolean(item)}
                                                disabled={isDisabled}
                                                onChange={(e) =>
                                                    onChange(setValueAtPath(value, itemPath, e.target.checked))
                                                }
                                                slotProps={{
                                                    input: { 'data-testid': `schema-field-${dotPath}[${idx}]` } as any
                                                }}
                                            />
                                        ) : field.itemType === 'integer' || field.itemType === 'number' ? (
                                            <TextField
                                                fullWidth
                                                size="small"
                                                type="number"
                                                disabled={isDisabled}
                                                value={item != null ? String(item) : ''}
                                                onChange={(e) => {
                                                    const raw = e.target.value;
                                                    const num =
                                                        field.itemType === 'integer'
                                                            ? parseInt(raw, 10)
                                                            : parseFloat(raw);
                                                    onChange(
                                                        setValueAtPath(
                                                            value,
                                                            itemPath,
                                                            Number.isFinite(num) ? num : 0
                                                        )
                                                    );
                                                }}
                                                slotProps={{
                                                    htmlInput: {
                                                        step: field.itemType === 'integer' ? 1 : 'any',
                                                        'data-testid': `schema-field-${dotPath}[${idx}]`,
                                                    }
                                                }}
                                            />
                                        ) : (
                                            <TextField
                                                fullWidth
                                                size="small"
                                                disabled={isDisabled}
                                                value={item != null ? String(item) : ''}
                                                onChange={(e) =>
                                                    onChange(
                                                        setValueAtPath(value, itemPath, e.target.value)
                                                    )
                                                }
                                                slotProps={{
                                                    htmlInput: {
                                                        'data-testid': `schema-field-${dotPath}[${idx}]`,
                                                    }
                                                }}
                                            />
                                        )}
                                        {!isDisabled && (
                                            <IconButton
                                                type="button"
                                                size="small"
                                                color="error"
                                                aria-label={labels.removeItem}
                                                data-testid={`schema-array-remove-${dotPath}[${idx}]`}
                                                onClick={() => {
                                                    const nextArr = arrVal.filter((_, i) => i !== idx);
                                                    onChange(setValueAtPath(value, pathSegments, nextArr));
                                                }}
                                            >
                                                <DeleteOutlineRoundedIcon fontSize="small" aria-hidden="true" />
                                            </IconButton>
                                        )}
                                    </Stack>
                                );
                            }

                            const itemObj =
                                item && typeof item === 'object'
                                    ? (item as Record<string, unknown>)
                                    : {};
                            const selectedCls =
                                typeof itemObj.objClass === 'string' ? itemObj.objClass : '';
                            const activeSub = itemSubtypes.find((s) => s.className === selectedCls);
                            const subFields = activeSub?.fields ?? itemFields;

                            return (
                                <Box
                                    key={`${dotPath}[${idx}]`}
                                    sx={{
                                        p: 1.25,
                                        border: 1,
                                        borderColor: 'divider',
                                        borderRadius: 1.5,
                                    }}
                                >
                                    <Stack
                                        direction="row"
                                        sx={{
                                            justifyContent: "space-between",
                                            alignItems: "center",
                                            mb: 1
                                        }}>
                                        <Typography variant="caption" sx={{
                                            fontWeight: 700
                                        }}>
                                            #{idx + 1}
                                            {activeSub ? ` — ${activeSub.label}` : ''}
                                        </Typography>
                                        {!isDisabled && (
                                            <Button
                                                type="button"
                                                size="small"
                                                color="error"
                                                startIcon={<DeleteOutlineRoundedIcon fontSize="small" aria-hidden="true" />}
                                                data-testid={`schema-array-remove-${dotPath}[${idx}]`}
                                                onClick={() => {
                                                    const nextArr = arrVal.filter((_, i) => i !== idx);
                                                    onChange(setValueAtPath(value, pathSegments, nextArr));
                                                }}
                                            >
                                                {labels.removeItem}
                                            </Button>
                                        )}
                                    </Stack>
                                    <Stack spacing={1.25}>
                                        {itemSubtypes.length > 0 && (
                                            <TextField
                                                select
                                                fullWidth
                                                size="small"
                                                label={labels.subtypeLabel}
                                                disabled={isDisabled}
                                                value={selectedCls}
                                                onChange={(e) => {
                                                    const nextCls = e.target.value;
                                                    const targetSub = itemSubtypes.find(
                                                        (s) => s.className === nextCls
                                                    );
                                                    onChange(
                                                        setValueAtPath(
                                                            value,
                                                            itemPath,
                                                            buildSubtypeSeed(targetSub, nextCls, itemObj)
                                                        )
                                                    );
                                                }}
                                                slotProps={buildSelectSlotProps(`schema-subtype-${dotPath}[${idx}]`)}>
                                                {selectedCls && !activeSub && (
                                                    <MenuItem value={selectedCls}>{selectedCls}</MenuItem>
                                                )}
                                                {itemSubtypes.map((st) => (
                                                    <MenuItem key={st.className} value={st.className}>
                                                        {st.label}
                                                    </MenuItem>
                                                ))}
                                            </TextField>
                                        )}
                                        {subFields.map((sf) =>
                                            renderField(sf, [...itemPath, sf.name], isDisabled)
                                        )}
                                    </Stack>
                                </Box>
                            );
                        })}
                        {!isDisabled && (
                            <Box>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    startIcon={<AddRoundedIcon fontSize="small" aria-hidden="true" />}
                                    onClick={() => {
                                        let newItem: unknown = '';
                                        if (isObjectItems) {
                                            newItem =
                                                itemSubtypes.length > 0
                                                    ? buildSubtypeSeed(
                                                          itemSubtypes[0],
                                                          itemSubtypes[0].className
                                                      )
                                                    : buildDefaultObjectFromFields(itemFields);
                                        } else if (field.itemType === 'integer' || field.itemType === 'number') {
                                            newItem = 0;
                                        } else if (field.itemType === 'boolean') {
                                            newItem = false;
                                        } else if (field.itemType === 'enum') {
                                            newItem = field.options?.[0]?.value ?? '';
                                        }
                                        onChange(
                                            setValueAtPath(value, pathSegments, [...arrVal, newItem])
                                        );
                                    }}
                                    data-testid={`schema-array-add-${dotPath}`}
                                >
                                    {labels.addItem}
                                </Button>
                            </Box>
                        )}
                    </Stack>
                </fieldset>
            );
        }

        // Default: string field
        return (
            <TextField
                key={dotPath}
                fullWidth
                size="small"
                label={effectiveLabel}
                required={Boolean(field.required)}
                disabled={isDisabled}
                value={typeof fieldValue === 'string' ? fieldValue : fieldValue != null ? String(fieldValue) : ''}
                helperText={field.description}
                onChange={(e) => onChange(setValueAtPath(value, pathSegments, e.target.value))}
                slotProps={{
                    input: isServerLocked
                        ? {
                              endAdornment: (
                                  <InputAdornment position="end">
                                      <LockRoundedIcon
                                          fontSize="small"
                                          color="action"
                                          aria-hidden="true"
                                          data-testid={`schema-locked-icon-${dotPath}`}
                                      />
                                  </InputAdornment>
                              ),
                          }
                        : undefined,

                    htmlInput: {
                        ...(field.minLength !== undefined ? { minLength: field.minLength } : {}),
                        ...(field.maxLength !== undefined ? { maxLength: field.maxLength } : {}),
                        ...(field.pattern ? { pattern: field.pattern } : {}),
                        'data-testid': `schema-field-${dotPath}`,
                    }
                }} />
        );
    };

    return (
        <Stack spacing={1.75} data-testid="admin-schema-form">
            {schema.managedInUsersConsole && (
                <Alert
                    severity="info"
                    action={
                        <Button
                            component={Link}
                            href="/users/"
                            size="small"
                            variant="outlined"
                            data-testid="admin-open-users-console-link"
                        >
                            {labels.openUsersConsole}
                        </Button>
                    }
                    data-testid="admin-protected-security-alert"
                >
                    {labels.managedInUsersAlert}
                </Alert>
            )}
            {lockedFieldSet.size > 0 && !schema.managedInUsersConsole && (
                <Alert
                    severity="warning"
                    icon={<LockRoundedIcon fontSize="small" aria-hidden="true" />}
                    data-testid="admin-locked-fields-alert"
                >
                    {(
                        labels.lockedInfraBanner ||
                        'Server-locked infrastructure fields ({fields}) are read-only in the browser to protect host filesystem and network bindings.'
                    ).replace('{fields}', Array.from(lockedFieldSet).join(', '))}
                </Alert>
            )}
            {schema.fields.map((field) => renderField(field, [field.name]))}
        </Stack>
    );
}

function coerceMapValue(raw: string, valueType?: string): unknown {
    if (valueType === 'integer') {
        const n = parseInt(raw, 10);
        return Number.isFinite(n) ? n : 0;
    }
    if (valueType === 'number') {
        const n = parseFloat(raw);
        return Number.isFinite(n) ? n : 0;
    }
    if (valueType === 'boolean') {
        return raw.trim().toLowerCase() === 'true';
    }
    return raw;
}
