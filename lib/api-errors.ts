import { extractErrorMessage } from '@/lib/http-client';

export function messageFromApiError(error: unknown, fallback = 'Something went wrong'): string {
  if (error instanceof Error) {
    const withPayload = error as Error & { payload?: unknown };
    if (withPayload.payload) return extractErrorMessage(withPayload.payload, error.message || fallback);
    return error.message || fallback;
  }
  return extractErrorMessage(error, fallback);
}
