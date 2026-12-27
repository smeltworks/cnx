#!/usr/bin/env node

import { existsSync } from "node:fs";
import { spawn } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const distEntry = join(__dirname, "..", "dist", "index.js");

// Use pre-built bundle when available (fast), fall back to tsx for development
let child;
if (existsSync(distEntry)) {
  child = spawn(process.execPath, [distEntry, ...process.argv.slice(2)], {
    stdio: "inherit",
    cwd: process.cwd(),
  });
} else {
  const tsxPath = join(__dirname, "..", "node_modules", ".bin", "tsx");
  const entryPoint = join(__dirname, "..", "src", "cli", "index.ts");
  child = spawn(tsxPath, [entryPoint, ...process.argv.slice(2)], {
    stdio: "inherit",
    cwd: process.cwd(),
  });
}

child.on("error", (err) => {
  console.error("Failed to start cnx:", err.message);
  process.exit(1);
});

// Whoever stops cnx knows this process alone, so the one that does the work has
// to be told
const PASSED_ON = ["SIGINT", "SIGTERM"];
for (const name of PASSED_ON) process.on(name, () => child.kill(name));

child.on("close", (code, signal) => {
  if (signal === null) process.exit(code);
  // It was stopped, and has no exit code. This process ends in the same way, so
  // that a build does not take half a run for a good one. Should the signal not
  // end it, the exit code says so.
  for (const name of PASSED_ON) process.removeAllListeners(name);
  process.exitCode = 1;
  process.kill(process.pid, signal);
});
