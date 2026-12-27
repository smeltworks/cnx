/**
 * #2531, #2736: a header's type named in a cnx declaration is the one the
 * declaring file's own headers declare, wherever the declaration is read.
 * `lib/packs.cnx` declares its values with `packs-types.h`; `lib/reader.cnx`
 * puts `other-types.h`, which declares each name differently, in the same
 * build. The
 * file that reads the values includes neither header, so before #2531 it
 * read whichever declaration the build met first, by include order.
 *
 * Every value is read here in both include orders, through each reader of
 * the record: a member step and a call (2.1's typing), an initializer's
 * fields, a bit-field's sign, a member a type has none of, and the length
 * properties 1.4 folds and 2.3 writes. `tests/bugs/issue-2531-header-struct-fields/`
 * runs the same names through the compiler.
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import Transpiler from "../Transpiler";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";

const PACKS_TYPES_H = `#ifndef PACKS_TYPES_H
#define PACKS_TYPES_H
#include <stdint.h>
typedef uint16_t sample_t[3];
typedef struct {
    uint8_t low;
} Inner;
typedef struct {
    uint32_t level;
    Inner inner;
    uint8_t kind : 3;
    sample_t samples;
    uint32_t (*reader)(void);
} Pack;
void fillPack(Pack *pack);
typedef struct {
    uint8_t low;
    uint8_t high;
} Gauge;
typedef enum { TALLY_NONE, TALLY_SOME } Tally;
typedef struct {
    int level : 3;
    uint8_t mode : 3;
} Signal;
typedef uint32_t (*poll_t)(void);
typedef struct {
    poll_t polls[2];
} Panel;
void fillPanel(Panel *panel);
#endif
`;

const OTHER_TYPES_H = `#ifndef OTHER_TYPES_H
#define OTHER_TYPES_H
#include <stdint.h>
typedef uint32_t sample_t[5];
typedef struct {
    uint32_t low;
} Inner;
typedef struct {
    uint8_t level;
    Inner inner;
    uint8_t kind;
    sample_t samples;
    uint8_t (*reader)(void);
} Pack;
typedef struct {
    uint8_t low : 4;
    uint8_t high : 4;
} Gauge;
typedef struct {
    uint8_t count;
} Tally;
typedef struct {
    uint8_t level : 3;
    int mode : 3;
} Signal;
typedef uint8_t (*poll_t)(void);
typedef struct {
    poll_t polls[2];
} Panel;
#endif
`;

const PACKS_CNX = `#include "packs-types.h"

mut Pack sharedPack;
mut Gauge sharedGauge;
mut Tally sharedTally;
mut Signal sharedSignal;
mut Panel sharedPanel;

void fillShared() {
    fillPack(sharedPack);
    fillPanel(sharedPanel);
}

u32 readNothing() {
    return 0;
}
`;

const READER_CNX = `#include "other-types.h"

u32 otherLowBits() {
    return Gauge.low.type_bit_length;
}
`;

/** Each include order of the two helpers */
const ORDERS = [
  ["lib/packs.cnx", "lib/reader.cnx"],
  ["lib/reader.cnx", "lib/packs.cnx"],
] as const;

let project: string;

beforeAll(() => {
  project = mkdtempSync(join(tmpdir(), "cnx-2531-"));
  mkdirSync(join(project, "lib"));
  writeFileSync(join(project, "lib", "packs-types.h"), PACKS_TYPES_H);
  writeFileSync(join(project, "lib", "other-types.h"), OTHER_TYPES_H);
  writeFileSync(join(project, "lib", "packs.cnx"), PACKS_CNX);
  writeFileSync(join(project, "lib", "reader.cnx"), READER_CNX);
});

afterAll(() => {
  rmSync(project, { recursive: true, force: true });
});

/** `body` as a file including both helpers in `order`, transpiled */
async function transpile(
  name: string,
  order: (typeof ORDERS)[number],
  body: string,
) {
  const dir = join(project, name);
  mkdirSync(dir, { recursive: true });
  const includes = order.map((path) => `#include "../${path}"`).join("\n");
  const input = join(dir, "main.cnx");
  writeFileSync(input, `${includes}\n\n${body}`);
  const result = await new Transpiler(
    { target: "host", input, outDir: dir, noCache: true },
    NodeFileSystem.instance,
  ).transpile({ kind: "files" });
  const main = result.files.find((file) => file.sourcePath === input);
  return {
    // Each error as `line:column code`, the line counted in `body`
    errors: result.errors.map(
      (error) =>
        `${error.line - order.length - 1}:${error.column} ${/E\d{4}/.exec(error.message)?.[0] ?? error.message}`,
    ),
    code: main?.code ?? "",
  };
}

describe("a header type read as its declaring file reads it (#2531, #2736)", () => {
  it.each(ORDERS.map((order, index) => [index, order] as const))(
    "measures and types every value as packs-types.h declares it (order %i)",
    async (index, order) => {
      const result = await transpile(
        `measures-${index}`,
        order,
        `u32 main() {
    u32 gaugeBits <- sharedGauge.type_bit_length;
    u32 gaugeFields <- sharedGauge.type_element_count;
    u32 sampleCount <- sharedPack.samples.type_element_count;
    u32 sampleBits <- sharedPack.samples.type_bit_length;
    u32 lowBits <- sharedPack.inner.low.type_bit_length;
    u32 levelBits <- sharedPack.level.type_bit_length;
    return gaugeBits + gaugeFields + sampleCount + sampleBits + lowBits + levelBits;
}
`,
      );

      expect(result.errors).toEqual([]);
      for (const folded of [
        "gaugeBits = 16",
        "gaugeFields = 2",
        "sampleCount = 3",
        "sampleBits = 48",
        "lowBits = 8",
        "levelBits = 32",
      ]) {
        expect(result.code).toContain(folded);
      }
    },
  );

  it.each(ORDERS.map((order, index) => [index, order] as const))(
    "narrows a field and a call packs-types.h makes wider, and nothing else (order %i)",
    async (index, order) => {
      const result = await transpile(
        `narrows-${index}`,
        order,
        `void readEach() {
    fillShared();
    if (sharedPack.reader = C_NULL) {
        return;
    }
    u8 level <- sharedPack.level;
    u8 read <- sharedPack.reader();
    u8 low <- sharedPack.inner.low;
}
`,
      );

      expect(result.errors).toEqual(["6:16 E0869", "7:15 E0869"]);
    },
  );

  it.each(ORDERS.map((order, index) => [index, order] as const))(
    "narrows the call of an element whose pointer packs-types.h makes wider (order %i)",
    async (index, order) => {
      const result = await transpile(
        `element-${index}`,
        order,
        `void readElement() {
    fillShared();
    if (sharedPanel.polls[1] = C_NULL) {
        return;
    }
    u8 narrow <- sharedPanel.polls[1]();
    u32 wide <- sharedPanel.polls[1]();
}
`,
      );

      expect(result.errors).toEqual(["6:17 E0869"]);
    },
  );

  it.each(ORDERS.map((order, index) => [index, order] as const))(
    "finds the bit-field whose sign the compiler chooses, written either way (order %i)",
    async (index, order) => {
      const result = await transpile(
        `sign-${index}`,
        order,
        `void writeEach() {
    sharedSignal.level <- 1;
    sharedSignal <- { level: 1, mode: 1 };
    sharedSignal.mode <- 1;
    sharedSignal <- { mode: 1 };
}
`,
      );

      expect(result.errors).toEqual(["2:16 E0944", "3:22 E0944"]);
    },
  );

  it.each(ORDERS.map((order, index) => [index, order] as const))(
    "holds to the widths packs-types.h gives its bit-fields (order %i)",
    async (index, order) => {
      const result = await transpile(
        `width-${index}`,
        order,
        `void writeEach() {
    sharedPack.kind <- 100;
    sharedPack <- { kind: 100, level: 0, inner: { low: 0 }, samples: [0*], reader: readNothing };
    sharedPack.kind <- 7;
    sharedPack <- { kind: 7, level: 0, inner: { low: 0 }, samples: [0*], reader: readNothing };
}
`,
      );

      expect(result.errors).toEqual(["2:23 E0881", "3:26 E0881"]);
    },
  );

  it.each(ORDERS.map((order, index) => [index, order] as const))(
    "has no length for the struct packs-types.h gives bit-fields (order %i)",
    async (index, order) => {
      const result = await transpile(
        `length-${index}`,
        order,
        `void measureEach() {
    u32 packBits <- sharedPack.type_bit_length;
    u32 gaugeBits <- sharedGauge.type_bit_length;
}
`,
      );

      expect(result.errors).toEqual(["2:30 E0867"]);
    },
  );

  it.each(ORDERS.map((order, index) => [index, order] as const))(
    "has no member of a type packs-types.h makes an enum (order %i)",
    async (index, order) => {
      const result = await transpile(
        `members-${index}`,
        order,
        `void writeEach() {
    sharedTally.count <- 1;
    sharedGauge.low <- 3;
}
`,
      );

      expect(result.errors).toEqual(["2:15 E0927"]);
    },
  );
});
