# Two-server manual failover

Pieck can use two Render services with one active WhatsApp connection and one standby. Both services must deploy the same commit and use the same Supabase project, service-role key, Groq key, and admin password.

> **Render Free Tier note:** Render's free plan shares **750 instance hours/month** across all web services in your workspace. Keeping two services awake simultaneously uses hours twice as fast (~15 days). On the free tier, leave the standby service asleep (do not attach external uptime pingers to the standby URL) and only wake/switch when needed, or run a single service.

## Environment variables

Set these values on the first Render service:

| Variable | Value |
| --- | --- |
| `INSTANCE_ID` | `server-a` |
| `PEER_INSTANCE_ID` | `server-b` |
| `PEER_BASE_URL` | The complete public URL of server B, without a trailing slash |
| `DEFAULT_ACTIVE_INSTANCE` | `server-a` |

Set these values on the second Render service:

| Variable | Value |
| --- | --- |
| `INSTANCE_ID` | `server-b` |
| `PEER_INSTANCE_ID` | `server-a` |
| `PEER_BASE_URL` | The complete public URL of server A, without a trailing slash |
| `DEFAULT_ACTIVE_INSTANCE` | `server-a` |

Example URLs look like `https://the-new-world-a.onrender.com`.

## Switching

Open either service's dashboard and sign in. The banner shows the active server and the server currently being viewed.

- On the active service, **Switch to server-b/server-a** wakes the standby service and transfers WhatsApp to it.
- On the standby service, **Make server-b/server-a active** transfers WhatsApp to the dashboard currently open.
- During a switch, the shared control first pauses both sockets, waits for the previous service to close, and then connects the selected service.

The two services must remain connected to the same Supabase project because the active-server record, bot progress, profiles, and WhatsApp credentials are shared there. A sleeping free Render service can take about a minute to wake. The switch request waits up to 90 seconds for it.
