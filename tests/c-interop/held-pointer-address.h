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

// A typedef of a struct with a body, its tag named by the parameter
typedef struct gauge_tag {
    int32_t level;
} Gauge;
Gauge *gauge_open(void);
int32_t gauge_reopen(struct gauge_tag **slot);

// A typedef of a pointer is one deep by its type: its address goes to a
// parameter that spells the pointer (`const char **`) or the typedef
// (`TaskHandle_t *`), and the value itself to one of its own type
typedef struct Task *TaskHandle_t;
TaskHandle_t task_create(void);
int32_t task_delete(TaskHandle_t *slot);
int32_t task_use(TaskHandle_t task);

typedef const char *text_t;
extern text_t name_text;
int32_t reset_text(const char **slot);
int32_t reset_alias(text_t *slot);
