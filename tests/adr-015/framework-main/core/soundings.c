// chartMarks()'s parameter has a bound that calls plumb(), which C
// evaluates as the function starts; the entry calls plumb() and then
// chartDepths() again and again
unsigned int plumb(void);
void chartDepths(void);

void chartMarks(int marks[plumb()])
{
    (void)marks;
}

int soundingsEntry(void)
{
    plumb();
    for (;;) {
        chartDepths();
    }
    return 0;
}
