// Which orders are on the TV right now.

import { useEffect, useRef, useState } from 'react';
import type { TvOrder } from '../../lib/api/schemas';

export const PAGE_SIZE = 9;
export const PAGE_MS = 10_000;

const pageCount = (orders: number) => Math.max(1, Math.ceil(orders / PAGE_SIZE));

/**
 * Cuts the orders into pages and turns them. Who is on which page only changes when the page turns,
 * so cards do not jump about while being read. A card's status still changes at once.
 */
export function useSlides(orders: TvOrder[]) {
  const latest = useRef(orders);
  useEffect(() => {
    latest.current = orders;
  }, [orders]);
  const [slide, setSlide] = useState({ orders, page: 0 });

  useEffect(() => {
    const timer = setInterval(
      () =>
        setSlide(({ page }) => ({
          orders: latest.current,
          page: (page + 1) % pageCount(latest.current.length),
        })),
      PAGE_MS,
    );
    return () => clearInterval(timer);
  }, []);

  // An empty screen does not make the first order wait.
  if (slide.orders.length === 0 && orders.length > 0) setSlide({ orders, page: 0 });

  const current = new Map(orders.map((order) => [order.id, order]));
  const start = slide.page * PAGE_SIZE;
  return {
    cards: slide.orders
      .slice(start, start + PAGE_SIZE)
      .map((order) => current.get(order.id) ?? order),
    page: slide.page,
    pages: pageCount(slide.orders.length),
  };
}
