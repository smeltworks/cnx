// refuel() calls illuminate() with an argument, through a declaration with
// no prototype, though the program's illuminate() has no parameter
void illuminate();

void refuel(void)
{
    illuminate(1);
}
