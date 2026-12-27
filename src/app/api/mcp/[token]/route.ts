import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { friendlyClientName, hashAiToken, liveConnection } from "@/lib/ai-connections";
import type { AiDraft, AiThreadDraft } from "@/lib/ai-draft";
import { prisma } from "@/lib/prisma";
import { SHARE_SPACE_CATEGORIES, SHARE_THEMES, sanitizeShareSections } from "@/lib/sharespace";
import { sanitizeThreadDoc } from "@/lib/thread-doc";
import { threadDocToMarkdown } from "@/lib/thread-markdown";
import { THREAD_TITLE_MAX, THREAD_TOPICS } from "@/lib/threads";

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

const NO_THREAD = {
  isError: true,
  content: [
    {
      type: "text" as const,
      text: "The user has no thread with that id. Call list_my_threads to see their threads.",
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
    { name: "thinkspace", title: "Thinkspace", version: "1.2.0" },
    {
      instructions:
        "Helps the user write on Thinkspace, which has Share Spaces (a page for one idea) and threads (posts that others read, vote on and answer). Threads: use send_thread_draft for a new thread. To change one, first call list_my_threads and read_thread, then send_thread_draft with that threadId and the full new text. Threads use Markdown. The rest of this text is about Share Spaces only. For a new page, use send_draft. To change a page they already have, first call list_my_share_spaces to get its id. Then use edit_section for one tab, or send_draft with that pageId to rewrite everything. Nothing you send is public: the user reviews it and presses Publish or Save. Write plain text, because Markdown is not displayed. The one exception is a line like ![](/api/uploads/... or https://...), which is a picture the user added: keep it or move it, but do not change its address or invent new ones. A linked word looks like [word](address): keep those too. You may add new ones to web addresses you are sure of, or to another Share Space as [word](/sharespace/ID). Styled words stand between tags on one line: {b}bold{/b}, {i}italic{/i}, {u}underlined{/u}, {small}, {large} and {huge}. Keep them, and use them sparingly, for example {large}{b}Heading{/b}{/large}. You cannot upload pictures. Suggest where one would help, and the user can press Add image.",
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

  server.registerTool(
    "list_my_threads",
    {
      title: "List my threads",
      description:
        "Returns the id, title, topic, link and first words of the user's own threads, newest first. Use read_thread for the full text.",
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => {
      const rows = await prisma.thread.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        take: 50,
        select: { id: true, title: true, topic: true, excerpt: true },
      });
      const threads = rows.map((r) => ({ ...r, link: `${origin}/threads/${r.id}` }));
      return { content: [{ type: "text", text: JSON.stringify({ threads }) }] };
    }
  );

  server.registerTool(
    "read_thread",
    {
      title: "Read one of my threads",
      description:
        "Returns the full text of one of the user's own threads as Markdown. Use it before changing a thread.",
      inputSchema: {
        threadId: z.number().int().positive().describe("The thread's id, from list_my_threads"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ threadId }) => {
      const row = await prisma.thread.findFirst({
        where: { id: threadId, userId },
        select: { id: true, title: true, topic: true, content: true },
      });
      if (!row) return NO_THREAD;
      const thread = { ...row, content: threadDocToMarkdown(sanitizeThreadDoc(row.content)) };
      return { content: [{ type: "text", text: JSON.stringify(thread) }] };
    }
  );

  server.registerTool(
    "send_thread_draft",
    {
      title: "Send a thread draft to the editor",
      description:
        "Sends a complete thread to the user for review. Leave out threadId for a new thread, or give it to replace the text of an existing one. Nothing is published. Sending again replaces the earlier thread draft.",
      inputSchema: {
        threadId: z
          .number()
          .int()
          .positive()
          .optional()
          .describe("The id of the thread to change, from list_my_threads. Leave out for a new thread"),
        title: z.string().trim().min(1).max(THREAD_TITLE_MAX),
        topic: z
          .enum(THREAD_TOPICS)
          .optional()
          .describe("Leave out to keep the current topic"),
        content: z
          .string()
          .trim()
          .min(1)
          .max(50000)
          .describe(
            "The full text in Markdown: ## and ### headings, **bold**, *italic*, lists, > quotes, [links](https://...). Do not repeat the title. Keep lines like ![](address), which are the user's pictures, exactly as they are, and do not invent new ones. Copy parts you do not change word for word, so they keep their colors and sizes"
          ),
        theme: z
          .enum(themes as [string, ...string[]])
          .optional()
          .describe("Look of the thread. Leave out to keep the current look"),
      },
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
    },
    async ({ threadId, title, topic, content, theme }) => {
      if (threadId && !(await prisma.thread.count({ where: { id: threadId, userId } }))) {
        return NO_THREAD;
      }
      const draft: AiThreadDraft = {
        title,
        topic: topic ?? "",
        content,
        theme: theme ?? "",
        threadId: threadId ?? null,
      };
      await prisma.aiConnection.update({
        where: { id: connectionId },
        data: {
          threadDraft: draft as unknown as Prisma.InputJsonValue,
          threadDraftAt: new Date(),
        },
      });
      const link = `${origin}/threads/${threadId ? `${threadId}/edit` : "new"}?ai=1`;
      const text = `Draft sent, not public yet. Give the user this link: ${link} There they press Use this draft, check it, and press ${threadId ? "Save" : "Publish"}.`;
      return { content: [{ type: "text", text }] };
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
