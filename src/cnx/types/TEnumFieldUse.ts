/**
 * ADR-034 (#2583): what a chain does with a bitmap field typed by an enum, by
 * the step after the field's. `value` reads the enum. `bits` subscripts it
 * (`s.MODE[0]`, `s.MODE[0, 2]`): read, a bit of the clamped value; written,
 * an integer put into the enum (E0428). `length` measures it
 * (`s.MODE.type_bit_length`), or measures a subscript of it by its type or
 * memory (`s.MODE[0, 2].type_bit_length`), which reads none of its bits. A
 * subscript measured by its value (`s.MODE[0, 2].value_bit_length`) reads
 * the bits at run time, so it is `bits`.
 */
type TEnumFieldUse = "value" | "bits" | "length";

export default TEnumFieldUse;
