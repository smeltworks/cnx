/**
 * What makes a command fail whose check found something. CI and the gate read
 * the exit code and nothing else, so a check that only prints is always green.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type ICheckOutcome from "../types/ICheckOutcome";
import CheckOutcome from "../utils/CheckOutcome";

const FAILED: ICheckOutcome = { ok: false, errors: ["wrong"], info: [] };
const PASSED: ICheckOutcome = { ok: true, errors: [], info: ["fine"] };

describe("CheckOutcome.report", () => {
  let before: typeof process.exitCode;

  beforeEach(() => {
    before = process.exitCode;
    process.exitCode = undefined;
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    process.exitCode = before;
    vi.restoreAllMocks();
  });

  it("makes the command fail when the check did", () => {
    CheckOutcome.report(FAILED);

    expect(process.exitCode).toBe(1);
  });

  it("lets it pass when nothing is wrong", () => {
    CheckOutcome.report(PASSED);

    expect(process.exitCode).toBeUndefined();
  });

  it("does not take back what failed before", () => {
    CheckOutcome.report(FAILED);
    CheckOutcome.report(PASSED);

    expect(process.exitCode).toBe(1);
  });
});
