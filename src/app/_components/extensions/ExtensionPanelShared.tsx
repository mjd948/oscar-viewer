"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import { Button, Chip, Stack, Typography } from '@mui/material';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import CloudUploadRoundedIcon from '@mui/icons-material/CloudUploadRounded';
import ExtensionRoundedIcon from '@mui/icons-material/ExtensionRounded';
import { ExtensionDomain } from '@/lib/data/oscar/RuntimeExtensionsApi';
import { ExtUiCopy } from '@/app/_components/extensions/extensionTypes';
import { splitFileStemAndExt } from '@/app/_components/extensions/extensionFormatters';

export function FilenameDisplay({ value }: { value: string }) {
    const { stem, ext } = splitFileStemAndExt(value);
    return (
        <span className="oscar-ext-filename">
            <span>{stem}</span>
            {ext}
        </span>
    );
}

export interface ExtensionSourceChipProps {
    copy: ExtUiCopy;
    customActive: boolean;
    optionalUnloaded?: boolean;
}

export function ExtensionSourceChip({
    copy,
    customActive,
    optionalUnloaded = false,
}: ExtensionSourceChipProps) {
    if (customActive) {
        return (
            <Chip
                icon={<ExtensionRoundedIcon />}
                label={copy.customOverrideBadge}
                color="primary"
                size="small"
                data-testid="ext-source-chip-custom"
            />
        );
    }
    if (optionalUnloaded) {
        return (
            <Chip
                label={copy.notLoadedBadge}
                variant="outlined"
                size="small"
                data-testid="ext-source-chip-unloaded"
            />
        );
    }
    return (
        <Chip
            icon={<CheckCircleRoundedIcon />}
            label={copy.shippedDefaultBadge}
            color="success"
            variant="outlined"
            size="small"
            data-testid="ext-source-chip-builtin"
        />
    );
}

export interface ExtensionDropzoneProps {
    baseId: string;
    domain: ExtensionDomain;
    accept: string;
    hintText: string;
    uploadBtnLabel: string;
    uploading: boolean;
    onSelectFile: (file: File | null | undefined) => Promise<void>;
    testIds?: { inputTestId?: string; buttonTestId?: string };
}

export function ExtensionDropzone({
    baseId,
    domain,
    accept,
    hintText,
    uploadBtnLabel,
    uploading,
    onSelectFile,
    testIds,
}: ExtensionDropzoneProps) {
    const inputRef = React.useRef<HTMLInputElement | null>(null);
    const [isDragOver, setIsDragOver] = React.useState(false);
    const inputId = `${baseId}-file-${domain}`;

    const triggerUpload = (file: File | null | undefined) => {
        if (!file) return;
        void onSelectFile(file).finally(() => {
            if (inputRef.current) {
                inputRef.current.value = '';
            }
        });
    };

    return (
        <div
            className="oscar-ext-dropzone"
            data-dragover={isDragOver ? 'true' : 'false'}
            onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
                e.preventDefault();
                setIsDragOver(false);
                const f = e.dataTransfer?.files?.[0];
                if (f) triggerUpload(f);
            }}
        >
            <input
                ref={inputRef}
                id={inputId}
                type="file"
                accept={accept}
                hidden
                onChange={(e) => triggerUpload(e.target.files?.[0])}
                {...(testIds?.inputTestId ? { 'data-testid': testIds.inputTestId } : {})}
            />
            <Stack spacing={1.25} sx={{
                alignItems: "center"
            }}>
                <CloudUploadRoundedIcon color="primary" fontSize="large" aria-hidden="true" />
                <Typography variant="body2" sx={{
                    color: "text.secondary"
                }}>
                    {hintText}
                </Typography>
                <Button
                    variant="contained"
                    type="button"
                    disabled={uploading}
                    onClick={() => inputRef.current?.click()}
                    data-testid={testIds?.buttonTestId || `ext-upload-btn-${domain}`}
                >
                    {uploadBtnLabel}
                </Button>
            </Stack>
        </div>
    );
}

export interface ExtensionTabPanelProps {
    baseId: string;
    domain: ExtensionDomain;
    active: boolean;
    panelRef: (el: HTMLDivElement | null) => void;
    testId?: string;
    children: React.ReactNode;
}

export function ExtensionTabPanel({
    baseId,
    domain,
    active,
    panelRef,
    testId,
    children,
}: ExtensionTabPanelProps) {
    return (
        <div
            ref={panelRef}
            id={`${baseId}-panel-${domain}`}
            role="tabpanel"
            aria-labelledby={`${baseId}-tab-${domain}`}
            className="oscar-ext-tabpanel"
            {...(testId ? { 'data-testid': testId } : {})}
            {...(!active ? ({ hidden: 'until-found' } as any) : {})}
        >
            <div className="oscar-ext-panel-inner">{children}</div>
        </div>
    );
}
