export const STORAGE_KEY = "precision-scapes-crm-demo-v1";

const todayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone:"America/Chicago", year:"numeric", month:"2-digit", day:"2-digit",
});

export function dateOnly() {
  const parts = Object.fromEntries(todayFormatter.formatToParts(new Date()).map(p => [p.type, p.value]));
  return [parts.year, parts.month, parts.day].join("-");
}
export function shifted(date, days) {
  const value = new Date(date + "T00:00:00Z");
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}
function seed() {
  const day = dateOnly();
  return {
    leads: [
      { id:"l1", name:"Maya Brooks", phone:"501-555-0101", email:"maya@example.com", address:"124 Sample Oak Dr, Searcy, AR", service:"Lights", frequency:"", notes:"Warm white lights along the front roofline. Please quote installation and takedown.", source:"Website", status:"New", date:day, propertyType:"Single-story house", roofType:"Shingle", roofline:"85 ft", budget:"$400–$600", areas:"Front roofline", style:"Warm white", photoCount:2 },
      { id:"l2", name:"Evan Murphy", phone:"501-555-0102", email:"evan@example.com", address:"39 Sample Meadow Ln, Judsonia, AR", service:"Lawn", frequency:"Biweekly", notes:"Back gate is 48 inches wide. Wants mowing, edging and cleanup.", source:"Referral", status:"Contacted", date:shifted(day,-1), propertyType:"Residential", lotSize:"½ acre", condition:"Maintained", lawnServices:"Mow, edge and blow off paths" },
      { id:"l3", name:"Nora Patel", phone:"501-555-0103", email:"nora@example.com", address:"810 Sample Willow St, Searcy, AR", service:"Lawn and lights", frequency:"Weekly", notes:"Interested in mowing and a separate lights quote.", source:"Website", status:"Quoted", date:shifted(day,-2) },
    ],
    clients:[
      { id:"c1", name:"Riley Morgan", email:"riley@example.com", phone:"501-555-0111", notes:"Prefers email.", properties:[{id:"p1", address:"208 Sample Cedar Ct, Searcy, AR", lotSize:"¼ acre", notes:"Enter from the side gate."}] },
      { id:"c2", name:"Jordan Ellis", email:"jordan@example.com", phone:"501-555-0112", notes:"", properties:[{id:"p2", address:"18 Sample Pine Ave, Searcy, AR", lotSize:"", notes:""}] },
    ],
    jobs:[
      { id:"j1", clientId:"c1", propertyId:"p1", service:"Mowing", date:shifted(day,1), occurrence:shifted(day,1), ruleId:"r1", status:"Scheduled", price:6500, notes:"Mow, edge and blow off walkways." },
      { id:"j2", clientId:"c2", propertyId:"p2", service:"Lights install", date:shifted(day,3), status:"Scheduled", price:42500, notes:"Front roofline, warm white." },
      { id:"j3", clientId:"c1", propertyId:"p1", service:"Landscaping", date:shifted(day,-3), completedDate:shifted(day,-3), status:"Done", price:18000, notes:"Fall cleanup and mulch touch-up." },
    ],
    recurring:[{ id:"r1", clientId:"c1", propertyId:"p1", service:"Mowing", frequency:"Biweekly", active:true, anchorDay:Number(shifted(day,1).slice(-2)), price:6500, notes:"Mow, edge and blow off walkways." }],
    contracts:[],
    invoices:[],
  };
}

export function readState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  return raw ? JSON.parse(raw) : seed();
}

export function updateState(change) {
  const state = readState();
  change(state);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  return state;
}

export const serviceOptions = [
  ["Lawn care", "One-time mowing or recurring visits"],
  ["Christmas lights", "Design, installation and takedown"],
  ["Sod installation", "New lawns and bare patches"],
  ["Landscaping", "Beds, planting and yard projects"],
  ["Gutter cleaning", "Clear leaves and debris"],
];
