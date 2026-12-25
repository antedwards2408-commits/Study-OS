import { getPublicReviews } from "@/lib/reviews";
import { homeState } from "@/lib/gov/states";
import { getT } from "@/lib/i18n/server";
import { SectionHeading } from "./section-heading";

/** What people who passed wrote to us. Nothing at all until there is a real, approved review. */
export async function Reviews() {
  const [t, reviews] = await Promise.all([getT(), getPublicReviews()]);
  if (reviews.length === 0) return null;
  return (
    <section aria-labelledby="reviews-title" className="border-t border-border py-16 md:py-24 lg:py-32">
      <div className="page">
        <SectionHeading id="reviews-title" title={t("They passed")} description={t("Written by people who practiced here.")} />
        <ul className="mt-12 gap-x-16 md:columns-2">
          {reviews.map((review) => (
            <li key={review.id} data-reveal="fade" className="mb-8 break-inside-avoid border-t border-border pt-6">
              <figure>
                <blockquote dir="auto" className="text-reading wrap-anywhere text-foreground">
                  <p>{review.message}</p>
                </blockquote>
                <figcaption className="mt-3 text-small text-muted">
                  <bdi className="font-medium text-foreground">{review.firstName}</bdi>
                  {homeState(review.state) && (
                    <>
                      {" · "}
                      <bdi lang="en">{homeState(review.state)?.name}</bdi>
                    </>
                  )}
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
