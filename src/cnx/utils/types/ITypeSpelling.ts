/** One spelling of a C type on its typedef chain */
interface ITypeSpelling {
  readonly text: string;
  /**
   * Whether a typedef followed to reach it was declared const (`typedef
   * const char* text_t`, whose `const` 1.3 keeps apart from the type)
   */
  readonly typedefConst: boolean;
  /**
   * Whether the one typedef that names it was declared const: for a pointer
   * spelling (`typedef const char* text_t`), what it points to is const; a
   * `const` on a typedef of that typedef is the pointer's own (#2541)
   */
  readonly namingTypedefConst: boolean;
  /** Whether a typedef followed to reach it names a function type (#2774) */
  readonly isFunctionType: boolean;
}

export default ITypeSpelling;
