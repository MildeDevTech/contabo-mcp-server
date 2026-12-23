import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { apiRequest, type PaginatedResponse, formatPagination } from "../api.js";
import { DEFAULT_PAGE_SIZE } from "../constants.js";

interface Snapshot {
  snapshotId: string;
  name: string;
  description: string;
  instanceId: number;
  createdDate: string;
  autoDeleteDate: string;
  imageId: string;
}

function formatSnapshot(s: Snapshot): string {
  return [
    `## ${s.name} (ID: ${s.snapshotId})`,
    `- Instance: ${s.instanceId}`,
    `- Image: ${s.imageId}`,
    `- Created: ${s.createdDate}`,
    `- Auto-delete: ${s.autoDeleteDate}`,
    s.description ? `- Description: ${s.description}` : "",
  ].filter(Boolean).join("\n");
}

export function registerSnapshotTools(server: McpServer): void {
  server.registerTool(
    "contabo_list_snapshots",
    {
      title: "List Snapshots",
      description: "List snapshots for a specific Contabo instance.",
      inputSchema: z.object({
        instanceId: z.number().int().describe("The instance ID"),
        page: z.number().int().min(1).default(1).describe("Page number"),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE).describe("Items per page"),
        name: z.string().optional().describe("Filter by snapshot name (substring)"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ instanceId, page, size, name }, ctx) => {
      const params: Record<string, string | number> = { page, size };
      if (name) params.name = name;

      const res = await apiRequest<PaginatedResponse<Snapshot>>(
        "GET", `compute/instances/${instanceId}/snapshots`, ctx.mcpReq.signal, params
      );

      if (!res.data.length) {
        return { content: [{ type: "text", text: `No snapshots found for instance ${instanceId}.` }] };
      }

      const lines = [`# Snapshots for Instance ${instanceId}`, formatPagination(res._pagination), ""];
      lines.push(res.data.map(formatSnapshot).join("\n\n"));
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  server.registerTool(
    "contabo_create_snapshot",
    {
      title: "Create Snapshot",
      description: "Create a snapshot of a Contabo instance.",
      inputSchema: z.object({
        instanceId: z.number().int().describe("The instance ID"),
        name: z.string().min(1).max(30).describe("Snapshot name (1-30 characters)"),
        description: z.string().max(255).optional().describe("Snapshot description (up to 255 characters)"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ instanceId, name, description }, ctx) => {
      const body: Record<string, unknown> = { name };
      if (description) body.description = description;

      const res = await apiRequest<{ data: Snapshot[] }>(
        "POST", `compute/instances/${instanceId}/snapshots`, ctx.mcpReq.signal, undefined, body
      );
      return {
        content: [{ type: "text", text: `Snapshot created.\n\n${formatSnapshot(res.data[0])}` }],
      };
    }
  );

  server.registerTool(
    "contabo_delete_snapshot",
    {
      title: "Delete Snapshot",
      description: "Delete a snapshot from a Contabo instance.",
      inputSchema: z.object({
        instanceId: z.number().int().describe("The instance ID"),
        snapshotId: z.string().describe("The snapshot ID"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ instanceId, snapshotId }, ctx) => {
      await apiRequest<undefined>(
        "DELETE", `compute/instances/${instanceId}/snapshots/${snapshotId}`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: `Snapshot ${snapshotId} deleted from instance ${instanceId}.` }] };
    }
  );

  server.registerTool(
    "contabo_rollback_snapshot",
    {
      title: "Rollback Snapshot",
      description:
        "Restore an instance to a snapshot. WARNING: Snapshots newer than the selected one will be deleted.",
      inputSchema: z.object({
        instanceId: z.number().int().describe("The instance ID"),
        snapshotId: z.string().describe("The snapshot ID to roll back to"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ instanceId, snapshotId }, ctx) => {
      await apiRequest<unknown>(
        "POST", `compute/instances/${instanceId}/snapshots/${snapshotId}/rollback`, ctx.mcpReq.signal
      );
      return {
        content: [{
          type: "text",
          text: `Instance ${instanceId} is being restored to snapshot ${snapshotId}. Newer snapshots have been deleted.`,
        }],
      };
    }
  );
}
