#ifndef HANDLERS_H
#define HANDLERS_H

#include <stdint.h>

typedef uint32_t (*handler_t)(uint32_t code);

static inline uint32_t handle_double(uint32_t code) { return code * 2u; }
static inline uint32_t handle_triple(uint32_t code) { return code * 3u; }

/* As C's own `signal` is declared: a function that takes a number and a
   handler, and returns a handler. The list after the parentheses is what the
   returned function takes. */
static inline uint32_t (*install_handler(uint32_t number,
                                         uint32_t (*handler)(uint32_t code)))(
    uint32_t code) {
  return (number > 1u) ? handle_triple : handler;
}

/* The same type, spelled with a typedef for the handler */
typedef handler_t (*installer_t)(uint32_t number, handler_t handler);

typedef struct {
  installer_t install;
} handler_table_t;

static inline uint32_t install_with(installer_t installer, uint32_t number) {
  return installer(number, handle_double)(10u);
}

#endif
