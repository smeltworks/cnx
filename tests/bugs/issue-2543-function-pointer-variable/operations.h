#ifndef OPERATIONS_H
#define OPERATIONS_H
#include <stdint.h>
typedef uint32_t (*operation_t)(uint32_t);
static inline uint32_t doubled(uint32_t v) { return v + v; }
static uint32_t (*g_operation)(uint32_t) = doubled;
static operation_t g_typed = doubled;
static const char* (*g_name)(void);
#endif
