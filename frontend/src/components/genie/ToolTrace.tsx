import {
  Check,
  ChevronDown,
  LoaderCircle,
  MessageSquareText,
  X,
} from "lucide-react";
import type { Tool } from "@/api/chat";
const labels: Record<string, string> = {
  search_restaurants: "Find restaurants",
  get_menu: "Check menu",
  view_cart: "Read cart",
  add_to_cart: "Update cart",
  preview_order: "Review order",
  place_order: "Place order",
  track_order: "Track order",
  cancel_order: "Cancel order",
};
export function ToolTrace({ tools }: { tools: Tool[] }) {
  return (
    <details className="trace">
      <summary className="row">
        <MessageSquareText size={15} />
        {tools.length} tool {tools.length === 1 ? "call" : "calls"}
        <ChevronDown size={15} />
      </summary>
      {tools.map((tool, i) => (
        <div className="toolRow" key={i}>
          {tool.ok === undefined ? (
            <LoaderCircle className="motion-safe:animate-spin" size={15} />
          ) : tool.ok ? (
            <Check aria-label="Succeeded" size={16} />
          ) : (
            <X aria-label="Failed" size={16} />
          )}
          <div>
            <strong>{labels[tool.name] ?? tool.name}</strong>{" "}
            <code>{tool.name}</code>
            {Object.entries(tool.args ?? {}).map(([name, value]) => (
              <span className="toolArg" key={name}>
                {name.replaceAll("_", " ")} · {String(value)}
              </span>
            ))}
            <p>{tool.summary ?? "Running…"}</p>
          </div>
        </div>
      ))}
    </details>
  );
}
