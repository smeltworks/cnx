import type IAssignmentSyntax from "./syntax/IAssignmentSyntax";
import type IFunctionDeclarationSyntax from "./syntax/IFunctionDeclarationSyntax";
import type IVariableDeclarationSyntax from "./syntax/IVariableDeclarationSyntax";
import type TValueWindow from "./TValueWindow";
import type TExpressionOf from "./syntax/TExpressionOf";
import type IFunctionSymbol from "./symbols/IFunctionSymbol";
import type IPassedParameter from "./IPassedParameter";

/**
 * The syntax that sets the type a value is rendered against (#1991). 2.1's
 * walk records it; 2.2 spells each one as the C it renders expects.
 */
type TValueSite =
  | {
      readonly kind: "declaration";
      readonly declaration: IVariableDeclarationSyntax;
    }
  | {
      readonly kind: "assignment";
      readonly assignment: IAssignmentSyntax;
      /**
       * ADR-007: the window the value lands in -- the target's last step,
       * when that is a bit range or a slice -- or null when it lands in the
       * whole target or one element. Decided once, by 2.1's walk (#1754
       * review): `arr[0, 2][1]` writes one element, as 2.2 lowers it.
       */
      readonly window: TValueWindow | null;
    }
  | { readonly kind: "return"; readonly function: IFunctionDeclarationSyntax }
  | {
      readonly kind: "field";
      readonly initializer: TExpressionOf<"structInitializer">;
      readonly field: string;
      /**
       * The initializer builds a C header's struct, whose fields 2.1 types as
       * the header declares them (#2531): false for a cnx struct's, and for a
       * struct 2.1 cannot see. Decided once, by 2.1's walk, for every field
       * of the initializer (#1754 review)
       */
      readonly buildsHeaderStruct: boolean;
    }
  | {
      readonly kind: "argument";
      readonly call: TExpressionOf<"postfix">;
      /** The call's index among the chain's operations */
      readonly op: number;
      readonly argument: number;
      /**
       * The cnx function the call reaches, as 2.1's walk resolved it once;
       * null for a C function, a `safe_div` or a name nothing declares
       */
      readonly callee: IFunctionSymbol | null;
      /**
       * No declaration of the C function names a parameter for it: one of C's
       * `f()`, or behind the parameters of one that ends in `...`. C passes
       * the value in its own type then (C11 6.5.2.2p6), so no type is set for
       * it, not even the one the call's result lands in: it is evaluated on
       * its own (ADR-024, `IEvaluations.untypedArguments`)
       */
      readonly hasNoParameter: boolean;
      /**
       * The call reaches more than one function of a C or C++ header, an
       * overload set, and they differ in this argument's parameter, which
       * C++ picks from the argument. An argument whose operands name a type
       * is evaluated on its own there too (ADR-024,
       * `IEvaluations.passedTypes`); one whose numbers name none is written
       * for the overload that takes it (#1609). An argument every function
       * declares the same parameter for is typed by it
       */
      readonly reachesOverloadSet: boolean;
      /**
       * The parameter it is passed for when the call goes through a C
       * function pointer, which names no function; null for any other call,
       * and where the pointed-to function declares none for it. Decided once,
       * by 2.1's walk: 2.1 judges the argument by it and 2.2 plans it
       */
      readonly pointedParameter: IPassedParameter | null;
    }
  /** An assignment's target, whose indexes are written against no type */
  | { readonly kind: "target" }
  /** A subscript's index */
  | { readonly kind: "index" }
  /** An equality or relational operand, which no type is set for (#1032) */
  | { readonly kind: "comparison" };

export default TValueSite;
