#ifndef MUT_CSTRING_TYPEDEF_WIRED_H
#define MUT_CSTRING_TYPEDEF_WIRED_H
typedef const char *frozen_text_t;
typedef void (*frozen_note_cb_t)(frozen_text_t);
typedef void (*plain_note_cb_t)(const char *);
static inline void hear_frozen(frozen_note_cb_t handler) { handler("frozen"); }
static inline void hear_plain(plain_note_cb_t handler) { handler("plain"); }
static inline char first_letter(const char *const *names) { return names[0][0]; }
#endif
