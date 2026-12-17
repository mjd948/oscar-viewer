import React from "react";
import {LanguageProvider} from "@/app/contexts/LanguageContext";
import StorageMaintenanceHealthCard from "@/app/_components/health/StorageMaintenanceHealthCard";
import type {StorageMaintenanceSnapshot} from "@/lib/data/oscar/SubsystemDiagnosticsApi";

function makeSnapshot(overrides: Partial<StorageMaintenanceSnapshot> = {}): StorageMaintenanceSnapshot {
    return {
        generatedAt: "2026-12-16T20:00:00Z",
        failureThreshold: 3,
        overallStatus: "OK",
        alertCount: 0,
        compaction: {
            available: true,
            status: "OK",
            consecutiveFailures: 0,
            totalFailures: 0,
            totalCyclesSucceeded: 14,
            lastSuccessAt: "2026-12-16T19:59:00Z",
            lastFailureAt: null,
            lastErrorSummary: null,
            pendingUncompactedEventFiles: 12,
            deferredLowDisk: false,
            lastObservedFreeBytes: 90 * 1024 ** 3,
            requiredHeadroomBytes: 256 * 1024 ** 2,
        },
        storagePressure: {
            available: true,
            status: "OK",
            usagePercent: 64,
            tier: "NORMAL",
            consecutiveFailures: 0,
            totalFailures: 0,
            skippedEntryErrors: 0,
            lastSuccessAt: "2026-12-16T19:55:00Z",
            lastFailureAt: null,
            lastErrorSummary: null,
        },
        retainedMedia: {
            available: true,
            status: "OK",
            consecutiveFailures: 0,
            totalFailures: 0,
            selfHealedDuplicateShards: 2,
            lastSuccessAt: "2026-12-16T19:58:00Z",
            lastFailureAt: null,
            lastErrorSummary: null,
        },
        ...overrides,
    };
}

describe("StorageMaintenanceHealthCard", () => {
    it("renders healthy storage maintenance loops cleanly without a degraded alert", () => {
        cy.mount(
            <LanguageProvider>
                <StorageMaintenanceHealthCard snapshot={makeSnapshot()}/>
            </LanguageProvider>,
        );

        cy.get('[data-testid="storage-maintenance-health-card"]').should("be.visible");
        cy.get('[data-testid="storage-maint-overall-chip"]').should("contain.text", "Healthy");
        cy.get('[data-testid="storage-maint-card-alert"]').should("not.exist");
        cy.get('[data-testid="storage-maint-row-compaction"]').should("contain.text", "12");
        cy.get('[data-testid="storage-maint-row-pressure"]').should("contain.text", "NORMAL");
        cy.get('[data-testid="storage-maint-row-retained-media"]').should("contain.text", "2");
    });

    it("surfaces actionable degraded warnings on consecutive compaction failures and low-disk deferral", () => {
        const degraded = makeSnapshot({
            overallStatus: "DEGRADED",
            alertCount: 2,
            compaction: {
                available: true,
                status: "DEGRADED",
                consecutiveFailures: 4,
                totalFailures: 4,
                totalCyclesSucceeded: 10,
                lastSuccessAt: "2026-12-16T19:00:00Z",
                lastFailureAt: "2026-12-16T19:59:00Z",
                lastErrorSummary: "PSQLException: out of shared memory",
                pendingUncompactedEventFiles: 1840,
                deferredLowDisk: true,
                lastObservedFreeBytes: 120 * 1024 ** 2,
                requiredHeadroomBytes: 256 * 1024 ** 2,
            },
            storagePressure: {
                available: true,
                status: "WARNING",
                usagePercent: 86,
                tier: "PRESSURE",
                consecutiveFailures: 1,
                totalFailures: 1,
                skippedEntryErrors: 3,
                lastSuccessAt: "2026-12-16T19:40:00Z",
                lastFailureAt: "2026-12-16T19:55:00Z",
                lastErrorSummary: "AccessDeniedException: retained-media/v1/events",
            },
        });

        cy.mount(
            <LanguageProvider>
                <StorageMaintenanceHealthCard snapshot={degraded}/>
            </LanguageProvider>,
        );

        cy.get('[data-testid="storage-maint-overall-chip"]').should("contain.text", "Degraded");
        cy.get('[data-testid="storage-maint-card-alert"]').should("be.visible");
        cy.get('[data-testid="storage-maint-row-compaction"]')
            .should("contain.text", "Consecutive failures: 4")
            .and("contain.text", "120 MiB free");
        cy.get('[data-testid="storage-maint-row-compaction-error"]')
            .should("contain.text", "out of shared memory");
        cy.get('[data-testid="storage-maint-row-pressure"]')
            .should("contain.text", "Skipped unreadable sets: 3");
    });
});
