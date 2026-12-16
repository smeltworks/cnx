import BuildDriver from "./BuildDriver";
import CompileFlags from "./CompileFlags";
import CompilerLocation from "./CompilerLocation";
import type ICompileCommand from "./types/ICompileCommand";
import type IJudgedDatabase from "./types/IJudgedDatabase";
import type IJudgedEntry from "./types/IJudgedEntry";
import type TEnvironment from "./types/TEnvironment";
import type IFileSystem from "../../types/IFileSystem";
import type IToolchainSearch from "../../types/IToolchainSearch";
import CodedErrorText from "../../utils/CodedErrorText";

/** Why cnx will not run one entry, and what to do about it */
interface IRefusal {
  readonly index: number;
  readonly what: string;
  readonly help: string;
}

const LOCATION_HELP =
  "cnx runs a compiler a compile database names only from a directory on PATH or a build tool's toolchain folder (ADR-010). Put its folder on PATH, or name it with CNX_CROSS_COMPILER, which is your own choice.";
const FOREIGN_HELP =
  "cnx reads each file a compile database lists with the run's compiler or its C or C++ counterpart, and runs no other (ADR-010). Have the build compile every file with one compiler and its counterpart, or name the build's compiler with CNX_CROSS_COMPILER.";
const OPTION_HELP =
  "cnx runs a compile database's command only with options it knows to be safe to run, which set the search for headers, the macros, the language and the target (ADR-010). Take the option out of the build's command and have the build write the database again.";

/**
 * ADR-010, E0974: whether cnx may run the compilers a compile database names,
 * decided for every entry before any compiler is run. The run's compiler,
 * when the database names it, must be in a directory on `PATH` or in a
 * build tool's toolchain folder; `CNX_CROSS_COMPILER` names the user's own
 * choice, which is not held to that. Each entry must be compiled by the
 * run's compiler or its C or C++ counterpart, which its toolchain installs
 * beside it, so the folder rule holds for every file run; and it must pass
 * only options cnx knows to be safe to run. The first entry, in the
 * database's order, that breaks one stops the run.
 */
class DatabaseCompilers {
  static judge(
    commands: readonly ICompileCommand[],
    named: { readonly cross: string | null; readonly database: string | null },
    databasePath: string | null,
    machine: {
      readonly environment: TEnvironment;
      readonly fs: IFileSystem;
      readonly search: IToolchainSearch;
      readonly runDirectory: string;
    },
  ): IJudgedDatabase {
    const compiler = named.cross ?? named.database;
    if (compiler === null) {
      return { compiler, compilerPath: null, entries: [], refusal: null };
    }
    const first = commands.at(0);
    const location = CompilerLocation.of(
      compiler,
      named.cross === null && first !== undefined
        ? first.directory
        : machine.runDirectory,
      machine.environment,
      machine.fs,
      machine.search,
    );
    const compilerPath = location.kind === "found" ? location.path : null;
    const refusals: IRefusal[] = [];
    if (named.cross === null && first !== undefined) {
      const misplaced = DatabaseCompilers.misplaced(
        compiler,
        location,
        machine,
      );
      if (misplaced !== null) {
        refusals.push({ index: 0, what: misplaced, help: LOCATION_HELP });
      }
    }
    const entries = commands.map((command, index): IJudgedEntry => {
      const driver = BuildDriver.of(
        command,
        compilerPath ?? compiler,
        machine.environment,
        machine.fs,
        machine.runDirectory,
      );
      const flags = CompileFlags.preprocessing(command);
      const refused = refusals.some((refusal) => refusal.index === index);
      if (driver === null && !refused) {
        refusals.push({
          index,
          what: `its compiler '${command.arguments[0]}' is neither the run's compiler '${compiler}' nor its C or C++ counterpart`,
          help: FOREIGN_HELP,
        });
      } else if (flags.kind === "refused" && !refused) {
        refusals.push({
          index,
          what: `it passes '${flags.argument}', an option cnx does not know to be safe to run`,
          help: OPTION_HELP,
        });
      }
      return {
        driver: driver ?? compiler,
        args: flags.kind === "kept" ? flags.args : [],
      };
    });
    return {
      compiler,
      compilerPath,
      entries,
      refusal: DatabaseCompilers.firstRefusal(refusals, commands, databasePath),
    };
  }

  /** Why the database's own compiler, at `location`, may not run, or null */
  private static misplaced(
    compiler: string,
    location: ReturnType<typeof CompilerLocation.of>,
    machine: {
      readonly environment: TEnvironment;
      readonly fs: IFileSystem;
      readonly search: IToolchainSearch;
    },
  ): string | null {
    if (location.kind === "missing") {
      return `its compiler '${compiler}' is not found in a directory on PATH or in a known toolchain folder`;
    }
    if (location.kind === "unchosen") return null;
    return CompilerLocation.isInKnownFolder(
      location.path,
      machine.environment,
      machine.fs,
      machine.search,
    )
      ? null
      : // Only a name with a directory in it is found outside both, and
        // that name says where it is
        `its compiler '${compiler}' is in no directory on PATH and no known toolchain folder`;
  }

  /** E0974 at the first refused entry, counting the rest */
  private static firstRefusal(
    refusals: readonly IRefusal[],
    commands: readonly ICompileCommand[],
    databasePath: string | null,
  ): IJudgedDatabase["refusal"] {
    const first = [...refusals].sort((a, b) => a.index - b.index).at(0);
    if (first === undefined) return null;
    const command = commands[first.index];
    const others = new Set(refusals.map((refusal) => refusal.index)).size - 1;
    const more =
      others === 0
        ? ""
        : ` ${others} other ${others === 1 ? "entry is" : "entries are"} refused too.`;
    return {
      // An entry is only ever read from a database file
      sourcePath: databasePath ?? "compile_commands.json",
      line: command.line,
      column: command.column,
      message: CodedErrorText.of(
        "E0974",
        `cnx will not run entry ${first.index + 1} of this compile database: ${first.what}`,
      ),
      helpText: first.help + more,
      severity: "error",
    };
  }
}

export default DatabaseCompilers;
