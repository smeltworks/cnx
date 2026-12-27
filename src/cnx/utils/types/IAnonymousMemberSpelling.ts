/**
 * One member of a struct or union with no tag, as the text that names it
 * spells the member: its type, and its declarator's shape, which tells two
 * such structs apart where only an array's length or a `*` differs
 */
interface IAnonymousMemberSpelling {
  readonly type: string;
  /** Null for a member with no declarator: an unnamed struct or union */
  readonly declarator: {
    readonly name: string | null;
    readonly pointerLevels: ReadonlyArray<readonly string[]>;
    readonly arrayDimensions: readonly (number | string)[];
    readonly functionPointerParams: string | null;
    /** What stands around a pointer to a function that returns one */
    readonly returned?: { readonly before: string; readonly after: string };
    readonly bitWidth?: number | string;
  } | null;
}

export default IAnonymousMemberSpelling;
