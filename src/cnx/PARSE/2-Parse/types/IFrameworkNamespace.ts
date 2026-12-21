/** ADR-015: a namespace's body or a linkage block a C++ compilation opens */
interface IFrameworkNamespace {
  /**
   * The names its head gives, those of the namespaces around it a head
   * such as `namespace outer::vendor` names included
   */
  readonly names: readonly string[];
  /**
   * True where a use at file scope finds none of its declarations by their
   * names alone: a named namespace's that is not inline
   */
  readonly hides: boolean;
}

export default IFrameworkNamespace;
