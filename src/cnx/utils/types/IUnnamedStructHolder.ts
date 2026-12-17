/**
 * What holds a struct a header writes with no name, which a message names
 * it by (#2602): the field whose type it is, or the place a program writes,
 * a header variable such as `loose` or an element such as `rows[0]`
 */
interface IUnnamedStructHolder {
  readonly kind: "field" | "place";
  readonly name: string;
}

export default IUnnamedStructHolder;
