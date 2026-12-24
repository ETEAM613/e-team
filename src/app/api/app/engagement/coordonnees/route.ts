import { asForm, body, json, options, withUser } from "@/lib/server/app-api";
import { failText } from "@/lib/server/app-texts";
import { issuePendingReceipts, readTaxInfo, saveTaxInfo } from "@/lib/server/receipts";

export const OPTIONS = options;

/** Coordonnées des reçus fiscaux ; ceux qui les attendaient partent aussitôt par e-mail. */
export const POST = withUser(async (user, request) => {
  const tax = readTaxInfo(asForm(await body(request)));
  if ("error" in tax) return json({ error: failText({ code: tax.field, error: tax.error }), field: tax.field }, 400);
  await saveTaxInfo(user.email, tax.info);
  return json({ sent: await issuePendingReceipts(user.email) });
});
