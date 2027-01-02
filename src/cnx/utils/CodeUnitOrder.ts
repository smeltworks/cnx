/**
 * The order a bare `.sort()` gives strings, named: by UTF-16 code unit. Not
 * `localeCompare`, which would make a list's order depend on the reader's
 * locale.
 */
class CodeUnitOrder {
  static compare(left: string, right: string): number {
    return Number(left > right) - Number(left < right);
  }
}

export default CodeUnitOrder;
