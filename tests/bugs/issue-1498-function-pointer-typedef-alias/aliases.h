#ifndef ALIASES_H
#define ALIASES_H
#include <stdint.h>
typedef uint32_t (*operation_t)(uint32_t);
typedef operation_t operation_alias_t;
static inline uint32_t doubled(uint32_t v) { return v + v; }
static operation_alias_t g_alias = doubled;
static inline uint32_t apply(operation_alias_t operation, uint32_t v) {
    return operation(v);
}
#endif
