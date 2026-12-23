// turnFloor() calls germinate() with an argument, through a declaration
// with no prototype, though the program's germinate() has no parameter
void germinate();

void turnFloor(void)
{
    germinate(1);
}
