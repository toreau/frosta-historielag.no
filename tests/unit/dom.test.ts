// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { appendHighlighted, createResultLink } from "../../src/lib/search";
import { correctEventLists } from "../../src/scripts/events-today";

describe("search result rendering", () => {
  it("keeps only text and <mark> from excerpts", () => {
    const el = document.createElement("span");
    appendHighlighted(el, 'Om <mark>Logtun</mark> <img src=x onerror="alert(1)"><script>alert(2)</script> kirke');
    expect(el.querySelectorAll("mark")).toHaveLength(1);
    expect(el.querySelector("img, script")).toBeNull();
    expect(el.textContent).toContain("Logtun");
  });

  it("builds result links with DOM APIs and only same-site URLs", () => {
    const classes = { link: "l", title: "t", excerpt: "e" };
    const safe = createResultLink({ url: "/historie/", title: "<b>Historie</b>", excerpt: "x" }, classes);
    expect(safe.getAttribute("href")).toBe("/historie/");
    expect(safe.querySelector("b")).toBeNull();
    expect(safe.textContent).toContain("<b>Historie</b>");
    expect(createResultLink({ url: "javascript:alert(1)", title: "x", excerpt: "" }, classes).getAttribute("href")).toBe("/");
    expect(createResultLink({ url: "//evil.example/", title: "x", excerpt: "" }, classes).getAttribute("href")).toBe("/");
  });
});

describe("upcoming events correction", () => {
  function setup() {
    document.body.innerHTML = `
      <ul data-upcoming data-past-target="past" data-empty-target="empty">
        <li data-event-end="2026-03-10">Kurs</li>
        <li data-event-end="2026-12-24">Julemøte</li>
      </ul>
      <p id="empty" hidden>Ingen kommende</p>
      <section hidden><ul id="past"><li data-event-end="2025-01-01">Gammelt</li></ul></section>`;
  }

  it("moves past events to the past list", () => {
    setup();
    correctEventLists(document, "2026-12-02");
    expect([...document.querySelectorAll("[data-upcoming] li")].map((li) => li.textContent)).toEqual(["Julemøte"]);
    expect(document.querySelector("#past li")?.textContent).toBe("Kurs");
    expect(document.querySelector("section")?.hidden).toBe(false);
  });

  it("shows the empty message when nothing is upcoming", () => {
    setup();
    correctEventLists(document, "2027-01-01");
    expect((document.querySelector("[data-upcoming]") as HTMLElement).hidden).toBe(true);
    expect(document.getElementById("empty")?.hidden).toBe(false);
  });

  it("keeps an event on its last day", () => {
    setup();
    correctEventLists(document, "2026-12-24");
    expect(document.querySelectorAll("[data-upcoming] li")).toHaveLength(1);
  });
});
