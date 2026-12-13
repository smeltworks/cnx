/**
 * ADR-063 part 2 reserves the `cnx_` prefix, in any case, for every name the
 * transpiler invents, and `ReservedCnxName` is where each one is spelled. A
 * name spelled anywhere else is a second copy of it: rename the helper there
 * and the copy still emits the old name, or names it in an annotation.
 *
 * #2602 found eight such copies across six modules: the string copy helper
 * (and two annotations naming it), the concatenation's `cnx_used`, the return
 * buffer, the three runtime length helpers, a register field named with a
 * keyword, and the include guard. This holds the property instead of the
 * list: outside `ReservedCnxName`, no transpiler module spells the prefix.
 */
import { describe, expect, it } from "vitest";

import SourceScan from "./SourceScan";

// A `cnx_` that begins a name: in a string, after an interpolation, or after
// any character that cannot be part of an identifier. `my_cnx_buffer` and
// `ReservedCnxName` are not the prefix. The upper-case prefix, which only an
// include guard uses, counts where a string starts with it: an upper-case
// TypeScript constant such as `CNX_TYPE_KINDS` is not a C name.
const PREFIX = /(?<![A-Za-z0-9_$])cnx_\w*|(?<=["'`])CNX_\w*/g;
const TRANSPILER = "src/cnx/";
const OWNER = "src/cnx/utils/ReservedCnxName.ts";
// The name of an environment variable the user sets (#2166). It is read from
// the shell and never written into generated C, so it is not a name the
// transpiler invents in the namespace ADR-063 reserves.
const ENVIRONMENT_VARIABLE = "src/cnx/types/CROSS_COMPILER_VARIABLE.ts";

describe("ADR-063: every invented name is spelled in ReservedCnxName", () => {
  const hits = SourceScan.scan(PREFIX).filter((hit) =>
    hit.file.startsWith(TRANSPILER),
  );

  it("no other transpiler module spells the reserved prefix", () => {
    const outside = hits
      .filter((hit) => hit.file !== OWNER && hit.file !== ENVIRONMENT_VARIABLE)
      .map((hit) => `${hit.file}: ${hit.text}`);
    expect(outside).toEqual([]);
  });

  // If the scan stopped reaching the transpiler, the assertion above would
  // pass on an empty list
  it("sees the prefix where it is defined", () => {
    expect(hits.some((hit) => hit.file === OWNER)).toBe(true);
  });

  // A path-keyed exemption detaches silently when its file moves
  it("still needs the environment variable's exemption", () => {
    expect(hits.some((hit) => hit.file === ENVIRONMENT_VARIABLE)).toBe(true);
  });

  // One control per shape a copy was found in
  it.each([
    ['static readonly COPY_HELPER = "cnx_string_copy";', "cnx_string_copy"],
    ["const left = `${capacity}U - cnx_used`;", "cnx_used"],
    ["? `cnx__${memberName}`", "cnx__"],
    ["return `CNX_${sanitized}_H`;", "CNX_"],
  ])("matches the prefix in %s", (line, name) => {
    expect([...line.matchAll(PREFIX)].map((match) => match[0])).toEqual([name]);
  });

  it.each([
    "my_cnx_buffer",
    "ReservedCnxName.PREFIX",
    "cnxState",
    "const kinds = CNX_TYPE_KINDS;",
  ])("does not match %s", (line) => {
    expect([...line.matchAll(PREFIX)]).toEqual([]);
  });

  it("does not count a mention in a comment", () => {
    const source = "   * copied by `cnx_string_copy`, a character at a time\n";
    expect(SourceScan.inComment(source, source.indexOf("cnx_"))).toBe(true);
  });
});
