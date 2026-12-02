// REAL MOTORS starter. Set these values from Supabase > Project Settings > API.
// Use the publishable/anon key only. NEVER put a service_role/secret key in this file.
const SUPABASE_URL = "https://yzmhqecwtwgilbujfpho.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_N74CM23t1Mtcbh9mOTkVmQ_dwfJkdBk";

const configured = SUPABASE_URL.startsWith("https://") && !SUPABASE_URL.includes("PASTE_") && !SUPABASE_ANON_KEY.includes("PASTE_");
const client = configured ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;
const $ = (id) => document.getElementById(id);
let products = [];
let editingProductId = null;

function notify(message, error=false) {
  const el = $("notice");
  el.textContent = message;
  el.classList.remove("hidden", "error");
  if (error) el.classList.add("error");
  window.setTimeout(() => el.classList.add("hidden"), 5500);
}
function money(value) {
  return new Intl.NumberFormat("en-LK", {style:"currency",currency:"LKR",maximumFractionDigits:2}).format(Number(value||0));
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function showApp() {
  $("loginView").classList.add("hidden");
  $("appView").classList.remove("hidden");
  $("connectionLabel").textContent = configured ? "configured" : "needs setup";
}
function showLogin() {
  $("appView").classList.add("hidden");
  $("loginView").classList.remove("hidden");
}
async function loadData() {
  if (!client) {
    $("loginMessage").textContent = "First configure the Supabase URL and publishable/anon key in app.js. Do not use a secret key.";
    $("connectionLabel").textContent = "needs setup";
    return;
  }
  const {data:{session}, error:sessionError} = await client.auth.getSession();
  if (sessionError) return notify(sessionError.message, true);
  if (!session) return showLogin();
  showApp();
  // Supabase projects commonly cap each response at 1,000 rows.
  // Fetch all active products in pages so dashboard totals and search include the full inventory.
  const pageSize = 1000;
  const allProducts = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await client
      .from("products")
      .select("*")
      .eq("is_archived", false)
      .order("name")
      .order("id")
      .range(from, from + pageSize - 1);
    if (error) {
      notify("Could not load products: " + error.message, true);
      return;
    }
    allProducts.push(...(data || []));
    if (!data || data.length < pageSize) break;
  }
  products = allProducts;
  renderProducts();
  renderDashboard();
  if (typeof fillProductSelects === "function") fillProductSelects();
  if (typeof loadPurchaseInvoices === "function") loadPurchaseInvoices();
  if (typeof loadSalesInvoices === "function") loadSalesInvoices();
  if (typeof loadSalesReturns === "function") loadSalesReturns();
  if (typeof refreshInvoiceNumbers === "function") refreshInvoiceNumbers();
}
function renderProducts() {
  const q = ($("productSearch").value || "").toLowerCase().trim();
  const filtered = products.filter(p => [p.name,p.sku,p.motorcycle_brand,p.motorcycle_model,p.category].some(v => String(v||"").toLowerCase().includes(q)));
  $("productRows").innerHTML = filtered.length ? filtered.map(p => `<tr>
    <td><strong>${escapeHtml(p.name)}</strong></td>
    <td>${escapeHtml(p.sku)}</td><td>${escapeHtml(p.motorcycle_brand||"—")}</td>
    <td>${escapeHtml(p.motorcycle_model||"—")}</td><td>${money(p.purchase_price)}</td><td>${money(p.selling_price)}</td><td>${Number(p.stock_quantity)}</td>
    <td class="row-actions"><button class="outline edit-product" data-id="${escapeHtml(p.id)}">Edit</button> <button class="outline product-history" data-id="${escapeHtml(p.id)}">History</button> <button class="outline adjust-stock" data-id="${escapeHtml(p.id)}">Adjust stock</button> <button class="danger-btn delete-product" data-id="${escapeHtml(p.id)}">Delete</button></td></tr>`).join("") : '<tr><td colspan="8" class="empty">No matching products found.</td></tr>';
  $("lowStockRows").innerHTML = products.filter(p => Number(p.stock_quantity) <= Number(p.low_stock_threshold)).length
    ? products.filter(p => Number(p.stock_quantity) <= Number(p.low_stock_threshold)).map(p => `<tr><td>${escapeHtml(p.name)}</td><td>${escapeHtml(p.sku)}</td><td>${Number(p.stock_quantity)}</td><td>${Number(p.low_stock_threshold)}</td><td><span class="pill">${Number(p.stock_quantity)===0?"OUT OF STOCK":"LOW STOCK"}</span></td></tr>`).join("")
    : '<tr><td colspan="5" class="empty">No low-stock items.</td></tr>';
}
function renderDashboard() {
  $("totalProducts").textContent = products.length;
  $("totalUnits").textContent = products.reduce((sum,p)=>sum+Number(p.stock_quantity||0),0);
  $("lowStock").textContent = products.filter(p=>Number(p.stock_quantity)<=Number(p.low_stock_threshold)).length;
  $("todaySales").textContent = "LKR —";
}
function switchPage(name) {
  ["dashboard","products","purchases","sales","returns","history","customers","suppliers"].forEach(p => { const el=$(p+"Page"); if(el) el.classList.toggle("hidden", p!==name); });
  document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.page===name));
  $("pageTitle").textContent = ({dashboard:"Dashboard",products:"Products & Stock",purchases:"Purchase Invoices",sales:"Sales Invoice",returns:"Sales Returns",history:"Product History",customers:"Customers",suppliers:"Suppliers"})[name];
}
document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>switchPage(b.dataset.page)));
document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>switchPage(b.dataset.goto)));
function openAddProductForm() {
  editingProductId = null;
  $("productForm").reset();
  $("productFormTitle").textContent = "Add a product";
  $("productFormHint").textContent = "Enter accurate stock and pricing details.";
  $("saveProductBtn").textContent = "Save product";
  $("stockFieldLabel").classList.remove("hidden");
  const stockInput = $("productForm").elements.stock_quantity;
  stockInput.disabled = false;
  stockInput.required = true;
  $("productForm").classList.remove("hidden");
  document.body.classList.add("product-modal-open");
}
function openEditProductForm(product) {
  editingProductId = product.id;
  const form = $("productForm");
  form.elements.name.value = product.name || "";
  form.elements.sku.value = product.sku || "";
  form.elements.category.value = product.category || "";
  form.elements.motorcycle_brand.value = product.motorcycle_brand || "";
  form.elements.motorcycle_model.value = product.motorcycle_model || "";
  form.elements.part_type.value = product.part_type || "genuine";
  form.elements.purchase_price.value = product.purchase_price ?? 0;
  form.elements.selling_price.value = product.selling_price ?? 0;
  form.elements.low_stock_threshold.value = product.low_stock_threshold ?? 3;
  $("productFormTitle").textContent = "Edit product";
  $("productFormHint").textContent = "Update product details. Use Adjust stock to change quantity so stock history stays accurate.";
  $("saveProductBtn").textContent = "Save changes";
  $("stockFieldLabel").classList.add("hidden");
  // Stock is adjusted only through Adjust stock, so exclude the hidden field from browser validation.
  form.elements.stock_quantity.required = false;
  form.elements.stock_quantity.disabled = true;
  form.classList.remove("hidden");
  document.body.classList.add("product-modal-open");
}
$("quickAdd").addEventListener("click",()=>{switchPage("products");openAddProductForm();});
$("showAddProduct").addEventListener("click",openAddProductForm);
$("closeProductForm").addEventListener("click",()=>{$("productForm").classList.add("hidden");document.body.classList.remove("product-modal-open");editingProductId=null;});
$("productSearch").addEventListener("input",renderProducts);
$("loginForm").addEventListener("submit",async e=>{
  e.preventDefault();
  if(!client){$("loginMessage").textContent="Supabase is not configured yet. Follow README.md first.";return;}
  const {error}=await client.auth.signInWithPassword({email:$("email").value,password:$("password").value});
  if(error){$("loginMessage").textContent=error.message;return;}
  $("loginMessage").textContent="Signed in.";
  await loadData();
});
$("logoutBtn").addEventListener("click",async()=>{if(client) await client.auth.signOut();showLogin();});
$("productForm").addEventListener("submit",async e=>{
  e.preventDefault();
  if(!client)return notify("Configure Supabase first.",true);
  const f=new FormData(e.currentTarget);
  const record={
    name:String(f.get("name")||"").trim(),
    sku:String(f.get("sku")||"").trim(),
    category:String(f.get("category")||"").trim()||null,
    motorcycle_brand:String(f.get("motorcycle_brand")||"").trim()||null,
    motorcycle_model:String(f.get("motorcycle_model")||"").trim()||null,
    part_type:f.get("part_type"),
    purchase_price:Number(f.get("purchase_price")),
    selling_price:Number(f.get("selling_price")),
    low_stock_threshold:Number(f.get("low_stock_threshold")||3)
  };
  if(!record.name || !record.sku || !Number.isFinite(record.purchase_price) || !Number.isFinite(record.selling_price) || record.purchase_price<0 || record.selling_price<0) {
    return notify("Check the required fields and prices.",true);
  }
  let result;
  if(editingProductId) {
    result = await client.from("products").update({...record,updated_at:new Date().toISOString()}).eq("id",editingProductId);
  } else {
    record.stock_quantity = Number(f.get("stock_quantity"));
    if(!Number.isInteger(record.stock_quantity) || record.stock_quantity<0) return notify("Opening stock must be a whole number of 0 or more.",true);
    result = await client.from("products").insert(record);
  }
  if(result.error)return notify((editingProductId?"Product not updated: ":"Product not saved: ")+result.error.message,true);
  $("productForm").reset();
  $("productForm").classList.add("hidden");
  document.body.classList.remove("product-modal-open");
  editingProductId=null;
  notify("Product details saved successfully.");
  await loadData();
});
$("productRows").addEventListener("click",async e=>{
  const editBtn=e.target.closest(".edit-product");
  const deleteBtn=e.target.closest(".delete-product");
  const stockBtn=e.target.closest(".adjust-stock");
  const historyBtn=e.target.closest(".product-history");
  const p = (editBtn || deleteBtn || stockBtn || historyBtn) ? products.find(x=>x.id===(editBtn||deleteBtn||stockBtn||historyBtn).dataset.id) : null;
  if(!p)return;
  if(editBtn) { openEditProductForm(p); return; }
  if(historyBtn) { switchPage("history"); $("historyProduct").value=p.id; loadProductHistory(p.id); return; }
  if(deleteBtn) {
    const confirmed = confirm(`Archive "${p.name}" (Part Number: ${p.sku})? It will be hidden from active stock, but the database record is retained for history. This action can only be reversed by restoring is_archived in Supabase.`);
    if(!confirmed)return;
    const {error} = await client.from("products").update({is_archived:true,updated_at:new Date().toISOString()}).eq("id",p.id);
    if(error)return notify("Product could not be archived: "+error.message,true);
    notify("Product archived and removed from the active list.");
    await loadData();
    return;
  }
  if(!stockBtn)return;
  const raw=prompt(`Adjust stock for ${p.name}. Enter the CHANGE in quantity (e.g. 5 or -2):`);if(raw===null)return;
  const delta=Number(raw);if(!Number.isInteger(delta)||delta===0)return notify("Enter a non-zero whole number.",true);
  const reason=prompt("Reason (e.g. new delivery, correction):");if(reason===null)return;
  const {data,error}=await client.rpc("adjust_stock",{p_product_id:p.id,p_delta:delta,p_reason:reason});
  if(error)return notify("Stock was not changed: "+error.message,true);
  notify("Stock adjustment saved.");await loadData();
});
$("exportBtn").addEventListener("click",()=>{
  const cols=["name","sku","category","motorcycle_brand","motorcycle_model","part_type","purchase_price","selling_price","stock_quantity","low_stock_threshold"];
  const quote=v=>`"${String(v??"").replace(/"/g,'""')}"`;
  const csv=[cols.join(","),...products.map(p=>cols.map(c=>quote(p[c])).join(","))].join("\r\n");
  const url=URL.createObjectURL(new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"}));
  const a=document.createElement("a");a.href=url;a.download="real-motors-stock.csv";a.click();URL.revokeObjectURL(url);
});
if(client){client.auth.onAuthStateChange(()=>{});loadData();}else{$("connectionLabel").textContent="needs setup";}


// Automatic sequential invoice numbers. Existing invoice records are read first; no data is reset.
async function nextInvoiceNumber(kind){
  if(!client)return kind==="purchase"?"PUR-0001":"SAL-0001";
  const table=kind==="purchase"?"purchase_invoices":"sales", prefix=kind==="purchase"?"PUR-":"SAL-";
  const {data,error}=await client.from(table).select("invoice_number").order("created_at",{ascending:false}).limit(1000);
  if(error)throw error; let max=0; for(const row of data||[]){const m=String(row.invoice_number||"").match(/(\d+)$/);if(m)max=Math.max(max,Number(m[1]));}
  return prefix+String(max+1).padStart(4,"0");
}
async function refreshInvoiceNumbers(){try{if($("purchaseInvoiceNo")&&!$("purchaseInvoiceNo").dataset.userEdited)$("purchaseInvoiceNo").value=await nextInvoiceNumber("purchase");if($("salesInvoiceNo")&&!$("salesInvoiceNo").dataset.userEdited)$("salesInvoiceNo").value=await nextInvoiceNumber("sales");}catch(e){console.warn("Could not generate invoice numbers",e);}}
["purchaseInvoiceNo","salesInvoiceNo"].forEach(id=>$(id)?.addEventListener("input",e=>{e.currentTarget.dataset.userEdited="1";}));

// Invoice workflows. Database writes are performed by atomic, owner-only RPC functions.
let purchaseItems = [];
let salesItems = [];
const today = new Date().toISOString().slice(0,10);
if ($("purchaseDate")) $("purchaseDate").value = today;
function productOptionLabel(p) { return `${p.name} — ${p.sku} (stock ${p.stock_quantity})`; }
function fillProductSelects() {
  const configs=[['purchaseProduct','purchaseProductSearch',false],['salesProduct','salesProductSearch',false],['historyProduct','historySearch',true]];
  configs.forEach(([id,searchId,isHistory])=>{
    const el=$(id); if(!el)return;
    const old=el.value, q=($(searchId)?.value||'').trim().toLowerCase();
    const matches=!q?products:products.filter(p=>[p.name,p.sku,p.motorcycle_brand,p.motorcycle_model,p.category].some(v=>String(v||'').toLowerCase().includes(q)));
    const opts=matches.map(p=>`<option value="${escapeHtml(p.id)}">${escapeHtml(productOptionLabel(p))}</option>`).join('');
    el.innerHTML=(isHistory?'<option value="">Choose a product…</option>':'')+opts;
    if(old && [...el.options].some(o=>o.value===old))el.value=old;
  });
  syncPurchaseCost(); syncSalesPrice();
}

function syncPurchaseCost(){const p=products.find(x=>x.id===$("purchaseProduct")?.value);if(p)$("purchaseCost").value=Number(p.purchase_price||0).toFixed(2);}
function syncSalesPrice(){const p=products.find(x=>x.id===$("salesProduct")?.value);if(p)$("salesPrice").value=Number(p.selling_price||0).toFixed(2);}
function renderInvoiceItems(kind) {
  const items=kind==="purchase"?purchaseItems:salesItems;
  const body=$(kind==="purchase"?"purchaseItemRows":"salesItemRows");
  const colCount=6;
  body.innerHTML=items.length?items.map((it,i)=>`<tr><td>${escapeHtml(it.name)}</td><td>${escapeHtml(it.sku)}</td><td>${it.quantity}</td><td>${money(kind==="purchase"?it.unit_cost:it.unit_price)}</td><td>${money(it.quantity*(kind==="purchase"?it.unit_cost:it.unit_price))}</td><td><button type="button" class="danger-btn remove-invoice-item" data-kind="${kind}" data-index="${i}">Remove</button></td></tr>`).join(""):`<tr><td colspan="${colCount}" class="empty">Add products to this invoice.</td></tr>`;
  const total=items.reduce((s,it)=>s+it.quantity*(kind==="purchase"?it.unit_cost:it.unit_price),0);
  if(kind==="purchase") $("purchaseTotal").textContent=money(total);
  else {
    $("salesSubtotal").textContent=money(total);
    $("salesTotal").textContent=money(Math.max(0,total-Number($("salesDiscount").value||0)));
  }
}
$("purchaseProduct")?.addEventListener("change",syncPurchaseCost);
$("salesProduct")?.addEventListener("change",syncSalesPrice);
$("salesDiscount")?.addEventListener("input",()=>renderInvoiceItems("sales"));
$("addPurchaseItem")?.addEventListener("click",()=>{
  const p=products.find(x=>x.id===$("purchaseProduct").value), quantity=Number($("purchaseQty").value), cost=Number($("purchaseCost").value);
  if(!p)return notify("Select a product.",true);
  if(!Number.isInteger(quantity)||quantity<1||!Number.isFinite(cost)||cost<0)return notify("Enter a valid quantity and purchase cost.",true);
  purchaseItems.push({product_id:p.id,name:p.name,sku:p.sku,quantity,unit_cost:cost});
  renderInvoiceItems("purchase");
});
$("addSalesItem")?.addEventListener("click",()=>{
  const p=products.find(x=>x.id===$("salesProduct").value), quantity=Number($("salesQty").value), price=Number($("salesPrice").value);
  if(!p)return notify("Select a product.",true);
  if(!Number.isInteger(quantity)||quantity<1||!Number.isFinite(price)||price<0)return notify("Enter a valid quantity and selling price.",true);
  const existing=salesItems.find(it=>it.product_id===p.id);
  if(existing){existing.quantity+=quantity;existing.unit_price=price;}
  else salesItems.push({product_id:p.id,name:p.name,sku:p.sku,quantity,unit_price:price});
  renderInvoiceItems("sales");
});
document.addEventListener("click",e=>{
  const b=e.target.closest(".remove-invoice-item");if(!b)return;
  const items=b.dataset.kind==="purchase"?purchaseItems:salesItems;items.splice(Number(b.dataset.index),1);renderInvoiceItems(b.dataset.kind);
});
async function findOrCreateContact(table,name) {
  const clean=String(name||"").trim();if(!clean)return null;
  // Invoice forms only collect a name. Reuse an existing exact-name contact instead
  // of creating another duplicate every time an invoice is saved.
  const {data:existing,error:findError}=await client.from(table).select("id,name").ilike("name",clean).order("created_at",{ascending:true}).limit(1);
  if(findError)throw findError;
  if(existing && existing.length) return existing[0].id;
  const {data:created,error:createError}=await client.from(table).insert({name:clean}).select("id").single();
  if(createError)throw createError;return created.id;
}
$("savePurchaseInvoice")?.addEventListener("click",async()=>{
  if(!client)return notify("Supabase is not configured.",true);
  const invoice=$("purchaseInvoiceNo").value.trim(), supplier=$("purchaseSupplier").value.trim();
  if(!invoice||!supplier||!$("purchaseDate").value||!purchaseItems.length)return notify("Enter invoice number, supplier, date, and at least one product.",true);
  const btn=$("savePurchaseInvoice");btn.disabled=true;
  try {
    const supplierId=await findOrCreateContact("suppliers",supplier);
    const {data,error}=await client.rpc("create_purchase_invoice",{
      p_invoice_number:invoice,p_supplier_id:supplierId,p_supplier_name:supplier,
      p_supplier_invoice_number:$("supplierInvoiceNo").value.trim()||null,
      p_invoice_date:$("purchaseDate").value,p_notes:$("purchaseNotes").value.trim()||null,
      p_items:purchaseItems.map(it=>({product_id:it.product_id,quantity:it.quantity,unit_cost:it.unit_cost}))
    });
    if(error)throw error;
    notify(`Purchase invoice ${invoice} saved. Stock increased successfully.`);
    purchaseItems=[];$("purchaseInvoiceNo").dataset.userEdited="";$("purchaseInvoiceNo").value="";$("supplierInvoiceNo").value="";$("purchaseNotes").value="";$("purchaseSupplier").value="";
    renderInvoiceItems("purchase");await loadData();await loadPurchaseInvoices();await refreshInvoiceNumbers();
  } catch(err){notify("Purchase invoice not saved: "+err.message,true);}
  finally{btn.disabled=false;}
});
function syncSalesPaymentFields(){
  const method=$("salesPayment")?.value, field=$("salesPaidNow"); if(!field)return;
  field.disabled=method!=="partial";
  if(method==="cash")field.value="";
  if(method==="credit")field.value="0";
  const summary=$("salesPaymentSummary");
  if(summary){
    const total=Math.max(0,salesItems.reduce((sum,it)=>sum+it.quantity*it.unit_price,0)-Number($("salesDiscount")?.value||0));
    summary.textContent=method==="cash"?`Cash: ${money(total)} paid in full.`:method==="credit"?`Credit balance: ${money(total)}. Payment can be recorded later in Customer account.`:`Enter the amount paid now. Remaining credit: ${money(Math.max(0,total-Number(field.value||0)))}.`;
  }
}
$("salesPayment")?.addEventListener("change",syncSalesPaymentFields);
$("salesPaidNow")?.addEventListener("input",syncSalesPaymentFields);
$("salesDiscount")?.addEventListener("input",()=>{renderInvoiceItems("sales");syncSalesPaymentFields();});
syncSalesPaymentFields();
$("saveSalesInvoice")?.addEventListener("click",async()=>{
  if(!client)return notify("Supabase is not configured.",true);
  const invoice=$("salesInvoiceNo").value.trim(), discount=Number($("salesDiscount").value||0), method=$("salesPayment").value;
  if(!invoice||!salesItems.length)return notify("Enter invoice number and add at least one product.",true);
  const subtotal=salesItems.reduce((sum,it)=>sum+it.quantity*it.unit_price,0), total=Math.max(0,subtotal-discount);
  let paidNow=method==="cash"?total:method==="credit"?0:Number($("salesPaidNow").value||0);
  if(method==="partial"&&(!Number.isFinite(paidNow)||paidNow<=0||paidNow>=total))return notify("For partial payment, enter an amount greater than zero and less than the invoice total.",true);
  if(method==="cash")paidNow=total;
  if(method==="credit")paidNow=0;
  const btn=$("saveSalesInvoice");btn.disabled=true;
  try {
    const customerName=$("salesCustomer").value.trim();
    const customerId=customerName?await findOrCreateContact("customers",customerName):null;
      const {data,error}=await client.rpc("create_sales_invoice",{
      p_invoice_number:invoice,p_customer_id:customerId,p_discount:discount,p_payment_method:method,
      p_items:salesItems.map(it=>({product_id:it.product_id,quantity:it.quantity,unit_price:it.unit_price}))
    });
    if(error)throw error;
    let ledgerWarning="";
    if(customerId){
      const actualTotal=Number(data?.total??total);
      if(actualTotal>0){
        const {error:ledgerError}=await client.from("account_transactions").insert({party_type:"customer",customer_id:customerId,transaction_date:new Date().toISOString().slice(0,10),transaction_type:"sale",reference:invoice,description:`Sales invoice ${invoice}`,debit:actualTotal,credit:0});
        if(ledgerError)ledgerWarning=` Invoice saved, but customer debit ledger failed: ${ledgerError.message}`;
        else if(paidNow>0){const {error:payError}=await client.from("account_transactions").insert({party_type:"customer",customer_id:customerId,transaction_date:new Date().toISOString().slice(0,10),transaction_type:"payment_received",reference:invoice,description:`Payment received for invoice ${invoice}`,debit:0,credit:paidNow});if(payError)ledgerWarning=` Invoice saved, but payment ledger failed: ${payError.message}`;}
      }
    }
    notify(`Sales invoice ${invoice} saved. Total ${money(data?.total??total)}. Paid ${money(paidNow)}. Balance ${money(total-paidNow)}. Stock deducted.${ledgerWarning}`,!!ledgerWarning);
    salesItems=[];$("salesInvoiceNo").dataset.userEdited="";$("salesInvoiceNo").value="";$("salesCustomer").value="";$("salesDiscount").value="0";$("salesPaidNow").value="0";syncSalesPaymentFields();
    renderInvoiceItems("sales");await loadData();await loadSalesInvoices();await refreshInvoiceNumbers();if(customerId)await loadContacts("customer");
  } catch(err){notify("Sales invoice not saved: "+err.message,true);}
  finally{btn.disabled=false;}
});

let selectedReturnSale=null, selectedReturnItems=[];
function renderReturnItems(){const body=$("returnItemRows");if(!body)return;body.innerHTML=selectedReturnItems.length?selectedReturnItems.map((it,i)=>`<tr><td>${escapeHtml(it.product_name_snapshot)}</td><td>${escapeHtml(it.sku_snapshot)}</td><td>${it.quantity}</td><td>${it.already_returned}</td><td><input class="return-qty" data-index="${i}" type="number" min="0" max="${Math.max(0,it.quantity-it.already_returned)}" step="1" value="${it.return_qty}" style="max-width:100px" ${it.quantity<=it.already_returned?'disabled':''}></td><td>${money(it.unit_price)}</td></tr>`).join(""):'<tr><td colspan="6" class="empty">No returnable items.</td></tr>';$("returnTotal").textContent=money(selectedReturnItems.reduce((s,it)=>s+Number(it.return_qty||0)*Number(it.unit_price||0),0));$("saveSalesReturn").disabled=!selectedReturnSale||!selectedReturnItems.some(it=>Number(it.return_qty)>0)||!String($("returnReason").value||"").trim();}
$("returnItemRows")?.addEventListener("input",e=>{const el=e.target.closest(".return-qty");if(!el)return;const it=selectedReturnItems[Number(el.dataset.index)];if(!it)return;const max=Math.max(0,it.quantity-it.already_returned);it.return_qty=Math.max(0,Math.min(max,Math.floor(Number(el.value)||0)));if(Number(el.value)!==it.return_qty)el.value=String(it.return_qty);renderReturnItems();});
$("returnReason")?.addEventListener("input",renderReturnItems);
$("findReturnInvoice")?.addEventListener("click",async()=>{if(!client)return notify("Supabase is not configured.",true);const invoice=$("returnInvoiceSearch").value.trim();if(!invoice)return notify("Enter the original sales invoice number.",true);const btn=$("findReturnInvoice");btn.disabled=true;try{const {data:sale,error}=await client.from("sales").select("id,invoice_number,created_at,status,total,customers(name)").eq("invoice_number",invoice).maybeSingle();if(error)throw error;if(!sale)return notify("Sales invoice not found.",true);if(sale.status!=="completed")return notify("Only completed sales invoices can be returned.",true);const {data:items,error:itemErr}=await client.from("sale_items").select("id,product_id,product_name_snapshot,sku_snapshot,quantity,unit_price").eq("sale_id",sale.id).order("id");if(itemErr)throw itemErr;const {data:returns,error:returnErr}=await client.from("sales_returns").select("id").eq("sale_id",sale.id);if(returnErr)throw new Error("Sales return setup missing. Run supabase/sales_returns_setup.sql first.");const ids=(returns||[]).map(r=>r.id);let returned={};if(ids.length){const {data:lines,error:lineErr}=await client.from("sales_return_items").select("sale_item_id,quantity").in("sales_return_id",ids);if(lineErr)throw lineErr;(lines||[]).forEach(x=>returned[x.sale_item_id]=(returned[x.sale_item_id]||0)+Number(x.quantity||0));}selectedReturnSale=sale;selectedReturnItems=(items||[]).map(it=>({...it,already_returned:returned[it.id]||0,return_qty:0}));$("returnInvoiceInfo").textContent=`Invoice ${sale.invoice_number} · ${new Date(sale.created_at).toLocaleDateString()} · Customer: ${sale.customers?.name||"Walk-in"} · Total ${money(sale.total)}`;renderReturnItems();}catch(err){notify("Could not load invoice for return: "+err.message,true);}finally{btn.disabled=false;}});
$("saveSalesReturn")?.addEventListener("click",async()=>{if(!client||!selectedReturnSale)return notify("Find a valid sales invoice first.",true);const reason=$("returnReason").value.trim(),items=selectedReturnItems.filter(it=>Number(it.return_qty)>0).map(it=>({sale_item_id:it.id,quantity:Number(it.return_qty)}));if(!reason||!items.length)return notify("Enter a reason and at least one return quantity.",true);const btn=$("saveSalesReturn");btn.disabled=true;try{const {data,error}=await client.rpc("create_sales_return",{p_sale_id:selectedReturnSale.id,p_return_date:$("returnDate").value||new Date().toISOString().slice(0,10),p_reason:reason,p_items:items});if(error)throw error;notify(`Sales return ${data?.return_number||""} saved. Returned stock restored.`);selectedReturnSale=null;selectedReturnItems=[];$("returnInvoiceSearch").value="";$("returnReason").value="";$("returnInvoiceInfo").textContent="Search an invoice to begin a return.";renderReturnItems();await loadData();await loadSalesReturns();}catch(err){notify("Sales return not saved: "+err.message,true);btn.disabled=false;renderReturnItems();}});
async function loadSalesReturns(){if(!client||!$("salesReturnRows"))return;const body=$("salesReturnRows");const {data,error}=await client.from("sales_returns").select("return_number,return_date,reason,total,sales(invoice_number)").order("created_at",{ascending:false}).limit(50);if(error){body.innerHTML='<tr><td colspan="5" class="empty">Run supabase/sales_returns_setup.sql in Supabase SQL Editor to enable this page.</td></tr>';return;}body.innerHTML=data?.length?data.map(r=>`<tr><td>${escapeHtml(r.return_number)}</td><td>${escapeHtml(r.return_date)}</td><td>${escapeHtml(r.sales?.invoice_number||"—")}</td><td>${escapeHtml(r.reason)}</td><td>${money(r.total)}</td></tr>`).join(""):'<tr><td colspan="5" class="empty">No sales returns recorded.</td></tr>';}
$("refreshSalesReturns")?.addEventListener("click",loadSalesReturns);if($("returnDate"))$("returnDate").value=new Date().toISOString().slice(0,10);

async function loadPurchaseInvoices(){
  if(!client)return;
  const body=$("purchaseInvoiceRows");if(!body)return;
  const {data,error}=await client.from("purchase_invoices").select("*").order("created_at",{ascending:false}).limit(100);
  if(error){body.innerHTML=`<tr><td colspan="5" class="empty">${escapeHtml(error.message)}</td></tr>`;return;}
  const q=($("purchaseInvoiceSearch")?.value||"").trim().toLowerCase();const rows=(data||[]).filter(x=>[x.invoice_number,x.invoice_date,x.supplier_name_snapshot,x.supplier_invoice_number].some(v=>String(v||"").toLowerCase().includes(q)));body.innerHTML=rows.length?rows.map(x=>`<tr><td>${escapeHtml(x.invoice_number)}</td><td>${escapeHtml(x.invoice_date)}</td><td>${escapeHtml(x.supplier_name_snapshot)}</td><td>${escapeHtml(x.supplier_invoice_number||"—")}</td><td>${money(x.subtotal)}</td><td><button class="outline" data-open-purchase="${escapeHtml(x.id)}">Open / Print</button> <button class="outline" data-edit-purchase="${escapeHtml(x.id)}">Edit</button></td></tr>`).join(""):'<tr><td colspan="6" class="empty">No purchase invoices yet.</td></tr>';
}

// Invoice viewing and printing: read-only; printing never changes stock or invoice records.
function getInvoicePaper(){return localStorage.getItem("rm-invoice-paper-size")||"a4";}
function formatInvoiceDate(v){if(!v)return "—";return String(v).slice(0,10);}
function printInvoiceHtml({kind,invoice,party,partyPhone,partyAddress,date,items,total,subtotal,discount,paid,balance,payment,notes,reference}){
 const paper=getInvoicePaper();
 const lineRows=(items||[]).map(it=>`<tr><td>${escapeHtml(it.name||it.product_name_snapshot||"Item")}</td><td>${escapeHtml(it.sku||it.sku_snapshot||"—")}</td><td class="num">${Number(it.quantity||0)}</td><td class="num">${money(it.price||it.unit_price||it.unit_cost||0)}</td><td class="num">${money(it.line_total??(Number(it.quantity||0)*Number(it.price||it.unit_price||it.unit_cost||0)))}</td></tr>`).join("");
 const isSale=kind==="sales";
 return `<article class="printed-invoice paper-${paper}"><header class="print-brand"><div class="print-logo"><img src="real-motors-logo.png" alt="REAL MOTORS logo"></div><div><h1>REAL MOTORS</h1><p>MOTORCYCLE SPARE PARTS</p><p class="print-muted">Sri Lanka · LKR</p></div><div class="print-invoice-heading"><h2>${isSale?"SALES INVOICE":"PURCHASE INVOICE"}</h2><strong>${escapeHtml(invoice||"—")}</strong><p>Date: ${escapeHtml(formatInvoiceDate(date))}</p></div></header><hr><section class="print-party"><div><h3>${isSale?"BILL TO":"SUPPLIER"}</h3><strong>${escapeHtml(party||"Walk-in customer")}</strong><p>${escapeHtml(partyPhone||"")}</p><p>${escapeHtml(partyAddress||"")}</p></div><div><h3>INVOICE DETAILS</h3><p>Invoice No: ${escapeHtml(invoice||"—")}</p>${reference?`<p>${isSale?"Payment reference":"Supplier invoice no."}: ${escapeHtml(reference)}</p>`:""}<p>Payment: ${escapeHtml(payment||"—")}</p></div></section><table class="print-items"><thead><tr><th>Product</th><th>Part No.</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Total</th></tr></thead><tbody>${lineRows||'<tr><td colspan="5">No item details available.</td></tr>'}</tbody></table><section class="print-totals"><div><span>Subtotal</span><strong>${money(subtotal??total)}</strong></div>${isSale?`<div><span>Discount</span><strong>${money(discount||0)}</strong></div>`:""}<div class="grand"><span>Grand total</span><strong>${money(total)}</strong></div>${isSale?`<div><span>Paid</span><strong>${money(paid||0)}</strong></div><div><span>Balance due</span><strong>${money(balance||0)}</strong></div>`:""}</section>${notes?`<section class="print-notes"><strong>Notes</strong><p>${escapeHtml(notes)}</p></section>`:""}<footer class="print-footer"><p>Thank you for choosing REAL MOTORS.</p><p>Goods sold subject to shop terms. Please keep this invoice for your records.</p><div class="signature-row"><span>Customer / Supplier signature</span><span>Authorized signature</span></div></footer></article>`;
}
async function openInvoiceForPrint(kind,id){
 if(!client)return notify("Supabase is not connected.",true);
 let html="";
 try{
  if(kind==="sales"){
   const [{data:inv,error},{data:items,error:itemError}]=await Promise.all([client.from("sales").select("*, customers(name,phone,address)").eq("id",id).single(),client.from("sale_items").select("*").eq("sale_id",id).order("id")]);
   if(error)throw error;if(itemError)throw itemError;
   const total=Number(inv.total||0),paidRows=await client.from("account_transactions").select("credit").eq("party_type","customer").eq("reference",inv.invoice_number);const paid=paidRows.data?.reduce((a,x)=>a+Number(x.credit||0),0)??(inv.payment_method==="cash"?total:0);
   html=printInvoiceHtml({kind,invoice:inv.invoice_number,party:inv.customers?.name||"Walk-in customer",partyPhone:inv.customers?.phone,partyAddress:inv.customers?.address,date:inv.created_at,items:(items||[]).map(x=>({...x,name:x.product_name_snapshot,sku:x.sku_snapshot,price:x.unit_price,line_total:x.line_total})),subtotal:inv.subtotal,total,discount:inv.discount,paid,balance:Math.max(0,total-paid),payment:inv.payment_method,notes:inv.notes});
  }else{
   const [{data:inv,error},{data:items,error:itemError}]=await Promise.all([client.from("purchase_invoices").select("*").eq("id",id).single(),client.from("purchase_items").select("*").eq("purchase_invoice_id",id).order("id")]);
   if(error)throw error;if(itemError)throw itemError;
   html=printInvoiceHtml({kind,invoice:inv.invoice_number,party:inv.supplier_name_snapshot, date:inv.invoice_date,reference:inv.supplier_invoice_number,items:(items||[]).map(x=>({...x,name:x.product_name_snapshot,sku:x.sku_snapshot,price:x.unit_cost,line_total:x.line_total})),subtotal:inv.subtotal,total:inv.subtotal,payment:"Purchase",notes:inv.notes});
  }
  $("invoicePrintArea").innerHTML=html;$("invoiceViewTitle").textContent=(kind==="sales"?"Sales":"Purchase")+" Invoice · "+($("invoicePrintArea").querySelector(".printed-invoice strong")?.textContent||"");$("invoiceViewModal").classList.remove("hidden");
 }catch(err){notify("Could not open invoice: "+(err.message||err),true);}
}
$("purchaseInvoiceRows")?.addEventListener("click",e=>{const b=e.target.closest("[data-open-purchase]");if(b)openInvoiceForPrint("purchase",b.dataset.openPurchase);});
$("salesInvoiceRows")?.addEventListener("click",e=>{const b=e.target.closest("[data-open-sales]");if(b)openInvoiceForPrint("sales",b.dataset.openSales);});
$("printInvoiceBtn")?.addEventListener("click",()=>window.print());
$("invoicePaperSize")?.addEventListener("change",e=>{localStorage.setItem("rm-invoice-paper-size",e.target.value);$("printSettingsMessage").textContent="Print layout saved on this browser.";});
document.addEventListener("DOMContentLoaded",()=>{const s=$("invoicePaperSize");if(s)s.value=getInvoicePaper();});

$("refreshPurchases")?.addEventListener("click",loadPurchaseInvoices);
$("purchaseInvoiceSearch")?.addEventListener("input",loadPurchaseInvoices);
$("purchaseInvoiceRows")?.addEventListener("click",async e=>{const b=e.target.closest("[data-edit-purchase]");if(!b)return;const {data:row,error}=await client.from("purchase_invoices").select("*").eq("id",b.dataset.editPurchase).single();if(error)return notify("Could not load invoice: "+error.message,true);const invoice=prompt("Internal invoice number:",row.invoice_number);if(invoice===null)return;const date=prompt("Invoice date (YYYY-MM-DD):",row.invoice_date||"");if(date===null)return;const supplierNo=prompt("Supplier invoice number:",row.supplier_invoice_number||"");if(supplierNo===null)return;const notes=prompt("Notes:",row.notes||"");if(notes===null)return;const {error:saveError}=await client.from("purchase_invoices").update({invoice_number:invoice.trim(),invoice_date:date.trim(),supplier_invoice_number:supplierNo.trim()||null,notes:notes.trim()||null}).eq("id",row.id);if(saveError)return notify("Invoice edit failed: "+saveError.message,true);notify("Purchase invoice details updated. Product quantities and stock were not changed.");await loadPurchaseInvoices();});
async function loadSalesInvoices(){if(!client||!$("salesInvoiceRows"))return;const body=$("salesInvoiceRows"),{data,error}=await client.from("sales").select("*, customers(name)").order("created_at",{ascending:false}).limit(1000);if(error){body.innerHTML=`<tr><td colspan="7" class="empty">${escapeHtml(error.message)}</td></tr>`;return;}const q=($("salesInvoiceSearch")?.value||"").trim().toLowerCase();const rows=(data||[]).filter(x=>[x.invoice_number,x.created_at,x.customers?.name,x.payment_method,x.status].some(v=>String(v||"").toLowerCase().includes(q)));body.innerHTML=rows.length?rows.map(x=>`<tr><td>${escapeHtml(x.invoice_number)}</td><td>${escapeHtml((x.created_at||"").slice(0,10))}</td><td>${escapeHtml(x.customers?.name||"Walk-in")}</td><td>${money(x.total)}</td><td>${escapeHtml(x.payment_method||"—")}</td><td>${escapeHtml(x.status||"—")}</td><td><button class="outline" data-open-sales="${escapeHtml(x.id)}">Open / Print</button> <button class="outline" data-edit-sales="${escapeHtml(x.id)}">Edit</button></td></tr>`).join(""):'<tr><td colspan="7" class="empty">No matching sales invoices.</td></tr>'; }
$("refreshSales")?.addEventListener("click",loadSalesInvoices);$("salesInvoiceSearch")?.addEventListener("input",loadSalesInvoices);
$("salesInvoiceRows")?.addEventListener("click",async e=>{const b=e.target.closest("[data-edit-sales]");if(!b)return;const {data:row,error}=await client.from("sales").select("*").eq("id",b.dataset.editSales).single();if(error)return notify("Could not load invoice: "+error.message,true);const invoice=prompt("Invoice number:",row.invoice_number);if(invoice===null)return;const method=prompt("Payment method (cash, credit, partial, card, bank_transfer, other):",row.payment_method||"cash");if(method===null)return;const status=prompt("Status (completed or cancelled):",row.status||"completed");if(status===null)return;const allowedMethods=["cash","credit","partial","card","bank_transfer","other"],allowedStatuses=["completed","cancelled"];if(!invoice.trim()||!allowedMethods.includes(method.trim())||!allowedStatuses.includes(status.trim()))return notify("Invalid invoice number, payment method, or status.",true);const {error:saveError}=await client.from("sales").update({invoice_number:invoice.trim(),payment_method:method.trim(),status:status.trim()}).eq("id",row.id);if(saveError)return notify("Invoice edit failed: "+saveError.message,true);notify("Sales invoice details updated. Product quantities, total, and stock were not changed.");await loadSalesInvoices();});
async function loadProductHistory(productId){
  if(!client||!productId)return;
  const product=products.find(p=>p.id===productId);
  if(product)$("historySearch").value=`${product.name} — ${product.sku}`;
  const [purchases,sales,moves,prices]=await Promise.all([
    client.from("purchase_items").select("*, purchase_invoices(invoice_number,invoice_date,supplier_name_snapshot)").eq("product_id",productId).order("id",{ascending:false}).limit(100),
    client.from("sale_items").select("*, sales(invoice_number,created_at,customers(name))").eq("product_id",productId).order("id",{ascending:false}).limit(100),
    client.from("stock_movements").select("*").eq("product_id",productId).order("created_at",{ascending:false}).limit(100),
    client.from("price_history").select("*").eq("product_id",productId).order("changed_at",{ascending:false}).limit(100)
  ]);
  const fill=(id,rows,empty,render)=>$(id).innerHTML=rows?.length?rows.map(render).join(""):`<tr><td colspan="5" class="empty">${escapeHtml(empty)}</td></tr>`;
  fill("productPurchaseHistory",purchases.data,"No purchases yet.",r=>`<tr><td>${escapeHtml(r.purchase_invoices?.invoice_number||"—")}</td><td>${escapeHtml(r.purchase_invoices?.invoice_date||"—")}</td><td>${escapeHtml(r.purchase_invoices?.supplier_name_snapshot||"—")}</td><td>${r.quantity}</td><td>${money(r.unit_cost)}</td></tr>`);
  fill("productSalesHistory",sales.data,"No sales yet.",r=>`<tr><td>${escapeHtml((r.sales?.created_at||"").slice(0,10)||"—")}</td><td>${escapeHtml(r.sales?.invoice_number||"—")}</td><td>${escapeHtml(r.sales?.customers?.name||"Walk-in")}</td><td>${r.quantity}</td><td>${money(r.unit_price)}</td></tr>`);
  fill("productStockHistory",moves.data,"No stock movements yet.",r=>{const ref=(String(r.reason||"").match(/(?:invoice|return)\s+[A-Z0-9-]+/i)||[])[0]||"—";return `<tr><td>${escapeHtml((r.created_at||"").slice(0,10))}</td><td>${r.quantity_change>0?"+":""}${r.quantity_change}</td><td>${escapeHtml(r.reason||"—")}</td><td>${escapeHtml(r.created_by||"—")}</td><td>${escapeHtml(ref)}</td></tr>`;});
  fill("productPriceHistory",prices.data,"No price changes yet.",r=>`<tr><td>${escapeHtml((r.changed_at||"").slice(0,10))}</td><td>${escapeHtml(r.price_type||"—")}</td><td>${money(r.old_price)}</td><td>${money(r.new_price)}</td><td>${escapeHtml(r.changed_by||"—")}</td></tr>`);
}
$("historyProduct")?.addEventListener("change",()=>loadProductHistory($("historyProduct").value));
function renderHistorySuggestions(){const q=$("historySearch").value.toLowerCase().trim(),box=$("historySuggestions");if(!box)return;const matches=q?products.filter(p=>[p.name,p.sku,p.motorcycle_brand,p.motorcycle_model,p.category].some(v=>String(v||"").toLowerCase().includes(q))).slice(0,12):[];box.innerHTML=matches.map(p=>`<button type="button" class="suggestion-option" data-history-product="${escapeHtml(p.id)}"><strong>${escapeHtml(p.name)}</strong><span>${escapeHtml(p.sku||"")} · Stock ${Number(p.stock_quantity||0)}</span></button>`).join("");box.classList.toggle("hidden",!matches.length);}
$("historySearch")?.addEventListener("input",renderHistorySuggestions);
document.addEventListener("click",e=>{const b=e.target.closest("[data-history-product]");if(!b)return;const id=b.dataset.historyProduct;$("historyProduct").value=id;const p=products.find(x=>x.id===id);if(p){$("historySearch").value=`${p.name} — ${p.sku}`;$("historySuggestions").classList.add("hidden");loadProductHistory(id);}});
const originalLoadData=loadData;


// Customer / supplier directories and account ledger. Requires customer_supplier_accounts_upgrade.sql.
async function loadContacts(kind){
 if(!client)return;
 const table=kind==="customer"?"customers":"suppliers";
 const search=($(kind+"Search")?.value||"").trim().toLowerCase();
 const code=kind==="customer"?"customer_code":"supplier_code";
 const body=$(kind+"Rows"); if(!body)return;
 // Load every contact in pages; don't silently hide the directory if the balance view is unavailable.
 let all=[], pageSize=1000;
 for(let from=0;;from+=pageSize){
   const {data,error}=await client.from(table).select("*").order("name").order("id").range(from,from+pageSize-1);
   if(error){
     body.innerHTML=`<tr><td colspan="${kind==="customer"?9:8}" class="empty">Could not load ${kind}s: ${escapeHtml(error.message)}. Check that customer_supplier_accounts_upgrade.sql was run successfully.</td></tr>`;
     return;
   }
   all.push(...(data||[])); if(!data||data.length<pageSize)break;
 }
 const rows=all.filter(x=>[x[code],x.id,x.name,x.city,x.phone,x.email].some(v=>String(v||"").toLowerCase().includes(search)));
 const view=kind==="customer"?"customer_account_balances":"supplier_account_balances";
 const {data:bal,error:balanceError}=await client.from(view).select("*");
 const balances={}; (bal||[]).forEach(x=>balances[x.id]=x);
 body.innerHTML=rows.length?rows.map(x=>{
   const b=balances[x.id]||{};
   const identifier=x[code]||x.id;
   return `<tr><td>${escapeHtml(identifier)}</td><td>${escapeHtml(x.name)}</td><td>${escapeHtml(x.city||"—")}</td><td>${escapeHtml(x.phone||"—")}</td>${
     kind==="customer"
       ? `<td>${escapeHtml(x.email||"—")}</td><td>${money(b.total_debit||0)}</td><td>${money(b.total_credit||0)}</td><td>${money(b.balance_due||0)}</td>`
       : `<td>${money(b.total_purchases||0)}</td><td>${money(b.total_paid||0)}</td><td>${money(b.balance_payable||0)}</td>`
   }<td><div class="contact-actions"><button type="button" class="primary choose-account" data-kind="${kind}" data-id="${x.id}">View account</button><button type="button" class="danger delete-contact" data-kind="${kind}" data-id="${x.id}" data-name="${escapeHtml(x.name)}">Delete</button></div></td></tr>`;
 }).join(""):`<tr><td colspan="${kind==="customer"?9:8}" class="empty">${search?"No matching contacts.":"No contacts yet. Add one above or save an invoice with a named contact."}</td></tr>`;
 if(balanceError){
   notify(`Contact list loaded, but account balances could not load: ${balanceError.message}. Run the account upgrade SQL.`,true);
 }
 // Make saved contacts selectable while typing names on invoice forms.
 const listId=kind==="customer"?"savedCustomerNames":"savedSupplierNames";
 const datalist=$(listId);
 if(datalist)datalist.innerHTML=all.map(x=>`<option value="${escapeHtml(x.name)}">${escapeHtml(x[code]||x.id)}${x.city?" · "+escapeHtml(x.city):""}</option>`).join("");
 const sel=$(kind+"AccountSelect");
 if(sel){
   const old=sel.value;
   sel.innerHTML='<option value="">Choose '+kind+'…</option>'+all.map(x=>`<option value="${x.id}">${escapeHtml(x[code]||x.id)} — ${escapeHtml(x.name)}${x.city?' ('+escapeHtml(x.city)+')':''}</option>`).join("");
   if(old)sel.value=old;
 }
}
async function loadLedger(kind,id){const body=$(kind+"LedgerRows");if(!body||!id){if(body)body.innerHTML='';return;}const key=kind==="customer"?"customer_id":"supplier_id";const {data,error}=await client.from("account_transactions").select("*").eq(key,id).order("transaction_date",{ascending:false}).order("created_at",{ascending:false}).limit(300);if(error){body.innerHTML=`<tr><td colspan="6" class="empty">${escapeHtml(error.message)}</td></tr>`;return;}body.innerHTML=data?.length?data.map(t=>`<tr><td>${escapeHtml(t.transaction_date||"")}</td><td>${escapeHtml(t.transaction_type||"")}</td><td>${escapeHtml(t.reference||"")}</td><td>${money(t.debit)}</td><td>${money(t.credit)}</td><td>${escapeHtml(t.description||"")}</td></tr>`).join(""):'<tr><td colspan="6" class="empty">No ledger entries yet.</td></tr>';}
async function addContact(kind,form){
 const table=kind==="customer"?"customers":"suppliers";const f=new FormData(form);
 const record={name:String(f.get("name")||"").trim(),city:String(f.get("city")||"").trim()||null,phone:String(f.get("phone")||"").trim()||null,email:String(f.get("email")||"").trim()||null,address:String(f.get("address")||"").trim()||null,notes:String(f.get("notes")||"").trim()||null};
 if(!record.name)return notify("Name is required.",true);
 // Business rule: one contact record per name. Existing duplicates are not auto-deleted
 // because old invoices may point to their IDs.
 const {data:existing,error:checkError}=await client.from(table).select("id,name,city,phone").ilike("name",record.name).limit(100);
 if(checkError)return notify("Could not check duplicate name: "+checkError.message,true);
 const sameName=(existing||[]).find(x=>String(x.name||"").trim().toLocaleLowerCase()===record.name.toLocaleLowerCase());
 if(sameName){
   const code=kind==="customer"?"customer_code":"supplier_code";
   const {data:detail,error:detailError}=await client.from(table).select(code).eq("id",sameName.id).maybeSingle();
   if(detailError)return notify("Name already exists, but its ID could not be loaded: "+detailError.message,true);
   const identifier=detail?.[code]||sameName.id;
   return notify(`${kind==="customer"?"Customer":"Supplier"} "${sameName.name}" already exists (${identifier}${sameName.city?" · "+sameName.city:""}). Search and use the saved record; duplicate name was not added.`,true);
 }
 // Request the inserted row back from Supabase. Do not display success unless
 // the database confirms the write and the row can be read back.
 const {data:saved,error}=await client.from(table).insert(record).select("*").single();
 if(error){
   console.error("Contact insert failed", {table, record, error});
   return notify("Could not save contact: "+error.message,true);
 }
 if(!saved?.id){
   return notify("Supabase did not confirm the saved contact. Check table permissions and try again.",true);
 }
 form.reset();
 await loadContacts(kind);
 // Verify it is present in a fresh database query, not just in the current UI.
 const {data:verified,error:verifyError}=await client.from(table).select("id,name").eq("id",saved.id).maybeSingle();
 if(verifyError){
   return notify("Contact was inserted, but reload verification failed: "+verifyError.message+". Check Supabase SELECT/RLS policies.",true);
 }
 if(!verified){
   return notify("Contact insert returned success but the record cannot be read back. Check Supabase RLS SELECT policy; the app will not claim it is saved.",true);
 }
 notify(`${kind==="customer"?"Customer":"Supplier"} saved and verified: ${verified.name} (${saved[kind==="customer"?"customer_code":"supplier_code"]||saved.id}).`);
}
// Delete is intentionally restricted to contacts with no linked financial history.
async function deleteContact(kind,id,name){
 const table=kind==="customer"?"customers":"suppliers";
 const label=kind==="customer"?"customer":"supplier";
 if(!confirm(`Delete ${label} "${name}"? This can only proceed if no invoices or account transactions are linked. This action cannot be undone.`))return;
 const dependencies=kind==="customer"
   ? [["sales","customer_id"],["account_transactions","customer_id"]]
   : [["purchase_invoices","supplier_id"],["account_transactions","supplier_id"]];
 for(const [depTable,field] of dependencies){
   const {count,error}=await client.from(depTable).select("id",{count:"exact",head:true}).eq(field,id);
   if(error){
     console.error("Could not verify contact dependencies",depTable,error);
     return notify(`Cannot safely delete: could not check ${depTable} (${error.message}). No data was deleted.`,true);
   }
   if((count||0)>0){
     return notify(`Cannot delete ${label} "${name}" because it has ${count} linked record(s) in ${depTable}. Keep the account to preserve invoice/account history.`,true);
   }
 }
 const {error}=await client.from(table).delete().eq("id",id);
 if(error){
   console.error("Contact delete failed",error);
   return notify(`Could not delete ${label}: ${error.message}`,true);
 }
 await loadContacts(kind);
 notify(`${label[0].toUpperCase()+label.slice(1)} "${name}" deleted.`);
}
document.addEventListener("click",e=>{
 const btn=e.target.closest(".delete-contact");
 if(!btn)return;
 deleteContact(btn.dataset.kind,btn.dataset.id,btn.dataset.name||"").catch(err=>{
   console.error("Delete contact failed",err);
   notify("Delete failed unexpectedly. No further action taken.",true);
 });
});
$("customerForm")?.addEventListener("submit",e=>{e.preventDefault();addContact("customer",e.currentTarget)});
$("supplierForm")?.addEventListener("submit",e=>{e.preventDefault();addContact("supplier",e.currentTarget)});
$("customerSearch")?.addEventListener("input",()=>loadContacts("customer"));$("supplierSearch")?.addEventListener("input",()=>loadContacts("supplier"));
async function openAccountHistory(kind,id){
 const table=kind==="customer"?"customers":"suppliers", code=kind==="customer"?"customer_code":"supplier_code", view=kind==="customer"?"customer_account_balances":"supplier_account_balances";
 const detail=$(kind+"AccountDetail"), other=$(kind==="customer"?"supplierAccountDetail":"customerAccountDetail");
 if(!detail)return; detail.classList.remove("hidden");other?.classList.add("hidden");
 $("accountHistoryType").textContent=kind==="customer"?"CUSTOMER ACCOUNT":"SUPPLIER ACCOUNT";
 $("accountHistoryTitle").textContent=kind==="customer"?"Customer account history":"Supplier account history";
 const {data:contact}=await client.from(table).select("*").eq("id",id).maybeSingle();
 const {data:balanceRows}=await client.from(view).select("*").eq("id",id).limit(1);const b=(balanceRows||[])[0]||{};
 if(contact){const summary=$(kind+"AccountSummary");summary.innerHTML=`<strong>${escapeHtml(contact[code]||contact.id)} · ${escapeHtml(contact.name)}</strong><div class="account-summary-grid"><span>City: ${escapeHtml(contact.city||"—")}</span><span>Phone: ${escapeHtml(contact.phone||"—")}</span><span>${kind==="customer"?"Total sales / debit":"Total purchases"}: ${money(kind==="customer"?(b.total_debit||0):(b.total_purchases||0))}</span><span>${kind==="customer"?"Payments received":"Payments made"}: ${money(kind==="customer"?(b.total_credit||0):(b.total_paid||0))}</span><strong class="account-balance">${kind==="customer"?"Balance due":"Payable balance"}: ${money(kind==="customer"?(b.balance_due||0):(b.balance_payable||0))}</strong></div>`;}
 const sel=$(kind+"AccountSelect");if(sel)sel.value=id;
 $("accountHistoryModal").classList.remove("hidden");document.body.classList.add("modal-open");await loadLedger(kind,id);
}
document.addEventListener("click",e=>{const b=e.target.closest(".choose-account");if(!b)return;openAccountHistory(b.dataset.kind,b.dataset.id);});
$("customerAccountSelect")?.addEventListener("change",e=>loadLedger("customer",e.target.value));$("supplierAccountSelect")?.addEventListener("change",e=>loadLedger("supplier",e.target.value));
async function recordPayment(kind){
 const sel=$(kind+"AccountSelect"),amount=Number($(kind+"PaymentAmount").value),date=$(kind+"PaymentDate").value||new Date().toISOString().slice(0,10),note=$(kind+"PaymentNote").value.trim();
 if(!sel.value)return notify("Choose a contact first.",true);
 if(!Number.isFinite(amount)||amount<=0)return notify("Enter a payment amount greater than zero.",true);
 // Never accept an overpayment: customer payments cannot exceed the customer's due,
 // and supplier payments cannot exceed the payable balance.
 const view=kind==="customer"?"customer_account_balances":"supplier_account_balances";
 const balanceField=kind==="customer"?"balance_due":"balance_payable";
 const {data:balanceRows,error:balanceError}=await client.from(view).select(balanceField).eq("id",sel.value).limit(1);
 if(balanceError)return notify("Could not verify the current due amount. Payment was not recorded.",true);
 const due=Math.max(0,Number((balanceRows||[])[0]?.[balanceField]||0));
 if(due<=0)return notify("There is no outstanding due amount for this account.",true);
 if(amount>due+0.000001)return notify(`Please enter an amount equal to or lower than the due amount (${money(due)}).`,true);
 const record={party_type:kind,customer_id:kind==="customer"?sel.value:null,supplier_id:kind==="supplier"?sel.value:null,transaction_date:date,transaction_type:kind==="customer"?"payment_received":"payment_made",reference:note||null,description:kind==="customer"?"Customer payment received":"Payment paid to supplier",debit:kind==="customer"?0:amount,credit:kind==="customer"?amount:0};
 const {error}=await client.from("account_transactions").insert(record);
 if(error)return notify("Payment not recorded: "+error.message,true);
 $(kind+"PaymentAmount").value="";$(kind+"PaymentNote").value="";notify("Payment entry saved.");await loadLedger(kind,sel.value);await loadContacts(kind);await openAccountHistory(kind,sel.value);
}
$("recordCustomerPayment")?.addEventListener("click",()=>recordPayment("customer"));$("recordSupplierPayment")?.addEventListener("click",()=>recordPayment("supplier"));
["customerPaymentDate","supplierPaymentDate"].forEach(id=>{if($(id))$(id).value=new Date().toISOString().slice(0,10)});
loadData=async function(){await originalLoadData();if(client){if($("customerRows"))await loadContacts("customer");if($("supplierRows"))await loadContacts("supplier");}};

// IMPORTANT: the initial loadData() runs earlier in this file, before the
// contact-directory functions above are defined. Load the directories again
// now that loadContacts exists, so rows appear after page refresh/open.
if(client){
  loadContacts("customer").catch(err=>{
    console.error("Initial customer directory load failed",err);
    const body=$("customerRows");
    if(body) body.innerHTML=`<tr><td colspan="9" class="empty">Customer list could not load. Check Supabase connection, table permissions, and browser Console.</td></tr>`;
  });
  loadContacts("supplier").catch(err=>{
    console.error("Initial supplier directory load failed",err);
    const body=$("supplierRows");
    if(body) body.innerHTML=`<tr><td colspan="8" class="empty">Supplier list could not load. Check Supabase connection, table permissions, and browser Console.</td></tr>`;
  });
}

// Searchable product selectors: keep full catalogue accessible without scrolling thousands of options.
["purchaseProductSearch","salesProductSearch","historySearch"].forEach(id=>$(id)?.addEventListener("input",()=>{
  const target=id==="purchaseProductSearch"?"purchaseProduct":id==="salesProductSearch"?"salesProduct":"historyProduct";
  const el=$(target), current=el?.value; fillProductSelects();
  if(current && el && [...el.options].some(o=>o.value===current))el.value=current;
  if(target==="purchaseProduct")syncPurchaseCost(); if(target==="salesProduct")syncSalesPrice();
}));

// Theme preference: stored locally so refresh keeps the selected appearance.
(function initThemePreference(){
  const allowed = new Set(["dark", "light"]);
  const saved = localStorage.getItem("realMotorsTheme");
  const theme = allowed.has(saved) ? saved : "dark";
  document.documentElement.dataset.theme = theme;
  document.addEventListener("DOMContentLoaded", () => {
    const select = document.getElementById("themeSelect");
    if (!select) return;
    select.value = document.documentElement.dataset.theme || "dark";
    select.addEventListener("change", () => {
      const next = allowed.has(select.value) ? select.value : "dark";
      document.documentElement.dataset.theme = next;
      localStorage.setItem("realMotorsTheme", next);
      const msg = document.getElementById("themeMessage");
      if (msg) msg.textContent = next === "light" ? "Light theme applied and saved." : "Dark theme applied and saved.";
    });
  });
})();

// Mailbox and account settings. Stock alerts are generated from saved product thresholds.
let selectedProfilePhoto = null;
function renderMailbox(){const low=products.filter(p=>Number(p.stock_quantity||0)<=Number(p.low_stock_threshold??3)).sort((a,b)=>Number(a.stock_quantity||0)-Number(b.stock_quantity||0));const badge=$("mailboxBadge");if(badge){badge.textContent=String(low.length);badge.classList.toggle("hidden",low.length===0);}const content=$("mailboxContent");if(content)content.innerHTML=low.length?`<div class="stock-alert-list">${low.map(p=>`<div class="stock-alert"><div><strong>${escapeHtml(p.name)}</strong><p class="muted">Part No: ${escapeHtml(p.sku||"—")} · Current stock: <b>${Number(p.stock_quantity||0)}</b> · Threshold: ${Number(p.low_stock_threshold??3)}</p></div><span class="pill">${Number(p.stock_quantity||0)===0?"OUT OF STOCK":"LOW STOCK"}</span></div>`).join("")}</div>`:`<div class="callout">No stock alerts right now. All products are above their saved thresholds.</div>`;}
async function loadAccountSettings(){if(!client)return;const {data:{user},error}=await client.auth.getUser();if(error||!user)return;$("settingsEmail").textContent=user.email||"Signed-in account";const path=user.user_metadata?.avatar_path;if(path){const {data}=client.storage.from("profile-photos").getPublicUrl(path);$("profilePreview").src=data.publicUrl+(data.publicUrl.includes("?")?"&":"?")+"v="+encodeURIComponent(user.user_metadata?.avatar_updated_at||"1");}else{$("profilePreview").src="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><rect width="80" height="80" rx="40" fill="#292b30"/><circle cx="40" cy="29" r="14" fill="#8a8d96"/><path d="M13 76c2-17 13-25 27-25s25 8 27 25" fill="#8a8d96"/></svg>');}}
$("mailboxBtn")?.addEventListener("click",()=>{renderMailbox();$("mailboxModal").classList.remove("hidden");});
$("settingsBtn")?.addEventListener("click",async()=>{await loadAccountSettings();$("settingsMessage").textContent="";$("settingsModal").classList.remove("hidden");});
document.querySelectorAll("[data-close-modal]").forEach(b=>b.addEventListener("click",()=>$(b.dataset.closeModal)?.classList.add("hidden")));document.querySelectorAll(".modal").forEach(m=>m.addEventListener("click",e=>{if(e.target===m)m.classList.add("hidden");}));
$("profilePhotoFile")?.addEventListener("change",e=>{const file=e.target.files?.[0];selectedProfilePhoto=file||null;if(!file)return;if(!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>5*1024*1024){selectedProfilePhoto=null;e.target.value="";return $("settingsMessage").textContent="Choose a PNG, JPG or WebP image smaller than 5 MB.";}$("profilePreview").src=URL.createObjectURL(file);$("settingsMessage").textContent="Preview ready. Click Save profile photo.";});
$("uploadProfilePhoto")?.addEventListener("click",async()=>{if(!client)return;if(!selectedProfilePhoto)return $("settingsMessage").textContent="Choose a photo first.";const {data:{user},error:userError}=await client.auth.getUser();if(userError||!user)return $("settingsMessage").textContent=userError?.message||"Please sign in again.";const ext=selectedProfilePhoto.type==="image/png"?"png":selectedProfilePhoto.type==="image/webp"?"webp":"jpg",path=`${user.id}/avatar-${Date.now()}.${ext}`;const {error:uploadError}=await client.storage.from("profile-photos").upload(path,selectedProfilePhoto,{upsert:true,contentType:selectedProfilePhoto.type});if(uploadError)return $("settingsMessage").textContent="Photo upload failed: "+uploadError.message+". Check profile-photos bucket setup.";const {error:metaError}=await client.auth.updateUser({data:{avatar_path:path,avatar_updated_at:new Date().toISOString()}});if(metaError)return $("settingsMessage").textContent="Photo uploaded but profile could not update: "+metaError.message;selectedProfilePhoto=null;$("profilePhotoFile").value="";await loadAccountSettings();$("settingsMessage").textContent="Profile photo saved successfully.";});
$("changePasswordForm")?.addEventListener("submit",async e=>{e.preventDefault();const password=$("newPassword").value,confirm=$("confirmPassword").value;if(password.length<8)return $("settingsMessage").textContent="Password must be at least 8 characters.";if(password!==confirm)return $("settingsMessage").textContent="Passwords do not match.";const {error}=await client.auth.updateUser({password});if(error)return $("settingsMessage").textContent="Password not changed: "+error.message;$("changePasswordForm").reset();$("settingsMessage").textContent="Password changed successfully.";});


// Consistent Google-style product autocomplete for purchase, sales and product history.
function productMatches(query){
 const q=String(query||"").trim().toLowerCase(); if(!q)return [];
 return products.filter(p=>[p.name,p.sku,p.motorcycle_brand,p.motorcycle_model,p.category].some(v=>String(v||"").toLowerCase().includes(q))).slice(0,12);
}
function renderInvoiceProductSuggestions(kind){
 const search=$(kind+"ProductSearch"), box=$(kind+"ProductSuggestions"); if(!search||!box)return;
 const q=search.value.trim(), rows=productMatches(q);
 box.innerHTML=rows.map(p=>`<button type="button" class="suggestion-option" data-${kind}-product="${escapeHtml(p.id)}"><strong>${escapeHtml(p.name)}</strong><span>Part No: ${escapeHtml(p.sku||"—")} · Stock ${Number(p.stock_quantity||0)} · ${money(kind==="purchase"?p.purchase_price:p.selling_price)}</span></button>`).join("");
 box.classList.toggle("hidden",!rows.length);
}
["purchase","sales"].forEach(kind=>{
 $(kind+"ProductSearch")?.addEventListener("input",()=>renderInvoiceProductSuggestions(kind));
 $(kind+"ProductSearch")?.addEventListener("focus",()=>{if($(kind+"ProductSearch").value.trim())renderInvoiceProductSuggestions(kind)});
});
document.addEventListener("click",e=>{
 for(const kind of ["purchase","sales"]){
  const b=e.target.closest(`[data-${kind}-product]`); if(!b)continue;
  const id=b.dataset[kind+"Product"], p=products.find(x=>x.id===id); if(!p) return;
  $(kind+"Product").value=id;
  $(kind+"ProductSearch").value=`${p.name} — ${p.sku||""}`;
  $(kind+"ProductSuggestions").classList.add("hidden");
  if(kind==="purchase")syncPurchaseCost();else syncSalesPrice();
  return;
 }
 if(!e.target.closest(".typeahead-wrap"))document.querySelectorAll(".search-suggestions").forEach(x=>x.classList.add("hidden"));
});

// Account history modal close and Escape support.
document.addEventListener("click",e=>{const b=e.target.closest('[data-close-modal="accountHistoryModal"]');if(b){$("accountHistoryModal")?.classList.add("hidden");document.body.classList.remove("modal-open");}});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){const m=$("accountHistoryModal");if(m&&!m.classList.contains("hidden")){m.classList.add("hidden");document.body.classList.remove("modal-open");}}});

// Workspace UX: paginated tables + a consistent search-button affordance.
(function initWorkspacePaginationAndSearch(){
 const PAGE_SIZE=10;
 const skipBodies=new Set(['purchaseItemRows','salesItemRows']);
 const paginationState=new WeakMap();
 function setupTable(tbody){
   if(!tbody||skipBodies.has(tbody.id)||tbody.dataset.paginationReady==='1')return;
   const table=tbody.closest('table'), holder=table?.parentElement;
   if(!table||!holder)return;
   tbody.dataset.paginationReady='1';
   const bar=document.createElement('div'); bar.className='pagination-bar'; bar.setAttribute('aria-label','Table pages');
   holder.insertAdjacentElement('afterend',bar);
   const state={page:1,rows:[],bar}; paginationState.set(tbody,state);
   function render(reset=false){
     const rows=Array.from(tbody.querySelectorAll(':scope > tr'));
     if(reset)state.page=1;
     state.rows=rows;
     const total=rows.length, pages=Math.max(1,Math.ceil(total/PAGE_SIZE));
     state.page=Math.min(Math.max(1,state.page),pages);
     rows.forEach((row,i)=>row.style.display=(i>=(state.page-1)*PAGE_SIZE&&i<state.page*PAGE_SIZE)?'':'none');
     if(total<=PAGE_SIZE){bar.innerHTML='';bar.classList.add('hidden');return;}
     bar.classList.remove('hidden');
     const start=(state.page-1)*PAGE_SIZE+1, end=Math.min(state.page*PAGE_SIZE,total);
     bar.innerHTML=`<span class="pagination-count">Showing ${start}–${end} of ${total}</span><div class="pagination-controls"><button type="button" class="outline" data-page-step="-1" ${state.page===1?'disabled':''}>Previous</button><span class="pagination-current">Page ${state.page} / ${pages}</span><button type="button" class="outline" data-page-step="1" ${state.page===pages?'disabled':''}>Next</button></div>`;
   }
   bar.addEventListener('click',e=>{const b=e.target.closest('[data-page-step]');if(!b)return;state.page+=Number(b.dataset.pageStep);render(false);});
   const observer=new MutationObserver(()=>{if(!state.refreshQueued){state.refreshQueued=true;requestAnimationFrame(()=>{state.refreshQueued=false;render(true);});}});
   observer.observe(tbody,{childList:true}); render(false);
 }
 function setupSearch(input){
   if(!input||input.dataset.searchButtonReady==='1'||input.closest('.typeahead-wrap'))return;
   const wrap=document.createElement('div');wrap.className='unified-search-wrap';
   input.parentNode.insertBefore(wrap,input);wrap.appendChild(input);
   const btn=document.createElement('button');btn.type='button';btn.className='unified-search-button';btn.setAttribute('aria-label','Apply search');btn.title='Search';btn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 4.2 4.2"></path></svg>';
   btn.addEventListener('click',()=>{input.dispatchEvent(new Event('input',{bubbles:true}));input.focus();});wrap.appendChild(btn);input.dataset.searchButtonReady='1';
 }
 function scan(){
   document.querySelectorAll('tbody').forEach(setupTable);
   document.querySelectorAll('#productSearch,#customerSearch,#supplierSearch,#purchaseInvoiceSearch,#salesInvoiceSearch').forEach(setupSearch);
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',scan);else scan();
 new MutationObserver(()=>scan()).observe(document.body,{childList:true,subtree:true});
})();
