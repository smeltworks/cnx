#ifndef HANDLES_H
#define HANDLES_H

#include <stdint.h>

typedef struct Point {
    int32_t x;
    int32_t y;
} Point;

typedef Point* PointRef;

/* An opaque device, which cnx holds through a pointer (ADR-030) */
typedef struct Device Device;

Device* open_device(void);

/* Stores a new handle through its argument */
void reopen(Device** out);

static inline PointRef home_ref(void) {
    static Point home = { 5, 5 };
    return &home;
}

static inline PointRef away_ref(void) {
    static Point away = { 7, 7 };
    return &away;
}

static inline int32_t sum_of(const Point* point) {
    return point->x + point->y;
}

/* Out-parameters: each stores a new pointer through its argument */
static inline void point_away(PointRef* out) {
    *out = away_ref();
}

static inline void point_home(Point** out) {
    *out = home_ref();
}

static inline void name_of(const char** out) {
    *out = "hello";
}

/* Stores no pointer through its argument: written through its last level, the `* const` */
static inline void nudge(Point* const* in) {
    (*in)->x = 0;
}

/* Writes nothing its argument reaches */
static inline int32_t peek(const Point* const* in) {
    return (*in)->x;
}

/* May write the characters of the string its argument points to */
static inline void edit_name(char** out) {
    (*out)[0] = 'H';
}

static inline uint32_t length_of(const char* text) {
    uint32_t length = 0U;
    while (text[length] != '\0') {
        length = length + 1U;
    }
    return length;
}

/* Reads the string its argument points to, as cJSON's `const char *const *` */
static inline uint32_t first_length(const char* const* names) {
    return length_of(names[0]);
}

/* The same, through a typedef that spells both `const`s */
typedef const char* const* names_t;
static inline uint32_t count_first(names_t names) {
    return length_of(names[0]);
}

/* The same, through a pointer to a typedef that is a const pointer */
typedef const char* const fixed_name_t;
static inline uint32_t fixed_first(fixed_name_t* names) {
    return length_of(names[0]);
}

#endif
