// Calls nested deeper than cnx follows each order of
unsigned int dollop(void);
void whisk(unsigned int first, unsigned int second);

void whiskEntry(void)
{
    whisk(dollop(), whisk(dollop(), whisk(dollop(), whisk(dollop(), whisk(dollop(), whisk(dollop(), whisk(dollop(), whisk(dollop(), whisk(dollop(), whisk(dollop(), whisk(dollop(), whisk(dollop(), whisk(dollop(), dollop())))))))))))));
}
