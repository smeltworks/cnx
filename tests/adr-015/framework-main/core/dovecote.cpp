// The entry defines an enumeration by the name nestle, and then calls
// nestle() and brood() again and again
void nestle(void);
void brood(void);

int dovecoteEntry(void)
{
    enum nestle { calm };
    nestle();
    for (;;) {
        brood();
    }
    return 0;
}
