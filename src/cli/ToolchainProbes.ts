import CompilerIdentity from "../cnx/PARSE/1-Discover/CompilerIdentity";
import ToolchainDetector from "../cnx/PARSE/2-Parse/preprocessor/ToolchainDetector";
import type IAnsweringToolchain from "../cnx/PARSE/2-Parse/preprocessor/types/IAnsweringToolchain";
import type IToolchain from "../cnx/PARSE/2-Parse/preprocessor/types/IToolchain";
import type IFileSystem from "../cnx/types/IFileSystem";
import type IProbeAnswer from "./types/IProbeAnswer";

/**
 * What each compiler answered about itself: its version, the directories it
 * searches by default, and whether it takes the flag that keeps the paths it
 * opened. This is the one place that asks. Asking starts a process, so it is
 * done when a run first needs the answer, and a process that builds many
 * Transpilers creates one of these and hands it to each.
 *
 * It lives as long as its creator holds it; nothing here is shared by a
 * process that did not ask for it. An answer is given again only while
 * nothing it depends on has changed:
 *
 * - the question: the compiler's path, its flags, the working directory
 *   (a relative `C_INCLUDE_PATH` entry is read from it) and the whole
 *   environment. The compiler is handed all of it, and a wrapper may read any
 *   variable, so a list of the ones gcc documents would be a guess;
 * - the compiler: each file run for its path, links followed, and when that
 *   was modified, read each time. Under a ccache link that is ccache and the
 *   compiler it runs (`CompilerIdentity.filesRun`). An upgrade, or a link
 *   moved to another version, asks again, so a long-lived host needs no
 *   restart.
 *
 * A compiler that did not answer is not remembered, so one that is installed
 * or repaired later is asked. What this cannot see is a compiler replaced
 * under a wrapper `CompilerIdentity` does not know, or a search directory
 * created after the compiler was asked.
 */
class ToolchainProbes {
  private readonly answers = new Map<string, IProbeAnswer>();

  constructor(private readonly fs: IFileSystem) {}

  /**
   * `toolchain` for one run, answering from here. The run has one answer to
   * each question, a failure to answer included, so every header it reads is
   * read alike, and a compiler that does not answer is not asked once for each.
   */
  forRun(toolchain: IToolchain): IAnsweringToolchain {
    return {
      ...toolchain,
      version: ToolchainProbes.once(() => this.versionOf(toolchain.cc) ?? null),
      defaultIncludePaths: ToolchainProbes.once(() =>
        this.defaultIncludePaths(toolchain),
      ),
      openedPathFlags: ToolchainProbes.once(() =>
        this.openedPathFlags(toolchain),
      ),
    };
  }

  /** The first line `compiler --version` prints, if it runs */
  versionOf(compiler: string): string | undefined {
    const [version] = this.answer(["version", compiler], compiler, () => {
      const line = ToolchainDetector.versionOf(compiler);
      return line === undefined ? [] : [line];
    });
    return version;
  }

  /** The directories `toolchain` searches by default, in order; the caller's own copy */
  defaultIncludePaths(toolchain: IToolchain): string[] {
    return [
      ...this.answer(
        ["include paths", toolchain.cc, ...(toolchain.flags ?? [])],
        toolchain.cc,
        () => ToolchainDetector.getDefaultIncludePaths(toolchain),
      ),
    ];
  }

  /** The flags for `IAnsweringToolchain.openedPathFlags`: none for a compiler that rejects them */
  openedPathFlags(toolchain: IToolchain): string[] {
    const [flag] = this.answer(
      ["opened paths", toolchain.cpp],
      toolchain.cpp,
      () => {
        if (ToolchainDetector.takesKeepOpenedPaths(toolchain)) return ["taken"];
        // One that lists its directories runs, so it is the flag it rejects
        return this.defaultIncludePaths(toolchain).length > 0
          ? ["rejected"]
          : [];
      },
    );
    return flag === "taken" ? [ToolchainDetector.KEEP_OPENED_PATHS] : [];
  }

  /** What `ask` answers the first call, given to each call after it */
  private static once<T>(ask: () => T): () => T {
    let first: { readonly answer: T } | null = null;
    return () => {
      first ??= { answer: ask() };
      return first.answer;
    };
  }

  /** What `ask` answers, or answered before; empty is no answer */
  private answer(
    question: readonly string[],
    compiler: string,
    ask: () => readonly string[],
  ): readonly string[] {
    const key = JSON.stringify([question, process.cwd(), process.env]);
    // Read before asking: a compiler replaced meanwhile no longer matches it
    const files = this.filesOf(compiler);
    const known = this.answers.get(key);
    if (known !== undefined && known.files === files) return known.lines;
    const lines = ask();
    if (files !== null && lines.length > 0) {
      this.answers.set(key, { files, lines });
    }
    return lines;
  }

  /** The files run for `compiler` as they are now, or null when one cannot be read */
  private filesOf(compiler: string): string | null {
    try {
      return JSON.stringify(
        CompilerIdentity.filesRun(compiler, process.env, this.fs).map(
          (file) => [file, this.fs.stat(file).mtimeMs],
        ),
      );
    } catch {
      return null;
    }
  }
}

export default ToolchainProbes;
