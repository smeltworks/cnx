import OverflowHelper from "./OverflowHelper";
import ClampTypes from "./ClampTypes";
import PrivateConstSpelling from "./PrivateConstSpelling";
import BindingSite from "../../utils/BindingSite";
import CompositeType from "../../utils/CompositeType";
import Evaluated from "../../utils/Evaluated";
import ExpressionShape from "../../utils/ExpressionShape";
import OperandTyper from "../../utils/OperandTyper";
import OverflowBehaviorUtils from "../../utils/OverflowBehaviorUtils";
import OverflowBounds from "../../utils/OverflowBounds";
import invariant from "../../utils/invariant";
import type IConstSpelling from "./types/IConstSpelling";
import type IPlannedBoundsNarrowing from "./types/IPlannedBoundsNarrowing";
import type IOperandType from "../../types/IOperandType";
import type IOverflowBounds from "../../types/IOverflowBounds";
import type IPlannedOverflowHelper from "../../types/IPlannedOverflowHelper";
import type IProgram from "../../types/IProgram";
import type ISourceSite from "../../types/ISourceSite";
import type ITypingContext from "../../types/ITypingContext";
import type TOverflowBehavior from "../../types/TOverflowBehavior";
import type TExpression from "../../types/syntax/TExpression";

import type IPlannedLinkReduction from "./types/IPlannedLinkReduction";
import type IEvaluation from "../../types/IEvaluation";
import OverflowOperation from "../../utils/OverflowOperation";
import CompoundOperator from "../../utils/CompoundOperator";
import DeclarationParts from "../../utils/DeclarationParts";
import ExpressionNodes from "../../utils/ExpressionNodes";
import type IPlannedStores from "./types/IPlannedStores";
import TTypeUtils from "../../utils/TTypeUtils";
import emittedLocalName from "../../utils/emittedLocalName";
import type ILocalDeclaration from "../../types/ILocalDeclaration";
import type TMemberDeclaration from "../../types/syntax/TMemberDeclaration";
import type IParameterSyntax from "../../types/syntax/IParameterSyntax";
import type IPlannedEntryNarrowing from "./types/IPlannedEntryNarrowing";

type TFunctionMember = Extract<TMemberDeclaration, { kind: "function" }>;
/**
 * ADR-044 (#2602): "Every store into a bounded place is narrowed into
 * `low..high`." 2.2 decides which stored values a helper narrows, from what
 * 2.1 settled: the values its walk recorded as stored, each one's
 * destination, and each operation's bounds.
 */
class BoundsNarrowing {
  /**
   * Each written value a store writes into a bounded place that 2.1 found
   * known only at run time, with the helper that narrows it. A value fixed
   * at compile time lies inside the bounds or is E0868, so it is written as
   * it is: a call is no constant C takes in a static initializer. A value
   * whose own bounds lie inside the place's needs nothing either: a place
   * cnx alone writes is inside its bounds already, and an operation over it
   * was reduced into them. `use` records each helper.
   *
   * A whole array copied from another array, a call's result or a
   * conditional of arrays, is narrowed element by element as it is copied,
   * so it is planned apart (`arrays`). A list's elements are stores of their
   * own, which 2.1 recorded, so the list is not narrowed again.
   */
  static ofStores(
    written: ReadonlySet<TExpression>,
    typing: ITypingContext,
    use: (helper: IPlannedOverflowHelper) => void,
  ): IPlannedStores {
    const values = new Map<TExpression, IPlannedBoundsNarrowing>();
    const arrays = new Map<TExpression, IPlannedBoundsNarrowing>();
    for (const [value, store] of Evaluated.boundedStores(typing)) {
      if (!written.has(value) || store.folded.kind === "value") continue;
      // A list's elements are stores of their own; another array, or the
      // string a `u8` array is given, is narrowed element by element
      if (value.kind === "arrayInitializer") continue;
      const valueType = OperandTyper.typeOf(value, typing);
      const array =
        ExpressionShape.isStringLiteral(value) ||
        (valueType !== null && valueType.dimensions.length > 0);
      const narrowing = BoundsNarrowing.ofStore(
        store.destination,
        value,
        valueType,
        typing,
      );
      if (narrowing === null) continue;
      use(narrowing.helper);
      (array ? arrays : values).set(value, narrowing);
    }
    return { values, arrays };
  }

  /**
   * The helper `value` is narrowed through as it lands in `destination`, an
   * array's elements one by one, or null where its own bounds lie inside the
   * destination's
   */
  private static ofStore(
    destination: IOperandType,
    value: TExpression,
    valueType: IOperandType | null,
    typing: ITypingContext,
  ): IPlannedBoundsNarrowing | null {
    const bounds = destination.overflowBounds;
    invariant(bounds !== null, "2.1 records only a store into a bounded place");
    const own = BoundsNarrowing.trustedBoundsOf(value, valueType, typing);
    if (own !== null && OverflowBounds.within(own, bounds)) return null;
    return BoundsNarrowing.intoPlace(destination, bounds, typing);
  }

  /**
   * ADR-044 (#2602): a write of part of a bounded place stores into the
   * place, so what it stores is narrowed into the place's bounds, by its
   * modifier; null where `place` has none. `place` is what the write's last
   * subscript indexes: an integer whose bits a bit range writes, which the
   * write stores whole again, or an array whose elements a slice writes.
   */
  static ofPartialWrite(
    place: IOperandType | null,
    typing: ITypingContext,
  ): IPlannedBoundsNarrowing | null {
    const bounds = place?.overflowBounds ?? null;
    if (place === null || bounds === null) return null;
    return BoundsNarrowing.intoPlace(place, bounds, typing);
  }

  /** The narrowing into `place`'s own bounds, by its own modifier */
  private static intoPlace(
    place: IOperandType,
    bounds: IOverflowBounds,
    typing: ITypingContext,
  ): IPlannedBoundsNarrowing {
    return BoundsNarrowing.of(
      OverflowBehaviorUtils.fromModifier(place.overflow),
      bounds,
      BoundsNarrowing.integerOf(place),
      typing.program,
      BoundsNarrowing.declarationOf(place, typing),
    );
  }

  /**
   * ADR-044 (#2602): each bounded parameter passed by value that its
   * function's body reads, narrowed on entry into its bounds whoever calls
   * it. 1.4 named the local the body reads (`narrowedName`); one the body
   * never reads is not narrowed, so no local goes unused.
   */
  static onEntry(
    functions: ReadonlyArray<TFunctionMember>,
    typing: ITypingContext,
    use: (helper: IPlannedOverflowHelper) => void,
  ): ReadonlyMap<IParameterSyntax, IPlannedEntryNarrowing> {
    const entries = new Map<IParameterSyntax, IPlannedEntryNarrowing>();
    for (const fn of functions) {
      const reads = BoundsNarrowing.declarationsRead(fn, typing);
      for (const parameter of fn.parameters ?? []) {
        const binding = typing.program.declarationOf(
          typing.sourceFile,
          parameter.name,
          parameter.nameSpan,
        );
        if (binding?.kind !== "local") continue;
        const declaration = binding.declaration;
        if (declaration.narrowedName === null || !reads.has(declaration)) {
          continue;
        }
        const narrowing = BoundsNarrowing.ofParameter(declaration, typing);
        use(narrowing.helper);
        entries.set(parameter, {
          parameterCName: emittedLocalName(declaration),
          narrowedName: declaration.narrowedName,
          narrowing,
        });
      }
    }
    return entries;
  }

  /** Every local declaration a name in `fn`'s body binds to */
  private static declarationsRead(
    fn: TFunctionMember,
    typing: ITypingContext,
  ): ReadonlySet<ILocalDeclaration> {
    const read = new Set<ILocalDeclaration>();
    for (const node of DeclarationParts.of(fn, new Set(), "written").flatMap(
      ExpressionNodes.of,
    )) {
      if (node.kind !== "identifier") continue;
      const binding = typing.program.bindValue(
        typing.sourceFile,
        null,
        node.name,
        node.span,
      );
      if (binding?.kind === "local") read.add(binding.declaration);
    }
    return read;
  }

  private static ofParameter(
    parameter: ILocalDeclaration,
    typing: ITypingContext,
  ): IPlannedBoundsNarrowing {
    invariant(
      parameter.overflowBounds !== null,
      "1.4 narrows only a bounded parameter on entry",
    );
    invariant(
      TTypeUtils.isPrimitive(parameter.type),
      "a bounded parameter holds an integer (E0955)",
    );
    return BoundsNarrowing.of(
      parameter.overflowBehavior,
      parameter.overflowBounds,
      parameter.type.primitive,
      typing.program,
      BindingSite.ofSpan(parameter.extent, typing),
    );
  }

  private static integerOf(place: IOperandType): string {
    const cnxType = CompositeType.integerNameOf(place);
    invariant(cnxType !== null, "a bounded place holds an integer (E0955)");
    return cnxType;
  }

  private static declarationOf(
    place: IOperandType,
    typing: ITypingContext,
  ): ISourceSite | "its-position" {
    return BindingSite.of(place.binding, typing) ?? "its-position";
  }

  /**
   * The narrowing into `bounds` at `cnxType`: the helper, and each bound
   * spelled as a value of that type. A bound at a signed type's minimum is
   * its `<stdint.h>` macro, since `-128` is a negated `int` and C has no
   * literal for `INT64_MIN` (MISRA C:2012 Rule 10.3).
   */
  static of(
    behavior: TOverflowBehavior,
    bounds: IOverflowBounds,
    cnxType: string,
    program: IProgram,
    declaredAt: ISourceSite | "its-position",
  ): IPlannedBoundsNarrowing {
    return BoundsNarrowing.through(
      OverflowHelper.ofBounds(behavior, cnxType),
      bounds,
      program,
      declaredAt,
    );
  }

  /**
   * ADR-044 (#2602): each link of an operation of `cnxType` that 2.1 found
   * reducing into `bounds`, its operands' (`Evaluated.operation`). Every
   * operator of such an operation is arithmetic, so each has a helper.
   */
  static ofLinks(
    operators: readonly string[],
    behavior: TOverflowBehavior,
    bounds: IOverflowBounds,
    cnxType: string,
    program: IProgram,
    declaredAt: ISourceSite | "its-position",
  ): IPlannedLinkReduction[] {
    return operators.map((operator) => {
      if (behavior === "clamp") {
        return {
          narrowing: BoundsNarrowing.of(
            "clamp",
            bounds,
            cnxType,
            program,
            declaredAt,
          ),
          ofOperands: false,
        };
      }
      const operation = OverflowOperation.boundedOf(operator);
      invariant(
        operation !== undefined,
        `2.1 reduces only arithmetic into bounds, not ${operator}`,
      );
      return {
        narrowing: BoundsNarrowing.through(
          OverflowHelper.ofBoundedOperation(operation, cnxType),
          bounds,
          program,
          declaredAt,
        ),
        ofOperands: true,
      };
    });
  }

  /**
   * ADR-044 (#2602): how a compound write into a bounded place, `x op<- v`,
   * keeps it inside its bounds; null when the place has none. `x op<- v` is
   * `x <- x op v` (ADR-044), so its one link reduces as a chain's does where
   * its operands share bounds (`evaluated`, 2.1's `Evaluated.compound`),
   * which are the target's; otherwise the link saturates or wraps as a mix
   * does and the store narrows it into the target's bounds.
   */
  static ofCompound(
    written: IOperandType | null,
    evaluated: IEvaluation,
    assignmentOperator: string,
    typing: ITypingContext,
  ): IPlannedLinkReduction | null {
    const bounds = written?.overflowBounds ?? null;
    if (written === null || bounds === null) return null;
    const own = evaluated.overflowBounds;
    if (own === null) {
      return {
        narrowing: BoundsNarrowing.intoPlace(written, bounds, typing),
        ofOperands: false,
      };
    }
    const operator = CompoundOperator.binaryOf(assignmentOperator);
    invariant(
      operator !== null &&
        evaluated.overflow !== null &&
        OverflowBounds.within(own, bounds),
      "a compound's operands share bounds only when they are its target's",
    );
    return BoundsNarrowing.ofLinks(
      [operator],
      evaluated.overflow,
      own,
      BoundsNarrowing.integerOf(written),
      typing.program,
      BoundsNarrowing.declarationOf(written, typing),
    )[0];
  }

  /**
   * ADR-044 (#2602): how a `safe_div`/`safe_mod` call of `cnxType` keeps
   * its output inside its bounds. The call is `out <- n / d` when `d` is not
   * zero (ADR-051), so its quotient reduces into the numerator's and
   * divisor's shared bounds as a `/` link does (`evaluated`, 2.1's
   * `Evaluated.division`), and the store narrows it into the output's bounds
   * unless the reduction keeps it inside them. The default is a store of its
   * own, which `ofStores` plans.
   */
  static ofSafeDivision(
    evaluated: IEvaluation,
    operator: "/" | "%",
    operands: readonly TExpression[],
    cnxType: string,
    typing: ITypingContext,
  ): {
    reduction: IPlannedLinkReduction | null;
    narrowing: IPlannedBoundsNarrowing | null;
  } {
    const own = evaluated.overflowBounds;
    const reduction =
      own === null || evaluated.overflow === null
        ? null
        : BoundsNarrowing.ofLinks(
            [operator],
            evaluated.overflow,
            own,
            cnxType,
            typing.program,
            BindingSite.ofOperands(operands, typing) ?? "its-position",
          )[0];
    const output = evaluated.type;
    const bounds = output?.overflowBounds ?? null;
    const narrowing =
      output === null ||
      bounds === null ||
      (own !== null && OverflowBounds.within(own, bounds))
        ? null
        : BoundsNarrowing.intoPlace(output, bounds, typing);
    return { reduction, narrowing };
  }

  /** `bounds` spelled for `helper`, at its type */
  private static through(
    helper: IPlannedOverflowHelper,
    bounds: IOverflowBounds,
    program: IProgram,
    declaredAt: ISourceSite | "its-position",
  ): IPlannedBoundsNarrowing {
    const cnxType = helper.cnxType;
    const range = OverflowBounds.range(bounds);
    invariant(
      range.low >= BoundsNarrowing.minimumOf(cnxType) &&
        range.high <= BoundsNarrowing.maximumOf(cnxType),
      `bounds ${range.low} to ${range.high} lie inside ${cnxType}`,
    );
    return {
      helper,
      low: BoundsNarrowing.spelled(range.low, cnxType, program),
      high: BoundsNarrowing.spelled(range.high, cnxType, program),
      declaredAt,
    };
  }

  /**
   * ADR-044 (#2602): where `place`, a bounded place written without an
   * initializer, starts, spelled at its integer type; null where its bounds
   * hold 0, which its zero already is (`OverflowBounds.start`)
   */
  static startOf(
    place: IOperandType,
    program: IProgram,
  ): IConstSpelling | null {
    const bounds = place.overflowBounds;
    if (bounds === null) return null;
    const start = OverflowBounds.start(bounds);
    if (start === null) return null;
    return BoundsNarrowing.spelled(
      start,
      BoundsNarrowing.integerOf(place),
      program,
    );
  }

  /**
   * A bound, or a bounded place's start, as a value of `cnxType`. A signed
   * type's minimum is its `<stdint.h>` macro, since `-128` is a negated
   * `int` and C has no literal for `INT64_MIN` (MISRA C:2012 Rule 10.3).
   */
  static spelled(
    value: bigint,
    cnxType: string,
    program: IProgram,
  ): IConstSpelling {
    const types = ClampTypes.of(cnxType);
    if (!types.isUnsigned && value === BoundsNarrowing.minimumOf(cnxType)) {
      return {
        text: types.minValue,
        typeName: cnxType,
        verbatim: true,
        casts: [],
      };
    }
    const spelling = PrivateConstSpelling.ofValue(
      program,
      { kind: "value", digits: value.toString(), typeName: cnxType },
      cnxType,
    );
    invariant(spelling !== null, "an integer bound has a literal");
    return spelling;
  }

  /** An integer type's minimum */
  private static minimumOf(cnxType: string): bigint {
    if (BoundsNarrowing.isUnsigned(cnxType)) return 0n;
    return -(2n ** (BoundsNarrowing.bitsOf(cnxType) - 1n));
  }

  /** An integer type's maximum */
  private static maximumOf(cnxType: string): bigint {
    const bits = BoundsNarrowing.bitsOf(cnxType);
    return 2n ** (BoundsNarrowing.isUnsigned(cnxType) ? bits : bits - 1n) - 1n;
  }

  private static isUnsigned(cnxType: string): boolean {
    return ClampTypes.of(cnxType).isUnsigned;
  }

  private static bitsOf(cnxType: string): bigint {
    return BigInt(cnxType.slice(1));
  }

  /**
   * The bounds a stored value already lies inside, by what produced it: a
   * read of a place every cnx store narrows, a call whose `return`
   * narrowed, or an operation 2.1 found reducing into its operands' bounds,
   * which `FilePlanner.overflowChain` reduces at every link. A read C can
   * write is narrowed where it is read (ADR-044, "A read of a bounded place
   * is always inside its bounds"). A parameter is narrowed where it is
   * stored until it is narrowed on entry.
   */
  private static trustedBoundsOf(
    value: TExpression,
    valueType: IOperandType | null,
    typing: ITypingContext,
  ): IOverflowBounds | null {
    let operation = value;
    while (operation.kind === "parenthesized") operation = operation.expression;
    if (operation.kind === "binary") {
      return Evaluated.operation(operation, typing).overflowBounds;
    }
    if (operation.kind === "cast") {
      // A cast that names bounds narrows its value into them; one that names
      // no modifier passes its operand's value, and bounds, on
      if (operation.overflowBounds !== null) {
        return valueType?.overflowBounds ?? null;
      }
      if (operation.overflow !== null) return null;
      return BoundsNarrowing.trustedBoundsOf(
        operation.operand,
        OperandTyper.typeOf(operation.operand, typing),
        typing,
      );
    }
    if (valueType === null) return null;
    if (valueType.form.kind === "call") return valueType.overflowBounds;
    if (valueType.form.kind !== "declared") return null;
    const binding = valueType.binding;
    // A parameter is inside its bounds only once its entry narrowed it
    if (
      binding?.kind === "local" &&
      binding.declaration.kind === "parameter" &&
      binding.declaration.narrowedName === null
    ) {
      return null;
    }
    return valueType.overflowBounds;
  }
}

export default BoundsNarrowing;
