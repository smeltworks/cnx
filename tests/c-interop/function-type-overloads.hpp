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
