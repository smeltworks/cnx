// The two operands of + run in an order C++ leaves unspecified
int stir(void);
int taste(void);

void stewEntry(void)
{
    stir() + taste();
}
