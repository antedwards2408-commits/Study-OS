export function SectionHeading({
  title,
  description,
  id,
}: {
  title: string;
  description?: string;
  id?: string;
}) {
  return (
    <div data-reveal="heading" className="max-w-xl">
      <h2 id={id} className="text-title-1 text-balance text-foreground">
        {title}
      </h2>
      {description ? <p className="mt-4 text-reading text-muted">{description}</p> : null}
    </div>
  );
}
