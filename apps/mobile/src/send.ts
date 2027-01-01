import { z } from 'zod';

/** Long enough for a slow connection, and short enough that nobody is left waiting for ever. */
const TIMEOUT_MS = 15_000;

const problemSchema = z.object({ code: z.string() });

interface Call<Refusal> {
  url: string;
  body: object;
  /** What each refusal means, by the code of its problem. */
  refusals: Partial<Record<string, Refusal>>;
}

interface Outcome<Refusal> {
  /** Undefined when it worked. */
  refusal?: Refusal;
  answer?: unknown;
}

async function post(url: string, body: object): Promise<Response> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      // In development the API has another port, and browsers would leave its cookie out.
      credentials: 'include',
      body: JSON.stringify(body),
      signal: abort.signal,
    });
    return response;
  } finally {
    clearTimeout(timer);
  }
}

/** Throws when it can't tell what happened, such as without a connection. */
export async function send<Refusal>(call: Call<Refusal>): Promise<Outcome<Refusal>> {
  const { url, body, refusals } = call;
  const response = await post(url, body);
  const answer: unknown = await response.json();
  if (response.ok) return { answer };

  const problem = problemSchema.safeParse(answer);
  const refusal = refusals[problem.data?.code ?? ''];
  if (refusal === undefined) throw new Error(`${url} answered ${response.status}`);
  return { refusal };
}
