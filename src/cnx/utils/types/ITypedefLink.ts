/** One typedef on a type's chain, and the type it declares */
interface ITypedefLink {
  /** The type the typedef declares: `const char*` for `text_t` */
  readonly type: string;
  /**
   * Whether the typedef was declared const. 1.3 keeps a leading `const`
   * apart from `type`: `typedef const char* text_t`
   */
  readonly isConst: boolean;
  /** Whether the pointer the typedef spells is itself const: `char* const` */
  readonly isConstPointer: boolean;
  /** `typedef char *names_t[4]` is an array of four `char*` */
  readonly arrayDimensions: ReadonlyArray<number | string>;
  /**
   * Whether the typedef names a function type, `typedef uint8_t
   * Handler(int32_t)`, which 1.2 decides from its declarator
   */
  readonly isFunctionType: boolean;
}

export default ITypedefLink;
