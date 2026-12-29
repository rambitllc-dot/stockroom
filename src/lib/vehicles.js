// Suggestions only — the fields are free text, so any make/model can be typed.
export const VEHICLES = {
  Acura: ["ILX", "Integra", "MDX", "RDX", "TLX"],
  Audi: ["A3", "A4", "A6", "Q3", "Q5", "Q7"],
  BMW: ["3 Series", "5 Series", "X1", "X3", "X5"],
  Buick: ["Enclave", "Encore", "Envision"],
  Cadillac: ["CTS", "Escalade", "XT4", "XT5"],
  Chevrolet: ["Blazer", "Camaro", "Colorado", "Equinox", "Malibu", "Silverado 1500", "Silverado 2500", "Silverado 3500", "Suburban", "Tahoe", "Traverse", "Trax"],
  Chrysler: ["300", "Pacifica"],
  Dodge: ["Challenger", "Charger", "Durango", "Grand Caravan", "Journey"],
  Fiat: ["500"],
  Ford: ["Bronco", "Edge", "Escape", "Expedition", "Explorer", "F-150", "F-250", "F-350", "Fusion", "Maverick", "Mustang", "Ranger", "Transit"],
  GMC: ["Acadia", "Canyon", "Sierra 1500", "Sierra 2500", "Terrain", "Yukon"],
  Honda: ["Accord", "Civic", "CR-V", "Fit", "HR-V", "Odyssey", "Pilot", "Ridgeline"],
  Hyundai: ["Accent", "Elantra", "Kona", "Palisade", "Santa Fe", "Sonata", "Tucson"],
  Infiniti: ["Q50", "QX60"],
  Isuzu: ["NPR"],
  Jeep: ["Cherokee", "Compass", "Gladiator", "Grand Cherokee", "Renegade", "Wrangler"],
  Kia: ["Forte", "K5", "Optima", "Rio", "Sorento", "Soul", "Sportage", "Telluride"],
  "Land Rover": ["Defender", "Discovery", "Range Rover"],
  Lexus: ["ES", "GX", "IS", "NX", "RX"],
  Lincoln: ["Aviator", "Corsair", "Navigator"],
  Mazda: ["CX-30", "CX-5", "CX-9", "Mazda3", "Mazda6", "MX-5 Miata"],
  "Mercedes-Benz": ["C-Class", "E-Class", "GLC", "GLE", "Sprinter"],
  Mini: ["Cooper"],
  Mitsubishi: ["Lancer", "Outlander"],
  Nissan: ["Altima", "Frontier", "Kicks", "Murano", "Pathfinder", "Rogue", "Sentra", "Titan", "Versa"],
  Porsche: ["Cayenne", "Macan"],
  Ram: ["1500", "2500", "3500", "ProMaster"],
  Subaru: ["Crosstrek", "Forester", "Impreza", "Legacy", "Outback", "WRX"],
  Tesla: ["Model 3", "Model S", "Model X", "Model Y"],
  Toyota: ["4Runner", "Camry", "Corolla", "Highlander", "Prius", "RAV4", "Sequoia", "Sienna", "Tacoma", "Tundra"],
  Volkswagen: ["Atlas", "Golf", "Jetta", "Passat", "Tiguan"],
  Volvo: ["XC40", "XC60", "XC90"],
};
export const MAKES = Object.keys(VEHICLES);

// 17 chars, no I / O / Q. Older vehicles may differ, so this only warns.
export const vinLooksValid = (v) => !v || /^[A-HJ-NPR-Z0-9]{17}$/i.test(v);

export const vehicleLabel = (v) =>
  v ? [v.year, v.make, v.model].filter(Boolean).join(" ") : "";
