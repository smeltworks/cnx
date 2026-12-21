#ifndef OPERATIONS_H
#define OPERATIONS_H
#include <stdint.h>
typedef uint32_t (*operation_t)(uint32_t);
extern int64_t (*g_readers[2])(void);
extern operation_t g_operations[2];
#endif
