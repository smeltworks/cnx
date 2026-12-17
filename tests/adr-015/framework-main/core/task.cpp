// An ESP32-shaped framework: the task its app_main() starts makes the calls
#include "rtos.h"

void begin(void);
void tick(void);

static void runTask(void *argument)
{
    (void)argument;
    begin();
    for (;;) {
        tick();
    }
}

extern "C" void app_main(void)
{
    startTask(runTask, "runTask");
}
