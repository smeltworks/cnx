#ifndef HANDLE_PORT_H
#define HANDLE_PORT_H

/* An opaque handle: no header defines struct Port */
typedef struct Port Port;
Port *port_open(void);
void port_close(Port *port);

#endif
