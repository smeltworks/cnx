/**
 * CNX_JOBS decides how much of the machine a check takes, so a value that
 * cannot be read must stop the check rather than give it every core.
 */

import { availableParallelism } from "node:os";
import JobLimit from "../utils/JobLimit";

describe("JobLimit", () => {
  it.each([
    ["1", 1],
    ["4", 4],
    ["12", 12],
  ])("reads %s as the limit", (setting, limit) => {
    expect(JobLimit.of(setting)).toBe(limit);
  });

  it.each([
    ["unset", undefined],
    ["empty", ""],
  ])("allows every available core when it is %s", (_, setting) => {
    expect(JobLimit.of(setting)).toBe(availableParallelism());
  });

  it.each(["0", "-1", "four", "4x", "2.5", " 4", "04"])(
    "refuses '%s', naming the setting and the value",
    (setting) => {
      expect(() => JobLimit.of(setting)).toThrow(
        `CNX_JOBS must be a positive whole number, not '${setting}'`,
      );
    },
  );
});
