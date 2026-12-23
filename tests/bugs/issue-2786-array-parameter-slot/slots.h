#ifndef SLOTS_H
#define SLOTS_H
#include <stdint.h>

/* #2786: C reads an array parameter as a pointer to its element (C11
   6.7.6.3p7), so each slot below holds its callback's own type */
typedef uint8_t (*Callback)(int32_t *values);
typedef uint8_t Handler(int32_t values[2]);          /* Callback's type */
typedef uint8_t (*ArrayCallback)(int32_t values[2]); /* Callback itself */
typedef uint8_t (*RowsCallback)(int32_t (*rows)[3]);
typedef uint8_t Grid(int32_t grid[2][3]);            /* RowsCallback's type */

uint8_t c_first(int32_t *values);
uint8_t c_first_row(int32_t (*rows)[3]);
void take_slot(Handler **slot);
void take_array_slot(ArrayCallback *slot);
void take_grid(Grid **slot);
uint8_t c_call(Callback callback);          /* calls it with values of its own */
uint8_t c_call_rows(RowsCallback callback); /* calls it with rows of its own */

#endif
