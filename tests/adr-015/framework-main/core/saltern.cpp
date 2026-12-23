// The entry calls evaporate() through a declaration whose parameter's type
// is `auto`, which makes it a template's, as no function cnx writes is: the
// call reaches another function by the name. Then it calls shovel() again
// and again.
void evaporate(auto... pans);
void shovel(void);

int salternEntry(void)
{
    evaporate();
    for (;;) {
        shovel();
    }
    return 0;
}
