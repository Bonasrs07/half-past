export interface Answer<T> {
  status: number;
  /** Present when the request worked. */
  data?: T;
  /** Present when it did not, in words for the person using the page. */
  message?: string;
}

/** Never throws: a refusal and a lost connection are both answers that the page has to show. */
export async function ask<T>(path: string, init?: RequestInit): Promise<Answer<T>> {
  try {
    const response = await fetch(path, init);
    const body = response.status === 204 ? undefined : await response.json();
    if (response.ok) return { status: response.status, data: body as T };
    return { status: response.status, message: (body as { message: string }).message };
  } catch {
    return { status: 0, message: 'The booking desk did not answer. Check your connection and try again.' };
  }
}
