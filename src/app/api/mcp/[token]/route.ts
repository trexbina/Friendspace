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

const NO_PAGE = {
  isError: true,
  content: [
    {
      type: "text" as const,
      text: "The user has no page with that id. Call list_my_share_spaces to see their pages.",
    },
  ],
};

/** Tools that work only for the owner of the connection. */
function buildServer(connectionId: number, userId: number, origin: string) {
  const ownPage = (id: number) => prisma.shareSpace.findFirst({ where: { id, userId } });
  const loadDraft = async (db: Prisma.TransactionClient = prisma) => {
    const row = await db.aiConnection.findUnique({
      where: { id: connectionId },
      select: { draft: true, draftAt: true },
    });
    return { draft: (row?.draft ?? null) as unknown as AiDraft | null, at: row?.draftAt ?? null };
  };
  const saveDraft = async (draft: AiDraft, db: Prisma.TransactionClient = prisma) => {
    await db.aiConnection.update({
      where: { id: connectionId },
      data: { draft: draft as unknown as Prisma.InputJsonValue, draftAt: new Date() },
    });
    const text = draft.pageId
      ? `Changes sent, not live yet. Give the user this link: ${origin}/sharespace/${draft.pageId}?edit=1 There they press Use this draft, check it, and press Save.`
      : `Draft sent, not public yet. Give the user this link: ${origin}/sharespace There they press Review, then Use this draft, check it, and press Publish.`;
    return { content: [{ type: "text" as const, text }] };
  };

  const server = new McpServer(
    { name: "thinkspace", title: "Thinkspace", version: "1.1.0" },
    {
      instructions:
        "Helps the user write a Share Space, a page for one idea on Thinkspace. For a new page, use send_draft. To change a page they already have, first call list_my_share_spaces to get its id. Then use edit_section for one tab, or send_draft with that pageId to rewrite everything. Nothing you send is public: the user reviews it and presses Publish or Save. Write plain text, because Markdown is not displayed. The one exception is a line like ![](/api/uploads/... or https://...), which is a picture the user added: keep it or move it, but do not change its address or invent new ones. A linked word looks like [word](address): keep those too. You may add new ones to web addresses you are sure of, or to another Share Space as [word](/sharespace/ID). Styled words stand between tags on one line: {b}bold{/b}, {i}italic{/i}, {u}underlined{/u}, {small}, {large} and {huge}. Keep them, and use them sparingly, for example {large}{b}Heading{/b}{/large}. You cannot upload pictures. Suggest where one would help, and the user can press Add image.",
    }
  );

  server.registerTool(
    "list_my_share_spaces",
    {
      title: "Read my Share Spaces",
      description:
        "Returns the id, link and full text of the user's own Share Spaces, newest first, and any draft still waiting for them. Use it before changing a page they already have.",
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      const [rows, waiting] = await Promise.all([
        prisma.shareSpace.findMany({
          where: { userId },
          orderBy: { updatedAt: "desc" },
          take: 20,
        }),
        loadDraft(),
      ]);
      const pages = rows.map((r) => ({
        id: r.id,
        link: `${origin}/sharespace/${r.id}`,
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
      return { content: [{ type: "text", text: JSON.stringify({ pages, draftWaiting: waiting.draft }) }] };
    }
  );

  server.registerTool(
    "send_draft",
    {
      title: "Send a draft to the editor",
      description:
        "Sends a complete page to the user for review. Leave out pageId for a new page, or give it to replace the text of an existing one. Nothing is published. Sending again replaces the earlier draft.",
      inputSchema: {
        pageId: z
          .number()
          .int()
          .positive()
          .optional()
          .describe("The id of the page to change, from list_my_share_spaces. Leave out for a new page"),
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
    async ({ theme, pageId, ...rest }) => {
      if (pageId && !(await ownPage(pageId))) return NO_PAGE;
      return saveDraft({ ...rest, theme: theme ?? "", pageId: pageId ?? null });
    }
  );

  server.registerTool(
    "edit_section",
    {
      title: "Change one section",
      description:
        "Changes the text of one tab of an existing page, or adds a tab, and leaves the rest alone. Several calls for the same page add up in one draft. Nothing is live until the user saves it.",
      inputSchema: {
        pageId: z.number().int().positive().describe("The page's id, from list_my_share_spaces"),
        section: z
          .string()
          .trim()
          .min(1)
          .max(60)
          .describe('Tab name. Use "Overview" for the main text. A name that does not exist adds a tab'),
        content: z.string().trim().min(1).max(20000).describe("The tab's full new text, in plain text"),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async ({ pageId, section, content }) => {
      const page = await ownPage(pageId);
      if (!page) return NO_PAGE;
      return prisma.$transaction(async (db) => {
        // Apps can send several sections at once. Waiting in line keeps them all.
        await db.$queryRaw`SELECT id FROM ai_connections WHERE id = ${connectionId} FOR UPDATE`;
        const waiting = await loadDraft(db);
        // A draft older than the user's own last edit would undo that edit.
        const current = waiting.at !== null && waiting.at > page.updatedAt;
        const draft: AiDraft =
          waiting.draft?.pageId === pageId && current
            ? waiting.draft
            : {
                title: page.title,
                tagline: page.tagline ?? "",
                category: page.category,
                description: page.description,
                sections: sanitizeShareSections(page.sections).map((s) => ({
                  title: s.title,
                  content: s.content,
                })),
                theme: "",
                pageId,
              };
        const name = section.toLowerCase();
        const existing = draft.sections.find((s) => s.title.toLowerCase() === name);
        if (existing) existing.content = content;
        else if (name === "overview") draft.description = content;
        else if (draft.sections.length < 20) draft.sections.push({ title: section, content });
        else {
          return {
            isError: true,
            content: [{ type: "text", text: "This page already has 20 tabs, which is the limit." }],
          };
        }
        return saveDraft(draft, db);
      });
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
  const server = buildServer(connection.id, connection.userId, new URL(req.url).origin);
  const transport = new WebStandardStreamableHTTPServerTransport({ enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(req, { parsedBody: body });
}

const notAllowed = () =>
  new Response(null, { status: 405, headers: { Allow: "POST" } });
export { notAllowed as GET, notAllowed as DELETE };
