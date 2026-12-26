#ifndef NAMES_H
#define NAMES_H

#include <stdint.h>

typedef struct {
  uint32_t x;
} spot_t;

typedef const char *(*label_fn)(void);

/* A result's `const` and `volatile` are part of its function's type */
static inline const char *names_label(void) { return "x"; }

static inline char *names_buffer(void) {
  static char text[2] = "y";
  return text;
}

static inline const spot_t *names_spot(uint32_t index) {
  static const spot_t spots[2] = {{3u}, {4u}};
  return &spots[index % 2u];
}

static inline volatile uint32_t *names_register(void) {
  static volatile uint32_t cell = 5u;
  return &cell;
}

static inline uint32_t use_label(const char *(*make)(void)) {
  return make()[0] == 'x' ? 1u : 0u;
}

static inline uint32_t use_buffer(char *(*make)(void)) {
  return make()[0] == 'y' ? 1u : 0u;
}

static inline uint32_t use_spot(const spot_t *(*make)(uint32_t index)) {
  return make(1u)->x;
}

static inline uint32_t use_register(volatile uint32_t *(*make)(void)) {
  return *make();
}

typedef struct {
  uint32_t (*label)(const char *(*make)(void));
  uint32_t (*buffer)(char *(*make)(void));
  uint32_t (*spot)(const spot_t *(*make)(uint32_t index));
  uint32_t (*cell)(volatile uint32_t *(*make)(void));
  uint32_t (*labels[2])(const char *(*make)(void));
  const char *(*held)(void);
} names_t;

static names_t names = {use_label,    use_buffer,
                        use_spot,     use_register,
                        {use_label, use_label}, names_label};
static uint32_t (*names_hook)(const char *(*make)(void)) = use_label;

#endif
