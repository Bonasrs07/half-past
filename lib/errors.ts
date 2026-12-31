/** A refusal, with the status and the words that the visitor gets. */
export class BookingError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}
