#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { PACK_FILES, validateLocaleDirectory } = require('./validate-locales');

const LOCALE_CODE_RE = /^[a-z]{2,3}(?:-[A-Za-z0-9]+)?$/;

function printUsage() {
    console.log(`Usage:
  npm run locale:add -- --code <code> --native "<Native>" --english "<English>" --dir <ltr|rtl> [--tier <ui|full>] [--dayjs <locale>] [--has-manual <true|false>] [--has-pdf-manual <true|false>] [--has-video-captions <true|false>] [--dry-run] [--force]

Examples:
  npm run locale:add -- --code ar --native "العربية" --english "Arabic" --dir rtl --tier ui --dayjs ar
  npm run locale:add -- --code zh --native "中文" --english "Chinese" --dir ltr --tier ui --dayjs zh-cn --dry-run
  node scripts/add-locale.js --self-test`);
}

function parseBool(raw, fallback) {
    if (raw === undefined) return fallback;
    if (raw === 'true' || raw === '1' || raw === true) return true;
    if (raw === 'false' || raw === '0' || raw === false) return false;
    throw new Error(`Expected boolean ("true" or "false"), got "${raw}"`);
}

function parseArgs(argv) {
    const args = {};
    for (let i = 0; i < argv.length; i += 1) {
        const token = argv[i];
        if (!token.startsWith('--')) continue;
        const eqIdx = token.indexOf('=');
        if (eqIdx > 2) {
            args[token.slice(2, eqIdx)] = token.slice(eqIdx + 1);
        } else {
            const key = token.slice(2);
            const next = argv[i + 1];
            if (next === undefined || next.startsWith('--')) {
                args[key] = true;
            } else {
                args[key] = next;
                i += 1;
            }
        }
    }
    return args;
}

function scaffoldLocale(localeDirectory, options) {
    const {
        code,
        nativeName,
        englishName,
        dir,
        tier = 'ui',
        dayjsLocale,
        hasManual,
        hasPdfManual,
        hasVideoCaptions,
        dryRun = false,
        force = false,
    } = options;

    if (!code || typeof code !== 'string' || !LOCALE_CODE_RE.test(code)) {
        throw new Error(`Invalid or missing --code ("${code || ''}"). Expected ISO code such as "ar", "zh", or "pt-BR".`);
    }
    if (!nativeName || typeof nativeName !== 'string' || !nativeName.trim()) {
        throw new Error('Missing required --native "<Native Name>" argument.');
    }
    if (!englishName || typeof englishName !== 'string' || !englishName.trim()) {
        throw new Error('Missing required --english "<English Name>" argument.');
    }
    if (dir !== 'ltr' && dir !== 'rtl') {
        throw new Error(`Invalid --dir ("${dir || ''}"). Expected "ltr" or "rtl".`);
    }
    if (tier !== 'ui' && tier !== 'full') {
        throw new Error(`Invalid --tier ("${tier}"). Expected "ui" or "full".`);
    }

    const registryPath = path.join(localeDirectory, 'registry.json');
    const enDir = path.join(localeDirectory, 'en');
    const targetDir = path.join(localeDirectory, code);

    if (!fs.existsSync(registryPath)) {
        throw new Error(`Missing registry file: ${registryPath}`);
    }
    for (const packFile of PACK_FILES) {
        if (!fs.existsSync(path.join(enDir, packFile))) {
            throw new Error(`Missing canonical English pack: ${path.join(enDir, packFile)}`);
        }
    }

    const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8'));
    const entry = {
        code,
        nativeName: nativeName.trim(),
        englishName: englishName.trim(),
        dir,
        tier,
        dayjsLocale: (dayjsLocale && dayjsLocale.trim()) || code.toLowerCase(),
        hasManual: parseBool(hasManual, tier === 'full'),
        hasPdfManual: parseBool(hasPdfManual, tier === 'full'),
        hasVideoCaptions: parseBool(hasVideoCaptions, tier === 'full'),
    };

    const existingIdx = registry.findIndex((item) => item.code === code);
    const registryAction = existingIdx >= 0 ? 'update' : 'insert';
    if (existingIdx >= 0) {
        registry[existingIdx] = entry;
    } else {
        registry.push(entry);
    }

    const createdFiles = [];
    const skippedFiles = [];

    if (!dryRun) {
        fs.mkdirSync(targetDir, { recursive: true });
    }

    for (const packFile of PACK_FILES) {
        const srcPath = path.join(enDir, packFile);
        const destPath = path.join(targetDir, packFile);
        const exists = fs.existsSync(destPath);
        if (exists && !force) {
            skippedFiles.push(path.join(code, packFile));
            continue;
        }
        createdFiles.push(path.join(code, packFile));
        if (!dryRun) {
            fs.copyFileSync(srcPath, destPath);
        }
    }

    if (!dryRun) {
        fs.writeFileSync(registryPath, JSON.stringify(registry, null, 2) + '\n', 'utf8');
    }

    return {
        entry,
        registryAction,
        createdFiles,
        skippedFiles,
        dryRun,
    };
}

function runSelfTest() {
    const assert = require('assert');
    const os = require('os');
    const realLocalesDir = path.join(__dirname, '..', 'src', 'locales');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'oscar-locale-add-test-'));

    try {
        fs.cpSync(realLocalesDir, tmpDir, { recursive: true });

        // 1. Dry-run must not mutate disk
        const dry = scaffoldLocale(tmpDir, {
            code: 'ar',
            nativeName: 'العربية',
            englishName: 'Arabic',
            dir: 'rtl',
            tier: 'ui',
            dayjsLocale: 'ar',
            dryRun: true,
        });
        assert.strictEqual(dry.registryAction, 'insert');
        assert.strictEqual(dry.createdFiles.length, PACK_FILES.length);
        assert.strictEqual(fs.existsSync(path.join(tmpDir, 'ar')), false, 'Dry-run must not create directory');

        // 2. Real scaffold creates all 6 packs + updates registry.json
        const created = scaffoldLocale(tmpDir, {
            code: 'ar',
            nativeName: 'العربية',
            englishName: 'Arabic',
            dir: 'rtl',
            tier: 'ui',
            dayjsLocale: 'ar',
        });
        assert.strictEqual(created.registryAction, 'insert');
        assert.strictEqual(created.createdFiles.length, PACK_FILES.length);
        assert.strictEqual(created.entry.hasPdfManual, false);
        assert.strictEqual(created.entry.dir, 'rtl');

        // 3. Re-running is idempotent and does not clobber existing translated packs
        const arUiPath = path.join(tmpDir, 'ar', 'ui.json');
        const arUi = JSON.parse(fs.readFileSync(arUiPath, 'utf8'));
        arUi.appTitle = 'OSCAR — اختبار العربية';
        fs.writeFileSync(arUiPath, JSON.stringify(arUi, null, 2) + '\n', 'utf8');

        const rerun = scaffoldLocale(tmpDir, {
            code: 'ar',
            nativeName: 'العربية',
            englishName: 'Arabic',
            dir: 'rtl',
            tier: 'ui',
            dayjsLocale: 'ar',
        });
        assert.strictEqual(rerun.registryAction, 'update');
        assert.strictEqual(rerun.createdFiles.length, 0);
        assert.strictEqual(rerun.skippedFiles.length, PACK_FILES.length);
        assert.strictEqual(
            JSON.parse(fs.readFileSync(arUiPath, 'utf8')).appTitle,
            'OSCAR — اختبار العربية',
            'Idempotent re-run must preserve translated strings',
        );

        // 4. Scaffolded locale passes validate-locales cleanly with 0 errors
        const validation = validateLocaleDirectory(tmpDir);
        assert.strictEqual(
            validation.errors.length,
            0,
            `Scaffolded RTL locale failed validation: ${validation.errors.join('; ')}`,
        );

        console.log('Locale scaffolder (locale:add) self-test passed.');
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
}

function main() {
    const argv = process.argv.slice(2);
    if (argv.includes('--help') || argv.includes('-h')) {
        printUsage();
        return;
    }
    if (argv.includes('--self-test')) {
        runSelfTest();
        return;
    }

    const args = parseArgs(argv);
    const localeDirectory = path.join(__dirname, '..', 'src', 'locales');
    try {
        const result = scaffoldLocale(localeDirectory, {
            code: args.code,
            nativeName: args.native,
            englishName: args.english,
            dir: args.dir,
            tier: args.tier || 'ui',
            dayjsLocale: args.dayjs,
            hasManual: args['has-manual'],
            hasPdfManual: args['has-pdf-manual'],
            hasVideoCaptions: args['has-video-captions'],
            dryRun: Boolean(args['dry-run']),
            force: Boolean(args.force),
        });
        const prefix = result.dryRun ? '[dry-run] ' : '';
        console.log(
            `${prefix}${result.registryAction === 'insert' ? 'Registered' : 'Updated'} locale "${result.entry.code}" (${result.entry.nativeName} / ${result.entry.englishName}, dir=${result.entry.dir}, tier=${result.entry.tier}, hasPdfManual=${result.entry.hasPdfManual}).`,
        );
        if (result.createdFiles.length > 0) {
            console.log(`${prefix}Seeded ${result.createdFiles.length} pack(s): ${result.createdFiles.join(', ')}`);
        }
        if (result.skippedFiles.length > 0) {
            console.log(`${prefix}Preserved ${result.skippedFiles.length} existing pack(s): ${result.skippedFiles.join(', ')}`);
        }
        if (!result.dryRun) {
            console.log('Next: translate src/locales/' + result.entry.code + '/*.json and run `npm run validate:locales`.');
        }
    } catch (err) {
        console.error(`locale:add failed: ${err.message}`);
        printUsage();
        process.exit(1);
    }
}

if (require.main === module) {
    main();
}

module.exports = { scaffoldLocale };
