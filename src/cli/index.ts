#!/usr/bin/env node
/**
 * cnx transpiler CLI
 * A safer C for embedded systems development
 */

import Cli from "./Cli";
import Runner from "./Runner";
import ServeCommand from "./serve/ServeCommand";

/**
 * Main entry point for the CLI
 * Exported for testability
 *
 * @returns the exit code
 */
async function main(): Promise<number> {
  const result = Cli.run();

  // Handle serve mode (JSON-RPC server)
  if (result.serveMode) {
    await ServeCommand.run({ debug: result.serveDebug });
    process.exit(0);
  }

  if (result.shouldRun && result.config) {
    return Runner.execute(result.config);
  }

  return result.exitCode;
}

// Only auto-execute when run directly (not when imported for testing)
// Check for vitest environment variable set by the test runner
if (!process.env.VITEST) {
  try {
    // Not `process.exit`: what a pipe has not taken yet would be lost
    process.exitCode = await main();
  } catch (err: unknown) {
    console.error("Unexpected error:", err);
    process.exit(1);
  }
}

export default main;
