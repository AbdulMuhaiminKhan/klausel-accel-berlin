// An error whose message is written for the person using the app. Everything else is logged
// on the server and answered with a general message, so provider details never reach the page.
export class UserError extends Error {
  constructor(
    message: string,
    readonly status = 400,
    readonly retryAfter?: number, // seconds
  ) {
    super(message);
    this.name = "UserError";
  }
}
