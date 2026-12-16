// Declares tock() as C's <time.h> declares its time()
#ifndef TOCK_H
#define TOCK_H

typedef unsigned long tick_t;

tick_t tock(tick_t *timer);

#endif
