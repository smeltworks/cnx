#ifndef CHOOSE_H
#define CHOOSE_H
#include <stdint.h>

/* #2774: no overload of choose takes a Callback, as it is or by its address;
   settle(Callback) takes it as it is */
typedef uint8_t Other(int32_t, char *);
typedef uint8_t Different(int32_t, int16_t *);
typedef uint8_t (*Callback)(int32_t, const char *);

uint8_t c_report(int32_t code, const char *text);
int32_t choose(Other **other);
int32_t choose(Different **different);
int32_t settle(Other **other);
int32_t settle(Callback callback);

#endif
