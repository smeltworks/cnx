/**
 * The spelling of a struct's ADR-029 default (see `StructDefault`) as a brace
 * initializer -- used at every declaration with no initializer and as the body
 * of the generated `<Struct>_init()`, so the two cannot disagree (#1283).
 *
 * The brace is a constant expression in both languages, which is what a
 * file-scope or `static` declaration needs: C forbids a function call there,
 * so `Ticker t = Ticker_init();` is not an option at file scope.
 *
 * - C names only the fields whose default is not zero, by designator
 *   (`{ .handler = onTick }`); C99 6.7.8p21 zero-fills the rest. Naming a
 *   zero field would bring back #1568's `.data = 0` / `.ticks = {0}` shapes.
 * - C++14 has no designated initializers, so every field is spelled in
 *   declaration order and a zero field is `{}` (value-initialization, valid
 *   for any member type). Leaving a trailing field out instead is
 *   `-Wmissing-field-initializers` (#1557).
 *
 * MISRA C:2012 Rule 9.3 (no partially initialized array): an array whose
 * elements have a default lists every element.
 */
import invariant from "../../../../utils/invariant";
import StructDefault from "../../../../utils/StructDefault";
import type IStructFieldDefault from "../../../../types/IStructFieldDefault";
import type IStructDefaultRenderContext from "../types/IStructDefaultRenderContext";

class StructDefaultInitializer {
  /**
   * The brace for a value of `structName` -- repeated over `counts`, the
   * element count of each dimension, when the declaration is an array -- or null when its default is all zero and
   * the caller's aggregate zero is already correct.
   */
  static render(
    structName: string,
    isCallback: boolean,
    counts: readonly (number | null)[],
    ctx: IStructDefaultRenderContext,
  ): string | null {
    // #1971: an enum array lists its zero enumerator in every element; a
    // scalar enum's zero is the declaration's own (ADR-017).
    // The declaration's own default: the decision E0381 and E0359 read too
    const value = StructDefault.defaultOf(structName, isCallback, ctx);
    switch (value?.kind) {
      // ADR-029: a callback variable, or every element of an array of one,
      // holds the function its type was defined from (never null)
      case "callback":
        return counts.length === 0
          ? value.functionName
          : StructDefaultInitializer.repeat(
              value.functionName,
              counts,
              structName,
            );
      case "enum":
        return counts.length === 0
          ? null
          : StructDefaultInitializer.repeat(
              value.enumerator,
              counts,
              structName,
            );
      // ADR-034 (#2583): a bitmap, or each element of an array of one
      case "bitmap":
        return StructDefaultInitializer.repeat(
          value.literal,
          counts,
          structName,
        );
      case "struct":
        return StructDefaultInitializer.repeat(
          StructDefaultInitializer.renderStruct(structName, ctx),
          counts,
          structName,
        );
      default:
        return null;
    }
  }

  private static renderStruct(
    structName: string,
    ctx: IStructDefaultRenderContext,
  ): string {
    const defaults = StructDefaultInitializer.fieldDefaults(structName, ctx);
    const parts: string[] = [];
    for (const fieldName of ctx.structFields.get(structName)!.keys()) {
      const value = defaults.get(fieldName) ?? null;
      if (ctx.cppMode) {
        parts.push(value ?? "{}");
      } else if (value !== null) {
        parts.push(`.${fieldName} = ${value}`);
      }
    }
    return `{ ${parts.join(", ")} }`;
  }

  /**
   * Each field of `structName` whose default is not zero, as its value is
   * written, in declaration order: a declaration's default lists them, and
   * a struct initializer writes each one it leaves out (ADR-029, ADR-017,
   * ADR-044), so the two cannot disagree on what a field holds.
   */
  static fieldDefaults(
    structName: string,
    ctx: IStructDefaultRenderContext,
  ): ReadonlyMap<string, string> {
    const types = ctx.structFields.get(structName);
    const rendered = new Map<string, string>();
    for (const field of StructDefault.fieldsOf(structName, ctx)) {
      const typeName = types?.get(field.fieldName);
      invariant(
        typeName !== undefined,
        `'${field.fieldName}' is a field of '${structName}'`,
      );
      rendered.set(
        field.fieldName,
        StructDefaultInitializer.fieldValue(structName, field, typeName, ctx),
      );
    }
    return rendered;
  }

  /** A field's default, which is not zero */
  private static fieldValue(
    structName: string,
    fieldDefault: IStructFieldDefault,
    typeName: string,
    ctx: IStructDefaultRenderContext,
  ): string {
    const { fieldName, value } = fieldDefault;
    let element: string;
    if (value.kind === "callback") {
      element = value.functionName;
    } else if (value.kind === "enum") {
      element = value.enumerator;
    } else if (value.kind === "bitmap") {
      element = value.literal;
    } else if (value.kind === "bounded") {
      element = ctx.renderFieldStart(structName, fieldName, value.digits);
    } else {
      element = StructDefaultInitializer.renderStruct(value.structName, ctx);
    }
    return StructDefaultInitializer.repeat(
      element,
      ctx.fieldElementCounts(structName, fieldName),
      typeName,
    );
  }

  /**
   * `element` listed in every element of an array of `counts`, nested per
   * dimension; `element` itself for a scalar (MISRA C:2012 Rule 9.3: no
   * array is partly initialized)
   */
  static repeat(
    element: string,
    counts: readonly (number | null)[],
    typeName: string,
  ): string {
    if (counts.length === 0) {
      return element;
    }
    const [size, ...rest] = counts;
    invariant(
      size !== null,
      `2.1 rejects an array of '${typeName}' whose element count cnx cannot read (E0359)`,
    );
    invariant(
      size > 0,
      `2.1 rejects an array of '${typeName}' of ${size} elements (E0913)`,
    );
    const inner = StructDefaultInitializer.repeat(element, rest, typeName);
    return `{ ${new Array<string>(size).fill(inner).join(", ")} }`;
  }
}

export default StructDefaultInitializer;
