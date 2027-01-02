#ifndef CALLBACK_OVERLOADS_PICKED_SPLIT_HPP
#define CALLBACK_OVERLOADS_PICKED_SPLIT_HPP
#include <stdint.h>
/* A namespace is C++ syntax, so cnx reads this header as C++ */
namespace overloads_split {
const uint64_t PICKED = 1U;
}
/* A second parameter list of a name the C header declares: an overload */
uint64_t overloads_split_pick(int which);
/* The C header's own parameter list again: one function, declared twice */
uint64_t overloads_split_both(void);
#endif
