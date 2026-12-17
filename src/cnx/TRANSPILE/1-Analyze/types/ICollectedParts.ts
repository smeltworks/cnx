/** The parts of a variable as `VariableParts` collects them, path by path */
interface ICollectedParts {
  readonly parts: string[];
  readonly bounded: Set<string>;
  readonly undefinable: Map<string, string>;
}

export default ICollectedParts;
