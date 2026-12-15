// Helper (not a test): parameters one pointer deeper than a held pointer,
// spelled through a typedef or a struct tag that is not the typedef's name
#pragma once
#include <stdint.h>

typedef void Handler(int32_t);
typedef Handler HandlerAlias;
int32_t store_alias(HandlerAlias **slot);

typedef struct sensor_tag Sensor;
Sensor *sensor_open(void);
int32_t sensor_reopen(struct sensor_tag **slot);

// NEGATIVE CONTROL: a parameter of the handle's own type takes it as written
int32_t sensor_peek(Sensor *sensor);
