"use client";

import { Suspense, useRef } from "react";
import Script from "next/script";
import { useSearchParams } from "next/navigation";

/** The tiny slice of the Paddle.js v2 global we use. */
type PaddleGlobal = {
  Environment: { set: (env: "sandbox" | "production") => void };
  Initialize: (options: { token: string }) => void;
  Checkout: {
    open: (options: { transactionId: string; settings?: { successUrl?: string } }) => void;
  };
};

declare global {
  interface Window {
    Paddle?: PaddleGlobal;
  }
}

const PADDLE_JS = "https://cdn.paddle.com/paddle/v2/paddle.js";
const TOKEN = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN;
const ENV = process.env.NEXT_PUBLIC_PADDLE_ENV === "production" ? "production" : "sandbox";

// Paddle.Initialize must only run once per page load, even across remounts.
let initialized = false;

function PaddleCheckoutOpener({ token }: { token: string }) {
  const transactionId = useSearchParams().get("_ptxn");
  const openedFor = useRef<string | null>(null);

  if (!transactionId) return null;

  function openCheckout() {
    const paddle = window.Paddle;
    if (!paddle || !transactionId || openedFor.current === transactionId) return;
    if (!initialized) {
      if (ENV === "sandbox") paddle.Environment.set("sandbox");
      paddle.Initialize({ token });
      initialized = true;
    }
    openedFor.current = transactionId;
    paddle.Checkout.open({
      transactionId,
      settings: { successUrl: `${window.location.origin}/billing/success?txn=${encodeURIComponent(transactionId)}` },
    });
  }

  return <Script src={PADDLE_JS} strategy="afterInteractive" onReady={openCheckout} />;
}

/**
 * Opens Paddle's overlay checkout when the page is visited with `?_ptxn=<id>`
 * (Paddle's default payment link points at /pricing). No-op when the client
 * token is not configured or there is no transaction in the URL.
 */
export function PaddleCheckout() {
  if (!TOKEN) return null;
  return (
    <Suspense fallback={null}>
      <PaddleCheckoutOpener token={TOKEN} />
    </Suspense>
  );
}
