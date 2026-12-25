/**
 * A value inside a header's object as C types it, pointers included: `channel_t*`
 * of `extern channel_t *uart[2]`, with its two elements. cnx has no pointer, so
 * its own types cannot say it (#1609).
 */
interface IHeaderPlace {
  /** The C spelling, without the array sizes */
  readonly type: string;
  /** How many array dimensions a subscript has left to take */
  readonly dimensions: number;
}

export default IHeaderPlace;
