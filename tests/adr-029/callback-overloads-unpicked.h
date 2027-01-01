#ifndef CALLBACK_OVERLOADS_UNPICKED_H
#define CALLBACK_OVERLOADS_UNPICKED_H
#include <stdint.h>
/* Overloads, which only C++ compiles: cnx reads the header as C (#2780) */
uint64_t overloads_unpicked_first(void);
uint64_t overloads_unpicked_first(int which);
uint64_t overloads_unpicked_second(void);
uint64_t overloads_unpicked_second(int which);
/* No overload of this name returns what the callback type does */
uint8_t overloads_unpicked_narrow(void);
uint8_t overloads_unpicked_narrow(int which);
uint64_t overloads_unpicked_single(void);
#endif
