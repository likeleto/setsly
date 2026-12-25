import { defineConfig } from '@playwright/test';

const publishedUrl = process.env.PLAYWRIGHT_TEST_BASE_URL;
const localUrl = 'http://127.0.0.1:4187/';

export default defineConfig({
  testDir: './tests/e2e',
  use: {
    baseURL: publishedUrl ? `${publishedUrl.replace(/\/+$/, '')}/` : localUrl,
    browserName: 'chromium',
  },
  webServer: publishedUrl ? undefined : {
    command: 'npx vite --host 127.0.0.1 --port 4187 --strictPort',
    url: localUrl,
    reuseExistingServer: false,
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
  },
});
