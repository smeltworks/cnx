import { describe, it, expect } from "vitest";
import UnreadablePath from "../UnreadablePath";

describe("UnreadablePath.says", () => {
  it.each(["ENOENT", "ENOTDIR", "EACCES", "EPERM"])(
    "is true of a call that failed with %s",
    (code) => {
      expect(
        UnreadablePath.says(Object.assign(new Error("failed"), { code })),
      ).toBe(true);
    },
  );

  it.each(["EMFILE", "ELOOP", "EIO"])(
    "is false of a call that failed with %s",
    (code) => {
      expect(
        UnreadablePath.says(Object.assign(new Error("failed"), { code })),
      ).toBe(false);
    },
  );

  it("is false of a defect, whatever its message names", () => {
    expect(UnreadablePath.says(new TypeError("ENOENT: not a function"))).toBe(
      false,
    );
  });
});
