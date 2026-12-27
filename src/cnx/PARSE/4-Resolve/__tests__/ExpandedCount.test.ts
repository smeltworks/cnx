/**
 * E0982: what C reads one written argument, or a header's parameter list, as
 * once it has replaced the macros they name.
 */
import { describe, expect, it } from "vitest";
import ExpandedCount from "../ExpandedCount";
import HeaderMacros from "../HeaderMacros";

describe("ExpandedCount.ofArgument", () => {
  const macros = HeaderMacros.replacements(
    [
      "#define PAIR 1, 2",
      "#define PAIR_ALIAS PAIR",
      "#define PAIR_INSIDE (PAIR)",
      "#define PAIR_WITH(second) 1, (second)",
      "#define PAIR_THROUGH PAIR_WITH(3)",
      "#define CLOSES 1) + (2",
      "#define OPENS (1",
      "#define PASTED(port) GPIO ## port",
      "#define ANY(...) __VA_ARGS__",
      "#define ANY_INSIDE (ANY(1) + 1)",
      "#define NOTHING",
      "#define NUMBER 5",
      "#define CAST ((uint8_t)5)",
      "#define REGISTER (*(volatile uint32_t *)0x40000000)",
      "#define LARGER(a, b) ((a) > (b) ? (a) : (b))",
      "#define CALL read_value(1, 2)",
      "#define ELEMENT table[1, 2]",
      "#define LITERAL (point_t){1, 2}",
      '#define TEXT "one, (two"',
      "#define COMMA ','",
      "#define TEXT_OF(x) #x",
      "#define SELF SELF",
      "#define SAME(x) x",
      "#define SAME_THROUGH(x) SAME(x)",
      "#define SAME_EMPTY SAME()",
      "#define BOTH(x, y) x y",
      "#define NEGATED(x) -x",
      "#define NO_PARAMETER() 5",
    ].join("\n"),
  );

  it.each([
    "PAIR",
    "PAIR_ALIAS",
    "PAIR_WITH",
    "PAIR_THROUGH",
    "CLOSES",
    "OPENS",
    "PASTED",
    "ANY",
    "ANY_INSIDE",
    "NOTHING",
    "SAME_EMPTY",
    // cnx reads the comma of a macro it names, not the brackets around it
    "PAIR_INSIDE",
  ])("%s may be any number", (name) => {
    expect(ExpandedCount.ofArgument(name, macros)).toBe("any");
  });

  // `SAME()` is nothing, and `SAME(5)` is one
  it.each(["SAME", "SAME_THROUGH", "BOTH"])(
    "%s is one where a use passes it something",
    (name) => {
      expect(ExpandedCount.ofArgument(name, macros)).toBe("optional");
    },
  );

  it.each([
    "NUMBER",
    "CAST",
    "REGISTER",
    "LARGER",
    "CALL",
    "ELEMENT",
    "LITERAL",
    "TEXT",
    "COMMA",
    "TEXT_OF",
    "SELF",
    "NEGATED",
    "NO_PARAMETER",
  ])("%s is one", (name) => {
    expect(ExpandedCount.ofArgument(name, macros)).toBe("one");
  });
});

describe("ExpandedCount.listReader", () => {
  const header = [
    "#define TAIL , int second",
    "#define PAIR int first, \\",
    "             int second",
    "#define PAIR_ALIAS PAIR",
    "#define NONE void",
    "#define NONE_ALIAS NONE",
    "#define NOTHING /* no parameter */",
    "#define REST ...",
    "#define LIST(...) __VA_ARGS__",
    "#define CALLBACK void (*callback)(int code, int value)",
    "#define DEPTH unsigned short",
    "#define SAME(x) x",
    "#define BYTES unsigned char *",
    "#define TWICE int only",
    "#undef TWICE",
    "#define TWICE int first, int second",
    "#ifdef __cplusplus",
    "#define SKIPPED , int second",
    "#endif",
  ].join("\n");
  const splitsList = ExpandedCount.listReader(() =>
    HeaderMacros.everyReplacement([header], []),
  );

  it.each([
    "int first TAIL",
    "PAIR",
    "PAIR_ALIAS",
    "int zero, PAIR",
    "NONE",
    "NONE_ALIAS",
    "NOTHING",
    "NOTHING NOTHING",
    "int first, REST",
    "LIST(int first, int second)",
    "SAME()",
    "SAME(void)",
    "SAME(SAME(void))",
    // Every text a header gives the name counts
    "TWICE",
    "int first SKIPPED",
  ])("(%s) may hold another number of parameters", (list) => {
    expect(splitsList(list)).toBe(true);
  });

  it.each([
    "",
    "void",
    "int first, int second",
    "int first, ...",
    "CALLBACK",
    "const DEPTH depth",
    "DEPTH",
    "BYTES",
    "SAME(int first)",
    "SAME(void *first)",
    // A macro that is nothing beside a parameter leaves it one
    "NOTHING int first",
    "NONE *first",
    "void (*callback)(int, int), int second",
    // C++: a template's arguments are one parameter's
    "std::pair<int, int> both, int third",
  ])("(%s) holds the number it spells", (list) => {
    expect(splitsList(list)).toBe(false);
  });

  it("reads the headers when the first list names something, and once", () => {
    let reads = 0;
    const reader = ExpandedCount.listReader(() => {
      reads += 1;
      return new Map([
        [
          "TAIL",
          [
            {
              text: " , int second",
              parameters: null,
              isVariadic: false,
              isOnlyItsArguments: false,
            },
          ],
        ],
      ]);
    });
    expect(reader("void") || reader("")).toBe(false);
    expect(reads).toBe(0);
    expect(reader("int first TAIL")).toBe(true);
    expect(reader("int first")).toBe(false);
    expect(reads).toBe(1);
  });
});
