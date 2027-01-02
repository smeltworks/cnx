/**
 * ServeCommand
 * JSON-RPC server for VS Code extension communication
 *
 * Phase 2b (ADR-060): Uses the full Transpiler for transpilation and symbol
 * extraction, enabling include resolution and cross-file
 * symbol support.
 */

import { createInterface, Interface } from "node:readline";
import { isDeepStrictEqual } from "node:util";
import JsonRpcHandler from "./JsonRpcHandler";
import IJsonRpcRequest from "./types/IJsonRpcRequest";
import IJsonRpcResponse from "./types/IJsonRpcResponse";
import ConfigPrinter from "../ConfigPrinter";
import ConfigLoader from "../ConfigLoader";
import EffectiveConfig from "../EffectiveConfig";
import ProjectPlaces from "../ProjectPlaces";
import Transpiler from "../Transpiler";
import type ICliConfig from "../types/ICliConfig";
import type IFileConfig from "../types/IFileConfig";
import parseWithSymbols from "../../lib/parseWithSymbols";
import parseCHeader from "../../lib/parseCHeader";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";
import CaughtError from "../../cnx/utils/CaughtError";
import NameTable from "../../cnx/utils/NameTable";

/**
 * What a method handler returns. Only transpile awaits anything
 * (Transpiler.transpile), so a handler may answer synchronously.
 */
type TMethodResponse = IMethodResult | Promise<IMethodResult>;

type MethodHandler = (params?: Record<string, unknown>) => TMethodResponse;

/**
 * Result from a method handler
 */
interface IMethodResult {
  success: boolean;
  result?: unknown;
  errorCode?: number;
  errorMessage?: string;
}

/**
 * Result of validating and extracting source parameters.
 */
interface ISourceParams {
  source: string;
  filePath: string | undefined;
}

/**
 * Options for the serve command
 */
interface IServeOptions {
  /** Enable debug logging to stderr */
  debug?: boolean;
}

/**
 * JSON-RPC server command
 */
class ServeCommand {
  private static shouldShutdown = false;
  private static readline: Interface | null = null;
  private static debugMode = false;
  /** The workspace's config file, as `initialize` read it */
  private static fileConfig: IFileConfig = {};
  /** The pipeline requests are answered with, null before `initialize` */
  private static transpiler: Transpiler | null = null;
  /** The folder the editor has open, as `initialize` named it */
  private static workspacePath: string | undefined = undefined;
  /** The include folders that pipeline searches */
  private static includeDirs: readonly string[] = [];

  /**
   * Method handlers registry
   */
  private static readonly methods = NameTable.of<MethodHandler>({
    getVersion: ServeCommand.handleGetVersion,
    initialize: ServeCommand.handleInitialize,
    transpile: ServeCommand._withSourceValidation(
      ServeCommand._handleTranspile,
    ),
    parseSymbols: ServeCommand._withSourceValidation(
      ServeCommand._handleParseSymbols,
    ),
    parseCHeader: ServeCommand._withSourceValidation(
      ServeCommand._handleParseCHeader,
    ),
    shutdown: ServeCommand.handleShutdown,
  });

  /**
   * Run the JSON-RPC server
   * Reads requests from stdin, writes responses to stdout
   * @param options - Server options
   */
  static async run(options: IServeOptions = {}): Promise<void> {
    this.debugMode = options.debug ?? false;
    this.shouldShutdown = false;

    this.log("server starting");

    this.readline = createInterface({
      input: process.stdin,
      output: process.stdout,
      terminal: false,
    });

    // Disable default output - we write responses manually
    this.readline.on("line", (line: string) => {
      this.handleLine(line);
    });

    // Wait for close or shutdown
    await new Promise<void>((resolve) => {
      this.readline!.on("close", () => {
        this.log("server stopped");
        resolve();
      });
    });
  }

  /**
   * Log a debug message to stderr
   */
  private static log(message: string): void {
    if (this.debugMode) {
      process.stderr.write(`[serve] ${message}\n`);
    }
  }

  // ========================================================================
  // Parameter Validation Helpers (Issue #707: Reduce code duplication)
  // ========================================================================

  /**
   * Wrapper that validates source params before calling handler.
   * Eliminates duplicate validation code across handlers.
   */
  private static _withSourceValidation(
    handler: (params: ISourceParams) => TMethodResponse,
  ): MethodHandler {
    return (params?: Record<string, unknown>): TMethodResponse => {
      if (!params || typeof params.source !== "string") {
        return {
          success: false,
          errorCode: JsonRpcHandler.ERROR_INVALID_PARAMS,
          errorMessage: "Missing required param: source",
        };
      }
      const validated: ISourceParams = {
        source: String(params.source),
        filePath:
          typeof params.filePath === "string" ? params.filePath : undefined,
      };
      return handler(validated);
    };
  }

  /**
   * Handle a single line of input
   */
  private static handleLine(line: string): void {
    // Skip empty lines
    if (line.trim() === "") {
      return;
    }

    this.log(`received: ${line}`);

    // Parse the request
    const parseResult = JsonRpcHandler.parseRequest(line);

    if (!parseResult.success) {
      this.log(`parse error`);
      this.writeResponse(parseResult.error!);
      return;
    }

    const request = parseResult.request!;
    this.log(`method: ${request.method}`);

    // Dispatch to method handler (async). A handler that throws still
    // answers its request, with JSON-RPC's internal error. A reply that
    // cannot be written is reported on stderr: an unhandled rejection
    // would end the server for every later request.
    void this.dispatch(request)
      .catch((error: unknown) =>
        JsonRpcHandler.formatError(
          request.id,
          JsonRpcHandler.ERROR_INTERNAL,
          CaughtError.messageOf(error),
        ),
      )
      .then((response) => {
        this.writeResponse(response);

        // Handle shutdown after response is written
        if (this.shouldShutdown) {
          this.readline?.close();
        }
      })
      .catch((error: unknown) => {
        process.stderr.write(
          `[serve] could not write the reply to request ${String(request.id)}: ${CaughtError.messageOf(error)}\n`,
        );
      });
  }

  /**
   * Dispatch a request to the appropriate handler
   */
  private static async dispatch(
    request: IJsonRpcRequest,
  ): Promise<IJsonRpcResponse> {
    const handler = this.methods[request.method];

    if (!handler) {
      return JsonRpcHandler.formatError(
        request.id,
        JsonRpcHandler.ERROR_METHOD_NOT_FOUND,
        `Method not found: ${request.method}`,
      );
    }

    const result = await handler(request.params);

    if (result.success) {
      return JsonRpcHandler.formatResponse(request.id, result.result);
    }

    return JsonRpcHandler.formatError(
      request.id,
      result.errorCode ?? JsonRpcHandler.ERROR_INVALID_PARAMS,
      result.errorMessage ?? "Unknown error",
    );
  }

  /**
   * Write a JSON response to stdout
   */
  private static writeResponse(response: IJsonRpcResponse): void {
    process.stdout.write(JSON.stringify(response) + "\n");
  }

  /**
   * Handle getVersion method
   */
  private static handleGetVersion(): IMethodResult {
    return {
      success: true,
      result: { version: ConfigPrinter.getVersion() },
    };
  }

  /**
   * Handle initialize method
   * Loads project config and creates a Transpiler instance
   */
  private static handleInitialize(
    params?: Record<string, unknown>,
  ): IMethodResult {
    if (!params || typeof params.workspacePath !== "string") {
      return {
        success: false,
        errorCode: JsonRpcHandler.ERROR_INVALID_PARAMS,
        errorMessage: "Missing required param: workspacePath",
      };
    }

    const workspacePath = params.workspacePath;
    ServeCommand.log(`initializing with workspace: ${workspacePath}`);

    const config = ConfigLoader.load(workspacePath);
    ServeCommand.workspacePath = workspacePath;
    ServeCommand.fileConfig = config;
    ServeCommand._startTranspiler(EffectiveConfig.of({}, config));

    ServeCommand.log(
      `initialized (cppRequired=${config.cppRequired ?? "unset"}, includeDirs=${ServeCommand.includeDirs.length})`,
    );

    return {
      success: true,
      result: { success: true },
    };
  }

  /**
   * The Transpiler a server runs every request on, in a project with this
   * config.
   *
   * @public test seam: `repeated-runs.test.ts` gets one here too, so what it
   * finds is what an editor would meet
   */
  static transpilerFor(config: IFileConfig): Transpiler {
    return ServeCommand._transpiler(EffectiveConfig.of({}, config));
  }

  /** The one place a Transpiler is made, from the config its run is given. */
  private static _transpiler(config: ICliConfig): Transpiler {
    return new Transpiler(
      {
        input: "",
        // #2101: "" makes the header root the process cwd, so a sideways include's
        // #include text varies with where the server was started.
        outDir: "",
        // #2151: another project's header is named where that project's own
        // run writes it, as the command line's run names it
        projectPlaces: ProjectPlaces.reader(NodeFileSystem.instance),
        includeDirs: config.includeDirs,
        cppRequired: config.cppRequired,
        target: config.target,
        debugMode: config.debugMode,
        noCache: config.noCache,
        compileCommands: config.compileCommands,
      },
      NodeFileSystem.instance,
    );
  }

  /** Answer requests with a new pipeline from here on. */
  private static _startTranspiler(config: ICliConfig): Transpiler {
    ServeCommand.includeDirs = config.includeDirs;
    ServeCommand.transpiler = ServeCommand._transpiler(config);
    return ServeCommand.transpiler;
  }

  /**
   * The pipeline for the include folders that are there now.
   *
   * An editor keeps one server for as long as its window is open, and names the
   * workspace to it once. `cnx` looks up the folders of `include` on every run,
   * so this does for every request: a folder made since is searched too, whether
   * it has an entry of its own or is below one that ends in `/**`. While the
   * folders stay the same, so does the pipeline, because a new one asks each
   * compiler again where its headers are (#1713).
   */
  private static _currentTranspiler(last: Transpiler): Transpiler {
    const config = EffectiveConfig.of({}, ServeCommand.fileConfig);
    return isDeepStrictEqual(config.includeDirs, ServeCommand.includeDirs)
      ? last
      : ServeCommand._startTranspiler(config);
  }

  /**
   * Handle transpile method (called via _withSourceValidation wrapper)
   * Uses full Transpiler for include resolution and symbol collection
   */
  private static async _handleTranspile(
    params: ISourceParams,
  ): Promise<IMethodResult> {
    if (!ServeCommand.transpiler) {
      return {
        success: false,
        errorCode: JsonRpcHandler.ERROR_INVALID_PARAMS,
        errorMessage: "Server not initialized. Call initialize first.",
      };
    }

    const { source, filePath } = params;

    const options = filePath ? { sourcePath: filePath } : undefined;

    // One pipeline for the whole request: a later request can start another
    // before this run ends
    const transpiler = ServeCommand._currentTranspiler(ServeCommand.transpiler);

    const transpileResult = await transpiler.transpile({
      kind: "source",
      source,
      ...options,
      // #2938: the file's program is found in the folder the editor has
      // open. An empty path names no folder: resolved, it would be the
      // folder the server was started in
      workspaceDir: ServeCommand.workspacePath || undefined,
    });
    const fileResult =
      transpileResult.files.find(
        (f) => f.sourcePath === (filePath ?? "<string>"),
      ) ?? transpileResult.files[0];

    // When files[] is empty (e.g., parse errors), fall back to aggregate errors
    if (!fileResult) {
      return {
        success: true,
        result: {
          success: false,
          code: "",
          errors: transpileResult.errors,
          // #1319: the wire name stays `cppDetected` -- it is the JSON-RPC
          // contract the VS Code extension consumes, and renaming it is a
          // protocol break. The value is the run's mode as 1.1 Discover
          // settled it (#1844), and is absent when the run stopped before 1.1
          // settled one (#1428) rather than reported as C.
          cppDetected: transpiler.isCppMode(),
        },
      };
    }

    return {
      success: true,
      result: {
        success: fileResult.success,
        code: fileResult.code,
        errors: fileResult.errors,
        // #1319: wire name kept for extension compatibility (see above).
        cppDetected: transpiler.isCppMode(),
      },
    };
  }

  /**
   * Handle parseSymbols method (called via _withSourceValidation wrapper)
   * Extracts symbols from the parse tree, preserving "extract symbols even with
   * parse errors" behavior.
   *
   * This used to run a full transpile first, "to trigger header resolution",
   * and discard it for its side effects on the symbol table. There have been
   * none since the global registry went (#1378, #1452): `parseWithSymbols`
   * reads only the text and a registry of its own, so the run was a whole
   * discovery, header parse and codegen per request that nothing read.
   */
  private static _handleParseSymbols(params: ISourceParams): IMethodResult {
    // Delegate symbol extraction to parseWithSymbols (shared with WorkspaceIndex)
    const result = parseWithSymbols(params.source);

    return {
      success: true,
      result,
    };
  }

  /**
   * Handle parseCHeader method (called via _withSourceValidation wrapper)
   * Parses C/C++ header files and extracts symbols
   */
  private static _handleParseCHeader(params: ISourceParams): IMethodResult {
    const { source, filePath } = params;

    const result = parseCHeader(source, filePath);

    return {
      success: true,
      result,
    };
  }

  /**
   * Handle shutdown method
   */
  private static handleShutdown(): IMethodResult {
    ServeCommand.shouldShutdown = true;
    return {
      success: true,
      result: { success: true },
    };
  }
}

export default ServeCommand;
