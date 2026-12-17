/**
 * CompileCommandsReader — derive the compiler's own view (include search path,
 * preprocessor defines, compiler binary, plain-char signedness flag) from a
 * `compile_commands.json` compilation database.
 *
 * cnx is a source consumer that must resolve external C/C++ headers exactly as
 * the compiler will. Rather than couple to any one build system's path logic (or
 * hand-mirror it in cnx.config.json), it reads the build-system-agnostic
 * contract every build system converges on: the compiler command line, serialized
 * per translation unit in `compile_commands.json` (the LLVM compilation database
 * that clangd/clang-tidy also consume). Framework include paths are project-global
 * — identical across translation units — so the union of every entry's `-I` set is
 * the search path cnx needs; defines and the compiler binary come along for free.
 *
 * This is the pure parse layer: a database string in, `{ includePaths, defines,
 * compiler, charFlag }` out. No filesystem access — the loader layer reads the file.
 * `charFlag` is the argv token that decides plain-`char` signedness: #1542's
 * probe of a configured compiler measures `__CHAR_UNSIGNED__`, which the
 * flag — not the machine's default — decides, so a database that sets one
 * reaches the probe that checks it. The flag returned is the one the
 * selected driver's own commands set — a mixed-driver database's other
 * driver never lends it its flag.
 */
import { basename, dirname, resolve, isAbsolute } from "node:path";
import CompileCommandsShape from "./CompileCommandsShape";
import JsonPositions from "./JsonPositions";
import ICompileCommandsResult from "./types/ICompileCommandsResult";
import type ICompileCommandsEntry from "./types/ICompileCommandsEntry";
import type TCompileDatabase from "./types/TCompileDatabase";
import type ICompileCommand from "../types/ICompileCommand";
import IFileSystem from "../../../types/IFileSystem";

/** Mutable state threaded through the POSIX word-splitter. */
interface ITokenizerState {
  tokens: string[];
  current: string;
  /** Whether a token is in progress (so empty quotes still emit ""). */
  started: boolean;
  mode: "normal" | "single" | "double";
}

/** Mutable state accumulated across every compile-DB entry while parsing. */
interface ICompileCommandsAccumulator {
  /** Include search paths in first-seen order, de-duplicated via `seen`. */
  includePaths: string[];
  /** Dedup guard for `includePaths`. */
  seen: Set<string>;
  /** Preprocessor defines (last write wins across entries). */
  defines: Record<string, string | boolean>;
  /** Compiler binary — the first entry-with-args argv[0] wins. */
  compiler: string | null;
  /**
   * The signedness option each driver's own commands set, keyed by the entry's
   * argv[0] — last write per driver wins, GCC's negated spellings normalized
   * to the option they select. A mixed-driver database (C and C++ commands)
   * must not let one driver's flag answer for another's: the probe runs the
   * one driver in `compiler`, and only its own commands' flags decide that
   * compiler's plain-`char` signedness.
   */
  charFlagByDriver: Map<string, string>;
}

/** U+FEFF, which some tools write at the start of a UTF-8 file */
const BYTE_ORDER_MARK = "\uFEFF";

class CompileCommandsReader {
  /**
   * Include-search flags whose operand is a directory. Each accepts an operand
   * attached to the flag or as the following token. `-I` is case-sensitive, so
   * it never swallows the lowercase `-isystem`/`-iquote`/`-idirafter` flags.
   */
  private static readonly INCLUDE_FLAGS = [
    "-I",
    "-isystem",
    "-iquote",
    "-idirafter",
  ];

  /**
   * Read a `compile_commands.json` from disk. A database that is not there
   * is a normal state, the run's own search paths alone; one that is there
   * and cannot be used stops the run (ADR-010, E0973), since a file it
   * lists may call the program's functions.
   */
  static load(path: string, fs: IFileSystem): TCompileDatabase {
    if (!fs.exists(path)) return { kind: "absent" };
    let text: string;
    try {
      text = fs.readFile(path);
    } catch {
      return {
        kind: "unusable",
        line: 1,
        column: 0,
        what: "it cannot be read",
      };
    }
    return CompileCommandsReader.read(text, dirname(path));
  }

  /**
   * A `compile_commands.json` text: where it goes wrong, or the compiler's
   * include search path, defines, and compiler binary (combined across all
   * entries) and each entry, with the line it starts on.
   *
   * `databaseDirectory` is where the database is. An entry's `directory` is
   * the compilation's working directory, and its relative paths are relative
   * to it; the specification makes it absolute, so one that is relative, or
   * left out, is taken as relative to the database rather than to wherever
   * cnx happens to run.
   */
  static read(text: string, databaseDirectory: string): TCompileDatabase {
    // RFC 8259 lets a reader ignore a leading byte order mark, which a
    // Windows tool may write; JSON.parse does not
    const jsonContent = text.startsWith(BYTE_ORDER_MARK) ? text.slice(1) : text;
    const positions = JsonPositions.of(jsonContent);
    if (positions.kind === "fault") {
      return CompileCommandsReader.unusable(
        jsonContent,
        positions.offset,
        positions.what,
      );
    }
    if (positions.elements === null) {
      return CompileCommandsReader.unusable(
        jsonContent,
        jsonContent.search(/\S/),
        "its value is not a list of entries",
      );
    }
    const values: unknown = JSON.parse(jsonContent);
    const entries: ICompileCommandsEntry[] = [];
    for (const [index, offset] of positions.elements.entries()) {
      const entry = CompileCommandsShape.entryOf(
        Array.isArray(values) ? values[index] : undefined,
        JsonPositions.lineAndColumn(jsonContent, offset),
      );
      if (typeof entry === "string") {
        return CompileCommandsReader.unusable(
          jsonContent,
          offset,
          `entry ${index + 1} ${entry}`,
        );
      }
      entries.push(entry);
    }
    return {
      kind: "read",
      result: CompileCommandsReader.ofEntries(entries, databaseDirectory),
    };
  }

  /** E0973's position and reason, at `offset` in `text` */
  private static unusable(
    text: string,
    offset: number,
    what: string,
  ): TCompileDatabase {
    return {
      kind: "unusable",
      ...JsonPositions.lineAndColumn(text, Math.max(offset, 0)),
      what,
    };
  }

  /** What `entries`, each of whose shape is checked, say of the build */
  private static ofEntries(
    entries: readonly ICompileCommandsEntry[],
    databaseDirectory: string,
  ): ICompileCommandsResult {
    const accumulator: ICompileCommandsAccumulator = {
      includePaths: [],
      seen: new Set<string>(),
      defines: {},
      compiler: null,
      charFlagByDriver: new Map<string, string>(),
    };

    const commands = entries.map((entry, index) => ({
      entry: index + 1,
      args: CompileCommandsReader.entryArgs(entry),
      directory: resolve(databaseDirectory, entry.directory ?? ""),
      file: entry.file,
      line: entry.line,
      column: entry.column,
    }));
    const listed: ICompileCommand[] = [];
    const spelled = CompileCommandsReader.driverPaths(
      commands.map((command) => command.args),
    );
    for (const command of commands) {
      const driver = command.args[0];
      const path = driver === undefined ? undefined : spelled.get(driver);
      const args =
        path === undefined ? command.args : [path, ...command.args.slice(1)];
      if (accumulator.compiler === null && args.length > 0) {
        accumulator.compiler = args[0]; // argv[0] is the compiler binary
      }
      if (args.length > 0) {
        listed.push({
          file: resolve(command.directory, command.file),
          directory: command.directory,
          arguments: args,
          entry: command.entry,
          line: command.line,
          column: command.column,
        });
      }
      CompileCommandsReader.processArgs(accumulator, args, command.directory);
    }

    return {
      includePaths: accumulator.includePaths,
      defines: accumulator.defines,
      compiler: accumulator.compiler,
      // The selected driver's own option, or null: another driver's flag
      // never answers for it, so a mixed-driver database cannot misreport
      // the compiler the probe will run. `compiler === null` — no entry has
      // args — means the map is empty, so the answer is null either way.
      charFlag:
        accumulator.compiler === null
          ? null
          : (accumulator.charFlagByDriver.get(accumulator.compiler) ?? null),
      commands: listed,
    };
  }

  /**
   * The path each bare driver name stands for, where the database says so: a
   * build tool that puts its toolchain on the PATH can write one entry's
   * compiler as `xtensa-esp32s3-elf-g++` and another's as the full path to
   * it, and the path is the compiler the build ran. A bare name spelled as
   * more than one path is left as written, since the database does not say
   * which of them it means.
   */
  private static driverPaths(
    commandLines: readonly (readonly string[])[],
  ): Map<string, string> {
    const pathsByName = new Map<string, Set<string>>();
    for (const driver of commandLines.map((args) => args[0])) {
      if (driver === undefined || !driver.includes("/")) continue;
      const paths = pathsByName.get(basename(driver)) ?? new Set<string>();
      paths.add(driver);
      pathsByName.set(basename(driver), paths);
    }
    const spelled = new Map<string, string>();
    for (const [name, paths] of pathsByName) {
      if (paths.size === 1) spelled.set(name, [...paths][0]);
    }
    return spelled;
  }

  /**
   * Resolve one entry's argv: explicit `arguments` if present, else the
   * word-split `command` string. `CompileCommandsShape` has checked that one
   * of them names a compiler.
   */
  private static entryArgs(entry: ICompileCommandsEntry): string[] {
    if (entry.arguments) return [...entry.arguments];
    return entry.command ? CompileCommandsReader.tokenize(entry.command) : [];
  }

  /** Collect include paths and defines from one entry's argv. */
  private static processArgs(
    accumulator: ICompileCommandsAccumulator,
    args: string[],
    directory: string,
  ): void {
    for (let i = 0; i < args.length; i++) {
      i += CompileCommandsReader.processArg(accumulator, args, i, directory);
    }
  }

  /**
   * Classify one arg — an include flag or a `-D` define — and collect its
   * operand. Returns the number of ADDITIONAL tokens consumed (0, or 1 for a
   * space-separated operand) so the caller advances past it.
   */
  private static processArg(
    accumulator: ICompileCommandsAccumulator,
    args: string[],
    index: number,
    directory: string,
  ): number {
    const includeFlag = CompileCommandsReader.matchIncludeFlag(args[index]);
    if (includeFlag) {
      const operand = CompileCommandsReader.resolveOperand(
        args,
        index,
        includeFlag.length,
      );
      CompileCommandsReader.collectIncludePath(
        accumulator,
        directory,
        operand.value,
      );
      return operand.extraConsumed;
    }
    if (args[index].startsWith("-D")) {
      const operand = CompileCommandsReader.resolveOperand(args, index, 2);
      CompileCommandsReader.collectDefine(accumulator, operand.value);
      return operand.extraConsumed;
    }
    // #1542 ruling 10: the probe of a configured compiler measures
    // `__CHAR_UNSIGNED__`, and a signedness flag — not the compiler's machine
    // default — decides it. GCC honors the LAST signedness option on a line,
    // negated spellings included (measured on this unsigned-by-default box:
    // `-fno-unsigned-char` removes the macro, and `-funsigned-char` followed
    // by it too). All four spellings are collected as the option each selects,
    // so the probe sees the build the database describes and the argv carries
    // one token. Recorded against the entry's argv[0] — the driver this
    // command ran — so a later command from another driver cannot overwrite
    // this driver's answer. Last write per driver wins, as for defines. No
    // operand: each flag is one token.
    const signedness = CompileCommandsReader.matchCharSignedness(args[index]);
    if (signedness !== null) {
      accumulator.charFlagByDriver.set(args[0], signedness);
      return 0;
    }
    return 0;
  }

  /**
   * The signedness option an argv token selects, or null. GCC accepts each
   * flag's negated spelling as the opposite option, so all four spellings
   * normalize to the positive one they decide — one vocabulary for the
   * guard's probe, none for the probe to re-derive.
   */
  private static matchCharSignedness(arg: string): string | null {
    if (arg === "-fsigned-char" || arg === "-fno-unsigned-char") {
      return "-fsigned-char";
    }
    if (arg === "-funsigned-char" || arg === "-fno-signed-char") {
      return "-funsigned-char";
    }
    return null;
  }

  /**
   * Resolve a flag's operand: the text attached directly to the flag, or — if
   * that is empty — the next token (the space-separated `-I foo` form), then
   * consumed. The next-token form is taken unconditionally when the attached text
   * is empty, even at the end of argv, so index advancement stays in step.
   */
  private static resolveOperand(
    args: string[],
    index: number,
    prefixLength: number,
  ): { value: string; extraConsumed: number } {
    const attached = args[index].slice(prefixLength);
    if (attached === "") {
      return { value: args[index + 1] ?? "", extraConsumed: 1 };
    }
    return { value: attached, extraConsumed: 0 };
  }

  /**
   * Collect an include directory (absolute kept verbatim; relative resolved
   * against the entry `directory`), de-duplicated in first-seen order. An empty
   * operand (a flag with no directory) is ignored.
   */
  private static collectIncludePath(
    accumulator: ICompileCommandsAccumulator,
    directory: string,
    raw: string,
  ): void {
    if (raw === "") return;
    const path = isAbsolute(raw) ? raw : resolve(directory, raw);
    if (!accumulator.seen.has(path)) {
      accumulator.seen.add(path);
      accumulator.includePaths.push(path);
    }
  }

  /**
   * Collect a `-D` define, split on the FIRST `=`: `KEY=VAL` -> `VAL` (a trailing
   * `KEY=` keeps the empty value), bare `KEY` -> `true`. An empty operand is
   * ignored.
   */
  private static collectDefine(
    accumulator: ICompileCommandsAccumulator,
    raw: string,
  ): void {
    if (raw === "") return;
    const eq = raw.indexOf("=");
    if (eq === -1) {
      accumulator.defines[raw] = true;
    } else {
      accumulator.defines[raw.slice(0, eq)] = raw.slice(eq + 1);
    }
  }

  /** Return the include flag `arg` begins with, or null if it is not one. */
  private static matchIncludeFlag(arg: string): string | null {
    return (
      CompileCommandsReader.INCLUDE_FLAGS.find((flag) =>
        arg.startsWith(flag),
      ) ?? null
    );
  }

  /**
   * Split a `command` string into argv, matching POSIX shell word-splitting (as
   * `shlex`/`/bin/sh` do) so tokens equal what the compiler was actually invoked
   * with. Real quotes are syntax (consumed); backslash-escaped quotes are literal
   * (kept); whitespace inside quotes is preserved. Only the cases that occur in
   * real compile databases are handled — no `$`/backtick expansion.
   */
  private static tokenize(command: string): string[] {
    const state: ITokenizerState = {
      tokens: [],
      current: "",
      started: false,
      mode: "normal",
    };
    for (let i = 0; i < command.length; i++) {
      i += CompileCommandsReader.tokenizeChar(state, command, i);
    }
    if (state.started) state.tokens.push(state.current);
    return state.tokens;
  }

  /**
   * Consume one character at `command[i]` in the current tokenizer mode.
   * Returns the number of ADDITIONAL characters consumed (0 or 1) so the caller
   * can advance past an escape's target.
   */
  private static tokenizeChar(
    state: ITokenizerState,
    command: string,
    i: number,
  ): number {
    const ch = command[i];
    if (state.mode === "single") {
      if (ch === "'") state.mode = "normal";
      else state.current += ch;
      return 0;
    }
    if (state.mode === "double") {
      return CompileCommandsReader.tokenizeDoubleQuoted(state, command, i);
    }
    return CompileCommandsReader.tokenizeNormal(state, command, i);
  }

  /** Handle one character outside quotes; returns extra chars consumed. */
  private static tokenizeNormal(
    state: ITokenizerState,
    command: string,
    i: number,
  ): number {
    const ch = command[i];
    if (ch === "\\") {
      const next = command[i + 1];
      if (next === undefined) return 0; // trailing backslash: nothing follows
      state.current += next; // outside quotes, backslash escapes any next char
      state.started = true;
      return 1;
    }
    if (ch === "'" || ch === '"') {
      state.mode = ch === "'" ? "single" : "double";
      state.started = true;
      return 0;
    }
    if (ch === " " || ch === "\t" || ch === "\n" || ch === "\r") {
      if (state.started) {
        state.tokens.push(state.current);
        state.current = "";
        state.started = false;
      }
      return 0;
    }
    state.current += ch;
    state.started = true;
    return 0;
  }

  /** Handle one character inside double quotes; returns extra chars consumed. */
  private static tokenizeDoubleQuoted(
    state: ITokenizerState,
    command: string,
    i: number,
  ): number {
    const ch = command[i];
    if (ch === '"') {
      state.mode = "normal";
      return 0;
    }
    if (ch === "\\") {
      const next = command[i + 1];
      // Match POSIX `shlex` (the reference this tokenizer is validated against):
      // inside double quotes only `\"` and `\\` are escapes. Before anything else
      // — `$`, a backtick, a newline — the backslash is a literal character.
      // shlex and bash disagree there; we pin to shlex for verifiable parity, and
      // real compile databases never quote those characters anyway.
      if (next === '"' || next === "\\") {
        state.current += next;
        return 1;
      }
      state.current += ch;
      return 0;
    }
    state.current += ch;
    return 0;
  }
}

export default CompileCommandsReader;
