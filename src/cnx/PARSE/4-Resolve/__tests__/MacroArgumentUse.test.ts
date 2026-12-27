import { describe, it, expect } from "vitest";
import HeaderMacros from "../HeaderMacros";
import MacroArgumentUse from "../MacroArgumentUse";

const macros = HeaderMacros.replacements(
  [
    "#define SAME(x) x",
    "#define TWICE(x) ((x) * 2)",
    "#define SAME_THROUGH(x) SAME(x)",
    '#define HASHED(x) report("#", x)',
    "#define MARKED(x) send('#', x)",
    "#define LOG(...) report(__VA_ARGS__)",
    "#define PORT(n) port_##n",
    "#define PORT_THROUGH(n) (PORT(n) + 1)",
    "#define TEXT(x) #x",
    "#define TEXTS(...) #__VA_ARGS__",
    "#define PORT_ALIAS PORT",
    "#define ALIASED(n) PORT_ALIAS(n)",
    "#define JOINED one##two",
    "#define BESIDE_JOINED(x) (JOINED + (x))",
    // C expands no macro inside its own expansion
    "#define FIRST(x) SECOND(x)",
    "#define SECOND(x) FIRST(x)",
    "#define LIMIT 10",
    "#define BYTES(tag, value) (sizeof(#tag) + (value))",
    "#define FORWARD(tag, value) BYTES(tag, value)",
    "#define SWAPPED(value, tag) BYTES(tag, value)",
    "#define INSIDE(tag, value) TEXT(SAME(tag) + 1) + (value)",
    "#define NESTED(tag, value) BYTES(pick((1), tag), value)",
    "#define FRONT(n, value) n##_port + (value)",
    "#define PRINT(format, ...) printf(format, ##__VA_ARGS__)",
    "#define NAMED(first, rest...) report(first, #rest)",
    "#define AFTER(value, ...) (value) + BYTES(__VA_ARGS__)",
    "#define PICK(one, two, name, ...) name",
    "#define ONE(x) #x",
    "#define TWO(x, y) (x) + (y)",
    "#define CHOSEN(...) PICK(__VA_ARGS__, TWO, ONE)(__VA_ARGS__)",
    "#define PLAIN(x) (send)(x)",
  ].join("\n"),
);

const use = (name: string, argument: number) =>
  MacroArgumentUse.of(name, argument, macros);

describe("MacroArgumentUse.of", () => {
  it.each([
    "SAME",
    "TWICE",
    "SAME_THROUGH",
    "HASHED",
    "MARKED",
    "LOG",
    "BESIDE_JOINED",
    "FIRST",
    "PLAIN",
  ])("%s takes its argument as a value", (name) => {
    expect(use(name, 0)).toBe("value");
  });

  it.each([
    "PORT",
    "PORT_THROUGH",
    "TEXT",
    "TEXTS",
    "ALIASED",
    "PORT_ALIAS",
    // which macro takes it depends on the use, so any that quotes it counts
    "CHOSEN",
  ])("%s takes its argument as text", (name) => {
    expect(use(name, 0)).toBe("text");
  });

  it.each([
    ["BYTES", ["text", "value"]],
    ["FORWARD", ["text", "value"]],
    ["SWAPPED", ["value", "text"]],
    ["INSIDE", ["text", "value"]],
    ["NESTED", ["text", "value"]],
    ["FRONT", ["text", "value"]],
    // `, ##` drops a comma and joins nothing to the argument
    ["PRINT", ["value", "value", "value"]],
    ["NAMED", ["value", "text", "text"]],
    // the second argument is `BYTES`' first
    ["AFTER", ["value", "text", "value"]],
  ])("%s takes each argument its own way", (name, uses) => {
    expect(uses.map((_, argument) => use(name, argument))).toEqual(uses);
  });

  it.each(["LIMIT", "missing"])("%s takes no argument", (name) => {
    expect(use(name, 0)).toBeNull();
  });

  it("takes no argument where names replace each other", () => {
    const circle = HeaderMacros.replacements("#define A B\n#define B A");
    expect(MacroArgumentUse.of("A", 0, circle)).toBeNull();
  });
});
