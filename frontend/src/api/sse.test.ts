import { it, expect } from "vitest";
import { readEvents } from "./sse";
it("preserves UTF-8, multiline data and CRLF across byte boundaries", async () => {
  const data = new TextEncoder().encode(
    ": ping\r\nevent: token\r\ndata: ₹200\r\ndata: dinner\r\n\r\ndata: hi\n\nevent: done\ndata: {}\n\n",
  );
  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      for (const byte of data) c.enqueue(Uint8Array.of(byte));
      c.close();
    },
  });
  const values: string[][] = [];
  await readEvents(stream, (e, d) => values.push([e, d]));
  expect(values).toEqual([
    ["token", "₹200\ndinner"],
    ["message", "hi"],
    ["done", "{}"],
  ]);
});
