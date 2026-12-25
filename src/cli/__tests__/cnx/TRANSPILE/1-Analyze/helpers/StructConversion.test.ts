/**
 * E0971 (ADR-024): a struct and a value of any other type never convert into
 * each other, with or without a cast, and C compares no struct. E0866: an
 * array of structs takes an array of the same struct. This runs the whole
 * transpile against a header that declares a struct by a typedef and by its
 * tag, and a handle, so it fails if any place a value lands stops asking --
 * and if a type that is not a struct (a bitmap, an array of structs, a C++
 * class) starts being judged as one.
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import Transpiler from "../../../../../Transpiler";
import NodeFileSystem from "../../../../../../cnx/PARSE/1-Discover/NodeFileSystem";

const HEADER = [
  "#ifndef SHAPES_H",
  "#define SHAPES_H",
  "#include <stdint.h>",
  "typedef struct cpoint { int32_t x; int32_t y; } CPoint;",
  "typedef struct cpoint CAlias;",
  "typedef struct Dev Dev;",
  "extern CPoint shared_point;",
  "typedef struct { int32_t z; } pair_t[2];",
  "extern pair_t shared_pair;",
  "CPoint make_cpoint(void);",
  "Dev *dev_open(void);",
  "CPoint *cpoint_get(void);",
  "uint8_t *bytes_get(void);",
  "#endif",
  "",
].join("\n");

const CLASS_HEADER = [
  "#ifndef METERS_HPP",
  "#define METERS_HPP",
  "class Meters {",
  "public:",
  "    Meters(int v) : value(v) {}",
  "    int value;",
  "};",
  "#endif",
  "",
].join("\n");

/** The cnx declarations every sample starts from */
const DECLARATIONS = [
  "struct Point { i32 x; i32 y; }",
  "struct Other { i32 x; i32 y; }",
  "bitmap8 Flags { ready, busy, mode[6] }",
  "enum Mode { OFF, ON }",
];

let directory: string;

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), "cnx-e0971-"));
  writeFileSync(join(directory, "shapes.h"), HEADER);
  writeFileSync(join(directory, "meters.hpp"), CLASS_HEADER);
});

afterAll(() => {
  rmSync(directory, { recursive: true, force: true });
});

/** Each error of one code, message and help, the run's others dropped */
async function errorsOf(
  code: string,
  body: readonly string[],
  include = "shapes.h",
): Promise<{ message: string; help: string }[]> {
  const source = [`#include "${include}"`, ...DECLARATIONS, ...body, ""].join(
    "\n",
  );
  const sourcePath = join(directory, "sample.cnx");
  writeFileSync(sourcePath, source);
  const transpiler = new Transpiler(
    {
      input: sourcePath,
      includeDirs: [directory],
      outDir: directory,
      headerOutDir: directory,
      noCache: true,
      target: "host",
    },
    NodeFileSystem.instance,
  );
  const result = await transpiler.transpile({
    kind: "source",
    source,
    workingDir: directory,
    sourcePath,
  });
  return result.errors
    .filter((e) => e.message.includes(code))
    .map((e) => ({ message: e.message, help: e.helpText ?? "" }));
}

/** Each E0971 message */
async function e0971(body: readonly string[]): Promise<string[]> {
  return (await errorsOf("E0971", body)).map((e) => e.message);
}

/** One function whose body is `lines`, with a struct of each kind to hand */
function inFunction(lines: readonly string[]): string[] {
  return [
    "void f(u32 wide, f32 ratio, Flags flags, Mode mode) {",
    "    Point p <- { x: 1, y: 2 };",
    "    Point q <- { x: 3, y: 4 };",
    "    Other o <- { x: 5, y: 6 };",
    ...lines.map((line) => `    ${line}`),
    "}",
  ];
}

describe("E0971: a value of another type where a struct goes", () => {
  it.each([
    ["an integer literal", "Point a <- 5;", "'5' is an integer"],
    ["an integer", "Point a <- wide;", "'wide' is an integer"],
    ["a float", "Point a <- ratio;", "'ratio' is a float"],
    ["a bool", "Point a <- true;", "'true' is a bool"],
    ["a character", "Point a <- 'c';", "''c'' is a character"],
    ["a string", 'Point a <- "hi";', "'\"hi\"' is a string"],
    ["a bitmap", "Point a <- flags;", "'flags' is a bitmap"],
    ["an enum value", "Point a <- mode;", "'mode' is an enum value"],
    [
      "a handle",
      "Dev handle <- dev_open();\n    Point a <- handle;",
      "'handle' is a Dev handle",
    ],
    [
      "a C function's pointer",
      "Point a <- dev_open();",
      "'dev_open()' is a C pointer (Dev*)",
    ],
    ["another struct", "Point a <- o;", "'o' is a struct Other"],
    [
      "a header's struct",
      "Point a <- shared_point;",
      "'shared_point' is a struct cpoint",
    ],
    // #1609: its text says `struct` itself
    [
      "a header's struct with no name",
      "Point a <- shared_pair[1];",
      "'shared_pair[1]' is a struct { int32_t z; }",
    ],
  ])("names %s", async (_what, line, named) => {
    expect(await e0971(inFunction([line]))).toEqual([
      expect.stringContaining(
        `${named}, written where a struct Point goes; a struct holds only a struct of its own type`,
      ),
    ]);
  });

  it("asks at every place a value lands", async () => {
    const found = await e0971([
      "struct Line { Point start; Point end; }",
      "Point give() {",
      "    return 1;",
      "}",
      "void take(Point p) {",
      "    i32 x <- p.x;",
      "}",
      ...inFunction([
        "mut Point m <- { x: 0, y: 0 };",
        "m <- 2;",
        "take(3);",
        "Line l <- { start: 4, end: q };",
        "Point[2] pair <- [p, 5];",
        "Point pick <- (wide = 1) ? p : 6;",
        "Point wrapped <- (7);",
      ]),
    ]);
    expect(found).toEqual(
      ["'1'", "'2'", "'3'", "'4'", "'5'", "'6'", "'7'"].map((written) =>
        expect.stringContaining(`${written} is an integer`),
      ),
    );
  });

  it("gives the help that says what a struct holds", async () => {
    const found = await errorsOf("E0971", inFunction(["Point a <- 5;"]));
    expect(found.map((e) => e.help)).toEqual([
      "A struct holds only a struct of its own type (ADR-024): write its fields, as `{ x: 1, y: 2 }`, or copy a struct of the same type.",
    ]);
  });
});

describe("E0971: a struct where another type goes", () => {
  it.each([
    ["an integer", "u32 n <- p;", "a u32"],
    ["a float", "f32 n <- p;", "a f32"],
    ["a bool", "bool n <- p;", "a bool"],
    [
      "a handle",
      "mut Dev handle <- dev_open();\n    handle <- p;",
      "a Dev handle",
    ],
    ["a header's struct", "CPoint c <- p;", "a struct cpoint"],
  ])("names %s as the place", async (_what, line, place) => {
    expect(await e0971(inFunction([line]))).toEqual([
      expect.stringContaining(
        `'p' is a struct Point, written where ${place} goes`,
      ),
    ]);
  });

  it("gives the help that says to read a field", async () => {
    const found = await errorsOf("E0971", inFunction(["u32 n <- p;"]));
    expect(found.map((e) => e.help)).toEqual([
      "A struct converts to no other type (ADR-024): read the field you mean, as `point.x`.",
    ]);
  });
});

describe("E0971: casts and comparisons", () => {
  it("rejects a cast to a struct whatever it casts, and a cast of a struct", async () => {
    const found = await errorsOf(
      "E0971",
      inFunction([
        "Point a <- (Point)5;",
        "Point b <- (Point)q;",
        "u32 n <- (u32)p;",
      ]),
    );
    expect(found).toEqual([
      {
        message: expect.stringContaining(
          "'(Point)5' casts to the struct Point; a cast converts only between numbers",
        ),
        help: "A cast converts a number (ADR-024); no cast makes a struct. Write its fields, as `{ x: 1, y: 2 }`.",
      },
      {
        message: expect.stringContaining(
          "'(Point)q' casts to the struct Point",
        ),
        help: expect.any(String),
      },
      {
        message: expect.stringContaining(
          "'p' is a struct Point, written where a u32 goes",
        ),
        help: expect.any(String),
      },
    ]);
  });

  it("reports one error per equality, at the first struct side", async () => {
    const found = await errorsOf(
      "E0971",
      inFunction([
        "bool same <- p = q;",
        "bool other <- p != 5;",
        "bool flipped <- 5 = p;",
      ]),
    );
    expect(found.map((e) => e.message)).toEqual([
      expect.stringContaining(
        "'p' is a struct Point, compared with '='; C compares no struct",
      ),
      expect.stringContaining("'p' is a struct Point, compared with '!='"),
      expect.stringContaining("'p' is a struct Point, compared with '='"),
    ]);
    expect(found[0].help).toBe(
      "C compares no struct (ADR-024): compare the fields you mean, as `p.x = q.x`.",
    );
  });
});

describe("E0971: what is not a struct conversion", () => {
  it("leaves a struct of its own type, a literal, a header's typedef and its tag, fields and bitmaps alone", async () => {
    const found = await e0971(
      inFunction([
        "Point copied <- p;",
        "Point built <- { x: 1, y: 0 };",
        "CPoint made <- make_cpoint();",
        "CAlias alias <- made;",
        "CPoint fromGlobal <- shared_point;",
        "bool fields <- p.x = q.x;",
        "u32 counted <- (u32)wide;",
        "Flags bits <- 0;",
        "u8 raw <- bits;",
        "Point[2] pair <- [p, q];",
        "Point[2] again <- pair;",
      ]),
    );
    expect(found).toEqual([]);
  });

  // #2583: a whole-bitmap operation is typed by the bitmap's name, and is not
  // a whole bitmap value, so only the name says it is no struct
  it("leaves a whole-bitmap operation alone", async () => {
    expect(
      await e0971(inFunction(["Flags squared <- flags * flags;"])),
    ).toEqual([]);
  });

  // #895: a C function's `T*` result held as a `T` makes it a `T*`
  it("treats a variable C holds through a pointer as the pointer it is", async () => {
    const found = await e0971(
      inFunction([
        "mut CPoint held <- cpoint_get();",
        "held <- cpoint_get();",
        "CPoint made <- make_cpoint();",
        "CPoint copy <- held;",
        "held <- made;",
      ]),
    );
    expect(found).toEqual([
      "error[E0971]: 'held' is a CPoint pointer, written where a struct cpoint goes; a struct holds only a struct of its own type",
      "error[E0971]: 'made' is a struct cpoint, written where a CPoint pointer goes; a struct converts to no other type",
    ]);
  });

  it("does not judge a C++ class, whose constructors may convert", async () => {
    const found = await errorsOf(
      "E0971",
      ["u32 main() {", "    Meters m <- 5;", "    return 0;", "}"],
      "meters.hpp",
    );
    expect(found).toEqual([]);
  });
});

describe("E0969: a variable C holds through a pointer is no number", () => {
  it("takes no number, and is none where it is read", async () => {
    const found = await errorsOf(
      "E0969",
      inFunction([
        "mut u8 bytes <- bytes_get();",
        "bytes <- 5;",
        "u8 first <- bytes;",
        "bytes <- bytes_get();",
      ]),
    );
    expect(found.map((error) => error.message)).toEqual([
      "error[E0969]: '5' is an integer, written where a u8 pointer goes; cnx makes no pointer from a number",
      "error[E0969]: 'bytes' is a u8 pointer, written where a u8 goes; cnx makes no number from a pointer",
    ]);
  });
});

describe("E0866: an array of structs takes an array of the same struct", () => {
  it("rejects an array of another struct wherever it is copied, and only under E0866", async () => {
    const body = [
      "void takeAll(Point[2] points) {",
      "    Point first <- points[0];",
      "    i32 x <- first.x;",
      "}",
      "void g() {",
      "    Other[2] others <- [{ x: 1, y: 2 }*];",
      "    Point[2] points <- others;",
      "    takeAll(others);",
      "    mut Point[2] written <- [{ x: 1, y: 2 }*];",
      "    written <- others;",
      "    CPoint[2] headers <- [make_cpoint(), shared_point];",
      "    CAlias[2] aliases <- headers;",
      "}",
    ];
    expect((await errorsOf("E0866", body)).map((e) => e.message)).toEqual([
      expect.stringContaining(
        "An array of Other is copied into a declaration of Point",
      ),
      expect.stringContaining(
        "An array of Other is passed for a parameter of Point",
      ),
      expect.stringContaining(
        "An array of Other is copied into a target of Point",
      ),
    ]);
    expect(await e0971(body)).toEqual([]);
  });
});
