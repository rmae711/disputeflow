"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

const CLIENT_SHIPPER: Record<string, { city: string; addr: string; email: string; phone: string }> = {
  "Harper & Wells": { city: "BOSTON", addr: "73 Greenwood St, Boston, MA 02121, United States", email: "info@harperwells-boston.com", phone: "+1 917 724 2963" },
  "Wilson & Carter": { city: "CHEYENNE", addr: "1021 E Lincolnway, 9800, Cheyenne, WY 82001, United States", email: "info@wilson-and-carter.com", phone: "+44 7575 410520" },
  "Smith Titanium": { city: "ALEXANDRIA", addr: "713 Grand View Dr, Alexandria, VA 22305, United States", email: "info@smith-titanium.com", phone: "+1 202 539 6656" },
  "Grant & Morgan": { city: "CHEYENNE", addr: "1021 E Lincolnway, 9800, Cheyenne, WY 82001, United States", email: "info@grantandmorgan.com", phone: "+1 307 400 1266" },
  "Watson & Carter": { city: "SHERIDAN", addr: "30 N Gould St, Sheridan, WY 82801, United States", email: "info@watson-and-carter.com", phone: "+1 914 363 0472" },
  "Grant & Mercer": { city: "NEWARK", addr: "112 Capitol Trail Suite A, Newark, DE 19711, United States", email: "info@grantandmercer.com", phone: "+1 437 523 2070" },
  "Blake & Weston": { city: "SHERIDAN", addr: "30 N Gould St, Sheridan, WY 82801, United States", email: "info@blake-and-weston.com", phone: "+1 934 203 2320" },
  "Grace & Oliver": { city: "MANCHESTER", addr: "Manchester, United Kingdom", email: "info@grace-and-oliver.com", phone: "" },
};
const STORES = Object.keys(CLIENT_SHIPPER);

type DocType = "pod" | "compare" | "bol";
type Item = { description: string; variant: string; qty: string; unit_price: string };
type Photo = { data_base64: string; content_type: string; title: string; caption: string };
type Shipper = { city: string; addr: string; email: string; phone: string };
type Img = { data_base64: string; content_type: string } | null;

const DOC_META: Record<DocType, { label: string; icon: string; blurb: string; button: string }> = {
  pod: { label: "Proof of Delivery", icon: "local_shipping", blurb: "Carrier-confirmed delivery certificate with a live verification link the bank can check.", button: "Generate & download Proof of Delivery" },
  compare: { label: "Item as Described", icon: "compare", blurb: "Side-by-side of the listing (as advertised) vs the item as supplied — for “not as described” disputes.", button: "Generate & download comparison" },
  bol: { label: "Bill of Lading", icon: "description", blurb: "Classic shipment manifest. Prefer Proof of Delivery for delivered orders.", button: "Generate & download BOL" },
};

const inputCls = "w-full bg-[#050505] border border-[#222222] rounded-lg px-3 py-2 text-on-surface text-body-md placeholder:text-on-surface-variant/40 focus:border-primary/50 outline-none";
const labelCls = "text-[11px] uppercase tracking-wider text-on-surface-variant mb-1 block";
const card = "glass-card inner-stroke rounded-xl p-5 space-y-4";

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (<label className="block"><span className={labelCls}>{label}</span><input className={inputCls} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} /></label>);
}
const fileToB64 = (file: File) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] ?? ""); r.onerror = () => rej(r.error); r.readAsDataURL(file); });

export default function BolForm() {
  const [docType, setDocType] = useState<DocType>("pod");
  const [store, setStore] = useState(STORES[0]);
  const [shipper, setShipper] = useState<Shipper>(CLIENT_SHIPPER[STORES[0]]);
  const [lookup, setLookup] = useState("");
  const [loading, setLoading] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [f, setF] = useState({
    order_number: "", date_issued: "", designation: "DELIVERED", currency: "USD",
    c_name: "", c_address: "", c_email: "", c_phone: "",
    primary_carrier: "", primary_tracking: "", lastmile_carrier: "", lastmile_tracking: "", verify_url: "",
    ship_date: "", delivery_date: "", shipping_cost: "$0.00", total_paid: "",
    d_status: "DELIVERED", d_datetime: "", d_location: "", d_address: "",
  });
  const [items, setItems] = useState<Item[]>([{ description: "", variant: "", qty: "1", unit_price: "" }]);
  const [prodImg, setProdImg] = useState<Img>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  // Item-as-described comparison
  const [webImg, setWebImg] = useState<Img>(null);
  const [actImg, setActImg] = useState<Img>(null);
  const [webCaption, setWebCaption] = useState("");
  const [actCaption, setActCaption] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [disputeId, setDisputeId] = useState<string | null>(null);
  const [attachToDispute, setAttachToDispute] = useState(true);
  const [genMsg, setGenMsg] = useState<string | null>(null);
  const set = (k: string, v: string) => setF((s) => ({ ...s, [k]: v }));
  const setItem = (i: number, k: keyof Item, v: string) => setItems((arr) => arr.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
  const setShip = (k: keyof Shipper, v: string) => setShipper((s) => ({ ...s, [k]: v }));
  function pickStore(s: string) { setStore(s); setShipper(CLIENT_SHIPPER[s] ?? { city: "", addr: "", email: "", phone: "" }); }

  async function loadOrder() {
    if (!lookup.trim()) return;
    setLoading(true); setNote(null); setErr(null);
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("bol-generate", { body: { mode: "lookup", order_number: lookup.trim() } });
    setLoading(false);
    if (error || data?.ok === false || !data?.payload) { setDisputeId(null); setNote(data?.error || "No matching order found — you can still fill it in manually."); return; }
    setDisputeId(data.dispute_id ?? null);
    const p = data.payload;
    if (p.store && CLIENT_SHIPPER[p.store]) pickStore(p.store);
    if (data.shipper) setShipper(data.shipper);
    setF((s) => ({ ...s,
      order_number: p.order_number || "", date_issued: p.date_issued || "", designation: p.designation || "DELIVERED", currency: p.currency || "USD",
      c_name: p.consignee?.name || "", c_address: p.consignee?.address || "", c_email: p.consignee?.email || "", c_phone: p.consignee?.phone || "",
      primary_carrier: p.primary_carrier || "", primary_tracking: p.primary_tracking || "", lastmile_carrier: p.lastmile_carrier || "", lastmile_tracking: p.lastmile_tracking || "", verify_url: p.verify_url || "",
      ship_date: p.ship_date || "", delivery_date: p.delivery_date || "", shipping_cost: p.shipping_cost || "$0.00", total_paid: String(p.total_paid ?? ""),
      d_status: p.delivery?.status || "DELIVERED", d_datetime: p.delivery?.datetime || "", d_location: p.delivery?.location || "", d_address: p.delivery?.address || "",
    }));
    if (Array.isArray(p.items) && p.items.length) setItems(p.items.map((it: Item) => ({ description: it.description || "", variant: it.variant || "", qty: String(it.qty ?? "1"), unit_price: String(it.unit_price ?? "") })));
    const delivered = /deliver/i.test(p.designation || "") || /deliver/i.test(p.delivery?.status || "");
    setNote(docType === "compare"
      ? "Loaded order details. Add the website (as-listed) image and the actual product photo, then generate."
      : delivered
        ? "Loaded — tracking shows delivered. Add the carrier delivery screenshot if you have one, then generate."
        : "Loaded. Note: tracking does not show delivered yet — a Proof of Delivery needs a delivered status or an attached carrier delivery photo.");
  }

  async function addPhoto(file: File, title: string) {
    if (photos.length >= 4) return;
    const data = await fileToB64(file);
    setPhotos((a) => [...a, { data_base64: data, content_type: file.type, title, caption: "" }]);
  }

  async function generate() {
    setBusy(true); setErr(null); setGenMsg(null);
    const payload = {
      store, shipper, doc_type: docType,
      order_number: f.order_number, date_issued: f.date_issued, designation: f.designation, currency: f.currency,
      consignee: { name: f.c_name, address: f.c_address, email: f.c_email, phone: f.c_phone },
      primary_carrier: f.primary_carrier, primary_tracking: f.primary_tracking, lastmile_carrier: f.lastmile_carrier, lastmile_tracking: f.lastmile_tracking, verify_url: f.verify_url,
      ship_date: f.ship_date, delivery_date: f.delivery_date, shipping_cost: f.shipping_cost, total_paid: f.total_paid,
      items: items.filter((it) => it.description.trim()),
      delivery: { status: f.d_status, datetime: f.d_datetime, location: f.d_location, address: f.d_address || f.c_address },
      product_image_base64: prodImg?.data_base64, product_image_type: prodImg?.content_type,
      // Item-as-described comparison
      website_image_base64: webImg?.data_base64, website_image_type: webImg?.content_type,
      actual_image_base64: actImg?.data_base64, actual_image_type: actImg?.content_type,
      website_caption: webCaption, actual_caption: actCaption, description,
    };
    const attach_dispute_id = attachToDispute && disputeId ? disputeId : undefined;
    const supabase = createClient();
    const { data, error } = await supabase.functions.invoke("bol-generate", { body: { payload, doc_type: docType, pod_photos: photos, attach_dispute_id } });
    setBusy(false);
    if (error || data?.ok === false || !data?.pdf_base64) { setErr(data?.error || error?.message || "Couldn't generate the document."); return; }
    const bytes = Uint8Array.from(atob(data.pdf_base64), (c) => c.charCodeAt(0));
    const url = URL.createObjectURL(new Blob([bytes], { type: "application/pdf" }));
    const a = document.createElement("a"); a.href = url; a.download = data.filename || "document.pdf"; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    if (attach_dispute_id) setGenMsg(data.attached ? "Downloaded and attached to the dispute's Supporting evidence." : `Downloaded. Attach to dispute failed: ${data.attach_error || "unknown"}.`);
    else setGenMsg("Downloaded.");
  }

  const meta = DOC_META[docType];

  return (
    <div className="max-w-[900px] mx-auto space-y-6 pb-16">
      <section className="space-y-1">
        <p className="font-label-mono text-label-mono text-on-surface-variant uppercase">Dispute evidence</p>
        <h2 className="font-display-lg text-[40px] leading-none text-on-surface font-bold tracking-tight">Evidence Generator</h2>
        <p className="text-body-md text-on-surface-variant">Look up an order to pre-fill everything, then generate the document you need.</p>
      </section>

      {/* Document-type selector */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {(Object.keys(DOC_META) as DocType[]).map((k) => {
          const m = DOC_META[k]; const active = docType === k;
          return (
            <button key={k} type="button" onClick={() => { setDocType(k); setGenMsg(null); setErr(null); }}
              className={`text-left rounded-xl p-4 border transition-all ${active ? "bg-primary/10 border-primary/40 shadow-[0_0_20px_rgba(78,222,163,0.15)]" : "bg-surface-container border-outline-variant hover:border-outline"}`}>
              <div className="flex items-center gap-2">
                <span className={`material-symbols-outlined text-[20px] ${active ? "text-primary" : "text-on-surface-variant"}`}>{m.icon}</span>
                <span className={`font-bold text-body-md ${active ? "text-primary" : "text-on-surface"}`}>{m.label}</span>
              </div>
              <p className="text-[11.5px] text-on-surface-variant mt-1 leading-snug">{m.blurb}</p>
            </button>
          );
        })}
      </div>

      {/* Order lookup / pre-fill */}
      <div className={card}>
        <span className={labelCls}>Pre-fill from order number</span>
        <div className="flex gap-3">
          <input className={inputCls} value={lookup} onChange={(e) => setLookup(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") loadOrder(); }} placeholder="#HW1567096" />
          <button type="button" onClick={loadOrder} disabled={loading} className="bg-surface-container-high border border-outline-variant text-on-surface px-5 py-2 rounded-lg font-bold flex items-center gap-2 hover:bg-surface-container-highest transition-all active:scale-95 disabled:opacity-60 shrink-0">
            <span className="material-symbols-outlined text-[18px]">download</span>{loading ? "Loading…" : "Load"}
          </button>
        </div>
        {note && <p className="text-[12px] text-primary">{note}</p>}
      </div>

      <div className={card}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="block"><span className={labelCls}>Store</span>
            <select className={inputCls} value={store} onChange={(e) => pickStore(e.target.value)}>{STORES.map((s) => <option key={s} value={s}>{s}</option>)}</select>
          </label>
          <Field label="Order No." value={f.order_number} onChange={(v) => set("order_number", v)} placeholder="#HW1567096" />
          <Field label="Date Issued" value={f.date_issued} onChange={(v) => set("date_issued", v)} placeholder="July 22, 2026" />
          {docType !== "compare" && <>
            <Field label="Designation" value={f.designation} onChange={(v) => set("designation", v)} placeholder="DELIVERED" />
            <Field label="Currency" value={f.currency} onChange={(v) => set("currency", v)} placeholder="USD" />
            <Field label="Total Paid (optional)" value={f.total_paid} onChange={(v) => set("total_paid", v)} placeholder="auto from items" />
          </>}
        </div>
      </div>

      {/* ---------------- ITEM AS DESCRIBED ---------------- */}
      {docType === "compare" && (
        <div className={card}>
          <div>
            <h3 className="font-headline-md text-body-lg font-bold">As Listed vs As Supplied</h3>
            <p className="text-[12px] text-on-surface-variant">Left: the product image/description as shown on your website. Right: a genuine photo of the item as supplied (use the customer&apos;s received photo if you have one). Never present a marketing render as the customer&apos;s received unit.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {([["As Listed (website)", webImg, setWebImg, webCaption, setWebCaption], ["As Supplied", actImg, setActImg, actCaption, setActCaption]] as const).map(([title, img, setImg, cap, setCap]) => (
              <div key={title} className="space-y-2 border border-outline-variant rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-bold text-on-surface">{title}</span>
                  <label className="bg-surface-container-high border border-outline-variant text-on-surface px-3 py-1.5 rounded-lg font-bold text-[12px] cursor-pointer hover:bg-surface-container-highest">
                    {img ? "Change" : "Upload"}
                    <input type="file" accept="image/jpeg,image/png" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setImg({ data_base64: await fileToB64(file), content_type: file.type }); e.target.value = ""; }} />
                  </label>
                </div>
                {img
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={`data:${img.content_type};base64,${img.data_base64}`} alt="" className="w-full h-40 object-contain rounded-lg border border-outline-variant bg-[#050505]" />
                  : <div className="w-full h-40 rounded-lg border border-dashed border-outline-variant flex items-center justify-center text-on-surface-variant/50 text-[12px]">No image</div>}
                <input className={inputCls} value={cap} onChange={(e) => setCap(e.target.value)} placeholder="Caption (optional)" />
              </div>
            ))}
          </div>
          <label className="block"><span className={labelCls}>Product description (as listed)</span>
            <textarea className={inputCls} rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Paste the listing description shown to the customer at checkout." />
          </label>
        </div>
      )}

      <div className={card}>
        <h3 className="font-headline-md text-body-lg font-bold">Shipper <span className="text-[12px] text-on-surface-variant font-normal">(auto-set by store — edit if needed)</span></h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Address" value={shipper.addr} onChange={(v) => setShip("addr", v)} />
          <Field label="City (header)" value={shipper.city} onChange={(v) => setShip("city", v)} />
          <Field label="Email" value={shipper.email} onChange={(v) => setShip("email", v)} />
          <Field label="Phone" value={shipper.phone} onChange={(v) => setShip("phone", v)} />
        </div>
      </div>

      <div className={card}>
        <h3 className="font-headline-md text-body-lg font-bold">{docType === "compare" ? "Customer" : "Consignee / Ship to"}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Name" value={f.c_name} onChange={(v) => set("c_name", v)} />
          <Field label="Email" value={f.c_email} onChange={(v) => set("c_email", v)} />
          {docType !== "compare" && <>
            <Field label="Address" value={f.c_address} onChange={(v) => set("c_address", v)} placeholder="Street, City, ST ZIP, Country" />
            <Field label="Phone" value={f.c_phone} onChange={(v) => set("c_phone", v)} />
          </>}
        </div>
      </div>

      {/* ---------------- POD / BOL only ---------------- */}
      {docType !== "compare" && (
        <div className={card}>
          <h3 className="font-headline-md text-body-lg font-bold">Carrier &amp; shipment</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Primary Carrier" value={f.primary_carrier} onChange={(v) => set("primary_carrier", v)} />
            <Field label="Primary Tracking" value={f.primary_tracking} onChange={(v) => set("primary_tracking", v)} />
            <Field label="Last-Mile Carrier" value={f.lastmile_carrier} onChange={(v) => set("lastmile_carrier", v)} />
            <Field label="Last-Mile Tracking" value={f.lastmile_tracking} onChange={(v) => set("lastmile_tracking", v)} />
            <Field label="Ship Date" value={f.ship_date} onChange={(v) => set("ship_date", v)} />
            <Field label="Delivery Date" value={f.delivery_date} onChange={(v) => set("delivery_date", v)} />
            <Field label="Shipping Cost" value={f.shipping_cost} onChange={(v) => set("shipping_cost", v)} />
          </div>
          {docType === "pod" && (
            <label className="block"><span className={labelCls}>Carrier verification link <span className="text-primary normal-case">(shown on the POD so the bank can confirm delivery directly)</span></span>
              <input className={inputCls} value={f.verify_url} onChange={(e) => set("verify_url", e.target.value)} placeholder="https://www.royalmail.com/track-your-item#/tracking-results/..." />
            </label>
          )}
        </div>
      )}

      {docType !== "compare" && (
        <div className={card}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="font-headline-md text-body-lg font-bold">Items &amp; product photo</h3>
            <div className="flex items-center gap-2">
              <label className="bg-surface-container-high border border-outline-variant text-on-surface px-3 py-2 rounded-lg font-bold text-[13px] cursor-pointer hover:bg-surface-container-highest">
                {prodImg ? "Change product photo" : "Product photo"}
                <input type="file" accept="image/jpeg,image/png" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setProdImg({ data_base64: await fileToB64(file), content_type: file.type }); e.target.value = ""; }} />
              </label>
              <button type="button" onClick={() => setItems((a) => [...a, { description: "", variant: "", qty: "1", unit_price: "" }])} className="text-[13px] text-primary font-bold">+ Add item</button>
            </div>
          </div>
          {prodImg && (
            <div className="flex items-center gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`data:${prodImg.content_type};base64,${prodImg.data_base64}`} alt="" className="w-14 h-14 object-cover rounded-lg border border-outline-variant" />
              <span className="text-[12px] text-on-surface-variant">Product photo shows on the first item row.</span>
              <button type="button" onClick={() => setProdImg(null)} className="text-on-surface-variant hover:text-error"><span className="material-symbols-outlined text-[18px]">delete</span></button>
            </div>
          )}
          {items.map((it, i) => (
            <div key={i} className="grid grid-cols-12 gap-2 items-end">
              <div className="col-span-5"><span className={labelCls}>Product name</span><input className={inputCls} value={it.description} onChange={(e) => setItem(i, "description", e.target.value)} /></div>
              <div className="col-span-3"><span className={labelCls}>Variant</span><input className={inputCls} value={it.variant} onChange={(e) => setItem(i, "variant", e.target.value)} /></div>
              <div className="col-span-1"><span className={labelCls}>Qty</span><input className={inputCls} value={it.qty} onChange={(e) => setItem(i, "qty", e.target.value)} /></div>
              <div className="col-span-2"><span className={labelCls}>Unit $</span><input className={inputCls} value={it.unit_price} onChange={(e) => setItem(i, "unit_price", e.target.value)} /></div>
              <div className="col-span-1">{items.length > 1 && <button type="button" onClick={() => setItems((a) => a.filter((_, j) => j !== i))} className="text-on-surface-variant hover:text-error pb-2"><span className="material-symbols-outlined text-[18px]">delete</span></button>}</div>
            </div>
          ))}
        </div>
      )}

      {docType === "bol" && (
        <div className={card}>
          <h3 className="font-headline-md text-body-lg font-bold">Delivery confirmation</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="Status" value={f.d_status} onChange={(v) => set("d_status", v)} placeholder="DELIVERED" />
            <Field label="Date &amp; Time" value={f.d_datetime} onChange={(v) => set("d_datetime", v)} placeholder="July 31, 2026 at 12:02 PM" />
            <Field label="Location" value={f.d_location} onChange={(v) => set("d_location", v)} placeholder="Door/Yard, City, State" />
            <Field label="Address" value={f.d_address} onChange={(v) => set("d_address", v)} placeholder="defaults to consignee address" />
          </div>
        </div>
      )}

      {docType !== "compare" && (
        <div className={card}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="font-headline-md text-body-lg font-bold">{docType === "pod" ? "Carrier delivery screenshot" : "Proof of delivery & tracking"} <span className="text-[12px] text-on-surface-variant font-normal">(page 2 — optional)</span></h3>
              <p className="text-[12px] text-on-surface-variant">Upload the real carrier delivery screenshot and any proof-of-delivery photo. Real captures only — do not edit or fabricate a delivered status.</p>
            </div>
            <div className="flex gap-2">
              <label className="bg-surface-container-high border border-outline-variant text-on-surface px-3 py-2 rounded-lg font-bold text-[13px] cursor-pointer hover:bg-surface-container-highest">+ Tracking screenshot
                <input type="file" accept="image/jpeg,image/png" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) addPhoto(file, "Carrier Tracking — Delivered"); e.target.value = ""; }} /></label>
              <label className="bg-surface-container-high border border-outline-variant text-on-surface px-3 py-2 rounded-lg font-bold text-[13px] cursor-pointer hover:bg-surface-container-highest">+ Proof of delivery
                <input type="file" accept="image/jpeg,image/png" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) addPhoto(file, "Proof of Delivery"); e.target.value = ""; }} /></label>
            </div>
          </div>
          {photos.map((p, i) => (
            <div key={i} className="flex gap-3 items-start border-t border-outline-variant pt-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`data:${p.content_type};base64,${p.data_base64}`} alt="" className="w-20 h-20 object-cover rounded-lg border border-outline-variant" />
              <div className="flex-1 space-y-2">
                <input className={inputCls} value={p.title} onChange={(e) => setPhotos((a) => a.map((x, j) => j === i ? { ...x, title: e.target.value } : x))} placeholder="Title" />
                <input className={inputCls} value={p.caption} onChange={(e) => setPhotos((a) => a.map((x, j) => j === i ? { ...x, caption: e.target.value } : x))} placeholder="Caption" />
              </div>
              <button type="button" onClick={() => setPhotos((a) => a.filter((_, j) => j !== i))} className="text-on-surface-variant hover:text-error"><span className="material-symbols-outlined text-[18px]">delete</span></button>
            </div>
          ))}
        </div>
      )}

      {err && <div className="rounded-lg p-3 flex items-center gap-2 border bg-error/5 border-error/20"><span className="material-symbols-outlined text-[18px] text-error">error</span><span className="text-body-md text-error">{err}</span></div>}
      {genMsg && <div className="rounded-lg p-3 flex items-center gap-2 border bg-primary/5 border-primary/20"><span className="material-symbols-outlined text-[18px] text-primary">check_circle</span><span className="text-body-md text-primary">{genMsg}</span></div>}

      <div className="flex items-center justify-between gap-3 flex-wrap">
        <label className={`flex items-center gap-2 text-body-md ${disputeId ? "text-on-surface cursor-pointer" : "text-on-surface-variant/50"}`}>
          <input type="checkbox" checked={attachToDispute && !!disputeId} disabled={!disputeId} onChange={(e) => setAttachToDispute(e.target.checked)} className="w-4 h-4 accent-[#4edea3]" />
          Also attach to the dispute&apos;s evidence {disputeId ? "" : "(look up an order first)"}
        </label>
        <button type="button" onClick={generate} disabled={busy} className="bg-primary hover:bg-primary-container text-on-primary px-6 py-3 rounded-xl font-bold flex items-center gap-2 transition-all active:scale-95 shadow-[0_0_20px_rgba(78,222,163,0.2)] disabled:opacity-60">
          <span className="material-symbols-outlined text-[18px]">{meta.icon}</span>{busy ? "Generating…" : meta.button}
        </button>
      </div>
    </div>
  );
}
