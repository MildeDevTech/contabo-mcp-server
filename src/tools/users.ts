import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { apiRequest, type PaginatedResponse, formatPagination } from "../api.js";
import { DEFAULT_PAGE_SIZE } from "../constants.js";

interface Role {
  roleId: number;
  name: string;
  admin: boolean;
  accessAllResources: boolean;
  permissions?: { apiName: string; actions: string[] }[];
}

interface User {
  userId: string;
  tenantId: string;
  firstName: string;
  lastName: string;
  email: string;
  enabled: boolean;
  totp: boolean;
  locale: string;
  roles: Role[];
}

function formatRole(r: Role): string {
  const lines = [
    `### ${r.name} (ID: ${r.roleId})`,
    `- Admin: ${r.admin}`,
    `- Access all resources: ${r.accessAllResources}`,
  ];
  if (r.permissions?.length) {
    lines.push("- Permissions:");
    for (const p of r.permissions) {
      lines.push(`  - ${p.apiName}: ${p.actions.join(", ")}`);
    }
  }
  return lines.join("\n");
}

function formatUser(u: User): string {
  const lines = [
    `## ${u.firstName} ${u.lastName} (ID: ${u.userId})`,
    `- Email: ${u.email}`,
    `- Enabled: ${u.enabled}`,
    `- 2FA: ${u.totp}`,
    `- Locale: ${u.locale}`,
  ];
  if (u.roles.length) {
    lines.push("- Roles:");
    for (const r of u.roles) lines.push(`  - ${r.name} (${r.roleId})`);
  }
  return lines.join("\n");
}

export function registerUserTools(server: McpServer): void {
  // --- Users ---
  server.registerTool(
    "contabo_list_users",
    {
      title: "List Users",
      description: "List all sub-users in the account.",
      inputSchema: z.object({
        page: z.number().int().min(1).default(1),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ page, size }, ctx) => {
      const res = await apiRequest<PaginatedResponse<User>>(
        "GET", "users", ctx.mcpReq.signal, { page, size }
      );
      if (!res.data.length) return { content: [{ type: "text", text: "No users found." }] };
      const lines = ["# Users", formatPagination(res._pagination), ""];
      lines.push(res.data.map(formatUser).join("\n\n"));
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  server.registerTool(
    "contabo_get_user",
    {
      title: "Get User",
      description: "Get details of a specific user.",
      inputSchema: z.object({
        userId: z.string().describe("The user ID"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ userId }, ctx) => {
      const res = await apiRequest<{ data: User[] }>(
        "GET", `users/${userId}`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: formatUser(res.data[0]) }] };
    }
  );

  server.registerTool(
    "contabo_create_user",
    {
      title: "Create User",
      description: "Create a new sub-user. They will receive an activation email.",
      inputSchema: z.object({
        firstName: z.string().describe("First name"),
        lastName: z.string().describe("Last name"),
        email: z.string().email().describe("Email address"),
        enabled: z.boolean().default(true).describe("Enable the user"),
        totp: z.boolean().default(false).describe("Require 2FA"),
        locale: z.string().default("en").describe("Locale (en, de, etc.)"),
        roles: z.array(z.number().int()).optional().describe("Role IDs to assign"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ firstName, lastName, email, enabled, totp, locale, roles }, ctx) => {
      const res = await apiRequest<{ data: User[] }>(
        "POST", "users", ctx.mcpReq.signal, undefined,
        { firstName, lastName, email, enabled, totp, locale, roles }
      );
      return { content: [{ type: "text", text: `User created.\n\n${formatUser(res.data[0])}` }] };
    }
  );

  server.registerTool(
    "contabo_update_user",
    {
      title: "Update User",
      description: "Update a sub-user's details.",
      inputSchema: z.object({
        userId: z.string().describe("The user ID"),
        firstName: z.string().optional(),
        lastName: z.string().optional(),
        email: z.string().email().optional(),
        enabled: z.boolean().optional(),
        totp: z.boolean().optional(),
        locale: z.string().optional(),
        roles: z.array(z.number().int()).optional().describe("Role IDs to assign"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ userId, ...body }, ctx) => {
      const res = await apiRequest<{ data: User[] }>(
        "PATCH", `users/${userId}`, ctx.mcpReq.signal, undefined, body
      );
      return { content: [{ type: "text", text: `User updated.\n\n${formatUser(res.data[0])}` }] };
    }
  );

  server.registerTool(
    "contabo_delete_user",
    {
      title: "Delete User",
      description: "Delete a sub-user from the account.",
      inputSchema: z.object({
        userId: z.string().describe("The user ID"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ userId }, ctx) => {
      await apiRequest<undefined>("DELETE", `users/${userId}`, ctx.mcpReq.signal);
      return { content: [{ type: "text", text: `User ${userId} deleted.` }] };
    }
  );

  // --- Roles ---
  server.registerTool(
    "contabo_list_roles",
    {
      title: "List Roles",
      description: "List all roles in the account.",
      inputSchema: z.object({
        page: z.number().int().min(1).default(1),
        size: z.number().int().min(1).max(100).default(DEFAULT_PAGE_SIZE),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ page, size }, ctx) => {
      const res = await apiRequest<PaginatedResponse<Role>>(
        "GET", "roles", ctx.mcpReq.signal, { page, size }
      );
      if (!res.data.length) return { content: [{ type: "text", text: "No roles found." }] };
      const lines = ["# Roles", formatPagination(res._pagination), ""];
      lines.push(res.data.map(formatRole).join("\n\n"));
      return { content: [{ type: "text", text: lines.join("\n") }] };
    }
  );

  server.registerTool(
    "contabo_get_role",
    {
      title: "Get Role",
      description: "Get details of a specific role.",
      inputSchema: z.object({
        roleId: z.number().int().describe("The role ID"),
      }),
      annotations: { readOnlyHint: true, destructiveHint: false, openWorldHint: true },
    },
    async ({ roleId }, ctx) => {
      const res = await apiRequest<{ data: Role[] }>(
        "GET", `roles/${roleId}`, ctx.mcpReq.signal
      );
      return { content: [{ type: "text", text: formatRole(res.data[0]) }] };
    }
  );

  server.registerTool(
    "contabo_create_role",
    {
      title: "Create Role",
      description: "Create a new role with specific permissions.",
      inputSchema: z.object({
        name: z.string().describe("Role name"),
        admin: z.boolean().default(false).describe("Grant admin privileges"),
        accessAllResources: z.boolean().default(true).describe("Access all resources"),
        permissions: z.array(z.object({
          apiName: z.string().describe("API resource name (e.g. /v1/compute/instances)"),
          actions: z.array(z.string()).describe("Allowed actions: CREATE, READ, UPDATE, DELETE"),
        })).optional().describe("Permission list"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ name, admin, accessAllResources, permissions }, ctx) => {
      const res = await apiRequest<{ data: Role[] }>(
        "POST", "roles", ctx.mcpReq.signal, undefined,
        { name, admin, accessAllResources, permissions }
      );
      return { content: [{ type: "text", text: `Role created.\n\n${formatRole(res.data[0])}` }] };
    }
  );

  server.registerTool(
    "contabo_update_role",
    {
      title: "Update Role",
      description: "Update a role's name or permissions.",
      inputSchema: z.object({
        roleId: z.number().int().describe("The role ID"),
        name: z.string().optional(),
        admin: z.boolean().optional(),
        accessAllResources: z.boolean().optional(),
        permissions: z.array(z.object({
          apiName: z.string(),
          actions: z.array(z.string()),
        })).optional(),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ roleId, ...body }, ctx) => {
      const res = await apiRequest<{ data: Role[] }>(
        "PATCH", `roles/${roleId}`, ctx.mcpReq.signal, undefined, body
      );
      return { content: [{ type: "text", text: `Role updated.\n\n${formatRole(res.data[0])}` }] };
    }
  );

  server.registerTool(
    "contabo_delete_role",
    {
      title: "Delete Role",
      description: "Delete a role. It must not be assigned to any user.",
      inputSchema: z.object({
        roleId: z.number().int().describe("The role ID"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ roleId }, ctx) => {
      await apiRequest<undefined>("DELETE", `roles/${roleId}`, ctx.mcpReq.signal);
      return { content: [{ type: "text", text: `Role ${roleId} deleted.` }] };
    }
  );
}
