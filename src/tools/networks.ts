import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { apiRequest, type PaginatedResponse, formatPagination } from "../api.js";
import { DEFAULT_PAGE_SIZE } from "../constants.js";

interface PrivateNetwork {
  privateNetworkId: number;
  name: string;
  description: string;
  region: string;
  cidr: string;
  availableIps: number;
  instances?: { instanceId: number; displayName: string; ipConfig: { v4: { ip: string } } }[];
}

function formatNetwork(n: PrivateNetwork): string {
  const lines = [
    `## ${n.name} (ID: ${n.privateNetworkId})`,
    `- Region: ${n.region}`,
    `- CIDR: ${n.cidr}`,
    `- Available IPs: ${n.availableIps}`,
  ];
  if (n.description) lines.push(`- Description: ${n.description}`);
  if (n.instances?.length) {
    lines.push(`- Instances: ${n.instances.map(i => `${i.displayName} (${i.instanceId})`).join(", ")}`);
  }
  return lines.join("\n");
}

export function registerNetworkTools(server: McpServer): void {
  server.registerTool(
    "contabo_list_private_networks",
    {
      title: "List Private Networks",
      description: "List all Contabo private networks (VPCs).",
      inputSchema: z.object({
        page: z.number().int().min(1).default(1).describe("Page number"),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE).describe("Items per page"),
        name: z.string().optional().describe("Filter by name"),
        region: z.string().optional().describe("Filter by region"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ page, size, name, region }, ctx) => {
      const params: Record<string, string | number> = { page, size };
      if (name) params.name = name;
      if (region) params.region = region;

      const res = await apiRequest<PaginatedResponse<PrivateNetwork>>(
        "GET", "private-networks", ctx.mcpReq.signal, params
      );

      if (!res.data.length) {
        return { content: [{ type: "text", text: "No private networks found." }] };
      }

      const lines = ["# Private Networks", formatPagination(res._pagination), ""];
      lines.push(res.data.map(formatNetwork).join("\n\n"));
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  server.registerTool(
    "contabo_create_private_network",
    {
      title: "Create Private Network",
      description: "Create a new private network (VPC).",
      inputSchema: z.object({
        name: z.string().min(1).max(255).describe("Network name"),
        region: z.string().default("EU").describe("Region"),
        description: z.string().max(255).optional().describe("Description"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ name, region, description }, ctx) => {
      const body: Record<string, unknown> = { name, region };
      if (description) body.description = description;

      const res = await apiRequest<{ data: PrivateNetwork[] }>(
        "POST", "private-networks", ctx.mcpReq.signal, undefined, body
      );
      return {
        content: [{ type: "text", text: `Private network created.\n\n${formatNetwork(res.data[0])}` }],
      };
    }
  );

  server.registerTool(
    "contabo_delete_private_network",
    {
      title: "Delete Private Network",
      description: "Delete a private network. All assigned instances will be unassigned.",
      inputSchema: z.object({
        privateNetworkId: z.number().int().describe("The private network ID"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ privateNetworkId }, ctx) => {
      await apiRequest<undefined>(
        "DELETE", `private-networks/${privateNetworkId}`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: `Private network ${privateNetworkId} deleted.` }] };
    }
  );

  server.registerTool(
    "contabo_assign_instance_to_network",
    {
      title: "Assign Instance to Network",
      description: "Add an instance to a private network. May require a reinstall; a per-instance add-on is billed.",
      inputSchema: z.object({
        privateNetworkId: z.number().int().describe("The private network ID"),
        instanceId: z.number().int().describe("The instance ID to add"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ privateNetworkId, instanceId }, ctx) => {
      await apiRequest<unknown>(
        "POST", `private-networks/${privateNetworkId}/instances/${instanceId}`, ctx.mcpReq.signal
      );
      return {
        content: [{ type: "text", text: `Instance ${instanceId} assigned to private network ${privateNetworkId}.` }],
      };
    }
  );

  server.registerTool(
    "contabo_unassign_instance_from_network",
    {
      title: "Unassign Instance from Network",
      description: "Remove an instance from a private network.",
      inputSchema: z.object({
        privateNetworkId: z.number().int().describe("The private network ID"),
        instanceId: z.number().int().describe("The instance ID to remove"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ privateNetworkId, instanceId }, ctx) => {
      await apiRequest<undefined>(
        "DELETE", `private-networks/${privateNetworkId}/instances/${instanceId}`, ctx.mcpReq.signal
      );
      return {
        content: [{ type: "text", text: `Instance ${instanceId} removed from private network ${privateNetworkId}.` }],
      };
    }
  );
}
