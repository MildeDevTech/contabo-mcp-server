import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { apiRequest, type PaginatedResponse, formatPagination } from "../api.js";
import { DEFAULT_PAGE_SIZE } from "../constants.js";

interface FirewallRule {
  protocol: string;
  action: string;
  srcCidr: string;
  destCidr: string;
  srcPort?: number;
  destPort?: number;
  status?: string;
}

interface Firewall {
  firewallId: string;
  displayName: string;
  status: string;
  rules?: { inbound: FirewallRule[]; outbound: FirewallRule[] };
  instances?: { instanceId: number; displayName: string }[];
  createdDate: string;
  updatedDate: string;
}

function formatRule(r: FirewallRule, direction: string): string {
  const ports = [r.srcPort && `src:${r.srcPort}`, r.destPort && `dest:${r.destPort}`].filter(Boolean).join(", ");
  return `  - ${direction} ${r.action} ${r.protocol} ${r.srcCidr} → ${r.destCidr}${ports ? ` (${ports})` : ""}`;
}

function formatFirewall(fw: Firewall): string {
  const lines = [
    `## ${fw.displayName || "Firewall"} (ID: ${fw.firewallId})`,
    `- Status: ${fw.status}`,
    `- Created: ${fw.createdDate}`,
    `- Updated: ${fw.updatedDate}`,
  ];
  if (fw.instances?.length) {
    lines.push(`- Instances: ${fw.instances.map(i => `${i.displayName} (${i.instanceId})`).join(", ")}`);
  }
  if (fw.rules) {
    if (fw.rules.inbound?.length) {
      lines.push("- Inbound rules:");
      lines.push(...fw.rules.inbound.map(r => formatRule(r, "IN")));
    }
    if (fw.rules.outbound?.length) {
      lines.push("- Outbound rules:");
      lines.push(...fw.rules.outbound.map(r => formatRule(r, "OUT")));
    }
  }
  return lines.join("\n");
}

const RuleSchema = z.object({
  protocol: z.enum(["tcp", "udp"]).describe("Protocol: tcp or udp"),
  action: z.enum(["accept", "drop"]).describe("Action: accept or drop"),
  srcCidr: z.string().describe("Source CIDR (e.g. 0.0.0.0/0 for any)"),
  destCidr: z.string().describe("Destination CIDR"),
  srcPort: z.number().int().min(1).max(65535).optional().describe("Source port"),
  destPort: z.number().int().min(1).max(65535).optional().describe("Destination port"),
});

export function registerFirewallTools(server: McpServer): void {
  server.registerTool(
    "contabo_list_firewalls",
    {
      title: "List Firewalls",
      description: "List all Contabo firewalls.",
      inputSchema: z.object({
        page: z.number().int().min(1).default(1).describe("Page number"),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE).describe("Items per page"),
        name: z.string().optional().describe("Filter by firewall name"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ page, size, name }, ctx) => {
      const params: Record<string, string | number> = { page, size };
      if (name) params.name = name;

      const res = await apiRequest<PaginatedResponse<Firewall>>(
        "GET", "firewalls", ctx.mcpReq.signal, params
      );

      if (!res.data.length) {
        return { content: [{ type: "text", text: "No firewalls found." }] };
      }

      const lines = ["# Firewalls", formatPagination(res._pagination), ""];
      lines.push(res.data.map(formatFirewall).join("\n\n"));
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  server.registerTool(
    "contabo_get_firewall",
    {
      title: "Get Firewall",
      description: "Get details of a specific firewall including its rules and assigned instances.",
      inputSchema: z.object({
        firewallId: z.string().describe("The firewall ID"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ firewallId }, ctx) => {
      const res = await apiRequest<{ data: Firewall[] }>(
        "GET", `firewalls/${firewallId}`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: formatFirewall(res.data[0]) }] };
    }
  );

  server.registerTool(
    "contabo_create_firewall",
    {
      title: "Create Firewall",
      description: "Create a new firewall with optional initial rules.",
      inputSchema: z.object({
        displayName: z.string().min(1).max(255).describe("Firewall name"),
        inbound: z.array(RuleSchema).optional().describe("Inbound rules"),
        outbound: z.array(RuleSchema).optional().describe("Outbound rules"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ displayName, inbound, outbound }, ctx) => {
      const body: Record<string, unknown> = { displayName };
      const rules: Record<string, unknown> = {};
      if (inbound?.length) rules.inbound = inbound;
      if (outbound?.length) rules.outbound = outbound;
      if (Object.keys(rules).length) body.rules = rules;

      const res = await apiRequest<{ data: Firewall[] }>(
        "POST", "firewalls", ctx.mcpReq.signal, undefined, body
      );
      return { content: [{ type: "text", text: `Firewall created.\n\n${formatFirewall(res.data[0])}` }] };
    }
  );

  server.registerTool(
    "contabo_update_firewall",
    {
      title: "Update Firewall",
      description: "Update a firewall's display name.",
      inputSchema: z.object({
        firewallId: z.string().describe("The firewall ID"),
        displayName: z.string().min(1).max(255).describe("New display name"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ firewallId, displayName }, ctx) => {
      await apiRequest<unknown>(
        "PATCH", `firewalls/${firewallId}`, ctx.mcpReq.signal, undefined, { displayName }
      );
      return { content: [{ type: "text", text: `Firewall ${firewallId} updated.` }] };
    }
  );

  server.registerTool(
    "contabo_delete_firewall",
    {
      title: "Delete Firewall",
      description: "Delete a firewall. It must not be assigned to any instance.",
      inputSchema: z.object({
        firewallId: z.string().describe("The firewall ID"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ firewallId }, ctx) => {
      await apiRequest<undefined>("DELETE", `firewalls/${firewallId}`, ctx.mcpReq.signal);
      return { content: [{ type: "text", text: `Firewall ${firewallId} deleted.` }] };
    }
  );

  server.registerTool(
    "contabo_set_firewall_rules",
    {
      title: "Set Firewall Rules",
      description: "Replace all rules on a firewall. Existing rules are overwritten.",
      inputSchema: z.object({
        firewallId: z.string().describe("The firewall ID"),
        inbound: z.array(RuleSchema).default([]).describe("Inbound rules (replaces all existing)"),
        outbound: z.array(RuleSchema).default([]).describe("Outbound rules (replaces all existing)"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ firewallId, inbound, outbound }, ctx) => {
      await apiRequest<unknown>(
        "PUT", `firewalls/${firewallId}/rules`, ctx.mcpReq.signal, undefined,
        { rules: { inbound, outbound } }
      );
      return { content: [{ type: "text", text: `Firewall ${firewallId} rules replaced.` }] };
    }
  );

  server.registerTool(
    "contabo_assign_firewall_to_instance",
    {
      title: "Assign Firewall to Instance",
      description: "Assign a firewall to a compute instance.",
      inputSchema: z.object({
        firewallId: z.string().describe("The firewall ID"),
        instanceId: z.number().int().describe("The instance ID"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ firewallId, instanceId }, ctx) => {
      await apiRequest<unknown>(
        "POST", `firewalls/${firewallId}/instances/${instanceId}`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: `Firewall ${firewallId} assigned to instance ${instanceId}.` }] };
    }
  );

  server.registerTool(
    "contabo_unassign_firewall_from_instance",
    {
      title: "Unassign Firewall from Instance",
      description: "Remove a firewall from a compute instance.",
      inputSchema: z.object({
        firewallId: z.string().describe("The firewall ID"),
        instanceId: z.number().int().describe("The instance ID"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ firewallId, instanceId }, ctx) => {
      await apiRequest<undefined>(
        "DELETE", `firewalls/${firewallId}/instances/${instanceId}`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: `Firewall ${firewallId} removed from instance ${instanceId}.` }] };
    }
  );

  server.registerTool(
    "contabo_list_firewall_presets",
    {
      title: "List Firewall Presets",
      description: "List available preset firewall rule templates (e.g. web server, SSH only).",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async (_args, ctx) => {
      const res = await apiRequest<{ data: unknown[] }>(
        "GET", "firewalls/presets", ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: JSON.stringify(res.data, null, 2) }] };
    }
  );
}
