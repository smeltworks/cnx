/** ADR-015: a namespace's body or a linkage block a C++ compilation opens */
interface IFrameworkNamespace {
  /**
   * The names on the path from the scope its head is in to the namespace it
   * opens: those its head gives, as `outer` and `vendor` in
   * `namespace outer::vendor`, each inline namespace's a name is found
   * through, and an unnamed namespace's; none for a linkage block
   */
  readonly names: readonly string[];
  /**
   * True where a use in the scope around it finds the declarations in its
   * body only by its names: false where each namespace its head names is
   * inline, and for an unnamed namespace, whose declarations a
   * using-directive brings to the scope around it, and for a linkage block
   */
  readonly hides: boolean;
}

export default IFrameworkNamespace;
