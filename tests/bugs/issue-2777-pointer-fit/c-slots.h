#ifndef C_SLOTS_H
#define C_SLOTS_H
#include <stdint.h>

/* #2777: two typedefs that spell one function pointer type are one type */
typedef uint8_t (*Callback)(int32_t, const char *);
typedef uint8_t (*SameCallback)(int32_t, const char *);
typedef struct Dev Dev;
typedef struct Widget Widget;

uint8_t fit_report(int32_t code, const char *text);
/* #2776 review: a header's pointer variable is judged as a handle is */
extern Dev *shared_dev;
Dev *fit_open(void);
void fit_slot(SameCallback *slot);
void take_dev(Dev *dev);
void take_dev_slot(Dev **slot);
void take_widget(Widget **slot);

#endif
