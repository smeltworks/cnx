#ifndef OBJECT_HEADER_H
#define OBJECT_HEADER_H
#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

/* #1978: what C takes the address of, and what has none */
typedef struct {
    int32_t x;
    int32_t y;
} CPoint;

typedef struct {
    int32_t z;
} COther;

typedef struct {
    uint32_t flag : 3;
    uint32_t rest : 29;
} CBits;

static uint32_t shared_count = 11U;
static CPoint shared_point = {4, 5};
static size_t shared_size = 13U;
static const uint8_t pointed_byte = 6U;

static inline uint32_t read_count(const uint32_t *p) { return *p; }
static inline void put_count(uint32_t *p) { *p = 42U; }
static inline int32_t point_sum(const CPoint *p) { return p->x + p->y; }
static inline uint32_t any_size(const void *p, uint32_t n) {
    (void)p;
    return n;
}
static inline uint8_t next_byte(void) { return 3U; }
static inline uint8_t read_byte(const uint8_t *p) { return *p; }
static inline uint32_t read_size(const size_t *p) { return (uint32_t)*p; }
static inline const uint8_t *next_pointer(void) { return &pointed_byte; }
static inline char read_char(const char *p) { return *p; }
static inline COther make_other(void) {
    COther o = {1};
    return o;
}
static inline CPoint make_point(void) {
    CPoint p = {1, 2};
    return p;
}
static inline bool read_flag(const bool *p) { return *p; }
#endif
