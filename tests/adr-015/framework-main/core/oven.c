// A C file's own static function has one of the program's names, beside an
// entry that calls it and then chill()
static void bake(void)
{
}
void chill(void);

void ovenEntry(void)
{
    bake();
    chill();
}
