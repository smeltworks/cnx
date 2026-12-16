// C names the program's clock functions in the headers it includes
#include "tock.h"
#include <sys/stat.h>

void wind(void);

void clockEntry(void)
{
    wind();
}
