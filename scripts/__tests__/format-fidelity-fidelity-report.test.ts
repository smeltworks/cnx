/**
 * What the formatter check prints. Whoever reads it has never seen the check,
 * and it may have found one problem or thousands.
 */
import { describe, expect, it } from "vitest";

import FidelityReport from "../format-fidelity/FidelityReport";
import type IFidelityProblem from "../types/IFidelityProblem";

const wrong = (message: string, isLayoutOnly = true): IFidelityProblem => ({
  message,
  isLayoutOnly,
});

describe("FidelityReport.part", () => {
  it("asks about each text, and keeps what is wrong with any", async () => {
    // As many as there are programs, for the last one counts as the first does
    const texts = Array.from({ length: 1000 }, (_, index) => `text ${index}`);
    const asked: string[] = [];
    const part = await FidelityReport.part("texts", texts, (text) => {
      asked.push(text);
      return Promise.resolve(text === "text 999" ? wrong("wrong") : null);
    });

    expect(asked).toEqual(texts);
    expect(part).toEqual({
      name: "texts",
      tried: 1000,
      problems: [wrong("wrong")],
    });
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
    const problems = Array.from({ length: 12 }, (_, index) =>
      wrong(`wrong ${index}`),
    );
    const { ok, errors } = FidelityReport.outcome([
      { name: "programs", tried: 20, problems },
      { ...files, problems: [wrong("a.cnx: wrong")] },
    ]);

    expect(ok).toBe(false);
    expect(errors.slice(0, 10)).toEqual([
      "12 of 20 programs fail, 0 of them in more than their layout:",
      "wrong 0",
      "wrong 1",
      "wrong 2",
      "wrong 3",
      "wrong 4",
      "... and 7 more",
      "",
      "1 of 3000 files fail, 0 of them in more than their layout:",
      "a.cnx: wrong",
    ]);
  });

  it("shows first what is more than a layout, however many layouts are wrong", () => {
    // `prettier --write` repairs a layout, and it would save the damage as well
    const layouts = Array.from({ length: 12 }, () => wrong("only laid out"));
    const problems = [...layouts, wrong("a comment is lost", false)];
    const { errors } = FidelityReport.outcome([{ ...files, problems }]);

    expect(errors.slice(0, 3)).toEqual([
      "13 of 3000 files fail, 1 of them in more than their layout:",
      "a comment is lost",
      "only laid out",
    ]);
  });

  it("says what to do about a failure, and what not", () => {
    const { errors } = FidelityReport.outcome([
      { ...files, problems: [wrong("wrong")] },
    ]);
    const advice = errors.slice(errors.indexOf("wrong")).join(" ");

    expect(advice).toContain("Put the text into prettier-plugin/tests");
    // A repair that is not built changes nothing in what the check loads
    expect(advice).toContain("run `npm run plugin:build`");
    expect(advice).toContain("Do not run `prettier --write` before");
  });

  it("says nothing about a part where nothing is wrong", () => {
    const text = FidelityReport.outcome([
      { name: "programs", tried: 20, problems: [wrong("wrong")] },
      files,
    ]).errors.join("\n");

    expect(text).not.toContain("files");
    expect(text).not.toContain("... and");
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
    const problem = FidelityReport.withTexts({
      what: "with wide blanks in every gap: a blank line is added before `u8`",
      isLayoutOnly: true,
      text,
      output: "#endif\n\nu8 a;\n",
    });

    expect(problem.isLayoutOnly).toBe(true);
    expect(problem.message.split("\n")).toEqual([
      "with wide blanks in every gap: a blank line is added before `u8`",
      `  given:   ${JSON.stringify(text)}`,
      `  written: ${JSON.stringify("#endif\n\nu8 a;\n")}`,
    ]);
  });

  it("shows what was written only when something was", () => {
    const writtenOf = (output: string | null): boolean =>
      FidelityReport.withTexts({
        what: "wrong",
        isLayoutOnly: false,
        text: "",
        output,
      }).message.includes("written:");

    expect(writtenOf("")).toBe(true);
    expect(writtenOf(null)).toBe(false);
  });
});
