#ifndef OPAQUE_DEVICE_H
#define OPAQUE_DEVICE_H

/* An opaque handle: no header defines struct Device */
typedef struct Device Device;
Device *device_open(void);
void device_close(Device *device);

/* Declared ahead and defined after: a struct, not a handle */
typedef struct Reading Reading;
struct Reading {
    int value;
};

typedef struct {
    int x;
    int y;
} Point;

#endif
