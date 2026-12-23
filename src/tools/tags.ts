import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { apiRequest, type PaginatedResponse, formatPagination } from "../api.js";
import { DEFAULT_PAGE_SIZE } from "../constants.js";

interface Tag {
  tagId: number;
  name: string;
  color: string;
  description?: string;
}

interface TagAssignment {
  tagId: number;
  resourceId: string;
  resourceType: string;
}

function formatTag(t: Tag): string {
  const lines = [`- **${t.name}** (ID: ${t.tagId}, color: ${t.color})`];
  if (t.description) lines.push(`  ${t.description}`);
  return lines.join("\n");
}

export function registerTagTools(server: McpServer): void {
  server.registerTool(
    "contabo_list_tags",
    {
      title: "List Tags",
      description: "List all tags.",
      inputSchema: z.object({
        page: z.number().int().min(1).default(1).describe("Page number"),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE).describe("Items per page"),
        name: z.string().optional().describe("Filter by tag name"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ page, size, name }, ctx) => {
      const params: Record<string, string | number> = { page, size };
      if (name) params.name = name;

      const res = await apiRequest<PaginatedResponse<Tag>>(
        "GET", "tags", ctx.mcpReq.signal, params
      );

      if (!res.data.length) {
        return { content: [{ type: "text", text: "No tags found." }] };
      }

      const lines = ["# Tags", formatPagination(res._pagination), ""];
      lines.push(res.data.map(formatTag).join("\n"));
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  server.registerTool(
    "contabo_create_tag",
    {
      title: "Create Tag",
      description: "Create a new tag for organizing resources.",
      inputSchema: z.object({
        name: z.string().min(1).max(255).describe("Tag name"),
        color: z.string().default("#0A78C3").describe("Hex color (e.g. #FF0000)"),
        description: z.string().optional().describe("Tag description"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ name, color, description }, ctx) => {
      const body: Record<string, unknown> = { name, color };
      if (description) body.description = description;

      const res = await apiRequest<{ data: Tag[] }>(
        "POST", "tags", ctx.mcpReq.signal, undefined, body
      );
      return { content: [{ type: "text", text: `Tag created: ${formatTag(res.data[0])}` }] };
    }
  );

  server.registerTool(
    "contabo_update_tag",
    {
      title: "Update Tag",
      description: "Update a tag's name, color, or description.",
      inputSchema: z.object({
        tagId: z.number().int().describe("The tag ID"),
        name: z.string().optional().describe("New name"),
        color: z.string().optional().describe("New hex color"),
        description: z.string().optional().describe("New description"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ tagId, name, color, description }, ctx) => {
      const body: Record<string, unknown> = {};
      if (name !== undefined) body.name = name;
      if (color !== undefined) body.color = color;
      if (description !== undefined) body.description = description;

      await apiRequest<unknown>(
        "PATCH", `tags/${tagId}`, ctx.mcpReq.signal, undefined, body
      );
      return { content: [{ type: "text", text: `Tag ${tagId} updated.` }] };
    }
  );

  server.registerTool(
    "contabo_delete_tag",
    {
      title: "Delete Tag",
      description: "Delete a tag. It must not be assigned to any resource.",
      inputSchema: z.object({
        tagId: z.number().int().describe("The tag ID"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ tagId }, ctx) => {
      await apiRequest<undefined>("DELETE", `tags/${tagId}`, ctx.mcpReq.signal);
      return { content: [{ type: "text", text: `Tag ${tagId} deleted.` }] };
    }
  );

  server.registerTool(
    "contabo_list_tag_assignments",
    {
      title: "List Tag Assignments",
      description: "List all resources assigned to a specific tag.",
      inputSchema: z.object({
        tagId: z.number().int().describe("The tag ID"),
        page: z.number().int().min(1).default(1).describe("Page number"),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE).describe("Items per page"),
        resourceType: z.string().optional().describe("Filter by type: instance, image, object-storage"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ tagId, page, size, resourceType }, ctx) => {
      const params: Record<string, string | number> = { page, size };
      if (resourceType) params.resourceType = resourceType;

      const res = await apiRequest<PaginatedResponse<TagAssignment>>(
        "GET", `tags/${tagId}/assignments`, ctx.mcpReq.signal, params
      );

      if (!res.data.length) {
        return { content: [{ type: "text", text: `No assignments found for tag ${tagId}.` }] };
      }

      const lines = [`# Assignments for Tag ${tagId}`, formatPagination(res._pagination), ""];
      for (const a of res.data) {
        lines.push(`- ${a.resourceType}: ${a.resourceId}`);
      }
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );
}
