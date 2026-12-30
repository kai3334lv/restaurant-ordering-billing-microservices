/** The mock's way of saying no: it becomes an error reply shaped as the contract describes. */
export class Refusal {
  readonly status: number;
  readonly code: string;
  readonly details: object;

  constructor(status: number, code: string, details: object = {}) {
    this.status = status;
    this.code = code;
    this.details = details;
  }
}
