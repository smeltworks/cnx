import type IWrittenField from "../types/IWrittenField";
import type TExpression from "../types/syntax/TExpression";

/**
 * ADR-044 (#2602): which fields a value written whole writes. A struct
 * initializer writes the fields it lists and leaves the rest out, which
 * leaves a bounded one undefined; any other value writes every field.
 * Recorded by 1.3 on a variable, so a file that includes it reads the same
 * answer the declaring file computes from its syntax.
 */
class WrittenFields {
  /** The fields `value` lists, or null where it is not a struct initializer */
  static of(value: TExpression | null): readonly IWrittenField[] | null {
    if (value?.kind !== "structInitializer") return null;
    return value.fields.map((field) => ({
      name: field.name,
      fields: WrittenFields.of(field.value),
    }));
  }

  /**
   * Whether a write of a value listing `fields` (null: a value written
   * whole) leaves the part at `path` out; `""` is the place itself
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
}

export default WrittenFields;
