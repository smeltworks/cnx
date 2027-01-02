#ifndef CPP_CALLEE_SPLIT_HPP
#define CPP_CALLEE_SPLIT_HPP
#include <stdint.h>
/* A namespace is C++ syntax, so cnx reads this header as C++ */
namespace callee_split {
const uint32_t FILLED = 7U;
}
/* An overload of the C header's name that writes through its parameter */
void split_fill(uint32_t *out);
/* One that only reads through it */
void split_show(const uint32_t *value);
/* An overload that returns another pointer than the C header's */
uint8_t *split_grab(int which);
/* One that returns the C header's pointer */
float *split_hold(int which);
#endif
