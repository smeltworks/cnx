// A call before calls nested deeper than cnx follows each order of
unsigned int fold(void);
void knead(unsigned int first, unsigned int second);

void kneadEntry(void)
{
    knead(1, 1);
    knead(fold(), knead(fold(), knead(fold(), knead(fold(), knead(fold(), knead(fold(), knead(fold(), knead(fold(), knead(fold(), knead(fold(), knead(fold(), knead(fold(), knead(fold(), fold())))))))))))));
}
