// A call in another call's arguments, which runs before the call
unsigned int ladle(void);
void dish(unsigned int amount);

void dishEntry(void)
{
    dish(ladle());
}
