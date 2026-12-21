/** ADR-015: a namespace's body or a linkage block a C++ compilation opens */
interface IFrameworkNamespace {
  /**
   * The names its head gives, those of the namespaces around it a head
   * such as `namespace outer::vendor` names included
   */
  readonly names: readonly string[];
  /**
   * True but for an inline namespace and a linkage block: a use at file
   * scope finds the declarations in its body only by its names, and an
   * unnamed namespace has none, which leaves its declarations at file scope
   */
  readonly hides: boolean;
}

export default IFrameworkNamespace;
