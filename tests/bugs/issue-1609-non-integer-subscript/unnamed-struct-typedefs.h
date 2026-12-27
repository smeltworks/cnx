#ifndef UNNAMED_STRUCT_TYPEDEFS_H
#define UNNAMED_STRUCT_TYPEDEFS_H

#include <stdint.h>

/* A register block reached only through a pointer: nothing names the struct */
typedef volatile struct {
    uint32_t control;
    uint32_t status;
} *uart_regs_t;

/* An array of three. A member's `*` and `volatile` are not the array's. */
typedef struct {
    const char *name;
    volatile uint32_t level;
} sensors_t[3];

/* The second declarator names the struct; the others are spelled by it */
typedef struct {
    const char *name;
    uint32_t id;
} *device_ref_t, device_t, device_pair_t[2];

typedef struct {
    uart_regs_t regs;
    sensors_t sensors;
} board_t;

static inline uart_regs_t open_uart(void) {
    static volatile uint32_t cells[4] = {1, 2, 3, 4};
    return (uart_regs_t)(void *)cells;
}

static inline device_ref_t first_device(void) {
    static device_pair_t pair = {{"left", 7}, {"right", 8}};
    return pair;
}

#endif
