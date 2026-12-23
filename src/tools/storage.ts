import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { apiRequest, type PaginatedResponse, formatPagination } from "../api.js";
import { DEFAULT_PAGE_SIZE } from "../constants.js";

interface ObjectStorage {
  objectStorageId: string;
  displayName: string;
  dataCenter: string;
  region: string;
  status: string;
  totalPurchasedSpaceTB: number;
  usedSpaceTB?: number;
  s3Url: string;
  s3TenantId: string;
  autoScaling?: { state: string; sizeLimitTB: number; errorMessage?: string };
  cancelDate?: string;
}

function formatStorage(s: ObjectStorage): string {
  const lines = [
    `## ${s.displayName || "Object Storage"} (ID: ${s.objectStorageId})`,
    `- Status: ${s.status}`,
    `- Region: ${s.region} / ${s.dataCenter}`,
    `- Size: ${s.totalPurchasedSpaceTB} TB purchased`,
    `- S3 URL: ${s.s3Url}`,
    `- Tenant ID: ${s.s3TenantId}`,
  ];
  if (s.usedSpaceTB !== undefined) lines.push(`- Used: ${s.usedSpaceTB} TB`);
  if (s.autoScaling) lines.push(`- Auto-scaling: ${s.autoScaling.state} (limit: ${s.autoScaling.sizeLimitTB} TB)`);
  if (s.cancelDate) lines.push(`- Cancel date: ${s.cancelDate}`);
  return lines.join("\n");
}

export function registerStorageTools(server: McpServer): void {
  server.registerTool(
    "contabo_list_object_storages",
    {
      title: "List Object Storages",
      description: "List all Contabo S3-compatible object storage instances.",
      inputSchema: z.object({
        page: z.number().int().min(1).default(1).describe("Page number"),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE).describe("Items per page"),
        region: z.string().optional().describe("Filter by region"),
        displayName: z.string().optional().describe("Filter by display name"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ page, size, region, displayName }, ctx) => {
      const params: Record<string, string | number> = { page, size };
      if (region) params.region = region;
      if (displayName) params.displayName = displayName;

      const res = await apiRequest<PaginatedResponse<ObjectStorage>>(
        "GET", "object-storages", ctx.mcpReq.signal, params
      );

      if (!res.data.length) {
        return { content: [{ type: "text", text: "No object storages found." }] };
      }

      const lines = ["# Object Storages", formatPagination(res._pagination), ""];
      lines.push(res.data.map(formatStorage).join("\n\n"));
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  server.registerTool(
    "contabo_get_object_storage",
    {
      title: "Get Object Storage",
      description: "Get details of a specific object storage instance.",
      inputSchema: z.object({
        objectStorageId: z.string().describe("The object storage ID"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ objectStorageId }, ctx) => {
      const res = await apiRequest<{ data: ObjectStorage[] }>(
        "GET", `object-storages/${objectStorageId}`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: formatStorage(res.data[0]) }] };
    }
  );

  server.registerTool(
    "contabo_create_object_storage",
    {
      title: "Create Object Storage",
      description: "Create a new S3-compatible object storage. Only one per location allowed.",
      inputSchema: z.object({
        region: z.string().default("EU").describe("Region (EU, US-central, SIN, etc.)"),
        totalPurchasedSpaceTB: z.number().describe("Storage size in TB"),
        displayName: z.string().optional().describe("Display name"),
        autoScalingState: z.string().optional().describe("Auto-scaling state: enabled or disabled"),
        autoScalingSizeLimitTB: z.number().optional().describe("Auto-scaling size limit in TB"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ region, totalPurchasedSpaceTB, displayName, autoScalingState, autoScalingSizeLimitTB }, ctx) => {
      const body: Record<string, unknown> = { region, totalPurchasedSpaceTB };
      if (displayName) body.displayName = displayName;
      if (autoScalingState) {
        body.autoScaling = { state: autoScalingState, sizeLimitTB: autoScalingSizeLimitTB ?? totalPurchasedSpaceTB };
      }

      const res = await apiRequest<{ data: ObjectStorage[] }>(
        "POST", "object-storages", ctx.mcpReq.signal, undefined, body
      );
      return {
        content: [{ type: "text", text: `Object storage created.\n\n${formatStorage(res.data[0])}` }],
      };
    }
  );

  server.registerTool(
    "contabo_resize_object_storage",
    {
      title: "Resize Object Storage",
      description: "Increase object storage size or change auto-scaling settings. Downgrades not supported.",
      inputSchema: z.object({
        objectStorageId: z.string().describe("The object storage ID"),
        totalPurchasedSpaceTB: z.number().optional().describe("New total size in TB (must be larger)"),
        autoScalingState: z.string().optional().describe("Auto-scaling: enabled or disabled"),
        autoScalingSizeLimitTB: z.number().optional().describe("Auto-scaling limit in TB"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ objectStorageId, totalPurchasedSpaceTB, autoScalingState, autoScalingSizeLimitTB }, ctx) => {
      const body: Record<string, unknown> = {};
      if (totalPurchasedSpaceTB !== undefined) body.totalPurchasedSpaceTB = totalPurchasedSpaceTB;
      if (autoScalingState) {
        body.autoScaling = { state: autoScalingState, sizeLimitTB: autoScalingSizeLimitTB };
      }

      await apiRequest<unknown>(
        "POST", `object-storages/${objectStorageId}/resize`, ctx.mcpReq.signal, undefined, body
      );
      return { content: [{ type: "text", text: `Object storage ${objectStorageId} resize initiated.` }] };
    }
  );

  server.registerTool(
    "contabo_object_storage_stats",
    {
      title: "Object Storage Stats",
      description: "Get usage statistics for an object storage (used space, number of objects).",
      inputSchema: z.object({
        objectStorageId: z.string().describe("The object storage ID"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ objectStorageId }, ctx) => {
      const res = await apiRequest<{ data: unknown }>(
        "GET", `object-storages/${objectStorageId}/stats`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: JSON.stringify(res.data, null, 2) }] };
    }
  );
}
