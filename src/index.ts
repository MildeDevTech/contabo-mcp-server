#!/usr/bin/env node
/**
 * MCP server for the Contabo API.
 * Manages VPS instances, snapshots, images, object storage, private networks, tags, secrets, firewalls, and DNS.
 * Serves stdio by default.
 */
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { registerInstanceTools } from "./tools/instances.js";
import { registerActionTools } from "./tools/actions.js";
import { registerSnapshotTools } from "./tools/snapshots.js";
import { registerImageTools } from "./tools/images.js";
import { registerStorageTools } from "./tools/storage.js";
import { registerNetworkTools } from "./tools/networks.js";
import { registerTagTools } from "./tools/tags.js";
import { registerSecretTools } from "./tools/secrets.js";
import { registerDataCenterTools } from "./tools/datacenters.js";
import { registerFirewallTools } from "./tools/firewalls.js";
import { registerDnsTools } from "./tools/dns.js";
import { registerVipTools } from "./tools/vip.js";
import { registerUserTools } from "./tools/users.js";
import { registerAuditTools } from "./tools/audits.js";

function createServer(): McpServer {
  const server = new McpServer({
    name: "contabo-mcp-server",
    version: "1.0.0",
  });

  registerInstanceTools(server);
  registerActionTools(server);
  registerSnapshotTools(server);
  registerImageTools(server);
  registerStorageTools(server);
  registerNetworkTools(server);
  registerTagTools(server);
  registerSecretTools(server);
  registerDataCenterTools(server);
  registerFirewallTools(server);
  registerDnsTools(server);
  registerVipTools(server);
  registerUserTools(server);
  registerAuditTools(server);

  return server;
}

serveStdio(createServer);
console.error("contabo-mcp-server running on stdio");
