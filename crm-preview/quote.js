import {dateOnly, updateState, serviceOptions} from "./demo-store.js";

const sampleRequests = {
  lawn: {
    services: ["Lawn care"],
    fields: {name:"Casey Reed", phone:"501-555-0141", email:"casey@example.com", address:"120 Sample Oak Dr, Searcy, AR 72143",
      propertyType:"Residential", frequency:"Biweekly", lotSize:"½ acre", condition:"Maintained",
      lawnServices:"Mow, trim and blow off walkways", heardFrom:"Google"},
  },
  lights: {
    services: ["Christmas lights"],
    fields: {name:"Taylor Hayes", phone:"501-555-0142", email:"taylor@example.com", address:"85 Sample Pine Ln, Cabot, AR 72023",
      propertyType:"Residential", stories:"Two stories", roofType:"Shingle", roofline:"About 100 ft",
      installWindow:"Week before Thanksgiving", style:"Warm white", areas:"Front roofline, ridgeline and driveway", budget:"$600–$900",
      heardFrom:"Referral", referral:"Sample neighbor", renewal:true},
  },
  project: {
    services: ["Sod installation", "Gutter cleaning"],
    fields: {name:"Morgan Wells", phone:"501-555-0143", email:"morgan@example.com", address:"44 Sample Cedar Ct, Judsonia, AR 72081",
      propertyType:"Residential", notes:"Quote about 400 square feet of sod in the backyard and cleaning the gutters on the house.", heardFrom:"Facebook"},
  },
};

const form = document.querySelector("#quote-form");
const formError = document.querySelector("#quote-error");
const success = document.querySelector("#quote-success");
const guide = document.querySelector(".quote-guide");
const lawnFields = document.querySelector("#lawn-fields");
const lightsFields = document.querySelector("#lights-fields");
const referralField = document.querySelector("#referral-field");

document.querySelector("#service-options").innerHTML = serviceOptions.map(([name, description]) =>
  '<label class="service-option"><input type="checkbox" name="services" value="' + name +
    '"><span><strong>' + name + '</strong><small>' + description + '</small></span></label>'
).join("");

function chosenServices() {
  return new FormData(form).getAll("services");
}

function updateConditionalFields() {
  const selected = chosenServices();
  lawnFields.hidden = lawnFields.disabled = !selected.includes("Lawn care");
  lightsFields.hidden = lightsFields.disabled = !selected.includes("Christmas lights");
  const referred = form.elements.heardFrom.value === "Referral";
  referralField.hidden = !referred;
  form.elements.referral.disabled = !referred;
}

function restoreForm() {
  form.hidden = guide.hidden = false;
  success.hidden = true;
  form.reset();
  formError.textContent = "";
  updateConditionalFields();
}

form.addEventListener("change", event => {
  if (["services", "heardFrom"].includes(event.target.name)) updateConditionalFields();
});
guide.addEventListener("click", event => {
  const sample = sampleRequests[event.target.closest("button")?.dataset.sample];
  if (!sample) return;
  restoreForm();
  for (const option of form.elements.services) option.checked = sample.services.includes(option.value);
  for (const [key, value] of Object.entries(sample.fields)) {
    if (key === "renewal") form.elements[key].checked = value;
    else form.elements[key].value = value;
  }
  updateConditionalFields();
  form.elements.name.focus();
});

form.addEventListener("submit", event => {
  event.preventDefault();
  formError.textContent = "";
  const data = new FormData(form);
  const services = data.getAll("services");
  const photos = Array.from(form.elements.photos.files);
  const fields = ["name", "phone", "email", "address", "propertyType", "frequency", "lotSize", "condition", "lawnServices",
    "stories", "roofType", "roofline", "installWindow", "style", "budget", "areas", "renewal", "notes", "heardFrom", "referral"];
  const record = Object.fromEntries(fields.map(key => [key, String(data.get(key) || "").trim()]));
  if (!services.length) {
    formError.textContent = "Choose at least one service.";
    form.elements.services[0].focus();
    return;
  }
  if (!record.name || !record.address || record.phone.replace(/\D/g, "").length < 10) {
    formError.textContent = "Enter your name, property address, and a phone number with at least 10 digits.";
    return;
  }
  if (photos.length > 4 || photos.some(photo => !photo.type.startsWith("image/"))) {
    formError.textContent = "Choose up to four image files.";
    return;
  }
  const id = crypto.randomUUID();
  const reference = "PS-" + id.slice(0,8).toUpperCase();
  const lead = {...record, id, reference, status:"New", source:"Website", intake:"quote-preview", date:dateOnly(),
    receivedAt:new Date().toISOString(), service:services.join(", "), requestedServices:services,
    photoCount:photos.length, photoNames:photos.map(photo => photo.name)};
  try {
    updateState(draft => draft.leads.unshift(lead));
  } catch (error) {
    console.error(error);
    formError.textContent = "The browser could not save your request. Check that site storage is enabled, then try again.";
    return;
  }
  form.hidden = guide.hidden = true;
  success.hidden = false;
  document.querySelector("#quote-summary").textContent = lead.name + " · " + lead.service + " · " + reference;
  document.querySelector("#open-lead").href = "./#leads/" + id;
  document.querySelector("#success-title").focus();
});
document.querySelector("#another-request").addEventListener("click", () => {
  restoreForm();
  form.elements.services[0].focus();
});
