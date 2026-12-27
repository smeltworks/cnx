import type IArrayTypedef from "./IArrayTypedef";
import type IHeaderFieldReading from "./IHeaderFieldReading";
import type TEssentialCategory from "./TEssentialCategory";
import type TCSymbol from "./symbols/c/TCSymbol";
import type TCppSymbol from "./symbols/cpp/TCppSymbol";

/**
 * A header's type named in a cnx declaration, as the file that wrote the
 * declaration reads it (#2531): the declaration that file's own headers make
 * of the name, its typedefs followed to the type they name in the same
 * headers. 1.4 Resolve records it on the settled type, once, and every file
 * that reads the declaration takes it. Looking the name up again in the
 * reading file's headers takes whichever declaration the build read first,
 * where two headers declare the name differently.
 */
interface IHeaderTypeReading {
  /**
   * The type the typedefs name: an integer, a float, an enum or a struct.
   * Null where the walk names none -- a pointer typedef (#2497), or a type
   * cnx does not read.
   */
  readonly element: {
    readonly typeName: string | null;
    readonly category: TEssentialCategory;
    readonly bitWidth: number | null;
    /** The struct's name, where the element is a struct value (#1498) */
    readonly structTypeName: string | null;
    /** The handle's name, where the element is an opaque C type (ADR-030) */
    readonly handleTypeName: string | null;
    /** Where the element is a C++ class, or a struct a C++ header declares */
    readonly cppClass?: true;
  } | null;
  /** The dimensions the typedefs add: `typedef uint8_t buf_t[4]` adds 4 */
  readonly dimensions: ReadonlyArray<number | string>;
  /** Where the type is an array of a struct with no name, the typedef that names it (#1609) */
  readonly arrayTypedef?: IArrayTypedef;
  /** Whether a typedef on the way is `volatile`, so each read has a side effect */
  readonly volatile: boolean;
  /** The spelling that named an integer or float whose width cnx does not fix */
  readonly spelling: string | null;
  /** The spelling the element was named by, typedefs followed to it */
  readonly named: string | null;
  /** ADR-058: the bits of one value of the type; null where cnx fixes none */
  readonly bits: number | null;
  /** ADR-058: a header struct's field count; null for any other type */
  readonly fieldCount: number | null;
  /**
   * Whether the typedefs name a struct, a union or an opaque type: one with
   * members, though an opaque one lists none
   */
  readonly namesStruct: boolean;
  /**
   * Where the typedefs name a type no value has, which: `void`, or a function
   * type (`typedef uint8_t Fn(int)`, not a pointer to one); null otherwise
   */
  readonly noValue: "void" | "function" | null;
  /**
   * Whether the typedefs name a C pointer, or a C++ reference, whose target
   * cnx does not read: `typedef int *IntPtr` (#2497). False for any other
   * type, one cnx does not read at all included -- what a macro names, a
   * C++ template's instance -- which only C can judge (#1498 review)
   */
  readonly pointer: boolean;
  /**
   * Where the typedefs name a function pointer (`typedef float
   * (*getter_t)(void)`), what calling a value of it gives, read in the same
   * headers; null for any other type (#1498)
   */
  readonly call: IHeaderTypeReading | null;
  /**
   * The fields of the struct the typedefs name, each read in the same
   * headers, so a field of the value is the field the declaring file reads.
   * Null for a type that is no struct, and for one those headers declare no
   * fields of: opaque there. Null for a typedef array too, even of structs:
   * its element's are in `each`, which `HeaderReading.elementOf` reaches.
   */
  readonly fields: ReadonlyArray<IHeaderFieldReading> | null;
  /**
   * Whether `fields` is every member the struct declares, so a name it does
   * not list is no member of it. False where `fields` is null, for a C
   * struct with a member its header's text did not show (one with no name,
   * one a macro writes), and for a C++ class.
   */
  readonly membersListed: boolean;
  /**
   * Whether the struct the typedefs name is a union, C's or C++'s, whose
   * members share one storage: a value gives one of them, and a write of one
   * is a write of all of it. False for any other type.
   */
  readonly isUnion: boolean;
  /**
   * The struct's declaration in the header `fields` are read from, so a
   * diagnostic about them names where they are declared, however the
   * reading file reaches that header. Null where `fields` is null.
   */
  readonly declaration: TCSymbol | TCppSymbol | null;
  /**
   * The header `fields` are read from, which an error about them names: a
   * struct a header nests with no name has one but no `declaration`. Null
   * where `fields` is null.
   */
  readonly header: string | null;
  /**
   * One element of a typedef array, read in the same headers: `uint16_t` of
   * `typedef uint16_t buf_t[4]`, which a field of the type is measured by,
   * one element at a time. Null where the typedefs add no dimensions.
   */
  readonly each: IHeaderTypeReading | null;
}

export default IHeaderTypeReading;
