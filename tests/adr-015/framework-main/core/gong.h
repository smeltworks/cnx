// Declares gong() as C's <time.h> declares its time()
#ifndef GONG_H
#define GONG_H

typedef unsigned long stroke_t;

stroke_t gong(stroke_t *timer);

#endif
