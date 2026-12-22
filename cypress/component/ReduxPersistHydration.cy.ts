/*
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import {combineReducers, configureStore} from "@reduxjs/toolkit";
import {persistReducer, persistStore} from "redux-persist";
import createWebStorage from "redux-persist/lib/storage/createWebStorage";
import EventDataReducer from "../../src/lib/state/EventDataSlice";
import PageLayoutReducer from "../../src/lib/state/PageLayoutSlice";
import AppReducer from "../../src/lib/state/Slice";
import {PAGE_CONFIG_SCHEMA_VERSION} from "../../src/lib/layout/PageConfigTypes";

describe("redux-persist 6.0.0 state hydration and migration with Redux Toolkit", () => {
    const key = "oscar-persist-v6-test";

    beforeEach(() => {
        window.localStorage.removeItem(`persist:${key}`);
        window.localStorage.removeItem("persist:appState");
    });

    it("hydrates persisted pageLayoutSlice and clears transient live alarms on REHYDRATE", () => {
        const seededPage = {
            id: "custom-ops",
            title: "Operations Board",
            icon: "dashboard",
            showInNav: true,
            widgets: [],
            layouts: {lg: [], md: [], sm: [], xs: []},
        };
        const persistedRoot = {
            pageLayoutSlice: JSON.stringify({
                schemaVersion: PAGE_CONFIG_SCHEMA_VERSION,
                activeScopeKey: "admin|east-gate",
                pages: [seededPage],
                profiles: {"admin|east-gate": [seededPage]},
                removedSeededPageIds: [],
                editModePageId: "custom-ops",
            }),
            eventLogSlice: JSON.stringify({
                selectedEvent: null,
                adjudicatedEventId: 42,
                triggerAlarm: true,
                activeLiveAlarms: {
                    Lane01: {
                        laneName: "Lane01",
                        alarmType: "Gamma",
                        detectedAt: 1000,
                        lastSeenAlarmAt: 1000,
                        clearedAt: null,
                    },
                },
                recentAlarmBannerEvents: {},
                dashboardUnreadAlarmCount: 9,
                dashboardUnreadCountCapped: true,
                dashboardAcknowledgeNonce: 3,
                dashboardUnreadOnly: true,
            }),
            _persist: JSON.stringify({version: 2, rehydrated: true}),
        };
        window.localStorage.setItem(`persist:${key}`, JSON.stringify(persistedRoot));

        const rootReducer = combineReducers({
            appState: AppReducer,
            eventLogSlice: EventDataReducer,
            pageLayoutSlice: PageLayoutReducer,
        });
        const persisted = persistReducer(
            {
                key,
                storage: createWebStorage("local"),
                whitelist: ["eventLogSlice", "pageLayoutSlice"],
                version: 2,
            },
            rootReducer,
        );
        const testStore = configureStore({
            reducer: persisted,
            middleware: (getDefaultMiddleware) =>
                getDefaultMiddleware({serializableCheck: false}),
        });

        return new Cypress.Promise<void>((resolve) => {
            const persistor = persistStore(testStore, undefined, () => {
                const state = testStore.getState();
                expect(state._persist.rehydrated).to.equal(true);
                expect(state._persist.version).to.equal(2);
                expect(state.pageLayoutSlice.activeScopeKey).to.equal("admin|east-gate");
                expect(state.pageLayoutSlice.pages).to.have.length(1);
                expect(state.pageLayoutSlice.pages[0].title).to.equal("Operations Board");
                expect(state.pageLayoutSlice.editModePageId).to.equal(null);
                // EventDataSlice REHYDRATE handler resets transient live alarm state cleanly
                expect(state.eventLogSlice.triggerAlarm).to.equal(false);
                expect(state.eventLogSlice.activeLiveAlarms).to.deep.equal({});
                expect(state.eventLogSlice.dashboardUnreadAlarmCount).to.equal(0);
                expect(state.eventLogSlice.dashboardUnreadOnly).to.equal(false);
                void persistor.purge().then(() => resolve());
            });
        });
    });
});
