/**
 * How many arguments C may read one written argument as, by the macro it
 * names (E0982): "one"; "optional", one where the use passes the macro
 * something and maybe none where it does not, `SAME()` under
 * `#define SAME(x) x`; or "any" number, `#define PAIR 1, 2`
 */
type TMacroArgumentCount = "one" | "optional" | "any";

export default TMacroArgumentCount;
