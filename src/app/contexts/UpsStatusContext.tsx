"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, { createContext, useContext } from "react";
import type { UpsPowerStatus } from "@/lib/data/oscar/UpsStatusApi";

export interface UpsStatusContextValue {
    /** True when wrapped inside Navbar's live UPS provider; false when mounted standalone in tests. */
    provided: boolean;
    upsStatus: UpsPowerStatus | null;
    refreshUpsStatusNow: () => void;
    globalUpsBannerActive: boolean;
}

const DEFAULT_UPS_STATUS_CONTEXT: UpsStatusContextValue = {
    provided: false,
    upsStatus: null,
    refreshUpsStatusNow: () => {},
    globalUpsBannerActive: false,
};

export const UpsStatusContext = createContext<UpsStatusContextValue>(DEFAULT_UPS_STATUS_CONTEXT);

export function useUpsStatusContext(): UpsStatusContextValue {
    return useContext(UpsStatusContext);
}
