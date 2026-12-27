/**
 * Unit tests for the CLI entry point (src/cli/index.ts)
 *
 * Tests the main() function's orchestration of Cli and Runner.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";

// Mock the modules before importing the code under test
vi.mock("../Cli");
vi.mock("../Runner");

// Import the main function (exported for testability)
import main from "../index";
import Cli from "../Cli";
import Runner from "../Runner";

describe("index.ts (CLI entry point)", () => {
  let consoleErrorSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.clearAllMocks();

    consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    consoleErrorSpy.mockRestore();
  });

  it("calls Cli.run() and returns its exit code when shouldRun is false", async () => {
    vi.mocked(Cli.run).mockReturnValue({
      shouldRun: false,
      exitCode: 0,
    });

    await expect(main()).resolves.toBe(0);

    expect(Cli.run).toHaveBeenCalled();
    expect(Runner.execute).not.toHaveBeenCalled();
  });

  it("calls Runner.execute when shouldRun is true", async () => {
    const mockConfig = {
      input: "test.cnx",
      outputPath: "",
      includeDirs: [],
      defines: {},
      verbose: false,
      cppRequired: false,
      noCache: false,
      parseOnly: false,
    };

    vi.mocked(Cli.run).mockReturnValue({
      shouldRun: true,
      exitCode: 0,
      config: mockConfig,
    });
    vi.mocked(Runner.execute).mockResolvedValue(0);

    await expect(main()).resolves.toBe(0);

    expect(Cli.run).toHaveBeenCalled();
    expect(Runner.execute).toHaveBeenCalledWith(mockConfig);
  });

  it("returns exit code 1 when Cli.run returns exitCode 1", async () => {
    vi.mocked(Cli.run).mockReturnValue({
      shouldRun: false,
      exitCode: 1,
    });

    await expect(main()).resolves.toBe(1);
  });

  it("does not call Runner.execute when config is undefined", async () => {
    vi.mocked(Cli.run).mockReturnValue({
      shouldRun: true, // shouldRun is true but config is missing
      exitCode: 0,
      config: undefined,
    });

    await expect(main()).resolves.toBe(0);

    expect(Runner.execute).not.toHaveBeenCalled();
  });
});
