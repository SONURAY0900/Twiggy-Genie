import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getOrder, streamOrder, terminal, type Details } from "@/api/tracking";
import { useAuth } from "@/store/auth";
export function useOrderStream(id: string) {
  const client = useQueryClient();
  const user = useAuth((s) => s.id);
  const key = ["order", user, id];
  const result = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getOrder(id, signal),
    staleTime: 0,
  });
  const live =
    !!result.data && !terminal(result.data.status) && !result.isFetching;
  const [retry, setRetry] = useState(false);
  useEffect(() => {
    if (!live) return;
    const controller = new AbortController();
    let timer: number,
      finished = false,
      delay = 1500;
    async function connect() {
      try {
        await streamOrder(id, controller.signal, (next) => {
          finished = terminal(next.status);
          setRetry(false);
          delay = 1500;
          client.setQueryData<Details>(["order", user, id], (existing) =>
            existing && terminal(existing.status) ? existing : next,
          );
        });
      } catch {
        /* Recover from interrupted streams using the next full server event. */
      }
      if (controller.signal.aborted || finished) return;
      setRetry(true);
      timer = window.setTimeout(connect, delay);
      delay = Math.min(delay * 2, 15000);
    }
    void connect();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [client, id, user, live]);
  return {
    ...result,
    reconnecting: live && retry,
    save: (order: Details) => client.setQueryData(key, order),
  };
}
