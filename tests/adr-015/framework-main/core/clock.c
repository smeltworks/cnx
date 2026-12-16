// C names its own clock functions in the headers it includes
#include <time.h>
#include <sys/stat.h>

void wind(void);

void clockEntry(void)
{
    wind();
}
