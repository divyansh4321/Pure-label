// PureLabel — Live Recall Feed sync (Counterfeit & Safety Radar).
//
// Pulls the latest ONGOING food recall enforcement reports from openFDA
// (the US FDA's public API) and refreshes the rows in `recalled_batches`
// whose source_authority is "US FDA (openFDA)". Rows from any other source
// (FSSAI notices, the [TEST] fixtures) are never touched.
//
// Strategy: delete-and-replace for the openFDA slice on every run, so the
// table always mirrors what openFDA currently lists as ongoing — recalls
// that close drop out automatically, new ones appear on the next run.
//
// Writes use the service-role key that Supabase injects into every Edge
// Function's environment (SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY), so
// no extra secrets are needed. Triggering a sync is harmless (it only
// refreshes public data), so the function is callable with the anon key
// and is driven daily by a pg_cron job (see the project notes).
//
// Response: { fetched, inserted, source: "openFDA", synced_at }

const OPENFDA_BASE = "https://api.fda.gov/food/enforcement.json";
const SOURCE = "US FDA (openFDA)";
const PAGES = 3; // 3 x 100 = up to 300 most recent ongoing recalls
const PAGE_SIZE = 100;

type FdaRecord = {
  recalling_firm?: string;
  product_description?: string;
  code_info?: string;
  reason_for_recall?: string;
  report_date?: string; // YYYYMMDD
  recall_number?: string;
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function toRow(r: FdaRecord) {
  const d = r.report_date ?? "";
  const noticeDate =
    /^\d{8}$/.test(d) ? `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}` : null;
  return {
    brand_name: (r.recalling_firm ?? "Unknown firm").slice(0, 200),
    product_name: (r.product_description ?? "Unknown product").slice(0, 500),
    batch_number: (r.code_info ?? "").slice(0, 500) || null,
    recall_reason: (r.reason_for_recall ?? "Recall reported by US FDA").slice(0, 1000),
    source_authority: SOURCE,
    notice_date: noticeDate,
    source_url: r.recall_number
      ? `https://api.fda.gov/food/enforcement.json?search=recall_number:"${r.recall_number}"`
      : OPENFDA_BASE,
  };
}

Deno.serve(async () => {
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    return json({ error: "Supabase environment is not available in this function." }, 500);
  }
  const restHeaders = {
    apikey: serviceKey,
    Authorization: `Bearer ${serviceKey}`,
    "Content-Type": "application/json",
  };

  // 1) Fetch ongoing recalls from openFDA, newest first.
  const records: FdaRecord[] = [];
  try {
    for (let page = 0; page < PAGES; page++) {
      const url =
        `${OPENFDA_BASE}?search=status:"Ongoing"&sort=report_date:desc` +
        `&limit=${PAGE_SIZE}&skip=${page * PAGE_SIZE}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`openFDA responded ${res.status}`);
      const data = await res.json();
      const results: FdaRecord[] = data.results ?? [];
      records.push(...results);
      if (results.length < PAGE_SIZE) break;
    }
  } catch (err) {
    return json({ error: `Could not fetch openFDA recalls: ${String(err)}` }, 502);
  }
  if (records.length === 0) {
    return json({ error: "openFDA returned no ongoing recalls; table left unchanged." }, 502);
  }

  // 2) Replace the openFDA slice of recalled_batches.
  const del = await fetch(
    `${supabaseUrl}/rest/v1/recalled_batches?source_authority=eq.${encodeURIComponent(SOURCE)}`,
    { method: "DELETE", headers: restHeaders },
  );
  if (!del.ok) {
    return json({ error: `Could not clear old openFDA rows: ${del.status} ${await del.text()}` }, 500);
  }

  let inserted = 0;
  const rows = records.map(toRow);
  for (let i = 0; i < rows.length; i += 100) {
    const chunk = rows.slice(i, i + 100);
    const ins = await fetch(`${supabaseUrl}/rest/v1/recalled_batches`, {
      method: "POST",
      headers: { ...restHeaders, Prefer: "return=minimal" },
      body: JSON.stringify(chunk),
    });
    if (!ins.ok) {
      return json(
        { error: `Insert failed after ${inserted} rows: ${ins.status} ${await ins.text()}`, fetched: records.length, inserted },
        500,
      );
    }
    inserted += chunk.length;
  }

  return json({
    fetched: records.length,
    inserted,
    source: "openFDA",
    synced_at: new Date().toISOString(),
  });
});
