import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { friendlyClientName, hashAiToken, liveConnection } from "@/lib/ai-connections";
import type { AiDraft } from "@/lib/ai-draft";
import { prisma } from "@/lib/prisma";
import { SHARE_SPACE_CATEGORIES, SHARE_THEMES, sanitizeShareSections } from "@/lib/sharespace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BODY = 500_000;

const rpcError = (status: number, message: string) =>
  Response.json({ jsonrpc: "2.0", error: { code: -32000, message }, id: null }, { status });

const categories = SHARE_SPACE_CATEGORIES as readonly string[];
const themes = SHARE_THEMES.map((t) => t.id);

/** Tools that work only for the owner of the connection. */
function buildServer(connectionId: number, userId: number) {
  const server = new McpServer(
    { name: "thinkspace", title: "Thinkspace", version: "1.0.0" },
    {
      instructions:
        "Helps the user write a Share Space, a page for one idea on Thinkspace. Use send_draft to put your text in their editor. Drafts are not public: the user reviews them and presses Publish. Write plain text, because Markdown is not displayed.",
    }
  );

  server.registerTool(
    "list_my_share_spaces",
    {
      title: "Read my Share Spaces",
      description:
        "Returns the text of the user's own Share Spaces, newest first. Use it before improving a page they already have.",
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      const rows = await prisma.shareSpace.findMany({
        where: { userId },
        orderBy: { updatedAt: "desc" },
        take: 20,
      });
      const pages = rows.map((r) => ({
        title: r.title,
        tagline: r.tagline ?? "",
        category: r.category,
        visibility: r.visibility,
        description: r.description,
        sections: sanitizeShareSections(r.sections).map(({ title, content }) => ({
          title,
          content,
        })),
      }));
      return { content: [{ type: "text", text: JSON.stringify(pages) }] };
    }
  );

  server.registerTool(
    "send_draft",
    {
      title: "Send a draft to the editor",
      description:
        "Sends a complete page to the user's open Share Space editor, for a new page or to replace the text of the one they are editing. Nothing is published. Sending again replaces the earlier draft.",
      inputSchema: {
        title: z.string().trim().min(1).max(140).describe("Short name of the idea"),
        tagline: z.string().trim().max(160).default("").describe("One short line under the title"),
        category: z.enum(categories as [string, ...string[]]).default("Idea"),
        description: z
          .string()
          .trim()
          .min(1)
          .max(20000)
          .describe("Main text in plain text. Use blank lines and • bullets, not Markdown"),
        sections: z
          .array(
            z.object({
              title: z.string().trim().min(1).max(60).describe("Tab name"),
              content: z.string().trim().max(20000).describe("Plain text"),
            })
          )
          .max(20)
          .default([])
          .describe("Extra tabs, such as Roadmap or Pricing"),
        theme: z
          .enum(themes as [string, ...string[]])
          .optional()
          .describe("Look of the page. Leave out to keep the current look"),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async ({ theme, ...rest }) => {
      const draft: AiDraft = { ...rest, theme: theme ?? "" };
      await prisma.aiConnection.update({
        where: { id: connectionId },
        data: { draft: draft as unknown as Prisma.InputJsonValue, draftAt: new Date() },
      });
      return {
        content: [
          {
            type: "text",
            text: "Draft sent. Tell the user to open Share Space, press Create Share Space or Edit page, choose Use this draft, and publish when they are happy with it.",
          },
        ],
      };
    }
  );

  return server;
}

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const connection = await prisma.aiConnection.findFirst({
    where: { tokenHash: hashAiToken(token), user: { status: "active" }, ...liveConnection() },
    select: { id: true, userId: true },
  });
  if (!connection) return rpcError(404, "This link was turned off. Make a new one in Thinkspace.");

  const text = await req.text();
  if (text.length > MAX_BODY) return rpcError(413, "That is too long.");
  let body: { method?: unknown; params?: { clientInfo?: { name?: unknown } } };
  try {
    body = JSON.parse(text);
  } catch {
    return rpcError(400, "Invalid JSON.");
  }

  await prisma.aiConnection.update({
    where: { id: connection.id },
    data: {
      lastUsedAt: new Date(),
      ...(body?.method === "initialize"
        ? { clientName: friendlyClientName(body.params?.clientInfo?.name) }
        : {}),
    },
  });

  // Each request stands alone, so any server instance can answer it.
  const server = buildServer(connection.id, connection.userId);
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(req, { parsedBody: body });
}

const notAllowed = () =>
  new Response(null, { status: 405, headers: { Allow: "POST" } });
export { notAllowed as GET, notAllowed as DELETE };
