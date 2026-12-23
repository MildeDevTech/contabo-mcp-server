# contabo-mcp-server

MCP server for the [Contabo API](https://api.contabo.com/) – manage VPS instances, snapshots, images, object storage, private networks, tags, and secrets via the Model Context Protocol.

## Setup

### 1. Get API Credentials

Go to [https://my.contabo.com/api/details](https://my.contabo.com/api/details) and note:
- **Client ID**
- **Client Secret**
- **API User** (your account email)
- **API Password** (the separate API password you set there)

### 2. Install

```bash
cd contabo-mcp-server
npm install
npm run build
```

### 3. Configure in Claude Code

Add to your `~/.claude.json` or project `.claude/settings.json`:

```json
{
  "mcpServers": {
    "contabo": {
      "command": "node",
      "args": ["C:/Users/janmi/Projects/contabo-mcp-server/dist/index.js"],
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

## Available Tools (35 tools)

### Compute Instances
| Tool | Description |
|------|-------------|
| `contabo_list_instances` | List/filter all VPS instances |
| `contabo_get_instance` | Get instance details by ID |
| `contabo_create_instance` | Create a new VPS |
| `contabo_update_instance` | Update display name |
| `contabo_reinstall_instance` | Reinstall with new image |
| `contabo_cancel_instance` | Schedule cancellation |

### Instance Actions
| Tool | Description |
|------|-------------|
| `contabo_instance_start` | Power on |
| `contabo_instance_stop` | Hard power-off |
| `contabo_instance_restart` | Hard reboot |
| `contabo_instance_shutdown` | Graceful shutdown |
| `contabo_instance_rescue` | Boot rescue mode |
| `contabo_instance_reset_password` | Reset root password |

### Snapshots
| Tool | Description |
|------|-------------|
| `contabo_list_snapshots` | List snapshots for an instance |
| `contabo_create_snapshot` | Create snapshot |
| `contabo_delete_snapshot` | Delete snapshot |
| `contabo_rollback_snapshot` | Restore to snapshot |

### Images
| Tool | Description |
|------|-------------|
| `contabo_list_images` | List standard and custom images |
| `contabo_upload_custom_image` | Upload custom .iso/.qcow2 image |
| `contabo_delete_image` | Delete custom image |
| `contabo_image_stats` | Custom image usage stats |

### Object Storage (S3)
| Tool | Description |
|------|-------------|
| `contabo_list_object_storages` | List all S3 storages |
| `contabo_get_object_storage` | Get storage details |
| `contabo_create_object_storage` | Create new storage |
| `contabo_resize_object_storage` | Increase size |
| `contabo_object_storage_stats` | Usage statistics |

### Private Networks
| Tool | Description |
|------|-------------|
| `contabo_list_private_networks` | List VPCs |
| `contabo_create_private_network` | Create VPC |
| `contabo_delete_private_network` | Delete VPC |
| `contabo_assign_instance_to_network` | Add instance to VPC |
| `contabo_unassign_instance_from_network` | Remove instance from VPC |

### Tags
| Tool | Description |
|------|-------------|
| `contabo_list_tags` | List all tags |
| `contabo_create_tag` | Create tag |
| `contabo_update_tag` | Update tag |
| `contabo_delete_tag` | Delete tag |
| `contabo_list_tag_assignments` | List tag assignments |

### Secrets (Passwords & SSH Keys)
| Tool | Description |
|------|-------------|
| `contabo_list_secrets` | List secrets |
| `contabo_create_secret` | Create password or SSH key secret |
| `contabo_update_secret` | Update secret |
| `contabo_delete_secret` | Delete secret |

### Data Centers
| Tool | Description |
|------|-------------|
| `contabo_list_data_centers` | List all data centers |

## Authentication

The server uses OAuth2 password grant via Contabo's Keycloak instance. Tokens are cached and refreshed automatically.

## Development

```bash
npm run dev    # Watch mode with tsx
npm run build  # Compile TypeScript
npm run smoke  # Run smoke tests (requires valid credentials)
```
