import { execSync, spawn } from "node:child_process";
import { rmSync } from "node:fs";

// Only ever the throwaway folder, whatever the environment says.
rmSync(".tmp/e2e", { recursive: true, force: true });

for (const command of ["prisma migrate deploy", "prisma db seed", "next build"]) {
  execSync(`npx ${command}`, { stdio: "inherit" });
}
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start"], {
  stdio: "inherit",
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => server.kill(signal));
}
server.on("exit", (code) => process.exit(code ?? 0));
