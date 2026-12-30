#ifndef ANONYMOUS_MEMBERS_H
#define ANONYMOUS_MEMBERS_H
#include <stdint.h>

/* ESP-IDF's spi_bus_config_t holds each pin in an unnamed union, first. */
typedef struct {
    union {
        int32_t mosi;
        int32_t data0;
    };
    int32_t sclk;
    int32_t max_size;
} anonymous_bus_t;

/* The unnamed union stands between two named fields, so its own place
   decides the order, not a rule that puts its fields first or last. */
typedef struct {
    int32_t head;
    union {
        int32_t low;
        int32_t high;
    };
    int32_t tail;
} anonymous_window_t;

/* An unnamed struct: both of its fields stand in its place. */
typedef struct {
    int32_t head;
    struct {
        int32_t first;
        int32_t second;
    };
    int32_t tail;
} anonymous_pair_t;

/* An unnamed struct inside an unnamed union. */
typedef struct {
    union {
        struct {
            int32_t lower;
            int32_t upper;
        };
        int64_t both;
    };
    int32_t tail;
} anonymous_split_t;

/* A character array before the unnamed union. */
typedef struct {
    char label[8];
    union {
        int32_t low;
        int32_t high;
    };
    int32_t tail;
} anonymous_labelled_t;

/* Unsigned members, for a `for` header's counter. */
typedef struct {
    uint32_t head;
    union {
        uint32_t low;
        uint32_t high;
    };
    uint32_t tail;
} anonymous_counter_t;

/* Takes the struct by value, so an initializer can be its argument. */
static inline int32_t anonymous_tail_of(anonymous_window_t window) {
    return window.tail;
}

/* NEGATIVE CONTROL: every member has a name. */
typedef struct {
    int32_t head;
    int32_t middle;
    int32_t tail;
} named_window_t;

#endif
