import type IAssignmentSyntax from "../../../types/syntax/IAssignmentSyntax";
import type IProgramSyntax from "../../../types/syntax/IProgramSyntax";
import type IVariableDeclarationSyntax from "../../../types/syntax/IVariableDeclarationSyntax";
import type TMemberDeclaration from "../../../types/syntax/TMemberDeclaration";
import type TExpression from "../../../types/syntax/TExpression";
import type TStatement from "../../../types/syntax/TStatement";
import OperandTyper from "../../../utils/OperandTyper";
import ForeignTypeFacts from "../../../utils/ForeignTypeFacts";
import HeaderReading from "../../../utils/HeaderReading";
import type IHeaderTypeReading from "../../../types/IHeaderTypeReading";
import BitFieldIntegerType from "../../../utils/BitFieldIntegerType";
import SafeDivision from "../../../utils/SafeDivision";
import StatementNodes from "../../../utils/StatementNodes";
import TypeResolver from "../../../utils/TypeResolver";
import CCallee from "./CCallee";
import FunctionReference from "./FunctionReference";
import HeldCPointer from "./HeldCPointer";
import CallParameter from "../../../utils/CallParameter";
import CPointerParameter from "../../../utils/CPointerParameter";
import StructInitializerType from "./StructInitializerType";
import ConstantExpression from "./ConstantExpression";
import TypeText from "../../../utils/TypeText";
import TypeCheckUtils from "../../../utils/TypeCheckUtils";
import invariant from "../../../utils/invariant";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IValuePosition from "../../../types/IValuePosition";
import type IValuePositions from "../../../types/IValuePositions";
import type IValueSite from "../../../types/IValueSite";
import type TValueWindow from "../../../types/TValueWindow";
import type IOperandType from "../../../types/IOperandType";
import type IFunctionDeclarationSyntax from "../../../types/syntax/IFunctionDeclarationSyntax";
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type IPassedParameter from "../../../types/IPassedParameter";
import type ICParameterInfo from "../../../types/symbols/c/ICParameterInfo";
import type ICppParameterInfo from "../../../types/symbols/cpp/ICppParameterInfo";

const NOWHERE: IValuePosition = {
  typeText: null,
  isArray: false,
  dimensions: [],
  isDeclaration: false,
  listDepth: 0,
  supplied: false,
};

const NO_TYPE: IValuePosition = { ...NOWHERE, supplied: true };

/** A C or C++ function's parameter that types nothing its argument is given */
const UNTYPED_FOREIGN_PARAMETER: {
  position: IValuePosition;
  destination: null;
  callee: null;
} = { position: NO_TYPE, destination: null, callee: null };

type TPostfix = Extract<TExpression, { kind: "postfix" }>;
type TStructInitializer = Extract<TExpression, { kind: "structInitializer" }>;

/**
 * Carries each position's type down 1.2's syntax to the values under it
 * (#1991), where the parse-tree reading walked up from each value to the first
 * establishing parent. A `for`'s init and update assignments establish
 * nothing, as their parse-tree rules were not assignment statements.
 */
const TARGET: IValueSite = {
  site: { kind: "target" },
  outer: null,
  destination: null,
};

class ValuePositionWalk {
  private readonly forClauses = new Set<IAssignmentSyntax>();

  public constructor(
    private readonly positions: Map<TExpression, IValuePosition>,
    private readonly sites: Map<TExpression, IValueSite>,
    private readonly stores: Set<TExpression>,
    private readonly context: IAnalysisContext,
  ) {}

  public declaration(declaration: TMemberDeclaration): void {
    if (declaration.kind === "variableDeclaration") {
      this.variable(declaration);
      return;
    }
    if (declaration.kind === "constructorDeclaration") {
      if (declaration.address) this.place(declaration.address, NOWHERE, null);
      return;
    }
    if (declaration.kind === "register") {
      for (const member of declaration.members) {
        this.place(member.offset, NOWHERE, null);
      }
      return;
    }
    if (declaration.kind !== "function") return;
    const statements = StatementNodes.in(declaration);
    for (const statement of statements) {
      if (statement.kind !== "for") continue;
      if (statement.init?.kind === "assignment") {
        this.forClauses.add(statement.init);
      }
    }
    for (const statement of statements) this.statement(statement, declaration);
  }

  private statement(
    statement: TStatement,
    fn: IFunctionDeclarationSyntax,
  ): void {
    switch (statement.kind) {
      case "variableDeclaration":
        this.variable(statement);
        return;
      case "assignment":
        this.assignment(statement);
        return;
      case "expression":
        this.place(statement.expression, NOWHERE, null);
        return;
      case "if":
      case "while":
      case "doWhile":
        this.place(statement.condition, NOWHERE, null);
        return;
      case "for":
        if (statement.condition) this.place(statement.condition, NOWHERE, null);
        if (statement.update) this.unplacedAssignment(statement.update);
        return;
      case "switch":
        this.place(statement.subject, NOWHERE, null);
        return;
      case "return":
        if (statement.value) this.returned(statement.value, fn);
        return;
      default:
        return;
    }
  }

  private variable(declaration: IVariableDeclarationSyntax): void {
    for (const dimension of declaration.dimensions) {
      if (dimension) this.place(dimension, NOWHERE, null);
    }
    if (!declaration.initializer) return;
    this.stored(declaration.initializer);
    const type = declaration.type;
    // ADR-044 (#2602): a bounded declaration is a bounded place
    const written = OperandTyper.withOverflow(
      OperandTyper.typeOfDeclaration(declaration, this.context),
      declaration.modifiers.overflow,
      declaration.modifiers.overflowBounds,
      this.context,
    );
    // The place is the variable declared, so a check that asks what C holds
    // it as reads the one answer its declaration is emitted from: a
    // `Full held <- full_get();` is a `Full*` (#895)
    const destination =
      written === null
        ? null
        : {
            ...written,
            binding: this.context.program.declarationOf(
              this.context.sourceFile,
              declaration.name,
              declaration.nameSpan,
            ),
          };
    this.place(
      declaration.initializer,
      {
        ...NO_TYPE,
        ...ValuePositions.projected(type.text, destination, () =>
          this.writtenSizes([
            ...(type.kind === "array" ? type.dimensions : []),
            ...declaration.dimensions,
          ]),
        ),
        isDeclaration: true,
      },
      { site: { kind: "declaration", declaration }, outer: null, destination },
    );
  }

  /** #1209: an array's return is a whole array, copied out */
  private returned(value: TExpression, fn: IFunctionDeclarationSyntax): void {
    this.stored(value);
    const type = fn.returnType;
    // ADR-044 (#2602): a bounded return is a bounded place
    const destination = OperandTyper.withOverflow(
      OperandTyper.typeOfWritten(type, this.context, fn.span),
      fn.returnOverflow,
      fn.returnOverflowBounds,
      this.context,
    );
    this.place(
      value,
      {
        ...NO_TYPE,
        ...ValuePositions.projected(type.text, destination, () =>
          this.writtenSizes(type.kind === "array" ? type.dimensions : []),
        ),
      },
      { site: { kind: "return", function: fn }, outer: null, destination },
    );
  }

  /**
   * The sizes a declaration or a return type writes, where 2.1 settles no
   * type for it (a string or a callback array): each folded where it folds,
   * else as written, and `""` where it is inferred
   */
  private writtenSizes(
    sizes: ReadonlyArray<TExpression | null>,
  ): Pick<IValuePosition, "isArray" | "dimensions"> {
    return {
      isArray: sizes.length > 0,
      dimensions: sizes.map((size) =>
        size === null
          ? ""
          : (ConstantExpression.valueAt(size, this.context) ?? size.written),
      ),
    };
  }

  private assignment(site: IAssignmentSyntax): void {
    if (this.forClauses.has(site)) {
      this.unplacedAssignment(site);
      return;
    }
    // A compound's value is its operation (ADR-024), whose bounded store
    // 2.1 decides as a compound's (`Evaluations`)
    if (site.compound === null) this.stored(site.value);
    const target = OperandTyper.typeOfTarget(site.target, this.context);
    // A compound operator takes no whole array; E0857 rejects it there
    const dimensions =
      site.compound === null
        ? OperandTyper.wholeArrayDimensions(site.target, this.context)
        : [];
    this.place(
      site.value,
      {
        ...NO_TYPE,
        typeText: target?.typeName ?? null,
        isArray: dimensions.length > 0,
        dimensions,
      },
      this.assigned(site, target),
    );
    // After the value: a compound's value reads the target through its own
    // root and subscripts (ADR-024), which are the target's
    this.place(site.target, NOWHERE, TARGET);
  }

  /** A `for` clause's: no position for 2.1, the target's type for 2.2 */
  private unplacedAssignment(site: IAssignmentSyntax): void {
    if (site.compound === null) this.stored(site.value);
    this.place(
      site.value,
      NOWHERE,
      this.assigned(site, OperandTyper.typeOfTarget(site.target, this.context)),
    );
    this.place(site.target, NOWHERE, TARGET);
  }

  private assigned(
    assignment: IAssignmentSyntax,
    destination: IOperandType | null,
  ): IValueSite {
    return {
      site: {
        kind: "assignment",
        assignment,
        window: this.windowOf(assignment.target),
      },
      outer: null,
      destination,
    };
  }

  /**
   * ADR-044 (#2602): a value a store writes whole. An array initializer's
   * elements and fill are each stored into an element, and a struct
   * initializer's fields one by one, as `fields` places them.
   */
  private stored(value: TExpression): void {
    if (value.kind === "arrayInitializer") {
      for (const element of value.elements) this.stored(element);
      if (value.fill) this.stored(value.fill);
      return;
    }
    if (value.kind !== "structInitializer") this.stores.add(value);
  }

  /**
   * ADR-007: the window a target's last step writes, if it is one. A range
   * before the last step is no window, since the value lands in what the
   * last step writes (#1754 review)
   */
  private windowOf(target: TExpression): TValueWindow | null {
    const last = OperandTyper.chainOf(target, this.context).steps.at(-1);
    return last?.subscript === "bit_range" || last?.subscript === "array_slice"
      ? last.subscript
      : null;
  }

  private place(
    expr: TExpression,
    at: IValuePosition,
    site: IValueSite | null,
  ): void {
    this.positions.set(expr, at);
    if (site) this.sites.set(expr, site);
    switch (expr.kind) {
      case "ternary":
        this.place(expr.condition, at, site);
        this.place(expr.whenTrue, at, site);
        this.place(expr.whenFalse, at, site);
        return;
      case "binary": {
        const operandSite: IValueSite | null =
          expr.level === "equality" || expr.level === "relational"
            ? { site: { kind: "comparison" }, outer: site, destination: null }
            : site;
        for (const operand of expr.operands) {
          this.place(operand, at, operandSite);
        }
        return;
      }
      case "unary":
      case "cast":
        this.place(expr.operand, at, site);
        return;
      case "parenthesized":
        this.place(expr.expression, at, site);
        return;
      case "postfix":
        this.postfix(expr, at, site);
        return;
      case "structInitializer":
        this.fields(expr, at, site);
        return;
      case "arrayInitializer": {
        const listed = { ...at, listDepth: at.listDepth + 1 };
        for (const element of expr.elements) {
          this.place(element, listed, site);
        }
        if (expr.fill) this.place(expr.fill, listed, site);
        return;
      }
      default:
        return;
    }
  }

  private postfix(
    chain: TPostfix,
    at: IValuePosition,
    site: IValueSite | null,
  ): void {
    this.place(chain.primary, at, site);
    const indexed: IValueSite = {
      site: { kind: "index" },
      outer: site,
      destination: null,
    };
    chain.ops.forEach((op, opIndex) => {
      if (op.kind === "subscript") {
        for (const index of [op.start, op.length]) {
          this.place(index, NOWHERE, indexed);
        }
      } else if (op.kind === "call") {
        const divides = SafeDivision.callOf(chain) !== null;
        op.arguments.forEach((argument, index) => {
          const pointedParameter = this.pointedParameter(chain, opIndex, index);
          const parameter = this.parameter(
            chain,
            opIndex,
            index,
            pointedParameter,
          );
          this.place(argument, parameter.position, {
            site: {
              kind: "argument",
              call: chain,
              op: opIndex,
              argument: index,
              callee: parameter.callee,
              hasNoParameter:
                parameter.callee === null &&
                this.hasNoParameter(chain, opIndex, index),
              reachesOverloadSet:
                parameter.callee === null &&
                this.reachesOverloadSet(chain, opIndex, index),
              pointedParameter,
            },
            outer: site,
            destination: parameter.destination,
          });
          // ADR-044 (#2602): a safe division writes its default to the
          // output whole, as a `<-` writes its value (ADR-051)
          if (divides && SafeDivision.storedInOutput(index)) {
            this.stored(argument);
          }
        });
      }
    });
  }

  /** Whether a C function's declarations name no parameter for the argument */
  private hasNoParameter(
    chain: TPostfix,
    callAt: number,
    index: number,
  ): boolean {
    const callee = CCallee.ofCallAt(chain, callAt, this.context);
    return callee !== null && CCallee.hasNoParameter(callee, index);
  }

  /**
   * Whether the call reaches functions of a C or C++ header that differ in
   * the parameter of argument `index`
   */
  private reachesOverloadSet(
    chain: TPostfix,
    callAt: number,
    index: number,
  ): boolean {
    const call = chain.ops[callAt];
    const name = CallParameter.stepAt(chain, callAt, this.context)?.callee;
    return (
      call?.kind === "call" &&
      name != null &&
      CallParameter.reachesOverloadSet(
        name,
        index,
        this.context.symbolTable,
        call.arguments.length,
        this.context.program.cppMode(),
      )
    );
  }

  private parameter(
    chain: TPostfix,
    callAt: number,
    index: number,
    pointed: IPassedParameter | null,
  ): {
    position: IValuePosition;
    destination: IOperandType | null;
    callee: IFunctionSymbol | null;
  } {
    const safeDivision = SafeDivision.callOf(chain);
    if (safeDivision !== null) {
      const output = SafeDivision.landsInOutput(index)
        ? SafeDivision.outputOf(safeDivision.args, this.context)
        : null;
      const typeText = output?.typeName ?? null;
      return {
        position: typeText === null ? NO_TYPE : { ...NO_TYPE, typeText },
        destination: output,
        callee: null,
      };
    }
    const callee = FunctionReference.ofCall(chain, callAt, this.context);
    if (callee === null) {
      return this.foreignParameter(chain, callAt, index, pointed);
    }
    const param = callee.parameters[index];
    if (param === undefined) {
      return { position: NO_TYPE, destination: null, callee };
    }
    const dimensions = param.arrayDimensions ?? [];
    const declared = OperandTyper.fromType(
      param.type,
      dimensions,
      this.context,
    );
    return {
      position: {
        ...NO_TYPE,
        ...ValuePositions.projectedFromSettled(
          TypeResolver.getTypeName(param.type),
          declared,
        ),
      },
      // ADR-044 (#2602): a bounded parameter is a bounded place, and its
      // argument is stored into it on entry
      destination:
        param.overflowBounds === null
          ? declared
          : {
              ...declared,
              overflow: param.overflowBehavior,
              overflowBounds: param.overflowBounds,
            },
      callee,
    };
  }

  /**
   * A C or C++ function's parameter (#2326): a destination as a header
   * variable of its type is (ADR-024), when the call reaches one declaration
   * that takes the argument as a value. A pointer is untyped there, as it is
   * everywhere a header's type is read.
   */
  private foreignParameter(
    chain: TPostfix,
    callAt: number,
    index: number,
    pointed: IPassedParameter | null,
  ): {
    position: IValuePosition;
    destination: IOperandType | null;
    callee: null;
  } {
    const parameter = this.headerParameter(chain, callAt, index, pointed);
    if (parameter === undefined) return UNTYPED_FOREIGN_PARAMETER;
    // #1498: a pointer to a function takes a function, as a header's
    // function-pointer variable does; named as E0969 names it, and typed as
    // its declaration writes it, which E0879 compares a function with
    const isReference =
      "isReference" in parameter && parameter.isReference === true;
    const reading =
      !isReference && typeof parameter.type === "string"
        ? CPointerParameter.readingOf(
            parameter as ICParameterInfo | ICppParameterInfo,
            this.context.symbolTable,
          )
        : null;
    if (reading !== null) {
      return {
        position: {
          ...NO_TYPE,
          typeText: reading.fromDeclarator
            ? CallParameter.FUNCTION_POINTER_TEXT
            : reading.name,
        },
        destination: ForeignTypeFacts.cFunctionPointerValue(reading.name),
        callee: null,
      };
    }
    const param = CallParameter.destination(parameter, this.context);
    if (param === undefined) return UNTYPED_FOREIGN_PARAMETER;
    const destination = ForeignTypeFacts.operandType(
      param.baseType,
      this.context.symbolTable,
      OperandTyper.target(this.context),
      param.dimensions,
    );
    if (destination === null) return UNTYPED_FOREIGN_PARAMETER;
    return {
      position: {
        ...NO_TYPE,
        ...ValuePositions.projectedFromSettled(param.baseType, destination),
      },
      destination:
        param.arrayTypedef === undefined
          ? destination
          : { ...destination, arrayTypedef: param.arrayTypedef },
      callee: null,
    };
  }

  /**
   * The parameter argument `index` of the call at `callAt` is passed for, as
   * C takes it: of the function the chain names, or of the one a C function
   * pointer points to, where it takes a whole array or a function. C makes a
   * pointer of both, and would take a number or a function of another type
   * for one
   */
  private headerParameter(
    chain: TPostfix,
    callAt: number,
    index: number,
    pointed: IPassedParameter | null,
  ): ReturnType<typeof CallParameter.ofOne> {
    const call = chain.ops[callAt];
    if (call?.kind !== "call") return undefined;
    const name = CallParameter.stepAt(chain, callAt, this.context)?.callee;
    if (name == null) {
      const declared = pointed?.declared;
      const isReference =
        declared !== undefined &&
        "isReference" in declared &&
        declared.isReference === true;
      const takesFunction =
        !isReference &&
        declared !== undefined &&
        typeof declared.type === "string" &&
        CPointerParameter.readingOf(
          declared as ICParameterInfo | ICppParameterInfo,
          this.context.symbolTable,
        ) !== null;
      return pointed !== null && (declared?.isArray || takesFunction)
        ? pointed.passedFor
        : undefined;
    }
    const declared = CallParameter.ofOne(
      name,
      index,
      this.context.symbolTable,
      call.arguments.length,
      this.context.program.cppMode(),
    );
    return (
      declared &&
      HeldCPointer.parameterFor(declared, call.arguments[index], this.context)
    );
  }

  /** `IPassedParameter`, for the argument's site */
  private pointedParameter(
    chain: TPostfix,
    callAt: number,
    index: number,
  ): IPassedParameter | null {
    const callee = CCallee.ofCallAt(chain, callAt, this.context);
    if (callee?.isValue !== true) return null;
    const declared = CCallee.reachable(callee)[0]?.parameters[index];
    return declared === undefined
      ? null
      : {
          declared,
          passedFor: HeldCPointer.parameterFor(
            declared,
            callee.arguments[index],
            this.context,
          ),
        };
  }

  private fields(
    init: TStructInitializer,
    at: IValuePosition,
    site: IValueSite | null,
  ): void {
    // #1754 review: named from the element its position settled, which a
    // whole array has none of -- E0866 is another check's
    const candidates = StructInitializerType.candidatesAt(
      at,
      site,
      init.span,
      this.context,
    );
    const fields = this.context.symbols.structFields;
    const structName = candidates?.find((c) => fields.has(c)) ?? null;
    // A struct no cnx file declares is a header's, read once: as the file
    // that declared what the initializer writes reads it (#2531), which
    // `site.destination` carries, and only where that reading names a struct
    const reading =
      structName === null
        ? (candidates ?? [])
            .map((c) =>
              HeaderReading.of(
                site?.destination ?? null,
                c,
                OperandTyper.headerReader(this.context),
              ),
            )
            .find((r) => r?.namesStruct === true)
        : undefined;
    const headerStruct = reading ?? null;
    for (const field of init.fields) {
      const landing =
        structName !== null
          ? this.cnxField(structName, field.name)
          : headerStruct !== null
            ? ValuePositionWalk.headerField(headerStruct, field.name)
            : { position: NO_TYPE, destination: null };
      this.stored(field.value);
      this.place(field.value, landing.position, {
        site: {
          kind: "field",
          initializer: init,
          field: field.name,
          buildsHeaderStruct: headerStruct !== null,
        },
        outer: site,
        destination: landing.destination,
      });
    }
  }

  /**
   * A cnx struct's field: the type its member is read as (#1754), and the
   * position projected from it, named as the struct declares the field
   */
  private cnxField(
    structName: string,
    fieldName: string,
  ): { position: IValuePosition; destination: IOperandType | null } {
    const destination = OperandTyper.memberTypeOf(
      structName,
      fieldName,
      this.context,
    );
    return {
      position: fieldPosition(
        this.context.symbols,
        structName,
        fieldName,
        destination,
      ),
      destination,
    };
  }

  /**
   * A header struct's field: the cnx integer a bit-field is judged as, with
   * its width, as `<-` judges it (ADR-072 ruling 19), or the C type a nested
   * initializer builds, an array field's shape too
   */
  private static headerField(
    struct: IHeaderTypeReading,
    fieldName: string,
  ): { position: IValuePosition; destination: IOperandType | null } {
    const recorded = HeaderReading.fieldIn(struct, fieldName);
    const field =
      recorded === undefined ? null : ForeignTypeFacts.readField(recorded);
    const typeText = BitFieldIntegerType.of(field);
    if (field === null || typeText === "") {
      return { position: NO_TYPE, destination: null };
    }
    return {
      position: { ...NO_TYPE, typeText, ...ValuePositions.settledShape(field) },
      destination: field,
    };
  }
}

/**
 * A struct field's position. A `string<N>` field is stored as `char[N+1]`,
 * but its value is one string, not an array (#2236): its last dimension is
 * its characters' (#1782), so it is an array only with dimensions of its own.
 */
function fieldPosition(
  symbols: IAnalysisContext["symbols"],
  structName: string,
  fieldName: string,
  destination: IOperandType | null,
): IValuePosition {
  const typeText = symbols.structFields.get(structName)?.get(fieldName) ?? null;
  return {
    ...NO_TYPE,
    ...ValuePositions.projected(typeText, destination, () => {
      const stored =
        symbols.structFieldDimensions.get(structName)?.get(fieldName) ?? [];
      const element =
        typeText === null ? null : TypeText.withoutDimensions(typeText);
      return {
        isArray:
          element !== null && TypeCheckUtils.isSizedStringName(element)
            ? element !== typeText
            : (symbols.structFieldArrays.get(structName)?.has(fieldName) ??
              false),
        dimensions: stringlessDimensions(typeText, stored),
      };
    }),
  };
}

/** A string field's last dimension is its characters', not an array's (#1782) */
function stringlessDimensions(
  typeText: string | null,
  dimensions: ReadonlyArray<number | string>,
): ReadonlyArray<number | string> {
  const element =
    typeText === null ? null : TypeText.withoutDimensions(typeText);
  return element !== null && TypeCheckUtils.isSizedStringName(element)
    ? dimensions.slice(0, -1)
    : dimensions;
}

/** Where every value in a file stands (#1991) */
class ValuePositions {
  static of(
    program: IProgramSyntax,
    context: IAnalysisContext,
  ): IValuePositions {
    const positions = new Map<TExpression, IValuePosition>();
    const sites = new Map<TExpression, IValueSite>();
    const stores = new Set<TExpression>();
    const walk = new ValuePositionWalk(positions, sites, stores, context);
    for (const member of program.members) {
      walk.declaration(member.declaration);
    }
    return { positions, sites, stores };
  }

  /**
   * The type `value`'s site lands it in, as the walk decided it once
   * (#1754). Every value the walk gave a site has one; asking about a value
   * it never reached is the caller's error.
   */
  static destinationOf(
    sites: ReadonlyMap<TExpression, IValueSite>,
    value: TExpression,
  ): IOperandType | null {
    return ValuePositions.siteOf(sites, value).destination;
  }

  /**
   * The type an assignment writes its target as: `y <- v` and `y op<- v`
   * land `v` where `y` is, so the walk stores it on the value's site
   */
  static assignedTo(
    sites: ReadonlyMap<TExpression, IValueSite>,
    assignment: IAssignmentSyntax,
  ): IOperandType | null {
    return ValuePositions.destinationOf(sites, assignment.value);
  }

  /** ADR-007: the window an assignment writes its value into, as the walk decided it */
  static windowOf(
    sites: ReadonlyMap<TExpression, IValueSite>,
    assignment: IAssignmentSyntax,
  ): TValueWindow | null {
    const at = ValuePositions.siteOf(sites, assignment.value);
    invariant(
      at.site.kind === "assignment",
      "an assignment's value stands at its assignment",
    );
    return at.site.window;
  }

  /** `value`'s site; every value the walk reached has one */
  static siteOf(
    sites: ReadonlyMap<TExpression, IValueSite>,
    value: TExpression,
  ): IValueSite {
    const at = sites.get(value);
    invariant(at !== undefined, "2.1's value walk gave this value a site");
    return at;
  }

  /**
   * Whether a struct initializer's field `value` lands in a C header's
   * struct, as the walk decided it once for the initializer (#1754 review)
   */
  static buildsHeaderStruct(
    sites: ReadonlyMap<TExpression, IValueSite>,
    value: TExpression,
  ): boolean {
    const at = ValuePositions.siteOf(sites, value).site;
    invariant(
      at.kind === "field",
      "a struct initializer's field has a field site",
    );
    return at.buildsHeaderStruct;
  }

  /**
   * #1754 review: a position's type facts, projected from the one type its
   * site's builder looked up, so the position and the site's destination
   * cannot disagree. Where 2.1 settles a type, `projectedFromSettled` reads
   * them from it. Where 2.1 settles none -- a string or callback type as
   * written, a struct it cannot see -- the written spelling and the sizes the
   * syntax states are all there is.
   *
   * A site whose destination's type cannot be null has no unsettled case, so
   * its `unsettled` is `never` and handing it one does not compile: that site
   * calls `projectedFromSettled`. Two such fallbacks could never run, and
   * read as if they did (#2814).
   */
  static projected<TDestination extends IOperandType | null>(
    written: string | null,
    destination: TDestination,
    unsettled: null extends TDestination
      ? () => Pick<IValuePosition, "isArray" | "dimensions">
      : never,
  ): Pick<IValuePosition, "typeText" | "isArray" | "dimensions"> {
    if (destination === null) return { typeText: written, ...unsettled() };
    return ValuePositions.projectedFromSettled(written, destination);
  }

  /**
   * A position's type facts where 2.1 has settled its type. The spelling
   * stays as written wherever it writes each of the type's sizes, since a
   * diagnostic names a type as its author wrote it; where a typedef hides
   * them it is the settled element's (`u8`).
   */
  static projectedFromSettled(
    written: string | null,
    destination: IOperandType,
  ): Pick<IValuePosition, "typeText" | "isArray" | "dimensions"> {
    const shape = ValuePositions.settledShape(destination);
    const spelled =
      written !== null &&
      TypeText.dimensionCount(written) === shape.dimensions.length;
    return {
      typeText: spelled ? written : (destination.typeName ?? written),
      ...shape,
    };
  }

  /**
   * Whether a settled type takes a whole array, and with which sizes: its
   * own dimensions say both -- a C header's array typedef's (`typedef uint8_t
   * Buf[4]`) too, whose spelling shows none.
   */
  static settledShape(
    destination: IOperandType,
  ): Pick<IValuePosition, "isArray" | "dimensions"> {
    return {
      isArray: destination.dimensions.length > 0,
      dimensions: destination.dimensions,
    };
  }

  /** `expr`'s position; one the walk never placed stands nowhere */
  static at(
    positions: ReadonlyMap<TExpression, IValuePosition>,
    expr: TExpression,
  ): IValuePosition {
    return positions.get(expr) ?? NOWHERE;
  }

  /**
   * Where a value lands: its destination, less one dimension for each list
   * it stands in. A list builds one array, and each of its elements is one
   * element of it -- a row of a two-dimensional array, `[row, row]`, is an
   * array (#1498: every dimension was dropped, so a row was a scalar's place)
   */
  static landingOf(
    destination: IOperandType,
    position: IValuePosition,
  ): IOperandType {
    return position.listDepth === 0
      ? destination
      : {
          ...destination,
          dimensions: destination.dimensions.slice(position.listDepth),
        };
  }
}

export default ValuePositions;
