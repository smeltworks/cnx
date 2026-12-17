/* Helper (not a test): a C enum and an integer macro, two values a switch can
   be on that are not cnx enums (ADR-025, E0960). */
#ifndef SWITCH_SUBJECTS_H
#define SWITCH_SUBJECTS_H

typedef enum { HEADER_LOW, HEADER_MID, HEADER_HIGH } HeaderLevel;

#define HEADER_MODE 2

#endif
