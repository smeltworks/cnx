#ifndef CPP_CALLEE_SPLIT_H
#define CPP_CALLEE_SPLIT_H
#include <stdint.h>
/* Nothing here is C++ syntax, so cnx reads this header as C. Each name has
   another parameter list in cpp-callee-split.hpp */
void split_fill(void);
void split_show(void);
/* Points to floats here, and to bytes in cpp-callee-split.hpp */
float *split_grab(void);
/* Points to floats in both headers */
float *split_hold(void);
/* Adds the four bytes it is handed */
uint32_t split_sum(const uint8_t cells[4]);
#endif
