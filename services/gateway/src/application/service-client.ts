export interface ServiceCall {
  method: string;
  path: string;
  body: unknown;
  requestId: string;
  cookie?: string;
}

export interface ServiceAnswer {
  status: number;
  /** Only the headers a service may set through the gateway. */
  headers: Record<string, string>;
  body: string;
}

/** Port: calls one service behind the gateway. */
export interface ServiceClient {
  send(call: ServiceCall): Promise<ServiceAnswer>;
}
