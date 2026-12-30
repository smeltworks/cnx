#ifndef ISSUE_2768_CHECKED_FORMAT_H
#define ISSUE_2768_CHECKED_FORMAT_H

/* A variadic the compiler checks as it checks printf's: -Wformat reads the
 * type of each argument against the format. */
int shownAs(const char *format, ...) __attribute__((format(printf, 1, 2)));

#endif
