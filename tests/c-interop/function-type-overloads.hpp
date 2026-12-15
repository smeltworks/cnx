// Helper (not a test): overloads a callback reaches, and a handle's
#pragma once
#include <stdint.h>

typedef void Handler(int32_t);

inline void ignore(int32_t) {}

// The first overload declared is not the one a callback reaches: taking its
// address made `&cb` a pointer to an object, which only `void*` accepts
inline int32_t choose(int **) { return 1; }
inline int32_t choose(Handler *) { return 2; }
inline int32_t choose(void *) { return 3; }

// A callback out-parameter, whose address the callback's is
inline int32_t store(Handler **slot) {
    *slot = ignore;
    return 4;
}

typedef struct Device Device;

inline Device *device_open() {
    static int32_t storage = 0;
    return reinterpret_cast<Device *>(&storage);
}

// A handle, `typedef struct Device Device`, is no `int`: it reaches the
// overload of its own type, and a `struct Device **` takes its address
inline int32_t pick(int **) { return 1; }
inline int32_t pick(Device *) { return 2; }
inline int32_t pick(void *) { return 3; }

inline int32_t reopen(struct Device **slot) {
    *slot = device_open();
    return 4;
}

// A typedef of the callback type, and a handle whose struct tag is not its
// typedef's name: both followed to the value's own type
typedef Handler HandlerAlias;

inline int32_t store_alias(HandlerAlias **slot) {
    *slot = ignore;
    return 5;
}

typedef struct sensor_tag Sensor;

inline Sensor *sensor_open() {
    static int32_t storage = 0;
    return reinterpret_cast<Sensor *>(&storage);
}

inline int32_t sensor_reopen(struct sensor_tag **slot) {
    *slot = sensor_open();
    return 6;
}

// A typedef of a struct with a body, which C++ read as `int`
typedef struct gauge_tag {
    int32_t level;
} Gauge;

inline Gauge *gauge_open() {
    static Gauge storage = {0};
    return &storage;
}

inline int32_t gauge_reopen(struct gauge_tag **slot) {
    *slot = gauge_open();
    return 7;
}
