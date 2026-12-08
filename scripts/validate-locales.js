#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');

const PACK_FILES = [
    'ui.json',
    'diagnostics.json',
    'rules.json',
    'help.json',
    'training.json',
    'admin.json',
];

const UI_TIER_MIN_COVERAGE = 0.95;
const LOCALE_CODE_RE = /^[a-z]{2,3}(?:-[A-Za-z0-9]+)?$/;

function flattenStrings(value, prefix = '', out = {}) {
    if (typeof value === 'string') {
        out[prefix] = value;
        return out;
    }
    if (Array.isArray(value)) {
        value.forEach((item, index) => {
            flattenStrings(item, `${prefix}[${index}]`, out);
        });
        return out;
    }
    if (value && typeof value === 'object') {
        for (const [key, child] of Object.entries(value)) {
            flattenStrings(child, prefix ? `${prefix}.${key}` : key, out);
        }
    }
    return out;
}

/**
 * Extracts single-brace template placeholders (`{name}`), ignoring double-brace
 * icon tokens such as `{{icon:dashboard}}`.
 */
function extractPlaceholders(value) {
    return [...value.matchAll(/(?<!\{)\{([A-Za-z0-9_]+)\}(?!\})/g)]
        .map((match) => match[1])
        .sort()
        .join(',');
}

function validateRegistry(registryPath, errors) {
    if (!fs.existsSync(registryPath)) {
        errors.push(`Missing locale registry file: ${registryPath}`);
        return [];
    }
    let parsed;
    try {
        parsed = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
    } catch (err) {
        errors.push(`Invalid JSON in registry.json: ${err.message}`);
        return [];
    }
    if (!Array.isArray(parsed) || parsed.length === 0) {
        errors.push('registry.json must be a non-empty JSON array.');
        return [];
    }

    const seenCodes = new Set();
    let hasEnglish = false;

    for (const [idx, entry] of parsed.entries()) {
        const label = `registry.json[${idx}]`;
        if (!entry || typeof entry !== 'object') {
            errors.push(`${label}: entry must be an object`);
            continue;
        }
        if (typeof entry.code !== 'string' || !LOCALE_CODE_RE.test(entry.code)) {
            errors.push(`${label}: invalid locale code "${entry.code}"`);
            continue;
        }
        if (seenCodes.has(entry.code)) {
            errors.push(`${label}: duplicate locale code "${entry.code}"`);
        }
        seenCodes.add(entry.code);

        if (typeof entry.nativeName !== 'string' || !entry.nativeName.trim()) {
            errors.push(`${label} (${entry.code}): nativeName must be a non-empty string`);
        }
        if (typeof entry.englishName !== 'string' || !entry.englishName.trim()) {
            errors.push(`${label} (${entry.code}): englishName must be a non-empty string`);
        }
        if (entry.dir !== 'ltr' && entry.dir !== 'rtl') {
            errors.push(`${label} (${entry.code}): dir must be "ltr" or "rtl"`);
        }
        if (entry.tier !== 'full' && entry.tier !== 'ui') {
            errors.push(`${label} (${entry.code}): tier must be "full" or "ui"`);
        }
        if (typeof entry.dayjsLocale !== 'string' || !entry.dayjsLocale.trim()) {
            errors.push(`${label} (${entry.code}): dayjsLocale must be a non-empty string`);
        }
        for (const boolField of ['hasManual', 'hasPdfManual', 'hasVideoCaptions']) {
            if (typeof entry[boolField] !== 'boolean') {
                errors.push(`${label} (${entry.code}): ${boolField} must be a boolean`);
            }
        }
        if (entry.code === 'en') {
            hasEnglish = true;
            if (entry.tier !== 'full' || entry.dir !== 'ltr') {
                errors.push('registry.json: "en" must have tier="full" and dir="ltr"');
            }
        }
    }

    if (!hasEnglish) {
        errors.push('registry.json must include the base "en" locale.');
    }

    return parsed;
}

function validateLocaleDirectory(localeDirectory) {
    const errors = [];
    const warnings = [];
    const registryPath = path.join(localeDirectory, 'registry.json');
    const registry = validateRegistry(registryPath, errors);
    if (errors.length > 0) {
        return { errors, warnings, stats: null };
    }

    // Load canonical English baseline across all 6 packs
    const englishPacks = {};
    const englishFlat = {};
    const englishKeySets = {};
    let totalEnglishLeaves = 0;

    for (const packFile of PACK_FILES) {
        const enPath = path.join(localeDirectory, 'en', packFile);
        if (!fs.existsSync(enPath)) {
            errors.push(`en/${packFile}: missing canonical English pack`);
            continue;
        }
        let parsed;
        try {
            parsed = JSON.parse(fs.readFileSync(enPath, 'utf8'));
        } catch (err) {
            errors.push(`en/${packFile}: invalid JSON (${err.message})`);
            continue;
        }
        if (packFile === 'rules.json') {
            if (!parsed.rules || typeof parsed.rules !== 'object' || !parsed.units || typeof parsed.units !== 'object') {
                errors.push('en/rules.json: must contain top-level "rules" and "units" objects');
            }
        }
        const flat = flattenStrings(parsed);
        for (const [key, val] of Object.entries(flat)) {
            if (typeof val !== 'string' || !val.trim()) {
                errors.push(`en/${packFile}: "${key}" must be a non-empty string`);
            }
        }
        englishPacks[packFile] = parsed;
        englishFlat[packFile] = flat;
        englishKeySets[packFile] = new Set(Object.keys(flat));
        totalEnglishLeaves += Object.keys(flat).length;
    }

    if (errors.length > 0) {
        return { errors, warnings, stats: null };
    }

    const packCounts = Object.fromEntries(
        PACK_FILES.map((pf) => [pf, Object.keys(englishFlat[pf]).length]),
    );

    for (const entry of registry) {
        const locale = entry.code;
        if (locale === 'en') continue;

        let localeTotalPresent = 0;

        for (const packFile of PACK_FILES) {
            const packPath = path.join(localeDirectory, locale, packFile);
            if (!fs.existsSync(packPath)) {
                errors.push(`${locale}/${packFile}: missing locale pack file`);
                continue;
            }
            let parsed;
            try {
                parsed = JSON.parse(fs.readFileSync(packPath, 'utf8'));
            } catch (err) {
                errors.push(`${locale}/${packFile}: invalid JSON (${err.message})`);
                continue;
            }
            if (packFile === 'rules.json') {
                if (!parsed.rules || typeof parsed.rules !== 'object' || !parsed.units || typeof parsed.units !== 'object') {
                    errors.push(`${locale}/rules.json: must contain top-level "rules" and "units" objects`);
                }
            }

            const enMap = englishFlat[packFile];
            const enKeySet = englishKeySets[packFile];
            const flat = flattenStrings(parsed);

            // Check unknown keys, non-empty values, and placeholder parity
            for (const [key, value] of Object.entries(flat)) {
                if (!enKeySet.has(key)) {
                    errors.push(`${locale}/${packFile}: unexpected key "${key}"`);
                    continue;
                }
                if (typeof value !== 'string' || !value.trim()) {
                    errors.push(`${locale}/${packFile}: "${key}" must be a non-empty string`);
                    continue;
                }
                if (extractPlaceholders(value) !== extractPlaceholders(enMap[key])) {
                    errors.push(
                        `${locale}/${packFile}: placeholders for "${key}" (${extractPlaceholders(value) || 'none'}) do not match English (${extractPlaceholders(enMap[key]) || 'none'})`,
                    );
                }
            }

            // Check missing keys according to tier
            const missingKeys = [];
            for (const enKey of enKeySet) {
                if (enKey in flat) {
                    localeTotalPresent += 1;
                } else {
                    missingKeys.push(enKey);
                }
            }

            if (entry.tier === 'full') {
                for (const missing of missingKeys) {
                    errors.push(`${locale}/${packFile}: missing key "${missing}" (required for tier="full")`);
                }
            } else {
                const packCoverage = enKeySet.size === 0 ? 1 : (enKeySet.size - missingKeys.length) / enKeySet.size;
                if (missingKeys.length > 0) {
                    const preview = missingKeys.slice(0, 5).join(', ');
                    const suffix = missingKeys.length > 5 ? `, +${missingKeys.length - 5} more` : '';
                    warnings.push(
                        `${locale}/${packFile} (tier="ui"): ${missingKeys.length} missing key(s) (${(packCoverage * 100).toFixed(1)}% coverage): ${preview}${suffix}`,
                    );
                }
                if (packCoverage < UI_TIER_MIN_COVERAGE) {
                    errors.push(
                        `${locale}/${packFile} (tier="ui"): coverage ${(packCoverage * 100).toFixed(1)}% is below required ${(UI_TIER_MIN_COVERAGE * 100).toFixed(0)}% threshold`,
                    );
                }
            }
        }

        if (entry.tier === 'ui' && totalEnglishLeaves > 0) {
            const overallCoverage = localeTotalPresent / totalEnglishLeaves;
            if (overallCoverage < UI_TIER_MIN_COVERAGE) {
                errors.push(
                    `${locale} (tier="ui"): overall coverage ${(overallCoverage * 100).toFixed(1)}% is below required ${(UI_TIER_MIN_COVERAGE * 100).toFixed(0)}% threshold`,
                );
            }
        }
    }

    return {
        errors,
        warnings,
        stats: {
            locales: registry.map((r) => `${r.code}[${r.tier}/${r.dir}]`),
            packCounts,
            totalEnglishLeaves,
        },
    };
}

function runSelfTest() {
    const assert = require('assert');
    const os = require('os');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oscar-locale-validate-test-'));

    try {
        const writeJson = (rel, obj) => {
            const p = path.join(tmpDir, rel);
            fs.mkdirSync(path.dirname(p), { recursive: true });
            fs.writeFileSync(p, JSON.stringify(obj, null, 2), 'utf8');
        };

        const enUi = Object.fromEntries(Array.from({ length: 25 }, (_, i) => [`k${i}`, `Value {n} #${i}`]));
        const enDiag = { diagTest: 'Diag {x}' };
        const enRules = { rules: { 'oscar.builtin.sample': { displayName: 'Sample', description: 'Desc', params: { p1: 'P1' } } }, units: { '%': '%' } };
        const enHelp = { helpDialog: { content: { dialogTitle: 'Help {{icon:dashboard}}' } } };
        const enTraining = { coachUi: { sandboxBadge: 'SANDBOX' } };
        const enAdmin = { overflowTabs: { defaultMoreLabel: 'More tabs' } };

        const writeFullLocale = (code, uiOverrides = {}) => {
            writeJson(`${code}/ui.json`, { ...enUi, ...uiOverrides });
            writeJson(`${code}/diagnostics.json`, enDiag);
            writeJson(`${code}/rules.json`, enRules);
            writeJson(`${code}/help.json`, enHelp);
            writeJson(`${code}/training.json`, enTraining);
            writeJson(`${code}/admin.json`, enAdmin);
        };

        writeFullLocale('en');
        writeFullLocale('es');
        // UI tier locale missing 1 of 25 keys (96% coverage -> should pass with warning)
        const arUi = { ...enUi };
        delete arUi.k24;
        writeJson('ar/ui.json', arUi);
        writeJson('ar/diagnostics.json', enDiag);
        writeJson('ar/rules.json', enRules);
        writeJson('ar/help.json', enHelp);
        writeJson('ar/training.json', enTraining);
        writeJson('ar/admin.json', enAdmin);

        writeJson('registry.json', [
            { code: 'en', nativeName: 'English', englishName: 'English', dir: 'ltr', tier: 'full', dayjsLocale: 'en', hasManual: true, hasPdfManual: true, hasVideoCaptions: true },
            { code: 'es', nativeName: 'Español', englishName: 'Spanish', dir: 'ltr', tier: 'full', dayjsLocale: 'es', hasManual: true, hasPdfManual: true, hasVideoCaptions: true },
            { code: 'ar', nativeName: 'العربية', englishName: 'Arabic', dir: 'rtl', tier: 'ui', dayjsLocale: 'ar', hasManual: true, hasPdfManual: false, hasVideoCaptions: true },
        ]);

        const passRes = validateLocaleDirectory(tmpDir);
        assert.strictEqual(passRes.errors.length, 0, `Expected pass, got: ${passRes.errors.join('; ')}`);
        assert.strictEqual(passRes.warnings.length, 1, 'Expected 1 warning for missing ui-tier key');

        // Corrupt placeholder in ar -> must fail
        writeJson('ar/ui.json', { ...arUi, k0: 'Broken {wrongPlaceholder}' });
        const phFail = validateLocaleDirectory(tmpDir);
        assert(phFail.errors.some((e) => e.includes('placeholders for "k0"')), 'Expected placeholder mismatch failure');

        // Drop coverage below 95% in ar (remove 3 of 25 = 88%) -> must fail
        const lowCovUi = { ...enUi };
        delete lowCovUi.k22;
        delete lowCovUi.k23;
        delete lowCovUi.k24;
        writeJson('ar/ui.json', lowCovUi);
        const covFail = validateLocaleDirectory(tmpDir);
        assert(covFail.errors.some((e) => e.includes('below required 95%')), 'Expected coverage threshold failure');

        // Full tier missing even 1 key -> must fail
        writeJson('ar/ui.json', arUi);
        const esMissing = { ...enUi };
        delete esMissing.k1;
        writeJson('es/ui.json', esMissing);
        const fullFail = validateLocaleDirectory(tmpDir);
        assert(fullFail.errors.some((e) => e.includes('es/ui.json: missing key "k1"')), 'Expected full-tier strict parity failure');

        console.log('Locale validator self-test passed.');
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
}

function main() {
    if (process.argv.includes('--self-test')) {
        runSelfTest();
        return;
    }

    const localeDirectory = path.join(__dirname, '..', 'src', 'locales');
    const { errors, warnings, stats } = validateLocaleDirectory(localeDirectory);

    if (warnings.length > 0) {
        console.warn(`Locale validation warnings (${warnings.length}):\n${warnings.map((w) => `  - ${w}`).join('\n')}`);
    }

    if (errors.length > 0) {
        console.error(`Locale validation failed (${errors.length} error(s)):\n${errors.map((e) => `- ${e}`).join('\n')}`);
        process.exit(1);
    }

    const breakdown = PACK_FILES.map((pf) => `${pf.replace('.json', '')}=${stats.packCounts[pf]}`).join(', ');
    console.log(
        `Validated ${stats.totalEnglishLeaves} localized strings across ${PACK_FILES.length} packs (${breakdown}) for ${stats.locales.join(', ')}.`,
    );
}

if (require.main === module) {
    main();
}

module.exports = {
    PACK_FILES,
    UI_TIER_MIN_COVERAGE,
    validateLocaleDirectory,
    extractPlaceholders,
    flattenStrings,
};
