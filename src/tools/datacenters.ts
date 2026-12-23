import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { apiRequest, type PaginatedResponse, formatPagination } from "../api.js";
import { DEFAULT_PAGE_SIZE } from "../constants.js";

interface DataCenter {
  slug: string;
  name: string;
  regionName: string;
  regionSlug: string;
  capabilities: string[];
  s3Url?: string;
}

function formatDataCenter(dc: DataCenter): string {
  return [
    `- **${dc.name}** (${dc.slug})`,
    `  Region: ${dc.regionName} (${dc.regionSlug})`,
    dc.capabilities?.length ? `  Capabilities: ${dc.capabilities.join(", ")}` : "",
    dc.s3Url ? `  S3 URL: ${dc.s3Url}` : "",
  ].filter(Boolean).join("\n");
}

export function registerDataCenterTools(server: McpServer): void {
  server.registerTool(
    "contabo_list_data_centers",
    {
      title: "List Data Centers",
      description: "List all Contabo data centers and their regions.",
      inputSchema: z.object({
        page: z.number().int().min(1).default(1).describe("Page number"),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE).describe("Items per page"),
        name: z.string().optional().describe("Filter by data center name"),
        regionName: z.string().optional().describe("Filter by region name"),
        regionSlug: z.string().optional().describe("Filter by region slug (e.g. EU, US-central)"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ page, size, name, regionName, regionSlug }, ctx) => {
      const params: Record<string, string | number> = { page, size };
      if (name) params.name = name;
      if (regionName) params.regionName = regionName;
      if (regionSlug) params.regionSlug = regionSlug;

      const res = await apiRequest<PaginatedResponse<DataCenter>>(
        "GET", "data-centers", ctx.mcpReq.signal, params
      );

      if (!res.data.length) {
        return { content: [{ type: "text", text: "No data centers found." }] };
      }

      const lines = ["# Contabo Data Centers", formatPagination(res._pagination), ""];
      lines.push(res.data.map(formatDataCenter).join("\n"));
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );
}
