import {EventTableData} from "@/lib/data/oscar/TableHelpers";
import {
    adjudicationCodeMarker,
    EML_NON_THREAT_CODE,
    EML_NON_THREAT_MARKER,
    EXTENDED_OCCUPANCY_GAMMA_CODE,
    EXTENDED_OCCUPANCY_GAMMA_MARKER,
} from "@/lib/data/oscar/adjudication/models/AdjudicationConstants";
import {
    extractLatestAdjudicationCode,
    hasEmlNonThreatMarker,
    parseAdjudicationCodeMarker,
} from "@/lib/data/oscar/adjudication/EmlMetadata";
import {
    matchesVehicleIdNormalized,
    VehicleSearchMatchMode,
} from "@/lib/data/oscar/VehicleSearch";

export type EventFilterLogic = "and" | "or";
export type EventFilterField =
    | "node"
    | "laneId"
    | "occupancyCount"
    | "startTime"
    | "endTime"
    | "maxGamma"
    | "maxNeutron"
    | "status"
    | "adjudicatedIds"
    | "adjudicationCode"
    | "vehicleId";
export type EventFilterOperator =
    | "equals"
    | "notEquals"
    | "contains"
    | "startsWith"
    | "greaterThan"
    | "greaterThanOrEqual"
    | "lessThan"
    | "lessThanOrEqual"
    | "between"
    | "isAnyOf"
    | "isEmpty"
    | "isNotEmpty";

export interface EventFilterRule {
    kind: "rule";
    id: string;
    field: EventFilterField;
    operator: EventFilterOperator;
    value: string | string[];
    value2?: string;
}

export interface EventFilterGroup {
    kind: "group";
    id: string;
    logic: EventFilterLogic;
    children: EventFilterNode[];
}

export type EventFilterNode = EventFilterRule | EventFilterGroup;

export interface EventFilterMetadata {
    nodeId: string;
    nodeName: string;
    laneId: string;
}

type CompiledExpression =
    | {kind: "true"}
    | {kind: "false"}
    | {kind: "expression"; value: string};

const TRUE: CompiledExpression = {kind: "true"};
const FALSE: CompiledExpression = {kind: "false"};

export const createEventFilterId = (): string => {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function")
        return crypto.randomUUID();
    return `filter-${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

export const createEventFilterRule = (field: EventFilterField = "status"): EventFilterRule => ({
    kind: "rule",
    id: createEventFilterId(),
    field,
    operator: field === "status" || field === "adjudicatedIds" || field === "adjudicationCode"
        ? "isAnyOf"
        : eventFilterFieldType(field) === "number"
            ? "greaterThanOrEqual"
            : field === "vehicleId"
                ? "contains"
                : "equals",
    value: field === "status" || field === "adjudicatedIds" || field === "adjudicationCode" ? [] : "",
});

export const createEventFilterGroup = (logic: EventFilterLogic = "and"): EventFilterGroup => ({
    kind: "group",
    id: createEventFilterId(),
    logic,
    children: [],
});

export const cloneEventFilter = (filter: EventFilterGroup): EventFilterGroup =>
    JSON.parse(JSON.stringify(filter));

export const countEventFilterRules = (node: EventFilterNode): number => {
    if (node.kind === "rule")
        return isRuleComplete(node) ? 1 : 0;
    return node.children.reduce((count, child) => count + countEventFilterRules(child), 0);
};

export const isRuleComplete = (rule: EventFilterRule): boolean => {
    if (rule.operator === "isEmpty" || rule.operator === "isNotEmpty")
        return true;
    if (Array.isArray(rule.value))
        return rule.value.length > 0;
    if (String(rule.value).trim() === "")
        return false;
    return rule.operator !== "between" || Boolean(rule.value2?.trim());
};

export const eventFilterFieldType = (field: EventFilterField): "metadata" | "string" | "number" | "date" | "enum" => {
    if (field === "node" || field === "laneId") return "metadata";
    if (field === "occupancyCount" || field === "maxGamma" || field === "maxNeutron") return "number";
    if (field === "startTime" || field === "endTime") return "date";
    if (field === "status" || field === "adjudicatedIds" || field === "adjudicationCode") return "enum";
    return "string";
};

export const operatorsForEventFilterField = (field: EventFilterField): EventFilterOperator[] => {
    if (field === "adjudicatedIds")
        return ["equals", "notEquals", "contains", "isAnyOf", "isEmpty", "isNotEmpty"];
    if (field === "adjudicationCode")
        return ["equals", "notEquals", "isAnyOf", "isEmpty", "isNotEmpty"];
    if (field === "vehicleId")
        return ["contains", "equals", "startsWith", "notEquals", "isEmpty", "isNotEmpty"];
    const type = eventFilterFieldType(field);
    if (type === "metadata") return ["equals", "notEquals", "contains", "startsWith", "isAnyOf"];
    if (type === "number") return ["greaterThanOrEqual", "lessThanOrEqual", "between", "equals"];
    if (type === "date") return ["greaterThan", "lessThan", "between"];
    if (type === "enum") return ["equals", "notEquals", "isAnyOf"];
    return ["equals", "notEquals", "contains", "startsWith", "isEmpty", "isNotEmpty"];
};

const normalizeAdjudicationCodeToken = (raw: unknown): number | null => {
    const markerCode = parseAdjudicationCodeMarker(raw);
    if (markerCode !== null) return markerCode;
    const trimmed = String(raw ?? "").trim();
    if (!trimmed) return null;
    const lower = trimmed.toLocaleLowerCase();
    if (lower === EML_NON_THREAT_MARKER || lower === "eml non-threat") {
        return EML_NON_THREAT_CODE;
    }
    if (lower === EXTENDED_OCCUPANCY_GAMMA_MARKER || lower === "extended occupancy gamma alarm") {
        return EXTENDED_OCCUPANCY_GAMMA_CODE;
    }
    if (!/^\d+$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    return Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : null;
};

const quote = (value: unknown): string => `'${String(value).split("'").join("''")}'`;

const combineExpressions = (logic: EventFilterLogic, expressions: CompiledExpression[]): CompiledExpression => {
    if (expressions.length === 0) return TRUE;
    if (logic === "and") {
        if (expressions.some(expression => expression.kind === "false")) return FALSE;
        const remaining = expressions.filter(expression => expression.kind !== "true") as Array<{kind: "expression"; value: string}>;
        if (remaining.length === 0) return TRUE;
        if (remaining.length === 1) return remaining[0];
        return {kind: "expression", value: remaining.map(expression => `(${expression.value})`).join(" AND ")};
    }

    if (expressions.some(expression => expression.kind === "true")) return TRUE;
    const remaining = expressions.filter(expression => expression.kind !== "false") as Array<{kind: "expression"; value: string}>;
    if (remaining.length === 0) return FALSE;
    if (remaining.length === 1) return remaining[0];
    return {kind: "expression", value: remaining.map(expression => `(${expression.value})`).join(" OR ")};
};

const compareString = (actual: string, operator: EventFilterOperator, rawExpected: string | string[]): boolean => {
    const normalizedActual = actual.toLocaleLowerCase();
    const expectedValues = (Array.isArray(rawExpected) ? rawExpected : [rawExpected])
        .map(value => String(value).toLocaleLowerCase());
    const expected = expectedValues[0] ?? "";
    switch (operator) {
        case "equals": return normalizedActual === expected;
        case "notEquals": return normalizedActual !== expected;
        case "contains": return normalizedActual.includes(expected);
        case "startsWith": return normalizedActual.startsWith(expected);
        case "isAnyOf": return expectedValues.includes(normalizedActual);
        case "isEmpty": return normalizedActual.length === 0;
        case "isNotEmpty": return normalizedActual.length > 0;
        default: return false;
    }
};

const metadataValue = (field: EventFilterField, metadata: EventFilterMetadata): string | null => {
    if (field === "node") return metadata.nodeName || metadata.nodeId;
    if (field === "laneId") return metadata.laneId;
    return null;
};

const statusExpression = (status: string): string => {
    switch (status) {
        case "Gamma": return "gammaAlarm=true AND neutronAlarm=false";
        case "Neutron": return "gammaAlarm=false AND neutronAlarm=true";
        case "Gamma & Neutron": return "gammaAlarm=true AND neutronAlarm=true";
        case "None": return "gammaAlarm=false AND neutronAlarm=false";
        default: return `alarmCategoryCode=${quote(status)}`;
    }
};

const compileRule = (rule: EventFilterRule, metadata: EventFilterMetadata): CompiledExpression => {
    if (!isRuleComplete(rule)) return TRUE;

    const meta = metadataValue(rule.field, metadata);
    if (meta !== null)
        return compareString(meta, rule.operator, rule.value) ? TRUE : FALSE;

    // Occupancy observations do not store vehicleId directly in their binary DataBlock;
    // vehicleId is resolved across Adjudication and vehicleOcr streams and evaluated client-side.
    if (rule.field === "vehicleId") {
        return TRUE;
    }

    if (rule.field === "status") {
        const values = Array.isArray(rule.value) ? rule.value : [rule.value];
        const expression = values.map(statusExpression).map(value => `(${value})`).join(" OR ");
        if (rule.operator === "notEquals") {
            const excluded = String(values[0]);
            const alternatives = ["None", "Gamma", "Neutron", "Gamma & Neutron"]
                .filter(value => value !== excluded)
                .map(statusExpression)
                .map(value => `(${value})`)
                .join(" OR ");
            return {kind: "expression", value: alternatives};
        }
        return {kind: "expression", value: expression};
    }

    if (rule.field === "adjudicatedIds") {
        if (rule.operator === "isEmpty")
            return {kind: "expression", value: "adjudicatedIdsCount=0"};
        if (rule.operator === "isNotEmpty")
            return {kind: "expression", value: "adjudicatedIdsCount>0"};

        const emlExpr = `adjudicatedIdsCount>0 AND adjudicatedIds=${quote(EML_NON_THREAT_MARKER)}`;
        const nonEmlExpr = `(adjudicatedIdsCount=0 OR adjudicatedIds!=${quote(EML_NON_THREAT_MARKER)})`;
        const isEmlToken = (raw: unknown): boolean => {
            const normalized = String(raw ?? "").trim().toLocaleLowerCase();
            return normalized === "eml non-threat" || normalized === EML_NON_THREAT_MARKER;
        };

        if (rule.operator === "notEquals") {
            const excluded = Array.isArray(rule.value) ? rule.value[0] : rule.value;
            if (isEmlToken(excluded))
                return {kind: "expression", value: nonEmlExpr};
            const norm = String(excluded ?? "").trim().toLocaleLowerCase();
            if (norm === "yes") return {kind: "expression", value: "adjudicatedIdsCount=0"};
            if (norm === "no") return {kind: "expression", value: "adjudicatedIdsCount>0"};
            return TRUE;
        }

        if (rule.operator === "contains") {
            const needle = String(Array.isArray(rule.value) ? rule.value[0] ?? "" : rule.value)
                .trim()
                .toLocaleLowerCase();
            const yesMatch = "yes".includes(needle);
            const noMatch = "no".includes(needle);
            const emlMatch = needle.length >= 3 && (
                "eml non-threat".includes(needle) ||
                EML_NON_THREAT_MARKER.includes(needle)
            );
            if (yesMatch && noMatch) return TRUE;
            if (yesMatch) return {kind: "expression", value: "adjudicatedIdsCount>0"};
            if (noMatch && !emlMatch) return {kind: "expression", value: "adjudicatedIdsCount=0"};
            if (emlMatch && !noMatch) return {kind: "expression", value: emlExpr};
            if (noMatch && emlMatch) return {kind: "expression", value: `(adjudicatedIdsCount=0) OR (${emlExpr})`};
            return FALSE;
        }

        const rawList = Array.isArray(rule.value) ? rule.value : [rule.value];
        const wantsYes = rawList.some(item => String(item).trim().toLocaleLowerCase() === "yes");
        const wantsNo = rawList.some(item => String(item).trim().toLocaleLowerCase() === "no");
        const wantsEml = rawList.some(isEmlToken);

        if (wantsYes && wantsNo) return TRUE;
        if (wantsYes) return {kind: "expression", value: "adjudicatedIdsCount>0"};
        if (wantsNo && wantsEml) {
            return {kind: "expression", value: `(adjudicatedIdsCount=0) OR (${emlExpr})`};
        }
        if (wantsNo) return {kind: "expression", value: "adjudicatedIdsCount=0"};
        if (wantsEml) return {kind: "expression", value: emlExpr};
        return FALSE;
    }

    if (rule.field === "adjudicationCode") {
        if (rule.operator === "isEmpty")
            return {kind: "expression", value: "adjudicatedIdsCount=0"};
        if (rule.operator === "isNotEmpty")
            return {kind: "expression", value: "adjudicatedIdsCount>0"};

        if (rule.operator === "notEquals") {
            const excluded = normalizeAdjudicationCodeToken(Array.isArray(rule.value) ? rule.value[0] : rule.value);
            if (excluded === null) return TRUE;
            return {
                kind: "expression",
                value: `(adjudicatedIdsCount=0 OR adjudicatedIds!=${quote(adjudicationCodeMarker(excluded))})`,
            };
        }

        const rawList = Array.isArray(rule.value) ? rule.value : [rule.value];
        const codes = Array.from(new Set(
            rawList
                .map(normalizeAdjudicationCodeToken)
                .filter((code): code is number => code !== null),
        ));
        if (codes.length === 0) return FALSE;
        if (codes.length === 1) {
            return {
                kind: "expression",
                value: `adjudicatedIdsCount>0 AND adjudicatedIds=${quote(adjudicationCodeMarker(codes[0]))}`,
            };
        }
        const disjuncts = codes
            .map(code => `(adjudicatedIds=${quote(adjudicationCodeMarker(code))})`)
            .join(" OR ");
        return {
            kind: "expression",
            value: `adjudicatedIdsCount>0 AND (${disjuncts})`,
        };
    }

    const property = rule.field;
    const rawValue = Array.isArray(rule.value) ? rule.value[0] : rule.value;
    const fieldType = eventFilterFieldType(rule.field);
    const normalizeValue = (input: string): string => {
        if (fieldType === "number") return String(Number(input));
        if (fieldType === "date") {
            const timestamp = new Date(input);
            return quote(Number.isNaN(timestamp.getTime()) ? input : timestamp.toISOString());
        }
        return quote(input);
    };
    const value = normalizeValue(String(rawValue));
    const value2 = normalizeValue(String(rule.value2 ?? ""));

    switch (rule.operator) {
        case "equals": return {kind: "expression", value: `${property}=${value}`};
        case "notEquals": return {kind: "expression", value: `${property}!=${value}`};
        case "greaterThan": return {kind: "expression", value: `${property}>${value}`};
        case "greaterThanOrEqual": return {kind: "expression", value: `${property}>=${value}`};
        case "lessThan": return {kind: "expression", value: `${property}<${value}`};
        case "lessThanOrEqual": return {kind: "expression", value: `${property}<=${value}`};
        case "between": return {kind: "expression", value: `${property}>=${value} AND ${property}<=${value2}`};
        case "contains": return {kind: "expression", value: `${property} LIKE ${quote(`%${rawValue}%`)}`};
        case "startsWith": return {kind: "expression", value: `${property} LIKE ${quote(`${rawValue}%`)}`};
        case "isEmpty": return {kind: "expression", value: `(${property}='' OR ${property} IS NULL)`};
        case "isNotEmpty": return {kind: "expression", value: `${property}!=''`};
        case "isAnyOf": {
            const values = (Array.isArray(rule.value) ? rule.value : [rule.value]).map(item => `${property}=${quote(item)}`);
            return {kind: "expression", value: values.map(item => `(${item})`).join(" OR ")};
        }
        default: return TRUE;
    }
};

const compileNode = (node: EventFilterNode, metadata: EventFilterMetadata): CompiledExpression => {
    if (node.kind === "rule") return compileRule(node, metadata);
    return combineExpressions(node.logic, node.children.map(child => compileNode(child, metadata)));
};

/**
 * Compiles a nested filter for a specific lane. Metadata predicates collapse
 * to true/false, leaving only result-component predicates for SensorHub.
 */
export const compileEventFilterForLane = (
    filter: EventFilterGroup,
    metadata: EventFilterMetadata,
): string | null | false => {
    const compiled = compileNode(filter, metadata);
    if (compiled.kind === "false") return false;
    if (compiled.kind === "true") return null;
    return compiled.value;
};

const numericCompare = (actual: number, operator: EventFilterOperator, value: string, value2?: string): boolean => {
    const expected = Number(value);
    const expected2 = Number(value2);
    if (!Number.isFinite(actual) || !Number.isFinite(expected)) return false;
    switch (operator) {
        case "equals": return actual === expected;
        case "notEquals": return actual !== expected;
        case "greaterThan": return actual > expected;
        case "greaterThanOrEqual": return actual >= expected;
        case "lessThan": return actual < expected;
        case "lessThanOrEqual": return actual <= expected;
        case "between": return Number.isFinite(expected2) && actual >= expected && actual <= expected2;
        default: return false;
    }
};

const evaluateRule = (rule: EventFilterRule, event: EventTableData, metadata: EventFilterMetadata): boolean => {
    if (!isRuleComplete(rule)) return true;
    const meta = metadataValue(rule.field, metadata);
    if (meta !== null) return compareString(meta, rule.operator, rule.value);

    if (rule.field === "status") return compareString(event.status ?? "", rule.operator, rule.value);
    if (rule.field === "vehicleId") {
        const expected = Array.isArray(rule.value) ? rule.value[0] ?? "" : rule.value;
        return matchesVehicleIdNormalized(
            event.vehicleId ?? "",
            rule.operator as VehicleSearchMatchMode,
            expected,
        );
    }
    if (rule.field === "adjudicatedIds") {
        const hasAdjudication = (event.adjudicatedIds?.length ?? 0) > 0;
        const isEmlNonThreat = hasEmlNonThreatMarker(event.adjudicatedIds);
        if (rule.operator === "isEmpty") return !hasAdjudication;
        if (rule.operator === "isNotEmpty") return hasAdjudication;

        const isEmlToken = (raw: unknown): boolean => {
            const normalized = String(raw ?? "").trim().toLocaleLowerCase();
            return normalized === "eml non-threat" || normalized === EML_NON_THREAT_MARKER;
        };

        if (rule.operator === "notEquals") {
            const excluded = Array.isArray(rule.value) ? rule.value[0] : rule.value;
            if (isEmlToken(excluded)) return !isEmlNonThreat;
            const norm = String(excluded ?? "").trim().toLocaleLowerCase();
            if (norm === "yes") return !hasAdjudication;
            if (norm === "no") return hasAdjudication;
            return true;
        }

        if (rule.operator === "contains") {
            const needle = String(Array.isArray(rule.value) ? rule.value[0] ?? "" : rule.value)
                .trim()
                .toLocaleLowerCase();
            const yesMatch = "yes".includes(needle);
            const noMatch = "no".includes(needle);
            const emlMatch = needle.length >= 3 && (
                "eml non-threat".includes(needle) ||
                EML_NON_THREAT_MARKER.includes(needle)
            );
            return (yesMatch && hasAdjudication)
                || (noMatch && !hasAdjudication)
                || (emlMatch && isEmlNonThreat);
        }

        const rawList = Array.isArray(rule.value) ? rule.value : [rule.value];
        const wantsYes = rawList.some(item => String(item).trim().toLocaleLowerCase() === "yes");
        const wantsNo = rawList.some(item => String(item).trim().toLocaleLowerCase() === "no");
        const wantsEml = rawList.some(isEmlToken);
        return (wantsYes && hasAdjudication)
            || (wantsNo && !hasAdjudication)
            || (wantsEml && isEmlNonThreat);
    }
    if (rule.field === "adjudicationCode") {
        const hasAdjudication = (event.adjudicatedIds?.length ?? 0) > 0;
        if (rule.operator === "isEmpty") return !hasAdjudication;
        if (rule.operator === "isNotEmpty") return hasAdjudication;

        const latestCode = extractLatestAdjudicationCode(event.adjudicatedIds);
        if (rule.operator === "notEquals") {
            const excluded = normalizeAdjudicationCodeToken(Array.isArray(rule.value) ? rule.value[0] : rule.value);
            return excluded === null ? true : latestCode !== excluded;
        }

        const rawList = Array.isArray(rule.value) ? rule.value : [rule.value];
        const codes = rawList
            .map(normalizeAdjudicationCodeToken)
            .filter((code): code is number => code !== null);
        return latestCode !== null && codes.includes(latestCode);
    }
    if (rule.field === "startTime" || rule.field === "endTime") {
        const actual = new Date(event[rule.field]).getTime();
        const first = new Date(Array.isArray(rule.value) ? rule.value[0] : rule.value).getTime();
        const second = rule.value2 ? new Date(rule.value2).getTime() : undefined;
        return numericCompare(actual, rule.operator, String(first), second === undefined ? undefined : String(second));
    }
    if (rule.field === "occupancyCount" || rule.field === "maxGamma" || rule.field === "maxNeutron") {
        const rawActual = event[rule.field];
        if (rawActual === null || rawActual === undefined)
            return rule.operator === "notEquals";
        const actual = Number(rawActual);
        return numericCompare(actual, rule.operator, String(Array.isArray(rule.value) ? rule.value[0] : rule.value), rule.value2);
    }
    return true;
};

export const eventMatchesFilter = (
    filter: EventFilterGroup,
    event: EventTableData,
    metadata: EventFilterMetadata,
): boolean => {
    const visit = (node: EventFilterNode): boolean => {
        if (node.kind === "rule") return evaluateRule(node, event, metadata);
        if (node.children.length === 0) return true;
        const values = node.children.map(visit);
        return node.logic === "and" ? values.every(Boolean) : values.some(Boolean);
    };
    return visit(filter);
};

export const combineServerFilters = (...filters: Array<string | null | undefined>): string =>
    filters.filter(Boolean).map(filter => `(${filter})`).join(" AND ");

export const eventSelectionKey = (event: EventTableData): string =>
    `${event.parentNode}\u001f${event.occupancyObsId || `${event.laneId}\u001f${event.startTime}\u001f${event.endTime}`}`;

export const hasVehicleIdFilterRule = (node: EventFilterNode): boolean => {
    if (node.kind === "rule") {
        return node.field === "vehicleId" && isRuleComplete(node);
    }
    return node.children.some(hasVehicleIdFilterRule);
};

export const extractPrimaryVehicleIdRule = (
    filter: EventFilterGroup,
): {value: string; matchMode: VehicleSearchMatchMode} | null => {
    const supportedModes = new Set<string>([
        "equals",
        "contains",
        "startsWith",
        "notEquals",
        "isNotEmpty",
    ]);

    const findPositiveRule = (node: EventFilterNode): EventFilterRule | null => {
        if (node.kind === "rule") {
            if (
                node.field === "vehicleId"
                && isRuleComplete(node)
                && supportedModes.has(node.operator)
            ) {
                return node;
            }
            return null;
        }
        if (node.logic !== "and") {
            if (node.children.length === 1) {
                return findPositiveRule(node.children[0]);
            }
            return null;
        }
        for (const child of node.children) {
            const match = findPositiveRule(child);
            if (match) return match;
        }
        return null;
    };

    const rule = findPositiveRule(filter);
    if (!rule) return null;
    const rawVal = Array.isArray(rule.value) ? String(rule.value[0] ?? "") : String(rule.value ?? "");
    return {
        value: rawVal,
        matchMode: rule.operator as VehicleSearchMatchMode,
    };
};

export const FILTER_PHENOMENON_TIME_PAD_MS = 2 * 60 * 1000;

export interface ExtractedPhenomenonTimeBounds {
    minMs?: number;
    maxMs?: number;
}

const parseFilterDateMs = (raw: string | string[] | undefined): number | null => {
    const candidate = Array.isArray(raw) ? raw[0] : raw;
    if (candidate === undefined || candidate === null) return null;
    const trimmed = String(candidate).trim();
    if (!trimmed) return null;
    const ms = new Date(trimmed).getTime();
    return Number.isFinite(ms) ? ms : null;
};

/**
 * Extracts safe conjunctive (`AND`) `startTime`/`endTime` bounds from an
 * `EventFilterGroup`, padded by `[-padMs, +padMs]` (default ±2 minutes), so
 * `/event-log` and `/lane-view` ConSys queries can pass `phenomenonTime` and
 * prune 10-year Parquet generations without excluding boundary occupancies.
 * Multi-branch `OR` groups are intentionally skipped so disjunctions never drop rows.
 */
export const extractFilterPhenomenonTimeBounds = (
    filter: EventFilterGroup,
    padMs = FILTER_PHENOMENON_TIME_PAD_MS,
): ExtractedPhenomenonTimeBounds | null => {
    let rawMinMs: number | undefined;
    let rawMaxMs: number | undefined;

    const tightenMin = (ms: number | null) => {
        if (ms === null) return;
        rawMinMs = rawMinMs === undefined ? ms : Math.max(rawMinMs, ms);
    };

    const tightenMax = (ms: number | null) => {
        if (ms === null) return;
        rawMaxMs = rawMaxMs === undefined ? ms : Math.min(rawMaxMs, ms);
    };

    const visitConjunctive = (node: EventFilterNode) => {
        if (node.kind === "group") {
            if (node.logic === "and") {
                for (const child of node.children) {
                    visitConjunctive(child);
                }
            } else if (node.children.length === 1) {
                visitConjunctive(node.children[0]);
            }
            return;
        }

        if ((node.field !== "startTime" && node.field !== "endTime") || !isRuleComplete(node)) {
            return;
        }

        switch (node.operator) {
            case "greaterThan":
            case "greaterThanOrEqual":
                tightenMin(parseFilterDateMs(node.value));
                break;
            case "lessThan":
            case "lessThanOrEqual":
                tightenMax(parseFilterDateMs(node.value));
                break;
            case "between":
                tightenMin(parseFilterDateMs(node.value));
                tightenMax(parseFilterDateMs(node.value2));
                break;
            case "equals": {
                const exactMs = parseFilterDateMs(node.value);
                tightenMin(exactMs);
                tightenMax(exactMs);
                break;
            }
            case "isAnyOf": {
                const rawList = Array.isArray(node.value) ? node.value : [node.value];
                const parsedList = rawList.map(item => parseFilterDateMs(item));
                if (parsedList.length > 0 && parsedList.every((ms): ms is number => ms !== null)) {
                    tightenMin(Math.min(...parsedList));
                    tightenMax(Math.max(...parsedList));
                }
                break;
            }
            default:
                break;
        }
    };

    visitConjunctive(filter);

    if (rawMinMs === undefined && rawMaxMs === undefined) {
        return null;
    }

    const safePadMs = Number.isFinite(padMs) && padMs >= 0 ? padMs : FILTER_PHENOMENON_TIME_PAD_MS;
    const minMs = rawMinMs !== undefined ? Math.max(0, rawMinMs - safePadMs) : undefined;
    const maxMs = rawMaxMs !== undefined ? rawMaxMs + safePadMs : undefined;

    if (minMs !== undefined && maxMs !== undefined && minMs > maxMs) {
        return null;
    }

    return {
        ...(minMs !== undefined ? {minMs} : {}),
        ...(maxMs !== undefined ? {maxMs} : {}),
    };
};

export const formatPhenomenonTimeRange = (
    bounds: ExtractedPhenomenonTimeBounds | null,
): string | undefined => {
    if (!bounds) return undefined;
    const startIso = bounds.minMs !== undefined ? new Date(bounds.minMs).toISOString() : "..";
    const endIso = bounds.maxMs !== undefined ? new Date(bounds.maxMs).toISOString() : "..";
    if (startIso === ".." && endIso === "..") return undefined;
    return `${startIso}/${endIso}`;
};

export const formatFilterPhenomenonTime = (
    filter: EventFilterGroup,
    padMs = FILTER_PHENOMENON_TIME_PAD_MS,
): string | undefined => formatPhenomenonTimeRange(extractFilterPhenomenonTimeBounds(filter, padMs));
