/**
 * ADR-015: where a way through a function goes on, other than to the next
 * flow: out of the loop or switch it is in (`break`), round its loop again
 * (`continue`), out of the function (`end`), or in at a case of its switch
 * (`case`)
 */
interface IFrameworkMark {
  readonly kind: "break" | "continue" | "end" | "case";
}

export default IFrameworkMark;
