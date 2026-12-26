/** A function pointer's parameters, read from its type's text as a function's own are from its header's tree */
import { describe, expect, it } from "vitest";
import HeaderParser from "../../PARSE/2-Parse/HeaderParser";
import HeaderParameters from "../../PARSE/3-Declare/HeaderParameters";
import DeclaratorTypes from "../../PARSE/2-Parse/shared/DeclaratorTypes";
import type IHeaderDeclaratorSyntax from "../../PARSE/2-Parse/types/IHeaderDeclaratorSyntax";
import FunctionPointerSpelling from "../FunctionPointerSpelling";
import HeaderParameterText from "../HeaderParameterText";

/** The declarators a C or C++ header's one-line declarations have */
function declarators(
  header: string,
  language: "c" | "cpp",
): IHeaderDeclaratorSyntax[] {
  const { syntax } =
    language === "c"
      ? HeaderParser.parseC(header)
      : HeaderParser.parseCpp(header);
  if (syntax === null) throw new Error("the header did not parse");
  return (syntax.declarations as readonly object[]).flatMap((declaration) => {
    const found = "declarators" in declaration ? declaration.declarators : null;
    return (found ?? []) as IHeaderDeclaratorSyntax[];
  });
}

/** What a function records of `parameter`, and what is read of a pointer's */
function bothReadings(parameter: string, language: "c" | "cpp") {
  const [own, pointer] = declarators(
    `void own(${parameter});\nextern void (*pointer)(${parameter});\n`,
    language,
  );
  const type = DeclaratorTypes.declaredType("void", pointer);
  const spelling = FunctionPointerSpelling.of(type);
  if (spelling === null) throw new Error(`${type} is no function pointer`);
  return {
    own: HeaderParameters.fromLowered(own.parameters),
    pointed: HeaderParameterText.listOf(spelling.parameters),
  };
}

const PARAMETERS = [
  "uint32_t code",
  "uint32_t",
  "unsigned int",
  "unsigned long count",
  "const uint32_t code",
  "uint8_t *bytes",
  "uint8_t *",
  "const uint8_t *bytes",
  "char const *text",
  "uint8_t *const bytes",
  "volatile uint32_t *port",
  "const volatile uint32_t *port",
  "Dev **slot",
  "Dev *const *slot",
  "const char **names",
  "struct dev *device",
  "const struct dev *device",
  "uint8_t bytes[8]",
  "uint8_t bytes[]",
  "uint8_t [8]",
  "const uint8_t bytes[8]",
  "const uint8_t grid[4][8]",
  "const uint8_t bytes[SIZE * 2]",
  "const uint8_t bytes[sizeof(char *)]",
  "uint8_t bytes[0x10]",
  "const char *names[2]",
  "char *const names[2]",
  "const uint8_t (*rows)[4]",
  "uint8_t (*)[4]",
  "void (*done)(uint32_t code)",
  "void (*)(void)",
  "char *(*make)(const char *text, int size)",
  "constraint_t *constraint",
  "void done(uint32_t code)",
  "void",
];

/** C++'s own names a tagged enum `mode`, and the text keeps it as written */
const C_ENUMS = ["enum mode mode", "enum mode *mode"];

const REFERENCES = [
  "Sensor &sensor",
  "const Sensor &sensor",
  "Handler *&slot",
  "Handler *const &slot",
  "Sensor &",
];

describe("HeaderParameterText", () => {
  it.each([...PARAMETERS, ...C_ENUMS])(
    "reads (%s) as a C function's own",
    (parameter) => {
      const { own, pointed } = bothReadings(parameter, "c");
      expect(pointed).toEqual(own);
    },
  );

  it.each([...PARAMETERS, ...REFERENCES])(
    "reads (%s) as a C++ function's own",
    (parameter) => {
      const { own, pointed } = bothReadings(parameter, "cpp");
      expect(pointed).toEqual(own);
    },
  );

  it("reads a list's parameters in order, and none of its ellipsis", () => {
    const names = (list: string) =>
      HeaderParameterText.listOf(list).map(({ name, type }) => [name, type]);
    expect(names("(uint8_t bytes[2], void (*done)(int, int), ...)")).toEqual([
      ["bytes", "uint8_t"],
      ["done", "void"],
    ]);
    expect(names("(void)")).toEqual([]);
    expect(names("()")).toEqual([]);
  });
});
