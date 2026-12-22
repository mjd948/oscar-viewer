#!/usr/bin/env node
// Lightweight initial-route JS bundle-size CI budget gate for OSCAR Viewer.
//
// Walks all statically exported `web/<route>/index.html` routes, parses every
// `<script src="/_next/static/chunks/...js">` tag, verifies that all
// referenced chunks exist on disk, measures raw and gzip (level 9) sizes,
// and enforces per-route and max-single-chunk gzip budgets.
//
// Usage:
//   node scripts/check-bundle-budget.mjs                # enforce budgets
//   node scripts/check-bundle-budget.mjs --report-only  # print table, exit 0
//   node scripts/check-bundle-budget.mjs --self-test    # run unit self-test

import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fileURLToPath} from "node:url";
import zlib from "node:zlib";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DEFAULT_WEB_ROOT = path.resolve(__dirname, "..", "web");

export const MIN_EXPORTED_ROUTES = 10;

/**
 * Calibrated gzip (level 9) KB ceilings for initial-route JS chunks.
 * Tuned to ~12% regression headroom on hot operator routes and ~15% on
 * explicit secondary/heavy routes above measured post-split baseline sizes.
 */
export const BUNDLE_BUDGETS = {
    maxSingleChunkGzipKb: 165,
    defaultRouteGzipKb: 930,
    routeGzipKb: {
        // Hot operator routes (~12% regression headroom above actuals)
        "/": 1025,
        "/lane-view/": 1160,
        "/event-log/": 985,
        "/health/": 870,
        "/event-details/": 1135,
        // Explicit ceilings for GIS, Admin, Custom Dashboards, and National View (~15% headroom)
        "/map/": 730,
        "/admin/": 780,
        "/dashboards/": 1090,
        "/national-view/": 1060,
    },
};

const CHUNK_SCRIPT_RE =
    /<script\b[^>]*\bsrc\s*=\s*["']([^"']*\/_next\/static\/chunks\/[^"'?#]+\.js)(?:[?#][^"']*)?["'][^>]*>/gi;

/**
 * Recursively collects all exported `index.html` files under `webRoot`,
 * excluding Next.js internal asset directories (`_next`).
 */
export function collectExportedRouteHtmlFiles(webRoot) {
    if (!fs.existsSync(webRoot)) {
        throw new Error(`Exported web output directory not found: ${webRoot}`);
    }
    const htmlFiles = [];
    function walk(dir) {
        for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                if (entry.name === "_next") continue;
                walk(fullPath);
            } else if (entry.isFile() && entry.name === "index.html") {
                htmlFiles.push(fullPath);
            }
        }
    }
    walk(webRoot);
    htmlFiles.sort();
    return htmlFiles;
}

/**
 * Normalizes an `index.html` disk path under `webRoot` to a trailing-slash route key
 * (e.g., `web/index.html` -> `"/"`, `web/lane-view/index.html` -> `"/lane-view/"`).
 */
export function routeKeyFromHtmlPath(webRoot, htmlPath) {
    const relDir = path.relative(webRoot, path.dirname(htmlPath));
    if (!relDir || relDir === ".") {
        return "/";
    }
    const posix = relDir.split(path.sep).filter(Boolean).join("/");
    return `/${posix}/`;
}

/**
 * Extracts unique initial-route `/_next/static/chunks/...js` URLs from an HTML document,
 * preserving first-appearance order.
 */
export function extractInitialChunkUrls(html) {
    const seen = new Set();
    const urls = [];
    CHUNK_SCRIPT_RE.lastIndex = 0;
    let match;
    while ((match = CHUNK_SCRIPT_RE.exec(html)) !== null) {
        const rawUrl = match[1];
        const idx = rawUrl.indexOf("/_next/static/chunks/");
        const normalized = idx >= 0 ? rawUrl.slice(idx) : rawUrl;
        if (!seen.has(normalized)) {
            seen.add(normalized);
            urls.push(normalized);
        }
    }
    return urls;
}

function bytesToKb(bytes) {
    return bytes / 1024;
}

/**
 * Measures raw and gzip (level 9) initial-route JS bundle sizes across all exported routes.
 */
export function measureRouteBundles(webRoot, options = {}) {
    const minRoutes = options.minRoutes ?? MIN_EXPORTED_ROUTES;
    const htmlFiles = collectExportedRouteHtmlFiles(webRoot);
    if (htmlFiles.length < minRoutes) {
        throw new Error(
            `Bundle budget check failed: expected at least ${minRoutes} exported routes under ${webRoot}, found ${htmlFiles.length}.`,
        );
    }

    const chunkCache = new Map();
    const missingChunks = [];
    const routes = [];
    let maxSingleChunkGzipBytes = 0;
    let maxSingleChunkRawBytes = 0;
    let maxSingleChunkUrl = "";

    for (const htmlFile of htmlFiles) {
        const route = routeKeyFromHtmlPath(webRoot, htmlFile);
        const html = fs.readFileSync(htmlFile, "utf8");
        const chunkUrls = extractInitialChunkUrls(html);

        let routeRawBytes = 0;
        let routeGzipBytes = 0;
        let routeMaxChunkGzipBytes = 0;
        let routeMaxChunkUrl = "";

        for (const chunkUrl of chunkUrls) {
            let stats = chunkCache.get(chunkUrl);
            if (!stats) {
                const diskPath = path.join(webRoot, chunkUrl.replace(/^\/+/, ""));
                if (!fs.existsSync(diskPath)) {
                    missingChunks.push({route, chunkUrl, diskPath});
                    continue;
                }
                const buffer = fs.readFileSync(diskPath);
                const gzipBuffer = zlib.gzipSync(buffer, {level: 9});
                stats = {
                    rawBytes: buffer.length,
                    gzipBytes: gzipBuffer.length,
                };
                chunkCache.set(chunkUrl, stats);
            }
            routeRawBytes += stats.rawBytes;
            routeGzipBytes += stats.gzipBytes;
            if (stats.gzipBytes > routeMaxChunkGzipBytes) {
                routeMaxChunkGzipBytes = stats.gzipBytes;
                routeMaxChunkUrl = chunkUrl;
            }
            if (stats.gzipBytes > maxSingleChunkGzipBytes) {
                maxSingleChunkGzipBytes = stats.gzipBytes;
                maxSingleChunkRawBytes = stats.rawBytes;
                maxSingleChunkUrl = chunkUrl;
            }
        }

        routes.push({
            route,
            chunkCount: chunkUrls.length,
            rawBytes: routeRawBytes,
            gzipBytes: routeGzipBytes,
            rawKb: bytesToKb(routeRawBytes),
            gzipKb: bytesToKb(routeGzipBytes),
            maxChunkGzipKb: bytesToKb(routeMaxChunkGzipBytes),
            maxChunkUrl: routeMaxChunkUrl,
        });
    }

    if (missingChunks.length > 0) {
        const sample = missingChunks
            .slice(0, 5)
            .map((m) => `  - route ${m.route}: missing ${m.chunkUrl}`)
            .join("\n");
        throw new Error(
            `Bundle budget check failed: ${missingChunks.length} referenced chunk(s) do not exist on disk:\n${sample}`,
        );
    }

    routes.sort((a, b) => a.route.localeCompare(b.route));

    return {
        webRoot,
        routeCount: routes.length,
        uniqueChunkCount: chunkCache.size,
        routes,
        maxSingleChunk: {
            url: maxSingleChunkUrl,
            rawBytes: maxSingleChunkRawBytes,
            gzipBytes: maxSingleChunkGzipBytes,
            rawKb: bytesToKb(maxSingleChunkRawBytes),
            gzipKb: bytesToKb(maxSingleChunkGzipBytes),
        },
    };
}

/**
 * Evaluates measured routes against configured gzip KB budgets.
 */
export function evaluateBundleBudgets(measurement, budgets = BUNDLE_BUDGETS) {
    const violations = [];
    const rows = measurement.routes.map((entry) => {
        const budgetGzipKb = budgets.routeGzipKb[entry.route] ?? budgets.defaultRouteGzipKb;
        const deltaKb = budgetGzipKb - entry.gzipKb;
        const headroomPct = budgetGzipKb > 0 ? (deltaKb / budgetGzipKb) * 100 : 0;
        const passed = entry.gzipKb <= budgetGzipKb;
        if (!passed) {
            violations.push(
                `Route ${entry.route} initial JS gzip ${entry.gzipKb.toFixed(1)} KB exceeds budget ${budgetGzipKb.toFixed(1)} KB (+${(-deltaKb).toFixed(1)} KB)`,
            );
        }
        return {
            ...entry,
            budgetGzipKb,
            headroomPct,
            passed,
        };
    });

    const maxChunkPassed = measurement.maxSingleChunk.gzipKb <= budgets.maxSingleChunkGzipKb;
    if (!maxChunkPassed) {
        violations.push(
            `Largest single initial chunk ${measurement.maxSingleChunk.url} gzip ${measurement.maxSingleChunk.gzipKb.toFixed(1)} KB exceeds cap ${budgets.maxSingleChunkGzipKb.toFixed(1)} KB`,
        );
    }

    return {
        passed: violations.length === 0,
        maxChunkPassed,
        violations,
        rows,
    };
}

/**
 * Formats an aligned ASCII table summarizing initial-route JS sizes and budget status.
 */
export function formatReportTable(measurement, evaluation, budgets = BUNDLE_BUDGETS) {
    const routeWidth = Math.max(18, ...evaluation.rows.map((r) => r.route.length));
    const header = [
        "Route".padEnd(routeWidth),
        "Chunks".padStart(6),
        "Raw KB".padStart(9),
        "Gzip KB".padStart(9),
        "Budget KB".padStart(10),
        "Headroom".padStart(9),
        "Status".padStart(7),
    ].join("  ");
    const sep = "-".repeat(header.length);
    const lines = [
        "Initial-Route JS Bundle Size Report (gzip level 9):",
        sep,
        header,
        sep,
    ];
    for (const row of evaluation.rows) {
        const headroomStr = `${row.headroomPct >= 0 ? "+" : ""}${row.headroomPct.toFixed(1)}%`;
        lines.push([
            row.route.padEnd(routeWidth),
            String(row.chunkCount).padStart(6),
            row.rawKb.toFixed(1).padStart(9),
            row.gzipKb.toFixed(1).padStart(9),
            row.budgetGzipKb.toFixed(1).padStart(10),
            headroomStr.padStart(9),
            (row.passed ? "PASS" : "FAIL").padStart(7),
        ].join("  "));
    }
    lines.push(sep);
    const maxChunk = measurement.maxSingleChunk;
    const maxChunkLabel = path.basename(maxChunk.url || "(none)");
    lines.push(
        `Routes checked: ${measurement.routeCount} | Unique initial chunks: ${measurement.uniqueChunkCount} | Max single chunk: ${maxChunkLabel} (${maxChunk.gzipKb.toFixed(1)} KB gzip / ${budgets.maxSingleChunkGzipKb.toFixed(1)} KB cap) [${evaluation.maxChunkPassed ? "PASS" : "FAIL"}]`,
    );
    return lines.join("\n");
}

function runSelfTest() {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "oscar-bundle-budget-test-"));
    try {
        // 1. HTML script extraction & deduplication
        const sampleHtml = [
            "<!doctype html><html><head>",
            '<script src="/_next/static/chunks/framework-abc.js" async=""></script>',
            "<script src='/_next/static/chunks/main-123.js?v=1' defer></script>",
            '<script src="/_next/static/chunks/framework-abc.js"></script>',
            '<script src="/other-script.js"></script>',
            "<script>console.log('inline');</script>",
            "</head><body></body></html>",
        ].join("\n");
        assert.deepEqual(extractInitialChunkUrls(sampleHtml), [
            "/_next/static/chunks/framework-abc.js",
            "/_next/static/chunks/main-123.js",
        ]);

        // Helper to write synthetic exported web directory
        const writeFixture = (dir, routeCount, chunkPayloads, extraMissingChunkOnLast = false) => {
            const chunksDir = path.join(dir, "_next", "static", "chunks");
            fs.mkdirSync(chunksDir, {recursive: true});
            for (const [name, content] of Object.entries(chunkPayloads)) {
                fs.writeFileSync(path.join(chunksDir, name), content);
            }
            const chunkNames = Object.keys(chunkPayloads);
            for (let i = 0; i < routeCount; i += 1) {
                const routeDir = i === 0 ? dir : path.join(dir, `route-${i}`);
                fs.mkdirSync(routeDir, {recursive: true});
                const scripts = chunkNames
                    .map((name) => `<script src="/_next/static/chunks/${name}" async=""></script>`)
                    .join("");
                const missingScript = extraMissingChunkOnLast && i === routeCount - 1
                    ? '<script src="/_next/static/chunks/does-not-exist.js"></script>'
                    : "";
                fs.writeFileSync(path.join(routeDir, "index.html"), `<html><head>${scripts}${missingScript}</head></html>`);
            }
        };

        // 2. Minimum route count enforcement (< 10 routes fails)
        const tooFewDir = path.join(tmpDir, "too-few");
        writeFixture(tooFewDir, 3, {"a.js": "console.log(1);"});
        assert.throws(
            () => measureRouteBundles(tooFewDir, {minRoutes: 10}),
            /expected at least 10 exported routes/i,
        );

        // 3. Missing chunk detection fails
        const missingDir = path.join(tmpDir, "missing-chunk");
        writeFixture(missingDir, 10, {"a.js": "console.log(1);"}, true);
        assert.throws(
            () => measureRouteBundles(missingDir, {minRoutes: 10}),
            /referenced chunk\(s\) do not exist/i,
        );

        // 4. Accurate raw & gzip measurement + pass/fail budget evaluation
        const okDir = path.join(tmpDir, "ok");
        // Pseudo-random incompressible payload so gzip size is predictable and > 2 KB
        let seed = 0x12345678;
        const nextByte = () => {
            seed = (seed * 1664525 + 1013904223) >>> 0;
            return (seed >>> 24) & 0xff;
        };
        const incompressible = Buffer.alloc(6144);
        for (let i = 0; i < incompressible.length; i += 1) {
            incompressible[i] = 32 + (nextByte() % 95);
        }
        const chunkA = Buffer.from("export const ok = true;\n".repeat(100));
        writeFixture(okDir, 10, {
            "shared.js": chunkA,
            "heavy.js": incompressible,
        });

        const measurement = measureRouteBundles(okDir, {minRoutes: 10});
        assert.equal(measurement.routeCount, 10);
        assert.equal(measurement.uniqueChunkCount, 2);
        const expectedGzipBytes =
            zlib.gzipSync(chunkA, {level: 9}).length + zlib.gzipSync(incompressible, {level: 9}).length;
        const rootRoute = measurement.routes.find((r) => r.route === "/");
        assert.ok(rootRoute, "Root route / should exist");
        assert.equal(rootRoute.gzipBytes, expectedGzipBytes);
        assert.equal(rootRoute.rawBytes, chunkA.length + incompressible.length);

        // 5. Passing budgets
        const passEval = evaluateBundleBudgets(measurement, {
            maxSingleChunkGzipKb: 20,
            defaultRouteGzipKb: 20,
            routeGzipKb: {"/": 20},
        });
        assert.equal(passEval.passed, true);
        assert.equal(passEval.violations.length, 0);

        // 6. Failing per-route budget
        const failRouteEval = evaluateBundleBudgets(measurement, {
            maxSingleChunkGzipKb: 20,
            defaultRouteGzipKb: 20,
            routeGzipKb: {"/": 1},
        });
        assert.equal(failRouteEval.passed, false);
        assert.ok(failRouteEval.violations.some((v) => v.includes("Route / initial JS gzip")));

        // 7. Failing max single chunk budget
        const failChunkEval = evaluateBundleBudgets(measurement, {
            maxSingleChunkGzipKb: 1,
            defaultRouteGzipKb: 20,
            routeGzipKb: {"/": 20},
        });
        assert.equal(failChunkEval.passed, false);
        assert.equal(failChunkEval.maxChunkPassed, false);
        assert.ok(failChunkEval.violations.some((v) => v.includes("Largest single initial chunk")));

        console.log("Bundle budget self-test passed (7 assertions).");
    } finally {
        fs.rmSync(tmpDir, {recursive: true, force: true});
    }
}

function main() {
    const args = new Set(process.argv.slice(2));
    if (args.has("--self-test")) {
        runSelfTest();
        return;
    }
    const reportOnly = args.has("--report-only");
    const measurement = measureRouteBundles(DEFAULT_WEB_ROOT);
    const evaluation = evaluateBundleBudgets(measurement, BUNDLE_BUDGETS);
    console.log(formatReportTable(measurement, evaluation, BUNDLE_BUDGETS));

    if (!evaluation.passed) {
        if (reportOnly) {
            console.warn(
                `\nReport-only mode: ${evaluation.violations.length} budget threshold(s) exceeded (non-fatal):`,
            );
            for (const violation of evaluation.violations) {
                console.warn(`  - ${violation}`);
            }
            return;
        }
        console.error("\nBundle budget check FAILED:");
        for (const violation of evaluation.violations) {
            console.error(`  - ${violation}`);
        }
        process.exit(1);
    }
    console.log("\nBundle budget check passed.");
}

const isDirectRun =
    process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isDirectRun) {
    main();
}
