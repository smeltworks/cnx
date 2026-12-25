import { defineConfig } from "vitest/config";

import JobLimit from "./scripts/utils/JobLimit";

/**
 * The budget of each test and each hook (#1564). vitest's defaults, 5 s a test
 * and 10 s a hook, fit a unit test. A test that starts cold -- a whole
 * transpile that reads headers through the system compiler, a subprocess, a
 * ts-morph Project -- passes them on an idle machine and fails them on a
 * loaded runner, with every assertion true. Measured on 24 cores, the slowest
 * test this budget covers took 4844 ms in a full unit run (55550ebd7) and
 * 5088 ms with a second full unit run beside it (b8f629564). 30 s is six
 * times the loaded reading. Cut to 5 s, the budget times out three tests
 * under that load.
 *
 * Every test gets this budget, not a list of slow files: each list missed the
 * next file that became slow, which then failed CI. The cost is that a hang,
 * or a unit test that becomes very slow, fails after 30 s instead of 5 s.
 */
const TEST_BUDGET_MS = 30_000;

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
