#ifndef C_POINTER_SLOTS_H
#define C_POINTER_SLOTS_H

#include <stdint.h>

// A typedef of a pointer, and a C function that writes through one
typedef char *buffer_t;
int32_t fill(char *buffer);
int32_t fill_alias(buffer_t buffer);
int32_t reset_buffer(char **slot);

// An opaque handle, read by value and written through its address
typedef struct Dev Dev;
int32_t dev_use(Dev *device);
int32_t dev_open(Dev **slot);

#endif
