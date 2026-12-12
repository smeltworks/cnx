import type IAssignmentSyntax from "../../../types/syntax/IAssignmentSyntax";
import type IProgramSyntax from "../../../types/syntax/IProgramSyntax";
import type IVariableDeclarationSyntax from "../../../types/syntax/IVariableDeclarationSyntax";
import type TMemberDeclaration from "../../../types/syntax/TMemberDeclaration";
import type TExpression from "../../../types/syntax/TExpression";
import type TStatement from "../../../types/syntax/TStatement";
import OperandTyper from "../../../utils/OperandTyper";
import ForeignTypeFacts from "../../../utils/ForeignTypeFacts";
import HeaderReading from "../../../utils/HeaderReading";
import BitFieldIntegerType from "../../../utils/BitFieldIntegerType";
import SafeDivision from "../../../utils/SafeDivision";
import StatementNodes from "../../../utils/StatementNodes";
import TypeResolver from "../../../utils/TypeResolver";
import FunctionReference from "./FunctionReference";
import StructInitializerType from "./StructInitializerType";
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

const NOWHERE: IValuePosition = {
  typeText: null,
  isArray: false,
  dimensions: [],
  isDeclaration: false,
  inList: false,
  supplied: false,
};

const NO_TYPE: IValuePosition = { ...NOWHERE, supplied: true };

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
        if (statement.value) {
          this.stored(statement.value);
          this.place(
            statement.value,
            {
              ...NO_TYPE,
              typeText: fn.returnType.text,
              // #1209: an array's return is a whole array, copied out
              isArray: fn.returnType.kind === "array",
            },
            {
              site: { kind: "return", function: fn },
              outer: null,
              destination: OperandTyper.typeOfDeclared(
                fn.returnType,
                fn.returnOverflow,
                fn.returnOverflowBounds,
                this.context,
                fn.span,
              ),
            },
          );
        }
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
    const typeText = declaration.type.text;
    this.place(
      declaration.initializer,
      {
        ...NO_TYPE,
        typeText,
        isArray:
          declaration.dimensions.length > 0 ||
          TypeText.withoutDimensions(typeText) !== typeText,
        isDeclaration: true,
      },
      {
        site: { kind: "declaration", declaration },
        outer: null,
        destination: OperandTyper.typeOfDeclared(
          declaration.type,
          declaration.modifiers.overflow,
          declaration.modifiers.overflowBounds,
          this.context,
          declaration.span,
        ),
      },
    );
  }

  private assignment(site: IAssignmentSyntax): void {
    if (this.forClauses.has(site)) {
      this.unplacedAssignment(site);
      return;
    }
    if (site.operator === "<-") this.stored(site.value);
    const target = OperandTyper.typeOfTarget(site.target, this.context);
    // A compound operator takes no whole array; E0857 rejects it there
    const dimensions =
      site.operator === "<-"
        ? OperandTyper.wholeArrayDimensions(site.target, this.context)
        : [];
    this.place(site.target, NOWHERE, TARGET);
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
  }

  /** A `for` clause's: no position for 2.1, the target's type for 2.2 */
  private unplacedAssignment(site: IAssignmentSyntax): void {
    if (site.operator === "<-") this.stored(site.value);
    this.place(site.target, NOWHERE, TARGET);
    this.place(
      site.value,
      NOWHERE,
      this.assigned(site, OperandTyper.typeOfTarget(site.target, this.context)),
    );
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
        const listed = { ...at, inList: true };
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
          const parameter = this.parameter(chain, opIndex, index);
          this.place(argument, parameter.position, {
            site: {
              kind: "argument",
              call: chain,
              op: opIndex,
              argument: index,
              callee: parameter.callee,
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

  private parameter(
    chain: TPostfix,
    callAt: number,
    index: number,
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
    const callee = FunctionReference.ofCall(
      chain,
      OperandTyper.scopePathAt(chain.span, this.context),
      this.context,
      callAt,
    );
    const param = callee?.parameters[index];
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
        typeText: TypeResolver.getTypeName(param.type),
        isArray: param.isArray,
        dimensions,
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

  private fields(
    init: TStructInitializer,
    at: IValuePosition,
    site: IValueSite | null,
  ): void {
    const structName =
      at.typeText === null
        ? null
        : StructInitializerType.structNamed(
            at.typeText,
            OperandTyper.scopePathAt(init.span, this.context),
            this.context,
          );
    const symbols = this.context.symbols;
    // A struct no cnx file declares is a header's, typed field by field
    const headerStruct =
      structName === null && at.typeText !== null
        ? this.context.program.cTypeNameAt(
            this.context.sourceFile,
            StructInitializerType.valueTypeAt(at) ?? at.typeText,
            init.span,
          )
        : null;
    for (const field of init.fields) {
      const header =
        headerStruct === null
          ? null
          : this.headerField(
              headerStruct,
              field.name,
              site?.destination ?? null,
            );
      this.stored(field.value);
      this.place(
        field.value,
        structName !== null
          ? fieldPosition(symbols, structName, field.name)
          : (header?.position ?? NO_TYPE),
        {
          site: {
            kind: "field",
            initializer: init,
            field: field.name,
            buildsHeaderStruct: headerStruct !== null,
          },
          outer: site,
          destination:
            structName !== null
              ? OperandTyper.memberTypeOf(structName, field.name, this.context)
              : (header?.destination ?? null),
        },
      );
    }
  }

  /**
   * A header struct's field: the cnx integer a bit-field is judged as, with
   * its width, as `<-` judges it (ADR-072 ruling 19), or the C type a nested
   * initializer builds, an array field's shape too
   */
  private headerField(
    structName: string,
    fieldName: string,
    written: IOperandType | null,
  ): { position: IValuePosition; destination: IOperandType | null } {
    // #2531: as the file that declared what the initializer writes reads
    // the struct, which `written` carries
    const recorded = HeaderReading.fieldIn(
      HeaderReading.of(
        written,
        structName,
        OperandTyper.headerReader(this.context),
      ),
      fieldName,
    );
    const field =
      recorded === undefined ? null : ForeignTypeFacts.readField(recorded);
    const typeText = BitFieldIntegerType.of(field);
    if (field === null || typeText === "") {
      return { position: NO_TYPE, destination: null };
    }
    return {
      position: {
        ...NO_TYPE,
        typeText,
        isArray: field.dimensions.length > 0,
        dimensions: field.dimensions,
      },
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
): IValuePosition {
  const typeText = symbols.structFields.get(structName)?.get(fieldName) ?? null;
  const stored =
    symbols.structFieldDimensions.get(structName)?.get(fieldName) ?? [];
  const dimensions = stringlessDimensions(typeText, stored);
  const element =
    typeText === null ? null : TypeText.withoutDimensions(typeText);
  const isArray =
    element !== null && TypeCheckUtils.isSizedStringName(element)
      ? element !== typeText
      : (symbols.structFieldArrays.get(structName)?.has(fieldName) ?? false);
  return { ...NO_TYPE, typeText, isArray, dimensions };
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

  /** `expr`'s position; one the walk never placed stands nowhere */
  static at(
    positions: ReadonlyMap<TExpression, IValuePosition>,
    expr: TExpression,
  ): IValuePosition {
    return positions.get(expr) ?? NOWHERE;
  }
}

export default ValuePositions;
