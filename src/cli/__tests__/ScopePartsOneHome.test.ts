import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import Transpiler from "../Transpiler";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";
import SourceRenderer from "../../cnx/TRANSPILE/3-Render/codegen/SourceRenderer";
import type IFileResult from "../../cnx/types/IFileResult";
import type ITranspilerResult from "../types/ITranspilerResult";

/**
 * #2275 (ADR-016): the parts of a scope are one scope in C. Through a real
 * run: the home's C holds the later part, the later part's header includes
 * the home's, and what the home includes for the part is spelled from where
 * the home's C is written.
 */
describe("the parts of a scope in several files (#2275)", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-scope-parts-"));
    mkdirSync(join(dir, "parts"));
    writeFileSync(
      join(dir, "drum.cnx"),
      "scope Winch {\n" +
        "    public enum Gear { LOW, HIGH }\n" +
        "    public mut u8 turns <- 0;\n" +
        "    public void wind() { turns <- turns + 1; }\n" +
        "}\n",
    );
    writeFileSync(join(dir, "parts", "rope.cnx"), "u8 ropeLength <- 9;\n");
    writeFileSync(
      join(dir, "parts", "brake.cnx"),
      '#include "rope.cnx"\n' +
        "scope Winch {\n" +
        "    public u8 hold(Gear gear) {\n" +
        "        if (gear = Gear.HIGH) { wind(); }\n" +
        "        return ropeLength;\n" +
        "    }\n" +
        "}\n" +
        "u8 held() { return Winch.hold(Winch.Gear.HIGH); }\n",
    );
    writeFileSync(
      join(dir, "entry.cnx"),
      '#include "drum.cnx"\n' +
        '#include "parts/brake.cnx"\n' +
        "u8 run() { return held(); }\n",
    );
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  function transpile(): Promise<ITranspilerResult> {
    return new Transpiler(
      {
        input: join(dir, "entry.cnx"),
        outDir: dir,
        noCache: true,
        target: "host",
      },
      NodeFileSystem.instance,
    ).transpile({ kind: "files" });
  }

  const fileOf = (result: ITranspilerResult, name: string): IFileResult => {
    const file = result.files.find((each) => each.sourcePath.endsWith(name));
    expect(file, `${name} has a result`).toBeDefined();
    return file as IFileResult;
  };

  it("writes the later part into the home's C, after the home's own part", async () => {
    const result = await transpile();

    expect(result.errors).toEqual([]);
    const home = fileOf(result, "drum.cnx").code;
    expect(home.indexOf("uint8_t Winch__hold(")).toBeGreaterThan(
      home.indexOf("void Winch__wind(void)"),
    );
    const later = fileOf(result, "brake.cnx").code;
    expect(later).not.toContain("Winch__hold(const");
    // The code beside the part stays in its own file
    expect(later).toContain("uint8_t held(void)");
  });

  it("spells what the home includes for the part from where the home's C is written", async () => {
    const home = fileOf(await transpile(), "drum.cnx").code;

    expect(home).toContain('#include "parts/rope.h"');
    expect(home).toContain('#include "parts/brake.h"');
  });

  it("includes the home's header in the later part's header, spelled from where that header is written", async () => {
    const result = await transpile();

    expect(fileOf(result, "brake.cnx").headerCode).toContain(
      '#include "../drum.h"',
    );
    // Negative control: the home includes no later part's header in its own
    expect(fileOf(result, "drum.cnx").headerCode).not.toContain("brake.h");
  });

  it("keeps a part in its own file when the run does not write the scope's home", async () => {
    const result = await new Transpiler(
      { input: "", outDir: dir, noCache: true, target: "host" },
      NodeFileSystem.instance,
    ).transpile({
      kind: "source",
      source:
        '#include "drum.cnx"\n' +
        "scope Winch {\n" +
        "    public void twice() { wind(); wind(); }\n" +
        "}\n",
      workingDir: dir,
      sourcePath: join(dir, "alone.cnx"),
    });

    expect(result.errors).toEqual([]);
    expect(fileOf(result, "alone.cnx").code).toContain(
      "void Winch__twice(void)",
    );
  });

  it("fails a file whose C the source step could not write, and gives it no header", async () => {
    const render = SourceRenderer.render.bind(SourceRenderer);
    vi.spyOn(SourceRenderer, "render").mockImplementation((sources) => {
      const written = render(sources);
      const failed = [...sources.keys()].find((path) =>
        path.endsWith("brake.cnx"),
      ) as string;
      const kept = new Map(written.sourcesBySourcePath);
      kept.delete(failed);
      return {
        sourcesBySourcePath: kept,
        errorsBySourcePath: new Map([[failed, new Error("boom")]]),
      };
    });

    const result = await transpile();

    expect(result.success).toBe(false);
    const failed = fileOf(result, "brake.cnx");
    expect(failed.success).toBe(false);
    expect(failed.code).toBe("");
    expect(failed.headerCode).toBeUndefined();
    expect(failed.errors[0]?.message).toContain("boom");
    expect(result.errors.some((error) => error.message.includes("boom"))).toBe(
      true,
    );
    // The other files' C was still written
    expect(fileOf(result, "drum.cnx").success).toBe(true);
    expect(fileOf(result, "drum.cnx").code).toContain("Winch__wind");
  });
});
