// fill() runs before pour(), the call it is an argument of
int pour(int amount);
int fill(void);

void cupEntry(void)
{
    pour(fill());
}
