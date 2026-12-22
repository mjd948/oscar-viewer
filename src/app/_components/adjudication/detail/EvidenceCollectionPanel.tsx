"use client";

/*
 * Copyright (c) 2024. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {ChangeEvent, RefObject} from "react";
import dynamic from "next/dynamic";
import {
    Box,
    Button,
    Checkbox,
    FormControlLabel,
    Grid,
    IconButton,
    Paper,
    Stack,
    Typography,
} from "@mui/material";
import DeleteOutline from "@mui/icons-material/DeleteOutlineOutlined";
import FolderSharedRoundedIcon from "@mui/icons-material/FolderSharedRounded";
import InsertDriveFileRoundedIcon from "@mui/icons-material/InsertDriveFileRounded";
import LayersRoundedIcon from "@mui/icons-material/LayersRounded";
import QrCode from "@mui/icons-material/QrCode";
import UploadFileRoundedIcon from "@mui/icons-material/UploadFileRounded";
import {isCargoUffAttachmentPath} from "@/lib/data/oscar/CargoUffApi";
import DetectorResponseFunction from "../DetectorResponseFunction";
import SpectrumTypeSelector from "../SpectrumTypeSelector";
import {
    AdjudicationTranslateFn,
    FileWithWebId,
    isSpectroscopicFileName,
    ScannedDataWithWebId,
    UffViewerTarget,
} from "./adjudicationDetailTypes";

const QrScannerDialog = dynamic(() => import("./QrScannerDialog"), {ssr: false});

export interface EvidenceCollectionPanelProps {
    t: AdjudicationTranslateFn;
    uploadedFiles: FileWithWebId[];
    scannedData: ScannedDataWithWebId[];
    fileInputRef: RefObject<HTMLInputElement | null>;
    uffEnabled: boolean;
    isReadOnlyViewer: boolean;
    isSubmittingWebId: boolean;
    openQrDialog: boolean;
    onOpenQrDialog: () => void;
    onCloseQrDialog: () => void;
    onQrScanned: (text: string) => void;
    onClearAllScanned: () => void;
    onCameraInitError: (message: string) => void;
    onCameraStartError: (message: string) => void;
    onFileUpload: (e: ChangeEvent<HTMLInputElement>) => void;
    onFileDelete: (index: number) => void;
    onWebIdAnalysisChange: (index: number) => (event: ChangeEvent<HTMLInputElement>) => void;
    onDrfSelectionChange: (index: number) => (value: string) => void;
    onSpectrumTypeChange: (index: number) => (value: string) => void;
    onSynthesizeBackgroundChange: (index: number) => (event: ChangeEvent<HTMLInputElement>) => void;
    onQrWebIdAnalysisChange: (index: number) => (event: ChangeEvent<HTMLInputElement>) => void;
    onScannedDrfChange: (index: number) => (value: string) => void;
    onScannedSpectrumTypeChange: (index: number) => (value: string) => void;
    onScannedSynthesizeBackgroundChange: (index: number) => (event: ChangeEvent<HTMLInputElement>) => void;
    onScannedDelete: (index: number) => void;
    onInspectUffTarget: (target: UffViewerTarget) => void;
    onOpenUffPicker: () => void;
    onSubmitToWebId: () => void;
}

export function EvidenceCollectionPanel({
    t,
    uploadedFiles,
    scannedData,
    fileInputRef,
    uffEnabled,
    isReadOnlyViewer,
    isSubmittingWebId,
    openQrDialog,
    onOpenQrDialog,
    onCloseQrDialog,
    onQrScanned,
    onClearAllScanned,
    onCameraInitError,
    onCameraStartError,
    onFileUpload,
    onFileDelete,
    onWebIdAnalysisChange,
    onDrfSelectionChange,
    onSpectrumTypeChange,
    onSynthesizeBackgroundChange,
    onQrWebIdAnalysisChange,
    onScannedDrfChange,
    onScannedSpectrumTypeChange,
    onScannedSynthesizeBackgroundChange,
    onScannedDelete,
    onInspectUffTarget,
    onOpenUffPicker,
    onSubmitToWebId,
}: EvidenceCollectionPanelProps) {
    return (
        <Paper
            variant="outlined"
            sx={{
                p: 2,
                displayPrint: (uploadedFiles.length > 0 || scannedData.length > 0) ? "block" : "none",
            }}
        >
            <Grid container spacing={2} sx={{width: "100%"}}>
                <Grid size={12}>
                    <Typography variant="h5">
                        {t("evidenceCollection")}
                    </Typography>
                </Grid>

                {uploadedFiles.length > 0 && (
                    <Grid size={12}>
                        <Paper variant="outlined" sx={{p: 1}}>
                            <Stack sx={{maxHeight: "150px", overflowY: "auto"}} spacing={1}>
                                {uploadedFiles.map((fileData, index) => (
                                    <Stack
                                        key={`${fileData.file.name}-${index}`}
                                        direction="row"
                                        spacing={1}
                                        sx={{alignItems: "center", flexWrap: "wrap", p: 1}}>
                                        <Box
                                            sx={{
                                                display: "flex",
                                                alignItems: "center",
                                                minWidth: 0,
                                                flex: "1 1 auto",
                                            }}>
                                            <InsertDriveFileRoundedIcon fontSize="small"/>
                                            <Typography variant="body2" noWrap sx={{ml: 0.5}}>
                                                {fileData.file.name}
                                                {fileData.serverPath && (
                                                    <Typography
                                                        component="span"
                                                        variant="caption"
                                                        sx={{color: "success.main", ml: 1}}>
                                                        {t("uploaded")}
                                                    </Typography>
                                                )}
                                            </Typography>
                                        </Box>

                                        <Stack direction="row" spacing={1} sx={{alignItems: "center"}}>
                                            {isCargoUffAttachmentPath(fileData.file.name) ? (
                                                <Button
                                                    type="button"
                                                    size="small"
                                                    variant="outlined"
                                                    color="secondary"
                                                    startIcon={<LayersRoundedIcon fontSize="small"/>}
                                                    onClick={() =>
                                                        onInspectUffTarget(
                                                            fileData.serverPath
                                                                ? {open: true, bucketKey: fileData.serverPath}
                                                                : {open: true, localFile: fileData.file},
                                                        )
                                                    }
                                                    data-testid={`inspect-uploaded-uff-${index}`}
                                                >
                                                    {t("inspectCargoRadiograph")}
                                                </Button>
                                            ) : (
                                                <FormControlLabel
                                                    control={
                                                        <Checkbox
                                                            size="small"
                                                            checked={fileData.webIdEnabled}
                                                            onChange={onWebIdAnalysisChange(index)}
                                                            disabled={!!fileData.serverPath}
                                                        />
                                                    }
                                                    label={<Typography variant="body2">WebID</Typography>}
                                                    sx={{mr: 0}}
                                                />
                                            )}

                                            {fileData.webIdEnabled && (
                                                <>
                                                    <DetectorResponseFunction
                                                        onSelect={onDrfSelectionChange(index)}
                                                        selectVal={fileData.detectorResponseFunction}
                                                    />
                                                    <SpectrumTypeSelector
                                                        onSelect={onSpectrumTypeChange(index)}
                                                        selectVal={fileData.spectrumType}
                                                    />
                                                    {fileData.spectrumType === "foreground" && (
                                                        <FormControlLabel
                                                            control={
                                                                <Checkbox
                                                                    size="small"
                                                                    checked={fileData.synthesizeBackground}
                                                                    onChange={onSynthesizeBackgroundChange(index)}
                                                                />
                                                            }
                                                            label={<Typography variant="body2">{t("synthesizeBackground")}</Typography>}
                                                            sx={{mr: 0}}
                                                        />
                                                    )}
                                                </>
                                            )}
                                        </Stack>
                                        <IconButton
                                            aria-label={t("deleteFile", {file: fileData.file.name})}
                                            onClick={() => onFileDelete(index)}
                                            size="small"
                                            sx={{
                                                padding: "2px",
                                                border: "1px solid",
                                                borderRadius: "10px",
                                                borderColor: "error.main",
                                                backgroundColor: "inherit",
                                                color: "error.main",
                                            }}>
                                            <DeleteOutline fontSize="small"/>
                                        </IconButton>
                                    </Stack>
                                ))}
                            </Stack>
                        </Paper>
                    </Grid>
                )}

                {scannedData.length > 0 && (
                    <Grid size={12}>
                        <Paper variant="outlined" sx={{p: 1}}>
                            <Stack sx={{maxHeight: "150px", overflowY: "auto"}} spacing={1}>
                                {scannedData.map((data, index) => (
                                    <Stack
                                        key={`scanned-${index}`}
                                        direction="row"
                                        spacing={1}
                                        sx={{alignItems: "center", flexWrap: "wrap", p: 1}}>
                                        <Box
                                            sx={{
                                                display: "flex",
                                                alignItems: "center",
                                                minWidth: 0,
                                                flex: "1 1 auto",
                                            }}>
                                            <QrCode fontSize="small" color="action"/>
                                            <Typography variant="body2" noWrap sx={{ml: 0.5}}>
                                                {data.text.length > 40 ? data.text.substring(0, 40) + "..." : data.text}
                                                {data.serverPath && (
                                                    <Typography
                                                        component="span"
                                                        variant="caption"
                                                        sx={{color: "success.main", ml: 1}}>
                                                        {t("uploaded")}
                                                    </Typography>
                                                )}
                                            </Typography>
                                        </Box>

                                        <Stack direction="row" spacing={1} sx={{alignItems: "center"}}>
                                            <FormControlLabel
                                                control={
                                                    <Checkbox
                                                        size="small"
                                                        checked={data.webIdEnabled}
                                                        onChange={onQrWebIdAnalysisChange(index)}
                                                        disabled={!!data.serverPath}
                                                    />
                                                }
                                                label={<Typography variant="body2">WebID</Typography>}
                                                sx={{mr: 0}}
                                            />

                                            {data.webIdEnabled && (
                                                <>
                                                    <DetectorResponseFunction
                                                        onSelect={onScannedDrfChange(index)}
                                                        selectVal={data.detectorResponseFunction}
                                                    />
                                                    <SpectrumTypeSelector
                                                        onSelect={onScannedSpectrumTypeChange(index)}
                                                        selectVal={data.spectrumType}
                                                    />
                                                    {data.spectrumType === "foreground" && (
                                                        <FormControlLabel
                                                            control={
                                                                <Checkbox
                                                                    size="small"
                                                                    checked={data.synthesizeBackground}
                                                                    onChange={onScannedSynthesizeBackgroundChange(index)}
                                                                />
                                                            }
                                                            label={<Typography variant="body2">{t("synthesizeBackground")}</Typography>}
                                                            sx={{mr: 0}}
                                                        />
                                                    )}
                                                </>
                                            )}
                                            <IconButton
                                                aria-label={t("deleteScannedCode")}
                                                onClick={() => onScannedDelete(index)}
                                                size="small"
                                                sx={{
                                                    padding: "2px",
                                                    border: "1px solid",
                                                    borderRadius: "10px",
                                                    borderColor: "error.main",
                                                    backgroundColor: "inherit",
                                                    color: "error.main",
                                                }}>
                                                <DeleteOutline fontSize="small"/>
                                            </IconButton>
                                        </Stack>
                                    </Stack>
                                ))}
                            </Stack>
                        </Paper>
                    </Grid>
                )}

                {openQrDialog && (
                    <QrScannerDialog
                        open={openQrDialog}
                        onClose={onCloseQrDialog}
                        scannedData={scannedData}
                        onScanned={onQrScanned}
                        onDeleteScanned={onScannedDelete}
                        onClearAllScanned={onClearAllScanned}
                        onCameraInitError={onCameraInitError}
                        onCameraStartError={onCameraStartError}
                        t={t}
                    />
                )}

                <Grid
                    container
                    spacing={2}
                    size={12}
                    sx={{alignItems: "center", displayPrint: "none"}}>
                    <Grid size="auto">
                        <Stack direction="row" spacing={2} sx={{alignItems: "center"}}>
                            <Button
                                component="label"
                                startIcon={<UploadFileRoundedIcon/>}
                                sx={{
                                    display: "flex",
                                    alignItems: "center",
                                    width: "auto",
                                    padding: "8px",
                                    borderStyle: "solid",
                                    borderWidth: "1px",
                                    borderRadius: "10px",
                                    borderColor: "secondary.main",
                                    backgroundColor: "inherit",
                                    color: "secondary.main",
                                }}
                            >
                                {t("uploadFiles")}
                                <input
                                    type="file"
                                    multiple
                                    data-testid="adjudication-file-input"
                                    onChange={onFileUpload}
                                    ref={fileInputRef}
                                    style={{display: "none"}}
                                />
                            </Button>
                            {uffEnabled && !isReadOnlyViewer && (
                                <Button
                                    type="button"
                                    startIcon={<FolderSharedRoundedIcon/>}
                                    onClick={onOpenUffPicker}
                                    data-testid="open-cargo-uff-picker-btn"
                                    sx={{
                                        display: "flex",
                                        alignItems: "center",
                                        width: "auto",
                                        padding: "8px",
                                        borderStyle: "solid",
                                        borderWidth: "1px",
                                        borderRadius: "10px",
                                        borderColor: "primary.main",
                                        backgroundColor: "inherit",
                                        color: "primary.main",
                                    }}
                                >
                                    {t("browseCargoUff")}
                                </Button>
                            )}
                            <Button
                                component="label"
                                startIcon={<QrCode/>}
                                sx={{
                                    display: "flex",
                                    alignItems: "center",
                                    width: "auto",
                                    padding: "8px",
                                    borderStyle: "solid",
                                    borderWidth: "1px",
                                    borderRadius: "10px",
                                    borderColor: "info.main",
                                    backgroundColor: "inherit",
                                    color: "info.main",
                                }}
                                onClick={onOpenQrDialog}
                            >
                                {t("qrScanner")}
                            </Button>
                            <Button
                                variant="outlined"
                                color="info"
                                data-testid="upload-to-webid-btn"
                                onClick={onSubmitToWebId}
                                disabled={
                                    isSubmittingWebId
                                    || (!uploadedFiles.some((f) => !f.serverPath && (f.webIdEnabled || isSpectroscopicFileName(f.file.name)))
                                        && !scannedData.some((d) => d.webIdEnabled && !d.serverPath))
                                }
                                sx={{padding: "8px", borderRadius: "10px"}}
                            >
                                {isSubmittingWebId ? t("uploading") : t("uploadToWebId")}
                            </Button>
                        </Stack>
                    </Grid>
                </Grid>
            </Grid>
        </Paper>
    );
}
