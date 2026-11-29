import { config } from "../src/config.js";
import { recipientTemplateBody } from "../src/copy.js";

/** Run with `tsx scripts/whatsapp-template.ts status` or `... submit`; never approves itself. */
async function main() {
  const account = process.env["WHATSAPP_BUSINESS_ACCOUNT_ID"];
  if (!account || !/^\d+$/.test(account)) throw new Error("Set WHATSAPP_BUSINESS_ACCOUNT_ID to Meta's numeric account ID (not phone number ID)");
  if (!config.whatsapp.token) throw new Error("WHATSAPP_TOKEN is not set");
  const action = process.argv[2] ?? "status";
  if (action !== "submit" && action !== "status") throw new Error("Use submit or status");
  const url = `https://graph.facebook.com/v25.0/${account}/message_templates`;
  const headers = { Authorization: `Bearer ${config.whatsapp.token}`, "Content-Type": "application/json" };
  const read = await fetch(`${url}?name=${encodeURIComponent(config.whatsapp.recipientTemplate)}&fields=name,status,language,components`, { headers });
  if (!read.ok) throw new Error(`Meta template lookup failed (${read.status}): ${await read.text()}`);
  const body: { data?: { name: string; status: string; language: string; components?: { type: string; text?: string }[] }[] } = await read.json();
  const existing = body.data?.find(t => t.name === config.whatsapp.recipientTemplate && t.language === config.whatsapp.templateLanguage);
  if (existing) {
    if (existing.components?.find(c => c.type === "BODY")?.text !== recipientTemplateBody) {
      throw new Error("Existing template has different content; choose a new template name instead of changing a shared template");
    }
    console.log(`${existing.name}: ${existing.status} (${existing.language})`);
    if (existing.status === "APPROVED") console.log("You may now set WHATSAPP_TEMPLATE_APPROVED=true in Railway and redeploy.");
    return;
  }
  if (action === "status") { console.log("Template not submitted yet."); return; }
  const submitted = await fetch(url, { method: "POST", headers, body: JSON.stringify({
    name: config.whatsapp.recipientTemplate, language: config.whatsapp.templateLanguage, category: "UTILITY",
    components: [{ type: "BODY", text: recipientTemplateBody }],
  }) });
  if (!submitted.ok) throw new Error(`Meta template submission failed (${submitted.status}): ${await submitted.text()}`);
  const result: { status?: string } = await submitted.json();
  console.log(`Submitted: ${result.status ?? "PENDING"}. Wait for Meta APPROVED before enabling sends; review can take up to 48 hours.`);
}

main().catch((error: unknown) => { console.error(error instanceof Error ? error.message : "Template administration failed"); process.exitCode = 1; });