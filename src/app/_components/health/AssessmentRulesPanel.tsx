"use client";

/*
 * Copyright (c) 2026. Botts Innovative Research, Inc.
 * All Rights Reserved
 */

import React, {useCallback, useEffect, useId, useRef, useState} from "react";
import {
    Box,
    Button,
    Chip,
    CircularProgress,
    Stack,
    Tooltip,
    Typography,
    useTheme,
} from "@mui/material";
import ExtensionRounded from "@mui/icons-material/ExtensionRounded";
import OpenInNewRounded from "@mui/icons-material/OpenInNewRounded";
import RefreshRounded from "@mui/icons-material/RefreshRounded";
import TuneRounded from "@mui/icons-material/TuneRounded";
import Link from "next/link";
import {useLanguage} from "@/app/contexts/LanguageContext";
import {getIntlLocale} from "@/app/utils/LocaleUtils";
import {
    type AssessmentRulesResponse,
    type DiagnosticAdvisorMetadata,
    fetchAssessmentRules,
    type RuleParameterInfo,
    sanitizeTargetForTestId,
} from "@/lib/data/oscar/SubsystemDiagnosticsApi";
import {
    formatAdvisorName,
    formatDiagnosticTimestamp,
    formatDtcTitle,
    formatEquipmentFamily,
    formatRuleDescription,
    formatRuleDisplayName,
} from "@/lib/data/oscar/diagnosticsI18n";
import "./AssessmentRulesPanel.css";

export interface AssessmentRulesPanelProps {
    advisors?: DiagnosticAdvisorMetadata[];
}

function formatParamValue(value: number | boolean | string, unit?: string | null): string {
    if (typeof value === "boolean") {
        return value ? "true" : "false";
    }
    const trimmedUnit = unit?.trim() ?? "";
    if (!trimmedUnit) {
        return String(value);
    }
    if (trimmedUnit === "%") {
        return `${value}%`;
    }
    return `${value} ${trimmedUnit}`;
}

export default function AssessmentRulesPanel({advisors = []}: AssessmentRulesPanelProps) {
    const {language, t} = useLanguage();
    const theme = useTheme();
    const intlLocale = getIntlLocale(language);
    const tableCaptionId = useId();

    const [hasFetched, setHasFetched] = useState(false);
    const [loading, setLoading] = useState(false);
    const [response, setResponse] = useState<AssessmentRulesResponse | null>(null);
    const abortRef = useRef<AbortController | null>(null);

    const loadRules = useCallback(async () => {
        abortRef.current?.abort();
        const controller = new AbortController();
        abortRef.current = controller;
        setLoading(true);
        const payload = await fetchAssessmentRules({
            signal: controller.signal,
            priority: "low",
        });
        if (!controller.signal.aborted) {
            setResponse(payload);
            setHasFetched(true);
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        return () => {
            abortRef.current?.abort();
        };
    }, []);

    const handleToggle = (event: React.SyntheticEvent<HTMLDetailsElement>) => {
        if (event.currentTarget.open && !hasFetched && !loading) {
            void loadRules();
        }
    };

    const rules = response?.rules ?? [];
    const generatedLabel = response?.generatedAt
        ? formatDiagnosticTimestamp(response.generatedAt, intlLocale)
        : null;

    const headerBg = theme.palette.mode === "dark"
        ? "#1f242c"
        : "#f5f7fa";

    const buildParamTooltip = (param: RuleParameterInfo): string => {
        const parts: string[] = [];
        if (param.description) {
            parts.push(param.description);
        }
        if (param.minValue != null && param.maxValue != null) {
            parts.push(t("diagRuleParamRangeSuffix", {
                min: param.minValue,
                max: param.maxValue,
            }));
        }
        return parts.join(" · ");
    };

    return (
        <details
            className="oscar-rules-details"
            data-testid="subsystem-health-rules-panel"
            onToggle={handleToggle}
            style={{
                "--rules-surface-bg": theme.palette.background.paper,
                "--rules-header-bg": headerBg,
                "--rules-border-color": theme.palette.divider,
                "--rules-text-primary": theme.palette.text.primary,
                "--rules-text-secondary": theme.palette.text.secondary,
                "--rules-focus-color": theme.palette.primary.main,
            } as React.CSSProperties}
        >
            <summary
                className="oscar-rules-summary"
                data-testid="subsystem-health-rules-summary"
            >
                <TuneRounded sx={{fontSize: 16}} aria-hidden="true"/>
                <span>{t("diagRulesPanelTitle")}</span>
                {hasFetched && response && (
                    <Typography component="span" variant="caption" sx={{
                        color: "text.secondary"
                    }}>
                        {t("diagRulesCountCompact", {count: rules.length})}
                    </Typography>
                )}
            </summary>

            <div className="oscar-rules-panel-body">
                <Stack spacing={1.5} sx={{pt: 1.25}}>
                    <Stack
                        direction="row"
                        useFlexGap
                        spacing={1}
                        sx={{
                            justifyContent: "space-between",
                            alignItems: "center",
                            flexWrap: "wrap"
                        }}>
                        {advisors.length > 0 ? (
                            <Stack
                                direction="row"
                                spacing={0.75}
                                useFlexGap
                                data-testid="subsystem-health-advisors-list"
                                sx={{
                                    alignItems: "center",
                                    flexWrap: "wrap"
                                }}>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        color: "text.secondary",
                                        fontWeight: 700
                                    }}>
                                    {t("diagRulesAdvisorsHeading")}:
                                </Typography>
                                {advisors.map((adv) => (
                                    <Chip
                                        key={adv.advisorId}
                                        size="small"
                                        variant="outlined"
                                        icon={<ExtensionRounded fontSize="small" aria-hidden="true"/>}
                                        label={formatAdvisorName(adv.advisorId, adv.displayName, t)}
                                        sx={{height: 22, fontSize: "0.72rem"}}
                                    />
                                ))}
                            </Stack>
                        ) : (
                            <Box/>
                        )}
                        <Button
                            component={Link}
                            href="/extensions?tab=diagnostics"
                            size="small"
                            variant="text"
                            startIcon={<ExtensionRounded fontSize="small" aria-hidden="true"/>}
                            endIcon={<OpenInNewRounded fontSize="small" aria-hidden="true"/>}
                            data-testid="assessment-rules-manage-extensions-link"
                            sx={{textTransform: "none", py: 0.25, px: 0.75, minBlockSize: 28}}
                        >
                            {t("diagRulesManageExtensionsBtn")}
                        </Button>
                    </Stack>

                    {loading ? (
                        <Stack
                            direction="row"
                            spacing={1}
                            data-testid="subsystem-health-rules-loading"
                            sx={{
                                alignItems: "center",
                                py: 1
                            }}>
                            <CircularProgress size={16}/>
                            <Typography variant="caption" sx={{
                                color: "text.secondary"
                            }}>
                                {t("diagRulesLoading")}
                            </Typography>
                        </Stack>
                    ) : hasFetched && !response ? (
                        <Typography
                            variant="caption"
                            data-testid="subsystem-health-rules-unavailable"
                            sx={{
                                color: "text.secondary"
                            }}
                        >
                            {t("diagRulesUnavailable")}
                        </Typography>
                    ) : hasFetched && rules.length === 0 ? (
                        <Typography
                            variant="caption"
                            data-testid="subsystem-health-rules-empty"
                            sx={{
                                color: "text.secondary"
                            }}
                        >
                            {t("diagRulesEmpty")}
                        </Typography>
                    ) : hasFetched ? (
                        <Stack spacing={1}>
                            <Stack
                                direction="row"
                                useFlexGap
                                spacing={1}
                                sx={{
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    flexWrap: "wrap"
                                }}>
                                <Typography variant="caption" sx={{
                                    color: "text.secondary"
                                }}>
                                    {generatedLabel ? t("diagLastUpdatedAt", {time: generatedLabel}) : ""}
                                </Typography>
                                <Button
                                    type="button"
                                    size="small"
                                    variant="text"
                                    startIcon={<RefreshRounded fontSize="small" aria-hidden="true"/>}
                                    onClick={() => void loadRules()}
                                    sx={{textTransform: "none", py: 0.25, px: 0.75, minBlockSize: 28}}
                                >
                                    {t("refresh")}
                                </Button>
                            </Stack>

                            <div
                                tabIndex={0}
                                role="region"
                                aria-labelledby={tableCaptionId}
                                className="oscar-rules-table-wrapper"
                            >
                                <table
                                    className="oscar-rules-table"
                                    data-testid="subsystem-health-rules-table"
                                    style={{
                                        "--label-2": JSON.stringify(t("diagRulesColSource")),
                                        "--label-3": JSON.stringify(t("diagRulesColStatus")),
                                        "--label-4": JSON.stringify(t("diagRulesColDtc")),
                                        "--label-5": JSON.stringify(t("diagRulesColParameters")),
                                    } as React.CSSProperties}
                                >
                                    <caption id={tableCaptionId}>
                                        {t("diagRulesTableCaption")}
                                    </caption>
                                    <thead>
                                        <tr>
                                            <th scope="col">{t("diagRulesColRule")}</th>
                                            <th scope="col">{t("diagRulesColSource")}</th>
                                            <th scope="col">{t("diagRulesColStatus")}</th>
                                            <th scope="col">{t("diagRulesColDtc")}</th>
                                            <th scope="col">{t("diagRulesColParameters")}</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {rules.map((rule) => {
                                            const ruleSlug = sanitizeTargetForTestId(rule.ruleId);
                                            const versionedId = rule.version
                                                ? `${rule.ruleId}@${rule.version}`
                                                : rule.ruleId;
                                            const params = Array.isArray(rule.parameters) ? rule.parameters : [];
                                            const families = Array.isArray(rule.supportedFamilies)
                                                ? rule.supportedFamilies
                                                : [];

                                            const ruleTitle = formatRuleDisplayName(rule, t, language);
                                            const ruleDescription = formatRuleDescription(rule, t, language);
                                            const targetDtcTitle = formatDtcTitle(rule.targetDtc, t);

                                            return (
                                                <tr
                                                    key={rule.ruleId}
                                                    data-testid={`assessment-rule-row-${ruleSlug}`}
                                                    style={{opacity: rule.enabled ? 1 : 0.68}}
                                                >
                                                    <th scope="row">
                                                        <Stack spacing={0.35}>
                                                            <Typography variant="body2" sx={{
                                                                fontWeight: 700
                                                            }}>
                                                                {ruleTitle}
                                                            </Typography>
                                                            <Typography
                                                                variant="caption"
                                                                sx={{
                                                                    color: "text.secondary",
                                                                    fontFamily: "monospace",
                                                                    fontSize: "0.7rem"
                                                                }}>
                                                                {versionedId}
                                                            </Typography>
                                                            {ruleDescription && (
                                                                <Typography variant="caption" sx={{
                                                                    color: "text.secondary"
                                                                }}>
                                                                    {ruleDescription}
                                                                </Typography>
                                                            )}
                                                            {families.length > 0 && (
                                                                <Stack
                                                                    direction="row"
                                                                    spacing={0.5}
                                                                    useFlexGap
                                                                    sx={{
                                                                        flexWrap: "wrap",
                                                                        pt: 0.25
                                                                    }}>
                                                                    {families.map((fam) => (
                                                                        <Chip
                                                                            key={fam}
                                                                            size="small"
                                                                            variant="outlined"
                                                                            label={formatEquipmentFamily(fam, t)}
                                                                            sx={{height: 18, fontSize: "0.65rem"}}
                                                                        />
                                                                    ))}
                                                                </Stack>
                                                            )}
                                                        </Stack>
                                                    </th>

                                                    <td>
                                                        {rule.builtIn ? (
                                                            <Chip
                                                                size="small"
                                                                variant="outlined"
                                                                label={t("diagRuleSourceBuiltIn")}
                                                                data-testid="rule-source-builtin"
                                                                sx={{height: 22, fontSize: "0.72rem"}}
                                                            />
                                                        ) : (
                                                            <Chip
                                                                size="small"
                                                                variant="outlined"
                                                                color="primary"
                                                                icon={<ExtensionRounded fontSize="small" aria-hidden="true"/>}
                                                                label={t("diagRuleSourcePlugin")}
                                                                data-testid="rule-source-plugin"
                                                                sx={{height: 22, fontSize: "0.72rem", fontWeight: 600}}
                                                            />
                                                        )}
                                                    </td>

                                                    <td>
                                                        <Chip
                                                            size="small"
                                                            variant="outlined"
                                                            color={rule.enabled ? "success" : "default"}
                                                            label={rule.enabled
                                                                ? t("diagRuleStatusEnabled")
                                                                : t("diagRuleStatusDisabled")}
                                                            data-testid={rule.enabled
                                                                ? "rule-status-enabled"
                                                                : "rule-status-disabled"}
                                                            sx={{height: 22, fontSize: "0.72rem"}}
                                                        />
                                                    </td>

                                                    <td>
                                                        <Stack spacing={0.35} sx={{
                                                            alignItems: "flex-start"
                                                        }}>
                                                            {targetDtcTitle && targetDtcTitle !== rule.targetDtc && (
                                                                <Typography variant="caption" sx={{
                                                                    fontWeight: 600
                                                                }}>
                                                                    {targetDtcTitle}
                                                                </Typography>
                                                            )}
                                                            <Chip
                                                                size="small"
                                                                variant="outlined"
                                                                label={rule.targetDtc}
                                                                sx={{
                                                                    height: 20,
                                                                    fontSize: "0.68rem",
                                                                    fontFamily: "monospace",
                                                                    color: "text.secondary",
                                                                }}
                                                            />
                                                            <Typography
                                                                variant="caption"
                                                                sx={{
                                                                    color: "text.secondary",
                                                                    fontSize: "0.7rem"
                                                                }}>
                                                                {t("diagRulePriorityLabel", {priority: rule.priority})}
                                                            </Typography>
                                                        </Stack>
                                                    </td>

                                                    <td>
                                                        {params.length === 0 ? (
                                                            <Typography variant="caption" sx={{
                                                                color: "text.secondary"
                                                            }}>
                                                                —
                                                            </Typography>
                                                        ) : (
                                                            <Stack spacing={0.5}>
                                                                {params.map((param) => {
                                                                    const effectiveStr = formatParamValue(param.effectiveValue, param.unit);
                                                                    const defaultStr = formatParamValue(param.defaultValue, param.unit);
                                                                    const isOverridden = String(param.effectiveValue) !== String(param.defaultValue);
                                                                    const tip = buildParamTooltip(param);

                                                                    return (
                                                                        <Tooltip key={param.name} title={tip} arrow>
                                                                            <Box
                                                                                component="span"
                                                                                data-testid={`rule-param-${ruleSlug}-${sanitizeTargetForTestId(param.name)}`}
                                                                                sx={{
                                                                                    display: "inline-flex",
                                                                                    alignItems: "baseline",
                                                                                    flexWrap: "wrap",
                                                                                    gap: 0.5,
                                                                                    fontSize: "0.75rem",
                                                                                }}
                                                                            >
                                                                                <Box
                                                                                    component="code"
                                                                                    sx={{
                                                                                        fontFamily: "monospace",
                                                                                        fontSize: "0.72rem",
                                                                                        color: "text.secondary",
                                                                                    }}
                                                                                >
                                                                                    {param.name}:
                                                                                </Box>
                                                                                <Typography
                                                                                    component="span"
                                                                                    variant="caption"
                                                                                    color={isOverridden ? "primary.main" : "text.primary"}
                                                                                    sx={{
                                                                                        fontWeight: 700,
                                                                                        fontVariantNumeric: "tabular-nums"
                                                                                    }}>
                                                                                    {effectiveStr}
                                                                                </Typography>
                                                                                {isOverridden && (
                                                                                    <Typography
                                                                                        component="span"
                                                                                        variant="caption"
                                                                                        sx={{
                                                                                            color: "text.secondary",
                                                                                            fontSize: "0.68rem"
                                                                                        }}>
                                                                                        {t("diagRuleParamDefaultSuffix", {value: defaultStr})}
                                                                                    </Typography>
                                                                                )}
                                                                            </Box>
                                                                        </Tooltip>
                                                                    );
                                                                })}
                                                            </Stack>
                                                        )}
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </Stack>
                    ) : null}
                </Stack>
            </div>
        </details>
    );
}
