/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {
    defineTrainingLab,
    hasSavedCustomDashboardLayout,
    TrainingLabDefinition,
} from "@/lib/data/oscar/training/types";

export const SPECIALTY_TRAINING_LABS: readonly TrainingLabDefinition[] = [
    defineTrainingLab({
        id: "op-5",
        trackId: "specialty",
        badge: "S.1",
        route: "/event-log",
        pageIconKey: "uff",
        videoGuideSlug: "27-cargo-uff-smb-and-xray-inspection",
        screenshotFile: "49-cargo-uff-16bit-xray-inspector.png",
        durationEstimate: "4 min",
        sampleFiles: [
            { fileName: "sample-cargo-uff3.uff" },
        ],
        copySnippets: [
            { value: "dfb985c4-eb26-41ab-938b-ad2a1f5966d4" },
        ],
        spotlights: [
            { id: "events", selector: '[data-testid="nav-item-events"]', iconKey: "events" },
            { id: "uff", selector: '[data-testid="event-log-open-uff-btn"], [data-testid="vehicle-id-search-bar"]', iconKey: "uff" },
        ],
        spotlightSelector: '[data-testid="nav-item-events"]',
        spotlightLabel: "Highlight Events Icon",
        isAutoVerified: (v, ix) =>
            v.cargoUffEnabled &&
            v.cargoUffIndexedCount >= 1 &&
            (ix.openedCargoXray || ix.downloadedSamples.includes("sample-cargo-uff3.uff")),
    }),
    defineTrainingLab({
        id: "op-4",
        trackId: "specialty",
        badge: "S.2",
        route: "/event-log",
        pageIconKey: "alarm-transfer",
        videoGuideSlug: "17-vehicle-ocr-and-adjudication",
        screenshotFile: "29-event-details-adjudication.png",
        durationEstimate: "5 min",
        sampleFiles: [
            { fileName: "sample-cs137-co60.n42" },
        ],
        copySnippets: [
            { value: "SCFU8572724" },
        ],
        spotlights: [
            { id: "events", selector: '[data-testid="nav-item-events"]', iconKey: "events" },
            { id: "alarm-transfer", selector: '[data-testid="nav-item-alarm-transfer"]', iconKey: "alarm-transfer" },
        ],
        spotlightSelector: '[data-testid="nav-item-events"]',
        spotlightLabel: "Highlight Events Icon",
        isAutoVerified: (v, ix) => {
            const evidenceIncreased =
                ix.baselineAdjudicatedWithEvidenceCount !== null
                    ? v.adjudicatedWithEvidenceCount > ix.baselineAdjudicatedWithEvidenceCount
                    : v.adjudicatedWithEvidenceCount >= 1;
            const humanAdjWithVehicleId =
                ix.baselineOperatorAdjudicatedCount !== null
                    ? v.operatorAdjudicatedCount > ix.baselineOperatorAdjudicatedCount &&
                      v.adjudicatedWithVehicleIdCount >= 1
                    : v.operatorAdjudicatedCount >= 1 && v.adjudicatedWithVehicleIdCount >= 1;
            const tookAction =
                ix.downloadedSamples.includes("sample-cs137-co60.n42") ||
                ix.visitedRoutes.includes("/event-details") ||
                ix.visitedRoutes.includes("/alarm-transfer");
            return tookAction && (evidenceIncreased || humanAdjWithVehicleId);
        },
    }),
    defineTrainingLab({
        id: "adm-mobile-detectors",
        trackId: "specialty",
        badge: "S.3",
        route: "/lane-view",
        pageIconKey: "split-admin",
        splitPaneAdmin: true,
        videoGuideSlug: "33-mobile-radiation-detectors",
        relatedVideoGuideSlugs: ["43-oscar-mike-phone-detectors-and-mobile-ingest"],
        screenshotFile: "57-mobile-detector-map-and-lane-view.png",
        durationEstimate: "5 min",
        copySnippets: [
            { value: "127.0.0.1" },
            { value: "10110" },
        ],
        spotlights: [
            { id: "split-admin", selector: '[data-testid="training-toggle-split-admin"], [data-testid="training-refresher-admin-link"]', iconKey: "split-admin" },
            { id: "map", selector: '[data-testid="nav-item-map"]', iconKey: "map" },
            { id: "health", selector: '[data-testid="nav-item-health"]', iconKey: "health" },
        ],
        spotlightSelector: '[data-testid="training-toggle-split-admin"], [data-testid="training-refresher-admin-link"]',
        spotlightLabel: "Highlight Split-Pane Admin Button",
        isAutoVerified: (v, ix) => Boolean(v.mobileDetectorConfigured) && ix.openedSplitAdmin,
    }),
    defineTrainingLab({
        id: "adm-5",
        trackId: "specialty",
        badge: "S.4",
        route: "/health",
        pageIconKey: "webrelay",
        videoGuideSlug: "29-lane-webrelay-lights-and-sound",
        screenshotFile: "53-lane-webrelay-lights-and-sound.png",
        durationEstimate: "4 min",
        injectActions: [
            { scenario: "stage_webrelay_demo" },
        ],
        copySnippets: [
            { value: "127.0.0.1" },
            { value: "10180" },
        ],
        spotlights: [
            { id: "health", selector: '[data-testid="nav-item-health"]', iconKey: "health" },
            { id: "webrelay", selector: '[data-testid^="webrelay-open-lane-"], [data-testid="webrelay-open-header-btn"], [data-testid="lane-view-webrelay-btn"]', iconKey: "webrelay" },
        ],
        spotlightSelector: '[data-testid^="webrelay-open-lane-"], [data-testid="webrelay-open-header-btn"], [data-testid="lane-view-webrelay-btn"]',
        spotlightLabel: "Highlight Lane Lights & Sound Button",
        isAutoVerified: (v, ix) =>
            (v.webRelayOnlineCount ?? 0) >= 1 &&
            (ix.injectedScenarios.includes("stage_webrelay_demo") ||
                ix.visitedRoutes.includes("/health")),
    }),
    defineTrainingLab({
        id: "adm-eml-ocr",
        trackId: "specialty",
        badge: "S.5",
        route: "/",
        pageIconKey: "split-admin",
        splitPaneAdmin: true,
        videoGuideSlug: "07-admin-eml-plugin-setup",
        screenshotFile: "33-lane-vehicle-ocr.png",
        durationEstimate: "5 min",
        copySnippets: [
            { value: "sudo bash oscar.sh rpm-proxy" },
            { value: ".\\oscar.bat rpm-proxy" },
        ],
        spotlights: [
            { id: "split-admin", selector: '[data-testid="training-toggle-split-admin"], [data-testid="training-refresher-admin-link"]', iconKey: "split-admin" },
        ],
        spotlightSelector: '[data-testid="training-toggle-split-admin"], [data-testid="training-refresher-admin-link"]',
        spotlightLabel: "Highlight Split-Pane Admin Button",
        isAutoVerified: (v, ix) => v.lanesWithOcrCount >= 1 && ix.openedSplitAdmin,
    }),
    defineTrainingLab({
        id: "sup-federation",
        trackId: "specialty",
        badge: "S.6",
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
        isAutoVerified: () => false,
    }),
    defineTrainingLab({
        id: "adm-4",
        trackId: "specialty",
        badge: "S.7",
        route: "/extensions",
        pageIconKey: "extensions",
        videoGuideSlug: "25-pluggable-runtime-extensions-and-pmtiles",
        relatedVideoGuideSlugs: ["40-visual-diagnostic-rule-editor-and-host-admin-console"],
        screenshotFile: "46-runtime-extensions-hub.png",
        durationEstimate: "5 min",
        sampleFiles: [
            { fileName: "sample-regional-map.pmtiles" },
            { fileName: "sample-policy-pack.json" },
            { fileName: "sample-organization-sop.json" },
        ],
        copySnippets: [
            { value: "/var/lib/oscar/sandbox-tutorial/uff-share" },
        ],
        spotlights: [
            { id: "extensions", selector: '[data-testid="nav-item-extensions"]', iconKey: "extensions" },
            { id: "map", selector: '[data-testid="nav-item-map"]', iconKey: "map" },
        ],
        spotlightSelector: '[data-testid="nav-item-extensions"]',
        spotlightLabel: "Highlight Runtime Extensions Icon",
        isAutoVerified: (v, ix) =>
            ix.visitedRoutes.includes("/extensions") &&
            (v.offlineMapActive || v.policyPackActive || Boolean(v.sopPackActive) || ix.openedSopPlaybook),
    }),
    defineTrainingLab({
        id: "op-custom-dashboards",
        trackId: "specialty",
        badge: "S.8",
        route: "/dashboards",
        pageIconKey: "dashboard",
        videoGuideSlug: "32-custom-widget-dashboards",
        screenshotFile: "56-custom-dashboards-workspace.png",
        durationEstimate: "4 min",
        spotlights: [
            { id: "custom-dashboards-nav", selector: '[data-testid="nav-item-custom-dashboards"], [data-testid="custom-dashboards-page"]', iconKey: "dashboard" },
            { id: "starter-templates", selector: '[data-testid="starter-template-multi-lane-wallboard"], [data-testid="starter-template-alarm-map-overview"], [data-testid="dashboards-templates-button"]' },
            { id: "dashboard-host", selector: '[data-testid="custom-dashboard-host"], [data-testid="dashboards-import-export-button"]' },
        ],
        spotlightSelector: '[data-testid="starter-template-multi-lane-wallboard"], [data-testid="custom-dashboard-host"], [data-testid="custom-dashboards-page"]',
        spotlightLabel: "Highlight Custom Dashboards Workspace",
        isAutoVerified: (_v, ix) =>
            hasSavedCustomDashboardLayout() && ix.visitedRoutes.includes("/dashboards"),
    }),
    defineTrainingLab({
        id: "spec-ups-offline",
        trackId: "specialty",
        badge: "S.9",
        route: "/health?tab=infrastructure",
        pageIconKey: "health",
        videoGuideSlug: "36-ups-monitoring-and-controlled-shutdown",
        screenshotFile: "61-ups-power-loss-alert-banner.png",
        durationEstimate: "4 min",
        showSopReference: true,
        sopScenarioIds: ["ups-power-loss", "hub-network-offline", "ups-power-hub-offline"],
        injectActions: [
            { scenario: "ups_on_battery" },
            { scenario: "ups_low_battery" },
            { scenario: "ups_restore" },
        ],
        copySnippets: [
            { value: "sudo bash oscar.sh ups status" },
        ],
        spotlights: [
            { id: "health", selector: '[data-testid="nav-item-health"]', iconKey: "health" },
            { id: "alarm-transfer", selector: '[data-testid="nav-item-alarm-transfer"]', iconKey: "alarm-transfer" },
        ],
        spotlightSelector: '[data-testid="nav-item-health"]',
        spotlightLabel: "Highlight Status of Health Icon",
        isAutoVerified: (v, ix) =>
            Boolean(v.upsDrillTriggered) ||
            ix.injectedScenarios.includes("ups_on_battery") ||
            ix.injectedScenarios.includes("ups_low_battery") ||
            (ix.openedSopPlaybook &&
                (ix.visitedRoutes.includes("/health") || ix.visitedRoutes.includes("/alarm-transfer"))),
    }),
];
