import { relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";

import WrittenHeaderMacroUse from "../WrittenHeaderMacroUse";
import DirectiveLines from "../../../../utils/DirectiveLines";
import type IHeaderDirectives from "../../../1-Discover/types/IHeaderDirectives";

/** A header's directives, each include resolved by `targets`, as 1.1 reads them */
function header(
  text: string,
  targets: Record<string, string> = {},
): IHeaderDirectives {
  const directives = DirectiveLines.of(text);
  return {
    directives,
    includes: DirectiveLines.includes(directives).map((include) => ({
      ...include,
      target: targets[include.path] ?? null,
    })),
  };
}

const LIB_H = `#ifndef LIB_H
#define LIB_H
#define GPIO__DR (*(volatile uint32_t*)(0x40000100U))
#endif
`;

describe("WrittenHeaderMacroUse", () => {
  it("names each condition that reads a macro a header the run writes defines", () => {
    const warnings = WrittenHeaderMacroUse.warnings(
      new Map([
        [
          "/p/hand.h",
          header(
            '#include "lib.h"\n#ifdef GPIO__DR\nint fast(void);\n#endif\n#if defined(LIB_H) && LIB_H\nint lib(void);\n#endif\n',
            { "lib.h": "/p/lib.h" },
          ),
        ],
      ]),
      new Map([["/p/lib.h", LIB_H]]),
    );

    expect(warnings).toEqual([
      "/p/hand.h:2: #ifdef reads GPIO__DR, which /p/lib.h defines. That header is written by this run, so cnx reads /p/hand.h without it, as if GPIO__DR were not defined",
      "/p/hand.h:5: #if reads LIB_H, which /p/lib.h defines. That header is written by this run, so cnx reads /p/hand.h without it, as if LIB_H were not defined",
    ]);
  });

  // Review of #2745: a header is one file however its path is spelled, as
  // WrittenHeaderText, which blanks the include, reads it: the run's output
  // path may be relative while 1.1 names the file an include reaches by its
  // absolute path
  it("names a written header the include reaches however the run spells its path", () => {
    const lib = resolve("p/lib.h");
    const warnings = WrittenHeaderMacroUse.warnings(
      new Map([
        [
          resolve("p/hand.h"),
          header('#include "lib.h"\n#ifdef GPIO__DR\n#endif\n', {
            "lib.h": lib,
          }),
        ],
      ]),
      new Map([[relative(process.cwd(), lib), LIB_H]]),
    );

    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain(`which ${lib} defines`);
  });

  it("reaches a header the run writes through other headers", () => {
    const warnings = WrittenHeaderMacroUse.warnings(
      new Map([
        [
          "/p/outer.h",
          header('#include "hand.h"\n#ifndef GPIO__DR\n#endif\n', {
            "hand.h": "/p/hand.h",
          }),
        ],
        ["/p/hand.h", header('#include "lib.h"\n', { "lib.h": "/p/lib.h" })],
      ]),
      new Map([["/p/lib.h", LIB_H]]),
    );

    expect(warnings).toEqual([
      "/p/outer.h:2: #ifndef reads GPIO__DR, which /p/lib.h defines. That header is written by this run, so cnx reads /p/outer.h without it, as if GPIO__DR were not defined",
    ]);
  });

  it("names nothing a condition reads that no such header defines, nor a use outside a condition", () => {
    const warnings = WrittenHeaderMacroUse.warnings(
      new Map([
        [
          "/p/hand.h",
          header(
            '#include "lib.h"\n#include "other.h"\n#ifdef HAND_FEATURE\n#endif\n#define READ() (GPIO__DR)\nint gpio = GPIO__DR;\n#ifdef OTHER_H\n#endif\n',
            { "lib.h": "/p/lib.h", "other.h": "/p/other.h" },
          ),
        ],
      ]),
      new Map([
        ["/p/lib.h", LIB_H],
        ["/q/elsewhere.h", "#define OTHER_H\n"],
      ]),
    );

    expect(warnings).toEqual([]);
  });

  it("follows a cycle among the headers once", () => {
    const warnings = WrittenHeaderMacroUse.warnings(
      new Map([
        [
          "/p/a.h",
          header('#include "b.h"\n#include "lib.h"\n', {
            "b.h": "/p/b.h",
            "lib.h": "/p/lib.h",
          }),
        ],
        [
          "/p/b.h",
          header('#include "a.h"\n#if GPIO__DR\n#endif\n', { "a.h": "/p/a.h" }),
        ],
      ]),
      new Map([["/p/lib.h", LIB_H]]),
    );

    expect(warnings).toEqual([
      "/p/b.h:2: #if reads GPIO__DR, which /p/lib.h defines. That header is written by this run, so cnx reads /p/b.h without it, as if GPIO__DR were not defined",
    ]);
  });
});
