import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/supabase/session-user";
import { MaterialReader } from "@/components/materials/material-reader";
import { MaterialStatusBadge } from "@/components/materials/status-badge";
import { ChatPanel, type ChatPanelMessage } from "@/components/tutor/chat-panel";

export default async function MaterialDetailPage({
  params,
}: PageProps<"/courses/[courseId]/materials/[materialId]">) {
  const { courseId, materialId } = await params;
  const supabase = await createClient();

  const user = await getSessionUser();
  if (!user) redirect("/sign-in");

  const { data: material } = await supabase
    .from("materials")
    .select("*")
    .eq("id", materialId)
    .eq("course_id", courseId)
    .single();

  if (!material) notFound();

  let pdfUrl: string | null = null;
  if (material.type === "pdf" && material.storage_path) {
    const { data: signed } = await supabase.storage
      .from("materials")
      .createSignedUrl(material.storage_path, 60 * 60);
    pdfUrl = signed?.signedUrl ?? null;
  }

  const { data: messageRows } = await supabase
    .from("chat_messages")
    .select("id, role, content")
    .eq("material_id", materialId)
    .order("created_at", { ascending: true });

  const initialMessages: ChatPanelMessage[] = (messageRows ?? []).map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
  }));

  const pendingText = material.status === "processing" || material.status === "pending";

  return (
    <MaterialReader
      text={
        <article className="max-w-[68ch]">
          <h2 className="text-title-2 wrap-anywhere text-foreground">{material.title}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-body text-muted">
            {material.type === "pdf" ? "Text from your PDF" : "Your notes"}
            {pdfUrl && (
              <a
                href={pdfUrl}
                target="_blank"
                rel="noreferrer"
                className="text-brand-text underline underline-offset-4"
              >
                Open the PDF<span className="sr-only"> in a new tab</span>
              </a>
            )}
            {material.status !== "ready" && <MaterialStatusBadge status={material.status} />}
          </p>
          {material.status === "error" && material.error_message && (
            <p className="mt-4 rounded-2xl bg-danger-soft p-4 text-body text-danger">{material.error_message}</p>
          )}
          <div className="mt-8 text-reading whitespace-pre-wrap wrap-anywhere text-foreground">
            {material.raw_text || (
              <p className="text-body text-muted">
                {pendingText
                  ? "We're still reading this one. Reload the page in a moment."
                  : "We couldn't find any text in this material."}
              </p>
            )}
          </div>
        </article>
      }
      chat={
        <ChatPanel
          scope={{ type: "material", courseId, materialId }}
          initialMessages={initialMessages}
          title="Ask about this"
          emptyHint="Ask for a summary, a simpler explanation or an example. Answers draw on this text first."
        />
      }
    />
  );
}
