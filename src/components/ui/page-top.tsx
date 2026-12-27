import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";
import form from "@/images/room/form.webp";
import papers from "@/images/room/papers.webp";
import pen from "@/images/room/pen.webp";
import tiles from "@/images/room/tiles.webp";

/** What lies on the officer's desk. */
const PICTURES = { papers, form, pen, tiles } satisfies Record<string, StaticImageData>;

/**
 * The top of a main page: its title on the yellow wall, with one object from the desk. On phones
 * it runs from edge to edge under the header.
 */
export function PageTop({
  title,
  picture,
  children,
}: {
  title: ReactNode;
  picture: keyof typeof PICTURES;
  /** Under the title. */
  children?: ReactNode;
}) {
  return (
    // --main-top is the space the page leaves above its content.
    <header className="wall relative -mx-4 mt-[calc(var(--main-top)*-1)] overflow-clip px-4 py-6 sm:mx-0 sm:mt-0 sm:flex sm:min-h-52 sm:flex-col sm:justify-center sm:rounded-2xl sm:py-8 sm:ps-8 sm:pe-64">
      <Image
        src={PICTURES[picture]}
        alt=""
        unoptimized
        className="float-end -mt-6 -me-4 mb-3 ms-4 size-28 object-cover sm:absolute sm:inset-y-0 sm:end-0 sm:m-0 sm:h-full sm:w-56"
      />
      <h1 className="text-title-1 text-balance wrap-anywhere hyphens-auto text-foreground">{title}</h1>
      {children}
    </header>
  );
}
