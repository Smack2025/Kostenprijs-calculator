
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

const KEYS = { data: "cv_calc_data_v1" };
// --- CSV, Menu & Chart additions ---
const MENU_KEY = "cv_calc_menu_v1";
let menuItems = JSON.parse(localStorage.getItem(MENU_KEY) || "[]");

document.addEventListener("DOMContentLoaded", () => {
  // CSV export/import
  $("#exportCsv").addEventListener("click", exportCsv);
  $("#importCsvBtn").addEventListener("click", () => $("#importCsv").click());
  $("#importCsv").addEventListener("change", importCsv);

  // Menu
  $("#addToMenu").addEventListener("click", addToMenu);
  $("#clearMenu").addEventListener("click", clearMenu);
  $("#exportMenuCsv").addEventListener("click", exportMenuCsv);
  $("#printMenu").addEventListener("click", () => window.print());

  renderMenu();
});

function exportCsv(){
  if (!ingredients.length){ alert("Geen ingrediënten om te exporteren."); return; }
  const headers = ["name","qty","unit","unitCost"];
  const rows = ingredients.map(i => [i.name, i.qty, i.unit, i.unitCost]);
  const csv = [headers.join(",")].concat(rows.map(r => r.map(csvEscape).join(","))).join("\n");
  const blob = new Blob([csv], {type:"text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "ingrediënten.csv"; a.click();
  URL.revokeObjectURL(url);
}
function importCsv(e){
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try{
      const lines = reader.result.split(/\r?\n/).filter(x=>x.trim().length);
      const [h, ...rest] = lines;
      const headers = h.split(",").map(s=>s.trim().toLowerCase());
      const idx = {
        name: headers.indexOf("name"),
        qty: headers.indexOf("qty"),
        unit: headers.indexOf("unit"),
        unitCost: headers.indexOf("unitcost")
      };
      if (Object.values(idx).some(v=>v===-1)){
        alert("CSV moet kolommen bevatten: name, qty, unit, unitCost");
        return;
      }
      ingredients = rest.map(line => {
        const parts = parseCsvLine(line);
        return {
          name: String(parts[idx.name]||"").trim(),
          qty: parseFloat(parts[idx.qty]||"0"),
          unit: String(parts[idx.unit]||"").trim(),
          unitCost: parseFloat(parts[idx.unitCost]||"0")
        };
      }).filter(i => i.name && isFinite(i.qty) && i.unit && isFinite(i.unitCost));
      renderIng(); calc();
    }catch(err){
      alert("Kon CSV niet lezen.");
    }
  };
  reader.readAsText(file);
  // reset input so same file can be re-imported
  e.target.value = "";
}
function csvEscape(v){
  let s = String(v).replace(/"/g,'""');
  if (/[",\n]/.test(s)) s = `"${s}"`;
  return s;
}
function parseCsvLine(line){
  const out = []; let cur = ""; let inQ = false;
  for (let i=0;i<line.length;i++){
    const ch = line[i];
    if (inQ){
      if (ch === '"' && line[i+1] === '"'){ cur += '"'; i++; }
      else if (ch === '"'){ inQ = false; }
      else { cur += ch; }
    } else {
      if (ch === ','){ out.push(cur); cur = ""; }
      else if (ch === '"'){ inQ = true; }
      else { cur += ch; }
    }
  }
  out.push(cur);
  return out;
}

// Menu functions
function addToMenu(){
  const recipe = $("#recipeName").value.trim() || "Recept";
  const priceText = document.querySelector("#summaryBody tr:nth-last-child(5) td.num strong"); // Bruto adviesprijs/portie
  let price = null;
  if (priceText){
    // strip symbol and thousands
    price = parseFloat(priceText.textContent.replace(/[^\d,.\-]/g,"").replace(",", "."));
  }
  if (!price || !isFinite(price)){ alert("Bereken eerst zodat er een adviesprijs is."); return; }
  const item = { name: recipe, price, currency };
  // replace if same name exists
  const idx = menuItems.findIndex(m => m.name.toLowerCase() === item.name.toLowerCase());
  if (idx >= 0) menuItems[idx] = item; else menuItems.push(item);
  localStorage.setItem(MENU_KEY, JSON.stringify(menuItems));
  renderMenu();
}

function clearMenu(){
  if (!menuItems.length) return;
  if (!confirm("Menukaart leegmaken?")) return;
  menuItems = [];
  localStorage.setItem(MENU_KEY, JSON.stringify(menuItems));
  renderMenu();
}

function renderMenu(){
  const tb = $("#menuTable tbody");
  if (!tb) return;
  tb.innerHTML = "";
  for (let i=0;i<menuItems.length;i++){
    const m = menuItems[i];
    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${escapeHtml(m.name)}</td><td class="num">${money(m.price)}</td>`;
    tb.appendChild(tr);
  }
}

function exportMenuCsv(){
  if (!menuItems.length){ alert("Geen items op de menukaart."); return; }
  const headers = ["name","price","currency"];
  const rows = menuItems.map(m => [m.name, m.price, m.currency]);
  const csv = [headers.join(",")].concat(rows.map(r => r.map(csvEscape).join(","))).join("\n");
  const blob = new Blob([csv], {type:"text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = "menukaart.csv"; a.click();
  URL.revokeObjectURL(url);
}

// Simple cost breakdown chart (no external libs)
let chartCtx = null;
function drawChart(parts){
  const canvas = $("#breakdownChart");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0,0,w,h);
  // background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0,0,w,h);

  const labels = Object.keys(parts);
  const values = Object.values(parts);
  const maxVal = Math.max(1, ...values);
  const pad = 40;
  const barW = (w - pad*2) / labels.length * 0.6;
  const step = (w - pad*2) / labels.length;

  // axes
  ctx.strokeStyle = "#222";
  ctx.beginPath();
  ctx.moveTo(pad, h-pad);
  ctx.lineTo(w-pad, h-pad);
  ctx.stroke();

  // bars
  for (let i=0;i<labels.length;i++){
    const x = pad + i*step + (step-barW)/2;
    const bh = (h - pad*2) * (values[i] / maxVal);
    const y = (h - pad) - bh;
    ctx.fillStyle = "#0ea5e9";
    ctx.fillRect(x, y, barW, bh);
    ctx.fillStyle = "#000";
    ctx.font = "12px sans-serif";
    ctx.fillText(labels[i], x, h - pad + 14, step-4);
    ctx.fillText(values[i].toFixed(2), x, y - 4);
  }
}

let ingredients = [];
let currency = "EUR";

document.addEventListener("DOMContentLoaded", () => {
  $("#addIng").addEventListener("click", addIngredient);
  $("#demoIng").addEventListener("click", addDemo);
  $("#clearIng").addEventListener("click", () => { if(confirm("Zeker weten?")) { ingredients=[]; renderIng(); calc(); }});
  $("#recalc").addEventListener("click", calc);
  $("#printQuote").addEventListener("click", () => window.print());
  $("#saveLocal").addEventListener("click", saveLocal);
  $("#loadLocal").addEventListener("click", loadLocal);
  $("#currency").addEventListener("change", (e) => { currency = e.target.value; calc(); });

  // defaults
  currency = $("#currency").value;
  renderIng();
  calc();
});

function addIngredient(){
  const name = $("#ingName").value.trim();
  const qty = parseFloat($("#ingQty").value);
  const unit = $("#ingUnit").value.trim();
  const unitCost = parseFloat($("#ingUnitCost").value);
  if (!name || !isFinite(qty) || !unit || !isFinite(unitCost)) { alert("Vul alle velden in voor ingrediënt."); return; }
  ingredients.push({ name, qty, unit, unitCost });
  $("#ingName").value = ""; $("#ingQty").value = ""; $("#ingUnit").value = ""; $("#ingUnitCost").value = "";
  renderIng(); calc();
}

function addDemo(){
  ingredients = [
    { name:"Kip", qty:1000, unit:"g", unitCost:0.006 },   // €6/kg -> 0.006/gram
    { name:"Maismeel", qty:800, unit:"g", unitCost:0.002 },
    { name:"Ui", qty:200, unit:"g", unitCost:0.003 },
    { name:"Kruiden", qty:20, unit:"g", unitCost:0.02 },
    { name:"Olie", qty:500, unit:"ml", unitCost:0.003 }
  ];
  $("#recipeName").value = "Empanada kip";
  $("#batchPortions").value = 20;
  $("#eventQty").value = 50;
  $("#overheadFixed").value = 2.5;
  $("#overheadPct").value = 5;
  $("#shrinkPct").value = 5;
  $("#marginPct").value = 60;
  $("#vatPct").value = 9;
  $("#discountPct").value = 0;
  renderIng(); calc();
}

function renderIng(){
  const tb = $("#ingTable tbody");
  tb.innerHTML = "";
  for (let i=0;i<ingredients.length;i++){
    const ing = ingredients[i];
    const total = ing.qty * ing.unitCost;
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(ing.name)}</td>
      <td class="num">${fmtNum(ing.qty)}</td>
      <td>${escapeHtml(ing.unit)}</td>
      <td class="num">${money(ing.unitCost)}</td>
      <td class="num">${money(total)}</td>
      <td><button class="btn" data-i="${i}">×</button></td>
    `;
    tb.appendChild(tr);
  }
  // remove handlers
  tb.querySelectorAll("button[data-i]").forEach(btn => {
    btn.addEventListener("click", () => { ingredients.splice(parseInt(btn.dataset.i),1); renderIng(); calc(); });
  });
}

function calc(){
  const recipe = $("#recipeName").value.trim() || "Recept";
  const batchPortions = parseFloat($("#batchPortions").value) || 1;
  const eventQty = parseFloat($("#eventQty").value) || 1;
  const overheadFixed = parseFloat($("#overheadFixed").value) || 0;
  const overheadPct = parseFloat($("#overheadPct").value) || 0;
  const shrinkPct = parseFloat($("#shrinkPct").value) || 0;
  const marginPct = parseFloat($("#marginPct").value) || 0;
  const vatPct = parseFloat($("#vatPct").value) || 0;
  const discountPct = parseFloat($("#discountPct").value) || 0;
  const rounding = parseFloat($("#rounding").value);

  const ingTotal = ingredients.reduce((s,i)=> s + (i.qty * i.unitCost), 0);
  // draw breakdown (ingredients, overhead var, overhead fixed, shrink)
  drawChart({Ingrediënten: ingTotal, Overhead: overheadVar + overheadFixed, Krimp: shrinkCost});
  const overheadVar = ingTotal * (overheadPct/100);
  const shrinkCost = (ingTotal + overheadVar + overheadFixed) * (shrinkPct/100);
  const batchCost = ingTotal + overheadVar + overheadFixed + shrinkCost;

  const costPerPortion = batchCost / batchPortions;

  // Target net selling price per portion with margin
  const netPrice = costPerPortion / (1 - (marginPct/100 || 0));
  const vatAmt = netPrice * (vatPct/100);
  let grossPrice = netPrice + vatAmt;
  grossPrice = roundTo(grossPrice, rounding);

  const eventGross = grossPrice * eventQty;
  const discountAmt = eventGross * (discountPct/100);
  const eventGrossAfter = eventGross - discountAmt;

  // Render summary
  const rows = [
    ["Recept", escapeHtml(recipe)],
    ["Ingrediëntkosten (batch)", money(ingTotal)],
    ["Overhead vast (batch)", money(overheadFixed)],
    ["Overhead % (batch)", money(overheadVar)],
    ["Afval/krimp (batch)", money(shrinkCost)],
    ["Totale batchkosten", `<strong>${money(batchCost)}</strong>`],
    ["Kostprijs per portie", `<strong>${money(costPerPortion)}</strong>`],
    ["Gewenste marge %", fmtPct(marginPct)],
    ["Netto adviesprijs/portie", money(netPrice)],
    ["BTW %", fmtPct(vatPct)],
    ["Bruto adviesprijs/portie", `<strong>${money(grossPrice)}</strong>`],
    ["Event hoeveelheid", fmtNum(eventQty)],
    ["Event totaal (bruto)", money(eventGross)],
    ["Korting %", fmtPct(discountPct)],
    ["Event totaal na korting", `<strong>${money(eventGrossAfter)}</strong>`],
  ];
  const sb = $("#summaryBody");
  sb.innerHTML = rows.map(r=>`<tr><td>${r[0]}</td><td class="num">${r[1]}</td></tr>`).join("");

  // Quote
  $("#quoteContent").innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:flex-start">
      <div>
        <h2 style="margin:0 0 4px 0">Offerte – ${escapeHtml(recipe)}</h2>
        <div style="font-size:12px;color:#444">${new Date().toLocaleDateString()}</div>
      </div>
      <div style="text-align:right">
        <div style="font-size:12px">Per portie (incl. btw)</div>
        <div style="font-size:24px;font-weight:700">${money(grossPrice)}</div>
      </div>
    </div>
    <hr/>
    <table style="width:100%;border-collapse:collapse">
      <tr><th style="text-align:left;padding:6px 0">Omschrijving</th><th style="text-align:right;padding:6px 0">Bedrag</th></tr>
      <tr><td>${fmtNum(eventQty)} × ${escapeHtml(recipe)}</td><td style="text-align:right">${money(eventGross)}</td></tr>
      ${discountPct?`<tr><td>Korting ${fmtPct(discountPct)}</td><td style="text-align:right">- ${money(discountAmt)}</td></tr>`:""}
      <tr><td><strong>Totaal incl. btw</strong></td><td style="text-align:right"><strong>${money(eventGrossAfter)}</strong></td></tr>
    </table>
    <div style="margin-top:10px;font-size:12px;color:#444">Kostprijs per portie: ${money(costPerPortion)} • Marge: ${fmtPct(marginPct)} • BTW: ${fmtPct(vatPct)}</div>
  `;
}

function money(v){
  if (!isFinite(v)) return "—";
  const symbol = currencySymbol(currency);
  const sep = currency === "EUR" ? "," : ".";
  const thou = currency === "EUR" ? "." : ",";
  const fixed = v.toFixed(2);
  const [a,b] = fixed.split(".");
  const a2 = a.replace(/\B(?=(\d{3})+(?!\d))/g, thou);
  return `${symbol}${a2}${sep}${b}`;
}
function currencySymbol(c){
  if (c==="EUR") return "€";
  if (c==="USD") return "$";
  if (c==="COP") return "$";
  return "";
}
function fmtNum(v){ return isFinite(v) ? new Intl.NumberFormat().format(v) : "—"; }
function fmtPct(v){ return isFinite(v) ? `${(v).toFixed(1)}%` : "—"; }
function roundTo(val, step){
  if (!isFinite(val) || !isFinite(step) || step<=0) return val;
  return Math.round(val/step)*step;
}

function saveLocal(){
  const payload = {
    recipe: $("#recipeName").value,
    batchPortions: $("#batchPortions").value,
    eventQty: $("#eventQty").value,
    overheadFixed: $("#overheadFixed").value,
    overheadPct: $("#overheadPct").value,
    shrinkPct: $("#shrinkPct").value,
    marginPct: $("#marginPct").value,
    vatPct: $("#vatPct").value,
    discountPct: $("#discountPct").value,
    rounding: $("#rounding").value,
    currency,
    ingredients
  };
  localStorage.setItem(KEYS.data, JSON.stringify(payload));
  alert("Opgeslagen in deze browser.");
}

function loadLocal(){
  const raw = localStorage.getItem(KEYS.data);
  if (!raw){ alert("Geen opgeslagen data gevonden."); return; }
  try{
    const d = JSON.parse(raw);
    $("#recipeName").value = d.recipe || "";
    $("#batchPortions").value = d.batchPortions || 1;
    $("#eventQty").value = d.eventQty || 1;
    $("#overheadFixed").value = d.overheadFixed || 0;
    $("#overheadPct").value = d.overheadPct || 0;
    $("#shrinkPct").value = d.shrinkPct || 0;
    $("#marginPct").value = d.marginPct || 0;
    $("#vatPct").value = d.vatPct || 0;
    $("#discountPct").value = d.discountPct || 0;
    $("#rounding").value = d.rounding || "0.10";
    currency = d.currency || "EUR"; $("#currency").value = currency;
    ingredients = d.ingredients || [];
    renderIng(); calc();
  }catch(e){ alert("Kon data niet laden."); }
}

function escapeHtml(s){ return (s||"").replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])); }
