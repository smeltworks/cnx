import type TFrameworkFlow from "./TFrameworkFlow";

/**
 * ADR-015: a loop. Each time round runs `test`, when `testFirst`, then
 * `body`, then `step`, then `test`, when not `testFirst`; the loop ends where
 * `test` may end it, or a `break` does. A null `test` never ends it.
 */
interface IFrameworkLoop {
  readonly kind: "loop";
  readonly test: TFrameworkFlow | null;
  readonly testFirst: boolean;
  readonly body: TFrameworkFlow;
  readonly step: TFrameworkFlow;
}

export default IFrameworkLoop;
