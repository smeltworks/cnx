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
  ].join("\n"),
);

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
  ])("%s takes its argument as a value", (name) => {
    expect(MacroArgumentUse.of(name, macros)).toBe("value");
  });

  it.each(["PORT", "PORT_THROUGH", "TEXT", "TEXTS", "ALIASED"])(
    "%s takes its argument as text",
    (name) => {
      expect(MacroArgumentUse.of(name, macros)).toBe("text");
    },
  );

  it.each(["LIMIT", "PORT_ALIAS", "missing"])(
    "%s takes no argument",
    (name) => {
      expect(MacroArgumentUse.of(name, macros)).toBeNull();
    },
  );
});
