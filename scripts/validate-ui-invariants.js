const fs = require('fs');
const path = require('path');

const repoRoot = path.join(__dirname, '..');
const srcRoot = path.join(repoRoot, 'src');

const ALLOWED_ALARM_AUDIO_MOUNT_FILES = new Set([
    'src/app/_components/Navbar.tsx',
    'src/app/Providers.tsx',
    'src/app/providers.tsx',
]);

const ALLOWED_SCROLLBAR_NONE_FILES = new Set([
    'src/app/_components/common/OverflowTabs.css',
]);

/**
 * Keys stripped from DiagnosticIndicator REST JSON by backend
 * SubsystemHealthEvaluator.INTERNAL_ADVISOR_ONLY_METRIC_KEYS.
 * Viewer code in diagnosticsI18n.ts must read only canonical REST metric keys.
 */
const DIAGNOSTICS_STRIPPED_METRIC_KEYS = new Set([
    'detail',
    'channelDetail',
    'shiftDetail',
    'affectedChannels',
    'nicDegraded',
    'uffSmbIssue',
    'smartWear',
    'diskBurnRate',
    'tlsExpiry',
    'brownouts',
    'outageBursts',
]);

const TEXT_EXTENSIONS = new Set([
    '.ts',
    '.tsx',
    '.js',
    '.jsx',
    '.mjs',
    '.cjs',
    '.css',
    '.json',
    '.html',
    '.md',
]);

function walkFiles(dir, results = []) {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            walkFiles(fullPath, results);
        } else if (entry.isFile()) {
            results.push(fullPath);
        }
    }
    return results;
}

function toRelPosix(filePath) {
    return path.relative(repoRoot, filePath).split(path.sep).join('/');
}

function lineNumberAt(text, index) {
    let line = 1;
    for (let i = 0; i < index && i < text.length; i++) {
        if (text.charCodeAt(i) === 10) {
            line++;
        }
    }
    return line;
}

/**
 * Strips // and /* *\/ comments while preserving string/template literals and newlines
 * so line numbers remain exact.
 */
function stripJsComments(source) {
    let out = '';
    let i = 0;
    const n = source.length;
    while (i < n) {
        const c = source[i];
        const next = i + 1 < n ? source[i + 1] : '';
        if (c === '"' || c === "'" || c === '`') {
            const quote = c;
            out += c;
            i++;
            while (i < n) {
                const ch = source[i];
                out += ch;
                if (ch === '\\' && i + 1 < n) {
                    out += source[i + 1];
                    i += 2;
                    continue;
                }
                if (ch === quote) {
                    i++;
                    break;
                }
                i++;
            }
        } else if (c === '/' && next === '/') {
            while (i < n && source[i] !== '\n') {
                out += ' ';
                i++;
            }
        } else if (c === '/' && next === '*') {
            out += '  ';
            i += 2;
            while (i < n && !(source[i] === '*' && i + 1 < n && source[i + 1] === '/')) {
                out += source[i] === '\n' ? '\n' : ' ';
                i++;
            }
            if (i < n) {
                out += '  ';
                i += 2;
            }
        } else {
            out += c;
            i++;
        }
    }
    return out;
}

function stripCssComments(source) {
    return source.replace(/\/\*[\s\S]*?\*\//g, (match) => match.replace(/[^\n]/g, ' '));
}

/**
 * Extracts opening JSX tags for <DataGrid ...> / <DataGridPro ...>, properly
 * handling nested {...} expressions (including arrow functions `=>`) and quotes.
 */
function extractDataGridOpeningTags(code) {
    const tags = [];
    const openRe = /<(DataGridPro|DataGrid)(?=[\s/>])/g;
    let match;
    while ((match = openRe.exec(code)) !== null) {
        const start = match.index;
        let i = start + match[0].length;
        let braceDepth = 0;
        let end = -1;
        while (i < code.length) {
            const c = code[i];
            if (c === '"' || c === "'" || c === '`') {
                const quote = c;
                i++;
                while (i < code.length) {
                    if (code[i] === '\\' && i + 1 < code.length) {
                        i += 2;
                        continue;
                    }
                    if (code[i] === quote) {
                        i++;
                        break;
                    }
                    i++;
                }
                continue;
            }
            if (c === '{') {
                braceDepth++;
            } else if (c === '}') {
                if (braceDepth > 0) braceDepth--;
            } else if (c === '>' && braceDepth === 0) {
                end = i + 1;
                break;
            }
            i++;
        }
        if (end !== -1) {
            tags.push({
                component: match[1],
                line: lineNumberAt(code, start),
                tagText: code.slice(start, end),
            });
            openRe.lastIndex = end;
        }
    }
    return tags;
}

function checkLegacyMuiTabs(relPath, code, errors) {
    const importRe = /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+['"]@mui\/material['"]/g;
    let m;
    while ((m = importRe.exec(code)) !== null) {
        const specifiers = m[1].split(',').map((s) => s.trim()).filter(Boolean);
        for (const spec of specifiers) {
            const importedName = spec.split(/\s+as\s+/)[0].trim();
            if (importedName === 'Tabs' || importedName === 'Tab') {
                const line = lineNumberAt(code, m.index);
                errors.push(
                    `${relPath}:${line}: imports legacy MUI "${importedName}" from @mui/material (use <OverflowTabs> instead)`,
                );
            }
        }
    }

    const defaultImportRe = /import\s+\w+\s+from\s+['"]@mui\/material\/(Tabs|Tab)['"]/g;
    while ((m = defaultImportRe.exec(code)) !== null) {
        const line = lineNumberAt(code, m.index);
        errors.push(
            `${relPath}:${line}: imports legacy MUI "${m[1]}" from @mui/material/${m[1]} (use <OverflowTabs> instead)`,
        );
    }

    const jsxTabsRe = /<(Tabs|Tab)(?=[\s/>])/g;
    while ((m = jsxTabsRe.exec(code)) !== null) {
        const line = lineNumberAt(code, m.index);
        errors.push(
            `${relPath}:${line}: renders legacy <${m[1]}> element (use <OverflowTabs> instead)`,
        );
    }
}

function checkHiddenScrollbars(relPath, code, errors) {
    if (ALLOWED_SCROLLBAR_NONE_FILES.has(relPath)) {
        return;
    }
    const patterns = [
        /scrollbar-width\s*:\s*none\b/gi,
        /scrollbarWidth\s*:\s*['"]none['"]/g,
    ];
    for (const re of patterns) {
        let m;
        while ((m = re.exec(code)) !== null) {
            const line = lineNumberAt(code, m.index);
            errors.push(
                `${relPath}:${line}: forbidden "${m[0].trim()}" (horizontal scrolling with hidden scrollbars violates the <OverflowTabs> invariant)`,
            );
        }
    }
}

function checkServerPagedDataGrids(relPath, code, errors) {
    let serverPagedCount = 0;
    const serverPaginationRe = /\bpaginationMode\s*=\s*(?:["']server["']|\{\s*["']server["']\s*\})/;
    const validServerSortingRe =
        /\bsortingMode\s*=\s*(?:["']server["']|\{\s*["']server["']\s*\}|\{[^}]*\?\s*["']client["']\s*:\s*["']server["']\s*\}|\{[^}]*\?\s*["']server["']\s*:\s*["']client["']\s*\})/;

    for (const tag of extractDataGridOpeningTags(code)) {
        if (!serverPaginationRe.test(tag.tagText)) {
            continue;
        }
        serverPagedCount++;
        if (!validServerSortingRe.test(tag.tagText)) {
            errors.push(
                `${relPath}:${tag.line}: <${tag.component} paginationMode="server"> must explicitly set sortingMode="server" (or conditional isClientPagedMode ? "client" : "server")`,
            );
        }
    }
    return serverPagedCount;
}

function checkCustomToolbarDataGrids(relPath, code, errors) {
    const importsCustomToolbar = /CustomToolbar/.test(code);
    if (!importsCustomToolbar) {
        return 0;
    }
    let toolbarGridCount = 0;
    const hasToolbarSlotRe = /\bslots\s*=\s*\{[\s\S]*?(?:toolbar\s*:\s*CustomToolbar|EVENT_TABLE_SLOTS|NATIONAL_SLOTS)/;
    const hasShowToolbarRe = /\bshowToolbar(?:\s*=\s*\{\s*true\s*\}|(?=[\s/>]))/;

    for (const tag of extractDataGridOpeningTags(code)) {
        if (!hasToolbarSlotRe.test(tag.tagText)) {
            continue;
        }
        toolbarGridCount++;
        if (!hasShowToolbarRe.test(tag.tagText)) {
            errors.push(
                `${relPath}:${tag.line}: <${tag.component}> with CustomToolbar must explicitly pass showToolbar (required in MUI X v9)`,
            );
        }
    }
    return toolbarGridCount;
}

function checkAlarmAudioMounts(relPath, code, errors) {
    const mountRe = /<AlarmAudio(?=[\s/>])/g;
    let count = 0;
    let m;
    while ((m = mountRe.exec(code)) !== null) {
        count++;
        if (!ALLOWED_ALARM_AUDIO_MOUNT_FILES.has(relPath)) {
            const line = lineNumberAt(code, m.index);
            errors.push(
                `${relPath}:${line}: <AlarmAudio> must only be mounted once in the global application shell (${[...ALLOWED_ALARM_AUDIO_MOUNT_FILES].join(' or ')})`,
            );
        }
    }
    return count;
}

function checkPrivateIpsAndTailscale(relPath, rawContent, errors) {
    const forbiddenNetRe =
        /(?:\b192\.168\.\d{1,3}\.\d{1,3}\b|\b10\.\d{1,3}\.\d{1,3}\.\d{1,3}\b|\b172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}\b|\b100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}\b|[A-Za-z0-9-]+\.ts\.net\b|\.ts\.net\b)/gi;
    const lines = rawContent.split(/\r?\n/);
    for (let idx = 0; idx < lines.length; idx++) {
        const lineText = lines[idx];
        forbiddenNetRe.lastIndex = 0;
        let m;
        while ((m = forbiddenNetRe.exec(lineText)) !== null) {
            const hit = m[0];
            // Allow the explicit synthetic TLS SAN placeholder example in locale catalogs.
            if (
                hit === '10.20.30.40' &&
                /^src\/locales\/[a-z]{2,3}(?:-[A-Za-z0-9]+)?\/ui\.json$/.test(relPath) &&
                lineText.includes('"hostAdminTlsSansInputPlaceholder"')
            ) {
                continue;
            }
            errors.push(
                `${relPath}:${idx + 1}: forbidden internal RFC1918/Tailscale address or domain "${hit}"`,
            );
        }
    }
}

function checkDiagnosticsStrippedMetricKeys(relPath, code, errors) {
    if (relPath !== 'src/lib/data/oscar/diagnosticsI18n.ts') {
        return 0;
    }
    let checkedCalls = 0;
    const helperCallRe = /\b(?:triggerActive|numMetric|boolMetric|strMetric)\s*\(\s*[^,]+,\s*(['"])([^'"]+)\1/g;
    let m;
    while ((m = helperCallRe.exec(code)) !== null) {
        checkedCalls++;
        const metricKey = m[2];
        if (DIAGNOSTICS_STRIPPED_METRIC_KEYS.has(metricKey)) {
            const line = lineNumberAt(code, m.index);
            errors.push(
                `${relPath}:${line}: reads backend-stripped INTERNAL_ADVISOR_ONLY_METRIC_KEYS key "${metricKey}" (stripped from REST JSON by SubsystemHealthEvaluator; use the canonical REST key instead)`,
            );
        }
    }
    const directBracketRe = /\bmetrics\s*\[\s*(['"])([^'"]+)\1\s*\]/g;
    while ((m = directBracketRe.exec(code)) !== null) {
        const metricKey = m[2];
        if (DIAGNOSTICS_STRIPPED_METRIC_KEYS.has(metricKey)) {
            const line = lineNumberAt(code, m.index);
            errors.push(
                `${relPath}:${line}: directly accesses backend-stripped INTERNAL_ADVISOR_ONLY_METRIC_KEYS key "${metricKey}"`,
            );
        }
    }
    const directPropRe = /\bmetrics\.([A-Za-z0-9_]+)\b/g;
    while ((m = directPropRe.exec(code)) !== null) {
        const metricKey = m[1];
        if (DIAGNOSTICS_STRIPPED_METRIC_KEYS.has(metricKey)) {
            const line = lineNumberAt(code, m.index);
            errors.push(
                `${relPath}:${line}: directly accesses backend-stripped INTERNAL_ADVISOR_ONLY_METRIC_KEYS key "${metricKey}"`,
            );
        }
    }
    return checkedCalls;
}

function runSelfTest() {
    const assert = require('assert');

    // 1. Legacy MUI Tabs / Tab
    const tabErrors = [];
    checkLegacyMuiTabs(
        'src/app/Synthetic.tsx',
        stripJsComments(`
            import { Box, Tabs, Tab } from '@mui/material';
            export function Bad() { return <Tabs value={0}><Tab label="A" /></Tabs>; }
        `),
        tabErrors,
    );
    assert(tabErrors.length >= 4, `Expected legacy Tabs/Tab errors, got: ${tabErrors.join('; ')}`);

    const goodTabErrors = [];
    checkLegacyMuiTabs(
        'src/app/Good.tsx',
        stripJsComments(`
            import { Table, TableRow, TableCell } from '@mui/material';
            import OverflowTabs from '@/app/_components/common/OverflowTabs';
            export function Good() { return <><OverflowTabs items={[]} value="a" onChange={() => {}} ariaLabel="x" /><Table><TableRow><TableCell /></TableRow></Table></>; }
        `),
        goodTabErrors,
    );
    assert.strictEqual(goodTabErrors.length, 0, `Unexpected errors for OverflowTabs/Table: ${goodTabErrors.join('; ')}`);

    // 2. Hidden scrollbar
    const scrollErrors = [];
    checkHiddenScrollbars('src/app/TabBar.css', stripCssComments('.tabs { scrollbar-width: none; }'), scrollErrors);
    assert.strictEqual(scrollErrors.length, 1);

    // 3. Server-paged DataGrid sortingMode
    const gridErrors = [];
    const badGrids = checkServerPagedDataGrids(
        'src/app/BadGrid.tsx',
        stripJsComments(`
            <DataGrid
                paginationMode="server"
                onPaginationModelChange={(m) => setModel(m)}
            />
            <DataGridPro paginationMode="server" sortingMode="client" />
        `),
        gridErrors,
    );
    assert.strictEqual(badGrids, 2);
    assert.strictEqual(gridErrors.length, 2, `Expected 2 DataGrid errors, got: ${gridErrors.join('; ')}`);

    const goodGridErrors = [];
    const goodGrids = checkServerPagedDataGrids(
        'src/app/GoodGrid.tsx',
        stripJsComments(`
            <DataGrid paginationMode="server" sortingMode="server" />
            <DataGrid paginationMode="server" sortingMode={isClientPagedMode ? "client" : "server"} />
        `),
        goodGridErrors,
    );
    assert.strictEqual(goodGrids, 2);
    assert.strictEqual(goodGridErrors.length, 0, `Unexpected DataGrid errors: ${goodGridErrors.join('; ')}`);

    // 3b. CustomToolbar DataGrid showToolbar guard (MUI X v9)
    const missingToolbarErrors = [];
    const badToolbarGrids = checkCustomToolbarDataGrids(
        'src/app/BadToolbarGrid.tsx',
        stripJsComments(`
            import CustomToolbar from '@/app/_components/CustomToolbar';
            export const X = () => <DataGrid slots={{ toolbar: CustomToolbar }} />;
        `),
        missingToolbarErrors,
    );
    assert.strictEqual(badToolbarGrids, 1);
    assert.strictEqual(missingToolbarErrors.length, 1);

    const goodToolbarErrors = [];
    const goodToolbarGrids = checkCustomToolbarDataGrids(
        'src/app/GoodToolbarGrid.tsx',
        stripJsComments(`
            import CustomToolbar from '@/app/_components/CustomToolbar';
            export const X = () => <DataGrid showToolbar slots={{ toolbar: CustomToolbar }} />;
        `),
        goodToolbarErrors,
    );
    assert.strictEqual(goodToolbarGrids, 1);
    assert.strictEqual(goodToolbarErrors.length, 0);

    // 4. AlarmAudio mount guard
    const audioErrors = [];
    checkAlarmAudioMounts('src/app/Widget.tsx', stripJsComments('export const W = () => <AlarmAudio />;'), audioErrors);
    assert.strictEqual(audioErrors.length, 1);

    // 5. RFC1918 & .ts.net guard
    const netErrors = [];
    checkPrivateIpsAndTailscale('src/app/Config.ts', 'const host = "192.168.0.10"; const ts = "box.tail123.ts.net";', netErrors);
    assert.strictEqual(netErrors.length, 2, `Expected 2 network errors, got: ${netErrors.join('; ')}`);

    // 6. Diagnostics stripped INTERNAL_ADVISOR_ONLY_METRIC_KEYS guard
    const diagBadErrors = [];
    checkDiagnosticsStrippedMetricKeys(
        'src/lib/data/oscar/diagnosticsI18n.ts',
        stripJsComments(`
            triggerActive(metrics, "smartWear", () => false);
            boolMetric(metrics, 'nicDegraded');
            numMetric(metrics, "brownouts");
            strMetric(metrics, "affectedChannels");
            const x = metrics["tlsExpiry"];
            const y = metrics.diskBurnRate;
        `),
        diagBadErrors,
    );
    assert.strictEqual(diagBadErrors.length, 6, `Expected 6 stripped diagnostic metric errors, got: ${diagBadErrors.join('; ')}`);

    const diagGoodErrors = [];
    const diagGoodCalls = checkDiagnosticsStrippedMetricKeys(
        'src/lib/data/oscar/diagnosticsI18n.ts',
        stripJsComments(`
            triggerActive(metrics, "nvmeIssue", () => false);
            triggerActive(metrics, "nicIssue", () => false);
            triggerActive(metrics, "uffIssue", () => false);
            triggerActive(metrics, "diskPressure", () => false);
            triggerActive(metrics, "tlsExpiring", () => false);
            triggerActive(metrics, "brownoutBurst", () => false);
            triggerActive(metrics, "outageBurst", () => false);
            strMetric(metrics, "affectedChannelIds");
        `),
        diagGoodErrors,
    );
    assert.strictEqual(diagGoodCalls, 8);
    assert.strictEqual(diagGoodErrors.length, 0, `Unexpected canonical metric errors: ${diagGoodErrors.join('; ')}`);

    console.log('UI invariants self-test passed.');
}

function checkAdminSchemaAndDialogInvariants(relPath, code, errors) {
    // 1. Canonical cross-layer Admin Schema Contract (sync with AdminSchemaContractTest.java)
    if (relPath === 'src/app/_components/admin/SchemaDrivenConfigForm.tsx') {
        const requiredTypes = [
            'boolean',
            'password',
            'enum',
            'moduleId',
            'integer',
            'number',
            'textarea',
            'map',
            'object',
            'array',
        ];
        for (const t of requiredTypes) {
            if (!code.includes(`'${t}'`) && !code.includes(`"${t}"`)) {
                errors.push(
                    `${relPath}: missing canonical AdminConfigSchemaReflector field type handler '${t}'`,
                );
            }
        }
        if (!code.includes('polymorphicTypes')) {
            errors.push(
                `${relPath}: must read canonical 'polymorphicTypes' emitted by AdminConfigSchemaReflector`,
            );
        }
        if (!code.includes('useAdminDialogContainer')) {
            errors.push(
                `${relPath}: must mount MUI Select popovers inside useAdminDialogContainer() so native top-layer <dialog> selects are never hidden`,
            );
        }
    }

    // 2. Forbid raw MUI <TextField select ...> inside <AdminDialog> (must use <AdminDialogSelect>)
    if (relPath.startsWith('src/app/_components/admin/') && code.includes('<AdminDialog')) {
        const dialogBlockRe = /<AdminDialog\b[\s\S]*?<\/AdminDialog>/g;
        let match;
        while ((match = dialogBlockRe.exec(code)) !== null) {
            const block = match[0];
            const badSelect = /<TextField\b[^>]*\bselect\b/.exec(block);
            if (badSelect) {
                const line = lineNumberAt(code, match.index + badSelect.index);
                errors.push(
                    `${relPath}:${line}: raw <TextField select> inside <AdminDialog> portals behind native top-layer <dialog>; use <AdminDialogSelect> instead`,
                );
            }
        }
    }
}

function main() {
    if (process.argv.includes('--self-test')) {
        runSelfTest();
        return;
    }

    const files = walkFiles(srcRoot).sort();
    const errors = [];
    let tsxCount = 0;
    let cssCount = 0;
    let serverPagedDataGridCount = 0;
    let customToolbarDataGridCount = 0;
    let alarmAudioMountCount = 0;
    let diagnosticsMetricCallCount = 0;

    for (const filePath of files) {
        const ext = path.extname(filePath).toLowerCase();
        if (!TEXT_EXTENSIONS.has(ext)) {
            continue;
        }
        const relPath = toRelPosix(filePath);
        const raw = fs.readFileSync(filePath, 'utf8');

        checkPrivateIpsAndTailscale(relPath, raw, errors);

        if (ext === '.tsx') {
            tsxCount++;
            const code = stripJsComments(raw);
            checkLegacyMuiTabs(relPath, code, errors);
            checkHiddenScrollbars(relPath, code, errors);
            checkAdminSchemaAndDialogInvariants(relPath, code, errors);
            serverPagedDataGridCount += checkServerPagedDataGrids(relPath, code, errors);
            customToolbarDataGridCount += checkCustomToolbarDataGrids(relPath, code, errors);
            alarmAudioMountCount += checkAlarmAudioMounts(relPath, code, errors);
        } else if (ext === '.css') {
            cssCount++;
            const css = stripCssComments(raw);
            checkHiddenScrollbars(relPath, css, errors);
        } else if (ext === '.ts') {
            const code = stripJsComments(raw);
            checkHiddenScrollbars(relPath, code, errors);
            diagnosticsMetricCallCount += checkDiagnosticsStrippedMetricKeys(relPath, code, errors);
        }
    }

    if (tsxCount < 10) {
        errors.push(`Expected to scan >= 10 .tsx files under src/, found ${tsxCount}`);
    }
    if (serverPagedDataGridCount < 2) {
        errors.push(
            `Expected to audit >= 2 server-paginated <DataGrid paginationMode="server"> tables, found ${serverPagedDataGridCount}`,
        );
    }
    if (customToolbarDataGridCount < 3) {
        errors.push(
            `Expected to audit >= 3 CustomToolbar <DataGrid showToolbar> tables, found ${customToolbarDataGridCount}`,
        );
    }
    if (alarmAudioMountCount !== 1) {
        errors.push(
            `Expected exactly 1 global <AlarmAudio> mount under src/, found ${alarmAudioMountCount}`,
        );
    }
    if (diagnosticsMetricCallCount < 20) {
        errors.push(
            `Expected to audit >= 20 diagnostic metric lookups in src/lib/data/oscar/diagnosticsI18n.ts, found ${diagnosticsMetricCallCount}`,
        );
    }

    if (errors.length > 0) {
        console.error(
            `UI invariant validation failed (${errors.length} violation${errors.length === 1 ? '' : 's'}):\n` +
                errors.map((err) => `- ${err}`).join('\n'),
        );
        process.exit(1);
    }

    console.log(
        `UI invariants passed (${tsxCount} .tsx, ${cssCount} .css, ${serverPagedDataGridCount} server-paged DataGrid(s), ${customToolbarDataGridCount} CustomToolbar DataGrid(s), ${alarmAudioMountCount} global AlarmAudio mount, ${diagnosticsMetricCallCount} diagnostic metric lookups).`,
    );
}

main();
