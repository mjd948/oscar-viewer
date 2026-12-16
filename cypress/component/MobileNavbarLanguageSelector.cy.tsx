/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from "react";
import {configureStore} from "@reduxjs/toolkit";
import {Provider} from "react-redux";
import {ThemeProvider} from "@mui/material/styles";
import {AppRouterContext} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {PathnameContext} from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import Navbar from "../../src/app/_components/Navbar";
import {LanguageProvider, useLanguage} from "../../src/app/contexts/LanguageContext";
import {DataSourceContext} from "../../src/app/contexts/DataSourceContext";
import {getTheme} from "../../src/app/style/theme";
import {RtlCacheBoundary} from "../../src/app/style/RtlProvider";
import {LOCALE_REGISTRY} from "../../src/lib/i18n/localeRegistry";
import {preloadAllLocaleBundles} from "../../src/lib/i18n/localeLoader";
import AppReducer from "../../src/lib/state/Slice";
import OSHReducer from "../../src/lib/state/OSHSlice";
import EventDataReducer from "../../src/lib/state/EventDataSlice";
import OSCARClientReducer from "../../src/lib/state/OSCARClientSlice";
import OSCARLaneReducer from "../../src/lib/state/OSCARLaneSlice";
import EventDetailsReducer from "../../src/lib/state/EventDetailsSlice";
import EventPreviewReducer from "../../src/lib/state/EventPreviewSlice";
import LaneViewReducer from "../../src/lib/state/LaneViewSlice";
import PageLayoutReducer from "../../src/lib/state/PageLayoutSlice";

function ThemedNavbarShell({
    availableViews = [],
}: {
    availableViews?: Array<{key: string; laneCount?: number}>;
}) {
    const {direction} = useLanguage();
    const theme = React.useMemo(() => getTheme("light", direction), [direction]);
    const emptyLaneMap = React.useMemo(() => new Map<string, any>(), []);

    return (
        <RtlCacheBoundary direction={direction}>
            <ThemeProvider theme={theme}>
                <DataSourceContext.Provider
                    value={{
                        laneMapRef: {current: emptyLaneMap},
                        laneMapReady: true,
                        readyLaneNames: new Set(),
                        activeViewKey: null,
                        viewError: null,
                        availableViews,
                        totalCatalogLaneCount: 50,
                        setActiveView: () => {},
                        scopedHref: (p: string) => p,
                        currentSession: {
                            username: "operator_mobile",
                            displayName: "Mobile Operator",
                            roles: ["operator"],
                            isAdmin: false,
                            isReadOnly: false,
                            allowedViews: availableViews.map((v) => v.key),
                        },
                        refreshSession: async () => {},
                    } as any}
                >
                    <Navbar>
                        <div data-testid="mobile-navbar-main-content">Dashboard Content</div>
                    </Navbar>
                </DataSourceContext.Provider>
            </ThemeProvider>
        </RtlCacheBoundary>
    );
}

function mountNavbar(opts?: {availableViews?: Array<{key: string; laneCount?: number}>}) {
    cy.intercept("GET", "/sensorhub/oscar/sandbox/active", {
        statusCode: 200,
        body: {sandboxMode: false},
    });
    cy.intercept("GET", "/sensorhub/oscar/diagnostics/ups-status", {
        statusCode: 200,
        body: {configured: false, state: "NOT_CONFIGURED"},
    });

    const store = configureStore({
        reducer: {
            oscarClientSlice: OSCARClientReducer,
            appState: AppReducer,
            oshSlice: OSHReducer,
            eventLogSlice: EventDataReducer,
            laneSlice: OSCARLaneReducer,
            eventPreview: EventPreviewReducer,
            laneView: LaneViewReducer,
            eventDetails: EventDetailsReducer,
            pageLayoutSlice: PageLayoutReducer,
        },
        middleware: (getDefaultMiddleware) =>
            getDefaultMiddleware({serializableCheck: false}),
    });

    const mockRouter: any = {
        push: () => {},
        replace: () => {},
        prefetch: async () => {},
        back: () => {},
        forward: () => {},
        refresh: () => {},
    };

    cy.mount(
        <AppRouterContext.Provider value={mockRouter}>
            <PathnameContext.Provider value="/">
                <Provider store={store}>
                    <LanguageProvider>
                        <ThemedNavbarShell availableViews={opts?.availableViews ?? []} />
                    </LanguageProvider>
                </Provider>
            </PathnameContext.Provider>
        </AppRouterContext.Provider>,
    );
}

function assertHeaderFitsViewport(viewportWidth: number, label: string) {
    cy.get("header").should(($header) => {
        const el = $header[0];
        expect(el.scrollWidth, `${label}: AppBar scrollWidth <= clientWidth`).to.be.at.most(el.clientWidth);
        const rect = el.getBoundingClientRect();
        expect(rect.right, `${label}: AppBar right <= viewportWidth`).to.be.at.most(viewportWidth + 1);
    });

    cy.get("header .MuiToolbar-root").should(($toolbar) => {
        const el = $toolbar[0];
        expect(el.scrollWidth, `${label}: Toolbar scrollWidth <= clientWidth`).to.be.at.most(el.clientWidth);
    });

    cy.document().should((doc) => {
        expect(
            doc.documentElement.scrollWidth,
            `${label}: document scrollWidth <= viewportWidth`,
        ).to.be.at.most(viewportWidth);
    });

    for (const testId of [
        "navbar-drawer-toggle",
        "navbar-language-selector",
        "navbar-help-button",
        "navbar-settings-button",
    ]) {
        cy.get(`[data-testid="${testId}"]`)
            .should("have.length", 1)
            .and("be.visible")
            .then(($el) => {
                const rect = $el[0].getBoundingClientRect();
                expect(rect.left, `${label}: ${testId} left >= 0`).to.be.at.least(0);
                expect(rect.right, `${label}: ${testId} right <= ${viewportWidth}`).to.be.at.most(viewportWidth + 0.5);
                expect(rect.width, `${label}: ${testId} touch width >= 44px`).to.be.at.least(43.5);
                expect(rect.height, `${label}: ${testId} touch height >= 44px`).to.be.at.least(43.5);
            });
    }
}

describe("ORNL/oscar#223 Mobile Viewport Language Selector & Zero-Overflow Navbar", () => {
    before(() => {
        cy.wrap(preloadAllLocaleBundles());
    });

    beforeEach(() => {
        window.localStorage.clear();
        window.localStorage.setItem("language", "en");
    });

    afterEach(() => {
        document.documentElement.dir = "ltr";
        document.documentElement.lang = "en";
    });

    for (const [width, height] of [
        [360, 800],
        [390, 844],
        [320, 568],
    ] as const) {
        it(`keeps LanguageSelector visible, >=44x44 touch-friendly, and switches LTR <-> RTL with zero overflow at ${width}x${height}`, () => {
            cy.viewport(width, height);
            mountNavbar({
                availableViews: [
                    {key: "North-Cargo", laneCount: 12},
                    {key: "South-Passenger", laneCount: 10},
                ],
            });

            // 1. Initial LTR (en) verification
            cy.document().its("documentElement.dir").should("equal", "ltr");
            cy.get('[data-testid="navbar-language-selector"]')
                .should("be.visible")
                .and("contain.text", "EN")
                .and("have.attr", "aria-haspopup", "listbox");
            assertHeaderFitsViewport(width, `${width}x${height} LTR`);

            // 2. Open compact language menu and verify all 11 languages appear with >=44px touch targets
            cy.get('[data-testid="navbar-language-selector"]').click();
            for (const entry of LOCALE_REGISTRY) {
                cy.get(`[data-testid="language-option-${entry.code}"]`)
                    .should("exist")
                    .and("have.attr", "lang", entry.code)
                    .and("have.attr", "dir", entry.dir)
                    .and("contain.text", entry.nativeName);
            }
            cy.get('[data-testid="language-option-ar"]').should(($opt) => {
                expect($opt[0].getBoundingClientRect().height).to.be.at.least(43.5);
            });

            // 3. Switch to Arabic (ar) -> verify RTL direction, updated compact code, zero overflow
            cy.get('[data-testid="language-option-ar"]').click();
            cy.document().its("documentElement.dir").should("equal", "rtl");
            cy.document().its("documentElement.lang").should("equal", "ar");
            cy.get('[data-testid="navbar-language-selector"]').should("contain.text", "AR");
            assertHeaderFitsViewport(width, `${width}x${height} RTL`);

            // 4. Open menu in RTL, verify it stays inside viewport bounds, and switch back to English (en)
            cy.get('[data-testid="navbar-language-selector"]').click();
            cy.get('[role="listbox"]').should("be.visible").and(($list) => {
                const rect = $list[0].getBoundingClientRect();
                expect(rect.left, `${width}x${height} RTL menu left >= 0`).to.be.at.least(0);
                expect(rect.right, `${width}x${height} RTL menu right <= ${width}`).to.be.at.most(width + 0.5);
            });
            cy.get('[data-testid="language-option-en"]').click();
            cy.document().its("documentElement.dir").should("equal", "ltr");
            cy.document().its("documentElement.lang").should("equal", "en");
            cy.get('[data-testid="navbar-language-selector"]').should("contain.text", "EN");
        });
    }

    it("surfaces full LanguageSelector, account, walkthrough, scoped view, and log out inside the mobile drawer and settings menu at 360x800", () => {
        cy.viewport(360, 800);
        mountNavbar({
            availableViews: [
                {key: "North-Cargo", laneCount: 12},
                {key: "South-Passenger", laneCount: 10},
            ],
        });

        // Open mobile drawer and verify footer controls with >=44px touch height
        cy.get('[data-testid="navbar-drawer-toggle"]').click();
        cy.get('[data-testid="mobile-drawer-footer"]').should("be.visible");
        for (const id of [
            "drawer-scoped-view-select",
            "drawer-walkthrough-button",
            "drawer-language-selector",
            "drawer-user-account-btn",
            "drawer-logout-btn",
        ]) {
            cy.get(`[data-testid="${id}"]`)
                .should("be.visible")
                .and(($el) => {
                    expect($el[0].getBoundingClientRect().height, `${id} height >= 44px`).to.be.at.least(43.5);
                });
        }

        // Close drawer by pressing Escape and verify Settings menu exposes full language selector
        cy.get("body").type("{esc}");
        cy.get('[data-testid="navbar-settings-button"]').click();
        cy.get('[data-testid="settings-language-selector"]').should("be.visible");
    });

    it("preserves desktop full MUI Select LanguageSelector and top-bar controls at 1280x800", () => {
        cy.viewport(1280, 800);
        mountNavbar();

        cy.get('[data-testid="navbar-language-selector"]')
            .should("have.length", 1)
            .and("be.visible")
            .and("contain.text", "English");
        cy.get("#language-select").should("exist");
        cy.get('[data-testid="navbar-user-account-btn"]').should("be.visible");
        cy.get('[data-testid="navbar-walkthrough-button"]').should("be.visible");

        // Settings menu exposes Alarm banner switch alongside notification & volume controls (default ON)
        cy.get('[data-testid="navbar-settings-button"]').click();
        cy.get('[data-testid="toggle-alarm-banner"] input[type="checkbox"]')
            .should("be.checked")
            .click({force: true})
            .should("not.be.checked");
        cy.get('[data-testid="toggle-visual-unread-alert"]').should("be.visible");
        cy.get('[data-testid="toggle-continuous-alarm-audio"]').should("be.visible");
    });
});
