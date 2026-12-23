import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { apiRequest, type PaginatedResponse, formatPagination } from "../api.js";
import { DEFAULT_PAGE_SIZE } from "../constants.js";

interface DnsZone {
  zoneName: string;
  records?: DnsRecord[];
  createdDate?: string;
  updatedDate?: string;
}

interface DnsRecord {
  recordId: string;
  name: string;
  type: string;
  ttl: number;
  prio?: number;
  data: string;
}

interface PtrRecord {
  ipAddress: string;
  ptrRecord: string;
}

function formatRecord(r: DnsRecord): string {
  const prio = r.prio !== undefined ? ` (prio: ${r.prio})` : "";
  return `  - ${r.type} ${r.name} → ${r.data} (TTL: ${r.ttl})${prio} [ID: ${r.recordId}]`;
}

function formatZone(z: DnsZone): string {
  const lines = [`## ${z.zoneName}`];
  if (z.createdDate) lines.push(`- Created: ${z.createdDate}`);
  if (z.updatedDate) lines.push(`- Updated: ${z.updatedDate}`);
  if (z.records?.length) {
    lines.push(`- Records (${z.records.length}):`);
    lines.push(...z.records.map(formatRecord));
  }
  return lines.join("\n");
}

export function registerDnsTools(server: McpServer): void {
  // --- DNS Zones ---

  server.registerTool(
    "contabo_list_dns_zones",
    {
      title: "List DNS Zones",
      description: "List all DNS zones managed in Contabo.",
      inputSchema: z.object({
        page: z.number().int().min(1).default(1).describe("Page number"),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE).describe("Items per page"),
        name: z.string().optional().describe("Filter by zone name"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ page, size, name }, ctx) => {
      const params: Record<string, string | number> = { page, size };
      if (name) params.name = name;

      const res = await apiRequest<PaginatedResponse<DnsZone>>(
        "GET", "dns/zones", ctx.mcpReq.signal, params
      );

      if (!res.data.length) {
        return { content: [{ type: "text", text: "No DNS zones found." }] };
      }

      const lines = ["# DNS Zones", formatPagination(res._pagination), ""];
      lines.push(res.data.map(formatZone).join("\n\n"));
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  server.registerTool(
    "contabo_get_dns_zone",
    {
      title: "Get DNS Zone",
      description: "Get a DNS zone and all its records.",
      inputSchema: z.object({
        zoneName: z.string().describe("The zone name (e.g. example.com)"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ zoneName }, ctx) => {
      const res = await apiRequest<{ data: DnsZone[] }>(
        "GET", `dns/zones/${encodeURIComponent(zoneName)}`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: formatZone(res.data[0]) }] };
    }
  );

  server.registerTool(
    "contabo_create_dns_zone",
    {
      title: "Create DNS Zone",
      description: "Create a new DNS zone.",
      inputSchema: z.object({
        name: z.string().min(1).describe("Zone name (e.g. example.com)"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ name }, ctx) => {
      const res = await apiRequest<{ data: DnsZone[] }>(
        "POST", "dns/zones", ctx.mcpReq.signal, undefined, { name }
      );
      return { content: [{ type: "text", text: `DNS zone created.\n\n${formatZone(res.data[0])}` }] };
    }
  );

  server.registerTool(
    "contabo_delete_dns_zone",
    {
      title: "Delete DNS Zone",
      description: "Delete a DNS zone and all its records.",
      inputSchema: z.object({
        zoneName: z.string().describe("The zone name"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ zoneName }, ctx) => {
      await apiRequest<undefined>(
        "DELETE", `dns/zones/${encodeURIComponent(zoneName)}`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: `DNS zone ${zoneName} deleted.` }] };
    }
  );

  // --- DNS Records ---

  server.registerTool(
    "contabo_list_dns_records",
    {
      title: "List DNS Records",
      description: "List all records in a DNS zone.",
      inputSchema: z.object({
        zoneName: z.string().describe("The zone name"),
        page: z.number().int().min(1).default(1).describe("Page number"),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE).describe("Items per page"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ zoneName, page, size }, ctx) => {
      const res = await apiRequest<PaginatedResponse<DnsRecord>>(
        "GET", `dns/zones/${encodeURIComponent(zoneName)}/records`, ctx.mcpReq.signal, { page, size }
      );

      if (!res.data.length) {
        return { content: [{ type: "text", text: `No records in zone ${zoneName}.` }] };
      }

      const lines = [`# DNS Records for ${zoneName}`, formatPagination(res._pagination), ""];
      lines.push(res.data.map(r => formatRecord(r)).join("\n"));
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  server.registerTool(
    "contabo_create_dns_record",
    {
      title: "Create DNS Record",
      description: "Add a DNS record to a zone. Supports A, AAAA, CNAME, MX, TXT, NS, SRV, CAA record types.",
      inputSchema: z.object({
        zoneName: z.string().describe("The zone name"),
        name: z.string().describe("Record name (e.g. www, @, mail)"),
        type: z.enum(["A", "AAAA", "CNAME", "MX", "TXT", "NS", "SRV", "CAA"]).describe("Record type"),
        data: z.string().describe("Record data (IP, hostname, text value)"),
        ttl: z.number().int().min(60).default(3600).describe("TTL in seconds"),
        prio: z.number().int().optional().describe("Priority (required for MX and SRV)"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ zoneName, name, type, data, ttl, prio }, ctx) => {
      const body: Record<string, unknown> = { name, type, data, ttl };
      if (prio !== undefined) body.prio = prio;

      const res = await apiRequest<{ data: DnsRecord[] }>(
        "POST", `dns/zones/${encodeURIComponent(zoneName)}/records`, ctx.mcpReq.signal, undefined, body
      );
      return { content: [{ type: "text", text: `Record created:\n${formatRecord(res.data[0])}` }] };
    }
  );

  server.registerTool(
    "contabo_update_dns_record",
    {
      title: "Update DNS Record",
      description: "Update an existing DNS record in a zone.",
      inputSchema: z.object({
        zoneName: z.string().describe("The zone name"),
        recordId: z.string().describe("The record ID"),
        name: z.string().optional().describe("New record name"),
        type: z.string().optional().describe("New record type"),
        data: z.string().optional().describe("New record data"),
        ttl: z.number().int().min(60).optional().describe("New TTL"),
        prio: z.number().int().optional().describe("New priority"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ zoneName, recordId, ...fields }, ctx) => {
      const body: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(fields)) {
        if (v !== undefined) body[k] = v;
      }

      await apiRequest<unknown>(
        "PATCH", `dns/zones/${encodeURIComponent(zoneName)}/records/${recordId}`, ctx.mcpReq.signal, undefined, body
      );
      return { content: [{ type: "text", text: `Record ${recordId} in ${zoneName} updated.` }] };
    }
  );

  server.registerTool(
    "contabo_delete_dns_record",
    {
      title: "Delete DNS Record",
      description: "Delete a DNS record from a zone.",
      inputSchema: z.object({
        zoneName: z.string().describe("The zone name"),
        recordId: z.string().describe("The record ID"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ zoneName, recordId }, ctx) => {
      await apiRequest<undefined>(
        "DELETE", `dns/zones/${encodeURIComponent(zoneName)}/records/${recordId}`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: `Record ${recordId} deleted from ${zoneName}.` }] };
    }
  );

  // --- PTR Records ---

  server.registerTool(
    "contabo_list_ptr_records",
    {
      title: "List PTR Records",
      description: "List all reverse DNS (PTR) records.",
      inputSchema: z.object({
        page: z.number().int().min(1).default(1).describe("Page number"),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE).describe("Items per page"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ page, size }, ctx) => {
      const res = await apiRequest<PaginatedResponse<PtrRecord>>(
        "GET", "dns/ptr", ctx.mcpReq.signal, { page, size }
      );

      if (!res.data.length) {
        return { content: [{ type: "text", text: "No PTR records found." }] };
      }

      const lines = ["# PTR Records", formatPagination(res._pagination), ""];
      for (const p of res.data) {
        lines.push(`- ${p.ipAddress} → ${p.ptrRecord}`);
      }
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  server.registerTool(
    "contabo_get_ptr_record",
    {
      title: "Get PTR Record",
      description: "Get the reverse DNS (PTR) record for an IP address.",
      inputSchema: z.object({
        ipAddress: z.string().describe("The IP address"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ ipAddress }, ctx) => {
      const res = await apiRequest<{ data: PtrRecord[] }>(
        "GET", `dns/ptr/${encodeURIComponent(ipAddress)}`, ctx.mcpReq.signal
      );
      const ptr = res.data[0];
      return { content: [{ type: "text", text: `PTR for ${ptr.ipAddress}: ${ptr.ptrRecord}` }] };
    }
  );

  server.registerTool(
    "contabo_set_ptr_record",
    {
      title: "Set PTR Record",
      description: "Create or update a reverse DNS (PTR) record for an IP address.",
      inputSchema: z.object({
        ipAddress: z.string().describe("The IP address"),
        ptrRecord: z.string().describe("The hostname for reverse DNS (e.g. server.example.com)"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ ipAddress, ptrRecord }, ctx) => {
      await apiRequest<unknown>(
        "PUT", `dns/ptr/${encodeURIComponent(ipAddress)}`, ctx.mcpReq.signal, undefined, { ptrRecord }
      );
      return { content: [{ type: "text", text: `PTR record set: ${ipAddress} → ${ptrRecord}` }] };
    }
  );

  server.registerTool(
    "contabo_delete_ptr_record",
    {
      title: "Delete PTR Record",
      description: "Remove a reverse DNS (PTR) record from an IP address.",
      inputSchema: z.object({
        ipAddress: z.string().describe("The IP address"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ ipAddress }, ctx) => {
      await apiRequest<undefined>(
        "DELETE", `dns/ptr/${encodeURIComponent(ipAddress)}`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: `PTR record for ${ipAddress} deleted.` }] };
    }
  );
}
