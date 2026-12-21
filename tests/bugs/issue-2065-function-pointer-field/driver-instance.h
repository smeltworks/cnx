#ifndef DRIVER_INSTANCE_H
#define DRIVER_INSTANCE_H
#include <stdint.h>
typedef struct {
    float (*read)(int32_t channel);
} Device;
static Device device;
#endif
