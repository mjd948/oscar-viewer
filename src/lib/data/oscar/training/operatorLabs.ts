/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {
    defineTrainingLab,
    TrainingLabDefinition,
} from "@/lib/data/oscar/training/types";

export const OPERATOR_TRAINING_LABS: readonly TrainingLabDefinition[] = [
    defineTrainingLab({
        id: "op-0",
        trackId: "operator",
        badge: "1.1",
        route: "/",
        pageIconKey: "dashboard",
        videoGuideSlug: "08-viewer-signin-language-and-nodes",
        screenshotFile: "18-viewer-dashboard.png",
        durationEstimate: "4 min",
        spotlights: [
            { id: "dashboard", selector: '[data-testid="nav-item-dashboard"]', iconKey: "dashboard" },
            { id: "events", selector: '[data-testid="nav-item-events"]', iconKey: "events" },
            { id: "settings", selector: '[data-testid="navbar-settings-button"]', iconKey: "settings" },
            { id: "users", selector: '[data-testid="nav-item-users"], [data-testid="navbar-user-account-btn"]', iconKey: "users" },
        ],
        spotlightSelector: '[data-testid="nav-item-dashboard"]',
        spotlightLabel: "Highlight Dashboard Icon",
        isAutoVerified: (v, ix) =>
            v.onlineLaneCount >= 1 &&
            (ix.usedSpotlightIds.length >= 1 ||
                ix.visitedRoutes.includes("/event-log") ||
                ix.visitedRoutes.includes("/users")),
    }),
    defineTrainingLab({
        id: "op-1",
        trackId: "operator",
        badge: "1.2",
        route: "/health",
        pageIconKey: "health",
        videoGuideSlug: "15-status-of-health-and-site-map",
        screenshotFile: "18-viewer-dashboard.png",
        durationEstimate: "3 min",
        injectActions: [
            { scenario: "fault_gamma_high" },
            { scenario: "fault_tamper" },
            { scenario: "clear_faults" },
            { scenario: "clean_pass" },
        ],
        spotlights: [
            { id: "health", selector: '[data-testid="nav-item-health"]', iconKey: "health" },
            { id: "dashboard", selector: '[data-testid="nav-item-dashboard"]', iconKey: "dashboard" },
            { id: "help", selector: '[data-testid="navbar-help-button"]', iconKey: "help" },
        ],
        spotlightSelector: '[data-testid="nav-item-health"]',
        spotlightLabel: "Highlight Status of Health Icon",
        isAutoVerified: (v, ix) =>
            v.onlineLaneCount >= 1 &&
            (((ix.injectedScenarios.includes("fault_gamma_high") ||
                ix.injectedScenarios.includes("fault_tamper")) &&
                (ix.injectedScenarios.includes("clear_faults") ||
                    ix.injectedScenarios.includes("clean_pass"))) ||
                (ix.visitedRoutes.includes("/health") &&
                    (ix.injectedScenarios.includes("fault_gamma_high") ||
                        ix.injectedScenarios.includes("fault_tamper") ||
                        ix.injectedScenarios.includes("clean_pass")))),
    }),
    defineTrainingLab({
        id: "op-lane-map",
        trackId: "operator",
        badge: "1.3",
        route: "/lane-view",
        pageIconKey: "map",
        videoGuideSlug: "11-live-lane-video-and-charts",
        screenshotFile: "57-mobile-detector-map-and-lane-view.png",
        durationEstimate: "4 min",
        injectActions: [
            { scenario: "gamma_alarm" },
        ],
        spotlights: [
            { id: "map", selector: '[data-testid="nav-item-map"]', iconKey: "map" },
            { id: "dashboard", selector: '[data-testid="nav-item-dashboard"]', iconKey: "dashboard" },
        ],
        spotlightSelector: '[data-testid="nav-item-map"]',
        spotlightLabel: "Highlight Map Icon",
        isAutoVerified: (v, ix) =>
            v.onlineLaneCount >= 1 &&
            ix.visitedRoutes.includes("/lane-view") &&
            (ix.visitedRoutes.includes("/map") || ix.injectedScenarios.includes("gamma_alarm")),
    }),
    defineTrainingLab({
        id: "op-2",
        trackId: "operator",
        badge: "1.4",
        route: "/",
        pageIconKey: "dashboard",
        videoGuideSlug: "09-dashboard-monitoring-and-quick-adjudication",
        screenshotFile: "26-dashboard-adjudication.png",
        durationEstimate: "5 min",
        showSopReference: true,
        sopScenarioIds: ["gamma-point-source", "norm-and-extended", "gamma-alarm", "norm-medical-innocent"],
        sopShowDispositionTable: true,
        injectActions: [
            { scenario: "gamma_alarm" },
            { scenario: "medical_pass" },
        ],
        spotlights: [
            { id: "dashboard", selector: '[data-testid="nav-item-dashboard"]', iconKey: "dashboard" },
            { id: "events", selector: '[data-testid="nav-item-events"]', iconKey: "events" },
            { id: "settings", selector: '[data-testid="navbar-settings-button"]', iconKey: "settings" },
        ],
        spotlightSelector: '[data-testid="nav-item-dashboard"]',
        spotlightLabel: "Highlight Dashboard Icon",
        isAutoVerified: (v, ix) => {
            if (ix.baselineOperatorAdjudicatedCount !== null) {
                return v.operatorAdjudicatedCount > ix.baselineOperatorAdjudicatedCount;
            }
            return (
                v.operatorAdjudicatedCount >= 1 &&
                (ix.injectedScenarios.includes("gamma_alarm") ||
                    ix.injectedScenarios.includes("medical_pass") ||
                    ix.visitedRoutes.includes("/event-details"))
            );
        },
    }),
    defineTrainingLab({
        id: "op-3",
        trackId: "operator",
        badge: "1.5",
        route: "/event-log",
        pageIconKey: "events",
        videoGuideSlug: "12-event-log-filtering-and-adjudication-codes",
        screenshotFile: "27-event-list.png",
        durationEstimate: "4 min",
        showSopReference: true,
        sopScenarioIds: ["norm-and-extended", "neutron-snm", "norm-medical-innocent", "neutron-alarm", "extended-occupancy"],
        injectActions: [
            { scenario: "norm_eml" },
            { scenario: "extended_occupancy" },
            { scenario: "neutron_alarm" },
        ],
        spotlights: [
            { id: "events", selector: '[data-testid="nav-item-events"]', iconKey: "events" },
            { id: "health", selector: '[data-testid="nav-item-health"]', iconKey: "health" },
        ],
        spotlightSelector: '[data-testid="nav-item-events"]',
        spotlightLabel: "Highlight Events Icon",
        isAutoVerified: (v, ix) =>
            (v.emlCode9999Count >= 1 && ix.injectedScenarios.includes("norm_eml")) ||
            (v.extendedCode9998Count >= 1 && ix.injectedScenarios.includes("extended_occupancy")),
    }),
];
