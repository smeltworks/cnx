/** @type {import('jest').Config} */
const config = {
  testEnvironment: "node",
  testMatch: ["**/tests/**/*.test.ts"],
  transform: {
    "^.+\\.tsx?$": "ts-jest",
  },
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json", "node"],
  // The gate counts these tests as one job. They also take less time in one
  // process, since each worker would load TypeScript for itself.
  maxWorkers: 1,
};

module.exports = config;
