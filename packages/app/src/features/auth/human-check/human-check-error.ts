export class HumanCheckError extends Error {
  constructor(reason: string) {
    super(`human check: ${reason}`);
    this.name = 'HumanCheckError';
  }
}
