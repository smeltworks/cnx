import type TSubscriptKind from "./TSubscriptKind";

/**
 * ADR-007: a window an assignment writes its value into -- a bit range or a
 * slice that is the target's last step, whose width ADR-007 judges (#1754
 * review). A range before the last step is no window: the value lands in
 * what the last step writes.
 */
type TValueWindow = Exclude<TSubscriptKind, "array_element" | "not_indexable">;

export default TValueWindow;
