import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { apiRequest, type PaginatedResponse, formatPagination } from "../api.js";
import { DEFAULT_PAGE_SIZE } from "../constants.js";

interface Instance {
  tenantId: string;
  customerId: string;
  instanceId: number;
  name: string;
  displayName: string;
  productId: string;
  productType: string;
  region: string;
  dataCenter: string;
  status: string;
  ipConfig: { v4: { ip: string }; v6: { ip: string } };
  macAddress: string;
  ramMb: number;
  cpuCores: number;
  diskMb: number;
  osType: string;
  defaultUser: string;
  createdDate: string;
  cancelDate?: string;
  sshKeys?: number[];
  addOns?: { id: number; quantity: number }[];
}

function formatInstance(i: Instance): string {
  const lines = [
    `## ${i.displayName || i.name} (ID: ${i.instanceId})`,
    `- Status: ${i.status}`,
    `- Product: ${i.productId} (${i.productType})`,
    `- Region: ${i.region} / ${i.dataCenter}`,
    `- IPv4: ${i.ipConfig?.v4?.ip ?? "n/a"}`,
    `- IPv6: ${i.ipConfig?.v6?.ip ?? "n/a"}`,
    `- CPU: ${i.cpuCores} cores, RAM: ${i.ramMb} MB, Disk: ${i.diskMb} MB`,
    `- OS: ${i.osType}, User: ${i.defaultUser}`,
    `- Created: ${i.createdDate}`,
  ];
  if (i.cancelDate) lines.push(`- Cancel date: ${i.cancelDate}`);
  return lines.join("\n");
}

export function registerInstanceTools(server: McpServer): void {
  server.registerTool(
    "contabo_list_instances",
    {
      title: "List Instances",
      description:
        "List all Contabo compute instances (VPS/VDS). Supports filtering by name, status, region, and data center. Returns paginated results.",
      inputSchema: z.object({
        page: z.number().int().min(1).default(1).describe("Page number (starts at 1)"),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE).describe("Items per page"),
        name: z.string().optional().describe("Filter by instance name"),
        status: z.string().optional().describe("Filter by status (e.g. running, stopped, installing)"),
        region: z.string().optional().describe("Filter by region (e.g. EU, US-central)"),
        dataCenter: z.string().optional().describe("Filter by data center slug"),
        search: z.string().optional().describe("Full-text search across instance fields"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ page, size, name, status, region, dataCenter, search }, ctx) => {
      const params: Record<string, string | number> = { page, size };
      if (name) params.name = name;
      if (status) params.status = status;
      if (region) params.region = region;
      if (dataCenter) params.dataCenter = dataCenter;
      if (search) params.search = search;

      const res = await apiRequest<PaginatedResponse<Instance>>(
        "GET", "compute/instances", ctx.mcpReq.signal, params
      );

      if (!res.data.length) {
        return { content: [{ type: "text", text: "No instances found matching the criteria." }] };
      }

      const lines = ["# Contabo Instances", formatPagination(res._pagination), ""];
      lines.push(res.data.map(formatInstance).join("\n\n"));
      if (res._pagination.page < res._pagination.totalPages) {
        lines.push("", `More results: call again with page=${res._pagination.page + 1}.`);
      }
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  server.registerTool(
    "contabo_get_instance",
    {
      title: "Get Instance",
      description: "Get details of a specific Contabo compute instance by its ID.",
      inputSchema: z.object({
        instanceId: z.number().int().describe("The instance ID"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ instanceId }, ctx) => {
      const res = await apiRequest<{ data: Instance[] }>(
        "GET", `compute/instances/${instanceId}`, ctx.mcpReq.signal
      );
      const inst = res.data[0];
      return { content: [{ type: "text", text: formatInstance(inst) }] };
    }
  );

  server.registerTool(
    "contabo_create_instance",
    {
      title: "Create Instance",
      description:
        "Create a new Contabo compute instance (VPS). Requires imageId and period. Use contabo_list_images to find image IDs and contabo_list_secrets for SSH key secret IDs.",
      inputSchema: z.object({
        imageId: z.string().describe("OS image ID (use contabo_list_images to find one)"),
        productId: z.string().default("V153").describe("Product/plan ID (default: V153)"),
        region: z.string().default("EU").describe("Region: EU, US-central, US-east, US-west, SIN, UK, AUS, JPN, IND"),
        period: z.number().int().describe("Contract period in months: 1, 12, or 24"),
        displayName: z.string().optional().describe("Display name for the instance"),
        sshKeys: z.array(z.number().int()).optional().describe("Array of secret IDs containing SSH public keys"),
        rootPassword: z.number().int().optional().describe("Secret ID containing root password"),
        userData: z.string().optional().describe("Cloud-init user data script"),
        defaultUser: z.string().default("root").describe("Default user (root or admin)"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ imageId, productId, region, period, displayName, sshKeys, rootPassword, userData, defaultUser }, ctx) => {
      const body: Record<string, unknown> = { imageId, productId, region, period, defaultUser };
      if (displayName) body.displayName = displayName;
      if (sshKeys?.length) body.sshKeys = sshKeys;
      if (rootPassword) body.rootPassword = rootPassword;
      if (userData) body.userData = userData;

      const res = await apiRequest<{ data: Instance[] }>(
        "POST", "compute/instances", ctx.mcpReq.signal, undefined, body
      );
      const inst = res.data[0];
      return {
        content: [{ type: "text", text: `Instance created successfully.\n\n${formatInstance(inst)}` }],
      };
    }
  );

  server.registerTool(
    "contabo_update_instance",
    {
      title: "Update Instance",
      description: "Update a Contabo instance's display name.",
      inputSchema: z.object({
        instanceId: z.number().int().describe("The instance ID"),
        displayName: z.string().min(1).max(255).describe("New display name"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ instanceId, displayName }, ctx) => {
      await apiRequest<unknown>(
        "PATCH", `compute/instances/${instanceId}`, ctx.mcpReq.signal, undefined, { displayName }
      );
      return { content: [{ type: "text", text: `Instance ${instanceId} display name updated to "${displayName}".` }] };
    }
  );

  server.registerTool(
    "contabo_reinstall_instance",
    {
      title: "Reinstall Instance",
      description:
        "Reinstall a Contabo instance with a new image. WARNING: This will erase all data on the instance.",
      inputSchema: z.object({
        instanceId: z.number().int().describe("The instance ID"),
        imageId: z.string().describe("New OS image ID"),
        sshKeys: z.array(z.number().int()).optional().describe("Secret IDs for SSH keys"),
        rootPassword: z.number().int().optional().describe("Secret ID for root password"),
        userData: z.string().optional().describe("Cloud-init user data"),
        defaultUser: z.string().default("root").describe("Default user"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ instanceId, imageId, sshKeys, rootPassword, userData, defaultUser }, ctx) => {
      const body: Record<string, unknown> = { imageId, defaultUser };
      if (sshKeys?.length) body.sshKeys = sshKeys;
      if (rootPassword) body.rootPassword = rootPassword;
      if (userData) body.userData = userData;

      await apiRequest<unknown>(
        "PUT", `compute/instances/${instanceId}`, ctx.mcpReq.signal, undefined, body
      );
      return { content: [{ type: "text", text: `Instance ${instanceId} is being reinstalled with image ${imageId}.` }] };
    }
  );

  server.registerTool(
    "contabo_cancel_instance",
    {
      title: "Cancel Instance",
      description: "Cancel a Contabo instance. The instance will be terminated at the specified date.",
      inputSchema: z.object({
        instanceId: z.number().int().describe("The instance ID"),
        cancelDate: z.string().describe("Cancellation date in ISO 8601 format (YYYY-MM-DD)"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ instanceId, cancelDate }, ctx) => {
      await apiRequest<unknown>(
        "POST", `compute/instances/${instanceId}/cancel`, ctx.mcpReq.signal, undefined, { cancelDate }
      );
      return { content: [{ type: "text", text: `Instance ${instanceId} scheduled for cancellation on ${cancelDate}.` }] };
    }
  );
}
