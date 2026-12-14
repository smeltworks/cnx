import type TDefinitionPlace from "./TDefinitionPlace";

/**
 * ADR-015: a part every way out of a function leaves defined, or one some
 * way out leaves undefined. A part with no exit is as the caller passed it.
 */
interface IDefinitionExit {
  readonly place: TDefinitionPlace;
  readonly path: string;
  readonly defined: boolean;
}

export default IDefinitionExit;
