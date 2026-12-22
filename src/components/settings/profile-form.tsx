"use client";

import { useActionState } from "react";
import { updateProfile, type UpdateProfileState } from "@/lib/actions/settings";
import { FormField } from "@/components/auth/form-field";
import { Button } from "@/components/ui/button";

const initialState: UpdateProfileState = { status: "idle" };

export function ProfileForm({ initialFullName }: { initialFullName: string }) {
  const [state, formAction, pending] = useActionState(updateProfile, initialState);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <FormField
        label="Name"
        id="full_name"
        type="text"
        autoComplete="name"
        defaultValue={initialFullName}
        maxLength={120}
        error={state.status === "error" && !pending ? (state.message ?? "We couldn't save your name.") : null}
      />
      <div className="flex items-center gap-4">
        <Button
          type="submit"
          aria-disabled={pending}
          aria-busy={pending}
          onClick={(event) => {
            if (pending) event.preventDefault();
          }}
        >
          {pending ? "Saving…" : "Save name"}
        </Button>
        <p role="status" className="text-small text-success">
          {state.status === "success" && !pending && "Saved"}
        </p>
      </div>
    </form>
  );
}
