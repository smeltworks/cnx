#ifndef OPS_H
#define OPS_H
#include <stdint.h>
typedef uint32_t (*op_fn)(uint32_t);
static inline uint32_t twice(uint32_t v) { return v + v; }
static uint32_t (*g_op)(uint32_t) = twice;
static op_fn g_typed = twice;
static inline uint32_t run_op(void) { return g_op(4); }
static inline uint32_t run_typed(void) { return g_typed(4); }
#endif
