/**
 * What the formatter check prints. Whoever reads it has never seen the check,
 * and it may have found one problem or thousands.
 */
import { describe, expect, it } from "vitest";

import FidelityReport from "../format-fidelity/FidelityReport";

describe("FidelityReport.part", () => {
  it("asks about each text, and keeps what is wrong with any", async () => {
    const asked: string[] = [];
    const part = await FidelityReport.part("texts", ["a", "b", "c"], (text) => {
      asked.push(text);
      return Promise.resolve(text === "b" ? "b is wrong" : null);
    });

    expect(asked).toEqual(["a", "b", "c"]);
    expect(part).toEqual({ name: "texts", tried: 3, problems: ["b is wrong"] });
  });
});

describe("FidelityReport.outcome", () => {
  const files = { name: "files", tried: 3000, problems: [] };

  it("is green when nothing is wrong, and says what was tried", () => {
    const programs = { name: "programs", tried: 20, problems: [] };

    expect(FidelityReport.outcome([programs, files])).toEqual({
      ok: true,
      errors: [],
      info: ["Formatting keeps all of 20 programs and 3000 files."],
    });
  });

  it("shows the first problems of each part, and counts the others", () => {
    const problems = Array.from({ length: 12 }, (_, index) => `wrong ${index}`);
    const programs = { name: "programs", tried: 20, problems };
    const { ok, errors } = FidelityReport.outcome([
      programs,
      { ...files, problems: ["a.cnx: wrong"] },
    ]);
    const text = errors.join("\n");

    expect(ok).toBe(false);
    expect(text).toContain("12 of 20 programs fail:");
    expect(text).toContain("wrong 0");
    expect(text).toContain("wrong 4");
    expect(text).not.toContain("wrong 5");
    expect(text).toContain("... and 7 more");
    expect(text).toContain("1 of 3000 files fail:");
    expect(text).toContain("a.cnx: wrong");
  });

  it("says nothing about a part where nothing is wrong", () => {
    const text = FidelityReport.outcome([
      { name: "programs", tried: 20, problems: ["wrong"] },
      files,
    ]).errors.join("\n");

    expect(text).not.toContain("files");
    expect(text).not.toContain("more");
  });

  it("is red when a part tried nothing, which no part can do", () => {
    const { ok, errors } = FidelityReport.outcome([{ ...files, tried: 0 }]);

    expect(ok).toBe(false);
    expect(errors.join("\n")).toContain(
      "The check itself is broken: it found no files",
    );
  });
});

describe("FidelityReport.withTexts", () => {
  it("shows a program so that it can go into a test as it is", () => {
    const text = " \n #endif\n\tu8 a ;";
    const shown = FidelityReport.withTexts({
      what: "with wide blanks in every gap: a blank line is added before `u8`",
      isProgramKept: true,
      text,
      output: "#endif\n\nu8 a;\n",
    });

    expect(shown.split("\n")).toEqual([
      "with wide blanks in every gap: a blank line is added before `u8`",
      `  given:   ${JSON.stringify(text)}`,
      '  written: "#endif\\n\\nu8 a;\\n"',
    ]);
  });
});
