/**
 * A struct or union a C type spells with no tag, `const struct { uint8_t a; }`:
 * the text it is named by, and what stands outside its braces
 */
interface IAnonymousStructSpelling {
  /** `struct { uint8_t a; }`, the only name it has */
  readonly name: string;
  /** What qualifies it, or points to it: `const `, `*` */
  readonly outside: string;
}

export default IAnonymousStructSpelling;
