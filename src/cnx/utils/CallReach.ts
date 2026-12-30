/**
 * #2473 review: which of a C or C++ callee's overloads a call reaches, and the
 * parameter each argument is written for. 2.2 writes an argument for that
 * parameter -- by its address for a pointer -- and 2.1's write and read-only
 * checks judge the overloads an argument so written can reach, so the two
 * passes read one answer.
 */
import type IArgumentRange from "./types/IArgumentRange";

/**
 * What tells two declared parameters' types apart. A header's parameter
 * spells its type; a cnx one's is no string, and is compared as it stands
 */
interface IDeclaredParameter {
  readonly type: unknown;
  readonly isConst?: boolean;
  readonly isVolatile?: boolean;
  readonly isArray?: boolean;
  readonly arrayDimensions?: ReadonlyArray<number | string>;
  readonly isReference?: boolean;
  readonly isNestedDeclarator?: boolean;
  readonly spelledPointer?: object;
  readonly arrayTypedef?: object;
  readonly hasDefault?: boolean;
}

/** What `headerOverloads` reads of a header function's declaration */
interface IDeclaredFunction {
  readonly parameters?: ReadonlyArray<IDeclaredParameter>;
  readonly isVariadic?: boolean;
  readonly isConstMember?: boolean;
}

class CallReach {
  /**
   * #2780: the functions a header's declarations of one C name are. A C run
   * has one: C overloads nothing, and a later declaration redeclares the
   * first, so it is the prototype -- the first declaration that records
   * parameters -- or else the first. A C++ run compiles the header as C++,
   * though cnx reads it as C when nothing in it is C++ syntax: each distinct
   * parameter list there declares an overload, `pick(Widget*)` and
   * `pick(Dev*)`, and `f()` takes none, as `f(void)` does. 2.1 judges the
   * overloads, and 2.2 writes an argument for them, from this one answer.
   */
  static cOverloads<TFunction extends IDeclaredFunction>(
    declarations: readonly TFunction[],
    cppMode: boolean,
  ): TFunction[] {
    if (!cppMode) {
      const prototype =
        declarations.find((declared) => declared.parameters !== undefined) ??
        declarations[0];
      return prototype === undefined ? [] : [prototype];
    }
    return CallReach.distinct(declarations);
  }

  /**
   * #2768 review: the functions the headers' declarations of one name are,
   * those cnx read as C and those it read as C++. A C run's C declarations
   * are one function (`cOverloads`). Every other declaration is C++'s, where
   * a parameter list declares a function once however often it is written:
   * a prototype and its definition are one function, not an overload set.
   */
  static headerOverloads<
    TCFunction extends IDeclaredFunction,
    TCppFunction extends IDeclaredFunction,
  >(
    cDeclarations: readonly TCFunction[],
    cppDeclarations: readonly TCppFunction[],
    cppMode: boolean,
  ): Array<TCFunction | TCppFunction> {
    return cppMode
      ? CallReach.distinct<TCFunction | TCppFunction>([
          ...cDeclarations,
          ...cppDeclarations,
        ])
      : [
          ...CallReach.cOverloads(cDeclarations, false),
          ...CallReach.distinct(cppDeclarations),
        ];
  }

  /**
   * One function per parameter list, the first declaration of each. It takes
   * a default argument where any of its declarations gives one: C++ adds a
   * later declaration's to the earlier ones' (C++17 [dcl.fct.default]p4)
   */
  private static distinct<TFunction extends IDeclaredFunction>(
    declarations: readonly TFunction[],
  ): TFunction[] {
    const functions = new Map<string, TFunction>();
    for (const declared of declarations) {
      const key = CallReach.parameterList(declared);
      const first = functions.get(key);
      functions.set(
        key,
        first === undefined
          ? declared
          : CallReach.withDefaults(first, declared),
      );
    }
    return [...functions.values()];
  }

  /** `first`, with the default arguments `again` declares for its parameters */
  private static withDefaults<TFunction extends IDeclaredFunction>(
    first: TFunction,
    again: IDeclaredFunction,
  ): TFunction {
    const added = (index: number): boolean =>
      again.parameters?.[index]?.hasDefault === true &&
      first.parameters?.[index]?.hasDefault !== true;
    if (first.parameters?.some((_, index) => added(index)) !== true) {
      return first;
    }
    return {
      ...first,
      parameters: first.parameters.map((parameter, index) =>
        added(index) ? { ...parameter, hasDefault: true } : parameter,
      ),
    };
  }

  /**
   * A declaration's parameter list as its function's type has it, which is
   * what tells overloads apart: the parameters' types, with no names and no
   * default arguments, and a member function's `const`
   */
  private static parameterList(declared: IDeclaredFunction): string {
    return JSON.stringify([
      declared.isVariadic === true,
      declared.isConstMember === true,
      (declared.parameters ?? []).map((parameter) =>
        CallReach.typeOf(parameter),
      ),
    ]);
  }

  /**
   * A parameter's type as its function's type has it, with no name and no
   * default argument: what two declarations of one parameter share
   */
  private static typeOf(parameter: IDeclaredParameter): string {
    return CallReach.factsOf(CallReach.inFunctionType(parameter));
  }

  /**
   * A parameter as an argument is judged against it: its function's type,
   * and the shape an array parameter is written with, which that type has
   * dropped. `f(int v[4])` and `f(int v[2])` are one type and take whole
   * arrays of two shapes (ADR-035)
   */
  private static takenAs(parameter: IDeclaredParameter): string {
    return CallReach.factsOf(
      parameter.isArray === true
        ? parameter
        : CallReach.inFunctionType(parameter),
    );
  }

  /** A parameter's facts, with no name and no default argument */
  private static factsOf(parameter: IDeclaredParameter): string {
    return JSON.stringify(parameter, (key, value: unknown) => {
      if (key === "name" || key === "hasDefault") return undefined;
      // In one order, whichever order a declaration's facts were recorded in
      return typeof value === "object" &&
        value !== null &&
        !Array.isArray(value)
        ? Object.fromEntries(
            Object.entries(value).sort(([one], [other]) =>
              one.localeCompare(other),
            ),
          )
        : value;
    });
  }

  /**
   * A parameter as its function's type has it (C++17 [dcl.fct]p5). The
   * `const` and the `volatile` of a parameter passed by value are its own
   * copy's and no part of that type: `f(int)`, `f(const int)` and
   * `f(volatile int)` declare one function. A pointer's or a reference's are
   * its object's, and are part of it. An array parameter is the pointer to
   * its element that it is passed as (`decayed`)
   */
  private static inFunctionType(
    parameter: IDeclaredParameter,
  ): IDeclaredParameter {
    const type = parameter.type;
    if (typeof type !== "string") return parameter;
    if (parameter.isArray === true) return CallReach.decayed(parameter, type);
    const isByValue =
      !CallReach.passesPointer(type) &&
      parameter.isReference !== true &&
      parameter.isNestedDeclarator !== true &&
      parameter.spelledPointer === undefined &&
      parameter.arrayTypedef === undefined;
    return isByValue
      ? { ...parameter, isConst: false, isVolatile: undefined }
      : parameter;
  }

  /**
   * An array parameter as its function's type has it: a pointer to its
   * element, so the first bound written is no part of it. `f(int v[4])`,
   * `f(int v[])` and `f(int* v)` declare one function, as `g[2][3]` and
   * `(*g)[3]` do, and `g[2][4]` another. One whose declarator nests, or
   * whose array a typedef names, already is what it declares
   */
  private static decayed(
    parameter: IDeclaredParameter,
    type: string,
  ): IDeclaredParameter {
    const sizes = parameter.arrayDimensions;
    if (
      sizes === undefined ||
      parameter.isNestedDeclarator === true ||
      parameter.arrayTypedef !== undefined
    ) {
      return parameter;
    }
    return sizes.length > 1
      ? {
          ...parameter,
          isNestedDeclarator: true,
          arrayDimensions: ["", ...sizes.slice(1)],
        }
      : CallReach.elementPointer(parameter, type);
  }

  /**
   * An array parameter as C passes it: a pointer to its element (C11
   * 6.7.6.3p7)
   */
  static elementPointer<TParameter extends { readonly type: unknown }>(
    parameter: TParameter,
    type: string,
  ): TParameter {
    return {
      ...parameter,
      type: `${type}*`,
      isArray: false,
      arrayDimensions: undefined,
    };
  }

  /**
   * Whether a call of `count` arguments can reach a function of these
   * parameters
   */
  static takes(
    parameters: readonly object[],
    isVariadic: boolean,
    count: number,
  ): boolean {
    return CallReach.overlap(CallReach.range(parameters, isVariadic), {
      least: count,
      most: count,
    });
  }

  /**
   * How many arguments a function of these parameters takes: every one
   * without a default argument, and no more than it declares unless it is
   * variadic
   */
  static range(
    parameters: readonly object[],
    isVariadic: boolean,
  ): IArgumentRange {
    // A C++ parameter records `hasDefault`; a C one never has a default
    const required = parameters.filter(
      (parameter) =>
        !("hasDefault" in parameter && parameter.hasDefault === true),
    ).length;
    return { least: required, most: isVariadic ? null : parameters.length };
  }

  /** Whether some count is in both ranges */
  static overlap(one: IArgumentRange, other: IArgumentRange): boolean {
    return (
      (one.most === null || other.least <= one.most) &&
      (other.most === null || one.least <= other.most)
    );
  }

  /**
   * The parameter argument `index` is written for: the first reached
   * overload's that declares one
   */
  static shapedFor<TParameter>(
    reached: readonly (readonly TParameter[])[],
    index: number,
  ): TParameter | undefined {
    for (const parameters of reached) {
      const parameter = parameters[index];
      if (parameter !== undefined) return parameter;
    }
    return undefined;
  }

  /**
   * The parameter argument `index` has to take: the one every reached
   * function declares for it, where they all declare the same. C++ picks
   * between `at(uint16_t)` and `at(uint16_t) const` by the object, and
   * between two functions that differ in another parameter by that one's
   * argument, so this argument is typed as one function's is. None where the
   * functions differ there, which C++ picks between by this argument. None
   * either where they write an array parameter with different bounds: those
   * are one type to C++, which picks by another argument, so no one bound is
   * the shape this argument has to have
   */
  static agreedAt<TParameter extends IDeclaredParameter>(
    reached: readonly (readonly TParameter[])[],
    index: number,
  ): TParameter | undefined {
    const [first, ...others] = reached.map((parameters) => parameters[index]);
    if (first === undefined) return undefined;
    const taken = CallReach.takenAs(first);
    return others.every(
      (other) => other !== undefined && CallReach.takenAs(other) === taken,
    )
      ? first
      : undefined;
  }

  /** A pointer parameter, which an argument written for it is passed to as a pointer */
  static passesPointer(type: string): boolean {
    return type.trim().endsWith("*");
  }
}

export default CallReach;
