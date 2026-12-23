#ifndef C_POINTER_H
#define C_POINTER_H
#include <stdint.h>

/* E0969: C pointers cnx holds only as handles a C function returned */
typedef struct Dev Dev;
typedef struct Task *TaskHandle;

#define DEV_NONE 0
#define DEV_COUNT 4

extern Dev *shared_dev;

Dev *dev_open(void);
void dev_close(Dev *d);
void dev_show(const Dev *d);
void show(const char *s);
void show_label(const char label[8]);
void show_bytes(const uint8_t *b);
uint8_t *bytes_get(void);
long parse(const char *s, char **end);
TaskHandle task_current(void);
void task_delete(TaskHandle t);
void on_done(void (*cb)(void));
#endif
