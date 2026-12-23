import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { apiRequest, type PaginatedResponse, formatPagination } from "../api.js";
import { DEFAULT_PAGE_SIZE } from "../constants.js";

interface AuditEntry {
  id: number;
  action: string;
  timestamp: string;
  tenantId: string;
  customerId: string;
  changedBy: string;
  username: string;
  requestId: string;
  traceId: string;
  resourceId?: string;
  resourceType?: string;
  changes?: Record<string, unknown>;
}

function formatAudit(a: AuditEntry): string {
  const lines = [
    `### ${a.action} — ${a.timestamp}`,
    `- ID: ${a.id}`,
    `- User: ${a.username} (${a.changedBy})`,
  ];
  if (a.resourceType) lines.push(`- Resource: ${a.resourceType} ${a.resourceId ?? ""}`);
  lines.push(`- Request: ${a.requestId}`);
  if (a.changes && Object.keys(a.changes).length) {
    lines.push(`- Changes: \`${JSON.stringify(a.changes)}\``);
  }
  return lines.join("\n");
}

export function registerAuditTools(server: McpServer): void {
  server.registerTool(
    "contabo_list_audits",
    {
      title: "List Audit Log Entries",
      description: "List audit log entries. Filter by request ID, resource, user or time range.",
      inputSchema: z.object({
        page: z.number().int().min(1).default(1),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE),
        requestId: z.string().optional().describe("Filter by x-request-id"),
        changedBy: z.string().optional().describe("Filter by user ID who made the change"),
        startDate: z.string().optional().describe("Start date (ISO 8601, e.g. 2024-01-01)"),
        endDate: z.string().optional().describe("End date (ISO 8601)"),
        resourceId: z.string().optional().describe("Filter by resource ID"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ page, size, requestId, changedBy, startDate, endDate, resourceId }, ctx) => {
      const params: Record<string, string | number> = { page, size };
      if (requestId) params.requestId = requestId;
      if (changedBy) params.changedBy = changedBy;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (resourceId) params.resourceId = resourceId;

      const res = await apiRequest<PaginatedResponse<AuditEntry>>(
        "GET", "audits", ctx.mcpReq.signal, params
      );

      if (!res.data.length) {
        return { content: [{ type: "text", text: "No audit log entries found." }] };
      }

      const lines = ["# Audit Log", formatPagination(res._pagination), ""];
      lines.push(res.data.map(formatAudit).join("\n\n"));
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );
}
