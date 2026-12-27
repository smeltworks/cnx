/**
 * #2473 review: which of a C or C++ callee's overloads a call reaches, and the
 * parameter each argument is written for. 2.2 writes an argument for that
 * parameter -- by its address for a pointer -- and 2.1's write and read-only
 * checks judge the overloads an argument so written can reach, so the two
 * passes read one answer.
 */
import type IArgumentRange from "./types/IArgumentRange";

/** What `cOverloads` reads of a C function's declaration */
interface ICDeclaredFunction {
  readonly parameters?: readonly object[];
  readonly isVariadic?: boolean;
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
  static cOverloads<TFunction extends ICDeclaredFunction>(
    declarations: readonly TFunction[],
    cppMode: boolean,
  ): TFunction[] {
    if (!cppMode) {
      const prototype =
        declarations.find((declared) => declared.parameters !== undefined) ??
        declarations[0];
      return prototype === undefined ? [] : [prototype];
    }
    const seen = new Set<string>();
    return declarations.filter((declared) => {
      const key = CallReach.parameterList(declared);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  /** A declaration's parameter list, its names left out: what tells overloads apart */
  private static parameterList(declared: ICDeclaredFunction): string {
    return JSON.stringify(
      [declared.isVariadic === true, declared.parameters ?? []],
      (key, value: unknown) => (key === "name" ? undefined : value),
    );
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

  /** A pointer parameter, which an argument written for it is passed to as a pointer */
  static passesPointer(type: string): boolean {
    return type.trim().endsWith("*");
  }
}

export default CallReach;
