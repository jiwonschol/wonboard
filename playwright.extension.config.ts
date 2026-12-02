import { defineConfig } from "@playwright/test";
// 확장판 시험. `pnpm build:extension`이 만든 dist-extension/chrome을 Chromium에 압축 해제 상태로
// 띄운다. 확장은 서버 없이 돌므로 webServer를 두지 않는다.
export default defineConfig({
  testDir: "./tests/extension-e2e",
  timeout: 90000,
  workers: 1,
  reporter: "list",
  outputDir: "./test-results/extension",
});
