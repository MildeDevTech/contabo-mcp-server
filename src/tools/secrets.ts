import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { apiRequest, type PaginatedResponse, formatPagination } from "../api.js";
import { DEFAULT_PAGE_SIZE } from "../constants.js";

interface Secret {
  secretId: number;
  name: string;
  type: string;
  createdAt: string;
  updatedAt: string;
}

function formatSecret(s: Secret): string {
  return [
    `- **${s.name}** (ID: ${s.secretId})`,
    `  Type: ${s.type}, Created: ${s.createdAt}`,
  ].join("\n");
}

export function registerSecretTools(server: McpServer): void {
  server.registerTool(
    "contabo_list_secrets",
    {
      title: "List Secrets",
      description:
        "List all secrets (passwords and SSH public keys). Secret IDs are referenced when creating instances or resetting passwords.",
      inputSchema: z.object({
        page: z.number().int().min(1).default(1).describe("Page number"),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE).describe("Items per page"),
        name: z.string().optional().describe("Filter by secret name"),
        type: z.string().optional().describe("Filter by type: password or ssh"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ page, size, name, type }, ctx) => {
      const params: Record<string, string | number> = { page, size };
      if (name) params.name = name;
      if (type) params.type = type;

      const res = await apiRequest<PaginatedResponse<Secret>>(
        "GET", "secrets", ctx.mcpReq.signal, params
      );

      if (!res.data.length) {
        return { content: [{ type: "text", text: "No secrets found." }] };
      }

      const lines = ["# Secrets", formatPagination(res._pagination), ""];
      lines.push(res.data.map(formatSecret).join("\n"));
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  server.registerTool(
    "contabo_create_secret",
    {
      title: "Create Secret",
      description:
        "Create a new secret (password or SSH public key). The returned secret ID can be used when creating instances.",
      inputSchema: z.object({
        name: z.string().min(1).max(255).describe("Secret name"),
        value: z.string().describe("The secret value (password text or SSH public key)"),
        type: z.enum(["password", "ssh"]).describe("Secret type: password or ssh"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ name, value, type }, ctx) => {
      const res = await apiRequest<{ data: Secret[] }>(
        "POST", "secrets", ctx.mcpReq.signal, undefined, { name, value, type }
      );
      return { content: [{ type: "text", text: `Secret created.\n${formatSecret(res.data[0])}` }] };
    }
  );

  server.registerTool(
    "contabo_update_secret",
    {
      title: "Update Secret",
      description: "Update a secret's name or value.",
      inputSchema: z.object({
        secretId: z.number().int().describe("The secret ID"),
        name: z.string().optional().describe("New name"),
        value: z.string().optional().describe("New value"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ secretId, name, value }, ctx) => {
      const body: Record<string, unknown> = {};
      if (name !== undefined) body.name = name;
      if (value !== undefined) body.value = value;

      await apiRequest<unknown>(
        "PATCH", `secrets/${secretId}`, ctx.mcpReq.signal, undefined, body
      );
      return { content: [{ type: "text", text: `Secret ${secretId} updated.` }] };
    }
  );

  server.registerTool(
    "contabo_delete_secret",
    {
      title: "Delete Secret",
      description: "Delete a secret. Ensure it is not in use by any instance.",
      inputSchema: z.object({
        secretId: z.number().int().describe("The secret ID"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ secretId }, ctx) => {
      await apiRequest<undefined>("DELETE", `secrets/${secretId}`, ctx.mcpReq.signal);
      return { content: [{ type: "text", text: `Secret ${secretId} deleted.` }] };
    }
  );
}
