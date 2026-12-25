export class StartError extends Error {
  constructor(cause: unknown) {
    super('The app could not be built', { cause });
  }
}
