/** How many arguments a function takes, `most` null where it takes any more */
interface IArgumentRange {
  readonly least: number;
  readonly most: number | null;
}

export default IArgumentRange;
