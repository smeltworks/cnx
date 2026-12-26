#ifndef LOG_API_H
#define LOG_API_H
typedef void (*bad_cb_t)(char *);
typedef void (*good_cb_t)(const char *);
typedef const char* frozen_t;
typedef void (*frozen_cb_t)(frozen_t);
void register_bad(bad_cb_t handler);
void register_good(good_cb_t handler);
#endif
