"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";
import type { ActionState } from "@/lib/errors";

/**
 * useActionState wrapper that keeps typed input when validation fails. A plain
 * `<form action>` is reset by React after every submission; this submits via
 * onSubmit instead and only resets the form on success when asked to.
 */
export function useFormAction<TState extends ActionState = ActionState>(
  fn: (prev: TState, formData: FormData) => Promise<TState>,
  { resetOnSuccess = false }: { resetOnSuccess?: boolean } = {},
) {
  const [state, dispatch, pending] = useActionState(fn, {} as Awaited<TState>);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.ok && resetOnSuccess) formRef.current?.reset();
  }, [state, resetOnSuccess]);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // Include the clicked submit button's name/value (e.g. approve vs decline).
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => dispatch(formData));
  };

  return { state, pending, formRef, onSubmit, errors: state.fieldErrors };
}
