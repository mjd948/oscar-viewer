"use client";

import {
  Box,
  ThemeProvider,
  useTheme,
  useMediaQuery,
} from "@mui/material";
import { ReactNode, Suspense, useEffect, useMemo } from "react";
import CssBaseline from "@mui/material/CssBaseline";
import { getTheme } from "@/app/style/theme";
import { RtlCacheBoundary } from "@/app/style/RtlProvider";
import "@/app/style/global.css";
import SuspenseLoad from "./_components/SuspenseLoad";
import { LanguageProvider, useLanguage } from "@/app/contexts/LanguageContext";
import { ThemeModeProvider, useThemeMode } from "@/app/contexts/ThemeModeContext";
import { installSupportDiagnosticsRecorder } from "@/lib/data/oscar/SupportDiagnostics";
import { installTunnelSessionSelfHeal } from "@/lib/data/oscar/TunnelSessionSelfHeal";
import { installOshJsFetchAsJsonGuard } from "@/lib/data/osh/OshJsGuards";

function ThemedAppShell({ children }: { children: ReactNode }) {
  const { direction } = useLanguage();
  const { resolvedMode } = useThemeMode();

  // Implement custom theme based on resolved appearance mode and active locale text direction
  const theme = useMemo(
    () => getTheme(resolvedMode, direction),
    [resolvedMode, direction]
  );

  return (
    <RtlCacheBoundary direction={direction}>
      <ThemeProvider theme={theme}>
        <Box sx={{ backgroundColor: "background.default" }}>
          <CssBaseline />
          {children}
        </Box>
      </ThemeProvider>
    </RtlCacheBoundary>
  );
}

export default function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    installOshJsFetchAsJsonGuard();
    installSupportDiagnosticsRecorder();
    installTunnelSessionSelfHeal();
  }, []);

  return (
    <Suspense fallback={<SuspenseLoad fullPage={false} />}>
      <LanguageProvider>
        <ThemeModeProvider>
          <ThemedAppShell>{children}</ThemedAppShell>
        </ThemeModeProvider>
      </LanguageProvider>
    </Suspense>
  );
}

// Handle breakpoints for desktop vs. tablets vs. mobile displays
export const useBreakpoint = () => {
  const theme = useTheme();

  const isDesktop = useMediaQuery(theme.breakpoints.up("lg"));
  const isTablet = useMediaQuery(theme.breakpoints.up("md"));
  const isSmallTablet = useMediaQuery(theme.breakpoints.up("sm"))

  const size = isDesktop ? "desktop" : isTablet ? "tablet" : isSmallTablet ? "smallTablet" : "mobile"

  return {
    size,
    isMobile: size === "mobile",
    isSmallTablet: size === "smallTablet",
    isTablet: size === "tablet",
    isDesktop: size === "desktop",
  };
}
