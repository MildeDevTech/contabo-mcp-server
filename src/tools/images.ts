import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { apiRequest, type PaginatedResponse, formatPagination } from "../api.js";
import { DEFAULT_PAGE_SIZE } from "../constants.js";

interface Image {
  imageId: string;
  name: string;
  description: string;
  url: string;
  sizeMb: number;
  osType: string;
  version: string;
  format: string;
  status: string;
  standardImage: boolean;
  tags?: { tagId: number; name: string }[];
}

function formatImage(i: Image): string {
  const lines = [
    `## ${i.name} (ID: ${i.imageId})`,
    `- OS: ${i.osType} ${i.version}`,
    `- Size: ${i.sizeMb} MB`,
    `- Format: ${i.format}`,
    `- Status: ${i.status}`,
    `- Standard image: ${i.standardImage ? "yes" : "no (custom)"}`,
  ];
  if (i.description) lines.push(`- Description: ${i.description}`);
  return lines.join("\n");
}

export function registerImageTools(server: McpServer): void {
  server.registerTool(
    "contabo_list_images",
    {
      title: "List Images",
      description:
        "List available OS images (standard and custom). Use to find image IDs for creating or reinstalling instances.",
      inputSchema: z.object({
        page: z.number().int().min(1).default(1).describe("Page number"),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE).describe("Items per page"),
        name: z.string().optional().describe("Filter by image name"),
        standardImage: z.boolean().optional().describe("true for standard images only, false for custom only"),
        search: z.string().optional().describe("Full-text search"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ page, size, name, standardImage, search }, ctx) => {
      const params: Record<string, string | number> = { page, size };
      if (name) params.name = name;
      if (standardImage !== undefined) params.standardImage = String(standardImage);
      if (search) params.search = search;

      const res = await apiRequest<PaginatedResponse<Image>>(
        "GET", "compute/images", ctx.mcpReq.signal, params
      );

      if (!res.data.length) {
        return { content: [{ type: "text", text: "No images found." }] };
      }

      const lines = ["# Images", formatPagination(res._pagination), ""];
      lines.push(res.data.map(formatImage).join("\n\n"));
      if (res._pagination.page < res._pagination.totalPages) {
        lines.push("", `More results: call again with page=${res._pagination.page + 1}.`);
      }
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  server.registerTool(
    "contabo_upload_custom_image",
    {
      title: "Upload Custom Image",
      description: "Upload a custom OS image from a URL. Only .iso and .qcow2 formats supported.",
      inputSchema: z.object({
        name: z.string().min(1).max(255).describe("Image name"),
        url: z.string().describe("Download URL for the image (.iso or .qcow2)"),
        osType: z.enum(["Windows", "Linux"]).describe("Operating system type"),
        version: z.string().describe("OS version string"),
        description: z.string().optional().describe("Image description"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ name, url, osType, version, description }, ctx) => {
      const body: Record<string, unknown> = { name, url, osType, version };
      if (description) body.description = description;

      const res = await apiRequest<{ data: Image[] }>(
        "POST", "compute/images", ctx.mcpReq.signal, undefined, body
      );
      return {
        content: [{ type: "text", text: `Custom image upload started.\n\n${formatImage(res.data[0])}` }],
      };
    }
  );

  server.registerTool(
    "contabo_delete_image",
    {
      title: "Delete Custom Image",
      description: "Delete a custom image. Standard images cannot be deleted.",
      inputSchema: z.object({
        imageId: z.string().describe("The image ID"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ imageId }, ctx) => {
      await apiRequest<undefined>("DELETE", `compute/images/${imageId}`, ctx.mcpReq.signal);
      return { content: [{ type: "text", text: `Image ${imageId} deleted.` }] };
    }
  );

  server.registerTool(
    "contabo_image_stats",
    {
      title: "Image Stats",
      description: "Get custom image usage statistics (count and disk usage).",
      inputSchema: z.object({}),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async (_args, ctx) => {
      const res = await apiRequest<{ data: unknown }>("GET", "compute/images/stats", ctx.mcpReq.signal);
      return { content: [{ type: "text", text: JSON.stringify(res.data, null, 2) }] };
    }
  );
}
