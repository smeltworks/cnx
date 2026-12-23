/**
 * ADR-015: true for a type's name a C++ compilation proves names no array,
 * where a use spells it as `qualified` says: after a qualifier's `::`, as
 * `vendor::count_t` does, or alone, as `count_t` does
 */
type TNamesNoArray = (name: string, qualified: boolean) => boolean;

export default TNamesNoArray;
