import { spawn } from "node:child_process";
const child = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "dev", "--webpack", "-H", "127.0.0.1"],
  {
    env: {
      ...process.env,
      NEXT_PUBLIC_FOOTBALLIQ_CLOUD: "1",
      API_ORIGIN: "http://127.0.0.1:8011",
    },
    stdio: "inherit",
  },
);
child.on("exit", (code) => (process.exitCode = code ?? 1));
