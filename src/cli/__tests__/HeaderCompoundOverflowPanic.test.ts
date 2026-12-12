/**
 * #2617: ADR-044, "A C value clamps": a compound assignment written in cnx is
 * cnx code even when its target comes from a C header, so under `--debug` an
 * overflow of `+<-` on a header variable or on a field of a header struct
 * panics, as `+` on them does. The compound emitted plain C, so 255 +<- 1
 * stored 0 and the debug build ran on.
 *
 * The control is the same program on a sum that fits: it must exit 0, so the
 * assertion cannot pass by a program that always aborts.
 */
import { describe, it, expect } from "vitest";
import DebugBuild from "./DebugBuild";

const HEADER = {
  "counter_header.h":
    "#ifndef COUNTER_HEADER_H\n#define COUNTER_HEADER_H\n#include <stdint.h>\n" +
    "typedef struct {\n    uint8_t count;\n} Counter;\n" +
    "static uint8_t total = 0;\n#endif\n",
};

/** A program that adds 1 to `place`, which starts at `start` */
function program(place: "counter.count" | "total", start: number): string {
  return (
    '#include "counter_header.h"\n\nmut Counter counter;\n\n' +
    `i32 main() {\n    ${place} <- ${start};\n    ${place} +<- 1;\n` +
    "    return 0;\n}\n"
  );
}

describe("a compound assignment to a C header value under --debug (#2617)", () => {
  it.each(["counter.count", "total"] as const)(
    "panics when %s +<- 1 overflows its uint8_t",
    async (place) => {
      const run = await DebugBuild.run(program(place, 255), HEADER);
      expect(run.stderr).toContain("PANIC: Integer overflow in u8 addition");
      expect(run.status).not.toBe(0);
    },
  );

  it.each(["counter.count", "total"] as const)(
    "control: %s runs to completion when the sum fits",
    async (place) => {
      const run = await DebugBuild.run(program(place, 254), HEADER);
      expect(run.stderr).toBe("");
      expect(run.status).toBe(0);
    },
  );
});
