/*
 * Copyright (c) 2024.  Botts Innovative Research, Inc.
 * All Rights Reserved
 */


import {LaneMapEntry} from "@/lib/data/oscar/LaneCollection";
import {resolveFetchCredentials} from "@/lib/data/osh/FetchCredentials";
import {
    installOshJsFetchAsJsonGuard,
    isServiceUnavailableStatusOrError,
    safeResolveApiBaseUrl,
} from "@/lib/data/osh/OshJsGuards";
import DataStreamFilter from "osh-js/source/core/consysapi/datastream/DataStreamFilter.js";
import DataStreams from "osh-js/source/core/consysapi/datastream/DataStreams.js";
import System from "osh-js/source/core/consysapi/system/System.js";
import Systems from "osh-js/source/core/consysapi/system/Systems.js";
import Observations from "osh-js/source/core/consysapi/observation/Observations.js"
import SystemFilter from "osh-js/source/core/consysapi/system/SystemFilter.js";
import ObservationFilter from "osh-js/source/core/consysapi/observation/ObservationFilter";
import ControlStreams from "osh-js/source/core/consysapi/controlstream/ControlStreams";
import { hashString } from "@/app/utils/Utils";
import {LatLngExpression} from "leaflet";
import ControlStreamFilter from "osh-js/source/core/consysapi/controlstream/ControlStreamFilter";
import DataStream from "osh-js/source/core/consysapi/datastream/DataStream.js";
import ControlStream from "osh-js/source/core/consysapi/controlstream/ControlStream";
import ConSysApi from "osh-js/source/core/datasource/consysapi/ConSysApi.datasource";
import MqttTopicConnector from "osh-js/source/core/connector/MqttTopicConnector.js";
import {Mode} from "osh-js/source/core/datasource/Mode";
import {
    buildOperationalViewCatalog,
    OperationalViewCatalog,
    systemMatchesOperationalView,
} from "@/lib/data/oscar/OperationalView";
import {
    invalidateDiscoveryMetadataCache,
    isAuthRejectionStatusOrError,
    type RawDiscoverySnapshot,
} from "@/lib/data/oscar/DiscoveryMetadataCache";
import {extractFederationServiceUser} from "@/lib/data/oscar/AuthSessionApi";

const LANE_SYSTEM_UID_PREFIX = "urn:osh:system:lane:";
const SML_COLLECTION_CHUNK_SIZE = 100;

installOshJsFetchAsJsonGuard();

/**
 * Creates a per-instance lazy stream connector wrapper for osh-js ConnectedSystemsApi
 * REST models. In pinned osh-js, ConnectedSystemsApi eagerly constructs a new
 * MqttTopicConnector (opening an unclosed BroadcastChannel + message listener) on
 * every deserialized System, DataStream, ControlStream, and Observation even when
 * only REST methods are used. Deferring MqttTopicConnector construction until a
 * streaming method is invoked eliminates listener/channel accumulation on 24/7
 * wallboards while preserving full streaming capability on demand.
 */
function createLazyStreamConnector(rawNetworkProperties: Record<string, any>) {
    let delegate: any = null;
    const wrapper: any = {
        onMessage: () => {},
        onChangeStatus: () => {},
        onReconnect: () => true,
        ensureDelegate() {
            if (!delegate) {
                delegate = new MqttTopicConnector(
                    rawNetworkProperties.mqttOpts?.bcId,
                    rawNetworkProperties,
                );
            }
            delegate.onMessage = wrapper.onMessage;
            delegate.onChangeStatus = wrapper.onChangeStatus;
            delegate.onReconnect = wrapper.onReconnect;
            return delegate;
        },
        connect() {
            return wrapper.ensureDelegate().connect();
        },
        doRequest(topic?: string, queryString?: string) {
            return wrapper.ensureDelegate().doRequest(topic, queryString);
        },
        publishRequest(topic?: string, payload?: any) {
            return wrapper.ensureDelegate().publishRequest(topic, payload);
        },
        disconnect() {
            if (delegate) delegate.disconnect();
        },
        fullDisconnect(removeInterval?: boolean) {
            if (delegate) delegate.fullDisconnect(removeInterval);
        },
        reconnect() {
            if (delegate) delegate.reconnect();
        },
        close() {
            if (delegate) delegate.close();
        },
        isConnected() {
            return delegate ? delegate.isConnected() : false;
        },
        checkStatus(status: any) {
            if (delegate) delegate.checkStatus(status);
        },
    };
    return wrapper;
}

export function withLazyStreamConnector(rawNetworkProperties: Record<string, any>): Record<string, any> {
    const networkProperties: Record<string, any> = {...rawNetworkProperties};
    Object.defineProperty(networkProperties, "connector", {
        enumerable: true,
        configurable: true,
        get: () => createLazyStreamConnector(rawNetworkProperties),
    });
    return networkProperties;
}

/**
 * Returns the terminal lane identifier used by subsystem UIDs.
 */
function getTerminalLaneId(laneUid: string): string | null {
    if (!laneUid.startsWith(LANE_SYSTEM_UID_PREFIX))
        return null;

    const lanePath = laneUid.substring(LANE_SYSTEM_UID_PREFIX.length)
        .split(":")
        .filter(Boolean);
    return lanePath.length > 0 ? lanePath[lanePath.length - 1] : null;
}
export type NodeAuthenticationMode = "session" | "basic" | "bearer";

export interface RealtimeObservationSource {
    subscribe(handler: (message: any) => void, eventTypes: string[]): void;
    connect(): Promise<void>;
    reset(): Promise<void>;
}

export interface INode {
    id: string,
    name: string,
    address: string,
    port: number,
    oshPathRoot: string,
    csAPIEndpoint: string,
    bucketsEndpoint: string,
    authenticationMode: NodeAuthenticationMode,
    auth: { username: string, password: string, token?: string },
    isDefaultNode: boolean
    customNameSet?: boolean;
    serverNodeUid?: string;
    serverNodeName?: string;
    laneAdjMap?: Map<string, string>,
    oscarServiceSystem: any;
    siteMapPath: string;
    lowerLeftBound: LatLngExpression;
    upperRightBound: LatLngExpression;

    getConnectedSystemsEndpoint(noProtocolPrefix: boolean): string,

    getBasicAuthHeader(): any,

    fetchSystems(): Promise<any[]>,

    fetchDataStreams(laneMap: Map<string, LaneMapEntry>): void,

    fetchLaneSystemsAndSubsystems(
        viewKey?: string | null,
        options?: {throwOnError?: boolean},
    ): Promise<Map<string, LaneMapEntry>>,

    hydrateLaneDiscoverySnapshot?(
        snapshot: RawDiscoverySnapshot,
        viewKey?: string | null,
    ): Map<string, LaneMapEntry>,

    extractLaneDiscoverySnapshot?(
        laneMap: Map<string, LaneMapEntry>,
    ): RawDiscoverySnapshot | null,

    fetchOperationalViewCatalog(
        forceRefresh?: boolean,
        existingSystems?: any[],
        options?: { includeRetired?: boolean },
    ): Promise<OperationalViewCatalog>,

    getLastDiscoveredSystems?(): any[] | null,

    invalidateOperationalViewCatalog(): void,

    fetchLaneControlStreams(laneMap: Map<string, LaneMapEntry>): Promise<any>,

    fetchNodeControlStreams(): Promise<typeof ControlStream[]>,

    fetchNodeDataStreams(): Promise<typeof DataStream[]>,

    fetchDataStreamWithObservedProperty(observedProperty: string): Promise<typeof DataStream>,

    createRealtimeObservationSource(stream: typeof DataStream): RealtimeObservationSource,

    checkForEndpoint(): Promise<boolean>

    getOscarServiceSystem(): typeof System

    fetchDataStream(system: typeof System): Promise<typeof DataStream[]>

    fetchObservationsWithFilter(observationFilter: typeof ObservationFilter): Promise<any[]>

    fetchLatestObservationWithFilter(observationFilter: typeof ObservationFilter): Promise<any[]>

    getDataStreamsApi(): typeof DataStreams

    getSystemsApi(): typeof Systems

    getControlStreamApi(): typeof ControlStreams

    getObservationsApi(): typeof Observations

    setSiteMapPath(path: string): void

    setUpperRightBox(latLong: LatLngExpression): void

    setLowerLeftBox(latLong: LatLngExpression): void
}

export interface NodeOptions {
    id?: string,
    name: string,
    address: string,
    port: number,
    oshPathRoot?: string,
    csAPIEndpoint?: string,
    bucketsEndpoint?: string,
    auth?: { username: string, password: string, token?: string } | null,
    authenticationMode?: NodeAuthenticationMode,
    isDefaultNode?: boolean,
    customNameSet?: boolean,
    serverNodeUid?: string,
    serverNodeName?: string,
    siteMapPath?: string,
    lowerLeftBound?: LatLngExpression,
    upperRightBound?: LatLngExpression,
    laneAdjMap?: Map<string, string>,
    oscarServiceSystem?: typeof System,
}

export class Node implements INode {
    id: string;
    name: string;
    address: string;
    port: number;
    oshPathRoot: string;
    csAPIEndpoint: string;
    bucketsEndpoint: string;
    authenticationMode: NodeAuthenticationMode;
    /** Runtime-only credentials. Persistence code must never serialize this field. */
    auth: { username: string, password: string, token?: string };
    isDefaultNode: boolean;
    customNameSet?: boolean;
    serverNodeUid?: string;
    serverNodeName?: string;
    laneAdjMap: Map<string, string> = new Map<string, string>();
    siteMapPath: string;
    lowerLeftBound: LatLngExpression;
    upperRightBound: LatLngExpression;

    dataStreamsApi: typeof DataStreams;
    systemsApi: typeof Systems;
    observationsApi: typeof Observations;
    oscarServiceSystem: typeof System;
    controlStreamApi: typeof ControlStreams;
    operationalViewCatalogPromise: Promise<OperationalViewCatalog> | null = null;
    operationalViewCatalogWithRetiredPromise: Promise<OperationalViewCatalog> | null = null;
    private rawNetworkProperties: Record<string, any>;
    private discoveredSystems: any[] | null = null;
    private discoveredActiveLaneUids: Set<string> | null = null;
    private operationalViewKeywordsBySystemId: Map<string, string[]> | null = null;

    constructor(options: NodeOptions) {
        this.id = options.id || ("node-" + hashString(options.address + "-" + options.port));
        this.name = options.name;
        this.address = options.address;
        this.port = options.port;
        this.oshPathRoot = options.oshPathRoot || '/sensorhub';
        this.csAPIEndpoint = options.csAPIEndpoint || '/api';
        this.bucketsEndpoint = options.bucketsEndpoint || '/buckets';
        this.authenticationMode = options.authenticationMode || "session";
        this.auth = options.auth ? {
            username: options.auth.username || "",
            password: options.auth.password || "",
            token: options.auth.token || "",
        } : {username: "", password: "", token: ""};
        this.isDefaultNode = options.isDefaultNode || false;
        this.customNameSet = Boolean(options.customNameSet);
        this.serverNodeUid = options.serverNodeUid;
        this.serverNodeName = options.serverNodeName;
        if (options.siteMapPath !== undefined) this.siteMapPath = options.siteMapPath;
        if (options.lowerLeftBound !== undefined) this.lowerLeftBound = options.lowerLeftBound;
        if (options.upperRightBound !== undefined) this.upperRightBound = options.upperRightBound;
        if (options.oscarServiceSystem !== undefined) this.oscarServiceSystem = options.oscarServiceSystem;


        let mqttOpts: any = {
            shared: true,
            prefix: this.csAPIEndpoint,
            endpointUrl: `${this.address}:${this.port}${this.oshPathRoot}`,
        }

        let connectorOpts: any = {};
        if (this.authenticationMode === "bearer" && this.auth.token && this.auth.token.trim().length > 0) {
            const trimmedToken = this.auth.token.trim();
            connectorOpts.Authorization = `Bearer ${trimmedToken}`;
            const fedUser = extractFederationServiceUser(trimmedToken);
            if (fedUser) {
                mqttOpts.username = fedUser;
                mqttOpts.password = trimmedToken;
            }
        } else if (this.authenticationMode === "basic" && this.hasRuntimeCredentials()) {
            mqttOpts.username = this.auth.username;
            mqttOpts.password = this.auth.password;
            connectorOpts.username = this.auth.username;
            connectorOpts.password = this.auth.password;
        }

        const rawNetworkProperties = {
            endpointUrl: `${this.address}:${this.port}${this.oshPathRoot}${this.csAPIEndpoint}`,
            tls: true,
            streamProtocol: "mqtt",
            mqttOpts: mqttOpts,
            connectorOpts,
        };
        this.rawNetworkProperties = rawNetworkProperties;
        const networkProperties = withLazyStreamConnector(rawNetworkProperties);

        this.dataStreamsApi = new DataStreams(networkProperties);
        this.systemsApi = new Systems(networkProperties);
        this.observationsApi = new Observations(networkProperties);
        this.controlStreamApi = new ControlStreams(networkProperties);
        this.oscarServiceSystem = options.oscarServiceSystem || null;

    }

    getOscarServiceSystem() {
        return this.oscarServiceSystem;
    }

    getControlStreamApi(): typeof ControlStreams {
        return this.controlStreamApi;
    }

    getObservationsApi(): typeof Observations {
        return this.observationsApi;
    }

    getSystemsApi(): typeof Systems {
        return this.systemsApi;
    }

    setSiteMapPath(path: string) {
        this.siteMapPath = path;
    }

    setLowerLeftBox(latLon: LatLngExpression) {
        this.lowerLeftBound = latLon;
    }

    setUpperRightBox(latLon: LatLngExpression) {
        this.upperRightBound = latLon;
    }

    getDataStreamsApi(): typeof DataStreams {
        return this.dataStreamsApi;
    }

    createRealtimeObservationSource(stream: typeof DataStream): RealtimeObservationSource {
        const mqttOpts: any = {
            shared: true,
            prefix: this.csAPIEndpoint,
            endpointUrl: `${this.address}:${this.port}${this.oshPathRoot}`,
        };
        if (this.authenticationMode === "bearer" && this.auth.token && this.auth.token.trim().length > 0) {
            const trimmedToken = this.auth.token.trim();
            const fedUser = extractFederationServiceUser(trimmedToken);
            if (fedUser) {
                mqttOpts.username = fedUser;
                mqttOpts.password = trimmedToken;
            }
        } else if (this.authenticationMode === "basic" && this.hasRuntimeCredentials()) {
            mqttOpts.username = this.auth.username;
            mqttOpts.password = this.auth.password;
        }
        return new ConSysApi(`disposition-codes-${this.id}-${stream.properties.id}`, {
            endpointUrl: stream.networkProperties.endpointUrl,
            resource: `/datastreams/${stream.properties.id}/observations`,
            tls: true,
            protocol: "mqtt",
            mode: Mode.REAL_TIME,
            responseFormat: "application/swe+json",
            mqttOpts,
        });
    }

    getConnectedSystemsEndpoint(noProtocolPrefix: boolean = false) {
        return noProtocolPrefix ? `${this.address}:${this.port}${this.oshPathRoot}${this.csAPIEndpoint}`
            : `https://${this.address}:${this.port}${this.oshPathRoot}${this.csAPIEndpoint}`;
    }

    getFileServerEndpoint(noProtocolPrefix: boolean = false) {
        return noProtocolPrefix ? `${this.address}:${this.port}${this.oshPathRoot}/buckets`
            : `https://${this.address}:${this.port}${this.oshPathRoot}/buckets`;
    }

    getDiagnosticsEndpoint(noProtocolPrefix: boolean = false) {
        return noProtocolPrefix ? `${this.address}:${this.port}${this.oshPathRoot}/oscar/diagnostics`
            : `https://${this.address}:${this.port}${this.oshPathRoot}/oscar/diagnostics`;
    }

    async fetchActiveLaneUids(): Promise<Set<string> | null> {
        if (!this.address) {
            return null;
        }
        try {
            const ep = `${this.getDiagnosticsEndpoint()}/active-lanes`;
            const headers = {
                ...this.getBasicAuthHeader(),
                Accept: 'application/json',
            };
            const response = await fetch(ep, {
                method: 'GET',
                mode: 'cors',
                credentials: resolveFetchCredentials(ep, headers),
                headers,
            });
            if (!response.ok) {
                return null;
            }
            const payload = await response.json();
            if (!payload || payload.available !== true || !Array.isArray(payload.activeLaneUids)) {
                return null;
            }
            return new Set(
                payload.activeLaneUids.filter(
                    (uid: unknown): uid is string => typeof uid === 'string' && uid.trim().length > 0,
                ),
            );
        } catch {
            // Pre-4.5.5 peers or mocked transports gracefully fall back to showing all lanes.
            return null;
        }
    }

    getBasicAuthHeader() {
        if (this.auth.token && this.auth.token.trim().length > 0) {
            return {"Authorization": `Bearer ${this.auth.token.trim()}`};
        }
        if (this.auth.username.length === 0 && this.auth.password.length === 0)
            return {};
        const encoded = btoa(`${this.auth.username}:${this.auth.password}`);
        return {"Authorization": `Basic ${encoded}`};
    }

    hasRuntimeCredentials() {
        return this.auth.username.length > 0 || this.auth.password.length > 0 || Boolean(this.auth.token && this.auth.token.trim().length > 0);
    }

    clearRuntimeCredentials() {
        this.auth = {username: "", password: "", token: ""};
    }

    async checkForEndpoint() {
        let ep: string = `${this.getConnectedSystemsEndpoint()}`;
        const headers = {
            ...this.getBasicAuthHeader(),
            'Content-Type': 'application/sml+json'
        };

        const response = await fetch(ep, {
            method: 'GET',
            mode: 'cors',
            credentials: resolveFetchCredentials(ep, headers),
            headers
        });

        if (response.ok) {
            return true;
        } else {
            console.warn("Error checking for API endpoint: ", response);
            return false;
        }
    }

    async fetchLaneSystemsAndSubsystems(
        viewKey: string | null = null,
        options?: {throwOnError?: boolean},
    ): Promise<Map<string, LaneMapEntry>> {
        let systems: any[] | undefined;
        let activeLaneUids: Set<string> | null = null;
        try {
            const activePromise = this.fetchActiveLaneUids();
            systems = await this.fetchSystems();
            activeLaneUids = await activePromise;
        } catch (error) {
            if (isAuthRejectionStatusOrError(error)) {
                invalidateDiscoveryMetadataCache({nodeEndpoint: this.getConnectedSystemsEndpoint(false)});
            }
            if (options?.throwOnError) {
                throw error;
            }
            this.discoveredSystems = null;
            this.discoveredActiveLaneUids = null;
            this.operationalViewKeywordsBySystemId = null;
            this.operationalViewCatalogPromise = null;
            console.warn("Node is not reachable, check endpoint properties", error);
            return new Map<string, LaneMapEntry>();
        }

        this.operationalViewCatalogPromise = null;
        this.operationalViewKeywordsBySystemId = null;

        if (!systems || systems.length == 0) {
            this.discoveredSystems = [];
            this.discoveredActiveLaneUids = activeLaneUids;
            return new Map<string, LaneMapEntry>();
        }

        this.discoveredSystems = systems;
        this.discoveredActiveLaneUids = activeLaneUids;

        // The systems collection is GeoJSON and does not include SensorML
        // keywords. Load the full lane descriptions only when a scoped view
        // needs those keywords, then attach them to the existing system shape
        // used by the rest of lane discovery.
        if (viewKey !== null) {
            const laneSystems = systems.filter((system) =>
                system?.properties?.properties?.uid?.startsWith(LANE_SYSTEM_UID_PREFIX));
            await this.loadOperationalViewKeywordsBounded(laneSystems);
        }

        return this.buildLaneMapFromSystems(systems, viewKey, activeLaneUids);
    }

    /**
     * Hydrates a `LaneMapEntry` map directly from cached raw ConSys JSON arrays
     * (`/systems`, `/datastreams`, `/controlstreams`), instantiating fresh `osh-js`
     * `System`, `DataStream`, and `ControlStream` objects with lazy stream connectors.
     */
    hydrateLaneDiscoverySnapshot(
        snapshot: RawDiscoverySnapshot,
        viewKey: string | null = null,
    ): Map<string, LaneMapEntry> {
        const systems = (snapshot.systems ?? [])
            .filter((raw) => raw && typeof raw === "object")
            .map((raw) => new System(raw, withLazyStreamConnector(this.rawNetworkProperties)));

        this.operationalViewCatalogPromise = null;
        this.operationalViewKeywordsBySystemId = null;

        if (systems.length === 0) {
            this.discoveredSystems = [];
            this.discoveredActiveLaneUids = null;
            return new Map<string, LaneMapEntry>();
        }

        const cachedActiveUids = Array.isArray(snapshot.activeLaneUids)
            ? new Set(snapshot.activeLaneUids.filter((u): u is string => typeof u === "string" && u.trim().length > 0))
            : null;
        this.discoveredSystems = systems;
        this.discoveredActiveLaneUids = cachedActiveUids;

        if (viewKey !== null) {
            const keywordCache = new Map<string, string[]>();
            for (const system of systems) {
                const uid = system?.properties?.properties?.uid;
                const sysId = system?.properties?.id;
                const rawKeywords = system?.properties?.properties?.keywords;
                if (
                    typeof uid === "string"
                    && uid.startsWith(LANE_SYSTEM_UID_PREFIX)
                    && typeof sysId === "string"
                    && sysId.length > 0
                    && Array.isArray(rawKeywords)
                ) {
                    keywordCache.set(
                        sysId,
                        rawKeywords.filter((kw: unknown): kw is string => typeof kw === "string"),
                    );
                }
            }
            if (keywordCache.size > 0) {
                this.operationalViewKeywordsBySystemId = keywordCache;
            }
        }

        const laneMap = this.buildLaneMapFromSystems(systems, viewKey, cachedActiveUids);
        if (laneMap.size === 0) {
            return laneMap;
        }

        const laneBySystemId = this.buildLaneBySystemIdIndex(laneMap);
        const dataStreams = (snapshot.datastreams ?? [])
            .filter((raw) => raw && typeof raw === "object")
            .map((raw) => new DataStream(raw, withLazyStreamConnector(this.rawNetworkProperties)));
        this.assignDataStreamsToLanes(laneBySystemId, dataStreams);

        const controlStreams = (snapshot.controlStreams ?? [])
            .filter((raw) => raw && typeof raw === "object")
            .map((raw) => new ControlStream(raw, withLazyStreamConnector(this.rawNetworkProperties)));
        this.assignControlStreamsToLanes(laneBySystemId, controlStreams);

        return laneMap;
    }

    /**
     * Extracts serializable raw ConSys JSON arrays from the latest live discovery
     * for short-TTL `sessionStorage` SWR caching. Returns null when discovery did
     * not populate real raw `System` objects (e.g. stubbed unit tests).
     */
    extractLaneDiscoverySnapshot(laneMap: Map<string, LaneMapEntry>): RawDiscoverySnapshot | null {
        if (!this.discoveredSystems || this.discoveredSystems.length === 0) {
            return null;
        }

        const systems: any[] = [];
        for (const system of this.discoveredSystems) {
            if (system?.properties && typeof system.properties === "object") {
                systems.push(system.properties);
            }
        }
        if (systems.length === 0) {
            return null;
        }

        const datastreamById = new Map<string, any>();
        const anonDatastreams: any[] = [];
        const controlStreamById = new Map<string, any>();
        const anonControlStreams: any[] = [];

        for (const laneEntry of laneMap.values()) {
            if (laneEntry.parentNode?.id !== this.id) continue;
            for (const ds of laneEntry.datastreams ?? []) {
                const raw = (ds as any)?.properties;
                if (!raw || typeof raw !== "object") continue;
                const id = typeof raw.id === "string" && raw.id.length > 0 ? raw.id : null;
                if (id) datastreamById.set(id, raw);
                else anonDatastreams.push(raw);
            }
            for (const cs of laneEntry.controlStreams ?? []) {
                const raw = (cs as any)?.properties;
                if (!raw || typeof raw !== "object") continue;
                const id = typeof raw.id === "string" && raw.id.length > 0 ? raw.id : null;
                if (id) controlStreamById.set(id, raw);
                else anonControlStreams.push(raw);
            }
        }

        return {
            systems,
            datastreams: [...datastreamById.values(), ...anonDatastreams],
            controlStreams: [...controlStreamById.values(), ...anonControlStreams],
            activeLaneUids: this.discoveredActiveLaneUids ? [...this.discoveredActiveLaneUids] : null,
        };
    }

    private buildLaneMapFromSystems(
        systems: any[],
        viewKey: string | null,
        activeLaneUids: Set<string> | null = null,
    ): Map<string, LaneMapEntry> {
        systems.sort((a, b) => {
            const aIsLane = a.properties.properties?.uid.startsWith(LANE_SYSTEM_UID_PREFIX) ? 0 : 1;
            const bIsLane = b.properties.properties?.uid.startsWith(LANE_SYSTEM_UID_PREFIX) ? 0 : 1;
            return aIsLane - bIsLane;
        });

        let laneMap = new Map<string, LaneMapEntry>();

        // filter into lanes
        for (let system of systems) {
            if (system.properties.properties?.uid.startsWith(LANE_SYSTEM_UID_PREFIX)) {
                if (!systemMatchesOperationalView(system, viewKey))
                    continue;

                let laneName = system.properties.properties.name;

                if (laneMap.has(laneName)) {
                    laneMap.get(laneName).addSystem(system);
                    laneMap.get(laneName).setLaneSystem(system);
                } else {
                    let tLaneEntry = new LaneMapEntry(this);
                    tLaneEntry.setLaneName(laneName);
                    laneMap.set(laneName, tLaneEntry);
                    let entry = laneMap.get(laneName);
                    entry.addSystem(system);
                    entry.setLaneSystem(system);
                }

            } else if (system.properties.properties.uid.includes("urn:ornl:oscar:system:")) {
                const candidateValidStart = String(system.properties?.properties?.validTime?.[0] || "");
                const existingValidStart = String((this.oscarServiceSystem as any)?.properties?.properties?.validTime?.[0] || "");
                if (!this.oscarServiceSystem || candidateValidStart >= existingValidStart) {
                    this.oscarServiceSystem = system;
                    const serverUid = String(system.properties?.properties?.uid || "").trim();
                    const rawServerName = String(system.properties?.properties?.name || "").trim();
                    if (serverUid) {
                        this.serverNodeUid = serverUid;
                    }
                    this.serverNodeName = (rawServerName && rawServerName !== "OSCAR System")
                        ? rawServerName
                        : undefined;
                }
            } else {
                const uid = system.properties.properties.uid;
                const uidParts = uid.split(":");

                for (let [, entry] of laneMap) {
                    const laneUid = entry.laneSystem?.properties?.properties?.uid;
                    if (!laneUid) continue;

                    const laneSuffix = getTerminalLaneId(laneUid);
                    if (!laneSuffix) continue;

                    const isStandardSubsystem =
                        uidParts[uidParts.length - 1] === laneSuffix;

                    let isFFmpegSubsystem = false;

                    const ffmpegIdx = uidParts.indexOf("ffmpeg");
                    if (ffmpegIdx >= 0) {
                        const subLaneIdx = uidParts.indexOf("lane", ffmpegIdx);
                        const n = uidParts[uidParts.length - 1];
                        const subsystemLaneSuffix = uidParts[uidParts.length - 2];
                        const hasCorrectSuffix = subsystemLaneSuffix === laneSuffix;
                        const isInteger = /^\d+$/.test(n);

                        isFFmpegSubsystem =
                            subLaneIdx > ffmpegIdx &&
                            uidParts.length - subLaneIdx >= 3 &&
                            hasCorrectSuffix &&
                            isInteger;

                        if (isFFmpegSubsystem) {
                            entry.addSystem(system);
                            break;
                        }
                    } else if(isStandardSubsystem) {
                         entry.addSystem(system);
                         break;
                    }
                }
            }
        }

        if (activeLaneUids !== null) {
            for (const entry of laneMap.values()) {
                const laneSystems = (entry.systems ?? []).filter(
                    (s: any) =>
                        typeof s?.properties?.properties?.uid === "string"
                        && s.properties.properties.uid.startsWith(LANE_SYSTEM_UID_PREFIX),
                );
                const activeLaneSys = laneSystems.find((s: any) =>
                    activeLaneUids.has(s.properties.properties.uid),
                );
                if (activeLaneSys) {
                    entry.setLaneSystem(activeLaneSys);
                    entry.setIsRetired(false);
                } else {
                    entry.setIsRetired(true);
                }
            }
        }

        return laneMap;
    }

    private buildLaneBySystemIdIndex(laneMap: Map<string, LaneMapEntry>): Map<string, LaneMapEntry> {
        const laneBySystemId = new Map<string, LaneMapEntry>();
        for (const [, laneEntry] of laneMap) {
            if (laneEntry.parentNode.id != this.id) continue;
            for (const system of laneEntry.systems) {
                const sysId = (system as any)?.properties?.id;
                if (typeof sysId === "string" && sysId.length > 0) {
                    laneBySystemId.set(sysId, laneEntry);
                }
            }
        }
        return laneBySystemId;
    }

    private assignDataStreamsToLanes(
        laneBySystemId: Map<string, LaneMapEntry>,
        allDataStreams: any[],
    ): void {
        for (const dataStream of allDataStreams) {
            const laneEntry = laneBySystemId.get(dataStream.properties?.["system@id"]);
            if (laneEntry != null) {
                laneEntry.addDataStream(dataStream);

                const systemLinkUid = dataStream.properties?.["system@link"]?.uid;
                if (systemLinkUid && systemLinkUid.includes("rsi:rs350")) {
                    laneEntry.setIsRS350Backpack(true);
                }
            }
        }
    }

    private assignControlStreamsToLanes(
        laneBySystemId: Map<string, LaneMapEntry>,
        allControlStreams: any[],
    ): void {
        for (const controlStream of allControlStreams) {
            const laneEntry = laneBySystemId.get(controlStream.properties?.["system@id"]);
            if (laneEntry != null) {
                laneEntry.addControlStream(controlStream);
            }
        }
    }

    getLastDiscoveredSystems(): any[] | null {
        return this.discoveredSystems ?? null;
    }

    adoptDiscoveryCacheFrom(source: Node): void {
        this.discoveredSystems = source.discoveredSystems ?? null;
        this.discoveredActiveLaneUids = source.discoveredActiveLaneUids
            ? new Set(source.discoveredActiveLaneUids)
            : null;
        this.operationalViewKeywordsBySystemId = source.operationalViewKeywordsBySystemId
            ? new Map(source.operationalViewKeywordsBySystemId)
            : null;
        this.operationalViewCatalogPromise = source.operationalViewCatalogPromise ?? null;
        this.operationalViewCatalogWithRetiredPromise = source.operationalViewCatalogWithRetiredPromise ?? null;
    }

    invalidateOperationalViewCatalog(): void {
        this.operationalViewCatalogPromise = null;
        this.operationalViewCatalogWithRetiredPromise = null;
        this.discoveredSystems = null;
        this.discoveredActiveLaneUids = null;
        this.operationalViewKeywordsBySystemId = null;
        invalidateDiscoveryMetadataCache({nodeEndpoint: this.getConnectedSystemsEndpoint(false)});
    }

    async fetchOperationalViewCatalog(
        forceRefresh = false,
        existingSystems?: any[],
        options?: { includeRetired?: boolean },
    ): Promise<OperationalViewCatalog> {
        const includeRetired = Boolean(options?.includeRetired);
        if (forceRefresh) {
            this.operationalViewCatalogPromise = null;
            this.operationalViewCatalogWithRetiredPromise = null;
            if (!existingSystems) {
                this.discoveredSystems = null;
                this.operationalViewKeywordsBySystemId = null;
            } else if (existingSystems !== this.discoveredSystems) {
                this.discoveredSystems = existingSystems;
                this.operationalViewKeywordsBySystemId = null;
            }
        } else if (existingSystems && existingSystems !== this.discoveredSystems) {
            this.discoveredSystems = existingSystems;
            this.operationalViewKeywordsBySystemId = null;
            this.operationalViewCatalogPromise = null;
            this.operationalViewCatalogWithRetiredPromise = null;
        }

        const cachedPromise = includeRetired
            ? this.operationalViewCatalogWithRetiredPromise
            : this.operationalViewCatalogPromise;
        if (cachedPromise)
            return cachedPromise;

        const nextPromise = (async () => {
            const systems = existingSystems ?? this.discoveredSystems ?? await this.fetchSystems();
            if (!systems || systems.length === 0)
                return buildOperationalViewCatalog([]);

            this.discoveredSystems = systems;
            let activeLaneUids: Set<string> | null = null;
            if (!includeRetired) {
                activeLaneUids = this.discoveredActiveLaneUids ?? null;
                if (forceRefresh || activeLaneUids === null) {
                    const fetchedActive = await this.fetchActiveLaneUids();
                    if (fetchedActive !== null) {
                        activeLaneUids = fetchedActive;
                        this.discoveredActiveLaneUids = fetchedActive;
                    }
                }
            }
            const laneSystems = systems.filter((system) => {
                const uid = system?.properties?.properties?.uid;
                if (!uid?.startsWith(LANE_SYSTEM_UID_PREFIX)) return false;
                return includeRetired || activeLaneUids === null || activeLaneUids.has(uid);
            });
            await this.loadOperationalViewKeywordsBounded(laneSystems);
            return buildOperationalViewCatalog(laneSystems);
        })();

        if (includeRetired) {
            this.operationalViewCatalogWithRetiredPromise = nextPromise;
        } else {
            this.operationalViewCatalogPromise = nextPromise;
        }

        try {
            return await nextPromise;
        } catch (error) {
            // Permit a later retry after a transient discovery failure.
            if (includeRetired) {
                this.operationalViewCatalogWithRetiredPromise = null;
            } else {
                this.operationalViewCatalogPromise = null;
            }
            throw error;
        }
    }

    private async loadOperationalViewKeywordsBounded(laneSystems: any[], concurrency = 8): Promise<void> {
        if (laneSystems.length === 0) return;

        const keywordCache = this.operationalViewKeywordsBySystemId ?? new Map<string, string[]>();
        this.operationalViewKeywordsBySystemId = keywordCache;

        const pendingSystems: any[] = [];
        for (const system of laneSystems) {
            const systemProperties = system?.properties?.properties;
            if (!systemProperties) {
                console.warn("Cannot load operational-view metadata for a malformed lane system");
                continue;
            }

            // Clear any collection-level GeoJSON value before applying authoritative
            // SensorML keywords so a failed lookup cannot accidentally retain a stale scope.
            systemProperties.keywords = [];

            const systemId = system?.properties?.id;
            if (!systemId) {
                console.warn("Cannot load operational-view metadata for a lane without a system ID");
                continue;
            }

            const cached = keywordCache.get(systemId);
            if (cached !== undefined) {
                systemProperties.keywords = [...cached];
            } else {
                pendingSystems.push(system);
            }
        }

        if (pendingSystems.length === 0) return;

        const fallbackSystems = await this.loadOperationalViewKeywordsFromCollection(pendingSystems, keywordCache);
        if (fallbackSystems.length === 0) return;

        let nextIndex = 0;
        const workerCount = Math.max(1, Math.min(concurrency, fallbackSystems.length));
        await Promise.all(Array.from({length: workerCount}, async () => {
            while (nextIndex < fallbackSystems.length) {
                const current = fallbackSystems[nextIndex++];
                await this.loadOperationalViewKeywords(current, keywordCache);
            }
        }));
    }

    /**
     * Fetches SensorML JSON descriptions for lane systems in batched collection requests
     * (`GET /systems?f=application/sml+json&id=...&validTime=latest`), collapsing N per-lane
     * lookups into 1 request per 100 lanes. Returns any lane systems that were not authoritatively
     * resolved so the caller can fall back to bounded per-ID `getSystemById` lookups.
     */
    private async loadOperationalViewKeywordsFromCollection(
        laneSystems: any[],
        keywordCache: Map<string, string[]>,
    ): Promise<any[]> {
        if (typeof fetch !== "function") {
            return laneSystems;
        }

        const baseUrl = safeResolveApiBaseUrl(this.systemsApi);
        if (!baseUrl) {
            return laneSystems;
        }

        const headers: Record<string, string> = {
            ...(typeof this.systemsApi?.getHeaders === "function" ? (this.systemsApi.getHeaders() ?? {}) : {}),
            Accept: "application/sml+json, application/json",
        };

        const unresolved: any[] = [];
        for (let offset = 0; offset < laneSystems.length; offset += SML_COLLECTION_CHUNK_SIZE) {
            const chunk = laneSystems.slice(offset, offset + SML_COLLECTION_CHUNK_SIZE);
            const byId = new Map<string, any>();
            const byUid = new Map<string, any>();
            const chunkIds: string[] = [];

            for (const system of chunk) {
                const systemId = system?.properties?.id;
                const uid = system?.properties?.properties?.uid;
                if (typeof systemId === "string" && systemId.length > 0) {
                    byId.set(systemId, system);
                    chunkIds.push(systemId);
                }
                if (typeof uid === "string" && uid.length > 0) {
                    byUid.set(uid, system);
                }
            }

            if (chunkIds.length === 0) continue;

            try {
                const encodedIds = chunkIds.map((id) => encodeURIComponent(id)).join(",");
                const limit = Math.max(chunkIds.length, SML_COLLECTION_CHUNK_SIZE);
                const url = `${baseUrl}/systems?f=application%2Fsml%2Bjson&id=${encodedIds}&validTime=latest&limit=${limit}`;
                const response = await fetch(url, {
                    method: "GET",
                    credentials: resolveFetchCredentials(url, headers),
                    headers,
                });
                if (isServiceUnavailableStatusOrError(response.status)) {
                    // Server is shutting down / restarting (e.g. Academy End Session or maintenance
                    // transition). Fail closed with empty keywords without fanning out per-lane
                    // getSystemById fallback requests against an unavailable backend.
                    return [];
                }
                if (!response.ok) {
                    unresolved.push(...chunk);
                    continue;
                }

                const payload = await response.json();
                const items = Array.isArray(payload?.items) ? payload.items : null;
                if (!items || items.some((item: any) => item?.type === "Feature")) {
                    // Reject non-collection or GeoJSON responses so we fail closed / fall back to per-ID SML.
                    unresolved.push(...chunk);
                    continue;
                }

                const matchedIds = new Set<string>();
                for (const item of items) {
                    const itemId = typeof item?.id === "string" ? item.id : undefined;
                    const itemUid = typeof item?.uniqueId === "string" ? item.uniqueId : undefined;
                    const targetSystem = (itemId ? byId.get(itemId) : undefined)
                        ?? (itemUid ? byUid.get(itemUid) : undefined);
                    if (!targetSystem) continue;

                    const targetId = targetSystem.properties?.id;
                    const targetProps = targetSystem.properties?.properties;
                    if (!targetId || !targetProps) continue;

                    const keywords = Array.isArray(item?.keywords)
                        ? item.keywords.filter((kw: unknown): kw is string => typeof kw === "string")
                        : [];
                    targetProps.keywords = [...keywords];
                    keywordCache.set(targetId, [...keywords]);
                    matchedIds.add(targetId);
                }

                for (const system of chunk) {
                    const systemId = system?.properties?.id;
                    if (!systemId || !matchedIds.has(systemId)) {
                        unresolved.push(system);
                    }
                }
            } catch (error) {
                console.warn("Batched SensorML collection lookup failed; falling back to per-lane metadata", error);
                unresolved.push(...chunk);
            }
        }

        return unresolved;
    }

    private async loadOperationalViewKeywords(
        system: any,
        keywordCache?: Map<string, string[]>,
    ): Promise<void> {
        const systemProperties = system?.properties?.properties;
        if (!systemProperties) {
            console.warn("Cannot load operational-view metadata for a malformed lane system");
            return;
        }

        // Clear any collection-level value before the authoritative SensorML
        // request so a failed lookup cannot accidentally retain a stale scope.
        systemProperties.keywords = [];

        const systemId = system?.properties?.id;
        if (!systemId) {
            console.warn("Cannot load operational-view metadata for a lane without a system ID");
            return;
        }

        if (!this.systemsApi || typeof this.systemsApi.getSystemById !== "function") {
            return;
        }

        try {
            const description = await this.systemsApi.getSystemById(
                systemId,
                new SystemFilter({format: "application/sml+json"}),
            );
            const rawKeywords = description?.properties?.keywords;
            const keywords = Array.isArray(rawKeywords)
                ? rawKeywords.filter((kw: unknown): kw is string => typeof kw === "string")
                : [];

            systemProperties.keywords = [...keywords];
            keywordCache?.set(systemId, [...keywords]);
        } catch (error) {
            // Fail closed: a lane whose assignment cannot be verified must not
            // leak into a scoped operational view.
            if (!isServiceUnavailableStatusOrError(error)) {
                console.warn(`Unable to load operational-view metadata for system ${systemId}`, error);
            }
        }
    }

    async fetchSystems(): Promise<any[]> {
        let systemsApi = this.getSystemsApi();

        let searchedSystems = await systemsApi.searchSystems(new SystemFilter({ searchMembers: true, validTime: "latest" }), 500);
        let availableSystems = [];

        while (searchedSystems.hasNext()) {
            let systems = await searchedSystems.nextPage();
            availableSystems.push(...systems);
        }

        if (availableSystems.length > 0) {
            return availableSystems;
        } else {
            console.warn("No systems found, check endpoint properties for: ", this.address);
        }
    }

    async fetchObservations(): Promise<any[]> {
        let observationsApi = this.getObservationsApi();

        let searchedObservations = await observationsApi.searchObservations(new ObservationFilter(), 100);
        let availableObservations = [];

        while (searchedObservations.hasNext()) {
            let systems = await searchedObservations.nextPage();
            availableObservations.push(...systems);
        }

        if (availableObservations.length > 0) {
            return availableObservations;
        } else {
            console.warn("No observations found, check endpoint properties for: ", this.address);
        }
    }

    async fetchLatestObservationWithFilter(observationFilter: typeof ObservationFilter) {
        let observationsApi = this.getObservationsApi();

        let searchedObservations = await observationsApi.searchObservations(observationFilter, 1);

        let obsResult = await searchedObservations.nextPage();
        return obsResult;
    }

    async fetchObservationsWithFilter(observationFilter: typeof ObservationFilter): Promise<any[]> {
        let observationsApi = this.getObservationsApi();

        let searchedObservations = await observationsApi.searchObservations(observationFilter, 100);
        let availableObservations = [];

        while (searchedObservations.hasNext()) {
            let systems = await searchedObservations.nextPage();
            availableObservations.push(...systems);
        }

        if (availableObservations.length > 0) {
            return availableObservations;
        } else {
            console.warn("No observations found, check endpoint properties for: ", this.address);
        }
    }

    async fetchDataStreams(laneMap: Map<string, LaneMapEntry>) {
        const laneIds: string[] = [];
        for (const [, laneEntry] of laneMap) {
            if (laneEntry.parentNode.id != this.id) continue;
            laneIds.push(laneEntry.laneSystem.properties.id);
        }
        const laneBySystemId = this.buildLaneBySystemIdIndex(laneMap);

        const allDataStreams = [];
        try {
            const dataStreamCollection = await this.getDataStreamsApi()
                .searchDataStreams(
                    new DataStreamFilter({
                        system: laneIds.join(","),
                        validTime: "latest"
                    }), 2500);

            while (dataStreamCollection.hasNext()) {
                const dataStreams = await dataStreamCollection.nextPage();
                allDataStreams.push(...dataStreams);
            }
        } catch (error) {
            if (isAuthRejectionStatusOrError(error)) {
                invalidateDiscoveryMetadataCache({nodeEndpoint: this.getConnectedSystemsEndpoint(false)});
            }
            throw error;
        }

        this.assignDataStreamsToLanes(laneBySystemId, allDataStreams);
    }

    async fetchDataStream(system: typeof System) {
        let allDatastreams = [];
        const datastreams = await system.searchDataStreams(new DataStreamFilter({ validTime: "latest" }), 100);
        while (datastreams.hasNext()) {
            const datastreamResults = await datastreams.nextPage();
            allDatastreams.push(...datastreamResults);
        }
        return allDatastreams;
    }

    async fetchLaneControlStreams(laneMap: Map<string, LaneMapEntry>) {
        const laneIds: string[] = [];
        for (const [, laneEntry] of laneMap) {
            if (laneEntry.parentNode.id != this.id) continue;
            laneIds.push(laneEntry.laneSystem.properties.id);
        }
        const laneBySystemId = this.buildLaneBySystemIdIndex(laneMap);

        const allControlStreams = [];
        try {
            const controlStreamCollection = await this.getControlStreamApi()
                .searchControlStreams(
                    new ControlStreamFilter({
                        system: laneIds.join(","),
                        validTime: "latest"
                    }), 1000);

            while (controlStreamCollection.hasNext()) {
                const controlStreams = await controlStreamCollection.nextPage();
                allControlStreams.push(...controlStreams);
            }
        } catch (error) {
            if (isAuthRejectionStatusOrError(error)) {
                invalidateDiscoveryMetadataCache({nodeEndpoint: this.getConnectedSystemsEndpoint(false)});
            }
            throw error;
        }

        this.assignControlStreamsToLanes(laneBySystemId, allControlStreams);
    }

    async fetchNodeControlStreams(): Promise<any[]>{
        let availableControlStreams = [];
        const controlStreamCollection = await this.getControlStreamApi().searchControlStreams(new ControlStreamFilter({ validTime: "latest" }), 100);
        while (controlStreamCollection.hasNext()) {
            let controlStreamResults = await controlStreamCollection.nextPage();
            availableControlStreams.push(...controlStreamResults);
        }

        if(availableControlStreams.length > 0)
            return availableControlStreams;
        else
            console.warn("No control streams found for : ", this.address);
    }

    async fetchNodeDataStreams(): Promise<any[]>{
        let availableDataStreams = [];
        const dataStreamCollection = await this.getDataStreamsApi().searchDataStreams(new DataStreamFilter({ validTime: "latest" }), 100);
        while (dataStreamCollection.hasNext()) {
            let dataStreamResults = await dataStreamCollection.nextPage();
            availableDataStreams.push(...dataStreamResults);
        }

        if(availableDataStreams.length > 0)
            return availableDataStreams;
        else
            console.warn("No data streams found for : ", this.address);
    }

    async fetchDataStreamWithObservedProperty(observedProperty: string): Promise<typeof DataStream>{
        const dataStreamCollection = await this.getDataStreamsApi().searchDataStreams(new DataStreamFilter({ validTime: "latest", observedProperty: observedProperty }), 1);
        let dataStreamResults = await dataStreamCollection.nextPage();

        if(dataStreamResults)
            return dataStreamResults[0];
        else
            console.warn("No data streams found for : {} and {}", this.address , observedProperty);
    }
}
