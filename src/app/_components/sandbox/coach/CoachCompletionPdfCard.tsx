"use client";

import * as React from "react";
import { Box, Button, Divider, Stack, TextField } from "@mui/material";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import PrintRoundedIcon from "@mui/icons-material/PrintRounded";
import FileDownloadOutlinedIcon from "@mui/icons-material/FileDownloadOutlined";
import FileUploadOutlinedIcon from "@mui/icons-material/FileUploadOutlined";
import {
    CompletedLabSubmission,
    downloadTrainingCertificatePdf,
    SANDBOX_WATERMARK_TEXT,
} from "@/lib/data/oscar/TrainingSandboxApi";
import { ResolvedTrainingLab, TrainingLabDefinition } from "@/lib/data/oscar/TrainingCurriculum";
import {
    CompletedLabsMap,
    parseImportedTrainingProgressJson,
    stripMarkdownAndIconTokens,
} from "@/lib/data/oscar/training/interactions";
import { getLocaleMeta } from "@/lib/i18n/localeRegistry";
import { CoachFeedbackBanner, TrainingCoachUiStrings } from "./useTrainingCurriculumState";

export interface CoachCompletionPdfCardProps {
    locale?: string;
    isDark: boolean;
    ui: TrainingCoachUiStrings;
    academyOwner?: string | null;
    effectiveLabs: ResolvedTrainingLab[];
    completedLabsMap?: CompletedLabsMap;
    isLabVerified: (lab: TrainingLabDefinition) => boolean;
    isLabDone: (lab: TrainingLabDefinition) => boolean;
    busyAction: boolean;
    setBusyAction: (busy: boolean) => void;
    setFeedbackBanner: (banner: CoachFeedbackBanner | null) => void;
    onImportCompletedLabs?: (imported: CompletedLabsMap) => void;
}

function escapeHtml(text: string): string {
    return text
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function CoachCompletionPdfCard({
    locale = "en",
    isDark,
    ui,
    academyOwner,
    effectiveLabs,
    completedLabsMap,
    isLabVerified,
    isLabDone,
    busyAction,
    setBusyAction,
    setFeedbackBanner,
    onImportCompletedLabs,
}: CoachCompletionPdfCardProps) {
    const traineeNameDirtyRef = React.useRef<boolean>(false);
    const fileInputRef = React.useRef<HTMLInputElement | null>(null);
    const [traineeName, setTraineeName] = React.useState<string>(() => academyOwner?.trim() ?? "");

    // Auto-prefill Completion PDF trainee name from Academy owner unless user typed a custom name
    React.useEffect(() => {
        const owner = academyOwner?.trim();
        if (!traineeNameDirtyRef.current && owner) {
            setTraineeName(owner);
        }
    }, [academyOwner]);

    const handleDownloadCertificate = async () => {
        setBusyAction(true);
        setFeedbackBanner(null);
        try {
            const submissions: CompletedLabSubmission[] = effectiveLabs.filter(isLabDone).map((lab) => ({
                trackId: lab.trackId,
                labId: lab.badge,
                canonicalId: lab.id,
                canonicalTitle: stripMarkdownAndIconTokens(lab.translations?.en?.title ?? lab.title),
                title: stripMarkdownAndIconTokens(lab.title),
                status: isLabVerified(lab) ? "verified" : "completed",
            }));
            const result = await downloadTrainingCertificatePdf(traineeName, submissions);
            const digest = result?.sha256 ? result.sha256.slice(0, 16) : "";
            setFeedbackBanner({
                severity: "success",
                text: digest
                    ? ui.certificateSuccessWithDigestNotice(digest)
                    : ui.certificateSuccessNotice,
            });
        } catch (err: any) {
            setFeedbackBanner({
                severity: "error",
                text: err?.message ?? "Failed generating PDF completion record.",
            });
        } finally {
            setBusyAction(false);
        }
    };

    const handlePrintLocalizedCertificate = () => {
        if (typeof window === "undefined") return;
        const win = window.open("", "_blank", "noopener,noreferrer");
        if (!win) {
            window.print();
            return;
        }
        const dir = getLocaleMeta(locale).dir;
        const displayTrainee = (traineeName || academyOwner || "OSCAR Trainee").trim();
        const doneLabs = effectiveLabs.filter(isLabDone);
        const verifiedCount = doneLabs.filter(isLabVerified).length;
        const rowsHtml = (doneLabs.length > 0 ? doneLabs : effectiveLabs.slice(0, 1))
            .map((lab) => {
                const st = isLabVerified(lab)
                    ? ui.verifiedBadgeLabel
                    : isLabDone(lab)
                      ? ui.completedBadgeLabel
                      : ui.pendingBadgeLabel;
                return `<tr><td>${escapeHtml(lab.trackId)}</td><td>${escapeHtml(lab.badge)}</td><td>${escapeHtml(stripMarkdownAndIconTokens(lab.title))}</td><td>${escapeHtml(st)}</td></tr>`;
            })
            .join("");
        const html = `<!doctype html><html lang="${escapeHtml(locale)}" dir="${dir}"><head><meta charset="utf-8"/><title>OSCAR Training Completion Record</title><style>body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;margin:28px;color:#0f172a;line-height:1.45}header{border-bottom:2px solid #0f172a;padding-bottom:12px;margin-bottom:18px}h1{font-size:1.35rem;margin:0 0 6px}.meta{font-size:.86rem;color:#334155}.wm{font-size:.78rem;color:#b45309;font-weight:700;margin-top:4px}table{width:100%;border-collapse:collapse;font-size:.86rem;margin-top:14px}th,td{border:1px solid #cbd5e1;padding:7px 10px;text-align:start}th{background:#f1f5f9;font-weight:700}@media print{button{display:none}}</style></head><body><header><h1>OSCAR Hands-On Training Completion Record</h1><div class="meta">${escapeHtml(displayTrainee)} · ${verifiedCount} / ${effectiveLabs.length} · ${escapeHtml(new Date().toISOString())}</div><div class="wm">${escapeHtml(SANDBOX_WATERMARK_TEXT)}</div></header><table><thead><tr><th>Track</th><th>Lab</th><th>Module</th><th>Status</th></tr></thead><tbody>${rowsHtml}</tbody></table><script>window.onload=function(){window.print();};</script></body></html>`;
        win.document.open();
        win.document.write(html);
        win.document.close();
    };

    const handleExportProgressJson = () => {
        if (typeof window === "undefined") return;
        const mapToExport: CompletedLabsMap = { ...(completedLabsMap ?? {}) };
        for (const lab of effectiveLabs) {
            if (isLabVerified(lab)) {
                mapToExport[lab.id] = "verified";
            } else if (isLabDone(lab) && !mapToExport[lab.id]) {
                mapToExport[lab.id] = "completed";
            }
        }
        const payload = {
            schema: "org.oscar.training-progress",
            version: 1,
            exportedAt: new Date().toISOString(),
            traineeName: (traineeName || academyOwner || "").trim() || undefined,
            completedLabs: mapToExport,
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        try {
            const a = document.createElement("a");
            a.href = url;
            a.download = "oscar-training-progress.json";
            document.body.appendChild(a);
            a.click();
            a.remove();
        } finally {
            setTimeout(() => URL.revokeObjectURL(url), 1_500);
        }
    };

    const handleImportFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = "";
        if (!file || !onImportCompletedLabs) return;
        file.text()
            .then((text) => {
                const parsed = parseImportedTrainingProgressJson(text);
                if (!parsed) {
                    setFeedbackBanner({ severity: "error", text: ui.certificateImportErrorNotice });
                    return;
                }
                onImportCompletedLabs(parsed.completedLabs);
                setFeedbackBanner({
                    severity: "success",
                    text: ui.certificateImportSuccessNotice(Object.keys(parsed.completedLabs).length),
                });
            })
            .catch(() => {
                setFeedbackBanner({ severity: "error", text: ui.certificateImportErrorNotice });
            });
    };

    return (
        <>
            <Divider sx={{ my: 1.5 }} />

            {/* 1-Page PDF Training Completion Record + Localized Print + JSON Export/Import */}
            <Box
                sx={{
                    p: 1.25,
                    borderRadius: 2,
                    bgcolor: isDark ? "#1e293b" : "#ffffff",
                    border: "1px solid",
                    borderColor: isDark ? "#334155" : "#cbd5e1",
                }}
            >
                <TextField
                    size="small"
                    fullWidth
                    label={ui.traineeNamePlaceholder}
                    value={traineeName}
                    onChange={(e) => {
                        traineeNameDirtyRef.current = true;
                        setTraineeName(e.target.value);
                    }}
                    sx={{ mb: 1 }}
                    slotProps={{
                        htmlInput: { maxLength: 80, "data-testid": "training-trainee-name-input" },
                    }}
                />
                <Stack spacing={0.75}>
                    <Button
                        fullWidth
                        size="small"
                        variant="outlined"
                        startIcon={<DownloadRoundedIcon fontSize="small" />}
                        disabled={busyAction}
                        onClick={() => void handleDownloadCertificate()}
                        data-testid="training-download-certificate-btn"
                        sx={{ textTransform: "none", fontWeight: 600 }}
                    >
                        {ui.certificateButtonLabel}
                    </Button>
                    <Stack direction="row" spacing={0.75} useFlexGap sx={{ flexWrap: "wrap" }}>
                        <Button
                            size="small"
                            variant="text"
                            startIcon={<PrintRoundedIcon fontSize="small" />}
                            disabled={busyAction}
                            onClick={handlePrintLocalizedCertificate}
                            data-testid="training-print-localized-certificate-btn"
                            sx={{ textTransform: "none", fontSize: "0.73rem", flex: "1 1 auto" }}
                        >
                            {ui.certificatePrintHtmlBtn}
                        </Button>
                        <Button
                            size="small"
                            variant="text"
                            startIcon={<FileDownloadOutlinedIcon fontSize="small" />}
                            disabled={busyAction}
                            onClick={handleExportProgressJson}
                            data-testid="training-export-progress-btn"
                            sx={{ textTransform: "none", fontSize: "0.73rem" }}
                        >
                            {ui.certificateExportJsonBtn}
                        </Button>
                        {onImportCompletedLabs && (
                            <>
                                <input
                                    ref={fileInputRef}
                                    type="file"
                                    accept="application/json,.json"
                                    hidden
                                    data-testid="training-import-progress-input"
                                    onChange={handleImportFileChange}
                                />
                                <Button
                                    size="small"
                                    variant="text"
                                    startIcon={<FileUploadOutlinedIcon fontSize="small" />}
                                    disabled={busyAction}
                                    onClick={() => fileInputRef.current?.click()}
                                    data-testid="training-import-progress-btn"
                                    sx={{ textTransform: "none", fontSize: "0.73rem" }}
                                >
                                    {ui.certificateImportJsonBtn}
                                </Button>
                            </>
                        )}
                    </Stack>
                </Stack>
            </Box>
        </>
    );
}
