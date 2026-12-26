import OperandTyper from "../../../utils/OperandTyper";
import CallReach from "../../../utils/CallReach";
import ExpressionShape from "../../../utils/ExpressionShape";
import ForeignTypeFacts from "../../../utils/ForeignTypeFacts";
import FunctionPointerSpelling from "../../../utils/FunctionPointerSpelling";
import HeaderParameterText from "../../../utils/HeaderParameterText";
import TypedefChain from "../../../utils/TypedefChain";
import TypedefParamParser from "../../../utils/TypedefParamParser";
import WrittenBinding from "./WrittenBinding";
import type IFunctionPointerSpelling from "../../../utils/types/IFunctionPointerSpelling";
import type ISourceSpan from "../../../types/ISourceSpan";
import type TExpression from "../../../types/syntax/TExpression";
import type TPostfixOpSyntax from "../../../types/syntax/TPostfixOpSyntax";
import type IAnalysisContext from "../types/IAnalysisContext";
import type ICCallee from "../types/ICCallee";
import type ICCalleeSignature from "../types/ICCalleeSignature";
import type ICFunctionSymbol from "../../../types/symbols/c/ICFunctionSymbol";

type TPostfix = Extract<TExpression, { kind: "postfix" }>;
/** What a callee is read from, 2.2 having all of it too */
type TCalleeContext = Omit<IAnalysisContext, "includesForeignHeader">;

/**
 * The C (or C++) function a call reaches, and nothing after the call: one
 * named (`f(a)`, `global.f(a)`, `hw.f(a)` in a C++ namespace), a C++ method
 * (`c.set(a)`), or a value of a C function-pointer typedef (`h.fill(a)`). A
 * cnx function of that name is cnx's own, so it is not one. E0895's
 * pointer check and ADR-071's write tracking ask this one question.
 */
class CCallee {
  static of(expr: TExpression, context: TCalleeContext): ICCallee | null {
    if (expr.kind !== "postfix") return null;
    const call = expr.ops.at(-1);
    if (call?.kind !== "call") return null;
    if (CCallee.callsMemberTemplate(expr, call.arguments.length, context)) {
      return null;
    }
    for (const name of CCallee.namesOf(expr, context)) {
      if (context.program.symbolByCName(name)?.kind === "function") {
        return null;
      }
      const signatures = CCallee.signaturesOf(name, context);
      if (signatures.length > 0) {
        return { name, isValue: false, arguments: call.arguments, signatures };
      }
    }
    const typedef = CCallee.typedefSignature(expr, context);
    return typedef === null
      ? null
      : {
          name: typedef.name,
          isValue: true,
          arguments: call.arguments,
          signatures: [typedef.signature],
        };
  }

  /**
   * The C callee of the call at `callAt` in a chain: `of` reads the call a
   * chain ends with, so it is asked about the chain through that call (#2473)
   */
  static ofCallAt(
    chain: TPostfix,
    callAt: number,
    context: TCalleeContext,
  ): ICCallee | null {
    return CCallee.of(
      { ...chain, ops: chain.ops.slice(0, callAt + 1) },
      context,
    );
  }

  /**
   * The recorded signatures a call with this many arguments can reach. A C++
   * compiler picks among an overload set; each of them is one it may pick.
   * It takes every parameter without a default argument, and no more than
   * it declares unless it is variadic -- `()` in C included. None: no
   * recorded overload takes the call, and nothing is judged.
   */
  static reachable(callee: ICCallee): readonly ICCalleeSignature[] {
    return callee.signatures.filter((signature) =>
      CallReach.takes(
        signature.parameters,
        signature.isVariadic,
        callee.arguments.length,
      ),
    );
  }

  /**
   * The parameter argument `index` of the call at `callAt` is passed for,
   * when the call goes through a C function pointer: of the function the
   * pointer points to. Undefined for any other call
   */
  static pointedParameter(
    chain: TPostfix,
    callAt: number,
    index: number,
    context: TCalleeContext,
  ): ICCalleeSignature["parameters"][number] | undefined {
    const callee = CCallee.ofCallAt(chain, callAt, context);
    return callee?.isValue === true
      ? CCallee.reachable(callee)[0]?.parameters[index]
      : undefined;
  }

  /**
   * Whether no declaration of the callee has a parameter for argument
   * `index`: it is one of C's `f()`, or stands behind the parameters of a
   * function that ends in `...`
   */
  static hasNoParameter(callee: ICCallee, index: number): boolean {
    return callee.signatures.every(
      (signature) =>
        (signature.isUnprototyped || signature.isVariadic) &&
        index >= signature.parameters.length,
    );
  }

  /**
   * The C++ name of `method` on what `receiver` is, or null: the stored name
   * of the member the receiver's class declares, found by (class, method)
   * rather than spelled `Class::method` (#2116)
   */
  static methodName(
    receiver: TExpression,
    method: string,
    context: TCalleeContext,
  ): string | null {
    const typeName = OperandTyper.directTypeName(
      OperandTyper.typeOf(receiver, context),
    );
    if (typeName === null) return null;
    // Every overload of one (class, method) shares its name: 3-Declare spells
    // it from the class and the method alone, so the first one's is all of
    // theirs; only the parameters differ.
    return context.symbolTable.getCppMembers(typeName, method)[0]?.name ?? null;
  }

  /**
   * #2473 review: a method call a member template of its class can take.
   * 1.3 declares no overload for the template, so what the call reaches is
   * not known, and nothing about it is judged. A template that cannot take
   * the call's arguments leaves it to the method's declared overloads.
   */
  private static callsMemberTemplate(
    expr: TPostfix,
    count: number,
    context: TCalleeContext,
  ): boolean {
    const method = expr.ops.at(-2);
    if (method?.kind !== "member") return false;
    const typeName = OperandTyper.directTypeName(
      OperandTyper.typeOf({ ...expr, ops: expr.ops.slice(0, -2) }, context),
    );
    if (typeName === null) return false;
    const owner = context.symbolTable.getCppSymbol(typeName);
    if (owner?.kind !== "class") return false;
    return (owner.templateMethods ?? []).some(
      (template) =>
        template.name === method.name &&
        CallReach.takes(template.parameters, template.isVariadic, count),
    );
  }

  /**
   * The header names a call may reach, the first that is declared being the
   * one it does: a function written as itself, one of a namespace, a method
   */
  private static namesOf(expr: TPostfix, context: TCalleeContext): string[] {
    const before = expr.ops.slice(0, -1);
    if (expr.primary.kind === "root" && expr.primary.root === "global") {
      const only = before.length === 1 ? before[0] : undefined;
      return only?.kind === "member"
        ? CCallee.asHeaders("global", only.name, expr.span, context)
        : [];
    }
    const head =
      expr.primary.kind === "identifier"
        ? CCallee.asHeaders(null, expr.primary.name, expr.span, context)
        : [];
    if (before.length === 0) return head;
    return [
      ...head.flatMap((name) => CCallee.inNamespace(name, before, context)),
      ...CCallee.methodCalled(expr, context),
    ];
  }

  /**
   * `name`, where it can be a header's at `at`; none where a cnx declaration
   * has the name there, which hides the header's (ADR-057)
   */
  private static asHeaders(
    root: "global" | null,
    name: string,
    at: ISourceSpan,
    context: TCalleeContext,
  ): string[] {
    const binding = context.program.bindValue(
      context.sourceFile,
      root,
      name,
      at,
    );
    return WrittenBinding.isForeign(binding) ? [name] : [];
  }

  /** #2116: `hw.f(a)` reads the stored name of the `f` namespace `hw` declares */
  private static inNamespace(
    namespace: string,
    members: readonly TPostfixOpSyntax[],
    context: TCalleeContext,
  ): string[] {
    const path = [namespace];
    for (const op of members) {
      if (op.kind !== "member") return [];
      path.push(op.name);
    }
    const declared = ForeignTypeFacts.cppPath(
      context.symbolTable,
      undefined,
      path,
    )[0];
    return declared === undefined ? [] : [declared.name];
  }

  /** The C++ name of the method a chain ends calling */
  private static methodCalled(
    expr: TPostfix,
    context: TCalleeContext,
  ): string[] {
    const method = expr.ops.at(-2);
    if (method?.kind !== "member") return [];
    const name = CCallee.methodName(
      { ...expr, ops: expr.ops.slice(0, -2) },
      method.name,
      context,
    );
    return name === null ? [] : [name];
  }

  /**
   * The C functions a header's declarations of `name` are: in a C run its
   * one prototype, and in a C++ run an overload per parameter list (#2780).
   * A call reaches one of them, and a function named as a value is each of
   * them that its place's type can pick (#2776 review).
   */
  static cFunctionsOf(
    name: string,
    context: TCalleeContext,
  ): ICFunctionSymbol[] {
    return CallReach.cOverloads(
      context.symbolTable
        .getCOverloads(name)
        .filter((symbol) => symbol.kind === "function"),
      context.program.cppMode(),
    );
  }

  /**
   * What a header's declaration of a C function takes. It has no parameters
   * where its list is `void` alone (C11 6.7.6.3p10), or a typedef of it,
   * `f(VOID)` in a vendor's header.
   */
  static signatureOf(
    symbol: ICFunctionSymbol,
    context: TCalleeContext,
  ): ICCalleeSignature {
    return {
      parameters: CCallee.declaresNone(symbol.parameterList, context)
        ? []
        : (symbol.parameters ?? []),
      parameterList: symbol.parameterList,
      isVariadic: symbol.isVariadic === true,
      isUnprototyped: symbol.isUnprototyped === true,
      returnType: symbol.type ?? null,
    };
  }

  private static declaresNone(
    parameterList: string | null,
    context: TCalleeContext,
  ): boolean {
    return (
      parameterList !== null &&
      TypedefChain.namesVoid(parameterList, context.symbolTable)
    );
  }

  private static signaturesOf(
    name: string,
    context: TCalleeContext,
  ): ICCalleeSignature[] {
    // A C function that takes none records no parameters, `f(void)` and
    // `f()` alike; it is a callee still, of no arguments
    const c = CCallee.cFunctionsOf(name, context);
    if (c.length > 0) {
      return c.map((symbol) => CCallee.signatureOf(symbol, context));
    }
    // A C++ method declared `()` takes no arguments, and records none
    return context.symbolTable.getCppOverloads(name).flatMap((symbol) =>
      symbol.kind === "function"
        ? [
            {
              parameters: symbol.parameters ?? [],
              parameterList: null,
              isVariadic: symbol.isVariadic === true,
              isUnprototyped: false,
              returnType: symbol.type ?? null,
            },
          ]
        : [],
    );
  }

  /**
   * A C struct field's declared type, for `h.fill(...)`: a function-pointer
   * field is typed as what it returns, not as its typedef
   */
  private static fieldTypeOf(
    expr: TPostfix,
    context: TCalleeContext,
  ): string | null {
    const field = expr.ops.at(-2);
    if (field?.kind !== "member") return null;
    const receiver = OperandTyper.directTypeName(
      OperandTyper.typeOf({ ...expr, ops: expr.ops.slice(0, -2) }, context),
    );
    return receiver === null
      ? null
      : (context.symbolTable.getStructFieldTypes(receiver)?.get(field.name) ??
          null);
  }

  /**
   * A header variable's declared type and the written op that calls it, for
   * `g_op(a)` or `g_ops[0](a)`: cnx does not type a C variable, and an element
   * shares its array's type, so the call follows one subscript per dimension
   */
  static foreignCall(
    expr: TExpression,
    context: TCalleeContext,
  ): { type: string; callAt: number; opCount: number } | null {
    const written = WrittenBinding.ofExpression(expr, context);
    if (written?.binding?.kind !== "foreign") return null;
    const symbol = context.symbolTable.getCSymbol(written.binding.name);
    const callAt = written.ops.findIndex((op) => op.kind !== "subscript");
    return symbol?.kind === "variable" &&
      written.ops[callAt]?.kind === "call" &&
      callAt === (symbol.arrayDimensions?.length ?? 0)
      ? { type: symbol.type, callAt, opCount: written.ops.length }
      : null;
  }

  /** The type of the header variable `expr`'s last op calls */
  private static foreignTypeOf(
    expr: TPostfix,
    context: TCalleeContext,
  ): string | null {
    const call = CCallee.foreignCall(expr, context);
    return call !== null && call.callAt === call.opCount - 1 ? call.type : null;
  }

  /**
   * The function-pointer type a value's type spells: a typedef's, or the type
   * itself when a header wrote it inline (`uint32_t (*g_op)(uint32_t)`)
   */
  static functionPointerType(
    typeName: string,
    context: TCalleeContext,
  ): string | null {
    return ForeignTypeFacts.functionPointerSpelling(
      typeName,
      context.symbolTable,
    );
  }

  /**
   * #2559: whether `place` is a value of a C function-pointer type, so C can
   * leave it NULL: a header variable (`h_getter`), an element of an array of
   * them (`g_ops[1]`), a C struct field (`h_ops.get`), or a cnx value of a C
   * function-pointer typedef. A cnx callback is never null (ADR-029).
   */
  static isFunctionPointer(
    place: TExpression,
    context: TCalleeContext,
  ): boolean {
    return CCallee.functionPointerTypeName(place, context) !== null;
  }

  /**
   * The C type a value of a C function-pointer type is declared with: its
   * typedef's name (`getter_t`), or the place as written for an inline type.
   * Null for a place that is not one.
   */
  static functionPointerTypeName(
    place: TExpression,
    context: TCalleeContext,
  ): string | null {
    const call: TPostfixOpSyntax = {
      kind: "call",
      arguments: [],
      span: place.span,
      written: "()",
    };
    const chain: TPostfix =
      place.kind === "postfix"
        ? { ...place, ops: [...place.ops, call], written: `${place.written}()` }
        : {
            kind: "postfix",
            primary: place,
            ops: [call],
            span: place.span,
            written: `${place.written}()`,
          };
    return CCallee.typedefSignature(chain, context)?.name ?? null;
  }

  /** A call through a value whose type is a C function pointer */
  private static typedefSignature(
    expr: TPostfix,
    context: TCalleeContext,
  ): { name: string; signature: ICCalleeSignature } | null {
    const target: TExpression =
      expr.ops.length === 1
        ? expr.primary
        : { ...expr, ops: expr.ops.slice(0, -1) };
    const typeName =
      CCallee.foreignTypeOf(expr, context) ??
      OperandTyper.typeOf(target, context)?.typeName ??
      CCallee.fieldTypeOf(expr, context);
    if (typeName === undefined || typeName === null) return null;
    const pointerType = CCallee.functionPointerType(typeName, context);
    const pointer =
      pointerType === null ? null : FunctionPointerSpelling.of(pointerType);
    if (pointer === null) return null;
    return {
      // an inline type is no name to report: name the callee as written
      name:
        pointerType === typeName
          ? ExpressionShape.writtenThrough(expr, expr.ops.length - 1)
          : typeName,
      signature: CCallee.pointedSignature(pointer, context),
    };
  }

  /** What the function a C function pointer points to takes */
  private static pointedSignature(
    pointer: IFunctionPointerSpelling,
    context: TCalleeContext,
  ): ICCalleeSignature {
    const list = pointer.parameters.slice(1, -1).trim();
    const isUnprototyped = list === "";
    return {
      parameters: CCallee.declaresNone(list, context)
        ? []
        : HeaderParameterText.listOf(pointer.parameters),
      parameterList: list,
      // C's `()` declares no prototype, and takes any arguments
      isVariadic:
        isUnprototyped || TypedefParamParser.split(list).at(-1) === "...",
      isUnprototyped,
      returnType: pointer.result,
    };
  }
}

export default CCallee;
