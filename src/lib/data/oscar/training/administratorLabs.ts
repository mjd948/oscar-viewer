/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {
    defineTrainingLab,
    TrainingLabDefinition,
} from "@/lib/data/oscar/training/types";

export const ADMINISTRATOR_TRAINING_LABS: readonly TrainingLabDefinition[] = [
    defineTrainingLab({
        id: "adm-1",
        trackId: "administrator",
        badge: "3.1",
        route: "/",
        pageIconKey: "split-admin",
        splitPaneAdmin: true,
        videoGuideSlug: "06-admin-manual-lane-and-site-diagram",
        relatedVideoGuideSlugs: [
            "41-site-architecture-and-network-reference",
            "42-admin-modules-subsystems-and-guardrails",
        ],
        screenshotFile: "25-lane-options-filled.png",
        durationEstimate: "6 min",
        copySnippets: [
            { value: "127.0.0.1" },
            { value: "10099" },
            { value: "127.0.0.1:8554" },
            { value: "/tutorial-cam" },
        ],
        spotlights: [
            { id: "split-admin", selector: '[data-testid="training-toggle-split-admin"], [data-testid="training-refresher-admin-link"]', iconKey: "split-admin" },
            { id: "health", selector: '[data-testid="nav-item-health"]', iconKey: "health" },
        ],
        spotlightSelector: '[data-testid="training-toggle-split-admin"], [data-testid="training-refresher-admin-link"]',
        spotlightLabel: "Highlight Split-Pane Admin Button",
        isAutoVerified: (v, ix) =>
            v.configuredLaneCount >= 1 &&
            v.onlineLaneCount >= 1 &&
            v.lanesWithCameraCount >= 1 &&
            ix.openedSplitAdmin,
    }),
    defineTrainingLab({
        id: "adm-2",
        trackId: "administrator",
        badge: "3.2",
        route: "/",
        pageIconKey: "split-admin",
        splitPaneAdmin: true,
        videoGuideSlug: "05-admin-lane-spreadsheet-sync",
        screenshotFile: "16-csv-upload-success.png",
        durationEstimate: "3 min",
        sampleFiles: [
            { fileName: "tutorial-1-lane.csv" },
        ],
        spotlights: [
            { id: "split-admin", selector: '[data-testid="training-toggle-split-admin"], [data-testid="training-refresher-admin-link"]', iconKey: "split-admin" },
            { id: "dashboard", selector: '[data-testid="nav-item-dashboard"]', iconKey: "dashboard" },
        ],
        spotlightSelector: '[data-testid="training-toggle-split-admin"], [data-testid="training-refresher-admin-link"]',
        spotlightLabel: "Highlight Split-Pane Admin Button",
        isAutoVerified: (v, ix) =>
            v.configuredLaneCount >= 1 &&
            v.onlineLaneCount >= 1 &&
            ix.importedCsv,
    }),
    defineTrainingLab({
        id: "adm-3",
        trackId: "administrator",
        badge: "3.3",
        route: "/users",
        pageIconKey: "users",
        videoGuideSlug: "19-viewer-users-passkeys-and-access",
        relatedVideoGuideSlugs: [
            "44-admin-danger-zone-locked-fields-and-audit-log",
            "21-federated-sso-passkey-onboarding-and-revocation",
        ],
        screenshotFile: "36-users-and-passkeys.png",
        durationEstimate: "5 min",
        copySnippets: [
            { value: "sudo bash oscar.sh reset-admin-password" },
        ],
        spotlights: [
            { id: "users", selector: '[data-testid="nav-item-users"], [data-testid="navbar-user-account-btn"]', iconKey: "users" },
            { id: "servers", selector: '[data-testid="nav-item-servers"]', iconKey: "servers" },
        ],
        spotlightSelector: '[data-testid="nav-item-users"], [data-testid="navbar-user-account-btn"]',
        spotlightLabel: "Highlight Users & Access Icon",
        isAutoVerified: (v, ix) =>
            ix.visitedRoutes.includes("/users") && (v.practiceUserOrTokenCount ?? 0) >= 1,
    }),
    defineTrainingLab({
        id: "adm-backup-dr",
        trackId: "administrator",
        badge: "3.4",
        route: "/usb-backups",
        pageIconKey: "usb-backups",
        videoGuideSlug: "24-continual-and-occasional-usb-backups",
        screenshotFile: "45-usb-backups-manager.png",
        durationEstimate: "5 min",
        copySnippets: [
            { value: "sudo bash oscar.sh usb-backup restore --source /mnt/oscar-usb --key-file oscar-backup-key.txt" },
        ],
        spotlights: [
            { id: "usb-backups", selector: '[data-testid="nav-item-usb-backups"]', iconKey: "usb-backups" },
            { id: "users", selector: '[data-testid="nav-item-users"]', iconKey: "users" },
        ],
        spotlightSelector: '[data-testid="nav-item-usb-backups"]',
        spotlightLabel: "Highlight USB Backups Icon",
        isAutoVerified: () => false,
    }),
    defineTrainingLab({
        id: "adm-lifecycle",
        trackId: "administrator",
        badge: "3.5",
        route: "/users?tab=update",
        pageIconKey: "users",
        videoGuideSlug: "30-zero-login-github-system-update",
        screenshotFile: "54-zero-login-github-system-update.png",
        durationEstimate: "5 min",
        copySnippets: [
            { value: "sudo bash oscar.sh archive status" },
            { value: "sudo bash oscar.sh update channel dev" },
        ],
        spotlights: [
            { id: "users", selector: '[data-testid="nav-item-users"]', iconKey: "users" },
            { id: "health", selector: '[data-testid="nav-item-health"]', iconKey: "health" },
        ],
        spotlightSelector: '[data-testid="nav-item-users"]',
        spotlightLabel: "Highlight Users & Access Icon",
        isAutoVerified: () => false,
    }),
];
