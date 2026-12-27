#ifndef DEVICE_EVENTS_H
#define DEVICE_EVENTS_H

#include <stdint.h>

typedef enum { LEVEL_LOW, LEVEL_HIGH } level_t;

enum { FIRST_CHANNEL = 1 };

void on_event(void);
void on_other(void);

/* C keeps a tag apart from the function that shares its name */
enum event_state { EVENT_IDLE, EVENT_BUSY };
int event_state(void);

extern uint32_t event_count;
extern level_t event_level;

/* C keeps a tag apart from the variable that shares its name */
struct settings_t { uint32_t rate; };
enum settings { SETTINGS_OFF, SETTINGS_ON };
extern struct settings_t settings;

/* Names a variable once C expands it */
#define current_count event_count

/* A function, then a macro of its name that C reads instead */
void hidden_event(void);
#define hidden_event event_count

#endif
