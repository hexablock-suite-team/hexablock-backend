export class DomainError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class UnsupportedGameIdError extends DomainError {
  constructor(rawGameId: string) {
    super(
      'UNSUPPORTED_GAME_ID',
      `Unsupported or invalid gameId '${rawGameId}'. Supported variants: hexa_lines, hexa_fit, hexa_merge.`,
    );
  }
}
