/** A variable a C or C++ header declares, as a program names it */
interface IHeaderVariable {
  /** The name C knows it by */
  readonly name: string;
  /** Its type as the header spells it: `const char *`, `Dev *` */
  readonly type: string;
}

export default IHeaderVariable;
