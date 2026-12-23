#ifndef C_ELEMENTS_H
#define C_ELEMENTS_H
#include <stdint.h>
typedef int *IntPtr;
typedef uint32_t (*operation_t)(uint32_t);
typedef operation_t operation_alias_t;
#define VENDOR_INT unsigned short
typedef VENDOR_INT vendor_count_t;
extern IntPtr g_sources[4];
extern int *g_slots[2];
extern operation_alias_t g_callbacks[2];
extern vendor_count_t g_counts[2];
extern char *g_names[2];
#endif
