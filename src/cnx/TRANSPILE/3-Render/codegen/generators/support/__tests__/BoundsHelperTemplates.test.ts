/**
 * ADR-044 (#2602): the helpers that narrow a value into `clamp(low, high)`
 * and `wrap(low, high)`. Their text is C, so it is tested as C: compiled
 * under the warnings MISRA's conversion rules track and run against a
 * 128-bit reference, every value and every pair of bounds for the 8-bit
 * types and boundary-biased samples for the wider ones.
 */
import { describe, it, expect } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { join } from "node:path";
import { tmpdir } from "node:os";

import BoundsHelperTemplates from "../BoundsHelperTemplates";
import ClampTypes from "../../../../../2-Plan/ClampTypes";
import OverflowHelper from "../../../../../2-Plan/OverflowHelper";
import invariant from "../../../../../../utils/invariant";
import ReservedCnxName from "../../../../../../utils/ReservedCnxName";

const TYPES = ["u8", "u16", "u32", "u64", "i8", "i16", "i32", "i64"];

function helpers(): string {
  return TYPES.flatMap((cnxType) =>
    (["clamp", "wrap"] as const).map((behavior) =>
      BoundsHelperTemplates.of(
        ClampTypes.of(cnxType),
        ReservedCnxName.overflowHelper(behavior, "bounds", cnxType),
        behavior,
      ),
    ),
  ).join("\n");
}

const OPERATIONS = ["add", "sub", "mul", "div", "mod"] as const;

/**
 * The `wrap(low, high)` operations, as 2.2 plans them: computed in a wider
 * type up to 32 bits, by residues at 64
 */
function operations(): string {
  return TYPES.flatMap((cnxType) =>
    OPERATIONS.map((operation) => {
      const helper = OverflowHelper.ofBoundedOperation(operation, cnxType);
      invariant(helper.reduces !== undefined, "an operation helper reduces");
      return BoundsHelperTemplates.ofOperation(
        helper.types,
        helper.name,
        helper.reduces,
      );
    }),
  ).join("\n");
}

/**
 * The reference: wrap is `low + ((v - low) mod span)` with a modulo that is
 * never negative, clamp the nearest bound. Bounds that are the type's own
 * limits are E0954, so they are skipped.
 */
const CHECKER = String.raw`
typedef __int128 big;
static big wrapped(big v, big lo, big hi) { big s = hi - lo + 1; big o = (v - lo) % s; if (o < 0) { o += s; } return lo + o; }
static big clamped(big v, big lo, big hi) { return v < lo ? lo : (v > hi ? hi : v); }
typedef unsigned __int128 unsignedBig;
/* A u64 product reaches 2^128, past a signed 128-bit value */
static big wrappedProduct(uint64_t a, uint64_t b, uint64_t lo, uint64_t hi) { unsignedBig s = (unsignedBig)hi - lo + 1U; unsignedBig p = (unsignedBig)a * b; return (big)(lo + (unsignedBig)((p % s + s - lo % s) % s)); }
static unsigned long long state = 88172645463325252ULL;
static unsigned long long next(void) { state ^= state << 13; state ^= state >> 7; state ^= state << 17; return state; }
static long long failures = 0;
#define CHECK(T, sfx, MIN, MAX, v, lo, hi) do { \
  if ((big)(lo) <= (big)(hi) && !((big)(lo) == (big)(MIN) && (big)(hi) == (big)(MAX))) { \
    big w = (big)cnx_wrap_bounds_##sfx((T)(v), (T)(lo), (T)(hi)); \
    big c = (big)cnx_clamp_bounds_##sfx((T)(v), (T)(lo), (T)(hi)); \
    if (w != wrapped((big)(T)(v), (big)(T)(lo), (big)(T)(hi)) || c != clamped((big)(T)(v), (big)(T)(lo), (big)(T)(hi))) { \
      if (failures++ < 5) { printf(#sfx " v=%lld lo=%lld hi=%lld wrap=%lld clamp=%lld\n", (long long)(T)(v), (long long)(T)(lo), (long long)(T)(hi), (long long)w, (long long)c); } } } } while (0)
#define ONE(T, B, sfx, op, expr, a, b, lo, hi) do { \
    big got = (big)cnx_wrap_bounds_##op##_##sfx((T)(a), (B)(b), (T)(lo), (T)(hi)); \
    big want = wrapped((expr), (big)(T)(lo), (big)(T)(hi)); \
    if (got != want) { if (failures++ < 5) { printf(#op "_" #sfx " a=%lld b=%lld lo=%lld hi=%lld got=%lld\n", (long long)(T)(a), (long long)(B)(b), (long long)(T)(lo), (long long)(T)(hi), (long long)got); } } } while (0)
#define OPERATE(T, sfx, MIN, MAX, a, b, lo, hi) do { \
  if ((big)(lo) <= (big)(hi) && !((big)(lo) == (big)(MIN) && (big)(hi) == (big)(MAX))) { \
    big ea = (big)(T)(a), eb = (big)(T)(b); \
    ONE(T, T, sfx, add, ea + eb, a, b, lo, hi); \
    ONE(T, T, sfx, sub, ea - eb, a, b, lo, hi); \
    if (MIN == 0) { ONE(T, T, sfx, mul, wrappedProduct((uint64_t)(a), (uint64_t)(b), (uint64_t)(lo), (uint64_t)(hi)), a, b, lo, hi); } else { ONE(T, T, sfx, mul, ea * eb, a, b, lo, hi); } \
    if (eb != 0) { ONE(T, T, sfx, div, ea / eb, a, b, lo, hi); ONE(T, T, sfx, mod, ea % eb, a, b, lo, hi); } } } while (0)
/* A divisor is the wider type B (#94), so one past T divides whole */
#define DIVIDE(T, B, sfx, MIN, MAX, a, b, lo, hi) do { \
  if ((big)(lo) <= (big)(hi) && !((big)(lo) == (big)(MIN) && (big)(hi) == (big)(MAX))) { \
    big ea = (big)(T)(a), eb = (big)(B)(b); \
    if (eb != 0) { ONE(T, B, sfx, div, ea / eb, a, b, lo, hi); ONE(T, B, sfx, mod, ea % eb, a, b, lo, hi); } } } while (0)
static unsigned long long pick(unsigned bits) {
  unsigned long long mask = bits == 64U ? ~0ULL : ((1ULL << bits) - 1ULL);
  switch (next() % 6U) { case 0: return 0U; case 1: return mask; case 2: return mask >> 1; case 3: return (mask >> 1) + 1U; case 4: return next() % 5U; default: return next() & mask; }
}
int main(void) {
  for (int lo = 0; lo < 256; lo++) { for (int hi = lo; hi < 256; hi++) { for (int v = 0; v < 256; v++) { CHECK(uint8_t, u8, 0, UINT8_MAX, v, lo, hi); } } }
  for (int lo = -128; lo < 128; lo++) { for (int hi = lo; hi < 128; hi++) { for (int v = -128; v < 128; v++) { CHECK(int8_t, i8, INT8_MIN, INT8_MAX, v, lo, hi); } } }
  for (long i = 0; i < 2000000; i++) {
    unsigned long long a = pick(16U), b = pick(16U), v = pick(16U);
    CHECK(uint16_t, u16, 0, UINT16_MAX, v, a < b ? a : b, a < b ? b : a);
    { int16_t x = (int16_t)a, y = (int16_t)b; CHECK(int16_t, i16, INT16_MIN, INT16_MAX, (int16_t)v, x < y ? x : y, x < y ? y : x); }
    a = pick(32U); b = pick(32U); v = pick(32U);
    CHECK(uint32_t, u32, 0, UINT32_MAX, v, a < b ? a : b, a < b ? b : a);
    { int32_t x = (int32_t)a, y = (int32_t)b; CHECK(int32_t, i32, INT32_MIN, INT32_MAX, (int32_t)v, x < y ? x : y, x < y ? y : x); }
    a = pick(64U); b = pick(64U); v = pick(64U);
    CHECK(uint64_t, u64, 0, UINT64_MAX, v, a < b ? a : b, a < b ? b : a);
    { int64_t x = (int64_t)a, y = (int64_t)b; CHECK(int64_t, i64, INT64_MIN, INT64_MAX, (int64_t)v, x < y ? x : y, x < y ? y : x); }
  }
  for (int k = 0; k < 24; k++) {
    unsigned long long x = pick(8U), y = pick(8U);
    for (int a = 0; a < 256; a++) { for (int b = 0; b < 256; b++) {
      OPERATE(uint8_t, u8, 0, UINT8_MAX, a, b, x < y ? x : y, x < y ? y : x);
      { int8_t sa = (int8_t)a, sb = (int8_t)b, sx = (int8_t)x, sy = (int8_t)y; OPERATE(int8_t, i8, INT8_MIN, INT8_MAX, sa, sb, sx < sy ? sx : sy, sx < sy ? sy : sx); }
    } }
  }
  for (long i = 0; i < 300000; i++) {
    unsigned long long a = pick(16U), b = pick(16U), x = pick(16U), y = pick(16U);
    OPERATE(uint16_t, u16, 0, UINT16_MAX, a, b, x < y ? x : y, x < y ? y : x);
    { int16_t sa = (int16_t)a, sb = (int16_t)b, sx = (int16_t)x, sy = (int16_t)y; OPERATE(int16_t, i16, INT16_MIN, INT16_MAX, sa, sb, sx < sy ? sx : sy, sx < sy ? sy : sx); }
    a = pick(32U); b = pick(32U); x = pick(32U); y = pick(32U);
    OPERATE(uint32_t, u32, 0, UINT32_MAX, a, b, x < y ? x : y, x < y ? y : x);
    { int32_t sa = (int32_t)a, sb = (int32_t)b, sx = (int32_t)x, sy = (int32_t)y; OPERATE(int32_t, i32, INT32_MIN, INT32_MAX, sa, sb, sx < sy ? sx : sy, sx < sy ? sy : sx); }
  }
  for (long i = 0; i < 300000; i++) {
    unsigned long long a = pick(8U), b = pick(32U), x = pick(8U), y = pick(8U);
    DIVIDE(uint8_t, uint32_t, u8, 0, UINT8_MAX, a, b, x < y ? x : y, x < y ? y : x);
    { int8_t sa = (int8_t)a, sx = (int8_t)x, sy = (int8_t)y; DIVIDE(int8_t, int32_t, i8, INT8_MIN, INT8_MAX, sa, (int32_t)b, sx < sy ? sx : sy, sx < sy ? sy : sx); }
    a = pick(16U); x = pick(16U); y = pick(16U);
    DIVIDE(uint16_t, uint32_t, u16, 0, UINT16_MAX, a, b, x < y ? x : y, x < y ? y : x);
    { int16_t sa = (int16_t)a, sx = (int16_t)x, sy = (int16_t)y; DIVIDE(int16_t, int32_t, i16, INT16_MIN, INT16_MAX, sa, (int32_t)b, sx < sy ? sx : sy, sx < sy ? sy : sx); }
    a = pick(32U); b = pick(64U); x = pick(32U); y = pick(32U);
    DIVIDE(uint32_t, uint64_t, u32, 0, UINT32_MAX, a, b, x < y ? x : y, x < y ? y : x);
    { int32_t sa = (int32_t)a, sx = (int32_t)x, sy = (int32_t)y; DIVIDE(int32_t, int64_t, i32, INT32_MIN, INT32_MAX, sa, (int64_t)b, sx < sy ? sx : sy, sx < sy ? sy : sx); }
  }
  for (long i = 0; i < 300000; i++) {
    unsigned long long a = pick(64U), b = pick(64U), x = pick(64U), y = pick(64U);
    OPERATE(uint64_t, u64, 0, UINT64_MAX, a, b, x < y ? x : y, x < y ? y : x);
    { int64_t sa = (int64_t)a, sb = (int64_t)b, sx = (int64_t)x, sy = (int64_t)y; OPERATE(int64_t, i64, INT64_MIN, INT64_MAX, sa, sb, sx < sy ? sx : sy, sx < sy ? sy : sx); }
  }
  printf("failures=%lld\n", failures);
  return failures != 0;
}
`;

describe("BoundsHelperTemplates", () => {
  it("names each helper by behavior, operation and type", () => {
    const text = helpers();
    expect(text).toContain(
      "static inline uint8_t cnx_clamp_bounds_u8(uint8_t value, uint8_t low, uint8_t high)",
    );
    expect(text).toContain(
      "static inline int64_t cnx_wrap_bounds_i64(int64_t value, int64_t low, int64_t high)",
    );
  });

  it("cites the ADR above each helper, as generated C must", () => {
    const text = helpers() + operations();
    expect(text.split("ADR-044 / Issue #2602").length - 1).toBe(
      TYPES.length * (2 + OPERATIONS.length),
    );
  });

  it("compiles with every conversion warning and agrees with a 128-bit reference", () => {
    const directory = mkdtempSync(join(tmpdir(), "cnx-bounds-"));
    try {
      const source = join(directory, "check.c");
      writeFileSync(
        source,
        [
          "#include <stdint.h>",
          "#include <stdio.h>",
          helpers(),
          operations(),
          CHECKER,
        ].join("\n"),
      );
      const binary = join(directory, "check");
      execFileSync("gcc", [
        "-std=c99",
        "-O2",
        "-Wall",
        "-Wextra",
        "-Werror",
        "-Wconversion",
        "-Wsign-conversion",
        "-Wno-pedantic",
        source,
        "-o",
        binary,
      ]);
      const run = spawnSync(binary, { encoding: "utf8" });
      expect(run.stdout).toBe("failures=0\n");
      expect(run.status).toBe(0);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }, 60_000);
});
