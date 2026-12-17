"use client";

/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import React, {useEffect, useState} from "react";
import {Box, Button, Stack} from "@mui/material";
import OpenInNewRounded from "@mui/icons-material/OpenInNewRounded";
import {useLanguage} from "@/app/contexts/LanguageContext";
import SubsystemDiagnosticsConsole from "@/app/_components/health/SubsystemDiagnosticsConsole";
import {WidgetProps} from "@/app/_components/layout/WidgetTypes";
import {
    getCachedSessionInfo,
    subscribeSessionInfo,
} from "@/lib/data/oscar/AuthSessionApi";

/** Opt-in custom dashboard widget displaying active Predictive Subsystem Maintenance indicators. */
export default function SubsystemMaintenanceWidget(_props: WidgetProps) {
    const {t} = useLanguage();
    const [sessionState, setSessionState] = useState(() => {
        const sess = getCachedSessionInfo();
        return {
            hasSession: Boolean(sess),
            isAdmin: Boolean(sess?.isAdmin),
            canAcknowledge: Boolean(sess?.isAdmin || sess?.canAdjudicate),
        };
    });

    useEffect(() => {
        return subscribeSessionInfo((sess) => {
            setSessionState({
                hasSession: Boolean(sess),
                isAdmin: Boolean(sess?.isAdmin),
                canAcknowledge: Boolean(sess?.isAdmin || sess?.canAdjudicate),
            });
        });
    }, []);

    return (
        <Box
            data-testid="widget-subsystem-maintenance"
            sx={{
                height: "100%",
                overflowY: "auto",
                minInlineSize: 0,
                p: 1,
            }}
        >
            <Stack spacing={1}>
                <SubsystemDiagnosticsConsole
                    enabled={sessionState.hasSession}
                    isAdmin={sessionState.isAdmin}
                    canAcknowledge={sessionState.canAcknowledge}
                    compact
                />
                <Box sx={{display: "flex", justifyContent: "flex-end"}}>
                    <Button
                        component="a"
                        href="/health"
                        size="small"
                        variant="text"
                        endIcon={<OpenInNewRounded fontSize="small" aria-hidden="true"/>}
                        sx={{textTransform: "none"}}
                    >
                        {t("diagOpenHealthConsole")}
                    </Button>
                </Box>
            </Stack>
        </Box>
    );
}
