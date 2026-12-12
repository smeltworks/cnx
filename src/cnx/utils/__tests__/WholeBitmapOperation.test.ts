/**
 * Unit tests for WholeBitmapOperation: the one decision of which operators
 * are whole-bitmap operations (ADR-034).
 */
import { describe, it, expect } from "vitest";
import WholeBitmapOperation from "../WholeBitmapOperation";
import WHOLE_BITMAP_BINARY_ROLES from "../constants/WHOLE_BITMAP_BINARY_ROLES";
import WHOLE_BITMAP_UNARY_ROLES from "../constants/WHOLE_BITMAP_UNARY_ROLES";
import ASSIGNMENT_OPERATORS from "../../types/syntax/ASSIGNMENT_OPERATORS";
import BINARY_OPERATORS from "../../types/syntax/BINARY_OPERATORS";
import UNARY_OPERATORS from "../../types/syntax/UNARY_OPERATORS";
import CnxSourceParser from "../../PARSE/2-Parse/CnxSourceParser";
import SyntaxLowering from "../../PARSE/2-Parse/SyntaxLowering";

/** The expression initializing `x` in a one-statement `main` */
function lowered(source: string) {
  const { tree, parseErrors } = CnxSourceParser.parse(
    `void main() { u32 x <- ${source}; }`,
  );
  expect(parseErrors).toEqual([]);
  const main = tree.declaration()[0].functionDeclaration()!;
  const declaration = main.block().statement()[0].variableDeclaration()!;
  return SyntaxLowering.expression(declaration.expression()!);
}

describe("WholeBitmapOperation", () => {
  // The type check makes each table total; vitest does not type-check, so
  // these fail at run time too when the grammar's sets gain an operator
  it("gives every binary operator the grammar has a role", () => {
    for (const operator of BINARY_OPERATORS) {
      expect(WHOLE_BITMAP_BINARY_ROLES[operator], operator).toBeDefined();
    }
  });

  it("gives every prefix operator the grammar has a role", () => {
    for (const operator of UNARY_OPERATORS) {
      expect(WHOLE_BITMAP_UNARY_ROLES[operator], operator).toBeDefined();
    }
  });

  it("makes every compound assignment a whole-bitmap operation", () => {
    for (const operator of ASSIGNMENT_OPERATORS) {
      const binary = WholeBitmapOperation.ofCompound(operator);
      if (operator === "<-") {
        expect(binary).toBeNull();
      } else {
        expect(binary, operator).toBe(operator.slice(0, -2));
      }
    }
  });

  it("calls the arithmetic, bitwise and shift operators operations, and nothing else", () => {
    const byRole = (role: string) =>
      BINARY_OPERATORS.filter(
        (operator) => WHOLE_BITMAP_BINARY_ROLES[operator] === role,
      );
    expect(byRole("arithmetic")).toEqual(["*", "/", "%", "+", "-"]);
    expect(byRole("shift")).toEqual(["<<", ">>"]);
    expect(byRole("bitwise")).toEqual(["&", "^", "|"]);
    expect(byRole("comparison")).toEqual(["<", ">", "<=", ">=", "=", "!="]);
    expect(byRole("none")).toEqual(["&&", "||"]);
  });

  // #2652: a prefix `-` takes no unsigned operand, so no bitmap
  it("calls `~` bitwise, and a prefix `-` and `!` no operation", () => {
    expect(
      UNARY_OPERATORS.map((operator) => WHOLE_BITMAP_UNARY_ROLES[operator]),
    ).toEqual(["none", "none", "bitwise"]);
  });

  it("names the operation an expression is the result of, through parentheses", () => {
    expect(WholeBitmapOperation.of(lowered("c * 2"))).toEqual({
      operator: "*",
      kind: "arithmetic",
    });
    expect(WholeBitmapOperation.of(lowered("((c | 1))"))).toEqual({
      operator: "|",
      kind: "bitwise",
    });
    expect(WholeBitmapOperation.of(lowered("~c"))).toEqual({
      operator: "~",
      kind: "bitwise",
    });
    expect(WholeBitmapOperation.of(lowered("-c"))).toBeNull();
    expect(WholeBitmapOperation.of(lowered("c < 2"))).toBeNull();
    expect(WholeBitmapOperation.of(lowered("c"))).toBeNull();
  });

  it("tells the fold which operators are operations", () => {
    expect(
      BINARY_OPERATORS.filter(WholeBitmapOperation.isOperationBinary),
    ).toEqual(["*", "/", "%", "+", "-", "<<", ">>", "&", "^", "|"]);
    expect(
      UNARY_OPERATORS.filter(WholeBitmapOperation.isOperationUnary),
    ).toEqual(["~"]);
  });

  it("converts back an operation's result and a conditional, not a plain value", () => {
    expect(WholeBitmapOperation.isComputedWider(lowered("c + 1"))).toBe(true);
    expect(WholeBitmapOperation.isComputedWider(lowered("(~c)"))).toBe(true);
    expect(
      WholeBitmapOperation.isComputedWider(lowered("(n = 1) ? c : d")),
    ).toBe(true);
    expect(WholeBitmapOperation.isComputedWider(lowered("(c)"))).toBe(false);
    expect(WholeBitmapOperation.isComputedWider(lowered("-c"))).toBe(false);
  });

  // `of` reads a level's first operator, so every operator a level holds
  // must share its role, wherever the grammar puts each operator
  it("gives every operator of one precedence level the same role", () => {
    const levels = [
      "a * b / c % d",
      "a + b - c",
      "a << b >> c",
      "a & b",
      "a ^ b",
      "a | b",
      "a < b",
      "a > b",
      "a <= b",
      "a >= b",
      "a = b",
      "a != b",
      "a && b",
      "a || b",
    ];
    const rolesByLevel = new Map<string, Set<string>>();
    const seen = new Set<string>();
    for (const source of levels) {
      const level = lowered(source);
      expect(level.kind, source).toBe("binary");
      if (level.kind !== "binary") continue;
      const roles = rolesByLevel.get(level.level) ?? new Set<string>();
      for (const operator of level.operators) {
        roles.add(WHOLE_BITMAP_BINARY_ROLES[operator]);
        seen.add(operator);
      }
      rolesByLevel.set(level.level, roles);
    }
    for (const [level, roles] of rolesByLevel) {
      expect(roles.size, level).toBe(1);
    }
    expect([...seen].sort()).toEqual([...BINARY_OPERATORS].sort());
  });
  describe("the one decision of which operations are whole-bitmap operations", () => {
    // `b`, `c` are values of bitmap B, `w` of bitmap W, anything else of none
    const leafBitmap = (leaf: ReturnType<typeof lowered>) => {
      if (leaf.kind !== "identifier") return null;
      return { b: "B", c: "B", w: "W" }[leaf.name] ?? null;
    };
    const unplaced = (source: string) =>
      WholeBitmapOperation.bitmapOf(lowered(source), leafBitmap);
    const at = (
      destination: Parameters<typeof WholeBitmapOperation.bitmapAt>[0],
      source: string,
    ) =>
      WholeBitmapOperation.bitmapAt(
        destination,
        WholeBitmapOperation.valueOperands(lowered(source)) ?? [],
        (operand) => WholeBitmapOperation.bitmapOf(operand, leafBitmap),
      );

    it("gives a result that goes to a place the place's type", () => {
      const bitmap = { kind: "bitmap", bitmap: "B" } as const;
      expect(at(bitmap, "k + 1")).toBe("B");
      expect(at(bitmap, "w + k")).toBe("B");
      expect(at({ kind: "other" }, "b + c")).toBeNull();
    });

    it("gives a result that goes to no place the bitmap of every operand that is not a literal", () => {
      expect(unplaced("b * 4")).toBe("B");
      expect(unplaced("b + c + 1")).toBe("B");
      expect(unplaced("(b | 1) & c")).toBe("B");
      expect(unplaced("~(b + 1)")).toBe("B");
    });

    it("finds none that goes to no place with an operand of no bitmap or another", () => {
      expect(unplaced("k + b")).toBeNull();
      expect(unplaced("b + (k * 2)")).toBeNull();
      expect(unplaced("b + w")).toBeNull();
      expect(unplaced("1 + 2")).toBeNull();
      expect(unplaced("(k)")).toBeNull();
    });

    it("decides a shift by its left operand only: its amount is a count", () => {
      expect(unplaced("b << k")).toBe("B");
      expect(unplaced("k << b")).toBeNull();
      expect(WholeBitmapOperation.isCountOperand("<<")).toBe(true);
      expect(WholeBitmapOperation.isCountOperand("+")).toBe(false);
    });

    it("decides no comparison: its result is a bool", () => {
      expect(WholeBitmapOperation.valueOperands(lowered("b > 1"))).toBeNull();
      expect(unplaced("b = c")).toBeNull();
    });
  });

  // Derived: at least 32 bits, so nothing is promoted to a signed `int`,
  // and at least the widest operand, so none is cut before the operation
  it("computes in 32 bits unless the bitmap or an operand is wider", () => {
    expect(WholeBitmapOperation.computedBits([8])).toBe(32);
    expect(WholeBitmapOperation.computedBits([32, 16, 16])).toBe(32);
    expect(WholeBitmapOperation.computedBits([8, 64])).toBe(64);
    expect(WholeBitmapOperation.computedCType(64)).toBe("uint64_t");
  });

  it("converts each operand whose width is known, and widens by those only", () => {
    const u8 = WholeBitmapOperation.unsignedWidth(8);
    const u16 = WholeBitmapOperation.unsignedWidth(16);
    const u64 = WholeBitmapOperation.unsignedWidth(64);
    expect(WholeBitmapOperation.computedOf(8, [u8, u64], 2)).toEqual({
      bits: 64,
      converted: [true, true],
      complete: true,
      operandsFit: [false],
      shiftWidths: [],
    });
    // a shift's count is no value operand: never converted, never widening,
    // and its operator joins no two values that could saturate
    expect(WholeBitmapOperation.computedOf(8, [u8, null], 1, [16])).toEqual({
      bits: 32,
      converted: [true, false],
      complete: true,
      operandsFit: [false],
      shiftWidths: [16],
    });
    // a float: left as it is, and the fold knows nothing of it
    const float = { bits: null, unsignedBits: null };
    expect(WholeBitmapOperation.computedOf(16, [float, u16], 2)).toEqual({
      bits: 32,
      converted: [false, true],
      complete: false,
      operandsFit: [false],
      shiftWidths: [],
    });
  });

  // Each operator of a chain joins the result before it, a value of the
  // bitmap, and the next operand: one wide operand stops only its own
  // operator from saturating
  it("decides the fit per operator, the left of a later one being the bitmap's", () => {
    const u8 = WholeBitmapOperation.unsignedWidth(8);
    const u32 = WholeBitmapOperation.unsignedWidth(32);
    const fit = (...operands: Array<typeof u8>): ReadonlyArray<boolean> =>
      WholeBitmapOperation.computedOf(8, operands, operands.length).operandsFit;
    expect(fit(u8, u8, u32)).toEqual([true, false]);
    expect(fit(u32, u8, u8)).toEqual([false, true]);
    expect(fit(u8, u32, u8)).toEqual([false, true]);
    expect(fit(u8, u8, u8)).toEqual([true, true]);
    // a `~` joins nothing
    expect(fit(u8)).toEqual([]);
  });

  // ADR-044: a `+`, `-` or `*` saturates at the bitmap's width only when
  // every operand is a value the width holds
  it("finds the operands fit when each is an unsigned integer no wider than the bitmap", () => {
    const fits = (
      bitmapBits: number,
      ...operands: Array<{ bits: number | null; unsignedBits: number | null }>
    ): boolean =>
      WholeBitmapOperation.computedOf(bitmapBits, operands, operands.length)
        .operandsFit[0];
    const bitmap16 = WholeBitmapOperation.unsignedWidth(16);
    expect(fits(16, bitmap16, WholeBitmapOperation.unsignedWidth(8))).toBe(
      true,
    );
    expect(fits(16, bitmap16, WholeBitmapOperation.unsignedWidth(16))).toBe(
      true,
    );
    // a wider unsigned integer, and a signed one of any width
    expect(fits(16, bitmap16, WholeBitmapOperation.unsignedWidth(32))).toBe(
      false,
    );
    expect(fits(16, bitmap16, { bits: 8, unsignedBits: null })).toBe(false);
    // a constant by its value: 0 to the bitmap's largest fits
    expect(fits(16, bitmap16, WholeBitmapOperation.knownValueWidth(0))).toBe(
      true,
    );
    expect(
      fits(16, bitmap16, WholeBitmapOperation.knownValueWidth(0xffff)),
    ).toBe(true);
    expect(
      fits(16, bitmap16, WholeBitmapOperation.knownValueWidth(0x10000)),
    ).toBe(false);
    expect(fits(16, bitmap16, WholeBitmapOperation.knownValueWidth(-1))).toBe(
      false,
    );
    // a bitmap24 holds a 24-bit constant, in its 32-bit backing type
    expect(
      fits(
        24,
        WholeBitmapOperation.unsignedWidth(24),
        WholeBitmapOperation.knownValueWidth(0xffffff),
      ),
    ).toBe(true);
    expect(
      fits(
        24,
        WholeBitmapOperation.unsignedWidth(24),
        WholeBitmapOperation.knownValueWidth(0x1000000),
      ),
    ).toBe(false);
  });

  it("types a known value as a literal is typed", () => {
    expect(WholeBitmapOperation.knownValueWidth(0x100)).toEqual({
      bits: 32,
      unsignedBits: 9,
    });
    expect(WholeBitmapOperation.knownValueWidth(-1)).toEqual({
      bits: 32,
      unsignedBits: null,
    });
    expect(WholeBitmapOperation.knownValueWidth(0x100000000)).toEqual({
      bits: 64,
      unsignedBits: 33,
    });
  });

  it("gives an integer literal the width its value needs", () => {
    expect(WholeBitmapOperation.literalBits(0)).toBe(32);
    expect(WholeBitmapOperation.literalBits(0xffffffff)).toBe(32);
    expect(WholeBitmapOperation.literalBits(-(2 ** 31))).toBe(32);
    expect(WholeBitmapOperation.literalBits(0x100000000)).toBe(64);
    expect(WholeBitmapOperation.literalBits(-(2 ** 31) - 1)).toBe(64);
  });
});
