"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import * as React from 'react';
import {
    Box,
    Button,
    Card,
    CardContent,
    Stack,
    Typography,
} from '@mui/material';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import SystemUpdateCard from '@/app/_components/update/SystemUpdateCard';
import {
    buildHubSectionUrl,
    UsersUiCopy,
} from '@/app/_components/users/usersAccessTypes';

export interface SystemUpdateHubPanelProps {
    copy: UsersUiCopy;
    isAdmin: boolean;
    validExternalConsoleUrl: string | null;
}

export default function SystemUpdateHubPanel({
    copy,
    isAdmin,
    validExternalConsoleUrl,
}: SystemUpdateHubPanelProps) {
    return (
        <Stack spacing={2.5}>
            <SystemUpdateCard isAdmin={isAdmin} />
            {validExternalConsoleUrl && (
                <Card variant="outlined" data-testid="federation-hub-updates-card">
                    <CardContent>
                        <Stack spacing={1.5}>
                            <Box>
                                <Typography variant="h6" sx={{
                                    fontWeight: 700
                                }}>
                                    {copy.hubUpdatesCardTitle}
                                </Typography>
                                <Typography variant="body2" sx={{
                                    color: "text.secondary"
                                }}>
                                    {copy.hubUpdatesCardDesc}
                                </Typography>
                            </Box>
                            <Stack direction="row" spacing={1.25} useFlexGap sx={{
                                flexWrap: "wrap"
                            }}>
                                <Button
                                    component="a"
                                    href={buildHubSectionUrl(validExternalConsoleUrl, '#updates')}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    variant="contained"
                                    endIcon={<OpenInNewRoundedIcon fontSize="small" aria-hidden="true" />}
                                    data-testid="open-hub-updates-btn"
                                >
                                    {copy.hubUpdatesOpenBtn}
                                </Button>
                                <Button
                                    component="a"
                                    href={buildHubSectionUrl(validExternalConsoleUrl, '#sites')}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    variant="outlined"
                                    endIcon={<OpenInNewRoundedIcon fontSize="small" aria-hidden="true" />}
                                >
                                    {copy.hubSitesOpenBtn}
                                </Button>
                                <Button
                                    component="a"
                                    href={buildHubSectionUrl(validExternalConsoleUrl, '#users')}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    variant="outlined"
                                    endIcon={<OpenInNewRoundedIcon fontSize="small" aria-hidden="true" />}
                                >
                                    {copy.hubUsersOpenBtn}
                                </Button>
                            </Stack>
                        </Stack>
                    </CardContent>
                </Card>
            )}
        </Stack>
    );
}
