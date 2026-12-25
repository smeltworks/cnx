import type IArrayTypedef from "./IArrayTypedef";
import type IHeaderTypeReading from "./IHeaderTypeReading";
import type IUnreadBitWidth from "./IUnreadBitWidth";
import type TEssentialCategory from "./TEssentialCategory";
import type TOverflowBehavior from "./TOverflowBehavior";
import type TValueBinding from "./TValueBinding";
import type IOverflowBounds from "./IOverflowBounds";

/**
 * What kind of expression produced an operand's type (#1668). The typer
 * reports it; each consuming rule decides what the form means for it, so no
 * policy hides inside the typer.
 */
type TOperandForm =
  /** A variable, parameter, `for` variable, field, element or member */
  | { readonly kind: "declared" }
  | { readonly kind: "call" }
  | {
      readonly kind: "literal";
      readonly literal: "integer" | "float" | "bool" | "char";
      /** A minus applied to the literal itself, `-5` (not `-(5 + a)`) */
      readonly negated: boolean;
      /**
       * Whether a suffix gives it its type, `5u8` or `2.5f64`. An unsuffixed
       * literal has none of its own: it takes the type its expression is
       * evaluated at (ADR-024), so `typeName` is only C's default for it
       */
      readonly suffixed: boolean;
    }
  | {
      readonly kind: "cast";
      /** A literal cast with no modifier of its own, `(u8)1` (ADR-044) */
      readonly ofLiteral: boolean;
    }
  /**
   * A bit range of a scalar, `x[0, 8]`; the width when it folds. `x[3]` is
   * `x[3, 1]`, a range one bit wide, typed `bool` (ADR-007 §1)
   */
  | { readonly kind: "bitRange"; readonly width: number | null }
  /** An applied `||`, `&&`, `=`, `!=`, `<`, `>`, `<=`, `>=`, or `!` */
  | { readonly kind: "boolean" }
  /** An arithmetic or bitwise combination, with its value leaves */
  | {
      readonly kind: "composite";
      readonly leaves: ReadonlyArray<IOperandType | null>;
    }
  | {
      readonly kind: "ternary";
      readonly arms: readonly [IOperandType | null, IOperandType | null];
    }
  /** `Enum.MEMBER`, however qualified */
  | { readonly kind: "enumMember" }
  /**
   * A C or C++ header's value. `indeterminate`: a C++ overload set whose
   * return categories disagree, so the call's category is unknown here.
   */
  | { readonly kind: "foreign"; readonly indeterminate: boolean }
  /**
   * A header macro whose replacement tokens are not a literal expression --
   * a call, a cast, a pointer dereference -- so it has no type cnx can
   * read (#1688, ADR-024)
   */
  | { readonly kind: "unreadableMacro" };

/**
 * The value type of one operand, as the one operand typer decided it
 * (#1668). Facts only: every rule that reads it applies its own policy.
 */
interface IOperandType {
  /**
   * The one spelling of the value's type after every applied subscript --
   * `u32`, `f32`, `bool`, `char`, `string<8>`, a struct's or enum's C name.
   * Null when the operand has a category but no single type (a C
   * `int_fast16_t`, a mixed composite).
   */
  readonly typeName: string | null;
  /**
   * The C type a header spelled for an integer or float whose width cnx
   * does not fix: one the target's data model sizes (`size_t`, `long`,
   * `double`) or none does (`int_fast16_t`). Null for a cnx value and for
   * a fixed-width spelling, which `typeName` says the same way on every
   * target. It is how the value's type is named when output must not depend
   * on the target (#1760 review): what an unfixed-width bit write casts back
   * to, and what an assignment's value is rendered against.
   */
  readonly cType: string | null;
  /** Dimensions still to subscript, leading first; empty for a scalar */
  readonly dimensions: ReadonlyArray<number | string>;
  /** Where the type is an array of a struct with no name, the typedef that names it (#1609) */
  readonly arrayTypedef?: IArrayTypedef;
  readonly category: TEssentialCategory;
  /** An integer's width in bits; null when unknown or not an integer */
  readonly bitWidth: number | null;
  /** `N` of a `string<N>` value */
  readonly stringCapacity: number | null;
  /** The enum's C name, for a value of a named cnx enum */
  readonly enumTypeName: string | null;
  /** The bitmap's C name, for a whole bitmap value */
  readonly bitmapTypeName: string | null;
  /**
   * The struct's name, for a value of a struct type: a cnx struct or a
   * header's, never a bitmap or a C++ class (#1498). An array of them keeps
   * it, as `enumTypeName` does; a whole struct value has no dimensions
   */
  readonly structTypeName: string | null;
  /**
   * The handle's type name, for a value of a C type its headers declare no
   * fields of (ADR-030): C holds it through a pointer. An array of them
   * keeps it, as `structTypeName` does (#1498)
   */
  readonly handleTypeName: string | null;
  /**
   * ADR-029: the function that is the value's type, for a value 1.4 settled
   * as a callback (#1984) -- read off its `TType`, never its name
   */
  readonly callbackTypeName: string | null;
  /**
   * ADR-044 overflow behavior: a named variable's, parameter's or member's,
   * a struct field's own (#1411), an element's array's (#1887), a cnx call's
   * return type's, or a cast's own else its operand's (#1703). A
   * C header's value or call carries none.
   */
  readonly overflow: TOverflowBehavior | null;
  /**
   * ADR-044: the bounds of a bounded `overflow`, as 1.4 settled them, taken
   * with it from the same declaration, field, result or cast -- never set
   * apart from `overflow`. Null for a bare modifier and for none.
   */
  readonly overflowBounds: IOverflowBounds | null;
  /** Evaluating it calls a function, or reads a volatile declaration, an atomic one included (ADR-049) */
  readonly hasSideEffect: boolean;
  /**
   * Reading or writing it is a `volatile` access: a declaration's, a
   * typedef's, a field's or its array's (#2238). Unlike `hasSideEffect`, an
   * index's or a call's side effect does not set it
   */
  readonly volatileAccess: boolean;
  /**
   * A cnx declaration names a header's type the typer cannot read (#2497): a
   * C pointer or function-pointer typedef, or a C++ template's instance
   * (`Vector<uint32_t>`). Set once, where the declaration is typed, and kept
   * through a field, a scope member and a call's result. Absent otherwise
   */
  readonly unreadHeaderType?: true;
  /**
   * #1498 review: an array's element is a C pointer, or a C++ reference,
   * whose target cnx does not read -- a header's `int *slots[2]`, an array
   * of a pointer typedef (`typedef int *IntPtr`) -- as the walk of a
   * header's type found it. A single one is typed by no walk. Absent
   * otherwise, an element of a type cnx does not read at all included (one
   * a macro names, a C++ template's instance), which C judges
   */
  readonly cPointer?: true;
  /**
   * A value of a C++ class, or of a struct a C++ header declares, as the walk
   * of the header's type found it: its subscript is its own `operator[]`,
   * which C++ reads. An array of them keeps it. Absent otherwise
   */
  readonly cppClass?: true;
  /**
   * #1498: a function as C holds it, other than a cnx callback (which is
   * `callbackTypeName`): a C or C++ header's function named without a call
   * after it, a value of a C function-pointer type -- a header's variable
   * or field, or a cnx declaration of a header's typedef (#2065, #2543) --
   * or an ISR (ADR-040). It converts to no number. Absent otherwise
   */
  readonly functionPointer?: true;
  /**
   * A header bit-field whose type says neither `signed` nor `unsigned`, so
   * the C compiler chooses whether it is signed (ADR-072 ruling 20)
   */
  readonly signChosenByCompiler: boolean;
  /**
   * A header bit-field whose width cnx cannot read, `f : sizeof(int)`, so it
   * has no range a value could be judged by (#2494)
   */
  readonly bitWidthUnread: boolean;
  /** Why, when `bitWidthUnread` (#2484 review) */
  readonly bitWidthUnreadWhy?: IUnreadBitWidth;
  /**
   * #2531: the header struct the value is, as the file that declared the
   * value reads it, fields and all. Set where a cnx declaration's recorded
   * reading types the value, and kept through its fields, elements and calls,
   * so no member step looks the struct up again in this file's headers, which
   * may declare it differently. Absent for a value this file's own headers
   * type
   */
  readonly header?: IHeaderTypeReading;
  readonly form: TOperandForm;
  /** For a name-rooted operand, what the root name binds to */
  readonly binding: TValueBinding | null;
}

export default IOperandType;
