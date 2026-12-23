// A core's main() in the shape STM32duino's is, beside its USB and timer classes
#include "usb.hpp"

int usbCoreEntry(void)
{
    tether();
    for (;;) {
        drift();
    }
    return 0;
}
