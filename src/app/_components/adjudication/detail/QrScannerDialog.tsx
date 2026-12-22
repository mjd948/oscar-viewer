"use client";

/*
 * Copyright (c) 2024. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useEffect, useRef} from "react";
import {
    Box,
    Button,
    Dialog,
    DialogTitle,
    IconButton,
    Paper,
    Stack,
    Typography,
} from "@mui/material";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import DeleteOutline from "@mui/icons-material/DeleteOutlineOutlined";
import QrScanner from "qr-scanner";
import {
    AdjudicationTranslateFn,
    ScannedDataWithWebId,
} from "./adjudicationDetailTypes";

export interface QrScannerDialogProps {
    open: boolean;
    onClose: () => void;
    scannedData: ScannedDataWithWebId[];
    onScanned: (text: string) => void;
    onDeleteScanned: (index: number) => void;
    onClearAllScanned: () => void;
    onCameraInitError: (message: string) => void;
    onCameraStartError: (message: string) => void;
    t: AdjudicationTranslateFn;
}

export default function QrScannerDialog({
    open,
    onClose,
    scannedData,
    onScanned,
    onDeleteScanned,
    onClearAllScanned,
    onCameraInitError,
    onCameraStartError,
    t,
}: QrScannerDialogProps) {
    const videoElement = useRef<HTMLVideoElement>(null);
    const scanner = useRef<QrScanner | null>(null);
    const onScannedRef = useRef(onScanned);
    onScannedRef.current = onScanned;
    const onCameraInitErrorRef = useRef(onCameraInitError);
    onCameraInitErrorRef.current = onCameraInitError;
    const onCameraStartErrorRef = useRef(onCameraStartError);
    onCameraStartErrorRef.current = onCameraStartError;
    const tRef = useRef(t);
    tRef.current = t;

    const handleClose = () => {
        scanner.current?.stop();
        scanner.current = null;
        onClose();
    };

    useEffect(() => {
        if (!open || scanner.current) {
            return;
        }
        const timeoutId = setTimeout(() => {
            if (!videoElement.current) {
                console.error("Video element not found");
                onCameraInitErrorRef.current(tRef.current("cameraInitializationFailed"));
                return;
            }

            const qrOptions = {
                onDecodeError: (err: any) => console.error("QR Scan Error:", err),
                preferredCamera: "environment", // this will detect automatically to use the back camera on the phone
                highlightScanRegion: true,
            };

            scanner.current = new QrScanner(
                videoElement.current,
                (result) => {
                    onScannedRef.current(result.data);
                },
                qrOptions,
            );

            scanner.current.start().catch((err) => {
                console.error("Error starting scanner:", err);
                onCameraStartErrorRef.current(tRef.current("cameraStartFailed"));
            });
        }, 100);

        return () => {
            clearTimeout(timeoutId);
            scanner.current?.stop();
            scanner.current?.destroy?.();
            scanner.current = null;
        };
    }, [open]);

    return (
        <Dialog
            onClose={handleClose}
            open={open}
            fullWidth
            maxWidth="sm"
        >
            <IconButton
                aria-label={t("close")}
                onClick={handleClose}
                sx={{
                    position: "absolute",
                    right: 8,
                    top: 8,
                }}
            >
                <CloseRoundedIcon/>
            </IconButton>
            <DialogTitle sx={{textAlign: "center", pb: 1}}>
                {t("spectroscopicQrScanner")}
            </DialogTitle>
            <Box
                sx={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    p: 3,
                    pt: 1,
                }}
            >
                <Box
                    className="qr-reader"
                    sx={{
                        width: 400,
                        height: 400,
                        maxWidth: 400,
                        borderRadius: 2,
                        overflow: "hidden",
                        backgroundColor: "black",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    <video
                        ref={videoElement}
                        style={{
                            width: "100%",
                            height: "100%",
                            objectFit: "cover",
                        }}
                    />
                </Box>

                {scannedData.length > 0 && (
                    <Paper
                        variant="outlined"
                        sx={{mt: 2, p: 2, width: "100%", maxHeight: 150, overflowY: "auto"}}
                    >
                        <Typography variant="subtitle2" gutterBottom>
                            {t("scannedCodesCount", {count: scannedData.length})}
                        </Typography>
                        <Stack spacing={1}>
                            {scannedData.map((data, idx) => (
                                <Stack
                                    key={idx}
                                    direction="row"
                                    sx={{
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                    }}>
                                    <Typography variant="body2">
                                        {data.text.length > 60 ? data.text.substring(0, 60) + "..." : data.text}
                                    </Typography>
                                    <IconButton
                                        aria-label={t("deleteScannedCode")}
                                        size="small"
                                        onClick={() => onDeleteScanned(idx)}
                                    >
                                        <DeleteOutline fontSize="small"/>
                                    </IconButton>
                                </Stack>
                            ))}
                        </Stack>
                    </Paper>
                )}

                <Stack direction="row" spacing={2} sx={{mt: 2}}>
                    {scannedData.length > 0 && (
                        <Button variant="outlined" onClick={onClearAllScanned}>
                            {t("clearAll")}
                        </Button>
                    )}
                    <Button
                        variant="contained"
                        onClick={handleClose}
                        sx={{minWidth: 120}}
                    >
                        {t("doneScanning")}
                    </Button>
                </Stack>
            </Box>
        </Dialog>
    );
}
