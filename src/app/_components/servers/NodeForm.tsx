/*
 * Copyright (c) 2024.  Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import {
    Alert,
    Box,
    Button,
    Card,
    Container,
    FormControl,
    InputLabel,
    MenuItem,
    Select,
    SelectChangeEvent,
    Snackbar,
    SnackbarCloseReason,
    Stack,
    TextField,
    Typography
} from "@mui/material";
import VpnKeyRoundedIcon from "@mui/icons-material/VpnKeyRounded";
import {resolveFetchCredentials} from "@/lib/data/osh/FetchCredentials";
import React, {useEffect, useState} from "react";
import {addNode, selectNodes, updateNode} from "@/lib/state/OSHSlice";
import {invalidateDiscoveryMetadataCache} from "@/lib/data/oscar/DiscoveryMetadataCache";
import {INode, Node, NodeAuthenticationMode, NodeOptions} from "@/lib/data/osh/Node";
import {useAppDispatch} from "@/lib/state/Hooks";
import {useSelector} from "react-redux";
import {useLanguage} from "@/app/contexts/LanguageContext";

export function normalizeNodeAddressInput(
    rawAddress: string,
    currentPort: number,
): { address: string; port: number; } {
    const trimmed = (rawAddress || "").trim();
    if (!trimmed) {
        return { address: "", port: currentPort };
    }
    if (/^https?:\/\//i.test(trimmed)) {
        try {
            const parsed = new URL(trimmed);
            if (parsed.hostname) {
                const isHttpScheme = parsed.protocol.toLowerCase() === "http:";
                const authority = trimmed.replace(/^https?:\/\//i, "").split(/[/?#]/)[0] || "";
                const hostAndPort = authority.includes("@")
                    ? authority.slice(authority.lastIndexOf("@") + 1)
                    : authority;
                const rawPortMatch = hostAndPort.match(/(?:^\[[^\]]+\]|^[^:]+):(\d+)$/);
                const explicitPort = parsed.port
                    ? Number.parseInt(parsed.port, 10)
                    : (rawPortMatch ? Number.parseInt(rawPortMatch[1], 10) : 0);
                const nextPort = explicitPort > 0
                    ? (isHttpScheme && explicitPort === 80 ? 443 : explicitPort)
                    : (currentPort === 8282 || currentPort === 80 ? 443 : currentPort);
                return {
                    address: parsed.hostname,
                    port: nextPort,
                };
            }
        } catch {
            // Fall through to lightweight stripping when URL is still incomplete
        }
    }
    const withoutScheme = trimmed.replace(/^https?:\/\//i, "");
    const hostPort = withoutScheme.split("/")[0] || "";
    return {
        address: hostPort.trim(),
        port: currentPort,
    };
}


export default function NodeForm({isEditNode, modeChangeCallback, editNode}: {
    isEditNode: boolean,
    modeChangeCallback?: (editMode: boolean, editNode: INode | null) => void
    editNode?: INode
}) {

    const [openSnack, setOpenSnack] = useState(false);
    const [nodeSnackMsg, setNodeSnackMsg] = useState("");
    const [colorStatus, setColorStatus] = useState("");
    const [showSecret, setShowSecret] = useState(false);

    const dispatch = useAppDispatch();
    const nodes = useSelector(selectNodes);
    const { t } = useLanguage();

    const newNodeOpts: NodeOptions = {
        name: "",
        address: "localhost",
        port: 443,
        oshPathRoot: "/sensorhub",
        csAPIEndpoint: "/api",
        auth: {username: "", password: "", token: ""},
        authenticationMode: "session",
        isDefaultNode: false
    };
    const [newNode, setNewNode] = useState<INode>(new Node(newNodeOpts));

    useEffect(() => {
        if (isEditNode && editNode) {
            setNewNode(editNode);
        } else {
            const wantsBearer =
                typeof window !== "undefined"
                && new URLSearchParams(window.location.search).get("auth") === "bearer";
            const node = new Node(
                wantsBearer
                    ? {
                          ...newNodeOpts,
                          address: "",
                          port: 443,
                          authenticationMode: "bearer",
                      }
                    : newNodeOpts,
            );
            setNewNode(node);
        }
    }, [isEditNode, editNode]);

    const activateFederationTokenMode = () => {
        const nextPort = newNode.port === 8282 || newNode.port === 80 ? 443 : newNode.port;
        const nextAddress = newNode.address === "localhost" ? "" : newNode.address;
        const tNode = new Node({
            ...newNode,
            id: newNode.id,
            address: nextAddress,
            port: nextPort,
            authenticationMode: "bearer",
            auth: {...newNode.auth},
        });
        setNewNode(tNode);
    };

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const {name, value} = e.target;

        let tNode = new Node({...newNode, id: newNode.id, auth: {...newNode.auth}});
        if (name === "username" || name === "password") {
            if (value.trim().startsWith("oscar_fed_")) {
                tNode.authenticationMode = "bearer";
                tNode.auth.token = value.trim();
                if (tNode.port === 8282 || tNode.port === 80) {
                    tNode.port = 443;
                }
            } else if (name === "username") {
                tNode.auth.username = value;
            } else {
                tNode.auth.password = value;
            }
        } else if (name === "token") {
            tNode.auth.token = value;
        } else if (name === "port") {
            tNode.port = Number.parseInt(value) || 443;
        } else if (name === 'address'){
            tNode.address = value;
        } else if (name === "name") {
            tNode.name = value;
            tNode.customNameSet = Boolean(value && value.trim() !== "" && value.trim() !== "Local Node");
        } else{
            (tNode as any)[name] = value;
        }

        setNewNode(tNode);
    };

    const handleAuthModeChange = (e: SelectChangeEvent<string>) => {
        const nextMode = e.target.value as NodeAuthenticationMode;
        const shouldDefaultPort = nextMode === "bearer" && (newNode.port === 8282 || newNode.port === 80);
        const tNode = new Node({
            ...newNode,
            id: newNode.id,
            port: shouldDefaultPort ? 443 : newNode.port,
            address: nextMode === "bearer" && newNode.address === "localhost" ? "" : newNode.address,
            authenticationMode: nextMode,
            auth: {...newNode.auth},
        });
        setNewNode(tNode);
    };

    const handleButtonAction = async (e: React.FormEvent, nodeToSave: INode = newNode) => {
        e.preventDefault();

        const trimmedName = (nodeToSave.name || "").trim();
        if (!trimmedName) {
            nodeToSave.name = nodeToSave.serverNodeName || nodeToSave.address;
        } else {
            nodeToSave.name = trimmedName;
        }
        nodeToSave.customNameSet = Boolean(nodeToSave.name && nodeToSave.name !== "Local Node");

        if (isEditNode) {
            const nameCollision = nodes.some(
                (n: INode) => n.id !== nodeToSave.id && n.name === nodeToSave.name,
            );
            if (nameCollision) {
                setNodeSnackMsg(t('nodeNameExists', {name: nodeToSave.name}));
                setColorStatus('error');
                setOpenSnack(true);
                return;
            }
            invalidateDiscoveryMetadataCache();
            dispatch(updateNode(nodeToSave));
            modeChangeCallback(false, null);
        } else {
            const hasDuplicate = nodes.some(
                (n: INode) => n.address === nodeToSave.address && n.port === nodeToSave.port
            );
            if (hasDuplicate) {
                setNodeSnackMsg(t('nodeAddressExists', {address: nodeToSave.address, port: nodeToSave.port}));
                setColorStatus('error');
                setOpenSnack(true);
                return;
            }
            const nameExists = nodes.some((n: INode) => n.name === nodeToSave.name);
            if (nameExists) {
                setNodeSnackMsg(t('nodeNameExists', {name: nodeToSave.name}));
                setColorStatus('error');
                setOpenSnack(true);
                return;
            }

            invalidateDiscoveryMetadataCache();
            dispatch(addNode(nodeToSave));
            setNodeSnackMsg(t('nodeAdded', {name: nodeToSave.name}));
            setColorStatus('success');
            setOpenSnack(true);
            modeChangeCallback(false, null);
        }
    }

    const handleAddressBlur = () => {
        const normalized = normalizeNodeAddressInput(newNode.address, newNode.port);
        if (
            normalized.address !== newNode.address
            || normalized.port !== newNode.port
        ) {
            setNewNode(new Node({
                ...newNode,
                id: newNode.id,
                address: normalized.address,
                port: normalized.port,
                auth: {...newNode.auth},
            }));
        }
    };

    const handleAddSave = async(e: React.FormEvent)=> {
        e.preventDefault();
        const normalized = normalizeNodeAddressInput(newNode.address, newNode.port);
        const candidateNode = new Node({
            ...newNode,
            id: newNode.id,
            address: normalized.address,
            port: normalized.port,
            auth: {...newNode.auth},
        });
        setNewNode(candidateNode);

        let reachable = await checkReachable(candidateNode)
        setOpenSnack(true)

        if(!reachable){
            setNodeSnackMsg(t('nodeNotReachable'))
            setColorStatus('error')
            setOpenSnack(true);
            return;
        }

        setNodeSnackMsg(t('nodeReachable'))
        setColorStatus('success')
        setOpenSnack(true);

        const nodeToSave = new Node({...candidateNode, id: candidateNode.id, auth: {...candidateNode.auth}});
        if (nodeToSave.authenticationMode === "session")
            nodeToSave.clearRuntimeCredentials();

        // Session-capable nodes retain only their opaque HttpOnly cookie. Federation-token
        // and Basic-only nodes retain credentials in memory until the tab is closed, never in localStorage.
        handleButtonAction(e, nodeToSave);
    }

    if (!newNode) {
        return <Container><Typography variant="h4" align="center">{t('loading')}</Typography></Container>
    }

    const handleCloseSnack = (
        event: React.SyntheticEvent | Event,
        reason?: SnackbarCloseReason,
    ) => {
        if (reason === 'clickaway') {
            return;
        }

        setOpenSnack(false);
    };

    async function checkReachable(node: any){
        setNodeSnackMsg(t('tryingToConnect'))
        setColorStatus('info')
        setOpenSnack(true)


        const endpoint = `${node.getConnectedSystemsEndpoint()}`;
        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            ...node.getBasicAuthHeader()
        };

        const options: RequestInit = {
            method: 'GET',
            headers,
            mode: 'cors',
            credentials: resolveFetchCredentials(endpoint, headers),
        }

        try {
            const response = await fetch(endpoint, options);
            if (response.ok) {
                try {
                    const sysRes = await fetch(`${endpoint}/systems?format=application%2Fjson`, options);
                    if (sysRes.ok) {
                        const sysJson = await sysRes.json();
                        const items = Array.isArray(sysJson?.items) ? sysJson.items : [];
                        const oscarSystems = items.filter((item: any) =>
                            String(item?.uid || item?.properties?.uid || "").includes("urn:ornl:oscar:system:"),
                        );
                        oscarSystems.sort((a: any, b: any) => {
                            const va = String(a?.validTime?.[0] || a?.properties?.validTime?.[0] || "");
                            const vb = String(b?.validTime?.[0] || b?.properties?.validTime?.[0] || "");
                            return vb.localeCompare(va);
                        });
                        const oscarSys = oscarSystems[0];
                        if (oscarSys) {
                            const uid = String(oscarSys?.uid || oscarSys?.properties?.uid || "").trim();
                            const rawName = String(oscarSys?.name || oscarSys?.properties?.name || "").trim();
                            if (uid) node.serverNodeUid = uid;
                            if (rawName && rawName !== "OSCAR System") {
                                node.serverNodeName = rawName;
                            }
                        }
                    }
                } catch {
                    // Best-effort remote node metadata lookup
                }
                setNodeSnackMsg(t('connectedToServer', {address: node.address}));
                setColorStatus('success')
                return true;
            }else{
                setNodeSnackMsg(t('serverUnreachable', {address: node.address}));
                setColorStatus('error')
                return false;
            }

        } catch (error) {
            setNodeSnackMsg(t('connectionFailedCheckServer'));
            setColorStatus('error')
            return false;
        }
    }

    return (
        <Card sx={{width: '100%'}}>
            <Typography
                variant="h4"
                align="left"
                sx={{margin: 2}}
            >
                {
                    isEditNode ? t('editNode')  : t('addServer')
                }
            </Typography>

            <Box component="form" onSubmit={handleAddSave} sx={{margin: 2}}>
                <Stack spacing={3}>
                    {isEditNode ? <Typography variant={"h6"}>{t('editingNode', {id: editNode.id})}</Typography> : null}
                    <TextField label={t('name')} name="name" value={newNode.name} onChange={handleChange}/>
                    <TextField
                        label={t('address')}
                        name="address"
                        value={newNode.address}
                        onChange={handleChange}
                        onBlur={handleAddressBlur}
                        slotProps={{
                            htmlInput: {
                                spellCheck: false,
                                autoCorrect: "off",
                                autoCapitalize: "none",
                            }
                        }}
                    />
                    <TextField
                        label={t('port')}
                        name="port"
                        value={newNode.port}
                        onChange={handleChange}
                        slotProps={{
                            htmlInput: {
                                inputMode: "numeric",
                                spellCheck: false,
                                autoCorrect: "off",
                                autoCapitalize: "none",
                            }
                        }}
                    />
                    <TextField
                        label={t('csApiEndpoint')}
                        name="csAPIEndpoint"
                        value={newNode.csAPIEndpoint}
                        onChange={handleChange}
                        slotProps={{
                            htmlInput: {
                                spellCheck: false,
                                autoCorrect: "off",
                                autoCapitalize: "none",
                            }
                        }}
                    />

                    {newNode.authenticationMode === "bearer" ? (
                        <Alert severity="info" data-testid="node-form-federation-guide">
                            {t('nodeFederationActiveHint')}
                        </Alert>
                    ) : (
                        <Alert
                            severity="info"
                            data-testid="node-form-federation-guide"
                            action={
                                <Button
                                    type="button"
                                    color="inherit"
                                    size="small"
                                    variant="outlined"
                                    startIcon={<VpnKeyRoundedIcon fontSize="small" />}
                                    data-testid="switch-to-federation-token-btn"
                                    onClick={activateFederationTokenMode}
                                    sx={{whiteSpace: "nowrap"}}
                                >
                                    {t('useFederationTokenQuickBtn')}
                                </Button>
                            }
                        >
                            {t('nodeFederationPrompt')}
                        </Alert>
                    )}

                    <FormControl fullWidth>
                        <InputLabel id="node-auth-mode-label">{t('nodeAuthMethod')}</InputLabel>
                        <Select
                            labelId="node-auth-mode-label"
                            label={t('nodeAuthMethod')}
                            value={newNode.authenticationMode}
                            onChange={handleAuthModeChange}
                            data-testid="node-auth-mode-select"
                        >
                            <MenuItem value="session">{t('nodeAuthSession')}</MenuItem>
                            <MenuItem value="bearer">{t('nodeAuthFederationToken')}</MenuItem>
                            <MenuItem value="basic">{t('basicOnlyNode')}</MenuItem>
                        </Select>
                    </FormControl>

                    {newNode.authenticationMode === "bearer" ? (
                        <Stack direction="row" spacing={1} sx={{
                            alignItems: "center"
                        }}>
                            <TextField
                                fullWidth
                                label={t('federationTokenLabel')}
                                name="token"
                                type={showSecret ? "text" : "password"}
                                placeholder="oscar_fed_..."
                                value={newNode.auth.token || ""}
                                onChange={handleChange}
                                slotProps={{
                                    htmlInput: {
                                        spellCheck: false,
                                        autoCorrect: "off",
                                        autoCapitalize: "none",
                                        "data-testid": "node-federation-token-input",
                                    }
                                }}
                            />
                            <Button
                                type="button"
                                variant="outlined"
                                aria-pressed={showSecret}
                                onClick={() => setShowSecret((prev) => !prev)}
                                sx={{flexShrink: 0, height: 56}}
                            >
                                {showSecret ? t('hideSecret') : t('showSecret')}
                            </Button>
                        </Stack>
                    ) : (
                        <>
                            <TextField
                                label={t('username')}
                                name="username"
                                value={newNode.auth.username}
                                onChange={handleChange}
                                slotProps={{
                                    htmlInput: {
                                        spellCheck: false,
                                        autoCorrect: "off",
                                        autoCapitalize: "none",
                                    }
                                }}
                            />
                            <Stack direction="row" spacing={1} sx={{
                                alignItems: "center"
                            }}>
                                <TextField
                                    fullWidth
                                    label={t('password')}
                                    name="password"
                                    type={showSecret ? "text" : "password"}
                                    value={newNode.auth.password}
                                    onChange={handleChange}
                                    slotProps={{
                                        htmlInput: {
                                            spellCheck: false,
                                            autoCorrect: "off",
                                            autoCapitalize: "none",
                                        }
                                    }}
                                />
                                <Button
                                    type="button"
                                    variant="outlined"
                                    aria-pressed={showSecret}
                                    onClick={() => setShowSecret((prev) => !prev)}
                                    sx={{flexShrink: 0, height: 56}}
                                >
                                    {showSecret ? t('hideSecret') : t('showSecret')}
                                </Button>
                            </Stack>
                        </>
                    )}

                    <Typography variant="body2" data-testid="https-enforcement-notice" sx={{
                        color: "text.secondary"
                    }}>
                        {t('httpsEnforcementNotice')}
                    </Typography>
                    <Typography variant="body2" sx={{
                        color: "text.secondary"
                    }}>
                        {t('passwordStorageNotice')}
                    </Typography>

                    <Stack direction="row" spacing={2}>
                        <Button type="submit" variant={"contained"} color={"primary"}>
                            {isEditNode ? t('saveChanges') : t('addNode')}
                        </Button>
                        <Button type="button" variant={"outlined"} color={"secondary"}
                                onClick={() => modeChangeCallback(false, null)}>{t('cancel')}</Button>
                    </Stack>


                    <Snackbar
                        id="saveNode-snackbar"
                        open={openSnack}
                        anchorOrigin={{ vertical:'top', horizontal:'center' }}
                        autoHideDuration={5000}
                        onClose={handleCloseSnack}
                        message={nodeSnackMsg}
                        sx={{
                            '& .MuiSnackbarContent-root': {
                                backgroundColor: colorStatus === 'success' ? 'green' : colorStatus === 'error' ? 'red' : 'orange',
                            },
                        }}
                    />

                </Stack>
            </Box>
        </Card>
    );
}
