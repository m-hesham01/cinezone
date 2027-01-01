export interface ServiceCall {
  method: string;
  path: string;
  body: unknown;
  requestId: string;
}

export interface ServiceAnswer {
  status: number;
  contentType: string;
  body: string;
}

/** Port: calls one service behind the gateway. */
export interface ServiceClient {
  send(call: ServiceCall): Promise<ServiceAnswer>;
}
