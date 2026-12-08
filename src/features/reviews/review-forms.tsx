"use client";

import { Field, fieldProps, inputClasses } from "@/components/ui/field";
import { FormMessage } from "@/components/ui/misc";
import { SubmitButton } from "@/components/ui/submit-button";
import { useFormAction } from "@/components/ui/use-form-action";
import { reviewGameBonus, reviewRedemption, reviewSubmission } from "./actions";

export function SubmissionReviewForm({ submissionId, suggestedStars }: { submissionId: string; suggestedStars: number }) {
  const { state, pending, formRef, onSubmit, errors } = useFormAction(reviewSubmission.bind(null, submissionId));
  const id = (name: string) => `${name}-${submissionId}`;
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-3" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-[7rem_1fr]">
        <Field id={id("stars")} label="Stars" errors={errors?.stars}>
          <input
            {...fieldProps(id("stars"), errors, "stars")}
            type="number"
            inputMode="numeric"
            min={0}
            max={100}
            defaultValue={suggestedStars}
            className={inputClasses}
          />
        </Field>
        <Field id={id("feedback")} label="Note for your child (optional)" errors={errors?.feedback}>
          <input
            {...fieldProps(id("feedback"), errors, "feedback")}
            maxLength={300}
            placeholder="Great teamwork today!"
            className={inputClasses}
          />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <SubmitButton pending={pending} name="decision" value="approve" pendingLabel="Saving…">
          ★ Approve
        </SubmitButton>
        <SubmitButton pending={pending} name="decision" value="decline" variant="secondary" pendingLabel="Saving…">
          Not yet — try again
        </SubmitButton>
      </div>
    </form>
  );
}

export function RedemptionReviewForm({ redemptionId }: { redemptionId: string }) {
  const { state, pending, formRef, onSubmit, errors } = useFormAction(reviewRedemption.bind(null, redemptionId));
  const noteId = `note-${redemptionId}`;
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-3" noValidate>
      <FormMessage state={state} />
      <Field id={noteId} label="Note (optional)" errors={errors?.note}>
        <input {...fieldProps(noteId, errors, "note")} maxLength={300} className={inputClasses} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <SubmitButton pending={pending} name="decision" value="approve" variant="star">
          Approve reward
        </SubmitButton>
        <SubmitButton pending={pending} name="decision" value="decline" variant="secondary">
          Decline
        </SubmitButton>
      </div>
    </form>
  );
}

export function GameBonusReviewForm({
  requestId,
  suggestedStars,
}: {
  requestId: string;
  suggestedStars: number;
}) {
  const { state, pending, formRef, onSubmit, errors } = useFormAction(reviewGameBonus.bind(null, requestId));
  const id = (name: string) => `gb-${name}-${requestId}`;
  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-3" noValidate>
      <FormMessage state={state} />
      <div className="grid gap-3 sm:grid-cols-[7rem_1fr]">
        <Field id={id("stars")} label="Bonus stars" errors={errors?.stars}>
          <input
            {...fieldProps(id("stars"), errors, "stars")}
            type="number"
            inputMode="numeric"
            min={0}
            max={5}
            defaultValue={suggestedStars}
            className={inputClasses}
          />
        </Field>
        <Field id={id("feedback")} label="Note (optional)" errors={errors?.feedback}>
          <input
            {...fieldProps(id("feedback"), errors, "feedback")}
            maxLength={300}
            placeholder="Super focus today!"
            className={inputClasses}
          />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <SubmitButton pending={pending} name="decision" value="approve" pendingLabel="Saving…">
          ★ Approve bonus
        </SubmitButton>
        <SubmitButton pending={pending} name="decision" value="decline" variant="secondary" pendingLabel="Saving…">
          Decline
        </SubmitButton>
      </div>
    </form>
  );
}
