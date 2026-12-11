import { defineConfig } from "cypress";
import path from 'path'

const CHROMIUM_DISABLE_FEATURES = [
    'CalculateNativeWinOcclusion',
    'UseEcoQoSForBackgroundProcess',
    'IntensiveWakeUpThrottling',
    'HighEfficiencyModeAvailable',
    'BackForwardCache',
];

const CHROMIUM_ANTI_THROTTLE_FLAGS = [
    '--disable-background-timer-throttling',
    '--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding',
    '--disable-ipc-flooding-protection',
];

function configureChromiumLaunch(on: Cypress.PluginEvents) {
    on('before:browser:launch', (browser, launchOptions) => {
        if (browser.family !== 'chromium' || browser.name === 'electron') {
            return launchOptions;
        }

        const extraFlags = browser.isHeadless
            ? ['--disable-gpu', ...CHROMIUM_ANTI_THROTTLE_FLAGS]
            : CHROMIUM_ANTI_THROTTLE_FLAGS;

        for (const flag of extraFlags) {
            if (!launchOptions.args.includes(flag)) {
                launchOptions.args.push(flag);
            }
        }

        const disableFeaturesPrefix = '--disable-features=';
        const existingIndex = launchOptions.args.findIndex((arg) =>
            arg.startsWith(disableFeaturesPrefix),
        );
        if (existingIndex >= 0) {
            const merged = new Set(
                launchOptions.args[existingIndex]
                    .slice(disableFeaturesPrefix.length)
                    .split(',')
                    .filter(Boolean)
                    .concat(CHROMIUM_DISABLE_FEATURES),
            );
            launchOptions.args[existingIndex] = `${disableFeaturesPrefix}${Array.from(merged).join(',')}`;
        } else {
            launchOptions.args.push(`${disableFeaturesPrefix}${CHROMIUM_DISABLE_FEATURES.join(',')}`);
        }

        return launchOptions;
    });
}

export default defineConfig({
    component: {
        viewportWidth: 1280,
        viewportHeight: 720,
        setupNodeEvents(on, config) {
            configureChromiumLaunch(on);
            return config;
        },
        devServer: {
            framework: "react",
            bundler: "vite",
            viteConfig: {
                define: {
                    'process.env': {},
                },
                optimizeDeps: {
                    // Discover every component spec before the browser loads its first module graph.
                    entries: ['cypress/component/**/*.cy.{js,jsx,ts,tsx}', 'cypress/support/component.ts'],
                    rolldownOptions: {
                        // osh-js 3.1.5 contains legacy named imports that are
                        // supplied by its runtime modules instead of ESM exports.
                        shimMissingExports: true,
                    },
                },
                resolve: {
                    alias: {
                        '@': path.resolve(__dirname, './src'),
                    }
                },
            },
        },
    },

    e2e: {
        baseUrl: 'http://100.94.197.23:8282',
        setupNodeEvents(on, config) {
            configureChromiumLaunch(on);
            return config;
        },
        experimentalRunAllSpecs: true,
        testIsolation: false,
        viewportWidth: 1280,
        viewportHeight: 720,
    },
});
