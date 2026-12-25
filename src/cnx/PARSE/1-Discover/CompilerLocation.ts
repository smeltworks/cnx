import {
  basename,
  delimiter,
  dirname,
  isAbsolute,
  join,
  resolve,
} from "node:path";
import ToolchainFolders from "./ToolchainFolders";
import type TCompilerLocation from "./types/TCompilerLocation";
import type TEnvironment from "./types/TEnvironment";
import type IFileSystem from "../../types/IFileSystem";
import type IToolchainSearch from "../../types/IToolchainSearch";

/**
 * Which file a compiler name is, decided once (ADR-010). A name with a
 * directory in it is that path, from the directory it is spelled in. A bare
 * name is the first executable of that name in a `PATH` directory, else the
 * one build tool's folder that holds it: a build tool puts its folder on the
 * `PATH` for its own build and writes the bare name into its compile
 * database. Only an absolute `PATH` directory is searched: an empty, `.` or
 * relative one names wherever the run happens to start, which a compile
 * database cannot vouch for. Nothing is run to find a compiler.
 *
 * The host runs the file found here, so the file cnx judges is the one it
 * runs.
 */
class CompilerLocation {
  /** Where `name`, spelled in `directory`, is */
  static of(
    name: string,
    directory: string,
    environment: TEnvironment,
    fs: IFileSystem,
    search: IToolchainSearch,
  ): TCompilerLocation {
    if (name === "") return { kind: "missing" };
    if (!CompilerLocation.isBare(name)) {
      const path = resolve(directory, name);
      return fs.isExecutable(path)
        ? { kind: "found", path }
        : { kind: "missing" };
    }
    const onPath = CompilerLocation.onPath(name, environment, fs);
    if (onPath !== null) return { kind: "found", path: onPath };
    const inFolders = ToolchainFolders.find(name, fs, search);
    if (inFolders.length === 1)
      return { kind: "found", path: inFolders[0].path };
    return inFolders.length === 0
      ? { kind: "missing" }
      : { kind: "unchosen", candidates: inFolders };
  }

  /** The first absolute `PATH` directory's executable `name`, or null */
  static onPath(
    name: string,
    environment: TEnvironment,
    fs: IFileSystem,
  ): string | null {
    return (
      CompilerLocation.pathCandidates(name, environment).find((candidate) =>
        fs.isExecutable(candidate),
      ) ?? null
    );
  }

  /**
   * Every absolute `PATH` directory's executable `name`, in order. The first
   * is the one run (`onPath`); a wrapper such as ccache, linked under the
   * compiler's name, runs one of the others.
   */
  static everyOnPath(
    name: string,
    environment: TEnvironment,
    fs: IFileSystem,
  ): string[] {
    return CompilerLocation.pathCandidates(name, environment).filter(
      (candidate) => fs.isExecutable(candidate),
    );
  }

  /** Where `name` would be in each absolute `PATH` directory, in order */
  private static pathCandidates(
    name: string,
    environment: TEnvironment,
  ): string[] {
    return CompilerLocation.pathDirectories(environment).map((directory) =>
      join(directory, name),
    );
  }

  /**
   * Whether the file at `path` sits in a directory on the `PATH` or in a
   * build tool's toolchain folder, which a compile database's compiler must
   * (ADR-010). The file is judged where it sits, not where a link in that
   * folder leads, since the folder is what the user installed or put on the
   * `PATH`; a folder is the same folder however it is reached.
   */
  static isInKnownFolder(
    path: string,
    environment: TEnvironment,
    fs: IFileSystem,
    search: IToolchainSearch,
  ): boolean {
    const folder = CompilerLocation.canonical(dirname(path), fs);
    return [
      ...CompilerLocation.pathDirectories(environment),
      ...ToolchainFolders.bins(fs, search).map((bin) => bin.path),
    ].some((known) => CompilerLocation.canonical(known, fs) === folder);
  }

  /** The absolute directories of `environment`'s `PATH`, in order */
  private static pathDirectories(environment: TEnvironment): string[] {
    const path = environment.PATH ?? environment.Path ?? "";
    return path.split(delimiter).filter((directory) => isAbsolute(directory));
  }

  /** `folder` with its links followed, or as it is when it cannot be */
  private static canonical(folder: string, fs: IFileSystem): string {
    try {
      return fs.realpath?.(folder) ?? resolve(folder);
    } catch {
      return resolve(folder);
    }
  }

  /** A name with no directory in it, which a search path resolves */
  static isBare(name: string): boolean {
    return basename(name) === name && !name.includes("\\");
  }
}

export default CompilerLocation;
