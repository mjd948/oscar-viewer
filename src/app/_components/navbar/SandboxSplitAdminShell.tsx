"use client";

import * as React from 'react';
import dynamic from 'next/dynamic';
import {Box, Button, Stack, Typography} from '@mui/material';
import SplitscreenRoundedIcon from '@mui/icons-material/SplitscreenRounded';
import {dispatchSandboxRefreshEvents} from '@/lib/data/oscar/TrainingSandboxApi';

const AdminWorkspace = dynamic(
    () => import('@/app/_components/admin/AdminWorkspace'),
    {ssr: false},
);

export interface SandboxSplitAdminShellProps {
    adminConsoleLabel: string;
    sandboxBadge: string;
    closeSplitAdminLabel: string;
    onClose: () => void;
    onRefreshSandboxStatus: () => void;
}

export default function SandboxSplitAdminShell({
    adminConsoleLabel,
    sandboxBadge,
    closeSplitAdminLabel,
    onClose,
    onRefreshSandboxStatus,
}: SandboxSplitAdminShellProps) {
    const handleRefreshAll = () => {
        dispatchSandboxRefreshEvents({
            lanes: true,
            telemetry: true,
            events: true,
        });
        onRefreshSandboxStatus();
    };

    return (
        <div className="oscar-sandbox-admin-split-shell" data-testid="sandbox-split-admin-shell">
            <Box
                sx={{
                    px: 2,
                    py: 1,
                    bgcolor: '#0f172a',
                    color: '#f8fafc',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                    minInlineSize: 0,
                }}
            >
                <Stack direction="row" spacing={1} sx={{alignItems: 'center', minInlineSize: 0}}>
                    <SplitscreenRoundedIcon fontSize="small" sx={{color: '#fbbf24'}} />
                    <Typography variant="body2" noWrap sx={{fontWeight: 700}}>
                        {adminConsoleLabel} (<code>/admin/</code>) — {sandboxBadge}
                    </Typography>
                </Stack>
                <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    onClick={() => {
                        onClose();
                        handleRefreshAll();
                    }}
                    data-testid="sandbox-close-split-admin-btn"
                    sx={{textTransform: 'none', flexShrink: 0}}
                >
                    {closeSplitAdminLabel}
                </Button>
            </Box>
            <Box
                sx={{
                    flex: 1,
                    minBlockSize: 0,
                    overflowY: 'auto',
                    p: 2,
                    bgcolor: 'background.default',
                }}
                data-testid="sandbox-admin-native-container"
            >
                <AdminWorkspace
                    embeddedInSandbox
                    onDataChanged={handleRefreshAll}
                />
            </Box>
        </div>
    );
}
