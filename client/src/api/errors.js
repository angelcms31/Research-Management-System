// Every failed request ends up as one of these, whether it came from the sample data or from the real server.
export class ApiError extends Error {
  constructor(status, message, extra = {}) {
    super(message);
    this.status = status; // 0 = could not reach the server
    this.errors = extra.errors || null; // { field: message } for forms
    this.data = extra.data || null; // e.g. who changed a paper first (409)
  }
}
