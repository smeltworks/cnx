/**
 * E0981 through a real declared and resolved program: a target that names a
 * function or an enum's member, and the variables that share a name with one.
 */
import { describe, it, expect } from "vitest";
import AssignmentTargetAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/AssignmentTargetAnalyzer";
import HeaderParser from "../../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../../cnx/PARSE/3-Declare/c/index";
import CppResolver from "../../../../../cnx/PARSE/3-Declare/cpp/index";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import testAnalysisContextFor from "./testAnalysisContextFor";

const DECLARED = `
void next() { }

enum Color { RED, GREEN }

enum Widget { Button }

scope Button {
    public mut u32 presses;
}

scope Panel {
    public enum Mode { ON, OFF }
    public mut u32 count;
    public void draw() { }
}
`;

const C_HEADER = `
typedef enum { LEVEL_LOW, LEVEL_HIGH } level_t;
void on_event(void);
void on_level(unread_t level);
enum event_state { EVENT_IDLE };
int event_state(void);
extern unsigned event_count;
struct settings_t { unsigned rate; };
enum settings { SETTINGS_OFF };
extern struct settings_t settings;
`;

const CPP_HEADER = `
namespace device {
  enum class Speed { SLOW, FAST };
  enum Plain { ONE };
  void reset();
  extern unsigned ticks;
  extern void (*hook)(void);
}
extern void (*hook)(void);
extern void (*hooks[2])(void);
static void (*started)(void)(on_start);
static void ((*grouped))(void);
class Port {
public:
  explicit Port(int first);
  void begin(int baud);
  static void poll();
  static unsigned polled;
  unsigned received;
};
extern Port port;
int scaled(int value, const Port &by, unsigned char *bytes, Port [2]);
static const int FIRST = 3;
static Port begun(FIRST);
static Port copied(begun);
static Port paired(FIRST, device::ONE);
static Port mixed(FIRST, unsigned(FIRST));
static Port sized(FIRST * FIRST);
static Port called(first_of(FIRST));
namespace device {
  static Port begun(FIRST);
}
`;

function cHeader(source: string = C_HEADER): SymbolTable {
  const table = new SymbolTable();
  const syntax = HeaderParser.parseC(source).syntax!;
  table.addCSymbols(CResolver.resolve(syntax, "api.h", table).symbols);
  return table;
}

function cppHeader(): SymbolTable {
  const table = new SymbolTable();
  const syntax = HeaderParser.parseCpp(CPP_HEADER).syntax!;
  table.addCppSymbols(CppResolver.resolve(syntax, "api.hpp", table).symbols);
  return table;
}

type TOptions = Parameters<typeof testAnalysisContextFor>[1];

/** A C run, and a C++ one */
const C: TOptions = { cppMode: false };
const CPP: TOptions = { cppMode: true };

/** What E0981 says of `statement`, written in `main` */
function saysOf(statement: string, options: TOptions): string[] {
  const { syntax, context } = testAnalysisContextFor(
    `${DECLARED}
u32 main() {
    ${statement}
    return 0;
}`,
    options,
  );
  return new AssignmentTargetAnalyzer(context)
    .analyze(syntax)
    .map(({ code, message }) => `${code} ${message}`);
}

describe("AssignmentTargetAnalyzer (E0981)", () => {
  it.each([
    ["next <- 1;", "'next' names a function, not a variable"],
    ["next.count <- 1;", "'next' names a function, not a variable"],
    ["next +<- 1;", "'next' names a function, not a variable"],
    ["Panel.draw <- next;", "'Panel.draw' names a function, not a variable"],
    ["Panel.draw.x <- 1;", "'Panel.draw' names a function, not a variable"],
    [
      "for (next <- 0; Panel.count < 1; Panel.count <- 1) { }",
      "'next' names a function, not a variable",
    ],
    [
      "Color.RED <- Color.GREEN;",
      "'Color.RED' names an enum member, not a variable",
    ],
    [
      "Color.RED[0] <- true;",
      "'Color.RED' names an enum member, not a variable",
    ],
    ["RED <- Color.GREEN;", "'RED' names an enum member, not a variable"],
    ["RED[0] <- true;", "'RED' names an enum member, not a variable"],
    [
      "Panel.Mode.ON <- Panel.Mode.OFF;",
      "'Panel.Mode.ON' names an enum member, not a variable",
    ],
    [
      "Color.BLUE <- 1;",
      "'Color.BLUE' names a member its enum does not have, not a variable",
    ],
    ["Color <- 1;", "'Color' names an enum, not a variable"],
    ["Color[0, 2] <- 1;", "'Color' names an enum, not a variable"],
    ["Panel.Mode <- 1;", "'Panel.Mode' names an enum, not a variable"],
    ["Panel <- 1;", "'Panel' names a scope, not a variable"],
    ["Panel[0] <- true;", "'Panel' names a scope, not a variable"],
  ])("rejects `%s`", (statement, message) => {
    expect(saysOf(statement, C)).toEqual([`E0981 ${message}`]);
  });

  it.each([
    "mut u32 next <- 1; next <- 2; next +<- 1;",
    "mut u32 RED <- 1; RED <- 2; RED[0] <- true;",
    "Button.presses <- 1;",
    "mut next held <- next; held <- next;",
    "Panel.count <- 1;",
    "nothing <- 1;",
  ])("is silent on a variable, or a name nothing declares: `%s`", (body) => {
    expect(saysOf(body, C)).toEqual([]);
  });

  it("offers the advice its kind of name needs, at the target", () => {
    const { syntax, context } = testAnalysisContextFor(
      `${DECLARED}
u32 main() {
    next <- 1;
    Color.RED <- Color.GREEN;
    Color <- 1;
    Panel <- 1;
    return 0;
}`,
      { cppMode: false },
    );
    const found = new AssignmentTargetAnalyzer(context).analyze(syntax);
    expect(found.map(({ helpText }) => helpText?.slice(0, 40))).toEqual([
      "A function is called, not assigned. To c",
      "An enum member is a constant (ADR-017). ",
      "An enum is a type (ADR-017). Assign to a",
      "A scope holds variables and functions (A",
    ]);
    expect(
      found.map(({ span, declaredAt }) => [span.line, declaredAt?.line]),
    ).toEqual([
      [19, 2],
      [20, 4],
      [21, 4],
      [22, 12],
    ]);
  });

  it.each([
    ["on_event <- 1;", "'on_event' names a function, not a variable"],
    ["on_event.x <- 1;", "'on_event' names a function, not a variable"],
    ["event_state <- 1;", "'event_state' names a function, not a variable"],
    // C starts no variable with a value in parentheses
    ["on_level <- 1;", "'on_level' names a function, not a variable"],
    [
      "global.on_event <- 1;",
      "'global.on_event' names a function, not a variable",
    ],
    [
      "LEVEL_LOW <- LEVEL_HIGH;",
      "'LEVEL_LOW' names an enum member, not a variable",
    ],
  ])("rejects a C header's constant: `%s`", (statement, message) => {
    expect(saysOf(statement, { ...C, symbolTable: cHeader() })).toEqual([
      `E0981 ${message}`,
    ]);
  });

  it.each(["event_count <- 1;", "settings.rate <- 9600;"])(
    "is silent on a C header's variable, an enum's tag of its name aside: `%s`",
    (statement) => {
      expect(saysOf(statement, { ...C, symbolTable: cHeader() })).toEqual([]);
    },
  );

  // The parser reads each as a function's definition, to the header's end
  it.each([
    ["extern unsigned counts[2] PLACED;", "counts[1] <- 1;"],
    ["extern struct settings_t rows[2] PLACED;", "rows[1].rate <- 1;"],
    ["static struct settings_t *chosen PLACED = 0;", "chosen.rate <- 1;"],
    ["extern void (*on_change)(void) PLACED;", "on_change <- next;"],
    ["extern void (*on_each[2])(void) PLACED;", "on_each[1] <- next;"],
  ])("is silent on a variable with a macro behind it: `%s`", (line, write) => {
    const symbolTable = cHeader(`${C_HEADER}${line}`);
    expect(saysOf(write, { ...C, symbolTable })).toEqual([]);
  });

  it("rejects a function with a macro behind it", () => {
    const symbolTable = cHeader(`${C_HEADER}void on_reset(void) PLACED;`);
    expect(saysOf("on_reset <- next;", { ...C, symbolTable })).toEqual([
      "E0981 'on_reset' names a function, not a variable",
    ]);
  });

  it("leaves a name an object-like macro replaces to C", () => {
    expect(
      saysOf("on_event <- 1; LEVEL_LOW <- 1; GREEN <- 1;", {
        ...C,
        symbolTable: cHeader(),
        macros: {
          on_event: { kind: "unreadable" },
          LEVEL_LOW: { kind: "unreadable" },
          GREEN: { kind: "unreadable" },
        },
      }),
    ).toEqual([]);
  });

  it.each([
    ["device.reset <- next;", "'device.reset' names a function"],
    ["device.Speed.SLOW <- 1;", "'device.Speed.SLOW' names an enum member"],
    ["device.ONE <- 1;", "'device.ONE' names an enum member"],
    ["Port.poll <- next;", "'Port.poll' names a function"],
    ["port.begin <- next;", "'port.begin' names a function"],
    ["scaled <- next;", "'scaled' names a function"],
  ])("rejects a C++ header's constant: `%s`", (statement, named) => {
    expect(saysOf(statement, { ...CPP, symbolTable: cppHeader() })).toEqual([
      `E0981 ${named}, not a variable`,
    ]);
  });

  it.each([
    "device.ticks <- 1;",
    "Port.polled <- 1;",
    "port.received <- 1;",
    "device.Speed <- 1;",
    "device.unknown <- 1;",
    // A pointer to a function is a variable that holds one
    "hook <- next;",
    "hooks[1] <- next;",
    "device.hook <- next;",
    "started <- next;",
    "grouped <- next;",
    // What starts an object reads as the list of a function's parameters
    "begun.received <- 1;",
    "begun.received +<- 1;",
    "copied.received <- 1;",
    "paired.received <- 1;",
    "mixed.received <- 1;",
    "sized.received <- 1;",
    "called.received <- 1;",
    "device.begun.received <- 1;",
  ])("is silent on a C++ header's variable: `%s`", (statement) => {
    expect(saysOf(statement, { ...CPP, symbolTable: cppHeader() })).toEqual([]);
  });
});
