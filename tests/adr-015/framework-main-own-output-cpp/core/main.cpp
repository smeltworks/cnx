// The Arduino framework's main(), in the shape its cores compile it
#include <Arduino.h>

int main(void)
{
    init();
    setup();
    for (;;) {
        loop();
        if (serialEventRun) {
            serialEventRun();
        }
    }
    return 0;
}
