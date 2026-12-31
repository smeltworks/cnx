/**
 * A chain of declarations as a diagnostic says it (ADR-030): calls that lead
 * back to their function, structs that hold each other, variables declared
 * from each other. Each name is the one its author wrote (#2116).
 */
class ChainText {
  /**
   * `'A' holds 'B', which holds 'A'`: each name doing `verb` to the next
   *
   * @param names two names or more, in the order the chain is followed
   */
  static of(names: readonly string[], verb: string): string {
    const [first, ...rest] = names.map((name) => `'${name}'`);
    return `${first} ${verb} ${rest.join(`, which ${verb} `)}`;
  }
}

export default ChainText;
