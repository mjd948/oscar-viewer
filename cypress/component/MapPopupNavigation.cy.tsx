/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import React, {useEffect, useRef} from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "../../src/app/style/map.css";
import {
    attachMapPopupNavigation,
    buildLanePopupHtml,
    buildLaneViewMapHref,
    buildMobileAlarmPopupHtml,
} from "../../src/app/_components/maps/MapUtils";

function LeafletPopupHarness({
    onNavigate,
    onReady,
}: {
    onNavigate: (href: string, laneName: string | null) => void;
    onReady: (api: {updateLanePopupStatus: (statusText: string) => void; openMobilePopup: () => void}) => void;
}) {
    const hostRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        const container = hostRef.current;
        if (!container) return;

        const map = L.map(container, {
            center: [35.8855, -84.2115],
            zoom: 16,
            zoomControl: false,
            attributionControl: false,
            fadeAnimation: false,
            zoomAnimation: false,
        });

        const detachNavigation = attachMapPopupNavigation(map.getContainer(), onNavigate);

        const laneHref = buildLaneViewMapHref((p) => `${p}/?view=north`, "Lane02");
        const laneMarker = L.marker([35.8855, -84.2115]).addTo(map);
        laneMarker.bindPopup(buildLanePopupHtml({
            laneName: "Lane02",
            statusText: "Status: Background",
            href: laneHref,
            viewLaneLabel: "View Lane",
        }));

        const mobileMarker = L.marker([35.8855, -84.2115]).addTo(map);
        mobileMarker.bindPopup(buildMobileAlarmPopupHtml({
            laneName: "RS350-01",
            kind: "Gamma",
            when: "2026-12-07 10:00:00",
            href: "/event-details/?eventId=mob-99",
            viewEventLabel: "View Event",
        }));

        laneMarker.openPopup();

        onReady({
            updateLanePopupStatus: (statusText: string) => {
                // Replicates Leaflet's exact live-status update path: replaces innerHTML
                // inside an open popup without re-firing `popupopen`.
                laneMarker.setPopupContent(buildLanePopupHtml({
                    laneName: "Lane02",
                    statusText,
                    href: laneHref,
                    viewLaneLabel: "View Lane",
                }));
            },
            openMobilePopup: () => {
                map.closePopup();
                mobileMarker.openPopup();
            },
        });

        return () => {
            detachNavigation();
            map.remove();
        };
    }, [onNavigate, onReady]);

    return <div ref={hostRef} data-testid="leaflet-popup-harness" style={{width: 480, height: 320}}/>;
}

describe("Leaflet map popup navigation", () => {
    it("keeps View Lane clickable after live marker.setPopupContent() DOM replacement while open", () => {
        const onNavigate = cy.stub();
        let harnessApi: {updateLanePopupStatus: (statusText: string) => void; openMobilePopup: () => void} | null = null;

        cy.mount(
            <LeafletPopupHarness
                onNavigate={onNavigate}
                onReady={(api) => {
                    harnessApi = api;
                }}
            />,
        );

        cy.get(".leaflet-popup .popup-text-status").should("contain.text", "Status: Background");
        cy.get(".leaflet-popup a.popup-button").then(($link) => {
            const rect = $link[0].getBoundingClientRect();
            expect(rect.height, "accessible minimum target height").to.be.at.least(24);
            expect(rect.width, "accessible minimum target width").to.be.at.least(24);
        });

        // Simulate 50-lane live status ticks replacing the popup's innerHTML while it stays open.
        cy.then(() => {
            harnessApi!.updateLanePopupStatus("Status: Scan");
            harnessApi!.updateLanePopupStatus("Status: Alarm");
        });

        cy.get(".leaflet-popup .popup-text-status").should("contain.text", "Status: Alarm");
        cy.get(".leaflet-popup a.popup-button")
            .should("have.attr", "href", "/lane-view/?view=north&name=Lane02")
            .click();

        cy.then(() => {
            expect(onNavigate).to.have.been.calledOnceWithExactly("/lane-view/?view=north&name=Lane02", "Lane02");
        });
    });

    it("preserves native Ctrl+click behavior and handles mobile alarm View Event popups", () => {
        const onNavigate = cy.stub();
        let harnessApi: {updateLanePopupStatus: (statusText: string) => void; openMobilePopup: () => void} | null = null;

        cy.mount(
            <LeafletPopupHarness
                onNavigate={onNavigate}
                onReady={(api) => {
                    harnessApi = api;
                }}
            />,
        );

        // Ctrl+click should not hijack into SPA navigation (lets browser open in a new tab).
        cy.get(".leaflet-popup a.popup-button").then(($link) => {
            const ctrlClick = new MouseEvent("click", {
                bubbles: true,
                cancelable: true,
                ctrlKey: true,
                button: 0,
            });
            // Prevent Cypress iframe from actually navigating during the test while verifying
            // attachMapPopupNavigation did not call onNavigate or preventDefault itself.
            let wasDefaultPreventedInCapture = false;
            const bubbleProbe = (evt: MouseEvent) => {
                wasDefaultPreventedInCapture = evt.defaultPrevented;
                evt.preventDefault();
            };
            $link[0].addEventListener("click", bubbleProbe, {once: true});
            $link[0].dispatchEvent(ctrlClick);
            expect(wasDefaultPreventedInCapture).to.equal(false);
            expect(onNavigate).not.to.have.been.called;
        });

        // Mobile alarm popup uses the exact same delegated capture listener.
        cy.then(() => harnessApi!.openMobilePopup());
        cy.contains(".leaflet-popup a.popup-button", "View Event")
            .should("be.visible")
            .click();
        cy.then(() => {
            expect(onNavigate).to.have.been.calledOnceWithExactly("/event-details/?eventId=mob-99", null);
        });
    });

    it("overrides Leaflet's default anchor blue so popup buttons meet WCAG AA contrast in dark mode", () => {
        const parseRgb = (val: string): [number, number, number] => {
            const m = val.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
            if (!m) throw new Error(`Unparseable color: ${val}`);
            return [Number(m[1]), Number(m[2]), Number(m[3])];
        };
        const relLum = ([r, g, b]: [number, number, number]): number => {
            const c = [r, g, b].map((v) => {
                const s = v / 255;
                return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
            });
            return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
        };
        const contrastRatio = (fg: [number, number, number], bg: [number, number, number]): number => {
            const l1 = relLum(fg);
            const l2 = relLum(bg);
            return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        };

        cy.mount(
            <div style={{colorScheme: "dark"}}>
                <LeafletPopupHarness onNavigate={cy.stub()} onReady={() => {}}/>
            </div>,
        );

        cy.get(".leaflet-popup a.popup-button").should("be.visible").then(($btn) => {
            const cs = window.getComputedStyle($btn[0]);
            const fg = parseRgb(cs.color);
            const bg = parseRgb(cs.backgroundColor);
            // Must NOT inherit Leaflet's .leaflet-container a { color: #0078A8 } (rgb(0, 120, 168)).
            expect(cs.color).to.not.equal("rgb(0, 120, 168)");
            expect(contrastRatio(fg, bg), "dark-mode popup button WCAG AA contrast").to.be.at.least(4.5);
        });

        cy.get(".leaflet-popup a.leaflet-popup-close-button").should("be.visible").then(($close) => {
            const cs = window.getComputedStyle($close[0]);
            const fg = parseRgb(cs.color);
            const bg = parseRgb(cs.backgroundColor);
            // Must NOT inherit Leaflet's default #757575 (rgb(117, 117, 117)) on transparent background.
            expect(cs.color).to.not.equal("rgb(117, 117, 117)");
            expect(cs.backgroundColor).to.not.equal("rgba(0, 0, 0, 0)");
            expect(contrastRatio(fg, bg), "dark-mode popup close button WCAG AAA contrast").to.be.at.least(7.0);
        });
    });
});
