import { useEffect, useRef } from "react";

// Scrolls once to the order the previous page sent us to. Put the returned ref on its card.
export default function useOpenedOrder(orders, openedId) {
  const ref = useRef(null);
  const shownId = useRef(null);

  useEffect(() => {
    if (!ref.current || shownId.current === openedId) return;
    shownId.current = openedId;
    ref.current.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [orders, openedId]);

  return ref;
}
