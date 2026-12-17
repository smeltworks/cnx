#ifndef UNNAMED_PLACES_H
#define UNNAMED_PLACES_H
#include <stdint.h>

/* Members whose struct or union has no name, written through cnx */
typedef struct {
    struct {
        uint16_t clock;
        uint16_t width;
    } timing;
    struct {
        struct {
            uint8_t a;
            uint8_t b;
        } deep;
        uint8_t c;
    } outer;
    struct {
        uint8_t lo;
        uint8_t hi;
    } pairs[3];
    union {
        uint32_t wide;
        uint8_t narrow;
    } either;
    struct {
        struct {
            uint8_t lo;
            uint8_t hi;
        } pairs[2];
        uint8_t n;
    } items[2];
    char label[4];
    uint8_t raw[4];
} Panel;

#endif
