import Image from "next/image";
import type { ReactNode } from "react";
import picture from "@/images/room/price.webp";
import { FULL_ACCESS } from "@/lib/billing/pricing";
import { cn } from "@/lib/utils";

/**
 * The price standing in the room as large numbers, with words on the free part of the wall. That
 * part is at the right in every language. The picture says $10: change it with `FULL_ACCESS`.
 */
export function PriceWall({ low = false, children }: { low?: boolean; children: ReactNode }) {
  return (
    <div className="wall relative overflow-clip">
      <Image
        src={picture}
        alt={`$${FULL_ACCESS.usd}`}
        unoptimized
        loading={low ? "eager" : "lazy"}
        className={cn(
          "block w-full object-cover object-left-bottom",
          low ? "h-[44vw] md:h-[clamp(20rem,36vw,30rem)]" : "aspect-[1.25] h-auto md:aspect-auto md:min-h-[36rem]",
        )}
      />
      <div
        className={cn(
          "px-4 pt-8 pb-10 md:absolute md:right-8 md:p-0 lg:right-12",
          low
            ? "md:inset-y-0 md:flex md:w-[37%] md:max-w-xl md:flex-col md:justify-center"
            : "md:top-[clamp(36px,5vw,96px)] md:w-[38%] md:max-w-[470px]",
        )}
      >
        {children}
      </div>
    </div>
  );
}
