#ifndef DRIVER_H
#define DRIVER_H
#include <stdint.h>
typedef struct {
    float (*read)(int32_t channel);
} Driver;
extern Driver drv;
#endif
