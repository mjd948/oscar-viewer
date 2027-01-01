/*
 * Copyright (c) 2024.  Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {configureStore, combineReducers, createStore} from "@reduxjs/toolkit";
import storage from "redux-persist/lib/storage";
import { persistStore, persistReducer, createTransform, type PersistConfig } from "redux-persist";
import { FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER } from "redux-persist";
import AppReducer from './Slice';
import OSHReducer from './OSHSlice';
import EventDataReducer, { type IEventDataState } from './EventDataSlice';
import OSCARClientReducer from "@/lib/state/OSCARClientSlice";
import OSCARLaneReducer from "@/lib/state/OSCARLaneSlice";
import EventDetailsReducer from "@/lib/state/EventDetailsSlice";
import EventPreviewReducer from "@/lib/state/EventPreviewSlice";
import LaneViewReducer from "@/lib/state/LaneViewSlice";
import PageLayoutReducer from "@/lib/state/PageLayoutSlice";

// One-time removal of older Redux snapshots. Previous releases could persist
// graphs containing Node objects indirectly, so retaining selected keys is not
// sufficient to prove that legacy credentials have been removed.
if (typeof window !== "undefined" && !localStorage.getItem("oscar_credentials_migrated_v1")) {
    localStorage.removeItem("persist:root");
    localStorage.setItem("oscar_credentials_migrated_v1", "true");
}

const rootReducer = combineReducers({
    oscarClientSlice: OSCARClientReducer,
    appState: AppReducer,
    oshSlice: OSHReducer,
    eventLogSlice: EventDataReducer,
    laneSlice: OSCARLaneReducer,
    eventPreview: EventPreviewReducer,
    laneView: LaneViewReducer,
    eventDetails: EventDetailsReducer,
    pageLayoutSlice: PageLayoutReducer,
});

type RootReducerState = ReturnType<typeof rootReducer>;

// Omit ephemeral real-time alarm state from localStorage persistence (REHYDRATE
// already resets these keys on boot, so serializing them on every live alarm
// tick only churned JSON.stringify / localStorage I/O during 24/7 operation).
export const eventLogEphemeralTransform = createTransform<IEventDataState, Partial<IEventDataState>, RootReducerState>(
    (inboundState) => {
        if (!inboundState || typeof inboundState !== "object") return inboundState;
        const {
            triggerAlarm: _t,
            activeLiveAlarms: _a,
            recentAlarmBannerEvents: _b,
            dashboardUnreadAlarmCount: _u,
            dashboardUnreadCountCapped: _c,
            dashboardAcknowledgeNonce: _n,
            dashboardUnreadOnly: _o,
            ...persisted
        } = inboundState;
        return persisted;
    },
    (outboundState) => outboundState as IEventDataState,
    {whitelist: ['eventLogSlice']},
);

const persistConfig: PersistConfig<RootReducerState> = {
    key: 'root',
    storage,
    whitelist: ['oscarClientSlice', 'eventPreview', 'laneView', 'eventLogSlice', "eventDetails", 'pageLayoutSlice'],
    transforms: [eventLogEphemeralTransform],
    version: 2,
};


const persistedReducer = persistReducer(persistConfig, rootReducer);


export const store = configureStore({
    reducer: persistedReducer,
    middleware: (getDefaultMiddleware) =>
        getDefaultMiddleware({
            serializableCheck: false
        //     serializableCheck: {
        //         ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER]
        //     }
        }),
});

export const persistor = persistStore(store);


//if you make changes to the slices call this function
// persistor.purge();

export type AppStore = typeof store
// // Infer the `RootState` and `AppDispatch` types from the store itself
export type RootState = ReturnType<typeof store.getState>
// // Inferred type: {posts: PostsState, comments: CommentsState, users: UsersState}
export type AppDispatch = typeof store.dispatch
