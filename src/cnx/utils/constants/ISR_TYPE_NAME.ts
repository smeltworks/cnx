/**
 * ADR-040: the name of the built-in interrupt handler type, `void (*)(void)`,
 * which cnx and the C it generates both spell `ISR`. The one spelling every
 * site that recognizes the built-in compares with (#1498 review).
 */
const ISR_TYPE_NAME = "ISR";

export default ISR_TYPE_NAME;
