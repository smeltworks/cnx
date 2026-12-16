import type ICompileCommandsEntry from "./types/ICompileCommandsEntry";

/**
 * ADR-010: whether a compile database's entry is one, as clang's
 * specification writes one: an object with the `file` it compiles, a
 * `directory` if it has one, and the command, as `command` or as
 * `arguments`, that compiles it. An entry with no file or no command says
 * nothing of a file the build compiles, so the database is not used.
 */
class CompileCommandsShape {
  /** `value`, the entry at `at`, as an entry, or what is wrong with it */
  static entryOf(
    value: unknown,
    at: { readonly line: number; readonly column: number },
  ): ICompileCommandsEntry | string {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      return "is not an object";
    }
    const file = "file" in value ? value.file : undefined;
    if (typeof file !== "string" || file === "") return "has no 'file'";
    const directory = "directory" in value ? value.directory : undefined;
    if (directory !== undefined && typeof directory !== "string") {
      return "has a 'directory' that is not a string";
    }
    const command = CompileCommandsShape.commandOf(value);
    if (typeof command === "string") return command;
    return { file, directory, ...command, line: at.line, column: at.column };
  }

  /** The entry's command, as it writes it, or what is wrong with it */
  private static commandOf(
    value: object,
  ): { command: string } | { arguments: readonly string[] } | string {
    const written = "arguments" in value ? value.arguments : undefined;
    if (written !== undefined) {
      if (!CompileCommandsShape.isWords(written)) {
        return "has 'arguments' that are not a list of strings";
      }
      if (written.length > 0 && written[0] !== "") {
        return { arguments: written };
      }
    }
    const command = "command" in value ? value.command : undefined;
    if (command !== undefined && typeof command !== "string") {
      return "has a 'command' that is not a string";
    }
    if (command === undefined || command.trim() === "") {
      return "has no 'command' or 'arguments' naming its compiler";
    }
    return { command };
  }

  private static isWords(value: unknown): value is readonly string[] {
    return (
      Array.isArray(value) && value.every((word) => typeof word === "string")
    );
  }
}

export default CompileCommandsShape;
