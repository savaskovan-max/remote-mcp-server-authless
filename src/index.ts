import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

interface Env {
  GEMINI_API_KEY: string;
}

function createServer(env: Env) {
  const server = new McpServer({
    name: "Gemini Assistant",
    version: "1.0.0",
  });

  server.registerTool(
    "gemini_generate",
    {
      description: "Send a task or question to Google Gemini and return its answer.",
      inputSchema: z.object({
        prompt: z.string().min(1).max(30000),
      }),
    },
    async ({ prompt }) => {
      try {
        if (!env.GEMINI_API_KEY) {
          throw new Error("GEMINI_API_KEY is missing.");
        }

        const result = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": env.GEMINI_API_KEY,
            },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: {
                temperature: 0.4,
                maxOutputTokens: 4096,
              },
            }),
          },
        );

        const data: any = await result.json();

        if (!result.ok) {
          throw new Error(data.error?.message || `Gemini API error: ${result.status}`);
        }

        const answer =
          data.candidates?.[0]?.content?.parts
            ?.map((part: any) => part.text || "")
            .join("") || "Gemini returned an empty response.";

        return {
          content: [{ type: "text" as const, text: answer }],
        };
      } catch (error) {
        return {
          isError: true,
          content: [{
            type: "text" as const,
            text: error instanceof Error ? error.message : "Unknown Gemini error.",
          }],
        };
      }
    },
  );

  return server;
}

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    return createMcpHandler(() => createServer(env))(request, env, ctx);
  },
} satisfies ExportedHandler<Env>;
