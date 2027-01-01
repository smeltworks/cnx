/**
 * Unit tests for ServeCommand method handlers
 *
 * These tests verify the method handlers return correct structures.
 * The main run() loop is tested via integration tests.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
  utimesSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import ServeCommand from "../ServeCommand";
import JsonRpcHandler from "../JsonRpcHandler";
import ConfigPrinter from "../../ConfigPrinter";
import NodeFileSystem from "../../../cnx/PARSE/1-Discover/NodeFileSystem";

// We need to test the private dispatch method indirectly by simulating line handling
// Since the methods are private, we test them via their JSON-RPC responses

describe("ServeCommand", () => {
  let stdoutWriteSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    stdoutWriteSpy = vi
      .spyOn(process.stdout, "write")
      .mockImplementation(() => true);
  });

  afterEach(() => {
    stdoutWriteSpy.mockRestore();
  });

  // Helper to send a request and capture the async response
  async function sendRequest(request: object): Promise<object> {
    const line = JSON.stringify(request);
    // Access private handleLine method for testing
    const handleLine = (
      ServeCommand as unknown as { handleLine: (line: string) => void }
    ).handleLine.bind(ServeCommand);
    handleLine(line);

    // Wait for async dispatch to complete and write response. A run that reads a
    // C header starts a compiler for it, and can take longer than waitFor's own
    // limit of a second.
    await vi.waitFor(
      () => {
        expect(stdoutWriteSpy.mock.calls.length).toBeGreaterThan(0);
      },
      { timeout: 20_000 },
    );

    // Parse the response from the latest stdout.write call
    const writeCall =
      stdoutWriteSpy.mock.calls[stdoutWriteSpy.mock.calls.length - 1];
    if (writeCall) {
      const responseStr = writeCall[0] as string;
      return JSON.parse(responseStr.trim());
    }
    throw new Error("No response written");
  }

  describe("getVersion", () => {
    it("returns the version", async () => {
      const response = await sendRequest({ id: 1, method: "getVersion" });

      expect(response).toMatchObject({
        id: 1,
        result: { version: expect.any(String) },
      });
    });
  });

  describe("initialize", () => {
    it("initializes with workspace path", async () => {
      const response = await sendRequest({
        id: 10,
        method: "initialize",
        params: { workspacePath: "/tmp" },
      });

      expect(response).toMatchObject({
        id: 10,
        result: { success: true },
      });
    });

    it("returns error for missing workspacePath param", async () => {
      const response = await sendRequest({
        id: 11,
        method: "initialize",
        params: {},
      });

      expect(response).toMatchObject({
        id: 11,
        error: {
          code: JsonRpcHandler.ERROR_INVALID_PARAMS,
          message: "Missing required param: workspacePath",
        },
      });
    });
  });

  describe("transpile", () => {
    it("returns error when server not initialized", async () => {
      // Reset the workspace state by accessing private fields
      Object.assign(ServeCommand, { transpiler: null });
      stdoutWriteSpy.mockClear();

      const response = await sendRequest({
        id: 50,
        method: "transpile",
        params: { source: "u8 x <- 5;" },
      });

      expect(response).toMatchObject({
        id: 50,
        error: {
          code: JsonRpcHandler.ERROR_INVALID_PARAMS,
          message: "Server not initialized. Call initialize first.",
        },
      });
    });

    it("transpiles valid cnx source", async () => {
      // Initialize first (required for transpile)
      await sendRequest({
        id: 100,
        method: "initialize",
        params: { workspacePath: "/tmp" },
      });
      stdoutWriteSpy.mockClear();

      const response = await sendRequest({
        id: 2,
        method: "transpile",
        params: { source: "#pragma target host\nu8 x <- 5;" },
      });

      expect(response).toMatchObject({
        id: 2,
        result: {
          success: true,
          code: expect.stringContaining("uint8_t x = 5U;"),
          errors: [],
        },
      });
    });

    // ADR-049: generating code needs a target. The workspace here has no
    // config and no platformio.ini, and the source names none.
    it("reports E0515 for a program that names no target", async () => {
      await sendRequest({
        id: 104,
        method: "initialize",
        params: { workspacePath: "/tmp" },
      });
      stdoutWriteSpy.mockClear();

      const response = await sendRequest({
        id: 4,
        method: "transpile",
        params: { source: "u8 x <- 5;" },
      });

      expect(response).toMatchObject({
        id: 4,
        result: {
          success: false,
          errors: [
            expect.objectContaining({
              message: "error[E0515]: the program names no target",
            }),
          ],
        },
      });
    });

    it("resolves a quoted include beside a relative filePath (#1435)", async () => {
      // The path is sent as the client has it. It used to be resolved twice
      // -- once for the directory handed over as workingDir, then again
      // against that directory -- so `src/main.cnx` looked in `src/src`.
      // Run from the project, so the relative path climbs nothing: one that
      // climbs to `/` would hide the second resolution, which `resolve`
      // clamps at the root.
      const project = mkdtempSync(join(tmpdir(), "cnx-serve-1435-"));
      const cwd = process.cwd();
      try {
        mkdirSync(join(project, "src"));
        writeFileSync(
          join(project, "src", "colors.cnx"),
          "enum EColor { RED, GREEN }\n",
        );
        process.chdir(project);
        await sendRequest({
          id: 101,
          method: "initialize",
          params: { workspacePath: project },
        });
        stdoutWriteSpy.mockClear();

        const response = await sendRequest({
          id: 102,
          method: "transpile",
          params: {
            // ADR-049: every program names its target
            source:
              '#pragma target host\n#include "colors.cnx"\n\nvoid main() {\n    EColor c <- EColor.GREEN;\n}\n',
            filePath: "src/main.cnx",
          },
        });

        expect(response).toMatchObject({
          id: 102,
          result: {
            success: true,
            code: expect.stringContaining("EColor c = EColor__GREEN;"),
            errors: [],
          },
        });
      } finally {
        process.chdir(cwd);
        rmSync(project, { recursive: true, force: true });
      }
    });

    it("reads the compile database the workspace's config names (ADR-010)", async () => {
      const project = mkdtempSync(join(tmpdir(), "cnx-serve-database-"));
      const cwd = process.cwd();
      try {
        writeFileSync(
          join(project, "cnx.config.json"),
          '{\n  "compileCommands": "build/compile_commands.json"\n}\n',
        );
        process.chdir(project);
        await sendRequest({
          id: 111,
          method: "initialize",
          params: { workspacePath: project },
        });
        stdoutWriteSpy.mockClear();

        const response = await sendRequest({
          id: 112,
          method: "transpile",
          params: {
            source: "#pragma target host\n\nvoid main() {\n}\n",
            filePath: "main.cnx",
          },
        });

        expect(JSON.stringify(response)).toContain(
          `'compileCommands' names the compile database \\"build/compile_commands.json\\", which is not there`,
        );
      } finally {
        process.chdir(cwd);
        rmSync(project, { recursive: true, force: true });
      }
    });

    // An editor starts the server once, and names the workspace once. `cnx`
    // looks the folders up for every run.
    describe("searches the include folders of the workspace's config", () => {
      let project: string;

      /** Put a header into a folder of the project, and make the folder. */
      function writeHeader(folder: string, name: string): void {
        mkdirSync(join(project, folder), { recursive: true });
        writeFileSync(
          join(project, folder, `${name}.h`),
          `#include <stdint.h>\nuint32_t ${name}(void);\n`,
        );
      }

      /** What the server says of a program that includes this header. */
      async function transpileWith(name: string): Promise<object> {
        stdoutWriteSpy.mockClear();
        return sendRequest({
          id: 121,
          method: "transpile",
          params: {
            source: `#include <${name}.h>\n\nu32 main() {\n    u32 result <- ${name}();\n    return result;\n}\n`,
            filePath: join(project, "main.cnx"),
          },
        });
      }

      beforeEach(async () => {
        project = mkdtempSync(join(tmpdir(), "cnx-serve-include-"));
        writeFileSync(
          join(project, "cnx.config.json"),
          '{ "target": "host", "include": ["lib/**", "late"] }\n',
        );
        writeHeader("lib/deep", "deep");
        await sendRequest({
          id: 120,
          method: "initialize",
          params: { workspacePath: project },
        });
      });

      afterEach(() => {
        rmSync(project, { recursive: true, force: true });
      });

      it("with every folder below one that ends in /**", async () => {
        expect(await transpileWith("deep")).toMatchObject({
          result: { success: true, errors: [] },
        });
      });

      it.each([
        ["below one that ends in /**", "lib/new"],
        ["that has its own entry", "late"],
      ])("with a folder made since, %s", async (_what, folder) => {
        expect(JSON.stringify(await transpileWith("later"))).toContain("E0972");
        writeHeader(folder, "later");
        expect(await transpileWith("later")).toMatchObject({
          result: { success: true, errors: [] },
        });
      });
    });

    describe("a file of a program another file is the entry of (#2938)", () => {
      /**
       * An atomic write: `__LDREXW` on teensy41, a critical section on host.
       * So the generated code says which target the run took.
       */
      const ATOMIC_COUNTER =
        "atomic mut u32 counter <- 0;\n\nvoid increment() {\n    counter +<- 1;\n}\n";
      let project: string;

      /** Put a file into the project. */
      function write(name: string, text: string): void {
        writeFileSync(join(project, name), text);
      }

      /** What the server says of a file of the project, as it is on disk. */
      async function transpileFile(name: string): Promise<{
        result: { success: boolean; code: string; errors: object[] };
      }> {
        stdoutWriteSpy.mockClear();
        return (await sendRequest({
          id: 131,
          method: "transpile",
          params: {
            source: readFileSync(join(project, name), "utf-8"),
            filePath: join(project, name),
          },
        })) as { result: { success: boolean; code: string; errors: object[] } };
      }

      beforeEach(async () => {
        project = mkdtempSync(join(tmpdir(), "cnx-serve-2938-"));
        write("motor.cnx", ATOMIC_COUNTER);
        await sendRequest({
          id: 130,
          method: "initialize",
          params: { workspacePath: project },
        });
      });

      afterEach(() => {
        rmSync(project, { recursive: true, force: true });
      });

      it("takes the target the file that includes it names", async () => {
        write("main.cnx", '#pragma target teensy41\n#include "motor.cnx"\n');

        const response = await transpileFile("motor.cnx");

        expect(response.result.errors).toEqual([]);
        expect(response.result.code).toContain("__LDREXW");
      });

      it("takes it from a file that reaches it through another", async () => {
        write("main.cnx", '#pragma target teensy41\n#include "drive.cnx"\n');
        write("drive.cnx", '#include "motor.cnx"\n');

        const response = await transpileFile("motor.cnx");

        expect(response.result.errors).toEqual([]);
        expect(response.result.code).toContain("__LDREXW");
      });

      it("takes the entry's pragma ahead of the config's target, as the entry's own run does", async () => {
        write("cnx.config.json", '{ "target": "host" }\n');
        write("main.cnx", '#pragma target teensy41\n#include "motor.cnx"\n');
        await sendRequest({
          id: 132,
          method: "initialize",
          params: { workspacePath: project },
        });

        const response = await transpileFile("motor.cnx");

        expect(response.result.errors).toEqual([]);
        expect(response.result.code).toContain("__LDREXW");
      });

      it("names no target when the only pragma is in a file that does not reach it", async () => {
        write("main.cnx", '#pragma target teensy41\n#include "motor.cnx"\n');
        write("spare.cnx", "u32 spare <- 1;\n");

        const response = await transpileFile("spare.cnx");

        expect(response.result.errors).toEqual([
          expect.objectContaining({
            message: "error[E0515]: the program names no target",
          }),
        ]);
      });

      it("takes its own pragma's target when nothing includes it", async () => {
        write("main.cnx", '#pragma target teensy41\n#include "motor.cnx"\n');
        write("alone.cnx", `#pragma target host\n${ATOMIC_COUNTER}`);

        const response = await transpileFile("alone.cnx");

        expect(response.result.errors).toEqual([]);
        expect(response.result.code).not.toContain("__LDREXW");
      });

      it("reads a file of the workspace once while it stays as it is", async () => {
        const main = join(project, "main.cnx");
        write("main.cnx", '#pragma target teensy41\n#include "motor.cnx"\n');
        // Written long enough ago that what the server read is trusted
        const longAgo = new Date(Date.now() - 60_000);
        for (const path of [main, join(project, "motor.cnx"), project]) {
          utimesSync(path, longAgo, longAgo);
        }
        const read = vi.spyOn(NodeFileSystem.instance, "readFile");
        const readsOfMain = (): number =>
          read.mock.calls.filter(([path]) => path === main).length;

        await transpileFile("motor.cnx");
        const first = readsOfMain();
        read.mockClear();
        const response = await transpileFile("motor.cnx");
        const second = readsOfMain();
        read.mockRestore();

        expect(first).toBeGreaterThan(0);
        expect(second).toBe(0);
        expect(response.result.code).toContain("__LDREXW");
      });

      it("searches no folder when the editor names an empty workspace", async () => {
        write("main.cnx", '#pragma target teensy41\n#include "motor.cnx"\n');
        // An empty path, resolved, is the folder the server was started in
        const startedIn = vi.spyOn(process, "cwd").mockReturnValue(project);
        await sendRequest({
          id: 133,
          method: "initialize",
          params: { workspacePath: "" },
        });

        const response = await transpileFile("motor.cnx");
        startedIn.mockRestore();

        expect(response.result.errors).toEqual([
          expect.objectContaining({
            message: "error[E0515]: the program names no target",
          }),
        ]);
      });
    });

    it("returns errors for invalid source", async () => {
      // Initialize first
      await sendRequest({
        id: 101,
        method: "initialize",
        params: { workspacePath: "/tmp" },
      });
      stdoutWriteSpy.mockClear();

      const response = await sendRequest({
        id: 3,
        method: "transpile",
        params: { source: "invalid @@@ syntax" },
      });

      const result = response as {
        id: number;
        result: { success: boolean; errors: unknown[] };
      };
      expect(result.id).toBe(3);
      expect(result.result.success).toBe(false);
      expect(result.result.errors.length).toBeGreaterThan(0);
    });

    it("returns error for missing source param", async () => {
      const response = await sendRequest({
        id: 4,
        method: "transpile",
        params: {},
      });

      expect(response).toMatchObject({
        id: 4,
        error: {
          code: JsonRpcHandler.ERROR_INVALID_PARAMS,
          message: "Missing required param: source",
        },
      });
    });

    it("returns error for missing params", async () => {
      const response = await sendRequest({
        id: 5,
        method: "transpile",
      });

      expect(response).toMatchObject({
        id: 5,
        error: {
          code: JsonRpcHandler.ERROR_INVALID_PARAMS,
          message: "Missing required param: source",
        },
      });
    });
  });

  describe("parseSymbols", () => {
    it("parses symbols from valid source", async () => {
      const response = await sendRequest({
        id: 6,
        method: "parseSymbols",
        params: { source: "void myFunc() { }" },
      });

      const result = response as {
        id: number;
        result: { success: boolean; symbols: Array<{ name: string }> };
      };
      expect(result.id).toBe(6);
      expect(result.result.success).toBe(true);
      expect(result.result.symbols).toEqual(
        expect.arrayContaining([expect.objectContaining({ name: "myFunc" })]),
      );
    });

    it("parses symbols with filePath after initialization", async () => {
      // Initialize first
      await sendRequest({
        id: 60,
        method: "initialize",
        params: { workspacePath: "/tmp" },
      });
      stdoutWriteSpy.mockClear();

      const response = await sendRequest({
        id: 61,
        method: "parseSymbols",
        params: {
          source: "void myFunc() { }",
          filePath: "/tmp/test.cnx",
        },
      });

      const result = response as {
        id: number;
        result: { success: boolean; symbols: Array<{ name: string }> };
      };
      expect(result.id).toBe(61);
      expect(result.result.success).toBe(true);
      expect(result.result.symbols).toEqual(
        expect.arrayContaining([expect.objectContaining({ name: "myFunc" })]),
      );
    });

    it("answers from the source alone and runs no transpile", async () => {
      // The symbols come from `parseWithSymbols`, which takes only the text
      // and a registry of its own. A transpile run beside it was discarded
      // whole -- a full discovery, header parse and codegen on every request,
      // for a result nothing read.
      await sendRequest({
        id: 62,
        method: "initialize",
        params: { workspacePath: "/tmp" },
      });
      const transpiler = (
        ServeCommand as unknown as {
          transpiler: { transpile: (...args: unknown[]) => unknown };
        }
      ).transpiler;
      const transpileSpy = vi.spyOn(transpiler, "transpile");
      stdoutWriteSpy.mockClear();

      try {
        const response = await sendRequest({
          id: 63,
          method: "parseSymbols",
          params: { source: "void myFunc() { }", filePath: "/tmp/test.cnx" },
        });

        expect(response).toMatchObject({ id: 63, result: { success: true } });
        expect(transpileSpy).not.toHaveBeenCalled();
      } finally {
        transpileSpy.mockRestore();
      }
    });

    it("sends a function's parameters and locals with their visibility (#2878)", async () => {
      const source = `scope Display {
  public mut u32 level <- 0;
}

u32 doubled(u32 level) {
  u32 result <- level * 2;
  return result;
}
`;
      const response = await sendRequest({
        id: 64,
        method: "parseSymbols",
        params: { source, filePath: "/tmp/locals.cnx" },
      });

      const result = response as {
        id: number;
        result: {
          symbols: Array<{
            name: string;
            kind: string;
            line: number;
            parentId?: string;
            visibleIn?: { line: number; endLine: number };
            declarationExtent?: { line: number; endLine: number };
          }>;
        };
      };
      expect(result.result.symbols).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            name: "level",
            kind: "parameter",
            line: 5,
            parentId: "doubled",
            visibleIn: expect.objectContaining({ line: 5, endLine: 8 }),
            declarationExtent: expect.any(Object),
          }),
          expect.objectContaining({
            name: "result",
            kind: "local",
            line: 6,
            parentId: "doubled",
            visibleIn: expect.objectContaining({ line: 5, endLine: 8 }),
            declarationExtent: expect.any(Object),
          }),
        ]),
      );
    });

    it("returns error for missing source param", async () => {
      const response = await sendRequest({
        id: 7,
        method: "parseSymbols",
        params: {},
      });

      expect(response).toMatchObject({
        id: 7,
        error: {
          code: JsonRpcHandler.ERROR_INVALID_PARAMS,
          message: "Missing required param: source",
        },
      });
    });

    it("returns error for missing params", async () => {
      const response = await sendRequest({
        id: 70,
        method: "parseSymbols",
      });

      expect(response).toMatchObject({
        id: 70,
        error: {
          code: JsonRpcHandler.ERROR_INVALID_PARAMS,
          message: "Missing required param: source",
        },
      });
    });
  });

  describe("parseCHeader", () => {
    it("parses symbols from C header source", async () => {
      const response = await sendRequest({
        id: 71,
        method: "parseCHeader",
        params: { source: "int myFunction(void);" },
      });

      const result = response as {
        id: number;
        result: { success: boolean; symbols: Array<{ name: string }> };
      };
      expect(result.id).toBe(71);
      expect(result.result.success).toBe(true);
      expect(result.result.symbols).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ name: "myFunction" }),
        ]),
      );
    });

    it("parses struct definitions", async () => {
      const response = await sendRequest({
        id: 72,
        method: "parseCHeader",
        params: {
          source: "typedef struct { int x; int y; } Point;",
          filePath: "/tmp/types.h",
        },
      });

      const result = response as {
        id: number;
        result: { success: boolean; symbols: Array<{ name: string }> };
      };
      expect(result.id).toBe(72);
      expect(result.result.success).toBe(true);
      expect(result.result.symbols).toEqual(
        expect.arrayContaining([expect.objectContaining({ name: "Point" })]),
      );
    });

    it("returns error for missing source param", async () => {
      const response = await sendRequest({
        id: 73,
        method: "parseCHeader",
        params: {},
      });

      expect(response).toMatchObject({
        id: 73,
        error: {
          code: JsonRpcHandler.ERROR_INVALID_PARAMS,
          message: "Missing required param: source",
        },
      });
    });

    it("returns error for missing params", async () => {
      const response = await sendRequest({
        id: 74,
        method: "parseCHeader",
      });

      expect(response).toMatchObject({
        id: 74,
        error: {
          code: JsonRpcHandler.ERROR_INVALID_PARAMS,
          message: "Missing required param: source",
        },
      });
    });
  });

  describe("shutdown", () => {
    it("returns success", async () => {
      // Note: We can't fully test shutdown behavior because it closes the readline
      // In tests, we just verify the response structure
      const response = await sendRequest({
        id: 8,
        method: "shutdown",
      });

      expect(response).toMatchObject({
        id: 8,
        result: { success: true },
      });
    });
  });

  describe("a handler that throws", () => {
    it.each([
      ["an Error", new Error("transpiler exploded"), "transpiler exploded"],
      ["a non-Error value", "plain string thrown", "plain string thrown"],
    ])(
      "answers its request with an internal error for %s",
      async (_label, thrown, message) => {
        await sendRequest({
          id: 64,
          method: "initialize",
          params: { workspacePath: "/tmp" },
        });
        const transpiler = (
          ServeCommand as unknown as {
            transpiler: { transpile: (...args: unknown[]) => unknown };
          }
        ).transpiler;
        const transpileSpy = vi
          .spyOn(transpiler, "transpile")
          .mockRejectedValue(thrown);
        stdoutWriteSpy.mockClear();

        try {
          const response = await sendRequest({
            id: 65,
            method: "transpile",
            params: { source: "void main() { }" },
          });

          expect(response).toMatchObject({
            id: 65,
            error: {
              code: JsonRpcHandler.ERROR_INTERNAL,
              message,
            },
          });
        } finally {
          transpileSpy.mockRestore();
        }
      },
    );
  });

  describe("a synchronous handler that throws", () => {
    it("answers its request with an internal error", async () => {
      const getVersionSpy = vi
        .spyOn(ConfigPrinter, "getVersion")
        .mockImplementation(() => {
          throw new Error("version unreadable");
        });
      stdoutWriteSpy.mockClear();

      try {
        const response = await sendRequest({ id: 66, method: "getVersion" });

        expect(response).toMatchObject({
          id: 66,
          error: {
            code: JsonRpcHandler.ERROR_INTERNAL,
            message: "version unreadable",
          },
        });
      } finally {
        getVersionSpy.mockRestore();
      }
    });
  });

  describe("a reply that cannot be written", () => {
    it("is reported on stderr instead of rejecting", async () => {
      const getVersionSpy = vi
        .spyOn(ConfigPrinter, "getVersion")
        .mockReturnValue(BigInt(1) as unknown as string);
      const stderrWriteSpy = vi
        .spyOn(process.stderr, "write")
        .mockImplementation(() => true);
      stdoutWriteSpy.mockClear();

      try {
        const handleLine = (
          ServeCommand as unknown as { handleLine: (line: string) => void }
        ).handleLine.bind(ServeCommand);
        handleLine(JSON.stringify({ id: 67, method: "getVersion" }));

        await vi.waitFor(() => {
          expect(stderrWriteSpy).toHaveBeenCalledWith(
            expect.stringContaining("could not write the reply to request 67"),
          );
        });
        expect(stdoutWriteSpy).not.toHaveBeenCalled();
      } finally {
        stderrWriteSpy.mockRestore();
        getVersionSpy.mockRestore();
      }
    });
  });

  describe("unknown method", () => {
    // #1609: every object has a `toString`, and it is no method of the server's
    it.each(["unknownMethod", "toString"])(
      "does not find %s",
      async (method) => {
        const response = await sendRequest({ id: 9, method });

        expect(response).toMatchObject({
          id: 9,
          error: {
            code: JsonRpcHandler.ERROR_METHOD_NOT_FOUND,
            message: `Method not found: ${method}`,
          },
        });
      },
    );
  });

  describe("empty lines", () => {
    it("ignores empty lines", async () => {
      const handleLine = (
        ServeCommand as unknown as { handleLine: (line: string) => void }
      ).handleLine.bind(ServeCommand);
      handleLine("");
      handleLine("   ");

      // Wait a tick to ensure any async work would have started
      await new Promise((r) => setTimeout(r, 10));

      // No response should be written for empty lines
      expect(stdoutWriteSpy).not.toHaveBeenCalled();
    });
  });

  describe("debug logging", () => {
    it("writes debug messages to stderr when debug mode is enabled", async () => {
      const stderrWriteSpy = vi
        .spyOn(process.stderr, "write")
        .mockImplementation(() => true);

      // Enable debug mode via private field
      (ServeCommand as unknown as { debugMode: boolean }).debugMode = true;

      const response = await sendRequest({
        id: 80,
        method: "getVersion",
      });

      expect(response).toMatchObject({
        id: 80,
        result: { version: expect.any(String) },
      });

      // Debug logs should have been written to stderr
      expect(stderrWriteSpy).toHaveBeenCalled();
      const debugOutput = stderrWriteSpy.mock.calls.map((c) => c[0]).join("");
      expect(debugOutput).toContain("[serve]");

      // Clean up
      (ServeCommand as unknown as { debugMode: boolean }).debugMode = false;
      stderrWriteSpy.mockRestore();
    });
  });

  describe("invalid JSON", () => {
    it("returns parse error", async () => {
      const handleLine = (
        ServeCommand as unknown as { handleLine: (line: string) => void }
      ).handleLine.bind(ServeCommand);
      handleLine("not valid json");

      const writeCall = stdoutWriteSpy.mock.calls[0];
      const response = JSON.parse((writeCall[0] as string).trim());

      expect(response).toMatchObject({
        id: 0,
        error: {
          code: -32700,
          message: "Parse error",
        },
      });
    });
  });
});
