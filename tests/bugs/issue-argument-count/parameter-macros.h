#ifndef PARAMETER_MACROS_H
#define PARAMETER_MACROS_H

#include "parameter-lists.h"

/* A list that spells one parameter and has two. The macro is gone after it */
#define LIST_TAIL , uint32_t second
static inline uint32_t tail_joined(uint32_t first LIST_TAIL) {
  return (first * 10u) + second;
}
typedef uint32_t (*tail_joined_t)(uint32_t first LIST_TAIL);
#undef LIST_TAIL

/* A list that spells one, of a macro that is two parameters, or none */
static inline uint32_t pair_joined(LIST_PAIR) { return (first * 10u) + second; }
static inline uint32_t none_joined(LIST_NONE) { return 6u; }

/* A macro that is a type, or nothing beside one, leaves the count certain */
static inline uint32_t counted_joined(LIST_COUNT first,
                                      LIST_INPUT uint32_t second) {
  return ((uint32_t)first * 10u) + second;
}
typedef uint32_t (*counted_joined_t)(LIST_COUNT first,
                                     LIST_INPUT uint32_t second);

#endif
