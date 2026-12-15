/* A real-time kernel's task API, in the shape ESP-IDF's has */
#ifndef RTOS_H
#define RTOS_H

typedef void (*TaskFunction)(void *argument);
void startTask(TaskFunction task, const char *name);

#endif
