"use client";

/*
 * Copyright (c) 2026. Oak Ridge National Laboratory / Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { PaletteMode, useMediaQuery } from "@mui/material";

export type ThemePreference = "system" | "light" | "dark";

export const THEME_MODE_STORAGE_KEY = "oscar-theme-mode";

export function parseThemePreference(raw: string | null | undefined): ThemePreference {
    if (raw === "light" || raw === "dark") {
        return raw;
    }
    return "system";
}

export function readStoredThemePreference(): ThemePreference {
    if (typeof window === "undefined") {
        return "system";
    }
    try {
        return parseThemePreference(window.localStorage.getItem(THEME_MODE_STORAGE_KEY));
    } catch {
        return "system";
    }
}

export function persistThemePreference(preference: ThemePreference): void {
    if (typeof window === "undefined") {
        return;
    }
    try {
        if (preference === "system") {
            window.localStorage.removeItem(THEME_MODE_STORAGE_KEY);
        } else {
            window.localStorage.setItem(THEME_MODE_STORAGE_KEY, preference);
        }
    } catch {
        // Ignore storage errors in restricted browsing contexts
    }
}

export function applyDocumentColorScheme(
    preference: ThemePreference,
    resolvedMode: PaletteMode,
): void {
    if (typeof document === "undefined") {
        return;
    }
    const root = document.documentElement;
    root.dataset.colorScheme = resolvedMode;
    root.style.colorScheme = resolvedMode;

    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) {
        meta.setAttribute("content", preference === "system" ? "light dark" : resolvedMode);
    }
}

export interface ThemeModeContextValue {
    preference: ThemePreference;
    resolvedMode: PaletteMode;
    setPreference: (next: ThemePreference) => void;
}

const ThemeModeContext = createContext<ThemeModeContextValue>({
    preference: "system",
    resolvedMode: "light",
    setPreference: () => {},
});

export function ThemeModeProvider({ children }: { children: React.ReactNode }) {
    const prefersDarkMode = useMediaQuery("(prefers-color-scheme: dark)");
    const [preference, setPreferenceState] = useState<ThemePreference>(() =>
        readStoredThemePreference(),
    );

    const resolvedMode: PaletteMode =
        preference === "system" ? (prefersDarkMode ? "dark" : "light") : preference;

    const setPreference = useCallback((next: ThemePreference) => {
        const normalized = parseThemePreference(next);
        setPreferenceState(normalized);
        persistThemePreference(normalized);
    }, []);

    useEffect(() => {
        applyDocumentColorScheme(preference, resolvedMode);
    }, [preference, resolvedMode]);

    // Stay in sync when the user switches appearance in another tab (or on /login)
    useEffect(() => {
        if (typeof window === "undefined") return;
        const onStorage = (event: StorageEvent) => {
            if (event.key === null || event.key === THEME_MODE_STORAGE_KEY) {
                setPreferenceState(readStoredThemePreference());
            }
        };
        window.addEventListener("storage", onStorage);
        return () => window.removeEventListener("storage", onStorage);
    }, []);

    const value = useMemo<ThemeModeContextValue>(
        () => ({ preference, resolvedMode, setPreference }),
        [preference, resolvedMode, setPreference],
    );

    return (
        <ThemeModeContext.Provider value={value}>
            {children}
        </ThemeModeContext.Provider>
    );
}

export function useThemeMode(): ThemeModeContextValue {
    return useContext(ThemeModeContext);
}
