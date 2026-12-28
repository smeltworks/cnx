/**
 * The function or enum member a written name is, cnx's or a header's. C gives
 * neither a place to write, so one answer serves an assignment's target
 * (E0981) and a `mut` parameter's argument (E0915).
 *
 * What the name binds to decides, never its spelling: a variable that shares
 * its name with a function is the variable (ADR-057).
 */

import BindingSite from "../../../utils/BindingSite";
import ForeignTypeFacts from "../../../utils/ForeignTypeFacts";
import OperandTyper from "../../../utils/OperandTyper";
import ESourceLanguage from "../../../utils/types/ESourceLanguage";
import WrittenBinding from "../../../utils/WrittenBinding";
import type ITypingContext from "../../../types/ITypingContext";
import type TValueBinding from "../../../types/TValueBinding";
import type TCSymbol from "../../../types/symbols/c/TCSymbol";
import type TCppSymbol from "../../../types/symbols/cpp/TCppSymbol";
import type TExpression from "../../../types/syntax/TExpression";
import type INamedConstant from "../types/INamedConstant";
import type IWrittenBinding from "../../../types/IWrittenBinding";

type THeaderSymbol = TCSymbol | TCppSymbol;

type TNamedByHeader = Extract<
  THeaderSymbol,
  { kind: "function" | "enum_member" | "enum" }
>;

class NamedConstant {
  /** Null for a variable, and for a name nothing the file sees declares */
  static of(expr: TExpression, context: ITypingContext): INamedConstant | null {
    const target = WrittenBinding.ofExpression(expr, context);
    if (target === null) return null;
    if (target.binding?.kind === "function") {
      return {
        kind: "function",
        opsAfter: target.ops.length,
        declaredAt: BindingSite.of(target.binding, context),
      };
    }
    return (
      NamedConstant.enumMember(expr, context) ??
      (target.binding?.kind === "foreign"
        ? NamedConstant.ofHeader(target, context)
        : null)
    );
  }

  /**
   * Whether a bare name is a member of a header's enum. C holds every such
   * member in one place with its variables, so the binder finds it as it does
   * a global. ADR-017 gives a cnx enum's member its own C name: where the
   * position names the enum, a header that happens to use the member's name
   * does not change what the source means.
   */
  static isHeaderEnumMember(
    binding: TValueBinding | null,
    context: ITypingContext,
  ): boolean {
    if (binding?.kind !== "foreign") return false;
    const named = NamedConstant.ofHeader({ ...binding, ops: [] }, context);
    return named?.kind === "enum member";
  }

  /** A cnx enum's: `Color.RED`, and what a bit of it is written through */
  private static enumMember(
    expr: TExpression,
    context: ITypingContext,
  ): INamedConstant | null {
    const { steps } = OperandTyper.chainOf(expr, context);
    const prefixes = [
      ...steps.map((step) => step.before),
      OperandTyper.typeOf(expr, context),
    ];
    const at = prefixes.findIndex((type) => type?.form.kind === "enumMember");
    if (at === -1) return null;
    const enumName = prefixes[at]!.typeName;
    const member = steps[at - 1]?.member;
    const members = context.symbols.enumMembers.get(enumName ?? "");
    return {
      kind:
        typeof member === "string" && members?.has(member) === false
          ? "missing member"
          : "enum member",
      opsAfter: steps.length - at,
      declaredAt: BindingSite.ofCName(enumName, context),
    };
  }

  /**
   * One a C or C++ header declares: `on_event`, `hw.reset`, `Port.poll`, an
   * object's method (`port.begin`), `LEVEL_LOW`, `hw.Speed.FAST`. Null for a
   * name an object-like macro replaces before C reads a declaration of it.
   */
  private static ofHeader(
    target: Pick<IWrittenBinding, "name" | "ops">,
    context: ITypingContext,
  ): INamedConstant | null {
    if (context.program.headerMacro(context.sourceFile, target.name) !== null) {
      return null;
    }
    let named: readonly THeaderSymbol[] = [
      ...context.symbolTable.getCOverloads(target.name),
      ...context.symbolTable.getCppMembers(undefined, target.name),
    ];
    for (let used = 0; ; used += 1) {
      const constant = NamedConstant.constantAmong(named, context);
      if (constant !== null && constant.kind !== "enum") {
        return {
          kind: constant.kind === "function" ? "function" : "enum member",
          opsAfter: target.ops.length - used,
          declaredAt: BindingSite.ofSymbol(constant),
        };
      }
      const op = target.ops[used];
      if (op?.kind !== "member") return null;
      // An enum holds only its members, which no symbol records for a scoped one
      if (constant !== null) {
        return {
          kind: "enum member",
          opsAfter: target.ops.length - used - 1,
          declaredAt: BindingSite.ofSymbol(constant),
        };
      }
      named = NamedConstant.membersOf(named, op.name, context);
    }
  }

  /**
   * The declaration that makes the name a constant, or the enum whose member
   * may follow it. A variable or function of the name is what C reads: an
   * enum's tag, as a struct's, is no value of its own.
   */
  private static constantAmong(
    named: readonly THeaderSymbol[],
    context: ITypingContext,
  ): TNamedByHeader | null {
    const ofKind = (kind: TNamedByHeader["kind"]): TNamedByHeader | undefined =>
      named.find((symbol): symbol is TNamedByHeader => symbol.kind === kind);
    if (named.some((symbol) => NamedConstant.mayBeVariable(symbol, context))) {
      return null;
    }
    return (
      ofKind("function") ?? ofKind("enum_member") ?? ofKind("enum") ?? null
    );
  }

  /**
   * Whether the name may have a place to write. 1.3 also records variables as
   * functions, and says so of those whose declarator tells. Of a C++ object
   * that starts with values it does not: `Device device(FIRST);` declares a
   * function only where `FIRST` is a type, and one cnx knows is certain to be.
   */
  private static mayBeVariable(
    symbol: THeaderSymbol,
    context: ITypingContext,
  ): boolean {
    if (symbol.kind !== "function") return symbol.kind === "variable";
    if (symbol.isVariable === true) return true;
    if (symbol.sourceLanguage !== ESourceLanguage.Cpp) return false;
    return !(symbol.parameters ?? []).every(({ type }) =>
      ForeignTypeFacts.isForeignType(
        type.replaceAll("*", ""),
        context.symbolTable,
        OperandTyper.target(context),
      ),
    );
  }

  /** The C++ members of the name its owners declare; an object's are its type's */
  private static membersOf(
    owners: readonly THeaderSymbol[],
    member: string,
    context: ITypingContext,
  ): readonly THeaderSymbol[] {
    return owners.flatMap((owner) =>
      context.symbolTable.getCppMembers(
        owner.kind === "variable" ? owner.type : owner.name,
        member,
      ),
    );
  }
}

export default NamedConstant;
