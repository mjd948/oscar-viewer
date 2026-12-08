/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {
    defineTrainingLab,
    TrainingLabDefinition,
} from "@/lib/data/oscar/training/types";

export const SUPERVISOR_TRAINING_LABS: readonly TrainingLabDefinition[] = [
    defineTrainingLab({
        id: "sup-1",
        trackId: "supervisor",
        badge: "2.1",
        route: "/event-log",
        pageIconKey: "scoped-view",
        videoGuideSlug: "10-operational-views-scoping",
        screenshotFile: "35-vehicle-pass-comparison.png",
        durationEstimate: "4 min",
        copySnippets: [
            { value: "SCFU8572724" },
        ],
        spotlights: [
            { id: "scoped-view", selector: '[data-testid="navbar-scoped-view-select"], [data-testid="navbar-scoped-view-badge"]', iconKey: "scoped-view" },
            { id: "events", selector: '[data-testid="nav-item-events"]', iconKey: "events" },
        ],
        spotlightSelector: '[data-testid="navbar-scoped-view-select"]',
        spotlightLabel: "Highlight Scoped View Selector",
        isAutoVerified: (v) => v.operationalViewCount >= 2 && v.multiPassVehicleCount >= 1,
    }),
    defineTrainingLab({
        id: "sup-audit",
        trackId: "supervisor",
        badge: "2.2",
        route: "/event-log",
        pageIconKey: "events",
        videoGuideSlug: "13-event-details-adjudication-and-daily-file",
        screenshotFile: "28-event-details-summary.png",
        durationEstimate: "4 min",
        spotlights: [
            { id: "events", selector: '[data-testid="nav-item-events"]', iconKey: "events" },
        ],
        spotlightSelector: '[data-testid="nav-item-events"]',
        spotlightLabel: "Highlight Events Icon",
        isAutoVerified: (v) => v.totalOccupancies >= 3,
    }),
    defineTrainingLab({
        id: "sup-2",
        trackId: "supervisor",
        badge: "2.3",
        route: "/report",
        pageIconKey: "report",
        videoGuideSlug: "16-national-statistics-and-reports",
        screenshotFile: "40-upset-category-filters-and-other-snm.png",
        durationEstimate: "5 min",
        copySnippets: [
            { value: "SCFU8572724" },
        ],
        spotlights: [
            { id: "report", selector: '[data-testid="nav-item-report"]', iconKey: "report" },
            { id: "events", selector: '[data-testid="nav-item-events"]', iconKey: "events" },
        ],
        spotlightSelector: '[data-testid="nav-item-report"]',
        spotlightLabel: "Highlight Report Generator Icon",
        isAutoVerified: (v) => v.generatedReportCount >= 1,
    }),
    defineTrainingLab({
        id: "sup-federation",
        trackId: "supervisor",
        badge: "2.4",
        route: "/servers",
        pageIconKey: "servers",
        videoGuideSlug: "20-multi-node-federation-vehicle-search-and-report",
        screenshotFile: "41-multi-node-vehicle-search.png",
        durationEstimate: "4 min",
        spotlights: [
            { id: "servers", selector: '[data-testid="nav-item-servers"]', iconKey: "servers" },
            { id: "events", selector: '[data-testid="nav-item-events"]', iconKey: "events" },
        ],
        spotlightSelector: '[data-testid="nav-item-servers"]',
        spotlightLabel: "Highlight Nodes (Cloud) Icon",
        isAutoVerified: (v) => v.onlineLaneCount >= 2,
    }),
    defineTrainingLab({
        id: "sup-3",
        trackId: "supervisor",
        badge: "2.5",
        route: "/national-view",
        pageIconKey: "national",
        videoGuideSlug: "18-operator-help-and-support-bundle",
        screenshotFile: "34-viewer-help-support-bundle.png",
        durationEstimate: "3 min",
        spotlights: [
            { id: "national", selector: '[data-testid="nav-item-national"]', iconKey: "national" },
            { id: "help", selector: '[data-testid="navbar-help-button"]', iconKey: "help" },
            { id: "servers", selector: '[data-testid="nav-item-servers"]', iconKey: "servers" },
        ],
        spotlightSelector: '[data-testid="nav-item-national"]',
        spotlightLabel: "Highlight National Icon",
        isAutoVerified: (v) => v.onlineLaneCount >= 2,
    }),
    defineTrainingLab({
        id: "sup-health",
        trackId: "supervisor",
        badge: "2.6",
        route: "/health",
        pageIconKey: "health",
        videoGuideSlug: "37-predictive-subsystem-health",
        screenshotFile: "62-predictive-subsystem-health-issues.png",
        durationEstimate: "5 min",
        spotlights: [
            { id: "health", selector: '[data-testid="nav-item-health"]', iconKey: "health" },
            { id: "health-posture-issues", selector: '[data-testid="health-posture-issues"], [data-testid="health-tab-issues"]', iconKey: "health" },
            { id: "health-posture-fleet", selector: '[data-testid="health-posture-fleet"], [data-testid="health-tab-fleet"]', iconKey: "health" },
            { id: "health-posture-infrastructure", selector: '[data-testid="health-posture-infrastructure"], [data-testid="health-tab-infrastructure"]', iconKey: "health" },
        ],
        spotlightSelector: '[data-testid="nav-item-health"]',
        spotlightLabel: "Highlight Status of Health Icon",
        isAutoVerified: (v) => v.onlineLaneCount >= 2,
    }),
];
