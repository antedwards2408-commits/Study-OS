"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * For someone who has paid but came here through a lock: the browser still keeps the menu from
 * before the payment. Loading everything again removes the locks.
 */
export function ClearLocks() {
  const router = useRouter();
  useEffect(() => router.refresh(), [router]);
  return null;
}
