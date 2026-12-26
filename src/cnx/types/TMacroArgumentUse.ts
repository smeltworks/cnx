/**
 * What a function-like macro makes of its arguments: a "value", `((x) * 2)`;
 * or "text", which `#` quotes or `##` joins to a name, `port_##n`, so that a
 * number's suffix would become part of it
 */
type TMacroArgumentUse = "value" | "text";

export default TMacroArgumentUse;
