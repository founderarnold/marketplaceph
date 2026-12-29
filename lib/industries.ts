import type { SellerType } from "@/lib/domain";

/**
 * What buyers need to know, per industry (owner, 29 Dec 2026: "accommodate all types of products and services").
 * One template per kind of offer. The listing's category picks the template; the store's main category picks the store's.
 * Used by the store and listing forms, the storefront, listing cards, the listing page and the search filters, so a field
 * added here shows up everywhere. Values are stored in listings.details / stores.details (public).
 * Sources and reasons: docs/INDUSTRY_LISTING_RESEARCH.md. Pure, so the tests run it directly.
 */
export type Text = readonly [en: string, fil: string];
type Option = readonly [value: string, en: string, fil?: string];
export type DetailField = {
  key: string;
  label: Text;
  /** Label for buyers, when the form asks a question. */
  shows?: Text;
  type: "text" | "number" | "select" | "multi";
  options?: readonly Option[];
  /** Shown after a number: "120 sqm". */
  unit?: string;
  ph?: string;
  hint?: Text;
  required?: boolean;
  /** Goes under "More details (optional)" in the form. */
  more?: boolean;
  /** Shown on listing cards (first three that are filled in). */
  card?: boolean;
  /** Becomes a search filter: a choice for a select, a minimum for a number. */
  filter?: boolean;
  /** Only for these sub-categories (the part of the slug after "--") / for all but these. */
  only?: readonly string[];
  not?: readonly string[];
  /** Only when another field has one of these values. */
  when?: readonly [key: string, values: readonly string[]];
  /** Whole numbers only, for example a year. Printed without a comma when `plain`. */
  int?: boolean;
  plain?: boolean;
  min?: number;
  max?: number;
};

/** goods = shipped or picked up; the others are seen, booked or applied for. Decides the wording and the buttons. */
export type Scope = "goods" | "service" | "property" | "vehicle" | "opportunity";
export type Part = "condition" | "qty" | "moq" | "tiers";
export type Template = {
  scope: Scope;
  /** Example for "What are you selling?" */
  example: string;
  photos: Text;
  units: readonly string[];
  /** Parts of the listing form that make no sense here. */
  hide?: readonly Part[];
  fields: readonly DetailField[];
  storeFields?: readonly DetailField[];
};

const YES_NO: readonly Option[] = [["yes", "Yes", "Oo"], ["no", "No", "Hindi"]];
const NEGOTIABLE: readonly Option[] = [["fixed", "Fixed", "Fixed"], ["negotiable", "Negotiable", "Puwedeng tawaran"]];

const brand = (o: Partial<DetailField> = {}): DetailField => ({ key: "brand", label: ["Brand", "Brand"], type: "text", ph: "Write \"No brand\" if none", ...o });
const model = (o: Partial<DetailField> = {}): DetailField => ({ key: "model", label: ["Model", "Model"], type: "text", ...o });
const size = (o: Partial<DetailField> = {}): DetailField => ({ key: "size", label: ["Size or dimensions", "Sukat"], type: "text", ph: "60 x 40 x 75 cm", ...o });
const material = (o: Partial<DetailField> = {}): DetailField => ({ key: "material", label: ["Material", "Materyales"], type: "text", ...o });
const colors = (o: Partial<DetailField> = {}): DetailField => ({ key: "colors", label: ["Colors available", "Mga kulay"], type: "text", ph: "Black, white, navy", ...o });
const warranty = (o: Partial<DetailField> = {}): DetailField => ({ key: "warranty", label: ["Warranty", "Warranty"], type: "text", ph: "7 days replacement, 1 year service", ...o });
const inclusions = (o: Partial<DetailField> = {}): DetailField => ({ key: "inclusions", label: ["What is included", "Ano ang kasama"], type: "text", ph: "List what the buyer gets", ...o });
const leadTime = (o: Partial<DetailField> = {}): DetailField => ({ key: "lead_time", label: ["Time to prepare or deliver", "Gaano katagal ihanda o i-deliver"], type: "text", ph: "2 to 3 days", ...o });
const area = (o: Partial<DetailField> = {}): DetailField => ({ key: "service_area", label: ["Areas you serve", "Mga lugar na sineserbisyuhan"], type: "text", ph: "Pampanga, Bulacan, Metro Manila", ...o });
const issues = (o: Partial<DetailField> = {}): DetailField => ({ key: "known_issues", label: ["Known defects or repairs needed", "Mga sira o kailangang ayusin"], type: "text", ph: "Write \"None\" if there are none", hint: ["Honest details avoid returns and disputes.", "Iwas balik at away ang tapat na detalye."], ...o });
const origin = (o: Partial<DetailField> = {}): DetailField => ({ key: "origin", label: ["Where it is made or grown", "Saan ginawa o inani"], type: "text", ph: "Guagua, Pampanga", ...o });
const booking = (o: Partial<DetailField> = {}): DetailField => ({ key: "booking", label: ["How far ahead to book", "Gaano kaaga dapat mag-book"], type: "text", ph: "At least 2 weeks before", ...o });
const terms = (o: Partial<DetailField> = {}): DetailField => ({ key: "payment_terms", label: ["Payment terms", "Paraan ng bayad"], type: "text", ph: "50% down, balance on completion", ...o });
const mode: DetailField = { key: "mode", label: ["How the service is done", "Paano ginagawa ang serbisyo"], type: "select", filter: true, card: true, options: [["onsite", "At the customer's place", "Sa lugar ng customer"], ["shop", "At our office or shop", "Sa opisina o shop namin"], ["online", "Online", "Online"], ["both", "Online or in person", "Online o personal"]] };

const FOOD: Template = {
  scope: "goods", example: "Dried Mango 100g pack",
  photos: ["Show the front of the pack, the label with ingredients and expiry, and the food itself.", "Ipakita ang harap ng pack, ang label na may sangkap at expiry, at ang mismong pagkain."],
  units: ["pack", "pc", "kg", "g", "bottle", "box", "tray", "dozen", "sack", "order"], hide: ["condition"],
  fields: [
    { key: "net_content", label: ["Net weight, volume or servings", "Timbang, dami o ilang tao"], type: "text", ph: "100 g, 1 L, good for 10", required: true, card: true },
    { key: "shelf_life", label: ["Expiry or shelf life", "Expiry o gaano katagal bago masira"], type: "text", ph: "6 months, or best before Mar 2027", required: true, card: true },
    { key: "storage", label: ["How to store", "Paano iimbak"], type: "select", options: [["room", "Room temperature", "Room temperature"], ["chilled", "Keep chilled", "Ilagay sa ref"], ["frozen", "Keep frozen", "Ilagay sa freezer"], ["fresh", "Eat right away", "Kainin agad"]] },
    { key: "ingredients", label: ["Ingredients", "Mga sangkap"], type: "text", max: 600, ph: "Mango, sugar" },
    { key: "allergens", label: ["Contains (allergens)", "May halong (allergens)"], type: "multi", options: [["none", "None of these", "Wala sa mga ito"], ["milk", "Milk", "Gatas"], ["egg", "Egg", "Itlog"], ["peanut", "Peanut", "Mani"], ["nuts", "Tree nuts", "Ibang mani (nuts)"], ["soy", "Soy", "Soy"], ["wheat", "Wheat / gluten", "Trigo / gluten"], ["fish", "Fish", "Isda"], ["shellfish", "Shrimp, crab, shellfish", "Hipon, alimango, shellfish"], ["sesame", "Sesame", "Linga"]] },
    brand({ more: true }),
    { key: "flavor", label: ["Flavors or variants", "Mga flavor o variant"], type: "text", more: true },
    { key: "certs", label: ["Certificates you can show", "Mga sertipikong maipapakita"], type: "multi", more: true, options: [["fda", "FDA registered (CPR)"], ["lto", "FDA License to Operate"], ["halal", "Halal"], ["sanitary", "Sanitary permit"], ["organic", "Organic certified"], ["nmis", "NMIS (meat)"]] },
    { key: "fda_no", label: ["FDA registration number", "FDA registration number"], type: "text", more: true, ph: "FR-", hint: ["Packed food usually needs one. Leave empty if you have none.", "Karaniwang kailangan ito ng nakabalot na pagkain. Iwanang blangko kung wala."] },
    leadTime({ more: true }), origin({ more: true }),
  ],
  storeFields: [
    { key: "min_order", label: ["Smallest order for delivery", "Pinakamaliit na order para i-deliver"], type: "text", ph: "₱500, or 10 packs" },
    leadTime(),
    { key: "permits", label: ["Food permits", "Mga permit sa pagkain"], type: "text", ph: "Sanitary permit, FDA LTO no." },
  ],
};

const FASHION: Template = {
  scope: "goods", example: "Linen polo barong, men's",
  photos: ["Show front, back, a close-up of the fabric, and a size chart.", "Ipakita ang harap, likod, malapitan ng tela, at size chart."],
  units: ["pc", "pair", "set", "dozen", "yard"],
  fields: [
    { key: "sizes", label: ["Sizes available", "Mga size"], type: "text", ph: "S, M, L, XL, 36 to 42, or One size", required: true, card: true, not: ["textile-and-fabrics", "watches", "jewelry", "fashion-jewelry", "wallets", "hair-accessories", "eyewear", "sunglasses", "handmade-accessories", "fashion-accessories", "handbags", "backpacks", "travel-bags", "scarves"] },
    { key: "for", label: ["For", "Para sa"], type: "select", filter: true, options: [["women", "Women", "Babae"], ["men", "Men", "Lalaki"], ["unisex", "Unisex", "Unisex"], ["girls", "Girls", "Batang babae"], ["boys", "Boys", "Batang lalaki"], ["baby", "Baby", "Sanggol"]] },
    colors(), material({ label: ["Fabric or material", "Tela o materyales"], ph: "100% cotton" }),
    { key: "size_chart", label: ["Measurements", "Eksaktong sukat"], type: "text", more: true, ph: "M: chest 40 in, length 28 in" },
    brand({ more: true }),
    { key: "care", label: ["How to wash or care for it", "Paano labhan o alagaan"], type: "text", more: true },
    { key: "custom", label: ["Can be customized", "Puwedeng ipa-customize"], type: "select", options: YES_NO, more: true }, issues({ more: true }),
  ],
};

const BEAUTY: Template = {
  scope: "goods", example: "Aloe vera soap 135g",
  photos: ["Show the front, the ingredients label, the FDA notification number and the expiry date.", "Ipakita ang harap, label ng sangkap, FDA notification number at expiry."],
  units: ["pc", "bottle", "set", "box", "pack"], hide: ["condition"],
  fields: [
    { key: "net_content", label: ["Net weight, volume or count", "Timbang, dami o bilang"], type: "text", ph: "135 g, 60 capsules", required: true, card: true },
    { key: "shelf_life", label: ["Expiry", "Expiry"], type: "text", ph: "Dec 2027", card: true },
    { key: "fda_no", label: ["FDA notification or registration number", "FDA notification o registration number"], type: "text", hint: ["Cosmetics, vitamins and medical items need one before they are sold.", "Kailangan ito ng cosmetics, vitamins at medical items bago ibenta."] },
    { key: "skin_type", label: ["Best for", "Bagay sa"], type: "text", ph: "Oily skin, dry hair, all types" },
    { key: "ingredients", label: ["Main ingredients", "Pangunahing sangkap"], type: "text", max: 600 },
    { key: "usage", label: ["How to use", "Paano gamitin"], type: "text", max: 600, more: true }, brand({ more: true }),
    { key: "warnings", label: ["Warnings", "Mga babala"], type: "text", more: true, ph: "For external use only" }, origin({ more: true }),
  ],
};

const GADGET: Template = {
  scope: "goods", example: "Samsung Galaxy A15 128GB",
  photos: ["Show the front, back, the model or serial label (cover part of the serial), and everything in the box.", "Ipakita ang harap, likod, label ng model (takpan ang ibang bahagi ng serial), at lahat ng laman ng box."],
  units: ["pc", "set", "unit", "box"],
  fields: [
    brand({ required: true, card: true }), model({ required: true, card: true }),
    { key: "specs", label: ["Main specs", "Pangunahing specs"], type: "text", max: 600, ph: "8GB RAM, 256GB, 6.5 inch" },
    warranty(), inclusions({ label: ["What is in the box", "Laman ng box"], ph: "Unit, charger, manual" }), issues(),
    { key: "compatible", label: ["Works with", "Compatible sa"], type: "text", more: true, ph: "iPhone 15, USB-C laptops" },
    { key: "power", label: ["Power or voltage", "Power o voltage"], type: "text", more: true, ph: "220V, 1.5 HP" },
    colors({ more: true }), size({ more: true }),
    { key: "usage_age", label: ["How long it was used", "Gaano katagal ginamit"], type: "text", more: true, ph: "8 months, for used items" },
  ],
};

const HOME: Template = {
  scope: "goods", example: "Narra dining table, 6 seats",
  photos: ["Show the whole item, a close-up of the material, and something beside it for size.", "Ipakita ang buong item, malapitan ng materyales, at isang bagay sa tabi para makita ang laki."],
  units: ["pc", "set", "pair", "box"],
  fields: [
    size({ required: true, card: true }), material({ card: true }), colors(),
    { key: "assembly", label: ["Assembly", "Pag-assemble"], type: "select", options: [["ready", "Ready to use", "Handa nang gamitin"], ["buyer", "Buyer assembles", "Buyer ang mag-a-assemble"], ["free", "We assemble for free", "Libreng assemble"], ["paid", "We assemble for a fee", "May bayad ang assemble"]] },
    warranty({ more: true }), brand({ more: true }), leadTime({ more: true }),
    { key: "custom", label: ["Can be made to your size", "Puwedeng ipagawa ayon sa sukat"], type: "select", options: YES_NO, more: true }, issues({ more: true }),
  ],
};

const KIDS: Template = {
  scope: "goods", example: "Wooden building blocks, 50 pcs",
  photos: ["Show the item, the age label and any small parts.", "Ipakita ang item, ang label ng edad at ang maliliit na parts."],
  units: ["pc", "set", "pack", "box"],
  fields: [
    { key: "age_range", label: ["For what age", "Para sa anong edad"], type: "text", ph: "3 years and up", required: true, card: true },
    brand(), size(), material(),
    { key: "safety", label: ["Safety marks or warnings", "Safety marks o babala"], type: "text", ph: "Small parts, not for under 3" }, inclusions({ more: true }), colors({ more: true }), issues({ more: true }),
  ],
};

const VEHICLE: Template = {
  scope: "vehicle", example: "2019 Toyota Vios 1.3 E automatic",
  photos: ["Show all four sides, the inside, the odometer, the engine and any damage. Cover the plate if you want.", "Ipakita ang apat na gilid, loob, odometer, makina at anumang sira. Puwedeng takpan ang plaka."],
  units: ["unit"], hide: ["qty", "moq", "tiers"],
  fields: [
    { key: "make", label: ["Make", "Brand ng sasakyan"], type: "text", ph: "Toyota", required: true },
    model({ ph: "Vios 1.3 E", required: true }),
    { key: "year", label: ["Year model", "Year model"], type: "number", int: true, plain: true, min: 1950, max: 2100, required: true, card: true, filter: true },
    { key: "mileage", label: ["Mileage", "Natakbo"], type: "number", int: true, unit: "km", max: 3_000_000, card: true },
    { key: "transmission", label: ["Transmission", "Transmission"], type: "select", card: true, filter: true, options: [["automatic", "Automatic"], ["manual", "Manual"], ["cvt", "CVT"], ["none", "Not applicable", "Wala"]] },
    { key: "fuel", label: ["Fuel", "Gasolina o iba pa"], type: "select", filter: true, options: [["gasoline", "Gasoline"], ["diesel", "Diesel"], ["hybrid", "Hybrid"], ["electric", "Electric"]] },
    { key: "papers", label: ["OR/CR papers", "OR/CR"], type: "select", options: [["complete", "Complete, under the seller's name", "Kumpleto, nakapangalan sa seller"], ["open_deed", "Complete, not yet transferred to the seller", "Kumpleto, hindi pa nalipat sa seller"], ["encumbered", "Still financed (encumbered)", "Hinuhulugan pa (encumbered)"], ["brand_new", "Brand new, papers to follow", "Brand new, isusunod ang papeles"], ["not_needed", "No registration needed", "Hindi kailangan ng rehistro"]] },
    issues(),
    { key: "registered_until", label: ["Registered until", "Rehistrado hanggang"], type: "text", more: true, ph: "June 2027" },
    { key: "plate_ending", label: ["Plate number ends in", "Dulo ng plaka"], type: "text", more: true, ph: "7", hint: ["Last digit only, for number coding.", "Huling numero lang, para sa coding."] },
    { key: "owners", label: ["Number of owners", "Pang-ilang may-ari"], type: "text", more: true, ph: "1st owner" }, colors({ label: ["Color", "Kulay"], more: true, ph: "Pearl white" }),
    { key: "history", label: ["Accident, flood and repair history", "Aksidente, baha at pagpapaayos"], type: "text", more: true, ph: "No accident, not flooded" },
    { key: "price_terms", label: ["Is the price fixed?", "Fixed ba ang presyo?"], shows: ["Price is", "Ang presyo ay"], type: "select", options: NEGOTIABLE, more: true }, terms({ ph: "Cash, or bank financing", more: true }),
  ],
};

const PARTS: Template = {
  scope: "goods", example: "Brake pads, Honda Click 125",
  photos: ["Show the part, the part number and the box.", "Ipakita ang piyesa, part number at box."],
  units: ["pc", "set", "pair", "liter", "box"],
  fields: [
    { key: "fits", label: ["Fits what vehicle", "Para sa anong sasakyan"], type: "text", ph: "Honda Click 125, 2018 to 2023", required: true, card: true },
    brand({ card: true }), { key: "part_no", label: ["Part number", "Part number"], type: "text" },
    { key: "part_type", label: ["Original or replacement", "Original o replacement"], type: "select", options: [["genuine", "Genuine (OEM)"], ["replacement", "Replacement", "Replacement"], ["surplus", "Surplus / used", "Surplus / used"]] },
    size({ more: true }), warranty({ more: true }), { key: "install", label: ["Installation", "Pagkabit"], type: "text", more: true, ph: "Free at our shop" }, issues({ more: true }),
  ],
};

const PETS: Template = {
  scope: "goods", example: "Adult dog food, beef, 5kg",
  photos: ["Show the pack, the label and the expiry date.", "Ipakita ang pack, label at expiry."],
  units: ["pc", "pack", "bag", "kg", "sack", "set"], hide: ["condition"],
  fields: [
    { key: "pet_for", label: ["For what animal", "Para sa anong hayop"], type: "text", ph: "Adult dogs, all breeds", required: true, card: true },
    { key: "net_content", label: ["Net weight or size", "Timbang o sukat"], type: "text", ph: "5 kg", card: true }, brand(),
    { key: "shelf_life", label: ["Expiry", "Expiry"], type: "text" }, { key: "ingredients", label: ["Ingredients or material", "Sangkap o materyales"], type: "text", max: 600, more: true },
    { key: "usage", label: ["How to use or feed", "Paano gamitin o ipakain"], type: "text", more: true },
  ],
};

const DIGITAL: Template = {
  scope: "goods", example: "Sari-sari store inventory template (Excel)",
  photos: ["Show screenshots of what the buyer will get.", "Ipakita ang screenshots ng makukuha ng buyer."],
  units: ["file", "license", "course", "month", "year"], hide: ["condition", "qty", "moq"],
  fields: [
    { key: "format", label: ["Format", "Format"], type: "text", ph: "PDF, Excel, video lessons", required: true, card: true },
    { key: "delivery", label: ["How the buyer gets it", "Paano matatanggap ng buyer"], type: "text", ph: "Download link by chat within 1 hour", required: true },
    { key: "license", label: ["License or access", "License o access"], type: "text", ph: "1 user, lifetime access", card: true }, inclusions(),
    { key: "requires", label: ["What the buyer needs", "Kailangan ng buyer"], type: "text", more: true, ph: "Laptop with Microsoft Excel" },
    { key: "refund", label: ["Refund rule", "Patakaran sa refund"], type: "text", more: true }, { key: "support", label: ["Help after buying", "Tulong pagkabili"], type: "text", more: true },
  ],
};

const GIFTS: Template = {
  scope: "goods", example: "Personalized ceramic mug with logo",
  photos: ["Show finished samples you made, not only the design.", "Ipakita ang mga gawa na ninyong sample, hindi lang design."],
  units: ["pc", "set", "box", "dozen", "bouquet"],
  fields: [
    { key: "custom", label: ["What can be personalized", "Ano ang puwedeng ipa-personalize"], type: "text", ph: "Name, photo, logo, color", card: true }, leadTime({ required: true, card: true }),
    { key: "customer_sends", label: ["What the buyer must send", "Ano ang ipapadala ng buyer"], type: "text", ph: "Logo in PNG, names, event date" }, size(), material(), inclusions({ more: true }), colors({ more: true }),
    { key: "rush", label: ["Rush orders", "Rush order"], type: "text", more: true, ph: "Yes, add 20%" },
  ],
};

const AGRI: Template = {
  scope: "goods", example: "Carabao mango, export grade",
  photos: ["Show today's harvest or stock, a close-up, and how it is packed.", "Ipakita ang ani o stock ngayon, malapitan, at kung paano nakabalot."],
  units: ["kg", "sack", "crate", "ton", "tray", "head", "pc", "bundle", "liter", "seedling"], hide: ["condition"],
  fields: [
    { key: "variety", label: ["Variety, breed or type", "Barayti, lahi o uri"], type: "text", ph: "Jasmine rice, Landrace pig", required: true, card: true },
    { key: "grade", label: ["Grade or quality", "Grade o kalidad"], type: "text", ph: "Well-milled, export grade", card: true }, origin(),
    { key: "harvest", label: ["Harvest or available dates", "Kailan ang ani o available"], type: "text", ph: "Harvested weekly, March to June" },
    { key: "supply", label: ["How much you can supply", "Gaano karami ang kayang i-supply"], type: "text", ph: "2 tons a week", card: true },
    { key: "age_weight", label: ["Age and weight", "Edad at timbang"], type: "text", ph: "5 months, 90 kg live weight", only: ["livestock", "poultry", "aquaculture"] },
    { key: "health", label: ["Vaccines and health papers", "Bakuna at health papers"], type: "text", ph: "Vaccinated, with veterinary health certificate", only: ["livestock", "poultry"] },
    { key: "packing", label: ["How it is packed", "Paano nakabalot"], type: "text", ph: "25 kg sacks", more: true },
    { key: "reg_no", label: ["Government registration number", "Government registration number"], type: "text", more: true, only: ["fertilizers", "pesticides-and-crop-protection", "feeds", "veterinary-farm-supplies", "seeds-and-seedlings", "farm-inputs"], hint: ["Fertilizers and pesticides must be registered with the FPA.", "Dapat rehistrado sa FPA ang abono at pestisidyo."] },
    { key: "certs", label: ["Certificates you can show", "Mga sertipikong maipapakita"], type: "multi", more: true, options: [["organic", "Organic / PGS"], ["gap", "PhilGAP"], ["halal", "Halal"], ["nmis", "NMIS (meat)"], ["coop", "Cooperative member", "Miyembro ng kooperatiba"]] },
    { key: "shelf_life", label: ["Shelf life", "Gaano katagal bago masira"], type: "text", more: true },
  ],
  storeFields: [{ key: "capacity", label: ["How much you can supply", "Gaano karami ang kayang i-supply"], type: "text", ph: "5 tons a month" }, { key: "certs_text", label: ["Farm or coop registration", "Rehistro ng farm o kooperatiba"], type: "text", ph: "RSBSA, CDA, PhilGAP" }],
};

const BUILD: Template = {
  scope: "goods", example: "Deformed steel bar 10mm x 6m, Grade 40",
  photos: ["Show the item, the size or grade mark, and the stock.", "Ipakita ang item, marka ng size o grade, at ang stock."],
  units: ["pc", "bag", "box", "sheet", "meter", "length", "cubic meter", "kg", "gallon", "set"],
  fields: [
    size({ label: ["Size and thickness", "Sukat at kapal"], ph: "10 mm x 6 m", required: true, card: true }), { key: "grade", label: ["Grade or type", "Grade o uri"], type: "text", ph: "Grade 40, Type 1", card: true }, brand(), material(),
    { key: "standard", label: ["PS or ICC mark", "PS o ICC mark"], type: "select", options: [["ps", "PS mark"], ["icc", "ICC sticker"], ["none", "None", "Wala"], ["not_needed", "Not required for this item", "Hindi kailangan sa item na ito"]], hint: ["Cement, steel bars, wires and many electrical items need one.", "Kailangan ito ng semento, bakal, wire at maraming electrical item."] },
    { key: "coverage", label: ["Coverage", "Nasasakop"], type: "text", more: true, ph: "1 gallon covers 25 sqm" }, { key: "delivery", label: ["Delivery to site", "Delivery sa site"], type: "text", more: true, ph: "Free within 10 km for ₱10,000 and up" }, colors({ more: true }), warranty({ more: true }), issues({ more: true }),
  ],
};

const PRINT: Template = {
  scope: "goods", example: "Kraft pouch with window, 100 pcs",
  photos: ["Show finished samples and a photo with a ruler or hand for size.", "Ipakita ang tapos na sample at litratong may ruler o kamay para sa laki."],
  units: ["pc", "pack", "roll", "sheet", "sq ft", "box", "set"], hide: ["condition"],
  fields: [
    size({ required: true, card: true }), material({ ph: "Kraft paper, 13 oz tarpaulin", card: true }), leadTime({ card: true }),
    { key: "print", label: ["Printing", "Pag-print"], type: "select", options: [["plain", "Plain, no print", "Plain, walang print"], ["logo", "With your logo", "May logo mo"], ["full", "Full color print", "Full color"], ["both", "Plain or printed", "Plain o may print"]] },
    { key: "file", label: ["File the buyer must send", "File na ipapadala ng buyer"], type: "text", ph: "PDF or AI, 300 dpi" }, { key: "layout", label: ["Layout or design help", "Tulong sa layout o design"], type: "text", ph: "Free layout, 2 revisions", more: true },
    { key: "food_safe", label: ["Food safe", "Ligtas sa pagkain"], type: "select", options: YES_NO, more: true }, { key: "sample", label: ["Sample", "Sample"], type: "text", ph: "₱100, deducted from the order", more: true },
  ],
};

const EQUIPMENT: Template = {
  scope: "goods", example: "2-deck gas oven, 4 trays",
  photos: ["Show all sides, the name plate with model and power, and the unit running if you can.", "Ipakita lahat ng gilid, name plate na may model at power, at habang umaandar kung kaya."],
  units: ["unit", "pc", "set"],
  fields: [
    brand({ required: true, card: true }), model(), { key: "capacity", label: ["Capacity or output", "Kapasidad"], type: "text", ph: "4 trays, 50 kg per hour", card: true },
    { key: "power", label: ["Power or fuel", "Power o gasolina"], type: "text", ph: "220V single phase, LPG", card: true }, size(), warranty(), issues(),
    { key: "install", label: ["Installation and training", "Pagkabit at training"], type: "text", more: true, ph: "Free within Metro Manila" }, { key: "parts", label: ["Spare parts and after-sales", "Piyesa at after-sales"], type: "text", more: true }, material({ more: true, ph: "Stainless 304" }), inclusions({ more: true }),
  ],
  storeFields: [{ key: "after_sales", label: ["After-sales service", "After-sales na serbisyo"], type: "text", ph: "Own technicians, parts in stock" }],
};

const B2B: Template = {
  scope: "goods", example: "Private label coffee, 100g pouch",
  photos: ["Show the product, the factory or warehouse, and the packing.", "Ipakita ang produkto, pabrika o warehouse, at packing."],
  units: ["pc", "kg", "box", "carton", "sack", "ton", "liter", "roll", "set"], hide: ["condition"],
  fields: [
    { key: "specs", label: ["Specifications", "Specifications"], type: "text", max: 600, ph: "Material, size, grade", required: true }, leadTime({ label: ["Production time", "Tagal ng paggawa"], ph: "15 days after sample approval", required: true, card: true }),
    { key: "capacity", label: ["How much you can supply", "Gaano karami ang kayang i-supply"], type: "text", ph: "10,000 pcs a month", card: true },
    { key: "custom", label: ["Your own label or design", "Sariling label o design"], type: "select", filter: true, options: [["oem", "Yes, your label on our product (private label)", "Oo, label mo sa produkto namin"], ["odm", "Yes, made to your formula or design", "Oo, ayon sa formula o design mo"], ["both", "Both", "Pareho"], ["no", "No", "Hindi"]] },
    { key: "sample", label: ["Samples", "Sample"], type: "text", ph: "₱500 per sample, 3 days" }, terms({ ph: "50% down, 50% before delivery" }),
    { key: "packing", label: ["Packing", "Packing"], type: "text", more: true, ph: "24 pcs per carton" }, origin({ more: true }),
    { key: "certs_text", label: ["Certificates and permits", "Sertipiko at permit"], type: "text", more: true, ph: "FDA LTO, ISO 9001, Halal" }, warranty({ more: true }),
  ],
  storeFields: [{ key: "capacity", label: ["How much you can supply", "Gaano karami ang kayang i-supply"], type: "text", ph: "10,000 pcs a month" }, { key: "certs_text", label: ["Certificates and permits", "Sertipiko at permit"], type: "text", ph: "FDA LTO, ISO 9001, Halal" }],
};

const GENERAL: Template = {
  scope: "goods", example: "Badminton racket with case",
  photos: ["Show the front, back, label and anything included.", "Ipakita ang harap, likod, label at mga kasama."],
  units: ["pc", "set", "pack", "box", "pair", "dozen"],
  fields: [brand({ card: true }), size({ card: true }), material(), inclusions(), colors({ more: true }), model({ more: true }), warranty({ more: true }), { key: "for_whom", label: ["Best for", "Bagay sa"], type: "text", more: true, ph: "Beginners, grade 7 students" }, issues({ more: true })],
};

const LOGISTICS: Template = {
  scope: "service", example: "Closed van rental with driver, Luzon",
  photos: ["Show your vehicle or warehouse, inside and outside.", "Ipakita ang sasakyan o warehouse, loob at labas."],
  units: ["trip", "day", "km", "kg", "cubic meter", "month", "shipment", "pallet"], hide: ["condition", "qty", "moq"],
  fields: [
    area({ label: ["Routes or areas covered", "Mga ruta o lugar"], ph: "Metro Manila to Central Luzon", required: true, card: true }), { key: "vehicle", label: ["Vehicle or facility", "Sasakyan o pasilidad"], type: "text", ph: "6-wheel closed van, 300 sqm warehouse", card: true },
    { key: "capacity", label: ["Weight or size limit", "Limit sa bigat o laki"], type: "text", ph: "Up to 4 tons", card: true }, leadTime({ label: ["Delivery time", "Tagal ng delivery"], ph: "Same day, or 3 to 5 days" }), inclusions({ ph: "Driver, 1 helper, fuel, toll" }),
    { key: "not_carried", label: ["What you do not carry", "Mga hindi tinatanggap"], type: "text", more: true, ph: "Liquids, live animals" }, { key: "insurance", label: ["Insurance or damage cover", "Insurance o sagot sa sira"], type: "text", more: true }, { key: "permits", label: ["Permits or accreditation", "Permit o accreditation"], type: "text", more: true, ph: "LTFRB franchise, BOC accredited broker" }, booking({ more: true }), terms({ more: true }),
  ],
  storeFields: [{ key: "permits", label: ["Permits or accreditation", "Permit o accreditation"], type: "text", ph: "LTFRB, DTI freight forwarder, BOC" }],
};

const LAND = ["residential-lots", "commercial-lots", "agricultural-land", "memorial-lots"];
const HOMES = ["house-and-lot", "condominiums", "residential-rentals", "bedspace-dormitory", "vacation-properties"];
const COMMERCIAL = ["warehouses", "factories", "offices", "retail-spaces", "food-stall-spaces", "kiosks", "co-working-spaces", "commercial-leasing"];
const UNDER_A_BROKER = ["broker", "salesperson", "referral"];
const PROPERTY: Template = {
  scope: "property", example: "3-bedroom house and lot in Angeles City",
  photos: ["Show the front, living area, kitchen, bedrooms, bathroom, the street, and for lots the boundaries and access road.", "Ipakita ang harap, sala, kusina, kuwarto, banyo, kalsada, at sa lote ang hangganan at daan."],
  units: ["property", "month", "sqm", "night", "day", "year", "bed"], hide: ["condition", "qty", "moq", "tiers"],
  fields: [
    { key: "offer", label: ["For sale or for rent?", "Ibinebenta o pinauupahan?"], shows: ["Offer", "Alok"], type: "select", required: true, card: true, filter: true, options: [["sale", "For sale", "Ibinebenta"], ["presale", "Pre-selling", "Pre-selling"], ["lease", "For rent or lease", "Pinauupahan"], ["rent_to_own", "Rent to own", "Rent to own"], ["assume", "Assume balance (pasalo)", "Pasalo"], ["short_stay", "Short stay", "Short stay"]] },
    { key: "bedrooms", label: ["Bedrooms", "Mga kuwarto"], type: "number", int: true, max: 100, unit: "BR", hint: ["Put 0 for a studio.", "Ilagay ang 0 kung studio."], card: true, filter: true, only: HOMES },
    { key: "bathrooms", label: ["Bathrooms", "Mga banyo"], type: "number", max: 100, unit: "bath", card: true, not: LAND },
    { key: "floor_area", label: ["Floor area", "Sukat ng floor"], type: "number", unit: "sqm", max: 10_000_000, card: true, filter: true, not: LAND },
    { key: "lot_area", label: ["Lot area", "Sukat ng lote"], type: "number", unit: "sqm lot", max: 1_000_000_000, card: true, filter: true, not: ["condominiums", "bedspace-dormitory", "co-working-spaces", "kiosks", "food-stall-spaces"] },
    { key: "address", label: ["Barangay, subdivision or building", "Barangay, subdivision o building"], type: "text", ph: "Brgy. Balibago, near Marquee Mall", hint: ["Buyers search by place. You can leave out the exact house number.", "Lugar ang hinahanap ng buyers. Puwedeng hindi ilagay ang eksaktong numero ng bahay."] },
    { key: "posted_by", label: ["Who is posting this?", "Sino ang nag-post nito?"], shows: ["Posted by", "Nag-post"], type: "select", required: true, options: [["owner", "The owner", "Ang may-ari"], ["authorized", "Someone with written authority from the owner", "May nakasulat na pahintulot ng may-ari"], ["broker", "Licensed real estate broker", "Lisensyadong real estate broker"], ["salesperson", "Accredited salesperson under a broker", "Accredited salesperson sa ilalim ng broker"], ["developer", "Developer", "Developer"], ["referral", "Referral partner (not a broker)", "Referral partner (hindi broker)"]] },
    { key: "broker_name", label: ["Licensed broker's name", "Pangalan ng lisensyadong broker"], type: "text", required: true, when: ["posted_by", UNDER_A_BROKER] },
    { key: "prc_no", label: ["Broker's PRC license number", "PRC license number ng broker"], type: "text", required: true, max: 40, when: ["posted_by", UNDER_A_BROKER], hint: ["Shown to buyers. Copy it from the PRC card; never guess.", "Makikita ng buyers. Kopyahin sa PRC card; huwag manghula."] },
    { key: "lts_no", label: ["DHSUD License to Sell number", "DHSUD License to Sell number"], type: "text", required: true, max: 60, when: ["offer", ["presale"]], hint: ["A pre-selling project must have this before it is advertised.", "Kailangan ito ng pre-selling na project bago i-advertise."] },
    { key: "title_status", label: ["Title or papers", "Titulo o papeles"], type: "select", options: [["clean", "Clean title (TCT or CCT)", "Malinis na titulo (TCT o CCT)"], ["mortgaged", "Title is with a bank or Pag-IBIG", "Nasa bangko o Pag-IBIG ang titulo"], ["tax_dec", "Tax declaration only", "Tax declaration lang"], ["mother", "Mother title, not yet subdivided", "Mother title, hindi pa nahahati"], ["processing", "Title still being processed", "Pinoproseso pa ang titulo"]], when: ["offer", ["sale", "presale", "rent_to_own", "assume"]] },
    { key: "pay_options", label: ["Ways to pay", "Paraan ng pagbabayad"], type: "multi", options: [["cash", "Cash"], ["bank", "Bank loan"], ["pagibig", "Pag-IBIG"], ["inhouse", "In-house financing"], ["installment", "Installment", "Hulugan"]], when: ["offer", ["sale", "presale", "rent_to_own", "assume"]] },
    { key: "move_in", label: ["Cost to move in", "Bayad bago makalipat"], type: "text", ph: "2 months deposit + 1 month advance", when: ["offer", ["lease", "rent_to_own"]] },
    { key: "min_term", label: ["Shortest stay or lease", "Pinakamaikling upa"], type: "text", ph: "1 year", when: ["offer", ["lease", "short_stay"]] },
    { key: "furnishing", label: ["Furnishing", "Gamit sa loob"], type: "select", options: [["bare", "Bare", "Walang gamit"], ["semi", "Semi-furnished", "Semi-furnished"], ["full", "Fully furnished", "Kumpleto sa gamit"]], filter: true, more: true, not: LAND },
    { key: "parking", label: ["Parking", "Parking"], type: "text", ph: "2 cars", more: true, not: LAND }, { key: "available", label: ["Available from", "Kailan puwede"], type: "text", ph: "Right away", more: true },
    { key: "dues", label: ["Monthly dues", "Buwanang dues"], type: "text", ph: "₱2,000 association dues", more: true },
    { key: "power_water", label: ["Electricity and water", "Kuryente at tubig"], type: "text", ph: "Own meter, 3-phase possible, grease trap allowed", more: true, not: ["memorial-lots"] },
    { key: "access", label: ["Truck access and ceiling height", "Daan ng truck at taas ng kisame"], type: "text", ph: "10-wheeler can enter, 6 m ceiling", more: true, only: COMMERCIAL },
    { key: "zoning", label: ["Allowed use (zoning)", "Puwedeng gamitin sa (zoning)"], type: "text", ph: "Commercial, to be confirmed with the city", more: true, only: [...COMMERCIAL, ...LAND] },
    { key: "amenities", label: ["Features and amenities", "Mga tampok at amenities"], type: "text", ph: "Pool, clubhouse, 24-hour guard", more: true, max: 600 }, { key: "nearby", label: ["What is nearby", "Ano ang malapit"], type: "text", ph: "5 minutes to SM, near two schools", more: true },
    { key: "price_terms", label: ["Is the price fixed?", "Fixed ba ang presyo?"], shows: ["Price is", "Ang presyo ay"], type: "select", options: NEGOTIABLE, more: true }, { key: "video", label: ["Virtual tour or video link", "Link ng virtual tour o video"], type: "text", more: true, ph: "https://" },
  ],
  storeFields: [
    { key: "broker_name", label: ["Licensed broker's name", "Pangalan ng lisensyadong broker"], type: "text", hint: ["For brokers and everyone who works under one.", "Para sa broker at sa lahat ng nasa ilalim ng broker."] }, { key: "prc_no", label: ["Broker's PRC license number", "PRC license number ng broker"], type: "text", max: 40, hint: ["Copy it from the PRC card.", "Kopyahin sa PRC card."] },
    { key: "company", label: ["Real estate company", "Kompanya sa real estate"], type: "text" }, { key: "dhsud_no", label: ["DHSUD registration number", "DHSUD registration number"], type: "text", max: 60 },
    { key: "handles", label: ["Kinds of property you handle", "Mga uri ng property na hawak"], type: "text", ph: "House and lot, condos, commercial lots" },
  ],
};

const PROFESSIONAL: Template = {
  scope: "service", example: "Monthly bookkeeping for small stores",
  photos: ["Show your office, team or a sample of your work. Hide client names.", "Ipakita ang opisina, team o sample ng gawa. Itago ang pangalan ng kliyente."],
  units: ["service", "month", "hour", "session", "project", "document"], hide: ["condition", "qty", "moq", "tiers"],
  fields: [
    inclusions({ required: true, ph: "BIR filing, monthly report, 1 consultation", max: 600 }), mode, leadTime({ label: ["How long it takes", "Gaano katagal"], ph: "3 to 5 working days", card: true }),
    { key: "license", label: ["License or accreditation", "Lisensya o accreditation"], type: "text", ph: "CPA, PRC no. / BIR accreditation no.", hint: ["The law asks regulated professions to show this.", "Hinihingi ito ng batas sa mga regulated na propesyon."] },
    { key: "client_needs", label: ["What the client must prepare", "Ihahanda ng kliyente"], type: "text", ph: "Valid ID, DTI certificate, receipts" }, area({ more: true }), { key: "experience", label: ["Experience", "Karanasan"], type: "text", ph: "8 years, 40 clients", more: true }, { key: "excluded", label: ["Not included", "Hindi kasama"], type: "text", ph: "Government fees and penalties", more: true }, terms({ more: true }), booking({ more: true }),
  ],
  storeFields: [{ key: "license", label: ["License or accreditation", "Lisensya o accreditation"], type: "text", ph: "CPA, PRC no. / BIR accreditation no." }, { key: "experience", label: ["Experience", "Karanasan"], type: "text", ph: "8 years, 40 clients" }],
};

const CREATIVE: Template = {
  scope: "service", example: "Logo design package, 3 concepts",
  photos: ["Show samples of your own work.", "Ipakita ang mga sarili mong gawa."],
  units: ["project", "package", "month", "hour", "post", "video", "page"], hide: ["condition", "qty", "moq", "tiers"],
  fields: [
    inclusions({ required: true, ph: "3 concepts, final files in AI and PNG", max: 600 }), leadTime({ label: ["How long it takes", "Gaano katagal"], ph: "5 days", required: true, card: true }), { key: "revisions", label: ["Revisions", "Bilang ng revision"], type: "text", ph: "2 free revisions", card: true }, mode,
    { key: "portfolio", label: ["Portfolio link", "Link ng portfolio"], type: "text", ph: "https://" }, { key: "client_needs", label: ["What the client must send", "Ipapadala ng kliyente"], type: "text", ph: "Business name, colors you like", more: true }, { key: "rights", label: ["Who owns the final files", "Kanino ang final files"], type: "text", more: true }, { key: "excluded", label: ["Not included", "Hindi kasama"], type: "text", ph: "Ad spend, printing", more: true }, terms({ more: true }), area({ more: true }),
  ],
  storeFields: [{ key: "experience", label: ["Experience and clients", "Karanasan at mga kliyente"], type: "text" }, { key: "tools", label: ["What you specialize in", "Espesyalidad"], type: "text", ph: "Food photography, Facebook ads" }],
};

const REPAIR: Template = {
  scope: "service", example: "Aircon cleaning, split type",
  photos: ["Show before and after photos of real jobs.", "Ipakita ang before at after ng totoong trabaho."],
  units: ["service", "unit", "hour", "sqm", "day", "project", "visit"], hide: ["condition", "qty", "moq", "tiers"],
  fields: [
    area({ required: true, card: true }), inclusions({ required: true, ph: "Labor and basic materials", max: 600 }), { key: "excluded", label: ["Not included", "Hindi kasama"], type: "text", ph: "Freon, spare parts" }, { key: "visit_fee", label: ["Check-up or visit fee", "Bayad sa check-up o punta"], type: "text", ph: "₱300, free if you proceed", card: true }, warranty({ label: ["Guarantee on the work", "Garantiya sa gawa"], ph: "30 days", card: true }),
    leadTime({ label: ["How long the job takes", "Gaano katagal ang trabaho"], ph: "1 to 2 hours per unit", more: true }), { key: "license", label: ["License or certificate", "Lisensya o sertipiko"], type: "text", ph: "TESDA NC II, PCAB license", more: true }, { key: "emergency", label: ["Emergency calls", "Emergency"], type: "text", ph: "24/7 within Angeles City", more: true }, { key: "experience", label: ["Experience", "Karanasan"], type: "text", more: true }, booking({ more: true }), terms({ more: true }),
  ],
  storeFields: [{ key: "license", label: ["License or certificate", "Lisensya o sertipiko"], type: "text", ph: "TESDA NC II, PCAB license" }, { key: "experience", label: ["Experience", "Karanasan"], type: "text" }],
};

const EVENTS: Template = {
  scope: "service", example: "Wedding catering package, 100 guests",
  photos: ["Show real events you served, the food or set-up, and the menu.", "Ipakita ang totoong event, pagkain o set-up, at menu."],
  units: ["guest", "package", "hour", "day", "event", "set", "pc"], hide: ["condition", "qty", "moq"],
  fields: [
    inclusions({ required: true, ph: "5 dishes, rice, drinks, waiters, tables", max: 600 }), { key: "min_pax", label: ["Minimum guests", "Pinakakaunting bisita"], type: "number", int: true, max: 100_000, unit: "guests min.", card: true }, { key: "max_pax", label: ["Maximum guests", "Pinakamaraming bisita"], type: "number", int: true, max: 100_000, unit: "guests max." },
    { key: "duration", label: ["Hours of service", "Oras ng serbisyo"], type: "text", ph: "4 hours", card: true }, area({ card: true }), booking(), terms({ label: ["Down payment and balance", "Down payment at balanse"], ph: "₱5,000 to reserve, balance 3 days before" }),
    { key: "event_types", label: ["Best for", "Bagay sa"], type: "text", ph: "Weddings, debuts, corporate", more: true }, { key: "extra", label: ["Extra charges", "Dagdag na bayad"], type: "text", ph: "₱1,500 outside the city, ₱800 per extra hour", more: true }, { key: "cancel", label: ["Cancel or move the date", "Pag-cancel o paglipat ng petsa"], type: "text", more: true }, { key: "tasting", label: ["Food tasting or sample", "Food tasting o sample"], type: "text", more: true },
  ],
  storeFields: [{ key: "event_types", label: ["Events you serve", "Mga event na sineserbisyuhan"], type: "text", ph: "Weddings, debuts, corporate" }, booking()],
};

const VENUE: Template = {
  scope: "service", example: "Garden venue for 150 guests",
  photos: ["Show the venue empty and set up, the rooms, parking and entrance.", "Ipakita ang venue na walang laman at naka-set up, mga kuwarto, parking at entrance."],
  units: ["night", "day", "event", "hour", "guest"], hide: ["condition", "qty", "moq", "tiers"],
  fields: [
    { key: "max_pax", label: ["How many guests fit", "Ilang bisita ang kasya"], type: "number", int: true, max: 100_000, unit: "guests max.", required: true, card: true, filter: true }, inclusions({ required: true, ph: "Tables, chairs, 4 hours, breakfast", max: 600 }), { key: "amenities", label: ["Amenities", "Mga amenities"], type: "text", ph: "Pool, wifi, aircon, generator", max: 600 }, { key: "schedule", label: ["Check-in and check-out, or venue hours", "Check-in at check-out, o oras ng venue"], type: "text", ph: "Check-in 2 PM, check-out 12 NN", card: true },
    { key: "address", label: ["Address and landmark", "Address at landmark"], type: "text" }, booking(), terms(), { key: "parking", label: ["Parking", "Parking"], type: "text", more: true }, { key: "rules", label: ["House rules", "House rules"], type: "text", ph: "Pets, outside food, corkage", more: true, max: 600 }, { key: "extra", label: ["Extra charges", "Dagdag na bayad"], type: "text", more: true }, { key: "cancel", label: ["Cancel or move the date", "Pag-cancel o paglipat ng petsa"], type: "text", more: true }, { key: "permits", label: ["DOT accreditation", "DOT accreditation"], type: "text", more: true },
  ],
  storeFields: EVENTS.storeFields,
};

const FRANCHISE: Template = {
  scope: "opportunity", example: "Siomai food cart franchise package",
  photos: ["Show a real branch, the cart or store, the products and what is in the package.", "Ipakita ang totoong branch, cart o store, mga produkto at laman ng package."],
  units: ["package", "franchise", "area"], hide: ["condition", "qty", "moq", "tiers"],
  fields: [
    { key: "total_cost", label: ["Total money needed to start", "Kabuuang puhunan"], type: "text", ph: "₱150,000 to ₱200,000, including first stock", required: true, card: true, hint: ["Include all fees, so nobody is surprised.", "Isama lahat ng fees para walang magulat."] }, inclusions({ required: true, ph: "Cart, equipment, first stock, training", max: 600 }),
    { key: "royalty", label: ["Royalty and other regular fees", "Royalty at iba pang regular na fees"], type: "text", ph: "None, or 5% of sales a month", required: true }, { key: "term", label: ["Length of contract", "Haba ng kontrata"], type: "text", ph: "3 years, renewable", card: true },
    { key: "support", label: ["Training and support", "Training at suporta"], type: "text", ph: "3-day training, opening team" }, { key: "space", label: ["Space needed", "Kailangang puwesto"], type: "text", ph: "4 sqm" }, { key: "areas_open", label: ["Areas still open", "Mga lugar na bukas pa"], type: "text", ph: "Pampanga, Tarlac, Bulacan" },
    { key: "branches", label: ["Branches now", "Ilang branch na"], type: "text", ph: "25 branches since 2019", more: true }, { key: "registration", label: ["Business registration", "Rehistro ng negosyo"], type: "text", ph: "SEC or DTI no., IPOPHL trademark", more: true }, { key: "requirements", label: ["What applicants need", "Kailangan ng aplikante"], type: "text", ph: "Valid ID, proof of space", more: true }, { key: "process", label: ["Steps to apply", "Mga hakbang sa pag-apply"], type: "text", more: true, max: 600 },
  ],
  storeFields: [{ key: "branches", label: ["Branches now", "Ilang branch na"], type: "text", ph: "25 branches since 2019" }],
};

export const TEMPLATES = { food: FOOD, fashion: FASHION, beauty: BEAUTY, gadget: GADGET, home: HOME, kids: KIDS, vehicle: VEHICLE, parts: PARTS, pets: PETS, digital: DIGITAL, gifts: GIFTS, agri: AGRI, build: BUILD, print: PRINT, equipment: EQUIPMENT, b2b: B2B, general: GENERAL, logistics: LOGISTICS, property: PROPERTY, professional: PROFESSIONAL, creative: CREATIVE, repair: REPAIR, events: EVENTS, venue: VENUE, franchise: FRANCHISE } as const satisfies Record<string, Template>;
export type TemplateKey = keyof typeof TEMPLATES;

/** Every major category, and the sub-categories that need another template than their major. */
export const CATEGORY_TEMPLATES: Record<string, { main: TemplateKey; subs?: Partial<Record<TemplateKey, readonly string[]>> }> = {
  "food-beverages": { main: "food" },
  groceries: { main: "food", subs: { general: ["household-essentials", "laundry-and-cleaning", "paper-goods", "personal-care-basics", "baby-and-pet-essentials"] } },
  "fashion-apparel": { main: "fashion" },
  "shoes-bags-accessories": { main: "fashion" },
  "beauty-wellness": { main: "beauty", subs: { general: ["beauty-tools", "salon-supplies", "spa-supplies", "mobility-and-home-care-supplies"] } },
  "mobile-gadgets": { main: "gadget" },
  "computers-it-office": { main: "gadget", subs: { digital: ["software", "business-software"] } },
  "appliances-electronics": { main: "gadget" },
  "home-furniture-living": { main: "home", subs: { general: ["cleaning-supplies", "laundry"] } },
  "babies-kids-maternity": { main: "kids", subs: { food: ["baby-food", "formula"], fashion: ["baby-clothing", "baby-shoes", "maternity-products"] } },
  "automotive-moto-ev": { main: "parts", subs: { vehicle: ["cars", "motorcycles", "e-bikes", "e-scooters", "electric-vehicles", "commercial-vehicles", "used-vehicles"], gadget: ["car-electronics", "dashcams", "gps", "ev-chargers"], general: ["car-care", "tools", "helmets", "riding-gear"] } },
  "sports-fitness-outdoor": { main: "general", subs: { fashion: ["sportswear", "sports-shoes"], gifts: ["trophies-and-medals"] } },
  "pets-animal-supplies": { main: "pets" },
  "toys-hobbies-collectibles": { main: "kids", subs: { general: ["collectibles", "model-kits", "trading-cards", "sewing", "knitting", "musical-instruments", "hobby-equipment", "memorabilia", "arts-and-crafts"], gadget: ["photography"] } },
  "gaming-digital": { main: "gadget", subs: { digital: ["digital-products", "e-books", "templates", "licensed-software", "online-courses"] } },
  "school-office-educational": { main: "general" },
  "gifts-crafts-personalized": { main: "gifts" },
  "agriculture-farm-fisheries": { main: "agri", subs: { equipment: ["agricultural-machinery", "irrigation-equipment", "post-harvest-equipment"], general: ["farm-tools", "greenhouse-supplies", "hydroponics", "fishing-equipment", "fishery-supplies", "urban-farming"], print: ["agricultural-packaging"] } },
  "construction-hardware-industrial": { main: "build", subs: { equipment: ["power-tools", "welding-equipment", "industrial-equipment", "machinery", "generators", "pumps", "compressors"] } },
  "packaging-printing-signage": { main: "print" },
  "restaurant-food-business-supplies": { main: "equipment", subs: { food: ["ingredients"], fashion: ["uniforms"], print: ["takeout-packaging"], general: ["kitchen-tools", "tables-and-chairs", "dinnerware", "cleaning-sanitation-supplies"] } },
  "wholesale-manufacturing": { main: "b2b" },
  "rebranding-oem-private-label": { main: "b2b" },
  "logistics-courier-pasabuy": { main: "logistics" },
  "real-estate-commercial": { main: "property" },
  "professional-business-services": { main: "professional" },
  "advertising-marketing-creative": { main: "creative" },
  "home-repair-technical-services": { main: "repair" },
  "events-catering-hospitality": { main: "events", subs: { venue: ["event-venues", "hotels-and-resorts"] } },
  "business-opportunities": { main: "franchise" },
};

export const majorOf = (slug: string) => slug.split("--")[0];
const subOf = (slug: string) => slug.split("--")[1] ?? "";

export function templateKeyFor(slug: string | null | undefined): TemplateKey {
  const c = slug ? CATEGORY_TEMPLATES[majorOf(slug)] : undefined;
  if (!c || !slug) return "general";
  const hit = Object.entries(c.subs ?? {}).find(([, subs]) => subs!.includes(subOf(slug)));
  return (hit?.[0] as TemplateKey | undefined) ?? c.main;
}
export const templateFor = (slug: string | null | undefined): Template => TEMPLATES[templateKeyFor(slug)];
export const scopeOf = (slug: string | null | undefined): Scope => templateFor(slug).scope;
/** A house, a car or a franchise is never bought through the cart: people ask, visit and check the papers first. */
export const usesCart = (slug: string | null | undefined) => ["goods", "service"].includes(scopeOf(slug));

export const fieldsFor = (slug: string | null | undefined): readonly DetailField[] => {
  const sub = slug ? subOf(slug) : "";
  // The general category ("" sub) shows every field, because we can't tell which kind it is.
  return templateFor(slug).fields.filter((f) => !sub || ((!f.only || f.only.includes(sub)) && (!f.not || !f.not.includes(sub))));
};

/* ───────── The store itself ───────── */
const STORE_COMMON: readonly DetailField[] = [
  { key: "hours", label: ["Open days and hours", "Araw at oras na bukas"], type: "text", ph: "Mon to Sat, 8 AM to 6 PM" },
  { key: "areas", label: ["Areas you serve or deliver to", "Mga lugar na sineserbisyuhan o dine-deliveran"], type: "text", ph: "Pampanga and Metro Manila, or nationwide" },
  { key: "ways", label: ["How customers get it", "Paano nakukuha ng customer"], type: "multi", options: [["pickup", "Visit or pick up", "Puntahan o pick-up"], ["delivery", "We deliver", "Nagde-deliver kami"], ["shipping", "Courier shipping", "Courier"], ["onsite", "We go to you", "Pumupunta kami sa iyo"], ["online", "Online", "Online"], ["appointment", "By appointment", "By appointment"]] },
  { key: "payments", label: ["Payments you accept", "Tinatanggap na bayad"], type: "multi", options: [["cash", "Cash"], ["gcash", "GCash"], ["maya", "Maya"], ["bank", "Bank transfer"], ["card", "Card"], ["cod", "Cash on delivery"], ["installment", "Installment", "Hulugan"], ["terms", "Terms for businesses", "Terms para sa negosyo"]] },
];
const STORE_END: readonly DetailField[] = [{ key: "registered_name", label: ["Registered business name (DTI, SEC or CDA)", "Rehistradong pangalan ng negosyo (DTI, SEC o CDA)"], type: "text", hint: ["Optional. Buyers trust registered businesses more.", "Opsyonal. Mas pinagkakatiwalaan ang rehistradong negosyo."] }];
const RETURNS: DetailField = { key: "returns", label: ["Returns and exchange", "Pagbabalik at pagpapalit"], type: "text", ph: "Exchange within 7 days with receipt" };

/** Extra facts on the store page. `slug` = the store's main category. */
export function storeFieldsFor(slug: string | null | undefined): readonly DetailField[] {
  const t = templateFor(slug);
  const common = t.scope === "property" || t.scope === "opportunity" ? STORE_COMMON.filter((f) => f.key === "hours" || f.key === "areas") : STORE_COMMON;
  const own = t.storeFields ?? [];
  return [...own, ...common, ...(t.scope === "goods" ? [RETURNS] : []), ...STORE_END];
}

const BY_INDUSTRY: Partial<Record<TemplateKey, readonly SellerType[]>> = {
  food: ["food_business", "maker", "manufacturer", "distributor", "retailer", "reseller"],
  agri: ["producer", "distributor", "manufacturer", "retailer", "reseller"],
  gifts: ["maker", "manufacturer", "retailer", "reseller"],
  fashion: ["maker", "manufacturer", "retailer", "reseller", "distributor", "direct_importer"],
  print: ["manufacturer", "service_provider", "distributor", "retailer"],
  property: ["property_owner", "real_estate_broker", "real_estate_salesperson", "property_developer", "referral_partner", "rental_business"],
  professional: ["professional", "service_provider"], creative: ["service_provider", "professional"],
  repair: ["contractor", "service_provider", "professional"], logistics: ["service_provider", "rental_business"],
  events: ["service_provider", "food_business", "rental_business"], venue: ["rental_business", "service_provider"],
  franchise: ["franchisor", "manufacturer", "distributor", "direct_importer"],
  digital: ["maker", "service_provider", "reseller"],
};
/** The answers to "What kind of seller are you?" that fit this industry come first; the form still offers the rest. */
export const sellerTypesFor = (slug: string | null | undefined): readonly SellerType[] =>
  BY_INDUSTRY[templateKeyFor(slug)] ?? ["retailer", "reseller", "distributor", "manufacturer", "direct_importer", "maker"];

/* ───────── Reading, checking and showing the values ───────── */
export type Details = Record<string, string | number | string[]>;
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** Does this field apply, given the other answers? */
export const applies = (f: DetailField, d: Record<string, unknown>) => !f.when || f.when[1].includes(String(d[f.when[0]] ?? ""));

/**
 * Keeps only known fields with sound values. `missing` = required fields with no answer; `bad` = a number out of range.
 * Runs on the server for every save, so the browser can't store anything else in details.
 */
export function cleanDetails(fields: readonly DetailField[], raw: unknown): { details: Details; missing: DetailField[]; bad: DetailField[] } {
  const src = isObject(raw) ? raw : {};
  const details: Details = {};
  const missing: DetailField[] = [], bad: DetailField[] = [];
  for (const f of fields) {
    if (!applies(f, src)) continue;
    const v = src[f.key];
    if (f.type === "multi") {
      const picked = Array.isArray(v) ? f.options!.map((o) => o[0]).filter((o) => v.includes(o)) : [];
      if (picked.length) details[f.key] = picked;
    } else if (f.type === "select") {
      if (typeof v === "string" && f.options!.some((o) => o[0] === v)) details[f.key] = v;
    } else if (f.type === "number") {
      const s = typeof v === "number" ? String(v) : typeof v === "string" ? v.replace(/,/g, "").trim() : "";
      if (s) {
        const n = Number(s);
        if (!Number.isFinite(n) || n < (f.min ?? 0) || n > (f.max ?? 1e12) || (f.int && !Number.isInteger(n))) bad.push(f);
        else details[f.key] = n;
      }
    } else if (typeof v === "string" && v.trim()) details[f.key] = v.trim().slice(0, f.max ?? 200);
    if (f.required && !(f.key in details) && !bad.includes(f)) missing.push(f);
  }
  return { details, missing, bad };
}

export const say = (text: Text, locale: string) => (locale === "fil" ? text[1] : text[0]);
const optionLabel = (f: DetailField, v: string, locale: string) => {
  const o = f.options?.find((x) => x[0] === v);
  return o ? (locale === "fil" ? o[2] ?? o[1] : o[1]) : null;
};
export const optionText = (o: Option, locale: string) => (locale === "fil" ? o[2] ?? o[1] : o[1]);

/** The value as people read it, or null when there is none (or it no longer fits the field). */
export function showValue(f: DetailField, v: unknown, locale: string): string | null {
  if (f.type === "multi") return Array.isArray(v) ? v.map((x) => optionLabel(f, String(x), locale)).filter(Boolean).join(", ") || null : null;
  if (f.type === "select") return typeof v === "string" ? optionLabel(f, v, locale) : null;
  if (f.type === "number") {
    if (typeof v !== "number") return null;
    if (f.key === "bedrooms" && v === 0) return "Studio";
    const n = f.plain ? String(v) : v.toLocaleString("en-PH", { maximumFractionDigits: 2 });
    return f.unit ? `${n} ${f.unit}` : n;
  }
  return typeof v === "string" && v.trim() ? v : null;
}

export type Fact = { key: string; label: string; value: string; href?: string };
export function facts(fields: readonly DetailField[], details: unknown, locale: string): Fact[] {
  const d = isObject(details) ? details : {};
  return fields.flatMap((f) => {
    const value = applies(f, d) ? showValue(f, d[f.key], locale) : null;
    // Only a full web address becomes a link; anything else stays plain text.
    return value ? [{ key: f.key, label: say(f.shows ?? f.label, locale), value, ...(f.type === "text" && /^https:\/\/[^\s"'<>]+$/i.test(value) ? { href: value } : {}) }] : [];
  });
}

/** Up to three short facts for a card: "For sale · 3 BR · 120 sqm". */
export const cardFacts = (slug: string | null | undefined, details: unknown, locale: string) =>
  facts(fieldsFor(slug).filter((f) => f.card), details, locale).slice(0, scopeOf(slug) === "property" ? 4 : 3).map((f) => f.value);

/** Units that say nothing on a price ("₱500 / pc"). */
const QUIET_UNITS = new Set(["", "pc", "pcs", "piece", "property", "unit", "service", "package", "item", "project", "file", "franchise"]);
export const unitSuffix = (l: { price_type: string; price_min: number | null; unit: string }) =>
  l.price_type === "message" || l.price_min == null || QUIET_UNITS.has(l.unit.trim().toLowerCase()) ? "" : ` / ${l.unit}`;

/* ───────── Search filters ───────── */
export type DetailFilter = { key: string; value: string | number };
export const filterFieldsFor = (slug: string | null | undefined) => (slug ? fieldsFor(slug).filter((f) => f.filter) : []);
/** URL ?d_offer=sale&d_bedrooms=3 -> checked filters for this category. Anything unknown is dropped. */
export function parseDetailFilters(slug: string | null, sp: Record<string, string | string[] | undefined>): DetailFilter[] {
  return filterFieldsFor(slug).flatMap((f): DetailFilter[] => {
    const raw = sp[`d_${f.key}`];
    const v = (Array.isArray(raw) ? raw[0] : raw)?.trim();
    if (!v) return [];
    if (f.type === "select") return f.options!.some((o) => o[0] === v) ? [{ key: f.key, value: v }] : [];
    const n = Number(v);
    return Number.isFinite(n) && n > 0 && n <= (f.max ?? 1e12) ? [{ key: f.key, value: n }] : [];
  });
}
