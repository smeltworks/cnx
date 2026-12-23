// The entry defines a scoped enumeration by the name flense, past its
// `struct`, and then calls flense() and tanSkins() again and again
void flense(void);
void tanSkins(void);

int tannersEntry(void)
{
    enum struct flense { scraped };
    flense();
    for (;;) {
        tanSkins();
    }
    return 0;
}
