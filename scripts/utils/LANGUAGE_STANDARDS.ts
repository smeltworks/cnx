import type TTestMode from "../types/TTestMode";

/**
 * The standard that generated code is written to, in each language. The test
 * runner compiles it so, and every tool that checks it reads it so.
 *
 * `static-analysis.sh` cannot import this, so it repeats the one for C;
 * `language-standards.test.ts` fails when the two differ.
 */
const LANGUAGE_STANDARDS: Readonly<Record<TTestMode, string>> = {
  c: "c99",
  cpp: "c++14",
};

export default LANGUAGE_STANDARDS;
