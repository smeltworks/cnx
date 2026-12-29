/**
 * The order a run reaches the text of its cnx files: the order the text has
 * when every `#include` is replaced by the file it names, each file once.
 *
 * A file's includes come before its declarations (an `#include` after one is
 * a parse error), so a file follows every file it includes, and its includes
 * keep the order it names them in.
 *
 * ADR-016: the first part of a scope in this order is the scope's home.
 */
class ReachOrder {
  /**
   * @param roots the files the run starts from, in the order it starts them
   * @param includesByFile each file's direct `.cnx` includes, in source order
   */
  static of(
    roots: readonly string[],
    includesByFile: ReadonlyMap<string, readonly string[]>,
  ): string[] {
    const order: string[] = [];
    const reached = new Set<string>();
    const visit = (file: string): void => {
      // Marked before its includes are read, as an include guard does: a file
      // that includes its includer is not read a second time.
      if (reached.has(file)) return;
      reached.add(file);
      for (const included of includesByFile.get(file) ?? []) {
        visit(included);
      }
      order.push(file);
    };
    for (const root of roots) {
      visit(root);
    }
    return order;
  }
}

export default ReachOrder;
