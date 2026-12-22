#ifndef SLOTS_H
#define SLOTS_H
#include <stdint.h>

/* #2774: two function types one parameter's const apart are two types */
typedef uint8_t (*Callback)(int32_t, const char *);
typedef uint8_t Same(int32_t, const char *);   /* the callback's own type */
typedef uint8_t Other(int32_t, char *);        /* one const apart */
typedef uint8_t Different(int32_t, int16_t *); /* further apart */

uint8_t c_report(int32_t code, const char *text);
void take_same(Same **slot);
void take_other(Other **slot);
void take_different(Different **slot);

#endif
