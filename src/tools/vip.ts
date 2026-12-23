import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { apiRequest, type PaginatedResponse, formatPagination } from "../api.js";
import { DEFAULT_PAGE_SIZE } from "../constants.js";

interface Vip {
  ipId: number;
  ip: string;
  type: string;
  region: string;
  dataCenter: string;
  status: string;
  instanceId?: number;
  v6?: { ip: string; prefixLength: number };
}

function formatVip(v: Vip): string {
  const lines = [
    `## ${v.ip} (ID: ${v.ipId})`,
    `- Type: ${v.type}`,
    `- Region: ${v.region} / ${v.dataCenter}`,
    `- Status: ${v.status}`,
  ];
  if (v.instanceId) lines.push(`- Assigned to instance: ${v.instanceId}`);
  if (v.v6) lines.push(`- IPv6: ${v.v6.ip}/${v.v6.prefixLength}`);
  return lines.join("\n");
}

export function registerVipTools(server: McpServer): void {
  server.registerTool(
    "contabo_list_vips",
    {
      title: "List Floating IPs",
      description: "List all VIP / floating IP addresses.",
      inputSchema: z.object({
        page: z.number().int().min(1).default(1).describe("Page number"),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE).describe("Items per page"),
        region: z.string().optional().describe("Filter by region"),
        ip: z.string().optional().describe("Filter by IP address"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ page, size, region, ip }, ctx) => {
      const params: Record<string, string | number> = { page, size };
      if (region) params.region = region;
      if (ip) params.ip = ip;

      const res = await apiRequest<PaginatedResponse<Vip>>(
        "GET", "vips", ctx.mcpReq.signal, params
      );

      if (!res.data.length) {
        return { content: [{ type: "text", text: "No floating IPs found." }] };
      }

      const lines = ["# Floating IPs (VIPs)", formatPagination(res._pagination), ""];
      lines.push(res.data.map(formatVip).join("\n\n"));
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  server.registerTool(
    "contabo_get_vip",
    {
      title: "Get Floating IP",
      description: "Get details of a specific floating IP address.",
      inputSchema: z.object({
        ipId: z.number().int().describe("The floating IP ID"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ ipId }, ctx) => {
      const res = await apiRequest<{ data: Vip[] }>(
        "GET", `vips/${ipId}`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: formatVip(res.data[0]) }] };
    }
  );

  server.registerTool(
    "contabo_create_vip",
    {
      title: "Create Floating IP",
      description: "Purchase a new floating IP address. Billed monthly.",
      inputSchema: z.object({
        region: z.string().default("EU").describe("Region (EU, US-central, SIN, etc.)"),
        type: z.enum(["v4", "v6"]).default("v4").describe("IP version: v4 or v6"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ region, type }, ctx) => {
      const res = await apiRequest<{ data: Vip[] }>(
        "POST", "vips", ctx.mcpReq.signal, undefined, { region, type }
      );
      return { content: [{ type: "text", text: `Floating IP created.\n\n${formatVip(res.data[0])}` }] };
    }
  );

  server.registerTool(
    "contabo_delete_vip",
    {
      title: "Delete Floating IP",
      description: "Release a floating IP. It must not be assigned to any instance.",
      inputSchema: z.object({
        ipId: z.number().int().describe("The floating IP ID"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ ipId }, ctx) => {
      await apiRequest<undefined>("DELETE", `vips/${ipId}`, ctx.mcpReq.signal);
      return { content: [{ type: "text", text: `Floating IP ${ipId} deleted.` }] };
    }
  );

  server.registerTool(
    "contabo_assign_vip_to_instance",
    {
      title: "Assign Floating IP to Instance",
      description: "Assign a floating IP to a compute instance. The instance must be in the same region.",
      inputSchema: z.object({
        ipId: z.number().int().describe("The floating IP ID"),
        instanceId: z.number().int().describe("The instance ID"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ ipId, instanceId }, ctx) => {
      await apiRequest<unknown>(
        "POST", `vips/${ipId}/instances/${instanceId}`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: `Floating IP ${ipId} assigned to instance ${instanceId}.` }] };
    }
  );

  server.registerTool(
    "contabo_unassign_vip_from_instance",
    {
      title: "Unassign Floating IP from Instance",
      description: "Remove a floating IP from a compute instance.",
      inputSchema: z.object({
        ipId: z.number().int().describe("The floating IP ID"),
        instanceId: z.number().int().describe("The instance ID"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ ipId, instanceId }, ctx) => {
      await apiRequest<undefined>(
        "DELETE", `vips/${ipId}/instances/${instanceId}`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: `Floating IP ${ipId} removed from instance ${instanceId}.` }] };
    }
  );
}
