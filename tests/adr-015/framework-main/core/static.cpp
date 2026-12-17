// A translation unit's own static function shadows the program's
static void warm(void)
{
}
void spin(void);

void heatEntry(void)
{
    warm();
    spin();
}
