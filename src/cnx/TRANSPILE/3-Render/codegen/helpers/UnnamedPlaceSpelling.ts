import AnonymousStructName from "../../../../utils/AnonymousStructName";
import invariant from "../../../../utils/invariant";
import type TranspileState from "../../../TranspileState";
import type IPlannedUnnamedPlace from "../../../2-Plan/types/IPlannedUnnamedPlace";
import type IUnnamedPlaceHolder from "../../../2-Plan/types/IUnnamedPlaceHolder";
import type TExpression from "../../../../types/syntax/TExpression";

/** What reaches a place of an unnamed type once: the lines before it, and the place */
interface IReachedOnce {
  readonly lines: readonly string[];
  readonly target: string;
}

/**
 * A value of a type C cannot spell (#2602), written as 2.2 planned it. Every C
 * spelling of a struct type with no name -- a compound literal's cast, a
 * temporary, a pointer -- declares a new type, and C makes no two of them
 * compatible, so C writes the value as a member of its holder, whose type it
 * names. C++'s `decltype` names the type from the place itself, without
 * evaluating it; an element would read as a reference, so it names the last
 * member and an array of the type is taken apart again. The type is named by
 * a typedef declared before the statement, one for all of its values:
 * cppcheck cannot parse `decltype(...){ ... }` as a ternary's operand or
 * under a subscript (internalAstError), and only the type is moved, so a
 * ternary's arms are still evaluated only when taken.
 *
 * Every C designator nests in braces: GCC before 11 warns that a path such as
 * `.items[0].pairs` leaves the rest of `items[0]` out
 * (-Wmissing-field-initializers), and an element is designated `[0] =`, so
 * the array is not partially initialized (MISRA C:2012 Rule 9.3).
 */
class UnnamedPlaceSpelling {
  /**
   * `cType`, which a cast, a temporary or a pointer is about to spell: never
   * a type with no name, which 2.2 plans to be spelled from its place
   */
  static named(cType: string): string {
    invariant(
      AnonymousStructName.of(cType) === null,
      `a struct type with no name is spelled only from its place (#2602): ${cType}`,
    );
    return cType;
  }

  /** The comment above a statement that writes such a value */
  static commentFor(cppMode: boolean): string {
    return cppMode
      ? "/* ADR-014 / Issue #2602: the member's struct type has no name, so the value's type is named by decltype from the member it is written to. */"
      : "/* ADR-014 / Issue #2602: the member's struct type has no name, and every C spelling of one declares a new type that is not compatible with it, so the value is written as a member of the enclosing struct. */";
  }

  /**
   * A struct value for the place: `((Box){ .items = { [0] = value } }).items[0]`
   * in C, `cnx_tmp0{ { value } }[0]` after `typedef decltype(box.items)
   * cnx_tmp0;` in C++, where `declared` is the target through its last member
   */
  static value(
    place: IPlannedUnnamedPlace,
    value: string,
    declared: string,
    state: TranspileState,
  ): string {
    if (state.cppMode) {
      return `${UnnamedPlaceSpelling.declaredType(declared, state)}${UnnamedPlaceSpelling.nested(value, place.elementSteps)}${"[0]".repeat(place.elementSteps)}`;
    }
    const holder = UnnamedPlaceSpelling.requireHolder(place.holder);
    return `((${holder.cType})${UnnamedPlaceSpelling.designated(holder, value)})${UnnamedPlaceSpelling.path(holder)}`;
  }

  /**
   * The typedef naming `declared`'s type, declared before the statement: the
   * one a value before it in the statement declared, or a new one
   */
  private static declaredType(declared: string, state: TranspileState): string {
    const opening = `typedef decltype(${declared}) `;
    const pending = state.pendingTempDeclarations.find((declaration) =>
      declaration.startsWith(opening),
    );
    if (pending !== undefined) {
      return pending.slice(opening.length, -";".length);
    }
    const name = state.getNextTempVarName();
    state.pendingTempDeclarations.push(`${opening}${name};`);
    return name;
  }

  /** A temporary holding `list`, and what reads it as the place's array */
  static temporary(
    place: IPlannedUnnamedPlace,
    list: string,
    declared: string,
    state: TranspileState,
  ): { readonly name: string; readonly declaration: string } {
    const name = state.getNextTempVarName();
    if (state.cppMode) {
      return {
        name: name + "[0]".repeat(place.elementSteps),
        declaration: `const decltype(${declared}) ${name} = ${UnnamedPlaceSpelling.nested(list, place.elementSteps)};`,
      };
    }
    const holder = UnnamedPlaceSpelling.requireHolder(place.holder);
    return {
      name: name + UnnamedPlaceSpelling.path(holder),
      declaration: `const ${holder.cType} ${name} = ${UnnamedPlaceSpelling.designated(holder, list)};`,
    };
  }

  /**
   * A target reached once, through a pointer: in C++ one of the type `auto`
   * deduces from it, and in C one to its holder, each index below the holder
   * that has a side effect read into a temporary first
   */
  static reachedOnce(
    place: IPlannedUnnamedPlace,
    reach: {
      readonly target: string;
      readonly prefix: (ops: number) => string;
      readonly index: (index: TExpression) => string;
      readonly volatileTarget: boolean;
    },
    state: TranspileState,
  ): IReachedOnce {
    const pointer = state.getNextTempVarName();
    if (state.cppMode) {
      return {
        lines: [`auto *const ${pointer} = &${reach.target};`],
        target: `(*${pointer})`,
      };
    }
    const holder = UnnamedPlaceSpelling.requireHolder(place.holder);
    const lines: string[] = [];
    const path = holder.path.map((step) => {
      if (step.kind === "member") return `.${step.name}`;
      const index = reach.index(step.index);
      if (step.onceCType === null) return `[${index}]`;
      const once = state.getNextTempVarName();
      lines.push(`const ${step.onceCType} ${once} = ${index};`);
      return `[${once}]`;
    });
    const qualifier = reach.volatileTarget ? "volatile " : "";
    lines.push(
      `${qualifier}${holder.cType} *const ${pointer} = &${reach.prefix(holder.ops)};`,
    );
    return { lines, target: `(*${pointer})${path.join("")}` };
  }

  /** `value` as the place's member of a holder's initializer */
  private static designated(
    holder: IUnnamedPlaceHolder,
    value: string,
  ): string {
    return holder.path.reduceRight(
      (inner, step) =>
        step.kind === "member"
          ? `{ .${step.name} = ${inner} }`
          : `{ [0] = ${inner} }`,
      value,
    );
  }

  /** The path from the holder, each element its first: `.items[0].pairs` */
  private static path(holder: IUnnamedPlaceHolder): string {
    return holder.path
      .map((step) => (step.kind === "member" ? `.${step.name}` : "[0]"))
      .join("");
  }

  /** `value` as the first element `steps` arrays deep */
  private static nested(value: string, steps: number): string {
    return "{ ".repeat(steps) + value + " }".repeat(steps);
  }

  private static requireHolder(
    holder: IUnnamedPlaceHolder | null,
  ): IUnnamedPlaceHolder {
    invariant(
      holder !== null,
      "2.2 found a holder C names for every unnamed place C writes",
    );
    return holder;
  }
}

export default UnnamedPlaceSpelling;
