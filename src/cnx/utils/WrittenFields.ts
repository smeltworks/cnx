import type IWrittenField from "../types/IWrittenField";
import type TExpression from "../types/syntax/TExpression";

/**
 * ADR-044 (#2602): which fields a value written whole writes. A struct
 * initializer writes the fields it lists and leaves the rest out, which
 * leaves a bounded one undefined; an array initializer writes, in every
 * element, the fields each of its elements writes; any other value writes
 * every field. Recorded by 1.3 on a variable and on a local, so a file that
 * includes a global reads the same answer as the file declaring it.
 */
class WrittenFields {
  /** The fields `value` lists, or null where it writes every field */
  static of(value: TExpression | null): readonly IWrittenField[] | null {
    if (value?.kind === "structInitializer") {
      return value.fields.map((field) => ({
        name: field.name,
        fields: WrittenFields.of(field.value),
      }));
    }
    if (value?.kind === "arrayInitializer") {
      const elements = value.fill === null ? value.elements : [value.fill];
      return elements
        .map((element) => WrittenFields.of(element))
        .reduce(WrittenFields.common, null);
    }
    return null;
  }

  /**
   * Whether a write of a value listing `fields` (null: a value written
   * whole) leaves the part at `path` out; `""` is the place itself, and an
   * array's elements are not told apart in a path
   */
  static leavesOut(
    fields: readonly IWrittenField[] | null,
    path: string,
  ): boolean {
    if (fields === null || path === "") return false;
    const [head, ...rest] = path.split(".");
    const field = fields.find((written) => written.name === head);
    if (field === undefined) return true;
    return (
      rest.length > 0 && WrittenFields.leavesOut(field.fields, rest.join("."))
    );
  }

  /** What two elements both write; null writes every field */
  private static common(
    first: readonly IWrittenField[] | null,
    second: readonly IWrittenField[] | null,
  ): readonly IWrittenField[] | null {
    if (first === null) return second;
    if (second === null) return first;
    return first.flatMap((field) => {
      const other = second.find((written) => written.name === field.name);
      return other === undefined
        ? []
        : [
            {
              name: field.name,
              fields: WrittenFields.common(field.fields, other.fields),
            },
          ];
    });
  }
}

export default WrittenFields;
