#ifndef PORT_API_H
#define PORT_API_H

/* ADR-030: an opaque handle -- no header defines struct Port */
typedef struct Port Port;
Port *port_open(void);
void port_close(Port *port);

#endif
