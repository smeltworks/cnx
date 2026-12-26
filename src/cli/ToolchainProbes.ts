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
 * - the question: the compiler's path, its flags, the directory it runs in
 *   (a relative `C_INCLUDE_PATH` entry is read from it) and the whole
 *   environment. The compiler is handed all of it, and a wrapper may read any
 *   variable, so a list of the ones gcc documents would be a guess;
 * - the compiler: each file run for its path, links followed, and when that
 *   was modified and changed, read each time. An installer may give a file the
 *   modification time of the one it replaces, but not its change time. Under a
 *   ccache link that is ccache and the compiler it runs
 *   (`CompilerIdentity.filesRun`). An upgrade, or a link moved to another
 *   version, asks again, so a long-lived host needs no restart.
 *
 * A question without an answer is not remembered, so a compiler that is
 * installed or repaired later is asked it, and so is one that failed it once.
 * What this cannot see is a compiler replaced under a wrapper
 * `CompilerIdentity` does not know, or a search directory created after the
 * compiler was asked.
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
      openedPathFlags: ToolchainProbes.oncePerDirectory((directory) =>
        this.openedPathFlags(toolchain, directory),
      ),
    };
  }

  /** The first line `compiler --version` prints, if it runs */
  versionOf(compiler: string): string | undefined {
    const lines = this.answer(["version", compiler], compiler, () => {
      const line = ToolchainDetector.versionOf(compiler);
      return line === undefined ? null : [line];
    });
    return lines?.[0];
  }

  /** The directories `toolchain` searches by default, in order; the caller's own copy */
  defaultIncludePaths(toolchain: IToolchain): string[] {
    const directories = this.answer(
      ["include paths", toolchain.cc, ...(toolchain.flags ?? [])],
      toolchain.cc,
      () => {
        const found = ToolchainDetector.getDefaultIncludePaths(toolchain);
        return found.length > 0 ? found : null;
      },
    );
    return [...(directories ?? [])];
  }

  /** What `IAnsweringToolchain.openedPathFlags` answers for `toolchain` */
  openedPathFlags(
    toolchain: IToolchain,
    directory: string | null,
  ): readonly string[] | null {
    return this.answer(
      ["opened paths", toolchain.cpp],
      toolchain.cpp,
      () => ToolchainDetector.openedPathFlags(toolchain, directory),
      directory,
    );
  }

  /** What `ask` answers the first call, given to each call after it */
  private static once<T>(ask: () => T): () => T {
    const answer = ToolchainProbes.oncePerDirectory(ask);
    return () => answer(null);
  }

  /** What `ask` answers the first call for a directory, given to each after it */
  private static oncePerDirectory<T>(
    ask: (directory: string | null) => T,
  ): (directory: string | null) => T {
    const first = new Map<string | null, { readonly answer: T }>();
    return (directory) => {
      const known = first.get(directory) ?? { answer: ask(directory) };
      first.set(directory, known);
      return known.answer;
    };
  }

  /**
   * What `ask` answers, or answered before; null is no answer. The compiler
   * runs in `directory`, or in this process's own for null.
   */
  private answer(
    question: readonly string[],
    compiler: string,
    ask: () => readonly string[] | null,
    directory: string | null = null,
  ): readonly string[] | null {
    const key = JSON.stringify([
      question,
      directory ?? process.cwd(),
      process.env,
    ]);
    // Read before asking: a compiler replaced meanwhile no longer matches it
    const files = this.filesOf(compiler);
    const known = this.answers.get(key);
    if (known !== undefined && known.files === files) return known.lines;
    const lines = ask();
    if (files !== null && lines !== null) {
      this.answers.set(key, { files, lines });
    }
    return lines;
  }

  /** The files run for `compiler` as they are now, or null when one cannot be read */
  private filesOf(compiler: string): string | null {
    try {
      return JSON.stringify(
        CompilerIdentity.filesRun(compiler, process.env, this.fs).map(
          (file) => [file, this.fs.stat(file)],
        ),
      );
    } catch {
      return null;
    }
  }
}

export default ToolchainProbes;
