/**
 * The site is static, so «upcoming» is decided at build time. This moves
 * events whose last day has passed (in Norwegian time) out of upcoming
 * lists, in case the last build is older than the event.
 *
 * Markup: a list with `data-upcoming` (optionally `data-past-target` and
 * `data-empty-target` element ids) containing items with `data-event-end`.
 */
export function osloToday(now = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Oslo" }).format(now);
}

export function correctEventLists(root: ParentNode = document, today = osloToday()): void {
  for (const list of root.querySelectorAll<HTMLElement>("[data-upcoming]")) {
    const past = list.dataset.pastTarget ? document.getElementById(list.dataset.pastTarget) : null;
    for (const item of list.querySelectorAll<HTMLElement>("[data-event-end]")) {
      if ((item.dataset.eventEnd ?? "") >= today) continue;
      if (past) {
        past.prepend(item);
        past.closest<HTMLElement>("[hidden]")?.removeAttribute("hidden");
      } else {
        item.remove();
      }
    }
    if (!list.querySelector("[data-event-end]")) {
      list.hidden = true;
      const empty = list.dataset.emptyTarget ? document.getElementById(list.dataset.emptyTarget) : null;
      if (empty) empty.hidden = false;
    }
  }
}

correctEventLists();
