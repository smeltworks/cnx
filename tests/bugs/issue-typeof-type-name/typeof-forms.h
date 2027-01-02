/**
 * Declarations whose type is written with GNU C's `__typeof__` of a type
 * name. Each stands in front of other declarations, which a reader that
 * takes the operand for an expression alone loses. Each type name has a
 * qualifier, for a typedef's name alone reads as an expression too.
 */
#ifndef TYPEOF_TYPE_NAME_FORMS_H
#define TYPEOF_TYPE_NAME_FORMS_H

#include <stdint.h>

/* `value` plus one */
uint32_t typeof_next(__typeof__(const uint32_t) value);

extern __typeof__(const uint32_t) typeof_total;

/* `value` doubled, by the keyword's other spelling */
uint32_t typeof_twice(__typeof(const uint32_t) value);

/* The type of an expression, which the grammar read before */
uint32_t typeof_of_value(__typeof__(1U + 1U) value);

/* Stands behind all of them */
uint32_t typeof_last(void);

#endif /* TYPEOF_TYPE_NAME_FORMS_H */
