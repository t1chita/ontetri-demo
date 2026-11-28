import { createServerFn } from "@tanstack/react-start";
import { amountSchema, config, quoteSchema } from "./ontetri";

export const getQuote = createServerFn({ method: "GET" })
  .inputValidator((amount: number) => amountSchema.parse(amount))
  .handler(async ({ data }) => {
    const response = await fetch(`${config.apiBase}/api/public/quote?amount=${data}`, {
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) throw new Error("Quote unavailable");
    return quoteSchema.parse(await response.json());
  });
