/**
 * ADR-010: a compile command's arguments for preprocessing its file, or the
 * first one cnx does not know to be safe to run, which is E0974's
 */
type TPreprocessingFlags =
  | { readonly kind: "kept"; readonly args: readonly string[] }
  | { readonly kind: "refused"; readonly argument: string };

export default TPreprocessingFlags;
