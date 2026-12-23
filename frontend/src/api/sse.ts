export async function readEvents(
  stream: ReadableStream<Uint8Array>,
  handle: (event: string, data: string) => void,
) {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "",
    event = "",
    lines: string[] = [];
  function line(value: string) {
    if (value === "") {
      if (lines.length) handle(event || "message", lines.join("\n"));
      event = "";
      lines = [];
      return;
    }
    const colon = value.indexOf(":");
    const key = colon === -1 ? value : value.slice(0, colon);
    const field = colon === -1 ? "" : value.slice(colon + 1).replace(/^ /, "");
    if (key === "event") event = field;
    if (key === "data") lines.push(field);
  }
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      let index;
      while ((index = buffer.search(/[\r\n]/)) !== -1) {
        if (!done && buffer[index] === "\r" && index === buffer.length - 1)
          break;
        line(buffer.slice(0, index));
        buffer = buffer.slice(
          index + (buffer.startsWith("\r\n", index) ? 2 : 1),
        );
      }
      if (done) break;
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}
