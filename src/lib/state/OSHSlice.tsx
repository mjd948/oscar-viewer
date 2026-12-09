/*
 * Copyright (c) 2024.  Botts Innovative Research, Inc.
 * All Rights Reserved
 */
'use client';


import {createSlice, PayloadAction} from "@reduxjs/toolkit";
import {enableMapSet} from "immer";
// @ts-ignore
import {RootState} from "../Store";
// @ts-ignore
import {INode} from "@/app/data/osh/Node";
import {Node} from "@/lib/data/osh/Node";
import {invalidateDiscoveryMetadataCache} from "@/lib/data/oscar/DiscoveryMetadataCache";

function nodeConnectionChanged(prev: INode | undefined, next: INode): boolean {
    if (!prev) return true;
    return (
        prev.address !== next.address
        || prev.port !== next.port
        || (prev.oshPathRoot ?? "") !== (next.oshPathRoot ?? "")
        || (prev.csAPIEndpoint ?? "") !== (next.csAPIEndpoint ?? "")
        || (prev.authenticationMode ?? "") !== (next.authenticationMode ?? "")
        || (prev.auth?.username ?? "") !== (next.auth?.username ?? "")
        || (prev.auth?.password ?? "") !== (next.auth?.password ?? "")
        || (prev.auth?.token ?? "") !== (next.auth?.token ?? "")
    );
}



enableMapSet();

export interface IOSHSlice {
    nodes: INode[],
    configNode: INode,
}


function loadNodesFromLocalStorage(): INode[] {
    if (typeof window === "undefined") return [];

    try {
        const stored = localStorage.getItem("osh_nodes");
        if (!stored) return [];

        const parsed = JSON.parse(stored);

        const nodes = parsed.map((n: any) => rehydrateNode(n));
        // Rewrite legacy entries immediately so previously saved credentials are removed.
        persistNodes(nodes);
        return nodes;
    } catch(e) {
        console.error("Failed to load nodes from local storage", e);
        return [];
    }
}

function loadConfigNodeFromStorage(): INode | null {
    if (typeof window === "undefined") return [];

    try {
        const stored = localStorage.getItem("osh_config_node");
        if (!stored) return null;

        const parsed = JSON.parse(stored);

        const node = rehydrateNode(parsed);
        persistConfigNode(node);
        return node;
    } catch(e) {
        console.error("Failed to load config node from local storage", e);
        return null;
    }
}


const initialState: IOSHSlice = {
    nodes: loadNodesFromLocalStorage(),
    configNode: loadConfigNodeFromStorage()
}

export function rehydrateNode(obj: any): Node {
    const parsedPort = Number(obj?.port);
    const normalizedPort = !Number.isFinite(parsedPort) || parsedPort <= 0 || parsedPort === 80
        ? 443
        : parsedPort;
    return new Node({
        ...obj,
        port: normalizedPort,
        // Authentication secrets are intentionally never restored from browser storage.
        auth: {username: "", password: "", token: ""}
    });
}

function serializeNode(node: INode) {
    return {
        id: node.id,
        name: node.name,
        address: node.address,
        port: node.port,
        oshPathRoot: node.oshPathRoot,
        csAPIEndpoint: node.csAPIEndpoint,
        bucketsEndpoint: node.bucketsEndpoint,
        authenticationMode: node.authenticationMode,
        isDefaultNode: node.isDefaultNode,
        customNameSet: Boolean(node.customNameSet),
        serverNodeUid: node.serverNodeUid,
        serverNodeName: node.serverNodeName,
        siteMapPath: node.siteMapPath,
        lowerLeftBound: node.lowerLeftBound,
        upperRightBound: node.upperRightBound,
    };
}

function persistNodes(nodes: INode[]) {
    localStorage.setItem("osh_nodes", JSON.stringify(nodes.map(serializeNode)));
}

function persistConfigNode(node: INode) {
    localStorage.setItem("osh_config_node", JSON.stringify(serializeNode(node)));
}
export const Slice = createSlice({
    name: 'OSHSlice',
    initialState,
    reducers: {
        addNode: (state, action: PayloadAction<INode>) => {
            state.nodes.push(action.payload);
            persistNodes(state.nodes);

        },
        setNodes: (state, action: PayloadAction<INode[]>) => {
            state.nodes = action.payload
            persistNodes(state.nodes);
            invalidateDiscoveryMetadataCache();
        },
        updateNode: (state, action: PayloadAction<INode>) => {
            let nodeIndex = state.nodes.findIndex((node: INode) => node.id === action.payload.id);
            if (nodeIndex === -1) {
                nodeIndex = state.nodes.findIndex(
                    (node: INode) => node.address === action.payload.address && node.port === action.payload.port,
                );
            }
            if (nodeIndex === -1) {
                nodeIndex = state.nodes.findIndex((node: INode) => node.name === action.payload.name);
            }

            if (nodeIndex !== -1) {
                const previousNode = state.nodes[nodeIndex];
                if (nodeConnectionChanged(previousNode, action.payload)) {
                    invalidateDiscoveryMetadataCache();
                }
                state.nodes[nodeIndex] = action.payload as Node;
                persistNodes(state.nodes);
                if (state.configNode && (
                    state.configNode.id === action.payload.id ||
                    (state.configNode.isDefaultNode && action.payload.isDefaultNode)
                )) {
                    state.configNode = action.payload as Node;
                    persistConfigNode(state.configNode);
                }
            }
        },
        removeNode: (state, action: PayloadAction<string>) => {
            const nodeIndex = state.nodes.findIndex((node: INode) => node.id === action.payload);
            if (nodeIndex !== -1) {
                state.nodes.splice(nodeIndex, 1);
                persistNodes(state.nodes);
                invalidateDiscoveryMetadataCache();
            }
        },
        changeConfigNode: (state, action: PayloadAction<INode>) => {
            state.configNode = action.payload;
            persistConfigNode(state.configNode);

        },
    },
})


export const {
    addNode,
    setNodes,
    updateNode,
    removeNode,
    changeConfigNode,
} = Slice.actions;

const EMPTY_NODES: INode[] = [];

export const selectNodes = (state: RootState) => state.oshSlice?.nodes ?? EMPTY_NODES;
export const selectDefaultNode = (state: RootState) => state.oshSlice?.nodes?.find((node: INode) => node.isDefaultNode);

export default Slice.reducer;
