/**
 * A value C holds as a pointer: its C type, and how many pointers deep C
 * holds it (#2774, #2777). 2.1 decides it once for each argument (#2776
 * review), and E0895 and 2.2's `&` both read that one answer.
 */
interface IHeldCPointer {
  /** As C spells it: `Dev`, `const char*`, `Handler` */
  readonly cType: string;
  /** At least 1: what its type spells, or what its holder makes it */
  readonly depth: number;
}

export default IHeldCPointer;
