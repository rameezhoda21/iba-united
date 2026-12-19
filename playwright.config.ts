import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.TEST_SECRET ||= randomUUID();
const python =
  process.platform == "win32"
    ? ".venv\\Scripts\\python.exe"
    : ".venv/bin/python";
export default defineConfig({
  testDir: "./e2e",
  timeout: 120000,
  expect: { timeout: 20000 },
  workers: 1,
  use: {
    baseURL: "http://127.0.0.1:3311",
    channel: "chrome", actionTimeout: 15000,
    screenshot: "only-on-failure",
    trace: "off",
    video: "off",
  },
  webServer: [
    {
      command: python + " -m uvicorn backend.main:app --port 8010",
      url: "http://127.0.0.1:8010/docs",
      env: {
        LOCAL_AUTH: "1",
        LOCAL_PASSWORD: process.env.TEST_SECRET,
        DATABASE_URL:
          "sqlite:///" +
          join(tmpdir(), randomUUID() + ".db").replaceAll("\\", "/"),
      },
    },
    {
      command: "npm run start -- -H 127.0.0.1 -p 3311",
      url: "http://127.0.0.1:3311",
      timeout: 120000,
    },
  ],
});

