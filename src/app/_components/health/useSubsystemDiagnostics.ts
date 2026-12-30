"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {useCallback, useEffect, useRef, useState} from "react";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {
    type BackfillControlAction,
    type BackfillState,
    controlDiagnosticsBackfill,
    type DiagnosticDomain,
    fetchSubsystemDiagnosticsSafe,
    type SubsystemDiagnosticsResponse,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {OSCAR_SANDBOX_TELEMETRY_EVENT} from "@/lib/data/oscar/TrainingSandboxApi";

const POLL_INTERVAL_MS = 60_000;
const BACKFILL_POLL_INTERVAL_MS = 7_000;

export interface UseSubsystemDiagnosticsOptions {
    enabled: boolean;
    domain?: DiagnosticDomain;
    view?: string | null;
    includeDismissed?: boolean;
    windowDays?: number;
    isAdmin?: boolean;
    /** Optional externally supplied initial/controlled snapshot (disables automatic polling). */
    initialData?: SubsystemDiagnosticsResponse | null;
}

export interface UseSubsystemDiagnosticsResult {
    data: SubsystemDiagnosticsResponse | null;
    setData: React.Dispatch<React.SetStateAction<SubsystemDiagnosticsResponse | null>>;
    isRefreshing: boolean;
    refresh: () => Promise<void>;
    backfillActionPending: boolean;
    backfillActionError: string | null;
    backfillStatusAnnouncement: string;
    handleBackfillAction: (action: BackfillControlAction) => Promise<void>;
}

/**
 * Owns a single shared `GET /sensorhub/oscar/diagnostics/subsystems` lifecycle
 * (initial low-priority fetch, 60s visibility-aware refresh, 7s soft backfill poll
 * while RUNNING, polite completion announcement, and admin pause/resume/rebuild actions)
 * so `/health` never issues duplicate diagnostics requests across its tabs and posture strip.
 */
export function useSubsystemDiagnostics({
    enabled,
    domain = "ALL",
    view = null,
    includeDismissed = false,
    windowDays = 30,
    isAdmin = false,
    initialData,
}: UseSubsystemDiagnosticsOptions): UseSubsystemDiagnosticsResult {
    const {t} = useLanguage();
    const hasControlledInitial = initialData !== undefined;

    const [data, setData] = useState<SubsystemDiagnosticsResponse | null>(initialData ?? null);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [backfillActionPending, setBackfillActionPending] = useState(false);
    const [backfillActionError, setBackfillActionError] = useState<string | null>(null);
    const [backfillStatusAnnouncement, setBackfillStatusAnnouncement] = useState("");
    const prevBackfillStateRef = useRef<BackfillState | null>(initialData?.backfill?.state ?? null);

    useEffect(() => {
        if (initialData !== undefined) {
            setData(initialData);
        }
    }, [initialData]);

    const refresh = useCallback(async () => {
        if (hasControlledInitial) {
            return;
        }
        setIsRefreshing(true);
        const payload = await fetchSubsystemDiagnosticsSafe({
            domain,
            view,
            includeDismissed,
            windowDays,
            priority: "low",
        });
        if (payload) {
            setData(payload);
        }
        setIsRefreshing(false);
    }, [domain, hasControlledInitial, includeDismissed, view, windowDays]);

    useEffect(() => {
        if (!enabled || hasControlledInitial) {
            return;
        }
        let active = true;
        let inFlight: AbortController | null = null;

        const poll = async () => {
            if (typeof document !== "undefined" && document.visibilityState === "hidden") {
                return;
            }
            inFlight?.abort();
            const controller = new AbortController();
            inFlight = controller;
            const payload = await fetchSubsystemDiagnosticsSafe({
                domain,
                view,
                includeDismissed,
                windowDays,
                signal: controller.signal,
                priority: "low",
            });
            if (active && !controller.signal.aborted) {
                setData(payload);
            }
        };

        void poll();
        const timer = window.setInterval(() => {
            void poll();
        }, POLL_INTERVAL_MS);

        const handleVisibility = () => {
            if (document.visibilityState === "visible") {
                void poll();
            }
        };
        const handleSandboxTelemetry = () => {
            void poll();
        };
        if (typeof document !== "undefined") {
            document.addEventListener("visibilitychange", handleVisibility);
        }
        if (typeof window !== "undefined") {
            window.addEventListener(OSCAR_SANDBOX_TELEMETRY_EVENT, handleSandboxTelemetry);
        }

        return () => {
            active = false;
            inFlight?.abort();
            window.clearInterval(timer);
            if (typeof document !== "undefined") {
                document.removeEventListener("visibilitychange", handleVisibility);
            }
            if (typeof window !== "undefined") {
                window.removeEventListener(OSCAR_SANDBOX_TELEMETRY_EVENT, handleSandboxTelemetry);
            }
        };
    }, [domain, enabled, hasControlledInitial, includeDismissed, view, windowDays]);

    const backfillState = data?.backfill?.state ?? null;
    const backfillMonthsCompleted = data?.backfill?.monthsCompleted ?? 0;
    const isBackfillRunning = backfillState === "RUNNING";

    useEffect(() => {
        if (!enabled || hasControlledInitial || !isBackfillRunning) {
            return;
        }
        let active = true;
        let inFlight: AbortController | null = null;

        const softPoll = async () => {
            if (typeof document !== "undefined" && document.visibilityState === "hidden") {
                return;
            }
            inFlight?.abort();
            const controller = new AbortController();
            inFlight = controller;
            const payload = await fetchSubsystemDiagnosticsSafe({
                domain,
                view,
                includeDismissed,
                windowDays,
                signal: controller.signal,
                priority: "low",
            });
            if (active && !controller.signal.aborted && payload) {
                setData(payload);
            }
        };

        const timer = window.setInterval(() => {
            void softPoll();
        }, BACKFILL_POLL_INTERVAL_MS);

        return () => {
            active = false;
            inFlight?.abort();
            window.clearInterval(timer);
        };
    }, [domain, enabled, hasControlledInitial, includeDismissed, isBackfillRunning, view, windowDays]);

    useEffect(() => {
        const previous = prevBackfillStateRef.current;
        if (previous === "RUNNING" && backfillState === "COMPLETED") {
            setBackfillStatusAnnouncement(
                t("diagBackfillCompletedAnnouncement", {months: backfillMonthsCompleted}),
            );
        } else if (backfillState === "RUNNING") {
            setBackfillStatusAnnouncement("");
        }
        if (previous !== backfillState) {
            setBackfillActionError(null);
        }
        prevBackfillStateRef.current = backfillState;
    }, [backfillMonthsCompleted, backfillState, t]);

    const handleBackfillAction = useCallback(async (action: BackfillControlAction) => {
        if (!isAdmin) return;
        setBackfillActionPending(true);
        setBackfillActionError(null);
        try {
            const updated = await controlDiagnosticsBackfill(action);
            setData((prev) => (prev ? {...prev, backfill: updated} : prev));
        } catch (err) {
            setBackfillActionError(
                err instanceof Error ? err.message : t("diagBackfillActionFailed"),
            );
        } finally {
            setBackfillActionPending(false);
        }
    }, [isAdmin, t]);

    return {
        data,
        setData,
        isRefreshing,
        refresh,
        backfillActionPending,
        backfillActionError,
        backfillStatusAnnouncement,
        handleBackfillAction,
    };
}
