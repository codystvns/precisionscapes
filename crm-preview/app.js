import {STORAGE_KEY, dateOnly, shifted, readState, updateState, serviceOptions} from "./demo-store.js";
const svgIcon = path => '<svg class="nav-icon-svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
  'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
const navigation = [
  ["overview", "Overview", svgIcon('<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>')],
  ["leads", "Leads", svgIcon('<path d="M4 13a8 8 0 0 1 16 0"/><circle cx="12" cy="8" r="4"/>')],
  ["clients", "Clients", svgIcon('<path d="M17 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1"/><circle cx="9" cy="7" r="3"/><path d="M21 19v-1a4 4 0 0 0-3-3.87"/><path d="M15 3.13a4 4 0 0 1 0 7.75"/>')],
  ["schedule", "Schedule", svgIcon('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>')],
  ["documents", "Documents", svgIcon('<path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>')],
];
const services = ["Mowing", "Lights install", "Lights removal", "Sod", "Landscaping", "Gutter cleaning", "Other"];
const leadStatuses = ["New", "Contacted", "Quoted", "Won", "Lost"];
const jobStatuses = ["Quoted", "Scheduled", "In progress", "Done"];
const frequencies = ["Weekly", "Biweekly", "Monthly"];
const shareChannels = ["Text", "Email"];

const view = document.querySelector("#view");
const editor = document.querySelector("#editor");
const editorContent = document.querySelector("#editor-content");
const notice = document.querySelector("#notice");
const navigationElement = document.querySelector("#navigation");
const dueFormatter = new Intl.DateTimeFormat("en-US", {month:"short", day:"numeric", timeZone:"UTC"});
const dateTime = new Intl.DateTimeFormat("en-US", {dateStyle:"medium", timeStyle:"short", timeZone:"America/Chicago"});
const dollars = new Intl.NumberFormat("en-US", {style:"currency", currency:"USD"});
let currentView = "overview";
let leadStatusFilter = "";
let searchQuery = "";
let showAllJobs = false;
let noticeTimer;
let formHandler;

function nextVisit(rule, occurrence) {
  if (rule.frequency !== "Monthly") return shifted(occurrence, rule.frequency === "Weekly" ? 7 : 14);
  const nextMonth = new Date(occurrence + "T00:00:00Z");
  nextMonth.setUTCDate(1);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  const lastDay = new Date(Date.UTC(nextMonth.getUTCFullYear(), nextMonth.getUTCMonth() + 1, 0)).getUTCDate();
  nextMonth.setUTCDate(Math.min(rule.anchorDay, lastDay));
  return nextMonth.toISOString().slice(0, 10);
}
function dayLabel(date) {
  return date ? dueFormatter.format(new Date(date + "T00:00:00Z")) : "Unscheduled";
}
let state = readState();
let workingState = state;

function uid() {
  return globalThis.crypto.randomUUID();
}
function html(value = "") {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
function cash(cents) { return dollars.format(cents / 100); }
function cents(value) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value) || Number(value) > 1000000) throw Error("Enter an amount between 0 and 1,000,000 with up to two decimal places.");
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}
function pill(value) {
  return '<span class="pill ' + value.toLowerCase().replaceAll(" ", "-") + '">' + html(value) + '</span>';
}
function button(label, action, id = "", style = "") {
  return '<button type="button" class="btn ' + style + '" data-action="' + action + '" data-id="' + html(id) + '">' + html(label) + '</button>';
}
function options(choices, selected = "") {
  return choices.map(item => {
    const [value, label] = Array.isArray(item) ? item : [item, item];
    return '<option value="' + html(value) + '"' + (value === selected ? " selected" : "") + '>' + html(label) + '</option>';
  }).join("");
}
function input(label, name, value = "", extra = "") {
  return '<label>' + label + '<input name="' + name + '" value="' + html(value) + '" ' + extra + '></label>';
}
function textArea(label, name, value = "", extra = "") {
  return '<label class="wide">' + label + '<textarea name="' + name + '" ' + extra + '>' + html(value) + '</textarea></label>';
}
function select(label, name, choices, selected, extra = "") {
  return '<label>' + label + '<select name="' + name + '" ' + extra + '>' + options(choices, selected) + '</select></label>';
}
function moneyInput(label, name, value) {
  return input(label, name, value == null ? "" : (value / 100).toFixed(2), 'type="text" inputmode="decimal" required');
}
function details(items) {
  const present = items.filter(([, value]) => value !== "" && value != null);
  return '<dl class="details">' + present.map(([label, value, wide]) =>
    '<div class="' + (wide ? "wide" : "") + '"><dt>' + html(label) + '</dt><dd>' + html(value) + '</dd></div>').join("") + '</dl>';
}
function list(rows, empty) {
  if (!rows.length) return '<p class="empty">' + html(empty) + '</p>';
  return '<ul class="list">' + rows.map(row => '<li>' + row + '</li>').join("") + '</ul>';
}
function line(title, subtitle, action, id, status, figure = "") {
  return '<button type="button" class="line" data-action="' + action + '" data-id="' + html(id) + '">' + figure +
    '<span class="line-main"><strong>' + html(title) + '</strong><small>' + html(subtitle) + '</small></span>' +
    (status ? pill(status) : "") + '</button>';
}
function card(title, content, action = "") {
  return '<section class="card"><div class="card-head"><h2>' + html(title) + '</h2>' + action + '</div>' + content + '</section>';
}
function heading(title, description, action = "") {
  return '<header class="page-head"><div><h1>' + title + '</h1><p class="muted">' + description + '</p></div>' + action + '</header>';
}
function alertUser(message) {
  clearTimeout(noticeTimer);
  notice.textContent = message;
  noticeTimer = setTimeout(() => { notice.textContent = ""; }, 3600);
}
function find(collection, id) {
  return workingState[collection].find(record => record.id === id);
}
function propertyOf(job) {
  return find("clients", job.clientId)?.properties.find(property => property.id === job.propertyId);
}
function invoiceFor(jobId) { return workingState.invoices.find(invoice => invoice.jobId === jobId); }
function jobStatus(job) {
  const invoice = invoiceFor(job.id);
  if (invoice?.paidAt) return "Paid";
  if (invoice?.sentAt) return "Invoiced";
  return job.status;
}
function invoiceStatus(invoice) {
  if (invoice.paidAt) return "Paid";
  if (!invoice.sentAt) return "Draft";
  return invoice.due < dateOnly() ? "Overdue" : "Sent";
}
function contractStatus(contract) { return contract.signedAt ? "Signed" : contract.sentAt ? "Sent" : "Draft"; }
function sumInvoice(items) { return items.reduce((total, item) => total + item.quantity * item.price, 0); }
function nextSevenDays() {
  const day = dateOnly();
  const end = shifted(day, 6);
  return state.jobs.filter(job => ["Scheduled", "In progress"].includes(job.status) && job.date >= day && job.date <= end).sort(byDate);
}
function byDate(a, b) { return (a.date || "9999").localeCompare(b.date || "9999"); }
function jobLine(job) {
  const monthDay = job.date ? dayLabel(job.date).split(" ") : [];
  const figure = monthDay.length ? '<span class="day" aria-hidden="true"><small>' + monthDay[0].toUpperCase() + '</small>' + monthDay[1] + '</span>' : "";
  return line(job.service, (find("clients", job.clientId)?.name || "") + " · " + (propertyOf(job)?.address || "No property"), "job", job.id, jobStatus(job), figure);
}
function leadLine(lead) {
  const source = lead.intake === "quote-preview" ? "Website quote" : lead.source;
  return line(lead.name, [lead.service, source, dayLabel(lead.date)].filter(Boolean).join(" · "), "lead", lead.id, lead.status,
    '<span class="avatar" aria-hidden="true">' + html(lead.name.split(/\s+/).slice(0,2).map(word => word[0]).join("").toUpperCase()) + '</span>');
}
function quoteLink(style = "secondary") {
  return '<a class="btn ' + style + '" href="quote.html">Test quote form</a>';
}
function overview() {
  const visits = nextSevenDays();
  const newLeads = state.leads.filter(lead => lead.status === "New").length;
  const outstanding = state.invoices.filter(invoice => invoice.sentAt && !invoice.paidAt).reduce((sum, invoice) => sum + sumInvoice(invoice.items), 0);
  const metric = (name, value, target, hint) => '<button type="button" class="metric" data-action="nav" data-id="' + target +
    '"><span>' + name + '</span><strong>' + value + '</strong><small>' + hint + '</small></button>';
  const date = new Intl.DateTimeFormat("en-US", {dateStyle:"full", timeZone:"America/Chicago"}).format(new Date());
  return '<header class="page-head overview-head"><div><div class="date">' + html(date) + '</div><h1>Overview</h1></div><div class="actions">' +
    quoteLink() + button("Add lead", "lead-new") + '</div></header><div class="metrics">' +
    metric("New leads", newLeads, "leads", "Awaiting a response") + metric("Scheduled visits", visits.length, "schedule", "Next 7 days") +
    metric("Outstanding invoices", cash(outstanding), "documents", "Sent and unpaid") + '</div><div class="columns">' +
    card("Quote inbox", list(state.leads.slice(0,5).map(leadLine), "No leads yet."), button("All leads", "nav", "leads", "text")) +
    card("Upcoming visits", list(visits.slice(0,5).map(jobLine), "No visits scheduled in the next 7 days."), button("View schedule", "nav", "schedule", "text")) + '</div>';
}
function leadsPage() {
  return heading("Leads", "Quote requests and follow-ups", '<div class="actions">' + quoteLink() + button("Add lead", "lead-new") + '</div>') +
    '<div class="tools"><input type="search" id="lead-search" aria-label="Search leads" placeholder="Search name, address or service" value="' + html(searchQuery) + '">' +
    '<select id="lead-filter" aria-label="Filter by status">' + options([["","All statuses"], ...leadStatuses], leadStatusFilter) + '</select></div><div id="lead-results" class="card"></div>';
}
function refreshLeads() {
  document.querySelector("#lead-results").innerHTML = list(
    state.leads.filter(lead => (!leadStatusFilter || lead.status === leadStatusFilter) &&
      [lead.name, lead.address, lead.service, lead.email, lead.phone].join(" ").toLowerCase().includes(searchQuery.toLowerCase())
    ).map(leadLine), "No leads match this view.");
}
function clientsPage() {
  return heading("Clients", "Contact details and service addresses.", button("+ Add client", "client-new")) +
    '<div class="card">' + list(state.clients.map(client => line(client.name,
      client.properties.map(property => property.address).join(" · ") || "No properties yet", "client", client.id)), "No clients yet.") + '</div>';
}
function schedulePage() {
  const jobs = showAllJobs ? state.jobs.slice().sort(byDate) : nextSevenDays();
  const start = dayLabel(dateOnly());
  const end = dayLabel(shifted(dateOnly(), 6));
  return heading("Schedule", "Book one-off jobs and manage recurring visits.", button("+ New job", "job-new")) +
    '<div class="stack">' + card(showAllJobs ? "All jobs" : start + " – " + end,
      list(jobs.map(jobLine), showAllJobs ? "No jobs yet." : "No visits scheduled in the next 7 days."),
      button(showAllJobs ? "Next 7 days" : "All jobs", "toggle-jobs", "", "text")) +
    card("Recurring mowing", list(state.recurring.map(rule => {
      const job = state.jobs.find(job => job.ruleId === rule.id && job.status !== "Done");
      return line(find("clients", rule.clientId)?.name || "Client", rule.frequency + (job ? " · " + dayLabel(job.date) : "") +
        " · " + (propertyOf(rule)?.address || ""), "recurring", rule.id, rule.active ? "Active" : "Paused");
    }), "No recurring schedules yet."), button("+ Add cadence", "recurring-new", "", "text")) + '</div>';
}
function documentsPage() {
  return heading("Documents", "Try the customer signing and invoice flows with sample records.") +
    '<div class="stack">' +
    card("Contracts", list(state.contracts.map(contract => line(find("clients", contract.clientId)?.name || "Client",
      contract.service + " · " + dayLabel(contract.date), "contract", contract.id, contractStatus(contract))),
      "Open a job to draft its service agreement.")) +
    card("Invoices", list(state.invoices.map(invoice => line(invoice.number + " · " + (find("clients", invoice.clientId)?.name || "Client"),
      cash(sumInvoice(invoice.items)) + " · Due " + dayLabel(invoice.due), "invoice", invoice.id, invoiceStatus(invoice))),
      "Open a completed job to create its invoice.")) + '</div>';
}
function render() {
  navigationElement.innerHTML = navigation.map(([id, label, icon]) => '<button type="button" data-action="nav" data-id="' + id + '"' +
    (id === currentView ? ' aria-current="page"' : "") + '><span class="nav-icon" aria-hidden="true">' + icon + '</span>' + label + '</button>').join("");
  view.innerHTML = {overview, leads:leadsPage, clients:clientsPage, schedule:schedulePage, documents:documentsPage}[currentView]();
  if (currentView === "leads") refreshLeads();
}
function modal(title, body, {save, label = "Save"} = {}) {
  formHandler = save;
  editorContent.innerHTML = '<div class="modal"><header class="modal-head"><h2 id="editor-title">' + html(title) +
    '</h2><button type="button" class="close" data-action="close" aria-label="Close">×</button></header>' +
    (save ? '<form id="editor-form" class="stack">' + body + '<p class="error" role="alert"></p><div class="actions"><button class="btn">' +
      html(label) + '</button>' + button("Cancel", "close", "", "secondary") + '</div></form>' : body) + '</div>';
  if (!editor.open) editor.showModal();
  editor.scrollTop = 0;
  editor.querySelector(".close").focus();
}
function value(form, name) { return String(form.get(name) ?? "").trim(); }
function required(form, name, label) {
  const text = value(form, name);
  if (!text) throw Error("Enter " + label + ".");
  return text;
}
function persist(change, message, after) {
  try {
    state = updateState(draft => {
      workingState = draft;
      change(draft);
    });
  } finally {
    workingState = state;
  }
  editor.close();
  render();
  alertUser(message);
  if (after) after();
}

function openLead(id) {
  const lead = find("leads", id);
  const intakeLabels = {
    propertyType:"Property type", lightsPropertyType:"Lights property type", frequency:"Mowing cadence", lotSize:"Lot size", condition:"Lawn condition",
    fenced:"Fenced yard / gates", slope:"Slope or hills", pets:"Pets in yard", lawnServices:"Lawn services",
    stories:"Stories", roofType:"Roof type", roofline:"Roofline", installWindow:"Requested install window", renewal:"Interested in next season",
    areas:"Areas to light", treesAndBushes:"Trees / bushes to include", wreathsGarland:"Wreaths or garland", outlineDriveway:"Outline driveway",
    style:"Color / style", budget:"Budget",
    heardFrom:"How they heard about us", referral:"Referral", photoCount:"Photos selected", notes:"Request details",
  };
  const fields = Object.entries(intakeLabels).map(([key, label]) => [label, lead[key], key === "notes"]);
  modal(lead.name, details([["Phone",lead.phone],["Email",lead.email],["Property",lead.address,true],["Service",lead.service],
    ["Intake",lead.intake === "quote-preview" ? "Website quote preview" : lead.source],
    ["Received",lead.receivedAt ? dateTime.format(new Date(lead.receivedAt)) : dayLabel(lead.date)],
    ["Reference",lead.reference],...fields,["Photo filenames",lead.photoNames?.join("\n"),true]]) +
    (lead.clientId ? '<div class="actions">' + pill("Won") + button("Open client", "client", lead.clientId, "secondary") + '</div>' :
      '<div class="actions">' + button("Update status", "lead-status", id, "secondary") + button("Convert to client", "lead-convert", id) + '</div>'));
}
function leadForm() {
  modal("Add test lead", '<div class="form-grid">' + input("Name","name","","required") + input("Phone","phone","",'type="tel"') +
    input("Email","email","",'type="email"') + input("Property address","address","","required") +
    select("Service","service",[...serviceOptions.map(([name]) => name),"Lawn care, Christmas lights"],"Lawn care") + select("Source","source",["Website","Referral","Phone","Other"],"Website") +
    select("Mowing cadence","frequency",[["","Unspecified"],...frequencies],"") + input("Lot size","lotSize") + textArea("Request details","notes") + '</div>',
    {label:"Add lead",save:form => persist(draft => {
      const name = required(form,"name","a name");
      const address = required(form,"address","a property address");
      if (!value(form,"phone") && !value(form,"email")) throw Error("Enter a phone number or email.");
      draft.leads.unshift({id:uid(), name, address, date:dateOnly(), status:"New",
        ...Object.fromEntries(["phone","email","service","source","frequency","lotSize","notes"].map(key => [key,value(form,key)]))});
    }, "Test lead added.", () => navigate("leads"))});
}
function updateLead(id) {
  const lead = find("leads", id);
  modal("Update lead status", select("Status","status",leadStatuses.filter(status => status !== "Won"),lead.status),
    {save:form => persist(() => { find("leads", id).status = value(form,"status"); }, "Lead status saved.", () => openLead(id))});
}
function convertLead(id) {
  const lead = find("leads", id);
  const clientChoices = [["", "Create a new client"], ...state.clients.map(client => [client.id, client.name])];
  modal("Convert " + lead.name, select("Client record","clientId",clientChoices,"") +
    '<p class="muted">The lead will be marked Won and linked to this client. Its service address will be added if needed.</p>',
    {label:"Mark won and convert",save:form => {
      const clientId = value(form,"clientId") || uid();
      persist(draft => {
        const record = find("leads", id);
        if (record.clientId) throw Error("This lead already has a client.");
        let client = find("clients", clientId);
        if (!client) {
          client = {id:clientId, name:record.name, email:record.email, phone:record.phone, notes:"", properties:[]};
          draft.clients.unshift(client);
        }
        if (record.address && !client.properties.some(property => property.address.toLowerCase() === record.address.toLowerCase())) {
          client.properties.push({id:uid(), address:record.address, lotSize:record.lotSize || "", notes:""});
        }
        record.status = "Won";
        record.clientId = clientId;
      }, "Lead converted.", () => openClient(clientId));
    }});
}
function openClient(id) {
  const client = find("clients", id);
  const propertyLines = client.properties.map(property => line(property.address,
    [property.lotSize,property.notes].filter(Boolean).join(" · ") || "Service address", "property", id + "/" + property.id));
  modal(client.name, details([["Phone",client.phone],["Email",client.email],["Notes",client.notes,true]]) +
    '<div class="actions">' + button("Edit client","client-edit",id,"secondary") + button("+ Add property","property",id,"secondary") +
    button("+ New job","job-new",id) + '</div>' + card("Properties",list(propertyLines,"No service addresses yet.")) +
    card("Jobs",list(state.jobs.filter(job => job.clientId === id).sort(byDate).map(jobLine),"No jobs yet.")));
}
function clientForm(id) {
  const client = find("clients", id);
  modal(client ? "Edit client" : "New client", '<div class="form-grid">' + input("Name","name",client?.name,"required") +
    input("Phone","phone",client?.phone,'type="tel"') + input("Email","email",client?.email,'type="email"') +
    (client ? "" : input("First property address","address")) + textArea("Notes","notes",client?.notes) + '</div>',
    {save:form => {
      const clientId = id || uid();
      persist(draft => {
        const info = {name:required(form,"name","a name"), phone:value(form,"phone"), email:value(form,"email"), notes:value(form,"notes")};
        if (client) Object.assign(find("clients", id), info);
        else {
          const address = value(form,"address");
          draft.clients.unshift({id:clientId, ...info, properties:address ? [{id:uid(),address,lotSize:"",notes:""}] : []});
        }
      }, "Client saved.", () => openClient(clientId));
    }});
}
function propertyForm(compoundId) {
  const [clientId, propertyId] = compoundId.split("/");
  const property = find("clients",clientId).properties.find(record => record.id === propertyId);
  modal(property ? "Edit property" : "Add property", '<div class="form-grid">' + input("Address","address",property?.address,"required") +
    input("Lot size","lotSize",property?.lotSize) + textArea("Property notes","notes",property?.notes) + '</div>',
    {save:form => persist(() => {
      const client = find("clients", clientId);
      const address = required(form,"address","an address");
      if (client.properties.some(item => item.id !== propertyId && item.address.toLowerCase() === address.toLowerCase())) {
        throw Error("This client already has that address.");
      }
      const info = {address,lotSize:value(form,"lotSize"),notes:value(form,"notes")};
      if (property) Object.assign(client.properties.find(record => record.id === propertyId),info);
      else client.properties.push({id:uid(),...info});
    }, "Property saved.", () => openClient(clientId))});
}

function clientAndProperty(clientId, propertyId) {
  const eligible = state.clients.filter(client => client.properties.length);
  const chosen = eligible.find(client => client.id === clientId) || eligible[0];
  return select("Client","clientId",eligible.map(client => [client.id,client.name]),chosen?.id,'required data-pick-client') +
    select("Property","propertyId",chosen?.properties.map(property => [property.id,property.address]) || [], propertyId, "required");
}
function requireProperties() {
  if (state.clients.some(client => client.properties.length)) return true;
  modal("Add a service address first", '<p>Create a client with a property before scheduling a job.</p>' + button("Add client","client-new"));
  return false;
}
function propertySelection(form) {
  const clientId = value(form,"clientId");
  const propertyId = value(form,"propertyId");
  if (!propertyOf({clientId,propertyId})) throw Error("Select the client's service property.");
  return {clientId, propertyId};
}
function openJob(id) {
  const job = find("jobs", id);
  const contract = state.contracts.find(contract => contract.jobId === id);
  const invoice = invoiceFor(id);
  const actions = [
    job.status !== "Done" && button("Edit job","job-edit",id,"secondary"),
    job.status !== "Done" && button("Mark complete","job-complete",id),
    contract ? button("Open contract","contract",contract.id,"secondary") :
      job.status !== "Done" && button("Draft contract","contract-new",id,"secondary"),
    job.status === "Done" && (invoice ? button("Open invoice","invoice",invoice.id) : button("Create invoice","invoice-new",id)),
  ].filter(Boolean).join("");
  modal(job.service, '<div>' + pill(jobStatus(job)) + '</div>' + details([
    ["Client",find("clients",job.clientId)?.name],["Scheduled",dayLabel(job.date)],
    ["Completed",job.completedDate ? dayLabel(job.completedDate) : ""],["Price",cash(job.price)],
    ["Property",propertyOf(job)?.address,true],["Job notes",job.notes,true],
  ]) + '<div class="actions">' + actions + '</div>');
}
function jobForm(id, preselectedClient) {
  const job = find("jobs", id);
  if (!requireProperties()) return;
  const contract = state.contracts.find(contract => contract.jobId === id && contract.sentAt);
  const scopeLocked = job?.ruleId || contract;
  const fields = scopeLocked ? details([["Client",find("clients",job.clientId)?.name],["Property",propertyOf(job)?.address],["Service",job.service]]) :
    clientAndProperty(job?.clientId || preselectedClient, job?.propertyId) + select("Service","service",services,job?.service || "Mowing");
  modal(job ? "Edit job" : "New job", '<div class="form-grid">' + fields +
    select("Status","status",jobStatuses.slice(0,-1),job?.status || "Scheduled") +
    input("Scheduled date","date",job?.date ?? dateOnly(),'type="date"') +
    (contract ? details([["Agreed price",cash(job.price)]]) : moneyInput("Price ($)","price",job?.price)) +
    textArea("Job notes","notes",job?.notes) + '</div>', {save:form => {
      const jobId = id || uid();
      persist(draft => {
        const date = value(form,"date");
        const status = value(form,"status");
        if ((status !== "Quoted" || job?.ruleId) && !date) throw Error("Choose a scheduled date for this job.");
        const info = {date, status, notes:value(form,"notes")};
        if (!contract) info.price = cents(value(form,"price"));
        if (!scopeLocked) Object.assign(info, propertySelection(form), {service:value(form,"service")});
        if (job) Object.assign(find("jobs", id), info);
        else draft.jobs.push({id:jobId,...info});
      }, "Job saved.", () => openJob(jobId));
    }});
}
function addVisit(draft, rule, day) {
  if (draft.jobs.some(job => job.ruleId === rule.id && job.occurrence === day)) return;
  draft.jobs.push({id:uid(), ruleId:rule.id, occurrence:day, date:day, clientId:rule.clientId, propertyId:rule.propertyId,
    service:rule.service, status:"Scheduled", price:rule.price, notes:rule.notes});
}
function completeJob(id) {
  const job = find("jobs", id);
  modal("Complete " + job.service.toLowerCase(), input("Completion date","date",dateOnly(),'type="date" required max="' + dateOnly() + '"'),
    {label:"Mark complete",save:form => persist(draft => {
      const record = find("jobs", id);
      if (record.status === "Done") throw Error("This job is already complete.");
      record.status = "Done";
      record.completedDate = value(form,"date");
      const rule = find("recurring", record.ruleId);
      if (rule?.active) addVisit(draft, rule, nextVisit(rule, record.occurrence));
    }, "Job completed.", () => openJob(id))});
}
function recurringForm() {
  if (!requireProperties()) return;
  modal("Add mowing cadence", '<div class="form-grid">' + clientAndProperty() + select("Frequency","frequency",frequencies,"Biweekly") +
    input("First visit","date",dateOnly(),'type="date" required') + moneyInput("Price per visit ($)","price") +
    textArea("Visit notes","notes") + '</div>', {label:"Create schedule",save:form => persist(draft => {
      const day = value(form,"date");
      const location = propertySelection(form);
      if (draft.recurring.some(rule => rule.clientId === location.clientId && rule.propertyId === location.propertyId)) {
        throw Error("This property already has a mowing cadence. Open it from Schedule.");
      }
      const rule = {id:uid(), ...location, service:"Mowing", frequency:value(form,"frequency"), active:true,
        anchorDay:Number(day.slice(-2)), price:cents(value(form,"price")), notes:value(form,"notes")};
      draft.recurring.push(rule);
      addVisit(draft,rule,day);
    }, "Cadence created and first visit booked.", () => navigate("schedule"))});
}
function openRecurring(id) {
  const rule = find("recurring", id);
  const pending = state.jobs.find(job => job.ruleId === id && job.status !== "Done");
  modal("Recurring mowing", '<div>' + pill(rule.active ? "Active" : "Paused") + '</div>' + details([
    ["Client", find("clients",rule.clientId)?.name],["Frequency",rule.frequency],["Property",propertyOf(rule)?.address,true],
    ["Next booked visit",pending ? dayLabel(pending.date) : "None"],["Price per visit",cash(rule.price)],["Visit notes",rule.notes,true],
  ]) + '<p class="muted">Completing a visit books the next one from its original cadence date. Pausing keeps the current booking and stops new visits.</p>' +
    '<div class="actions">' + (pending ? button("Open booked visit","job",pending.id,"secondary") : "") +
    button(rule.active ? "Pause cadence" : "Resume cadence","recurring-toggle",id) + '</div>');
}
function toggleRecurring(id) {
  persist(draft => {
    const rule = find("recurring", id);
    rule.active = !rule.active;
    if (!rule.active || draft.jobs.some(job => job.ruleId === id && job.status !== "Done")) return;
    const last = draft.jobs.filter(job => job.ruleId === id).map(job => job.occurrence).sort().at(-1);
    let next = nextVisit(rule, last);
    while (next < dateOnly()) next = nextVisit(rule, next);
    addVisit(draft,rule,next);
  }, "Cadence updated.", () => openRecurring(id));
}
function snapshot(job) {
  const client = find("clients", job.clientId);
  return {jobId:job.id, clientId:client.id, customer:client.name, email:client.email, phone:client.phone,
    address:propertyOf(job)?.address || "", service:job.service};
}
function contractForm(id, jobId) {
  const contract = find("contracts", id);
  const job = find("jobs", contract?.jobId || jobId);
  const example = "Service: " + job.service + "\nScheduled: " + dayLabel(job.date) + "\nPrice: " + cash(job.price) +
    "\n\nScope: " + (job.notes || "Describe the work to be performed.") +
    "\n\nSample terms for the demo. Update scope and payment expectations before testing customer review.";
  modal("Draft service agreement", '<p class="muted">Use sample terms to test the signing experience.</p>' +
    textArea("Agreement text","terms",contract?.terms || example,"required rows=\"9\""), {label:"Save draft",save:form => {
      const contractId = id || uid();
      persist(draft => {
        if (find("contracts", id)?.sentAt) throw Error("A sent agreement is locked.");
        const doc = {id:contractId, ...snapshot(job), date:contract?.date || dateOnly(), terms:required(form,"terms","agreement text")};
        if (id) Object.assign(find("contracts", id),doc);
        else draft.contracts.unshift(doc);
      }, "Contract draft saved.", () => openContract(contractId));
    }});
}
function contractBody(contract) {
  return [
    "Precision Scapes LLC · Service agreement",
    contract.customer + "\n" + contract.address + "\n" + contract.service,
    contract.terms,
    contract.signedAt ? "Test signature: " + contract.signer + "\n" + new Date(contract.signedAt).toLocaleString("en-US", {timeZone:"America/Chicago"}) + " CT" : "",
  ].filter(Boolean).join("\n\n");
}
function openContract(id) {
  const contract = find("contracts", id);
  const actions = contract.sentAt ? (contract.signedAt ? "" : button("Open signing preview","contract-sign",id)) :
    button("Edit draft","contract-edit",id,"secondary") + button("Simulate sending","contract-send",id);
  modal("Service agreement", '<div>' + pill(contractStatus(contract)) + '</div><div class="document">' + html(contractBody(contract)) +
    '</div>' + (contract.sentAt ? '<p class="muted">Demo delivery: ' + html(contract.channel) + ' to ' + html(contract.recipient) + '.</p>' : "") +
    '<div class="actions">' + actions + button("Print / save PDF","contract-print",id,"secondary") + '</div>');
}
function sendDocument(collection, id) {
  const doc = find(collection, id);
  const channels = shareChannels.filter(channel => channel === "Text" ? doc.phone : doc.email);
  if (!channels.length) {
    modal("Add contact details", '<p>Update the client with a phone number or email, then reopen and save this draft to refresh the recipient.</p>' +
      button("Edit client","client-edit",doc.clientId,"secondary"));
    return;
  }
  const isContract = collection === "contracts";
  modal(isContract ? "Send test contract" : "Send test invoice", select("Delivery channel","channel",channels,channels[0]) +
    details([["Phone",doc.phone],["Email",doc.email]]) + '<p class="muted">This records a simulated delivery. No message leaves the demo.</p>',
    {label:"Simulate send",save:form => persist(() => {
      const document = find(collection,id);
      if (document.sentAt) throw Error("This document has already been sent.");
      document.channel = value(form,"channel");
      document.recipient = document.channel === "Text" ? document.phone : document.email;
      document.sentAt = new Date().toISOString();
    }, "Simulated delivery recorded.", () => isContract ? openContract(id) : openInvoice(id))});
}
function signContract(id) {
  const contract = find("contracts", id);
  modal("Customer signing preview", '<div class="document">' + html(contractBody(contract)) + '</div>' + input("Type your full name","signer","","required") +
    '<label class="check"><input type="checkbox" name="consent" required> I agree to sign this sample agreement electronically.</label>',
    {label:"Record test signature",save:form => persist(() => {
      const doc = find("contracts",id);
      if (!doc.sentAt || doc.signedAt) throw Error("This agreement is unavailable for test signing.");
      doc.signer = required(form,"signer","the signer’s name");
      doc.signedAt = new Date().toISOString();
    }, "Test signature saved.", () => openContract(id))});
}
function invoiceItem(item = {}) {
  return '<div class="invoice-row">' + input("Description","description",item.description,"required") +
    input("Qty","quantity",item.quantity || 1,'type="number" min="1" max="999" step="1" required') +
    moneyInput("Rate ($)","rate",item.price) +
    '<button type="button" class="close" data-action="remove-item" aria-label="Remove line item">×</button></div>';
}
function invoiceForm(id, jobId) {
  const invoice = find("invoices",id);
  const job = find("jobs",invoice?.jobId || jobId);
  const items = invoice?.items || [{description:job.service,quantity:1,price:job.price}];
  modal(invoice ? "Edit invoice draft" : "Create invoice", input("Payment due","due",invoice?.due || shifted(dateOnly(),14),'type="date" required') +
    '<div id="invoice-items">' + items.map(invoiceItem).join("") + '</div><div class="actions">' + button("+ Add line item","add-item","","secondary") + '</div>',
    {label:"Save invoice draft",save:form => {
      const invoiceId = id || uid();
      persist(draft => {
        if (job.status !== "Done" || (!id && invoiceFor(job.id))) throw Error("Choose a completed job without an invoice.");
        if (find("invoices",id)?.sentAt) throw Error("A sent invoice is locked.");
        const rates = form.getAll("rate");
        const quantities = form.getAll("quantity");
        const items = form.getAll("description").map((description,index) => {
          const quantity = Number(quantities[index]);
          if (!description.trim() || !Number.isInteger(quantity) || quantity < 1 || quantity > 999) throw Error("Check the line item description and quantity.");
          return {description:description.trim(),quantity,price:cents(rates[index].trim())};
        });
        if (!items.length || !sumInvoice(items)) throw Error("Add at least one billable line item.");
        const info = {...snapshot(job), items, due:value(form,"due")};
        if (invoice) Object.assign(find("invoices",id),info);
        else draft.invoices.unshift({id:invoiceId,number:"DEMO-" + String(draft.invoices.length + 1).padStart(3,"0"),date:dateOnly(),...info});
      }, "Invoice draft saved.", () => openInvoice(invoiceId));
    }});
}
function invoiceBody(invoice) {
  const charges = invoice.items.map(item => item.description + " · " + item.quantity + " × " + cash(item.price) + " = " + cash(item.quantity * item.price));
  return ["Precision Scapes LLC · " + invoice.number, invoice.customer + "\n" + invoice.address, "Due " + dayLabel(invoice.due),
    charges.join("\n"), "Total " + cash(sumInvoice(invoice.items)), "Status " + invoiceStatus(invoice)].join("\n\n");
}
function openInvoice(id) {
  const invoice = find("invoices",id);
  const status = invoiceStatus(invoice);
  const actions = invoice.sentAt ? (invoice.paidAt ? "" : button("Open payment preview","invoice-pay",id)) :
    button("Edit draft","invoice-edit",id,"secondary") + button("Simulate sending","invoice-send",id);
  modal(invoice.number, '<div>' + pill(status) + '</div><div class="document">' + html(invoiceBody(invoice)) + '</div>' +
    (invoice.sentAt ? '<p class="muted">Demo delivery: ' + html(invoice.channel) + ' to ' + html(invoice.recipient) + '.</p>' : "") +
    '<div class="actions">' + actions + button("Print / save PDF","invoice-print",id,"secondary") + '</div>');
}
function payInvoice(id) {
  const invoice = find("invoices",id);
  modal("Customer payment preview", '<div class="document">' + html(invoiceBody(invoice)) +
    '</div><p class="muted">Simulate payment in full without entering any billing information.</p>',
    {label:"Record test payment",save:() => persist(() => {
      const doc = find("invoices",id);
      if (!doc.sentAt || doc.paidAt) throw Error("This invoice is unavailable for test payment.");
      doc.paidAt = new Date().toISOString();
    }, "Test payment recorded.", () => openInvoice(id))});
}
function printDocument(body) {
  document.querySelector("#print-sheet").textContent = body + "\n\nSample document";
  window.print();
}
function navigate(page) {
  if (currentView !== page) window.scrollTo(0,0);
  currentView = page;
  history.replaceState(null, "", page === "overview" ? location.pathname : "#" + page);
  render();
}
const actions = {
  nav:navigate, close:() => editor.close(),
  lead:openLead, "lead-new":leadForm, "lead-status":updateLead, "lead-convert":convertLead,
  client:openClient, "client-new":() => clientForm(), "client-edit":clientForm, property:propertyForm,
  job:openJob, "job-new":clientId => jobForm("",clientId), "job-edit":jobForm, "job-complete":completeJob,
  "toggle-jobs":() => { showAllJobs = !showAllJobs; render(); },
  recurring:openRecurring, "recurring-new":recurringForm, "recurring-toggle":toggleRecurring,
  contract:openContract, "contract-new":id => contractForm("",id), "contract-edit":contractForm,
  "contract-send":id => sendDocument("contracts",id), "contract-sign":signContract,
  "contract-print":id => printDocument(contractBody(find("contracts",id))),
  invoice:openInvoice, "invoice-new":id => invoiceForm("",id), "invoice-edit":invoiceForm,
  "invoice-send":id => sendDocument("invoices",id), "invoice-pay":payInvoice,
  "invoice-print":id => printDocument(invoiceBody(find("invoices",id))),
  "add-item":() => document.querySelector("#invoice-items").insertAdjacentHTML("beforeend",invoiceItem()),
  "remove-item":(_id, source) => {
    if (document.querySelectorAll(".invoice-row").length > 1) source.closest(".invoice-row").remove();
    else alertUser("The invoice needs at least one line item.");
  },
};
document.addEventListener("click", event => {
  const source = event.target.closest("button[data-action]");
  if (!source) return;
  try {
    actions[source.dataset.action](source.dataset.id || "", source);
  } catch (error) {
    console.error(error);
    alertUser(error.message || "The demo could not save the change.");
  }
});
document.addEventListener("input", event => {
  if (event.target.id === "lead-search") {
    searchQuery = event.target.value;
    refreshLeads();
  }
});
document.addEventListener("change", event => {
  if (event.target.id === "lead-filter") {
    leadStatusFilter = event.target.value;
    refreshLeads();
  }
  if (event.target.matches("[data-pick-client]")) {
    const client = find("clients",event.target.value);
    editor.querySelector('[name="propertyId"]').innerHTML = options(client.properties.map(property => [property.id,property.address]));
  }
});
editor.addEventListener("submit", event => {
  event.preventDefault();
  try {
    formHandler(new FormData(event.target));
  } catch (error) {
    event.target.querySelector(".error").textContent = error.message;
  }
});
window.addEventListener("storage", event => {
  if (event.key !== STORAGE_KEY) return;
  state = readState();
  workingState = state;
  render();
});

const [, startPage, startLead] = location.hash.match(/^#([^/]+)(?:\/([a-f0-9-]+))?$/) || [];
if (navigation.some(([page]) => page === startPage)) currentView = startPage;
render();
if (currentView === "leads" && startLead && find("leads", startLead)) openLead(startLead);
