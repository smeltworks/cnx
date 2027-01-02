/**
 * A header with an assertion between its declarations. `static_assert` is a
 * keyword in C++ and in C23, and a macro of <assert.h> in C11. C's grammar
 * reads none of them: to it this is a call at file scope.
 */
#ifndef UNREADABLE_ASSERTED_H
#define UNREADABLE_ASSERTED_H

#include <stdint.h>

/* `value` plus one */
uint32_t asserted_next(uint32_t value);

static_assert(sizeof(uint32_t) == 4U, "uint32_t is four bytes");

/* `value` doubled, behind the assertion */
uint32_t asserted_twice(uint32_t value);

#endif /* UNREADABLE_ASSERTED_H */
