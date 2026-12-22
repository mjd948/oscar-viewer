"use client";

import * as React from 'react';
import {Button, Chip, Tooltip} from '@mui/material';
import GroupRoundedIcon from '@mui/icons-material/GroupRounded';
import SchoolRoundedIcon from '@mui/icons-material/SchoolRounded';
import VerifiedUserRoundedIcon from '@mui/icons-material/VerifiedUserRounded';
import type {SandboxActiveStatus} from '@/lib/data/oscar/TrainingSandboxApi';
import type {TrainingCoachUiStrings} from '@/lib/data/oscar/training/types';

export interface NavbarSandboxBadgesProps {
    sandboxStatus: SandboxActiveStatus;
    coachUi: TrainingCoachUiStrings;
    isAcademySession: boolean;
    activePresenceBrowsers: number;
    activePresenceUsers: number;
    presenceParticipantList: string;
    sandboxIndicatorTooltip: string;
    coachOpen: boolean;
    onToggleCoach: () => void;
}

export function NavbarSandboxBadges({
    sandboxStatus,
    coachUi,
    isAcademySession,
    activePresenceBrowsers,
    activePresenceUsers,
    presenceParticipantList,
    sandboxIndicatorTooltip,
    coachOpen,
    onToggleCoach,
}: NavbarSandboxBadgesProps) {
    if (!sandboxStatus.sandboxMode) {
        return null;
    }

    return (
        <>
            <Tooltip title={sandboxIndicatorTooltip} arrow>
                <Chip
                    size="small"
                    color="warning"
                    label={
                        typeof sandboxStatus.remainingSeconds === 'number'
                            ? `${coachUi.sandboxBadge} · ${coachUi.ttlRemainingLabel(Math.max(1, Math.ceil(sandboxStatus.remainingSeconds / 60)))}`
                            : coachUi.sandboxBadge
                    }
                    data-testid="navbar-sandbox-indicator"
                    sx={{
                        fontWeight: 800,
                        flexShrink: 0,
                        display: {xs: 'none', sm: 'inline-flex'},
                        fontSize: {sm: '0.7rem', xl: '0.75rem'},
                        '& .MuiChip-label': {px: {sm: 0.85, xl: 1.1}},
                    }}
                />
            </Tooltip>
            {!isAcademySession && activePresenceBrowsers >= 2 && (
                <Tooltip title={coachUi.presenceSharedTooltip(presenceParticipantList)} arrow>
                    <Chip
                        size="small"
                        color="warning"
                        variant="outlined"
                        icon={<GroupRoundedIcon fontSize="small" />}
                        label={
                            activePresenceUsers >= 2
                                ? coachUi.presenceBadgeBrowsersAndUsers(
                                      activePresenceBrowsers,
                                      activePresenceUsers,
                                  )
                                : coachUi.presenceBadgeBrowsersOnly(activePresenceBrowsers)
                        }
                        data-testid="navbar-sandbox-presence-badge"
                        sx={{
                            fontWeight: 700,
                            flexShrink: 0,
                            display: {xs: 'none', md: 'inline-flex'},
                            fontSize: {md: '0.7rem', xl: '0.75rem'},
                            '& .MuiChip-label': {px: {md: 0.75, xl: 1}},
                        }}
                    />
                </Tooltip>
            )}
            {isAcademySession && (
                <Tooltip
                    title={coachUi.academyBadgeTooltip(
                        sandboxStatus.academyOwner,
                        sandboxStatus.idleTtlMinutes,
                    )}
                    arrow
                >
                    <Chip
                        size="small"
                        color="success"
                        icon={<VerifiedUserRoundedIcon fontSize="small" />}
                        label={
                            activePresenceBrowsers >= 2
                                ? `${coachUi.academyPersonalBadge} · ${coachUi.academyTabsCount(activePresenceBrowsers)}`
                                : coachUi.academyPersonalBadge
                        }
                        data-testid="navbar-academy-session-badge"
                        sx={{
                            fontWeight: 800,
                            flexShrink: 0,
                            display: {xs: 'none', sm: 'inline-flex'},
                            fontSize: {sm: '0.7rem', xl: '0.75rem'},
                            '& .MuiChip-label': {px: {sm: 0.8, xl: 1.1}},
                        }}
                    />
                </Tooltip>
            )}
            <Button
                size="small"
                variant={coachOpen ? 'contained' : 'outlined'}
                color="warning"
                startIcon={<SchoolRoundedIcon fontSize="small" aria-hidden="true" />}
                onClick={onToggleCoach}
                data-testid="navbar-training-coach-toggle"
                sx={{
                    textTransform: 'none',
                    fontWeight: 700,
                    flexShrink: 0,
                    display: {xs: 'none', sm: 'inline-flex'},
                    px: {sm: 0.9, xl: 1.25},
                    whiteSpace: 'nowrap',
                }}
            >
                {coachUi.coachButtonLabel}
            </Button>
        </>
    );
}
