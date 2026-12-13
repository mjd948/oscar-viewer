/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useEffect, useRef} from "react";
import {Box, CssBaseline, PaletteMode, ThemeProvider} from "@mui/material";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "../../src/app/style/map.css";
import "../../src/app/_components/usb-backups/UsbBackupManager.css";
import LaneItem from "../../src/app/_components/lane-view/LaneItem";
import CollapsedLaneExceptionStrip from "../../src/app/_components/dashboard/CollapsedLaneExceptionStrip";
import type {ExceptionStripSummary} from "../../src/lib/data/oscar/SubsystemDiagnosticsApi";
import type {ActiveLiveAlarm} from "../../src/lib/state/EventDataSlice";
import {LanguageProvider} from "../../src/app/contexts/LanguageContext";
import {getTheme} from "../../src/app/style/theme";
import {RtlCacheBoundary} from "../../src/app/style/RtlProvider";
import {buildLanePopupHtml} from "../../src/app/_components/maps/MapUtils";
import type {LocaleDirection} from "../../src/lib/i18n/localeRegistry";

type Rgba = [number, number, number, number];
type Rgb = [number, number, number];

function parseRgba(cssColor: string): Rgba {
    const match = cssColor.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i);
    if (!match) {
        throw new Error(`Unparseable CSS color: ${cssColor}`);
    }
    return [
        Number(match[1]),
        Number(match[2]),
        Number(match[3]),
        match[4] !== undefined ? Number(match[4]) : 1,
    ];
}

function compositeOver(fg: Rgba, bg: Rgb): Rgb {
    const a = fg[3];
    return [
        fg[0] * a + bg[0] * (1 - a),
        fg[1] * a + bg[1] * (1 - a),
        fg[2] * a + bg[2] * (1 - a),
    ];
}

function relativeLuminance([r, g, b]: Rgb): number {
    const chan = [r, g, b].map((v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
}

function contrastRatio(c1: Rgb, c2: Rgb): number {
    const l1 = relativeLuminance(c1);
    const l2 = relativeLuminance(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function effectiveBackground(el: HTMLElement, fallbackCanvas: Rgb): Rgb {
    const layers: Rgba[] = [];
    let cur: HTMLElement | null = el;
    while (cur) {
        const bg = parseRgba(window.getComputedStyle(cur).backgroundColor);
        if (bg[3] > 0) {
            layers.push(bg);
        }
        if (bg[3] >= 0.999) {
            break;
        }
        cur = cur.parentElement;
    }
    let acc: Rgb = fallbackCanvas;
    for (let i = layers.length - 1; i >= 0; i -= 1) {
        acc = compositeOver(layers[i], acc);
    }
    return acc;
}

function elementContrast(el: HTMLElement, fallbackCanvas: Rgb): {fg: Rgb; bg: Rgb; ratio: number} {
    const bg = effectiveBackground(el, fallbackCanvas);
    const fg = compositeOver(parseRgba(window.getComputedStyle(el).color), bg);
    return {fg, bg, ratio: contrastRatio(fg, bg)};
}

const LANE_STATUSES = [
    "Background",
    "Scan",
    "Online",
    "Alarm",
    "Tamper",
    "Fault - Gamma High",
    "Fault - Gamma Low",
    "Fault - Neutron High",
    "Fault - Extended Occupancy",
    "UnknownStatus",
] as const;

function LaneStatusMatrixHarness({
    mode,
    direction = "ltr",
}: {
    mode: PaletteMode;
    direction?: LocaleDirection;
}) {
    const theme = React.useMemo(() => getTheme(mode, direction), [mode, direction]);
    return (
        <LanguageProvider directionOverride={direction}>
            <RtlCacheBoundary direction={direction}>
                <ThemeProvider theme={theme}>
                    <CssBaseline />
                    <Box
                        data-testid={`lane-matrix-${mode}-${direction}`}
                        sx={{
                            backgroundColor: "background.default",
                            p: 2,
                            display: "flex",
                            flexDirection: "column",
                            gap: 1,
                        }}
                    >
                        {LANE_STATUSES.map((status, idx) => (
                            <Box key={status} data-testid={`lane-status-row-${idx}`} data-status={status}>
                                <LaneItem id={idx + 1} name={`Lane${idx + 1}`} status={status} />
                            </Box>
                        ))}
                    </Box>
                </ThemeProvider>
            </RtlCacheBoundary>
        </LanguageProvider>
    );
}

function LeafletContrastHarness({
    colorScheme,
    dir = "ltr",
}: {
    colorScheme: "light" | "dark";
    dir?: "ltr" | "rtl";
}) {
    const hostRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const container = hostRef.current;
        if (!container) return;

        const map = L.map(container, {
            center: [35.8855, -84.2115],
            zoom: 16,
            zoomControl: true,
            attributionControl: true,
            fadeAnimation: false,
            zoomAnimation: false,
        });

        const marker = L.marker([35.8855, -84.2115]).addTo(map);
        marker.bindPopup(
            buildLanePopupHtml({
                laneName: "Lane50",
                statusText: "Status: Background",
                href: "/lane-view/?name=Lane50",
                viewLaneLabel: "View Lane",
            }),
        );
        marker.openPopup();

        return () => {
            map.remove();
        };
    }, []);

    return (
        <div style={{colorScheme}} dir={dir} data-testid={`leaflet-contrast-${colorScheme}-${dir}`}>
            <div ref={hostRef} style={{width: 520, height: 340}} />
        </div>
    );
}

describe("WCAG AA/AAA Dark & Light Mode Contrast (LaneItem, Leaflet Map, Siblings)", () => {
    beforeEach(() => {
        window.localStorage.clear();
        window.localStorage.setItem("language", "en");
    });

    afterEach(() => {
        document.documentElement.dir = "ltr";
        document.documentElement.lang = "en";
    });

    (["dark", "light"] as const).forEach((mode) => {
        it(`keeps LaneItem headings >= 7:1 WCAG AAA across all statuses in ${mode} mode`, () => {
            const fallbackCanvas: Rgb = mode === "dark" ? [18, 18, 18] : [255, 255, 255];
            cy.mount(<LaneStatusMatrixHarness mode={mode} />);

            LANE_STATUSES.forEach((status, idx) => {
                cy.get(`[data-testid="lane-status-row-${idx}"] h6`)
                    .should("be.visible")
                    .then(($h6) => {
                        const {ratio, fg, bg} = elementContrast($h6[0], fallbackCanvas);
                        expect(
                            ratio,
                            `LaneItem ${mode} "${status}" contrast (fg=${fg.map(Math.round).join(",")}, bg=${bg.map(Math.round).join(",")})`,
                        ).to.be.at.least(7.0);
                    });
            });
        });
    });

    it("aligns LaneItem logically at inline-start with non-overlapping gap and WCAG AAA dark contrast in RTL Arabic", () => {
        window.localStorage.setItem("language", "ar");
        cy.viewport(640, 480);
        cy.mount(<LaneStatusMatrixHarness mode="dark" direction="rtl" />);

        cy.document().its("documentElement.dir").should("equal", "rtl");
        cy.get('[data-testid="lane-status-row-0"]').then(($row) => {
            const icon = $row.find("svg")[0];
            const heading = $row.find("h6")[0];
            expect(icon, "status icon").to.exist;
            expect(heading, "status heading").to.exist;

            const iconRect = icon.getBoundingClientRect();
            const headingRect = heading.getBoundingClientRect();
            // In RTL, the inline-start icon must appear to the right of the heading with clear gap.
            expect(iconRect.left, "RTL icon placed to the right of heading").to.be.at.least(headingRect.right + 12);

            const {ratio} = elementContrast(heading, [18, 18, 18]);
            expect(ratio, "RTL dark-mode Background LaneItem contrast").to.be.at.least(7.0);
        });
    });

    (["dark", "light"] as const).forEach((scheme) => {
        it(`renders Leaflet popup close button, content, CTA button, zoom & attribution controls with WCAG AA/AAA contrast in ${scheme} mode`, () => {
            const fallbackCanvas: Rgb = scheme === "dark" ? [15, 23, 42] : [255, 255, 255];
            cy.mount(<LeafletContrastHarness colorScheme={scheme} />);

            cy.get(".leaflet-popup a.leaflet-popup-close-button")
                .should("be.visible")
                .then(($close) => {
                    const cs = window.getComputedStyle($close[0]);
                    expect(cs.color, "must override Leaflet default #757575").to.not.equal("rgb(117, 117, 117)");
                    const bgRgba = parseRgba(cs.backgroundColor);
                    expect(bgRgba[3], "close button must have an opaque background").to.equal(1);

                    const {ratio} = elementContrast($close[0], fallbackCanvas);
                    expect(ratio, `${scheme} close button WCAG AAA contrast`).to.be.at.least(7.0);

                    const rect = $close[0].getBoundingClientRect();
                    // Round to 0.01 px to absorb IEEE-754 iframe-zoom rounding (e.g., 23.999996 vs 24).
                    expect(Math.round(rect.width * 100) / 100, "close button target width").to.be.at.least(24);
                    expect(Math.round(rect.height * 100) / 100, "close button target height").to.be.at.least(24);
                });

            cy.get(".leaflet-popup .leaflet-popup-content-wrapper")
                .should("be.visible")
                .then(($wrap) => {
                    const {ratio} = elementContrast($wrap[0], fallbackCanvas);
                    expect(ratio, `${scheme} popup wrapper WCAG AAA contrast`).to.be.at.least(7.0);
                });

            cy.get(".leaflet-popup a.popup-button")
                .should("be.visible")
                .then(($btn) => {
                    const {ratio} = elementContrast($btn[0], fallbackCanvas);
                    expect(ratio, `${scheme} popup action button WCAG AA contrast`).to.be.at.least(4.5);
                });

            cy.get(".leaflet-control-zoom a").each(($zoomBtn) => {
                const {ratio} = elementContrast($zoomBtn[0], fallbackCanvas);
                expect(ratio, `${scheme} zoom control contrast`).to.be.at.least(4.5);
            });

            cy.get(".leaflet-control-attribution a")
                .first()
                .should("be.visible")
                .then(($attribLink) => {
                    const {ratio} = elementContrast($attribLink[0], fallbackCanvas);
                    expect(ratio, `${scheme} attribution link contrast`).to.be.at.least(4.5);
                });
        });
    });

    it("positions Leaflet popup close button logically at inline-end (top-left) in RTL dark mode without overlapping popup text", () => {
        cy.mount(<LeafletContrastHarness colorScheme="dark" dir="rtl" />);

        cy.get(".leaflet-popup .leaflet-popup-content-wrapper").should("be.visible").then(($wrap) => {
            const wrapRect = $wrap[0].getBoundingClientRect();
            const closeEl = $wrap[0].parentElement!.querySelector("a.leaflet-popup-close-button") as HTMLElement;
            const textEl = $wrap[0].querySelector(".popup-text-lane") as HTMLElement;
            expect(closeEl, "close button").to.exist;
            expect(textEl, "popup heading").to.exist;

            const closeRect = closeEl.getBoundingClientRect();
            const textRect = textEl.getBoundingClientRect();
            expect(closeRect.left, "RTL close button sits at left (inline-end) of popup").to.be.lessThan(
                wrapRect.left + wrapRect.width / 2,
            );
            expect(closeRect.right, "RTL close button does not overlap lane heading").to.be.at.most(textRect.left + 1);
        });
    });

    it("keeps UsbBackupManager copy-status confirmation >= 4.5:1 in both dark and light modes", () => {
        cy.mount(
            <div>
                <div style={{colorScheme: "dark", backgroundColor: "#1e293b", padding: 12}}>
                    <span className="usb-copy-status" data-visible="true" data-testid="usb-copy-dark">
                        Copied
                    </span>
                </div>
                <div style={{colorScheme: "light", backgroundColor: "#ffffff", padding: 12}}>
                    <span className="usb-copy-status" data-visible="true" data-testid="usb-copy-light">
                        Copied
                    </span>
                </div>
            </div>,
        );

        cy.get('[data-testid="usb-copy-dark"]').then(($el) => {
            const {ratio} = elementContrast($el[0], [30, 41, 59]);
            expect(ratio, "dark-mode usb-copy-status contrast").to.be.at.least(4.5);
        });
        cy.get('[data-testid="usb-copy-light"]').then(($el) => {
            const {ratio} = elementContrast($el[0], [255, 255, 255]);
            expect(ratio, "light-mode usb-copy-status contrast").to.be.at.least(4.5);
        });
    });

    const EXCEPTION_STRIP_CASES: Array<{
        mode: PaletteMode;
        direction: LocaleDirection;
        lang: string;
    }> = [
        {mode: "dark", direction: "ltr", lang: "en"},
        {mode: "dark", direction: "rtl", lang: "ar"},
        {mode: "dark", direction: "rtl", lang: "ur"},
        {mode: "light", direction: "ltr", lang: "en"},
        {mode: "light", direction: "rtl", lang: "ar"},
    ];

    EXCEPTION_STRIP_CASES.forEach(({mode, direction, lang}) => {
        it(`keeps CollapsedLaneExceptionStrip maintenance & alert pills >= 4.5:1 WCAG AA in ${mode} mode (${lang}/${direction})`, () => {
            window.localStorage.setItem("language", lang);
            const fallbackCanvas: Rgb = mode === "dark" ? [18, 18, 18] : [255, 255, 255];
            const theme = getTheme(mode, direction);
            const criticalStrip: ExceptionStripSummary = {
                camerasDown: 2,
                rpmsOffline: 1,
                tampersActive: 1,
                activeMaintenanceCount: 3,
                criticalMaintenanceCount: 1,
                affectedSummary: [
                    {
                        type: "MAINTENANCE_DTC",
                        targetUid: "host",
                        label: "Host",
                        dtcCode: "DIAG-HOST-STORAGE-THERMAL",
                        severity: "CRITICAL",
                    },
                ],
            };
            const advisoryStrip: ExceptionStripSummary = {
                camerasDown: 0,
                rpmsOffline: 0,
                tampersActive: 0,
                activeMaintenanceCount: 2,
                criticalMaintenanceCount: 0,
                affectedSummary: [],
            };
            const liveAlarms: ActiveLiveAlarm[] = [
                {
                    laneName: "Lane01",
                    status: "Gamma",
                    timestamp: "2026-12-12T12:00:00Z",
                } as ActiveLiveAlarm,
            ];

            cy.mount(
                <LanguageProvider directionOverride={direction}>
                    <RtlCacheBoundary direction={direction}>
                        <ThemeProvider theme={theme}>
                            <CssBaseline />
                            <Box sx={{backgroundColor: "background.default", p: 2, display: "flex", flexDirection: "column", gap: 2}}>
                                <Box data-testid="critical-strip-box">
                                    <CollapsedLaneExceptionStrip
                                        onExpand={() => {}}
                                        exceptionStrip={criticalStrip}
                                        activeLiveAlarms={liveAlarms}
                                        laneCount={50}
                                        fetchEnabled={false}
                                    />
                                </Box>
                                <Box data-testid="advisory-strip-box">
                                    <CollapsedLaneExceptionStrip
                                        onExpand={() => {}}
                                        exceptionStrip={advisoryStrip}
                                        laneCount={50}
                                        fetchEnabled={false}
                                    />
                                </Box>
                            </Box>
                        </ThemeProvider>
                    </RtlCacheBoundary>
                </LanguageProvider>,
            );

            const selectors = [
                '[data-testid="critical-strip-box"] [data-testid="exception-pill-maintenance"]',
                '[data-testid="critical-strip-box"] [data-testid="exception-pill-cameras"]',
                '[data-testid="critical-strip-box"] [data-testid="exception-pill-rpms"]',
                '[data-testid="critical-strip-box"] [data-testid="exception-pill-tampers"]',
                '[data-testid="critical-strip-box"] [data-testid="exception-pill-active-alarm-Lane01"]',
                '[data-testid="advisory-strip-box"] [data-testid="exception-pill-maintenance"]',
            ];

            selectors.forEach((selector) => {
                cy.get(selector)
                    .should("be.visible")
                    .then(($btn) => {
                        const {ratio, fg, bg} = elementContrast($btn[0], fallbackCanvas);
                        expect(
                            ratio,
                            `${selector} (${mode}/${lang}/${direction}) contrast (fg=${fg.map(Math.round).join(",")}, bg=${bg.map(Math.round).join(",")})`,
                        ).to.be.at.least(4.5);
                    });
            });
        });
    });
});
