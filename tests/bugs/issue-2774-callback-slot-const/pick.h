#ifndef PICK_H
#define PICK_H
#include <stdint.h>

/* #2774: g++ picks pick(Callback) for a callback passed as it is, and
   pick(void*) for its address */
typedef uint8_t Other(int32_t, char *);
typedef uint8_t (*Callback)(int32_t, const char *);

uint8_t pick_report(int32_t code, const char *text);
int32_t pick(Other **other);
int32_t pick(Callback callback);
int32_t pick(void *anything);

#endif
