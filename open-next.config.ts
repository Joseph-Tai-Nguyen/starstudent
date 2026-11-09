import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// Every page is per-user and rendered per request (see next.config.ts), so no
// incremental cache (R2/KV) is configured. Add one here if ISR is ever used.
export default defineCloudflareConfig();
