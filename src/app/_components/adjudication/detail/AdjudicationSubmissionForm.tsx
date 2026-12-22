"use client";

/*
 * Copyright (c) 2024. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React from "react";
import {
    Alert,
    Box,
    Button,
    Checkbox,
    Dialog,
    DialogActions,
    DialogContent,
    DialogTitle,
    Divider,
    FormControl,
    Grid,
    InputLabel,
    MenuItem,
    Paper,
    Select,
    SelectChangeEvent,
    Snackbar,
    SnackbarCloseReason,
    Stack,
    TextField,
    Typography,
} from "@mui/material";
import CompareArrowsRoundedIcon from "@mui/icons-material/CompareArrowsRounded";
import InsertDriveFileRoundedIcon from "@mui/icons-material/InsertDriveFileRounded";
import {INode} from "@/lib/data/osh/Node";
import {EventTableData} from "@/lib/data/oscar/TableHelpers";
import AdjudicationData from "@/lib/data/oscar/adjudication/Adjudication";
import {AdjudicationCode} from "@/lib/data/oscar/adjudication/models/AdjudicationConstants";
import WebIdAnalysisResult from "@/lib/data/oscar/adjudication/WebId";
import {IVehicleOcrResult} from "@/lib/data/oscar/adjudication/VehicleOcr";
import {normalizeVehicleId} from "@/lib/data/oscar/VehicleSearch";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import AdjudicationSelect from "../AdjudicationSelect";
import IsotopeSelect from "../IsotopeSelect";
import SecondaryInspectionSelect from "../SecondaryInspectionSelect";
import VehicleIdOcr from "../VehicleIdOcr";
import {
    AdjudicationTranslateFn,
    FileWithWebId,
    ScannedDataWithWebId,
} from "./adjudicationDetailTypes";

export interface AdjudicationSubmissionFormProps {
    event: EventTableData;
    language: string;
    t: AdjudicationTranslateFn;
    adjData: AdjudicationData;
    vehicleId: string;
    vehicleIdAutoFilled: boolean;
    effectiveCorrelationVehicleId: string;
    onOpenVehicleComparison: () => void;
    onOcrResults: (results: IVehicleOcrResult[]) => void;
    onOcrSelect: (selected: string) => void;
    ocrInitialResults?: readonly IVehicleOcrResult[];
    ocrFetchImpl?: typeof fetch;
    adjudicationCode: AdjudicationCode;
    onAdjudicationSelect: (value: AdjudicationCode) => void;
    adjudicationSelectNodes: INode[];
    isotope: string[];
    onIsotopeSelect: (value: string[]) => void;
    webIdResults: WebIdAnalysisResult[];
    selectedWebIdResultId: string[];
    onEvidenceSelection: (event: SelectChangeEvent<string[]>) => void;
    onApplySelectedWebIdResult: () => void;
    feedback: string;
    onFieldChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    isReadOnlyViewer: boolean;
    secondaryInspection: string;
    onInspectionSelect: (value: string) => void;
    onRequestSubmit: () => void;
    openConfirmDialog: boolean;
    onCloseConfirmDialog: () => void;
    onConfirmSubmit: () => void;
    uploadedFiles: FileWithWebId[];
    scannedData: ScannedDataWithWebId[];
    openSnack: boolean;
    onCloseSnack: (event: React.SyntheticEvent | Event, reason?: SnackbarCloseReason) => void;
    adjSnackMsg: string;
    colorStatus: string;
}

export function AdjudicationSubmissionForm({
    event,
    language,
    t,
    adjData,
    vehicleId,
    vehicleIdAutoFilled,
    effectiveCorrelationVehicleId,
    onOpenVehicleComparison,
    onOcrResults,
    onOcrSelect,
    ocrInitialResults,
    ocrFetchImpl,
    adjudicationCode,
    onAdjudicationSelect,
    adjudicationSelectNodes,
    isotope,
    onIsotopeSelect,
    webIdResults,
    selectedWebIdResultId,
    onEvidenceSelection,
    onApplySelectedWebIdResult,
    feedback,
    onFieldChange,
    isReadOnlyViewer,
    secondaryInspection,
    onInspectionSelect,
    onRequestSubmit,
    openConfirmDialog,
    onCloseConfirmDialog,
    onConfirmSubmit,
    uploadedFiles,
    scannedData,
    openSnack,
    onCloseSnack,
    adjSnackMsg,
    colorStatus,
}: AdjudicationSubmissionFormProps) {
    return (
        <Paper variant="outlined" sx={{p: 2, displayPrint: "none"}}>
            <Grid container spacing={2} sx={{width: "100%"}}>
                <Grid container spacing={2} size={12}>
                    <Grid size={12}>
                        <Typography variant="h5">
                            {t("adjudicationForm")}
                        </Typography>
                    </Grid>
                    <Grid size={{xs: 12, sm: 6, lg: 5}}>
                        <TextField
                            label={t("vehicleId")}
                            name="vehicleId"
                            value={vehicleId}
                            onChange={onFieldChange}
                            helperText={vehicleIdAutoFilled ? t("ocrAutoFilledHelper") : undefined}
                            fullWidth
                            slotProps={{
                                htmlInput: {
                                    autoCorrect: "off",
                                    autoCapitalize: "none",
                                    spellCheck: false,
                                },
                            }}
                        />
                        {normalizeVehicleId(effectiveCorrelationVehicleId).length >= 3 && (
                            <Box sx={{mt: 0.75}}>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="text"
                                    color="secondary"
                                    startIcon={<CompareArrowsRoundedIcon fontSize="small"/>}
                                    onClick={onOpenVehicleComparison}
                                    data-testid="vehicle-id-history-btn"
                                >
                                    {t("vehicleOpenPassHistory")}
                                </Button>
                            </Box>
                        )}
                        {event && (
                            <VehicleIdOcr
                                event={event}
                                selectedValue={vehicleId}
                                onResults={onOcrResults}
                                onSelectValue={onOcrSelect}
                                initialResults={ocrInitialResults}
                                fetchImpl={ocrFetchImpl}
                            />
                        )}
                    </Grid>
                    <Grid size={{xs: 12, sm: 6, lg: 7}}/>
                    <Grid size={{xs: 12, sm: 6}}>
                        <AdjudicationSelect
                            adjCode={adjudicationCode}
                            onSelect={onAdjudicationSelect}
                            nodes={adjudicationSelectNodes}
                        />
                    </Grid>
                    <Grid size={{xs: 12, sm: 6}}>
                        <IsotopeSelect
                            isotopeValue={isotope}
                            onSelect={onIsotopeSelect}
                        />
                    </Grid>
                    {webIdResults.length > 0 && (
                        <Grid size={12}>
                            <Stack direction="row" spacing={1} sx={{alignItems: "center"}}>
                                <FormControl size="small" sx={{minWidth: 250}}>
                                    <InputLabel id="webid-result-select-label">{t("webIdEvidence")}</InputLabel>
                                    <Select<string[]>
                                        multiple
                                        labelId="webid-result-select-label"
                                        label={t("webIdEvidence")}
                                        data-testid="webid-evidence-select"
                                        value={selectedWebIdResultId}
                                        onChange={onEvidenceSelection}
                                    >
                                        {webIdResults.map((result) => (
                                            <MenuItem key={result.id} value={result.id}>
                                                <Checkbox size="small" checked={selectedWebIdResultId.includes(result.id)}/>
                                                {new Date(result.time).toLocaleString(getIntlLocale(language))} — {result.isotopeString || result.isotopes?.map((i) => i.name).join(", ") || t("noIsotopes")}
                                            </MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="outlined"
                                    color="info"
                                    data-testid="apply-webid-isotopes"
                                    disabled={selectedWebIdResultId.length === 0}
                                    onClick={onApplySelectedWebIdResult}
                                    sx={{whiteSpace: "nowrap"}}
                                >
                                    {t("useSelectedResult")}
                                </Button>
                            </Stack>
                        </Grid>
                    )}

                    <Grid size={12}>
                        <TextField
                            id="outlined-multiline-static"
                            label={t("notes")}
                            name="notes"
                            multiline
                            rows={4}
                            value={feedback}
                            onChange={onFieldChange}
                            fullWidth
                        />
                    </Grid>
                </Grid>

                <Grid
                    container
                    spacing={2}
                    size={12}
                    sx={{alignItems: "center", justifyContent: "flex-end"}}>
                    {isReadOnlyViewer && (
                        <Grid size={12}>
                            <Alert severity="info" data-testid="viewer-readonly-adjudication-alert">
                                {t("viewerReadOnlyAdjudicationNotice")}
                            </Alert>
                        </Grid>
                    )}
                    <Grid size="auto">
                        <Stack direction="row" spacing={2} sx={{alignItems: "center"}}>
                            <SecondaryInspectionSelect
                                secondarySelectVal={secondaryInspection}
                                onSelect={onInspectionSelect}
                            />
                            <Button
                                size="large"
                                disableElevation
                                variant="contained"
                                color="success"
                                disabled={isReadOnlyViewer}
                                onClick={onRequestSubmit}
                            >
                                {t("submit")}
                            </Button>
                        </Stack>
                    </Grid>
                </Grid>

                <Dialog
                    open={openConfirmDialog}
                    onClose={onCloseConfirmDialog}
                    fullWidth
                    maxWidth="sm"
                >
                    <DialogTitle sx={{pb: 1}}>
                        {t("confirmAdjudicationSubmission")}
                    </DialogTitle>
                    <DialogContent dividers sx={{px: 1.5}}>
                        <Stack spacing={1.5}>
                            {vehicleId && (
                                <>
                                    <Box>
                                        <Typography variant="subtitle2" sx={{color: "text.secondary"}}>{t("vehicleId")}</Typography>
                                        <Typography variant="body1">{vehicleId}</Typography>
                                    </Box>
                                    <Divider/>
                                </>
                            )}

                            <Box>
                                <Typography variant="subtitle2" sx={{color: "text.secondary"}}>{t("adjudicationCode")}</Typography>
                                <Typography variant="body1" sx={{wordBreak: "break-word"}}>
                                    {adjData.adjudicationCode?.code > 11
                                        ? `Code ${adjData.adjudicationCode.code}: ${adjData.adjudicationCode.label}`
                                        : `${t(`adjudicationCode.${adjData.adjudicationCode?.code}`)} (${t(`adjudicationGroup.${adjData.adjudicationCode?.group}`)})`}
                                </Typography>
                            </Box>
                            <Divider/>

                            {isotope.length > 0 && (
                                <>
                                    <Box>
                                        <Typography variant="subtitle2" sx={{color: "text.secondary"}}>{t("isotopes")}</Typography>
                                        <Typography variant="body1" sx={{wordBreak: "break-word"}}>
                                            {isotope.map((item) => t(`isotope.${item}`)).join(", ")}
                                        </Typography>
                                    </Box>
                                    <Divider/>
                                </>
                            )}

                            {feedback && (
                                <>
                                    <Box>
                                        <Typography variant="subtitle2" sx={{color: "text.secondary"}}>{t("notes")}</Typography>
                                        <Typography variant="body1" sx={{whiteSpace: "pre-wrap", wordBreak: "break-word"}}>{feedback}</Typography>
                                    </Box>
                                    <Divider/>
                                </>
                            )}

                            {uploadedFiles.length > 0 && (
                                <>
                                    <Box>
                                        <Typography variant="subtitle2" sx={{color: "text.secondary"}}>
                                            {t("filesCount", {count: uploadedFiles.length})}
                                        </Typography>
                                        <Stack spacing={0.5} sx={{mt: 0.5}}>
                                            {uploadedFiles.map((fileData, index) => (
                                                <Box key={index}>
                                                    <Stack direction="row" spacing={0.5} sx={{alignItems: "center", minWidth: 0}}>
                                                        <InsertDriveFileRoundedIcon fontSize="small" sx={{flexShrink: 0}}/>
                                                        <Typography variant="body2" noWrap sx={{minWidth: 0}}>{fileData.file.name}</Typography>
                                                    </Stack>
                                                    {fileData.webIdEnabled && (
                                                        <Typography
                                                            variant="caption"
                                                            sx={{
                                                                color: "info.main",
                                                                pl: 3,
                                                                display: "block",
                                                                wordBreak: "break-word",
                                                            }}>
                                                            {t("webIdFileDetails", {spectrum: t(fileData.spectrumType), drf: fileData.detectorResponseFunction})}
                                                            {fileData.synthesizeBackground ? `, ${t("synthesizedBackgroundShort")}` : ""}
                                                        </Typography>
                                                    )}
                                                </Box>
                                            ))}
                                        </Stack>
                                    </Box>
                                    <Divider/>
                                </>
                            )}

                            {scannedData.length > 0 && (
                                <>
                                    <Box>
                                        <Typography variant="subtitle2" sx={{color: "text.secondary"}}>
                                            {t("scannedQrCodesCount", {count: scannedData.length})}
                                        </Typography>
                                        <Stack spacing={0.5} sx={{mt: 0.5}}>
                                            {scannedData.map((data, idx) => (
                                                <Typography key={idx} variant="body2" sx={{fontFamily: "monospace", wordBreak: "break-all"}}>
                                                    {data.text.length > 80 ? data.text.substring(0, 80) + "..." : data.text}
                                                </Typography>
                                            ))}
                                        </Stack>
                                    </Box>
                                    <Divider/>
                                </>
                            )}

                            {secondaryInspection && (
                                <Box>
                                    <Typography variant="subtitle2" sx={{color: "text.secondary"}}>{t("secondaryInspection")}</Typography>
                                    <Typography variant="body1">{t(`secondaryInspection.${secondaryInspection.toLowerCase()}`)}</Typography>
                                </Box>
                            )}
                        </Stack>
                    </DialogContent>
                    <DialogActions sx={{px: 1.5, py: 1.5, flexDirection: {xs: "column", sm: "row"}, gap: 1}}>
                        <Button
                            onClick={onCloseConfirmDialog}
                            color="error"
                            fullWidth
                            sx={{width: {sm: "auto"}}}
                        >
                            {t("cancel")}
                        </Button>
                        <Button
                            onClick={onConfirmSubmit}
                            variant="contained"
                            color="success"
                            fullWidth
                            sx={{width: {sm: "auto"}}}
                        >
                            {t("confirmAndSubmit")}
                        </Button>
                    </DialogActions>
                </Dialog>

                <Snackbar
                    anchorOrigin={{vertical: "top", horizontal: "center"}}
                    open={openSnack}
                    autoHideDuration={5000}
                    onClose={onCloseSnack}
                    message={adjSnackMsg}
                    sx={{
                        "& .MuiSnackbarContent-root": {
                            backgroundColor: colorStatus === "success" ? "green" : "red",
                        },
                    }}
                />
            </Grid>
        </Paper>
    );
}
