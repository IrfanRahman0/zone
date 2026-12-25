import type { Calls, Name, Reply, Request } from "./messages.ts";

type Waiting = { resolve: (value: never) => void; reject: (error: Error) => void };

export type Engine = {
  ask: <N extends Name>(name: N, ...args: Parameters<Calls[N]>) => Promise<ReturnType<Calls[N]>>;
  close: () => void;
};

// Starts the engine's thread. ask() sends it a question and waits for the matching answer.
export function startEngine(): Engine {
  const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
  const waiting = new Map<number, Waiting>();
  let last = 0;

  worker.addEventListener("message", ({ data }: MessageEvent<Reply>) => {
    const question = waiting.get(data.id);
    waiting.delete(data.id);
    if ("error" in data) question?.reject(new Error(data.error));
    else question?.resolve(data.value as never);
  });
  worker.addEventListener("error", () => {
    for (const question of waiting.values()) question.reject(new Error("The engine could not start. Reload the page to try again."));
    waiting.clear();
  });

  return {
    ask: (name, ...args) =>
      new Promise((resolve, reject) => {
        const id = ++last;
        waiting.set(id, { resolve, reject });
        worker.postMessage({ id, name, args } satisfies Request);
      }),
    close: () => worker.terminate(),
  };
}
