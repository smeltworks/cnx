#ifndef CSTRING_CALLBACK_PARAM_H
#define CSTRING_CALLBACK_PARAM_H

typedef void (*note_cb_t)(const char*);

static inline void hand(note_cb_t handler) { handler("wired"); }

#endif /* CSTRING_CALLBACK_PARAM_H */
