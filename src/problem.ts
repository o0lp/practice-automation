export type FieldError = { field: string; message: string };

/** An error that becomes an RFC 9457 `application/problem+json` response. */
export class Problem extends Error {
  status: number;
  title: string;
  errors: FieldError[] | undefined;
  headers: Record<string, string>;

  constructor(status: number, title: string, detail = title, errors?: FieldError[], headers: Record<string, string> = {}) {
    super(detail);
    this.status = status;
    this.title = title;
    this.errors = errors;
    this.headers = headers;
  }

  toResponse(instance: string): Response {
    const body = {
      type: 'about:blank',
      title: this.title,
      status: this.status,
      detail: this.message,
      instance,
      ...(this.errors && { errors: this.errors }),
    };
    return new Response(JSON.stringify(body), {
      status: this.status,
      headers: { 'content-type': 'application/problem+json', ...this.headers },
    });
  }
}

export const notFound = (what: string) => new Problem(404, 'Not found', `${what} was not found.`);
