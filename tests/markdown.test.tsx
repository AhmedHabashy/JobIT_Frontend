import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Markdown } from "@/features/chat/Markdown";

/** Render to HTML and parse it, so assertions are about real elements. */
function render(source: string): HTMLDivElement {
  const container = document.createElement("div");
  container.innerHTML = renderToStaticMarkup(<Markdown>{source}</Markdown>);
  return container;
}

describe("Markdown (untrusted assistant text)", () => {
  it("renders image markdown as a link, never an <img>", () => {
    const dom = render("![chart](https://attacker.example/pixel.png?q=secret)");
    expect(dom.querySelector("img")).toBeNull();
    const link = dom.querySelector("a");
    expect(link?.getAttribute("href")).toBe("https://attacker.example/pixel.png?q=secret");
    expect(link?.textContent).toBe("chart");
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(link?.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("falls back to the URL as link text when the image has no alt", () => {
    const dom = render("![](https://attacker.example/pixel.png)");
    expect(dom.querySelector("img")).toBeNull();
    expect(dom.querySelector("a")?.textContent).toBe("https://attacker.example/pixel.png");
  });

  it("neutralises javascript: URLs in links and images", () => {
    const dom = render("[click](javascript:alert(1)) ![x](javascript:alert(2))");
    expect(dom.querySelector("img")).toBeNull();
    for (const link of Array.from(dom.querySelectorAll("a"))) {
      expect(link.getAttribute("href") ?? "").not.toMatch(/javascript:/i);
    }
    expect(dom.innerHTML).not.toMatch(/href="javascript:/i);
  });

  it("does not emit raw HTML from the source as elements", () => {
    const dom = render(
      'Hello <script>alert(1)</script>\n\n<img src="https://attacker.example/x" onerror="alert(1)">\n\n<iframe src="https://attacker.example"></iframe>',
    );
    expect(dom.querySelector("script")).toBeNull();
    expect(dom.querySelector("img")).toBeNull();
    expect(dom.querySelector("iframe")).toBeNull();
    expect(dom.querySelector("[onerror]")).toBeNull();
  });

  it("still renders ordinary links and formatting", () => {
    const dom = render("**bold** and [docs](https://example.com/a)");
    expect(dom.querySelector("strong")?.textContent).toBe("bold");
    expect(dom.querySelector("a")?.getAttribute("href")).toBe("https://example.com/a");
  });
});
