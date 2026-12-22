import { FocusMessage } from "@/components/exam/session-chrome";
import { LinkButton } from "@/components/ui/button";

export default function StudyNotFound() {
  return (
    <FocusMessage title="We can't find this course" action={<LinkButton href="/courses">Go to courses</LinkButton>}>
      It may have been deleted, or it belongs to another account.
    </FocusMessage>
  );
}
