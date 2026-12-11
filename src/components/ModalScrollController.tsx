"use client";

import { useEffect } from "react";
import { ThemeSyncController } from "@/components/ThemeSyncController";

const SCROLLABLE_OVERFLOW_VALUES = new Set(["auto", "scroll", "overlay"]);

function isElementVisible(el: HTMLElement): boolean {
  const style = window.getComputedStyle(el);
  if (
    style.display === "none" ||
    style.visibility === "hidden" ||
    style.pointerEvents === "none"
  ) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function hasHorizontalOnlyOverflowClass(el: HTMLElement): boolean {
  const { classList } = el;
  const hasHorizontal =
    classList.contains("overflow-x-auto") ||
    classList.contains("overflow-x-scroll");
  const hasVertical =
    classList.contains("overflow-y-auto") ||
    classList.contains("overflow-y-scroll") ||
    classList.contains("overflow-auto") ||
    classList.contains("overflow-scroll");
  return hasHorizontal && !hasVertical;
}

function isVerticallyScrollable(el: HTMLElement): boolean {
  if (hasHorizontalOnlyOverflowClass(el)) {
    return false;
  }
  const style = window.getComputedStyle(el);
  if (!SCROLLABLE_OVERFLOW_VALUES.has(style.overflowY)) {
    return false;
  }
  return el.scrollHeight > el.clientHeight + 2;
}

function canScrollVertically(el: HTMLElement, deltaY: number): boolean {
  if (deltaY > 0) {
    return el.scrollTop + el.clientHeight < el.scrollHeight - 1;
  }
  if (deltaY < 0) {
    return el.scrollTop > 0;
  }
  return false;
}

function getActiveModals(): HTMLElement[] {
  const candidates = Array.from(
    document.body.querySelectorAll<HTMLElement>(".fixed.inset-0"),
  ).filter(isElementVisible);

  // Preserve DOM order on z-index ties so later-mounted stacked modals win.
  return candidates
    .map((el, index) => ({
      el,
      index,
      zIndex: Number(window.getComputedStyle(el).zIndex) || 0,
    }))
    .sort((a, b) => a.zIndex - b.zIndex || a.index - b.index)
    .map((item) => item.el);
}

function getTopmostModal(): HTMLElement | null {
  const modals = getActiveModals();
  return modals.length > 0 ? modals[modals.length - 1] : null;
}

function findPrimaryScrollableContainer(modal: HTMLElement): HTMLElement | null {
  const candidates: HTMLElement[] = [];

  if (isVerticallyScrollable(modal)) {
    candidates.push(modal);
  }

  const descendants = Array.from(modal.querySelectorAll<HTMLElement>("*"));
  for (const el of descendants) {
    if (!isElementVisible(el)) continue;
    if (isVerticallyScrollable(el)) {
      candidates.push(el);
    }
  }

  if (candidates.length === 0) return null;

  // Prefer layout containers over nested form inputs when picking the main modal body.
  const containerCandidates = candidates.filter(
    (el) => el.tagName !== "TEXTAREA" && el.tagName !== "SELECT",
  );
  const pool = containerCandidates.length > 0 ? containerCandidates : candidates;

  return pool.reduce((best, current) =>
    current.clientHeight > best.clientHeight ? current : best,
  );
}

function resolveTargetElement(eventTarget: EventTarget | null): HTMLElement | null {
  let node = eventTarget instanceof Node ? eventTarget : null;
  while (node && !(node instanceof HTMLElement)) {
    node = node.parentNode;
  }
  return node;
}

function normalizeWheelDeltaY(event: WheelEvent): number {
  if (event.deltaMode === 1) {
    return event.deltaY * 32;
  }
  if (event.deltaMode === 2) {
    return event.deltaY * window.innerHeight;
  }
  return event.deltaY;
}

/**
 * Intercepts wheel events globally whenever any modal is open so scrolling
 * over the backdrop or non-scrollable modal chrome scrolls the active modal
 * instead of the underlying page, while also locking background scroll.
 */
export default function ModalScrollController() {
  useEffect(() => {
    let locked = false;
    let prevHtmlOverflow = "";
    let prevBodyOverflow = "";

    const syncBodyScrollLock = () => {
      const hasModal = getActiveModals().length > 0;
      if (hasModal && !locked) {
        prevHtmlOverflow = document.documentElement.style.overflow;
        prevBodyOverflow = document.body.style.overflow;
        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";
        locked = true;
      } else if (!hasModal && locked) {
        document.documentElement.style.overflow = prevHtmlOverflow;
        document.body.style.overflow = prevBodyOverflow;
        locked = false;
      }
    };

    const observer = new MutationObserver(syncBodyScrollLock);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style"],
    });
    syncBodyScrollLock();

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey || window.matchMedia("print").matches) return;

      const topModal = getTopmostModal();
      if (!topModal) return;

      const target = resolveTargetElement(event.target);

      const deltaY = normalizeWheelDeltaY(event);
      if (deltaY === 0) {
        if (!target || !topModal.contains(target)) {
          event.preventDefault();
        }
        return;
      }

      if (target && topModal.contains(target)) {
        let current: HTMLElement | null = target;
        let hitScrollableInsideModal = false;

        while (current) {
          if (isVerticallyScrollable(current)) {
            hitScrollableInsideModal = true;
            if (canScrollVertically(current, deltaY)) {
              // Let native scrolling handle this inner container smoothly.
              return;
            }
          }
          if (current === topModal) break;
          current = current.parentElement;
        }

        if (hitScrollableInsideModal) {
          // Inner scrollable container is at its top/bottom limit; prevent chaining to body.
          event.preventDefault();
          return;
        }
      }

      // Cursor is on the backdrop, outside the dialog, or over non-scrollable modal chrome.
      event.preventDefault();
      const primaryScrollable = findPrimaryScrollableContainer(topModal);
      if (primaryScrollable) {
        primaryScrollable.scrollTop += deltaY;
      }
    };

    window.addEventListener("wheel", handleWheel, {
      passive: false,
      capture: true,
    });

    return () => {
      window.removeEventListener("wheel", handleWheel, { capture: true });
      observer.disconnect();
      if (locked) {
        document.documentElement.style.overflow = prevHtmlOverflow;
        document.body.style.overflow = prevBodyOverflow;
      }
    };
  }, []);

  return <ThemeSyncController />;
}
