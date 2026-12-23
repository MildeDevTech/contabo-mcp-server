#!/usr/bin/env tsx
/**
 * Smoke test: starts the server over stdio, calls tools/list,
 * and verifies every expected tool is registered.
 */
import { Client } from "@modelcontextprotocol/client";
import { StdioClientTransport } from "@modelcontextprotocol/client/stdio";
import { resolve } from "node:path";

const EXPECTED_TOOLS = [
  // instances
  "contabo_list_instances", "contabo_get_instance", "contabo_create_instance",
  "contabo_update_instance", "contabo_reinstall_instance", "contabo_cancel_instance",
  // actions
  "contabo_instance_start", "contabo_instance_restart", "contabo_instance_stop",
  "contabo_instance_shutdown", "contabo_instance_rescue", "contabo_instance_reset_password",
  // snapshots
  "contabo_list_snapshots", "contabo_create_snapshot", "contabo_delete_snapshot", "contabo_rollback_snapshot",
  // images
  "contabo_list_images", "contabo_upload_custom_image", "contabo_delete_image", "contabo_image_stats",
  // storage
  "contabo_list_object_storages", "contabo_get_object_storage", "contabo_create_object_storage",
  "contabo_resize_object_storage", "contabo_object_storage_stats",
  // networks
  "contabo_list_private_networks", "contabo_create_private_network", "contabo_delete_private_network",
  "contabo_assign_instance_to_network", "contabo_unassign_instance_from_network",
  // tags
  "contabo_list_tags", "contabo_create_tag", "contabo_update_tag", "contabo_delete_tag",
  "contabo_list_tag_assignments",
  // secrets
  "contabo_list_secrets", "contabo_create_secret", "contabo_update_secret", "contabo_delete_secret",
  // datacenters
  "contabo_list_data_centers",
  // firewalls
  "contabo_list_firewalls", "contabo_get_firewall", "contabo_create_firewall",
  "contabo_update_firewall", "contabo_delete_firewall", "contabo_set_firewall_rules",
  "contabo_assign_firewall_to_instance", "contabo_unassign_firewall_from_instance",
  "contabo_list_firewall_presets",
  // dns
  "contabo_list_dns_zones", "contabo_get_dns_zone", "contabo_create_dns_zone", "contabo_delete_dns_zone",
  "contabo_list_dns_records", "contabo_create_dns_record", "contabo_update_dns_record", "contabo_delete_dns_record",
  "contabo_list_ptr_records", "contabo_get_ptr_record", "contabo_set_ptr_record", "contabo_delete_ptr_record",
  // vip / floating ips
  "contabo_list_vips", "contabo_get_vip", "contabo_create_vip", "contabo_delete_vip",
  "contabo_assign_vip_to_instance", "contabo_unassign_vip_from_instance",
  // users & roles
  "contabo_list_users", "contabo_get_user", "contabo_create_user", "contabo_update_user", "contabo_delete_user",
  "contabo_list_roles", "contabo_get_role", "contabo_create_role", "contabo_update_role", "contabo_delete_role",
  // audit logs
  "contabo_list_audits",
];

async function main() {
  const serverPath = resolve(import.meta.dirname!, "..", "dist", "index.js");

  const transport = new StdioClientTransport({
    command: "node",
    args: [serverPath],
  });

  const client = new Client({ name: "smoke-test", version: "1.0.0" });
  await client.connect(transport);

  const { tools } = await client.listTools();
  const names = new Set(tools.map((t: { name: string }) => t.name));

  console.log(`\n✅ Server registered ${names.size} tools.\n`);

  let missing = 0;
  for (const expected of EXPECTED_TOOLS) {
    if (!names.has(expected)) {
      console.error(`  ❌ MISSING: ${expected}`);
      missing++;
    }
  }

  const extra = [...names].filter(n => !EXPECTED_TOOLS.includes(n));
  if (extra.length) {
    console.log(`  ℹ️  Extra tools (not in checklist): ${extra.join(", ")}`);
  }

  if (missing) {
    console.error(`\n❌ ${missing} expected tool(s) missing.`);
    process.exit(1);
  }

  console.log("✅ All expected tools present.\n");
  await client.close();
}

main().catch((err) => {
  console.error("Smoke test failed:", err);
  process.exit(1);
});
