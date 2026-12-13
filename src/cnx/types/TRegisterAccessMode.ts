/**
 * ADR-004: a register member's access modifier.
 *
 * #1450: this union was spelled out in two places — `IRegisterMemberSymbol.access`
 * and a local `TAccessMode` in `RegisterCollector` — so adding a sixth modifier
 * meant editing both, and a collector that accepted one the symbol could not
 * hold would have type-checked at neither site until the value flowed between
 * them.
 *
 * The MEANING of these values is `utils/RegisterAccessMode`, one row per
 * value, which answers how a write of each is emitted (ADR-072 Part 2 adds
 * `w0c`). Its table is keyed by this union, so a value added here without a
 * row there fails to type-check. The two are deliberately apart: a type
 * every layer holds carries no predicate only some of them need.
 */
type TRegisterAccessMode = "rw" | "ro" | "wo" | "w1c" | "w0c" | "w1s";

export default TRegisterAccessMode;
