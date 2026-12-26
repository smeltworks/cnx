import { defineConfig } from "vitest/config";

import JobLimit from "./scripts/utils/JobLimit";

/**
 * The budget of each test and each hook (#1564). It is there to end one that
 * hangs. A slow or busy machine must not fail a test whose assertions all
 * hold, and the gate and the pre-push hook run the tests at low priority, so
 * they wait for every other program. With about four programs waiting for each
 * of 24 threads, six tests took 33 to 68 s.
 *
 * Every test gets this budget, and none sets its own but
 * scripts/__tests__/repeated-runs.test.ts, which transpiles a sample of the
 * corpus twice: each list of slow files missed the next one that became slow,
 * which then failed. The cost is that a hang is reported after ten minutes.
 */
const TEST_BUDGET_MS = 10 * 60 * 1000;

export default defineConfig({
  test: {
    // Co-locate tests with source files (*.test.ts pattern)
    // This is intentional - vitest globals are enabled to avoid
    // explicit imports of describe/it/expect in every test file
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    exclude: ["tests/**", "node_modules/**"],
    globals: true,
    // Unset, vitest's own default stands: fewer workers in watch mode than in
    // a run, which JobLimit's "every core" would undo.
    maxWorkers: process.env.CNX_JOBS
      ? JobLimit.of(process.env.CNX_JOBS)
      : undefined,
    testTimeout: TEST_BUDGET_MS,
    hookTimeout: TEST_BUDGET_MS,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: [
        "**/__tests__/**", // Test directories (tests + helpers)
        "**/__testUtils__/**", // Test doubles shared across __tests__ directories
        "src/cli/index.ts", // CLI entry point with module-level bootstrap code
        "src/antlr_parser/**", // Generated ANTLR code (legacy path)
        "src/cnx/PARSE/2-Parse/grammar/**", // Generated cnx parser
        "src/cnx/PARSE/2-Parse/c/grammar/**", // Generated C parser
        "src/cnx/PARSE/2-Parse/cpp/grammar/**", // Generated C++ parser
      ],
      // #1498: the one type-assignment check, the cast's check made before it,
      // the verdicts both give, the place predicate both ask and the integer
      // pair both judge are held to every line and branch, so a pair a table
      // does not cover fails the unit run, not a reading
      thresholds: {
        "src/cnx/utils/ValidTypeAssignment.ts": {
          lines: 100,
          branches: 100,
          functions: 100,
          statements: 100,
        },
        "src/cnx/utils/ValidTypeCast.ts": {
          lines: 100,
          branches: 100,
          functions: 100,
          statements: 100,
        },
        "src/cnx/utils/TypeAssignmentVerdicts.ts": {
          lines: 100,
          branches: 100,
          functions: 100,
          statements: 100,
        },
        "src/cnx/utils/IntegerConversion.ts": {
          lines: 100,
          branches: 100,
          functions: 100,
          statements: 100,
        },
        "src/cnx/utils/NumberPlace.ts": {
          lines: 100,
          branches: 100,
          functions: 100,
          statements: 100,
        },
      },
      reporter: ["text", "html", "lcov"],
      reportsDirectory: "./coverage",
    },
  },
});
