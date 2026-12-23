# contabo-mcp-server

MCP server for the [Contabo API](https://api.contabo.com/) — 78 tools across 15 domains covering compute, networking, storage, DNS, security, and account management via the Model Context Protocol.

## Setup

### 1. Get API Credentials

Go to [https://my.contabo.com/api/details](https://my.contabo.com/api/details) and note:
- **Client ID**
- **Client Secret**
- **API User** (your account email)
- **API Password** (the separate API password you set there)

### 2. Install

```bash
git clone https://github.com/MildeDevTech/contabo-mcp-server.git
cd contabo-mcp-server
npm install
npm run build
```

### 3. Configure

Add to your `.mcp.json` or Claude Code settings:

```json
{
  "mcpServers": {
    "contabo": {
      "command": "node",
      "args": ["/path/to/contabo-mcp-server/dist/index.js"],
      "env": {
        "CONTABO_CLIENT_ID": "your-client-id",
        "CONTABO_CLIENT_SECRET": "your-client-secret",
        "CONTABO_API_USER": "your-api-email",
        "CONTABO_API_PASSWORD": "your-api-password"
      }
    }
  }
}
```

## Available Tools (78)

### Compute Instances (5)
| Tool | Description |
|------|-------------|
| `contabo_list_instances` | List/filter all VPS instances |
| `contabo_get_instance` | Get instance details by ID |
| `contabo_create_instance` | Create a new VPS |
| `contabo_update_instance` | Update display name |
| `contabo_reinstall_instance` | Reinstall with new image |

### Instance Actions (7)
| Tool | Description |
|------|-------------|
| `contabo_instance_start` | Power on |
| `contabo_instance_stop` | Hard power-off |
| `contabo_instance_restart` | Hard reboot |
| `contabo_instance_shutdown` | Graceful shutdown |
| `contabo_instance_rescue` | Boot rescue mode |
| `contabo_instance_reset_password` | Reset root password |
| `contabo_cancel_instance` | Schedule cancellation |

### Snapshots (4)
| Tool | Description |
|------|-------------|
| `contabo_list_snapshots` | List snapshots for an instance |
| `contabo_create_snapshot` | Create snapshot |
| `contabo_delete_snapshot` | Delete snapshot |
| `contabo_rollback_snapshot` | Restore to snapshot |

### Images (4)
| Tool | Description |
|------|-------------|
| `contabo_list_images` | List standard and custom images |
| `contabo_upload_custom_image` | Upload custom .iso/.qcow2 image |
| `contabo_delete_image` | Delete custom image |
| `contabo_image_stats` | Custom image usage stats |

### Object Storage / S3 (5)
| Tool | Description |
|------|-------------|
| `contabo_list_object_storages` | List all S3 storages |
| `contabo_get_object_storage` | Get storage details |
| `contabo_create_object_storage` | Create new storage |
| `contabo_resize_object_storage` | Increase size |
| `contabo_object_storage_stats` | Usage statistics |

### Private Networks (5)
| Tool | Description |
|------|-------------|
| `contabo_list_private_networks` | List VPCs |
| `contabo_create_private_network` | Create VPC |
| `contabo_delete_private_network` | Delete VPC |
| `contabo_assign_instance_to_network` | Add instance to VPC |
| `contabo_unassign_instance_from_network` | Remove from VPC |

### Tags (5)
| Tool | Description |
|------|-------------|
| `contabo_list_tags` | List all tags |
| `contabo_create_tag` | Create tag |
| `contabo_update_tag` | Update tag |
| `contabo_delete_tag` | Delete tag |
| `contabo_list_tag_assignments` | List tag assignments |

### Secrets (4)
| Tool | Description |
|------|-------------|
| `contabo_list_secrets` | List secrets |
| `contabo_create_secret` | Create password or SSH key |
| `contabo_update_secret` | Update secret |
| `contabo_delete_secret` | Delete secret |

### Data Centers (1)
| Tool | Description |
|------|-------------|
| `contabo_list_data_centers` | List all data centers |

### Firewalls (9)
| Tool | Description |
|------|-------------|
| `contabo_list_firewalls` | List all firewalls |
| `contabo_get_firewall` | Get firewall details |
| `contabo_create_firewall` | Create firewall |
| `contabo_update_firewall` | Update firewall name/description |
| `contabo_delete_firewall` | Delete firewall |
| `contabo_set_firewall_rules` | Set inbound/outbound rules |
| `contabo_assign_firewall_to_instance` | Assign to instance |
| `contabo_unassign_firewall_from_instance` | Remove from instance |
| `contabo_list_firewall_presets` | List preset rule sets |

### DNS (12)
| Tool | Description |
|------|-------------|
| `contabo_list_dns_zones` | List DNS zones |
| `contabo_get_dns_zone` | Get zone details |
| `contabo_create_dns_zone` | Create DNS zone |
| `contabo_delete_dns_zone` | Delete DNS zone |
| `contabo_list_dns_records` | List records in a zone |
| `contabo_create_dns_record` | Create DNS record (A, AAAA, CNAME, MX, TXT, NS, SRV, CAA) |
| `contabo_update_dns_record` | Update DNS record |
| `contabo_delete_dns_record` | Delete DNS record |
| `contabo_list_ptr_records` | List PTR records |
| `contabo_get_ptr_record` | Get PTR record |
| `contabo_set_ptr_record` | Set reverse DNS |
| `contabo_delete_ptr_record` | Delete PTR record |

### VIP / Floating IPs (6)
| Tool | Description |
|------|-------------|
| `contabo_list_vips` | List floating IPs |
| `contabo_get_vip` | Get floating IP details |
| `contabo_create_vip` | Purchase floating IP (v4/v6) |
| `contabo_delete_vip` | Release floating IP |
| `contabo_assign_vip_to_instance` | Assign to instance |
| `contabo_unassign_vip_from_instance` | Remove from instance |

### Users (5)
| Tool | Description |
|------|-------------|
| `contabo_list_users` | List sub-users |
| `contabo_get_user` | Get user details |
| `contabo_create_user` | Create sub-user |
| `contabo_update_user` | Update user |
| `contabo_delete_user` | Delete sub-user |

### Roles (5)
| Tool | Description |
|------|-------------|
| `contabo_list_roles` | List roles |
| `contabo_get_role` | Get role details with permissions |
| `contabo_create_role` | Create role with RBAC permissions |
| `contabo_update_role` | Update role |
| `contabo_delete_role` | Delete role |

### Audit Logs (1)
| Tool | Description |
|------|-------------|
| `contabo_list_audits` | List audit entries (filter by user, date, resource, request ID) |

## Authentication

OAuth2 password grant via Contabo's Keycloak. Tokens are cached and refreshed automatically.

## Development

```bash
npm run build  # Compile TypeScript
npm run smoke  # Smoke test — verifies all 78 tools register
```

## License

MIT
