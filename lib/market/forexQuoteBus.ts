import type { ForexPriceObservation } from "@/lib/adapters/forex";

/**
 * Side channel for price-only OTC Forex observations. It intentionally does
 * not feed the normalized trade/book manager or the analytics store.
 */
const listeners = new Set<(quote: ForexPriceObservation) => void>();

export function publishForexPriceObservation(quote: ForexPriceObservation): void {
  for (const listener of listeners) listener(quote);
}

export function subscribeForexPriceObservations(
  listener: (quote: ForexPriceObservation) => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Test-only lifecycle helper; clears listeners without publishing fake data. */
export function clearForexPriceObservationListeners(): void {
  listeners.clear();
}
