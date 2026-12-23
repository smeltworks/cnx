#ifndef C_ARRAYS_H
#define C_ARRAYS_H
#include <stdint.h>
/* C reads `T x[N]` as `T *x`, and the callee reads N elements through it */
#define VENDOR_INT unsigned short
typedef VENDOR_INT vendor_count_t;
void take8(const uint8_t data[8]);
void take_any(const uint8_t data[]);
void take_pointer(const uint8_t *data);
uint32_t count_two(const char *const names[2]);
void label_of(const char name[16]);
void names_of(const char names[2][16]);
void take_counts(const vendor_count_t data[2]);
void take_slots(int *const slots[2]);
void rows_of(const uint8_t (*rows)[4]);
void fill_name(char name[8]);
void text_of(const char text[]);
extern int *g_slots[2];
extern char g_label[8];
typedef struct Labelled { char name[8]; } Labelled;
extern Labelled g_labelled;
#endif
