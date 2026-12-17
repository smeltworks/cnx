/**
 * ADR-015: a header bit-field cnx cannot write -- its sign chosen by the
 * compiler (E0944) or its width unread (E0946) -- still counts, so no value
 * of its struct is fully defined until the header is fixed, and the error
 * says what to change there. These run the whole transpiler over a header,
 * so the reading 1.4 takes and the sentence 2.1 writes meet as in a build.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Transpiler from "../../../Transpiler";
import NodeFileSystem from "../../../../cnx/PARSE/1-Discover/NodeFileSystem";

const HEADER = `#ifndef REGISTERS_H
#define REGISTERS_H
typedef struct { int a : 3; int b : 3; unsigned ok : 2; } TwoSign;
typedef struct { int s : 3; unsigned int w : sizeof(char); unsigned ok : 2; } Both;
typedef struct { unsigned int v : sizeof(char); unsigned int x : sizeof(short); unsigned ok : 2; } TwoWidth;
typedef struct { int s : 3; unsigned ok : 2; unsigned more : 2; } Mixed;
typedef struct { signed int s : 3; unsigned ok : 2; unsigned : 3; } Fixed;
#endif
`;

let directory: string;

/** The errors of a function declaring `declaration`, with their help */
async function errorsOf(
  declaration: string,
): Promise<{ message: string; help: string | undefined }[]> {
  const result = await new Transpiler(
    { input: "", includeDirs: [directory], outDir: "", target: "host" },
    NodeFileSystem.instance,
  ).transpile({
    kind: "source",
    source: `#include "registers.h"\nvoid f() {\n    ${declaration}\n}\n`,
    sourcePath: join(directory, "use.cnx"),
    workingDir: directory,
  });
  return result.errors.map((error) => ({
    message: error.message,
    help: error.helpText,
  }));
}

beforeAll(() => {
  directory = mkdtempSync(join(tmpdir(), "cnx-undefinable-"));
  writeFileSync(join(directory, "registers.h"), HEADER);
});

afterAll(() => {
  rmSync(directory, { recursive: true, force: true });
});

describe("UndefinableStruct (ADR-015)", () => {
  it("names every field whose sign the compiler chooses, and one fix for each", async () => {
    expect(await errorsOf("TwoSign t <- { ok: 1 };")).toEqual([
      expect.objectContaining({
        message: expect.stringContaining(
          "'TwoSign' cannot be fully defined: 'a' and 'b' are bit-fields cnx cannot write (E0944); declare each signed int or unsigned int in registers.h",
        ),
      }),
    ]);
  });

  it("names every field whose width cnx cannot read, and one fix for each", async () => {
    expect(await errorsOf("TwoWidth t <- { ok: 1 };")).toEqual([
      expect.objectContaining({
        message: expect.stringContaining(
          "'TwoWidth' cannot be fully defined: 'v' and 'x' are bit-fields whose width cnx cannot read (E0946); write each width in registers.h as an integer constant cnx reads",
        ),
      }),
    ]);
  });

  it("gives each kind of field its own fix", async () => {
    expect(await errorsOf("Both t <- { ok: 1 };")).toEqual([
      expect.objectContaining({
        message: expect.stringContaining(
          "'Both' cannot be fully defined: 's' is a bit-field cnx cannot write (E0944); declare it signed int or unsigned int in registers.h; and 'w' is a bit-field whose width cnx cannot read (E0946); write its width in registers.h as an integer constant cnx reads",
        ),
      }),
    ]);
  });

  it("names a field cnx can write that a value leaves out in the help, not the reason", async () => {
    const errors = await errorsOf("Mixed t <- { ok: 1 };");
    expect(errors).toHaveLength(1);
    expect(errors[0].message).toContain(
      "'Mixed' cannot be fully defined: 's' is a bit-field cnx cannot write (E0944)",
    );
    expect(errors[0].message).not.toContain("more");
    expect(errors[0].help).toContain(
      "The initializer leaves out 's' and 'more'.",
    );
  });

  it("is silent for a fixed struct given every named field, its padding left out", async () => {
    expect(await errorsOf("Fixed t <- { s: 1, ok: 2 };")).toEqual([]);
  });

  it("is silent for a cnx struct, which has no header to fix", async () => {
    const result = await new Transpiler(
      { input: "", includeDirs: [directory], outDir: "", target: "host" },
      NodeFileSystem.instance,
    ).transpile({
      kind: "source",
      source:
        "struct Pair { u8 a; u8 b; }\nvoid f() {\n    Pair p <- { a: 1 };\n}\n",
      sourcePath: join(directory, "pair.cnx"),
      workingDir: directory,
    });
    expect(result.errors.map((error) => error.message)).toEqual([
      expect.stringContaining("struct initializer for 'Pair' leaves out 'b'"),
    ]);
  });
});
