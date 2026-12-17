const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
    testDir: './tests',
    timeout: 45000,
    fullyParallel: false,
    workers: 1,
    use: {
        baseURL: 'http://localhost:3000',
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure'
    },
    // Tipo de reportes (igual que Lab4)
    reporter: [
        ['list'],
        ['html', { open: 'never' }]
    ],
    projects: [
        {
            name: 'chromium',
            use: {
                ...devices['Desktop Chrome']
            }
        },
        {
            name: 'firefox',
            use: {
                ...devices['Desktop Firefox']
            }
        }
    ],
    webServer: {
        command: 'node backend/server.js',
        url: 'http://localhost:3000',
        reuseExistingServer: true,
        timeout: 30000
    }
});
