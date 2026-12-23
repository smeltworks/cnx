#ifndef C_WRITERS_H
#define C_WRITERS_H
#include <stdint.h>
/* What each parameter lets C write: its elements, or what they point to */
void c_fill(uint8_t buf[4]);
void c_set_names(const char *names[2]);
void c_stuff(char *const names[2]);
void c_poke(char *text);
void c_name(char name[8]);
uint32_t c_total_length(const char *const names[2]);
void c_peek(const char *text);
void c_text(const char text[]);
typedef struct Rec {
    char *name;
} Rec;
extern char *g_name;
#endif
