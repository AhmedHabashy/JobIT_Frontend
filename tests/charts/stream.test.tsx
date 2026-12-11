import { describe, expect, it, vi } from "vitest";
import { act, render, renderHook, waitFor } from "@testing-library/react";
import type { Chart, Message } from "@/types/api";
import { FIXTURE_CASES } from "@/dev/galleryCases";
import { UNAVAILABLE_TEXT } from "@/features/chat/charts/unavailableText";

vi.mock("@/api/sessions", () => ({
  createSession: vi.fn(async () => ({ session_id: "s1" })),
  streamMessage: vi.fn(),
}));

const { streamMessage } = await import("@/api/sessions");
const { useChatStream } = await import("@/features/chat/useChatStream");
const { MessageBubble } = await import("@/features/chat/MessageBubble");

function sse(frames: [event: string, data: unknown][]): ReadableStream<Uint8Array> {
  const text = frames.map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join("");
  const bytes = new TextEncoder().encode(text);
  return new ReadableStream({
    start(c) {
      // Split mid-frame to exercise reassembly.
      c.enqueue(bytes.slice(0, 37));
      c.enqueue(bytes.slice(37));
      c.close();
    },
  });
}

const pathway = FIXTURE_CASES.find((c) => c.name === "pathway_en.json")!.payload as Chart;
const legacy: Chart = { chart_type: "bar", rtl: true, plotly_json: '{"data":[],"layout":{}}' };

describe("live chart frames", () => {
  it("accumulate in order and render through the same ChartRenderer as stored charts", async () => {
    vi.mocked(streamMessage).mockResolvedValue({
      body: sse([
        ["text", { content: "Here " }],
        ["chart", pathway],
        ["chart", legacy],
        ["text", { content: "you go." }],
        ["done", { message_id: "m1" }],
      ]),
    } as Response);

    const finished: Message[] = [];
    const { result } = renderHook(() =>
      useChatStream({
        sessionId: "s1",
        onSessionCreated: () => {},
        onUserMessage: () => {},
        onAssistantMessage: (m) => finished.push(m),
        onDone: () => {},
        onError: (e) => {
          throw e;
        },
      }),
    );
    await act(() => result.current.send("hi", null));

    expect(finished).toHaveLength(1);
    const msg = finished[0]!;
    expect(msg.content).toBe("Here you go.");
    expect(msg.charts).toEqual([pathway, legacy]);

    // The stored message and a live frame share the payload shape and component.
    const { container } = render(<MessageBubble role="assistant" content={msg.content} charts={msg.charts} />);
    await waitFor(() => expect(container.querySelector("svg")).not.toBeNull());
    expect(container.querySelectorAll('figure[data-chart-type="pathway"]')).toHaveLength(1);
    const note = container.querySelector('[role="note"]')!;
    expect(note.textContent).toContain(UNAVAILABLE_TEXT.ar);
    expect(container.textContent).toContain("Here you go.");
  });

  it("a user message never renders charts", () => {
    const { container } = render(<MessageBubble role="user" content="hi" charts={[pathway]} />);
    expect(container.querySelector("figure, [role=note]")).toBeNull();
  });
});
