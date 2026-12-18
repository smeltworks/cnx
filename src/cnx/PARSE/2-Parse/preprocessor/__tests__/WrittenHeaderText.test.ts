import { describe, expect, it } from "vitest";

import WrittenHeaderText from "../WrittenHeaderText";
import DirectiveLines from "../../../../utils/DirectiveLines";
import IncludeDirectiveText from "../../../../utils/IncludeDirectiveText";
import type IHeaderDirectives from "../../../1-Discover/types/IHeaderDirectives";

const LIB = "/p/lib.h";

/**
 * The run's facts as 1.1 gives them: each header's text, and the file each
 * of its includes resolved to, by the spec as written
 */
function run(
  headers: Record<string, { text: string; targets: Record<string, string> }>,
  written: readonly string[] = [LIB],
): WrittenHeaderText {
  const includers = new Map<string, IHeaderDirectives>();
  const texts = new Map<string, string>();
  for (const [path, header] of Object.entries(headers)) {
    const directives = DirectiveLines.of(header.text);
    includers.set(path, {
      directives,
      includes: DirectiveLines.includes(directives).map((include) => ({
        ...include,
        target: header.targets[IncludeDirectiveText.specOf(include)] ?? null,
      })),
    });
    texts.set(path, header.text);
  }
  return WrittenHeaderText.of({ paths: written, includers }, texts);
}

const HAND = {
  text: '#ifndef HAND_H\n#define HAND_H\n#include "lib.h"\nint hand(void);\n#endif\n',
  targets: { '"lib.h"': LIB },
};

describe("WrittenHeaderText", () => {
  describe("unit", () => {
    it("inlines a header that includes one the run writes, that include blanked", () => {
      const text = run({ "/p/hand.h": HAND }).unit(
        '#include "hand.h"\n',
        new Map([['#include "hand.h"', "/p/hand.h"]]),
      );

      expect(text).toBe(
        '# 1 "/p/hand.h" 1\n' +
          "#ifndef HAND_H\n#define HAND_H\n\nint hand(void);\n#endif\n" +
          '# 2 "<stdin>" 2\n',
      );
    });

    it("changes nothing in a unit that reaches no header the run writes", () => {
      const text = run({ "/p/hand.h": HAND }).unit(
        '#include <stdio.h>\n#include "plain.h"\n',
        new Map([['#include "plain.h"', "/p/plain.h"]]),
      );

      expect(text).toBeNull();
    });

    it("blanks the unit's own include of a header the run writes", () => {
      const text = run({}).unit(
        '#include "lib.h"\n#include <stdio.h>\n',
        new Map([['#include "lib.h"', LIB]]),
      );

      expect(text).toBe("\n#include <stdio.h>\n");
    });

    it("inlines an absolute include by its path, with no target given", () => {
      const text = run({ "/p/hand.h": HAND }).unit(
        '#include "/p/hand.h"\n',
        undefined,
      );

      expect(text).toContain('# 1 "/p/hand.h" 1\n');
    });

    it("inlines each header of a chain inside the one that includes it", () => {
      const text = run({
        "/p/a.h": {
          text: '#include "b.h"\nint a;\n',
          targets: { '"b.h"': "/p/b.h" },
        },
        "/p/b.h": {
          text: '#include "lib.h"\nint b;\n',
          targets: { '"lib.h"': LIB },
        },
      }).unit('#include "a.h"\n', new Map([['#include "a.h"', "/p/a.h"]]));

      expect(text).toBe(
        '# 1 "/p/a.h" 1\n' +
          '# 1 "/p/b.h" 1\n\nint b;\n# 2 "/p/a.h" 2\n' +
          "int a;\n" +
          '# 2 "<stdin>" 2\n',
      );
    });

    it("spells a quoted include the includer's own directory holds by its path", () => {
      const text = run({
        "/p/hand.h": {
          text: '#include "near.h"\n#include "far.h"\n#include <sys.h>\n#include "lib.h"\n',
          targets: {
            '"near.h"': "/p/near.h",
            '"far.h"': "/inc/far.h",
            "<sys.h>": "/p/sys.h",
            '"lib.h"': LIB,
          },
        },
      }).unit('#include "/p/hand.h"\n', undefined);

      expect(text).toBe(
        '# 1 "/p/hand.h" 1\n' +
          '#include "/p/near.h"\n#include "far.h"\n#include <sys.h>\n\n' +
          '# 2 "<stdin>" 2\n',
      );
    });

    it("keeps the lines of a directive a backslash-newline continues", () => {
      const text = run({
        "/p/a.h": {
          text: '#include \\\n  "b.h"\nint a;\n',
          targets: { '"b.h"': "/p/b.h" },
        },
        "/p/b.h": {
          text: '#include \\\n  "lib.h"\nint b;\n',
          targets: { '"lib.h"': LIB },
        },
      }).unit('#include "/p/a.h"\n', undefined);

      expect(text).toBe(
        '# 1 "/p/a.h" 1\n' +
          '# 1 "/p/b.h" 1\n\n\nint b;\n# 3 "/p/a.h" 2\n' +
          "int a;\n" +
          '# 2 "<stdin>" 2\n',
      );
    });

    it("guards a #pragma once header, defining the guard where the pragma was", () => {
      const text = run({
        "/p/once.h": {
          text: '#pragma once\n#include "lib.h"\nint once;\n',
          targets: { '"lib.h"': LIB },
        },
      }).unit(
        '#include "once.h"\n#include "once.h"\n',
        new Map([['#include "once.h"', "/p/once.h"]]),
      );

      const block = (line: number): string =>
        "#ifndef __CNX_ONCE_0\n" +
        '# 1 "/p/once.h" 1\n' +
        "#define __CNX_ONCE_0\n\nint once;\n" +
        `# ${line} "<stdin>" 2\n` +
        "#endif\n" +
        `# ${line + 1} "<stdin>"`;
      expect(text).toBe(`${block(1)}\n${block(2)}\n`);
    });

    // Review of #2745: the guard `unit` writes is the line `isOnceGuard`
    // recognizes, so 1.2 strips exactly the line it added
    it("recognizes the guard's #define it writes, and no other #define", () => {
      const text = run({
        "/p/once.h": {
          text: '#pragma once\n#include "lib.h"\n#define LIMIT 4\n',
          targets: { '"lib.h"': LIB },
        },
      }).unit(
        '#include "once.h"\n',
        new Map([['#include "once.h"', "/p/once.h"]]),
      );

      expect(text).not.toBeNull();
      const defines = (text ?? "")
        .split("\n")
        .filter((line) => line.startsWith("#define"));
      expect(
        defines.map((line) => [line, WrittenHeaderText.isOnceGuard(line)]),
      ).toEqual([
        ["#define __CNX_ONCE_0", true],
        ["#define LIMIT 4", false],
      ]);
      // NEGATIVE CONTROL: a guard name given a value is the header's own macro
      expect(WrittenHeaderText.isOnceGuard("#define __CNX_ONCE_0 1")).toBe(
        false,
      );
    });

    it("numbers each header's guard by its place in the run", () => {
      const once = {
        text: '#pragma once\n#include "lib.h"\n',
        targets: { '"lib.h"': LIB },
      };
      const text = run({ "/p/first.h": once, "/p/second.h": once }).unit(
        '#include "/p/second.h"\n',
        undefined,
      );

      expect(text).toContain("#ifndef __CNX_ONCE_1\n");
      expect(text).not.toContain("__CNX_ONCE_0");
    });

    it("resyncs the line after each #else, #elif and #endif of a text that inlines a header", () => {
      const text = run({
        "/p/a.h": {
          text: '#ifdef X\n#include "b.h"\n#elif Y\nint y;\n#else\nint a;\n#endif\nint z;\n',
          targets: { '"b.h"': "/p/b.h" },
        },
        "/p/b.h": {
          text: '#include "lib.h"\nint b;\n',
          targets: { '"lib.h"': LIB },
        },
      }).unit('#include "/p/a.h"\n', undefined);

      expect(text).toBe(
        '# 1 "/p/a.h" 1\n' +
          "#ifdef X\n" +
          '# 1 "/p/b.h" 1\n\nint b;\n# 3 "/p/a.h" 2\n' +
          '#elif Y\n# 4 "/p/a.h"\n' +
          "int y;\n" +
          '#else\n# 6 "/p/a.h"\n' +
          "int a;\n" +
          '#endif\n# 8 "/p/a.h"\n' +
          "int z;\n" +
          '# 2 "<stdin>" 2\n',
      );
    });

    it("adds no resync to a text that inlines nothing", () => {
      const text = run({
        "/p/hand.h": {
          text: '#ifdef X\n#include "lib.h"\n#endif\n',
          targets: { '"lib.h"': LIB },
        },
      }).unit('#include "/p/hand.h"\n', undefined);

      expect(text).toBe(
        '# 1 "/p/hand.h" 1\n#ifdef X\n\n#endif\n# 2 "<stdin>" 2\n',
      );
    });

    it("blanks an include of a header the inlining is already inside", () => {
      const text = run({
        "/p/a.h": {
          text: '#include "b.h"\nint a;\n',
          targets: { '"b.h"': "/p/b.h" },
        },
        "/p/b.h": {
          text: '#include "a.h"\n#include "lib.h"\nint b;\n',
          targets: { '"a.h"': "/p/a.h", '"lib.h"': LIB },
        },
      }).unit('#include "/p/a.h"\n', undefined);

      expect(text).toBe(
        '# 1 "/p/a.h" 1\n' +
          '# 1 "/p/b.h" 1\n\n\nint b;\n# 2 "/p/a.h" 2\n' +
          "int a;\n" +
          '# 2 "<stdin>" 2\n',
      );
    });

    it("escapes a backslash and a quote in a marker's file name", () => {
      const odd = '/p/we"ird\\dir/hand.h';
      const text = run({
        [odd]: {
          text: '#include "near.h"\n#include "lib.h"\n',
          targets: { '"near.h"': '/p/we"ird\\dir/near.h', '"lib.h"': LIB },
        },
      }).unit('#include "x.h"\n', new Map([['#include "x.h"', odd]]));

      expect(text).toBe(
        String.raw`# 1 "/p/we\"ird\\dir/hand.h" 1` +
          '\n#include "near.h"\n\n# 2 "<stdin>" 2\n',
      );
    });

    it("drops a byte order mark and ends a text with no final newline", () => {
      const text = run({
        "/p/hand.h": {
          text: '﻿#include "lib.h"\nint hand;',
          targets: { '"lib.h"': LIB },
        },
      }).unit('#include "/p/hand.h"\n', undefined);

      expect(text).toBe('# 1 "/p/hand.h" 1\n\nint hand;\n# 2 "<stdin>" 2\n');
    });

    it("keeps the line count of a blanked include in CRLF text", () => {
      const text = run({
        "/p/hand.h": {
          text: '#include "lib.h"\r\nint hand;\r\n',
          targets: { '"lib.h"': LIB },
        },
      }).unit('#include "/p/hand.h"\n', undefined);

      expect(text).toBe('# 1 "/p/hand.h" 1\n\nint hand;\r\n# 2 "<stdin>" 2\n');
    });
  });

  describe("macroRegion", () => {
    it("includes each file in order between markers the output is cut at", () => {
      const text = run({ "/p/hand.h": HAND }).macroRegion([
        "/p/early.h",
        "/p/hand.h",
      ]);

      expect(text).toBe(
        '# 1 "<cnx-imacros>" 1\n' +
          '#include "/p/early.h"\n' +
          '# 1 "/p/hand.h" 1\n' +
          "#ifndef HAND_H\n#define HAND_H\n\nint hand(void);\n#endif\n" +
          '# 3 "<cnx-imacros>" 2\n' +
          '# 1 "<stdin>" 2\n',
      );
    });

    it("gives no region when no file is one the run must inline", () => {
      expect(run({ "/p/hand.h": HAND }).macroRegion(["/p/early.h"])).toBeNull();
    });
  });
});
