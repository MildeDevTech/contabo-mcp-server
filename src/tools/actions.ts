import { McpServer } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import { apiRequest } from "../api.js";

export function registerActionTools(server: McpServer): void {
  const actions = [
    { name: "start", title: "Start Instance", desc: "Power on a stopped instance.", destructive: false },
    { name: "restart", title: "Restart Instance", desc: "Hard reboot an instance.", destructive: true },
    { name: "stop", title: "Stop Instance", desc: "Hard power-off. May cause data loss.", destructive: true },
    { name: "shutdown", title: "Shutdown Instance", desc: "Graceful shutdown via ACPI signal.", destructive: false },
  ] as const;

  for (const action of actions) {
    server.registerTool(
      `contabo_instance_${action.name}`,
      {
        title: action.title,
        description: `${action.desc} Use contabo_list_instances to find instance IDs.`,
        inputSchema: z.object({
          instanceId: z.number().int().describe("The instance ID"),
        }),
        annotations: { readOnlyHint: false, destructiveHint: action.destructive, openWorldHint: true },
      },
      async ({ instanceId }, ctx) => {
        await apiRequest<unknown>(
          "POST", `compute/instances/${instanceId}/actions/${action.name}`, ctx.mcpReq.signal
        );
        return {
          content: [{ type: "text", text: `Action '${action.name}' sent to instance ${instanceId}.` }],
        };
      }
    );
  }

  server.registerTool(
    "contabo_instance_rescue",
    {
      title: "Rescue Mode",
      description:
        "Boot a Contabo instance into rescue mode for recovery. Provide SSH keys or root password secret IDs.",
      inputSchema: z.object({
        instanceId: z.number().int().describe("The instance ID"),
        sshKeys: z.array(z.number().int()).optional().describe("Secret IDs for SSH keys"),
        rootPassword: z.number().int().optional().describe("Secret ID for root password"),
        userData: z.string().optional().describe("Cloud-init user data"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: true },
    },
    async ({ instanceId, sshKeys, rootPassword, userData }, ctx) => {
      const body: Record<string, unknown> = {};
      if (sshKeys?.length) body.sshKeys = sshKeys;
      if (rootPassword) body.rootPassword = rootPassword;
      if (userData) body.userData = userData;

      await apiRequest<unknown>(
        "POST", `compute/instances/${instanceId}/actions/rescue`, ctx.mcpReq.signal, undefined, body
      );
      return { content: [{ type: "text", text: `Instance ${instanceId} is booting into rescue mode.` }] };
    }
  );

  server.registerTool(
    "contabo_instance_reset_password",
    {
      title: "Reset Password",
      description: "Reset the root/admin password on a Contabo instance.",
      inputSchema: z.object({
        instanceId: z.number().int().describe("The instance ID"),
        sshKeys: z.array(z.number().int()).optional().describe("Secret IDs for SSH keys"),
        rootPassword: z.number().int().optional().describe("Secret ID for new root password"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
    },
    async ({ instanceId, sshKeys, rootPassword }, ctx) => {
      const body: Record<string, unknown> = {};
      if (sshKeys?.length) body.sshKeys = sshKeys;
      if (rootPassword) body.rootPassword = rootPassword;

      await apiRequest<unknown>(
        "POST", `compute/instances/${instanceId}/actions/resetPassword`, ctx.mcpReq.signal, undefined, body
      );
      return { content: [{ type: "text", text: `Password reset initiated for instance ${instanceId}.` }] };
    }
  );
}
