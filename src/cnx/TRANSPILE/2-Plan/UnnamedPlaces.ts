import TYPE_MAP from "./types/TYPE_MAP";
import AnonymousStructName from "../../utils/AnonymousStructName";
import AssignmentTarget from "../../utils/AssignmentTarget";
import OperandTyper from "../../utils/OperandTyper";
import invariant from "../../utils/invariant";
import type IPlannedUnnamedPlace from "./types/IPlannedUnnamedPlace";
import type TUnnamedPathStep from "./types/TUnnamedPathStep";
import type IOperandType from "../../types/IOperandType";
import type ITypingContext from "../../types/ITypingContext";
import type IValuePositions from "../../types/IValuePositions";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type TExpression from "../../types/syntax/TExpression";
import type TPostfixOpSyntax from "../../types/syntax/TPostfixOpSyntax";

/**
 * 2.2 Plan -- the places whose type C cannot spell (#2602).
 *
 * A header may declare a member with a struct or union type that has no
 * name: `struct { uint32_t clock_hz; } timings;`. cnx reads its members, so
 * a cnx program writes it as it writes any struct. But every C spelling of a
 * value of that type -- a compound literal's cast, a temporary, a pointer --
 * declares a new unnamed type, and C makes no two of them compatible
 * (C11 6.2.7). The value is written through the nearest enclosing place whose
 * type C names instead: the holder. C++'s `decltype` names the type from the
 * target itself, so it needs no holder.
 */
class UnnamedPlaces {
  /** Each assignment whose target's type C cannot spell, and its holder */
  static plan(
    valuePositions: IValuePositions,
    typing: ITypingContext,
    cTypeOf: (typeName: string) => string,
  ): ReadonlyMap<IAssignmentSyntax, IPlannedUnnamedPlace> {
    const planned = new Map<IAssignmentSyntax, IPlannedUnnamedPlace>();
    for (const at of valuePositions.sites.values()) {
      if (at.site.kind !== "assignment") continue;
      const assignment = at.site.assignment;
      if (planned.has(assignment) || !UnnamedPlaces.isUnnamed(at.destination)) {
        continue;
      }
      planned.set(
        assignment,
        UnnamedPlaces.placeOf(assignment.target, typing, cTypeOf),
      );
    }
    return planned;
  }

  /**
   * The place a struct initializer of a type C cannot spell is the value
   * of: its assignment's. 2.1 types such an initializer only where an
   * assignment target, a declaration, a field or an element gives it its
   * type, and only the first is written apart from any braces enclosing it.
   */
  static assignedBy(
    initializer: TExpression,
    valuePositions: IValuePositions,
    places: ReadonlyMap<IAssignmentSyntax, IPlannedUnnamedPlace>,
  ): IPlannedUnnamedPlace {
    const site = valuePositions.sites.get(initializer)?.site;
    invariant(
      site?.kind === "assignment",
      `a struct initializer of a type C cannot spell, on line ${initializer.span.line}, is an assignment's value`,
    );
    const place = places.get(site.assignment);
    invariant(
      place !== undefined,
      `2.2 planned the place assigned on line ${initializer.span.line}`,
    );
    return place;
  }

  private static isUnnamed(destination: IOperandType | null): boolean {
    const typeName = destination?.typeName ?? null;
    // An array's dimensions are its own, not its element type's spelling
    return typeName !== null && AnonymousStructName.is(typeName);
  }

  private static placeOf(
    target: TExpression,
    typing: ITypingContext,
    cTypeOf: (typeName: string) => string,
  ): IPlannedUnnamedPlace {
    const ops = AssignmentTarget.parts(target).ops;
    const steps = OperandTyper.chainOf(target, typing).steps;
    invariant(
      steps.length === ops.length,
      `a target's chain types each of its operations: '${target.written}'`,
    );
    const lastMember = UnnamedPlaces.lastIndexOf(
      ops,
      (op) => op.kind === "member",
    );
    // The last step entered from a place whose type C names
    const at = UnnamedPlaces.lastIndexOf(steps, (step) =>
      UnnamedPlaces.isNamedStruct(step.before),
    );
    const before = at === -1 ? null : steps[at].before;
    return {
      holder:
        before?.typeName == null
          ? null
          : {
              cType: cTypeOf(before.typeName),
              ops: at,
              path: ops.slice(at).map((op) => UnnamedPlaces.stepOf(op, typing)),
            },
      target,
      declaredOps: lastMember + 1,
      elementSteps: ops.length - lastMember - 1,
    };
  }

  private static lastIndexOf<T>(
    items: readonly T[],
    matches: (item: T) => boolean,
  ): number {
    for (let at = items.length - 1; at >= 0; at--) {
      if (matches(items[at])) return at;
    }
    return -1;
  }

  /** A single struct or union whose type has a name */
  private static isNamedStruct(type: IOperandType | null): boolean {
    return (
      type?.typeName != null &&
      type.dimensions.length === 0 &&
      !AnonymousStructName.is(type.typeName)
    );
  }

  private static stepOf(
    op: TPostfixOpSyntax,
    typing: ITypingContext,
  ): TUnnamedPathStep {
    if (op.kind === "member") return { kind: "member", name: op.name };
    invariant(
      op.kind === "subscript",
      "a place of an unnamed type is reached by members and elements",
    );
    const once =
      OperandTyper.hasSideEffect(op.start, typing) ||
      OperandTyper.hasSideEffect(op.length, typing);
    const index = OperandTyper.typeOf(op.start, typing);
    const onceCType = once
      ? (index?.cType ??
        (index?.typeName == null ? null : TYPE_MAP[index.typeName]) ??
        null)
      : null;
    invariant(
      !once || onceCType !== null,
      `2.1 typed the index on line ${op.start.span.line} it reads once`,
    );
    return { kind: "element", index: op.start, onceCType };
  }
}

export default UnnamedPlaces;
