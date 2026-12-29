'use client';

import { useRef } from 'react';
import { useMutation, type UseMutationOptions, type UseMutationResult } from '@tanstack/react-query';

/**
 * useMutation that ignores a second press while the first is still on its way. A disabled button is not
 * enough: two clicks can arrive before React draws it disabled, and that would make two campaigns.
 */
export function useSend<Result, Input = void>(options: UseMutationOptions<Result, Error, Input>): UseMutationResult<Result, Error, Input> {
  const busy = useRef(false);
  const mutation = useMutation<Result, Error, Input>({
    ...options,
    onSettled: (...args) => {
      busy.current = false;
      return options.onSettled?.(...args);
    },
  });
  const mutate: typeof mutation.mutate = (...args) => {
    if (busy.current) return;
    busy.current = true;
    mutation.mutate(...args);
  };
  return { ...mutation, mutate } as UseMutationResult<Result, Error, Input>;
}
