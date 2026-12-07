/**
 * Fills a LOCAL database with a coherent, invented business to try the app:
 * an artisan Colombian sausage maker near Madrid, its catalog, price lists,
 * routes, customers and six weeks of orders with their delivery notes.
 *
 *   pnpm db:reset && pnpm demo:seed                  # local
 *   (staging variables in the environment) pnpm demo:seed --staging
 *   pnpm demo:seed --images-only [--staging]         # add the photos to an existing demo
 *
 * Everything goes through the application's use cases (prices computed on the
 * server, status history, delivery-note numbering), with a simulated clock so
 * past orders have coherent dates. All names, tax ids and addresses are
 * fictitious; e-mail addresses use the reserved `.example` domain.
 *
 * Safety (ADR-0018, ADR-0022): runs only against the local Supabase, or
 * against the staging project when `--staging` is passed and both URLs point
 * at it. The production project can never match. It also refuses a database
 * that already has customers.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { loadEnvConfig } from "@next/env";
import postgres from "postgres";
import type { Session } from "../src/modules/identity";

const ADMIN = { email: "admin@demo.local", password: "Admin-demo-2026", fullName: "Carolina Restrepo" };
const CUSTOMER_PASSWORD = "Cliente-demo-2026";
const TIME_ZONE = "Europe/Madrid";
const HISTORY_DAYS = 42;

// ---------------------------------------------------------------- utilities

type Result<T> = { ok: true; value: T } | { ok: false; error: { code: string; details?: unknown } };

function must<T>(result: Result<T>, what: string): T {
  if (!result.ok) throw new Error(`${what}: ${result.error.code} ${JSON.stringify(result.error.details ?? "")}`);
  return result.value;
}

/** Deterministic pseudo-random numbers, so every seed produces the same demo. */
function prng(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return state / 2_147_483_648;
  };
}
const random = prng(20_261_206);
const chance = (p: number) => random() < p;
const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;

const isLocal = (url: string) => ["localhost", "127.0.0.1", "::1", "[::1]"].includes(new URL(url).hostname);

/** The only hosted project the demo may fill: staging (fictitious data only, ADR-0022). */
const STAGING_PROJECT_REF = "qbtnsxsammdgwsbfnmwu";
const isStaging = (supabaseUrl: string, databaseUrl: string) =>
  new URL(supabaseUrl).hostname === `${STAGING_PROJECT_REF}.supabase.co` &&
  decodeURIComponent(new URL(databaseUrl).username).endsWith(`.${STAGING_PROJECT_REF}`);

/** Valid Spanish CIF (company tax id) from a letter, a province code and five digits. */
function cif(letter: string, digits7: string): string {
  const d = [...digits7].map(Number);
  const even = (d[1] ?? 0) + (d[3] ?? 0) + (d[5] ?? 0);
  const odd = [d[0], d[2], d[4], d[6]].reduce<number>((sum, n) => {
    const twice = (n ?? 0) * 2;
    return sum + Math.floor(twice / 10) + (twice % 10);
  }, 0);
  return `${letter}${digits7}${(10 - ((even + odd) % 10)) % 10}`;
}

/** Valid Spanish NIF (self-employed person). */
const nif = (number: number) => `${String(number).padStart(8, "0")}${"TRWAGMYFPDXBNJZSQVHLCKE"[number % 23]}`;

// Calendar in the business time zone.
const isoOf = (date: Date) => date.toLocaleDateString("sv-SE", { timeZone: TIME_ZONE });
function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
const isoWeekday = (iso: string) => ((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7) + 1;

/** The instant of a Madrid wall-clock time (handles summer and winter time). */
function madrid(iso: string, time: string): Date {
  const guess = new Date(`${iso}T${time}:00Z`);
  const shown = new Date(guess.toLocaleString("en-US", { timeZone: TIME_ZONE }));
  const asUtc = new Date(guess.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(guess.getTime() - (shown.getTime() - asUtc.getTime()));
}

const cents = (value: number) => (Math.round(value * 100) / 100).toFixed(2).replace(".", ",");

// ---------------------------------------------------------------- business data

const COMPANY = {
  legalName: "Embutidos La Montaña Paisa S.L.",
  commercialName: "La Montaña Paisa",
  taxId: cif("B", "8873412"),
  fiscalAddressLine: "Calle de la Fundición 14, nave 3, Polígono Industrial La Estación",
  fiscalPostalCode: "28320",
  fiscalCity: "Pinto",
  fiscalProvince: "Madrid",
  phone: "+34 916 912 438",
  email: "pedidos@lamontanapaisa.example",
  mercantileRegistry: "Registro Mercantil de Madrid, tomo 38.412, folio 117, hoja M-683.205",
  sanitaryRegistryNumber: "10.041287/M",
  deliveryNoteLegalText:
    "Mercancía perecedera: conservar entre 0 y 4 °C. Revise el pedido en el momento de la entrega; las incidencias deben comunicarse en un plazo de 24 horas. Este albarán no es una factura.",
  priceDisplayMode: "NET_PLUS_VAT",
  defaultDeliveryNote: "VALUED",
};

interface FormatSeed {
  readonly key: string;
  readonly name: string;
  readonly unit: "UNIT" | "PACKAGE" | "BOX" | "KILOGRAM";
  readonly decimals: number;
  readonly minimum: string;
  readonly step: string;
  readonly nominalWeight?: string;
  readonly available?: boolean;
  /** Net price in the general list, euros. */
  readonly price: number;
}
interface ProductSeed {
  readonly sku: string;
  readonly name: string;
  readonly description: string;
  readonly available?: boolean;
  readonly formats: readonly FormatSeed[];
}

const PRODUCTS: readonly ProductSeed[] = [
  {
    sku: "CHO-SRO",
    name: "Chorizo santarrosano",
    description: "Chorizo de cerdo al estilo de Santa Rosa de Cabal, con ajo, comino y cebolla larga. Para asar o freír.",
    formats: [
      { key: "sro-p5", name: "Paquete 5 uds (≈ 400 g)", unit: "PACKAGE", decimals: 0, minimum: "1", step: "1", nominalWeight: "0,4", price: 5.2 },
      { key: "sro-kg", name: "Granel", unit: "KILOGRAM", decimals: 1, minimum: "1", step: "0,5", price: 11.9 },
    ],
  },
  {
    sku: "CHO-ANT",
    name: "Chorizo antioqueño",
    description: "El clásico de la bandeja paisa: cerdo y res, ahumado suave. Tamaño de ración.",
    formats: [
      { key: "ant-p10", name: "Paquete 10 uds (≈ 1 kg)", unit: "PACKAGE", decimals: 0, minimum: "1", step: "1", nominalWeight: "1", price: 10.8 },
      { key: "ant-c6", name: "Caja 6 paquetes", unit: "BOX", decimals: 0, minimum: "1", step: "1", nominalWeight: "6", price: 62 },
    ],
  },
  {
    sku: "MOR-ANT",
    name: "Morcilla antioqueña",
    description: "Morcilla con arroz, guiso y hierbabuena, elaborada cada semana. Para freír u hornear.",
    formats: [
      { key: "mor-u", name: "Unidad (≈ 500 g)", unit: "UNIT", decimals: 0, minimum: "2", step: "1", nominalWeight: "0,5", price: 4.6 },
      { key: "mor-p4", name: "Paquete 4 uds (≈ 2 kg)", unit: "PACKAGE", decimals: 0, minimum: "1", step: "1", nominalWeight: "2", price: 17.5 },
    ],
  },
  {
    sku: "CHO-AHU",
    name: "Chorizo rojo ahumado",
    description: "Ahumado con leña de haya, más intenso. Ideal para picadas y arepas rellenas.",
    formats: [{ key: "ahu-p6", name: "Paquete 6 uds (≈ 600 g)", unit: "PACKAGE", decimals: 0, minimum: "1", step: "1", nominalWeight: "0,6", price: 6.9 }],
  },
  {
    sku: "BUT-SOL",
    name: "Butifarra soledeña",
    description: "Pequeñas bolitas de carne de cerdo y res cocidas, típicas de Soledad (Atlántico). Se sirven con limón.",
    formats: [{ key: "but-p20", name: "Paquete 20 uds (≈ 500 g)", unit: "PACKAGE", decimals: 0, minimum: "1", step: "1", nominalWeight: "0,5", price: 7.4 }],
  },
  {
    sku: "LON-CAM",
    name: "Longaniza campesina",
    description: "Longaniza de cerdo en tripa natural, en ristra. Se vende al peso.",
    formats: [{ key: "lon-kg", name: "Al peso", unit: "KILOGRAM", decimals: 2, minimum: "0,5", step: "0,25", price: 10.5 }],
  },
  {
    sku: "CHI-CAR",
    name: "Chicharrón carnudo",
    description: "Panceta de cerdo cocinada en su grasa hasta quedar crujiente. Listo para calentar.",
    formats: [
      { key: "chi-b500", name: "Bandeja 500 g", unit: "PACKAGE", decimals: 0, minimum: "1", step: "1", nominalWeight: "0,5", price: 7.2 },
      { key: "chi-kg", name: "Granel", unit: "KILOGRAM", decimals: 1, minimum: "1", step: "0,5", price: 13.8 },
    ],
  },
  {
    sku: "ARE-BLA",
    name: "Arepa de maíz blanco",
    description: "Arepa redonda de maíz blanco precocida, lista para la plancha. Sin gluten.",
    formats: [
      { key: "are-p10", name: "Paquete 10 uds", unit: "PACKAGE", decimals: 0, minimum: "1", step: "1", price: 3.1 },
      { key: "are-c12", name: "Caja 12 paquetes", unit: "BOX", decimals: 0, minimum: "1", step: "1", price: 35 },
    ],
  },
  {
    sku: "ARE-CHO",
    name: "Arepa de chócolo",
    description: "Arepa dulce de maíz tierno, para tomar con quesito o mantequilla.",
    formats: [{ key: "cho-p5", name: "Paquete 5 uds", unit: "PACKAGE", decimals: 0, minimum: "1", step: "1", price: 3.6 }],
  },
  {
    sku: "HOG-CAS",
    name: "Hogao casero",
    description: "Sofrito de tomate y cebolla larga, receta de la casa. Tarro de cristal de 300 g.",
    formats: [{ key: "hog-u", name: "Tarro 300 g", unit: "UNIT", decimals: 0, minimum: "1", step: "1", price: 3.2 }],
  },
  {
    sku: "CHO-PIC",
    name: "Chorizo picante de la casa",
    description: "Con ají y pimentón picante. Producción por lotes: consulte disponibilidad.",
    formats: [{ key: "pic-p5", name: "Paquete 5 uds (≈ 400 g)", unit: "PACKAGE", decimals: 0, minimum: "1", step: "1", nominalWeight: "0,4", available: false, price: 5.6 }],
  },
];

const PRICE_LISTS = [
  { key: "general", name: "Tarifa general", description: "Tiendas de alimentación y comercio minorista.", factor: 1 },
  { key: "horeca", name: "Hostelería", description: "Restaurantes, bares y cafeterías.", factor: 0.94 },
  { key: "dist", name: "Distribuidores", description: "Mayoristas que revenden a otros comercios. Pedidos por cajas.", factor: 0.85 },
] as const;
type PriceListKey = (typeof PRICE_LISTS)[number]["key"];

const ROUTES = [
  { key: "centro", name: "Madrid Centro", description: "Tetuán, Centro, Arganzuela, Ciudad Lineal. Salida 7:00." },
  { key: "sur", name: "Sur", description: "Getafe, Leganés y Fuenlabrada. Salida 7:30." },
  { key: "norte", name: "Norte", description: "Alcobendas y San Sebastián de los Reyes. Salida 8:00." },
] as const;
type RouteKey = (typeof ROUTES)[number]["key"];

/** A customer's usual order: format key and possible quantities. */
type Basket = readonly (readonly [string, readonly string[]])[];

interface CustomerSeed {
  readonly businessName: string;
  readonly taxId: string;
  readonly businessType: "RESTAURANT" | "BAKERY" | "GROCERY" | "RETAILER" | "DISTRIBUTOR";
  readonly contactName: string;
  readonly email: string;
  readonly phone: string;
  readonly address: { line: string; city: string; postalCode: string; province: string; instructions?: string };
  readonly volume: string;
  readonly state: "ACTIVE" | "PENDING" | "REJECTED" | "DEACTIVATED";
  readonly priceList?: PriceListKey;
  readonly route?: RouteKey;
  /** ISO weekdays on which they receive orders. */
  readonly days?: readonly number[];
  readonly basket?: Basket;
  readonly orderNotes?: readonly string[];
  /** Days before today they registered. */
  readonly registeredDaysAgo: number;
  readonly rejectionReason?: string;
  /** Days before today they stopped ordering (deactivated). */
  readonly deactivatedDaysAgo?: number;
}

const CUSTOMERS: readonly CustomerSeed[] = [
  {
    businessName: "Restaurante El Fogón Paisa S.L.",
    taxId: cif("B", "8641275"),
    businessType: "RESTAURANT",
    contactName: "Luz Marina Ospina",
    email: "compras@elfogonpaisa.example",
    phone: "+34 915 334 871",
    address: { line: "Calle de Bravo Murillo 212", city: "Madrid", postalCode: "28020", province: "Madrid", instructions: "Entrada de mercancía por la calle lateral. Antes de las 11:00." },
    volume: "Dos pedidos por semana, unos 250 € cada uno",
    state: "ACTIVE",
    priceList: "horeca",
    route: "centro",
    days: [2, 5],
    basket: [["ant-p10", ["3", "4", "5"]], ["mor-p4", ["2", "3"]], ["chi-kg", ["2", "2,5", "3"]], ["are-c12", ["1"]], ["hog-u", ["6", "8"]]],
    orderNotes: ["Si falta morcilla, mandad unidades sueltas.", "Este fin de semana tenemos un evento: si podéis, adelantad el reparto."],
    registeredDaysAgo: 60,
  },
  {
    businessName: "Asadero La Fonda Antioqueña",
    taxId: cif("B", "8792064"),
    businessType: "RESTAURANT",
    contactName: "Jhon Fredy Restrepo",
    email: "lafonda@asaderolafonda.example",
    phone: "+34 914 732 019",
    address: { line: "Calle de Toledo 98", city: "Madrid", postalCode: "28005", province: "Madrid", instructions: "Llamar al timbre de la cocina." },
    volume: "200–300 € por semana",
    state: "ACTIVE",
    priceList: "horeca",
    route: "centro",
    days: [2, 5],
    basket: [["sro-kg", ["3", "4", "5"]], ["ant-p10", ["2", "3"]], ["lon-kg", ["2", "2,5", "3"]], ["are-p10", ["4", "6"]]],
    registeredDaysAgo: 58,
  },
  {
    businessName: "Cafetería Pan de Bono",
    taxId: nif(51_234_867),
    businessType: "BAKERY",
    contactName: "Diana Carolina Mejía",
    email: "pandebono.cafeteria@correo.example",
    phone: "+34 662 418 305",
    address: { line: "Calle de Alcalá 401", city: "Madrid", postalCode: "28027", province: "Madrid" },
    volume: "Pedido semanal pequeño",
    state: "ACTIVE",
    priceList: "general",
    route: "centro",
    days: [4],
    basket: [["cho-p5", ["6", "8", "10"]], ["are-p10", ["5", "6"]], ["but-p20", ["2"]], ["hog-u", ["3", "4"]]],
    registeredDaysAgo: 55,
  },
  {
    businessName: "Supermercado Sabor Tropical S.L.",
    taxId: cif("B", "8715390"),
    businessType: "GROCERY",
    contactName: "Andrés Felipe Cardona",
    email: "pedidos@sabortropical.example",
    phone: "+34 916 958 220",
    address: { line: "Calle Madrid 45", city: "Getafe", postalCode: "28901", province: "Madrid", instructions: "Muelle de carga trasero, horario de 8:00 a 13:00." },
    volume: "Unos 400 € por semana",
    state: "ACTIVE",
    priceList: "general",
    route: "sur",
    days: [4],
    basket: [["sro-p5", ["10", "12", "15"]], ["ant-p10", ["6", "8"]], ["mor-u", ["10", "12"]], ["ahu-p6", ["6", "8"]], ["are-c12", ["2", "3"]], ["cho-p5", ["10"]], ["hog-u", ["12"]]],
    registeredDaysAgo: 57,
  },
  {
    businessName: "Tienda Colombiana Mi Tierrita",
    taxId: cif("B", "8556021"),
    businessType: "GROCERY",
    contactName: "María Fernanda Rojas",
    email: "mitierrita.leganes@correo.example",
    phone: "+34 911 287 564",
    address: { line: "Avenida de Fuenlabrada 60", city: "Leganés", postalCode: "28912", province: "Madrid" },
    volume: "150–200 € por semana",
    state: "ACTIVE",
    priceList: "general",
    route: "sur",
    days: [4],
    basket: [["sro-p5", ["6", "8"]], ["mor-u", ["6", "8"]], ["but-p20", ["3", "4"]], ["are-p10", ["8", "10"]], ["chi-b500", ["4", "6"]]],
    registeredDaysAgo: 50,
  },
  {
    businessName: "Alimentación Los Andes",
    taxId: nif(48_917_532),
    businessType: "RETAILER",
    contactName: "Wilson Cárdenas",
    email: "losandes.fuenla@correo.example",
    phone: "+34 674 220 913",
    address: { line: "Calle de la Constitución 12", city: "Fuenlabrada", postalCode: "28943", province: "Madrid", instructions: "Cierra de 14:00 a 17:00." },
    volume: "Pedido semanal, unos 120 €",
    state: "ACTIVE",
    priceList: "general",
    route: "sur",
    days: [4],
    basket: [["sro-p5", ["4", "5"]], ["ant-p10", ["2", "3"]], ["are-p10", ["6"]], ["hog-u", ["4", "6"]]],
    registeredDaysAgo: 45,
  },
  {
    businessName: "Restaurante Sazón Llanero",
    taxId: cif("B", "8632847"),
    businessType: "RESTAURANT",
    contactName: "Yeison Arley Gutiérrez",
    email: "cocina@sazonllanero.example",
    phone: "+34 916 541 732",
    address: { line: "Avenida de España 25", city: "Alcobendas", postalCode: "28100", province: "Madrid", instructions: "Aparcar en carga y descarga de la esquina." },
    volume: "Unos 300 € por semana",
    state: "ACTIVE",
    priceList: "horeca",
    route: "norte",
    days: [2, 5],
    basket: [["lon-kg", ["3", "3,5", "4"]], ["chi-kg", ["3", "4"]], ["sro-kg", ["2", "2,5"]], ["are-c12", ["1"]]],
    orderNotes: ["Por favor, longaniza en ristras enteras."],
    registeredDaysAgo: 52,
  },
  {
    businessName: "Distribuciones Andinas Ibérica S.L.",
    taxId: cif("B", "8890163"),
    businessType: "DISTRIBUTOR",
    contactName: "Hernán Darío Zapata",
    email: "logistica@andinasiberica.example",
    phone: "+34 916 590 418",
    address: { line: "Calle del Hierro 8, nave 12, Polígono Industrial Sur", city: "San Sebastián de los Reyes", postalCode: "28703", province: "Madrid", instructions: "Muelle 2. Entregar con albarán sin valorar." },
    volume: "Más de 1.000 € por semana",
    state: "ACTIVE",
    priceList: "dist",
    route: "norte",
    days: [2],
    basket: [["ant-c6", ["4", "5", "6"]], ["mor-p4", ["8", "10"]], ["are-c12", ["6", "8", "10"]], ["chi-b500", ["20", "24"]], ["but-p20", ["10", "12"]]],
    registeredDaysAgo: 59,
  },
  {
    businessName: "Café Bar La Esquina del Café",
    taxId: nif(70_318_244),
    businessType: "RESTAURANT",
    contactName: "Paola Andrea Henao",
    email: "laesquinadelcafe@correo.example",
    phone: "+34 691 335 802",
    address: { line: "Calle de Embajadores 150", city: "Madrid", postalCode: "28045", province: "Madrid" },
    volume: "Pedido pequeño cada semana",
    state: "ACTIVE",
    priceList: "horeca",
    route: "centro",
    days: [5],
    basket: [["are-p10", ["4", "5"]], ["cho-p5", ["4", "6"]], ["ahu-p6", ["3", "4"]], ["but-p20", ["2"]]],
    registeredDaysAgo: 40,
  },
  {
    businessName: "Restaurante Macondo",
    taxId: cif("B", "8475126"),
    businessType: "RESTAURANT",
    contactName: "Gabriel Eligio Buendía",
    email: "macondo.rest@correo.example",
    phone: "+34 918 802 147",
    address: { line: "Calle Mayor 33", city: "Alcalá de Henares", postalCode: "28801", province: "Madrid" },
    volume: "Unos 150 € por semana",
    state: "DEACTIVATED",
    priceList: "horeca",
    route: "norte",
    days: [5],
    basket: [["ant-p10", ["2"]], ["mor-u", ["6"]], ["are-p10", ["4"]]],
    registeredDaysAgo: 56,
    deactivatedDaysAgo: 20,
  },
  {
    businessName: "Arepera La Sabrosura",
    taxId: cif("B", "8902381"),
    businessType: "RESTAURANT",
    contactName: "Katherine Lozano",
    email: "hola@lasabrosura.example",
    phone: "+34 640 517 296",
    address: { line: "Calle Pesquera 7", city: "Torrejón de Ardoz", postalCode: "28850", province: "Madrid" },
    volume: "Empezaríamos con 100–150 € por semana",
    state: "PENDING",
    registeredDaysAgo: 1,
  },
  {
    businessName: "Carnicería Hermanos Quintero",
    taxId: cif("B", "8361942"),
    businessType: "RETAILER",
    contactName: "Óscar Quintero",
    email: "hnosquintero@correo.example",
    phone: "+34 918 893 504",
    address: { line: "Avenida de Meco 41", city: "Alcalá de Henares", postalCode: "28805", province: "Madrid" },
    volume: "Queremos probar con chorizo y morcilla",
    state: "PENDING",
    registeredDaysAgo: 2,
  },
  {
    businessName: "Bar El Rincón Caleño",
    taxId: cif("B", "9612473"),
    businessType: "RESTAURANT",
    contactName: "Jairo Andrés Mosquera",
    email: "rinconcaleno@correo.example",
    phone: "+34 963 451 228",
    address: { line: "Calle de Cuba 18", city: "Valencia", postalCode: "46006", province: "Valencia" },
    volume: "Unos 200 € por semana",
    state: "REJECTED",
    rejectionReason: "Por ahora solo repartimos en la Comunidad de Madrid. Os avisaremos si abrimos ruta en Valencia.",
    registeredDaysAgo: 25,
  },
];

const DELIVERY_SETTINGS = { deliveryWeekdays: ["2", "4", "5"], cutoffTime: "14:00", leadDays: "1", horizonDays: "21", minimumOrder: "60" };
const DELIVERY_WEEKDAYS = [2, 4, 5];

/** Fixed-date national holidays plus the Community of Madrid's 2 May. */
const HOLIDAYS: Record<string, string> = {
  "01-01": "Año Nuevo",
  "01-06": "Epifanía del Señor",
  "05-01": "Fiesta del Trabajo",
  "05-02": "Fiesta de la Comunidad de Madrid",
  "08-15": "Asunción de la Virgen",
  "10-12": "Fiesta Nacional de España",
  "11-01": "Todos los Santos",
  "12-06": "Día de la Constitución",
  "12-08": "Inmaculada Concepción",
  "12-25": "Navidad",
};
const holidayOf = (iso: string) => HOLIDAYS[iso.slice(5)];

// ---------------------------------------------------------------- photos

/** One photo per product, already squooshed to WebP (scripts/demo-images/CREDITS.md). */
const DEMO_IMAGES_DIR = join(process.cwd(), "scripts", "demo-images");

function demoPhoto(sku: string): Uint8Array | null {
  const path = join(DEMO_IMAGES_DIR, `${sku}.webp`);
  return existsSync(path) ? new Uint8Array(readFileSync(path)) : null;
}

interface PhotoUploader {
  readonly catalog: {
    uploadImage(session: Session, productId: string, input: { bytes: Uint8Array; altText: unknown }): Promise<Result<{ imageId: string }>>;
  };
}

async function addPhoto(app: PhotoUploader, admin: Session, product: { id: string; sku: string; name: string }): Promise<boolean> {
  const bytes = demoPhoto(product.sku);
  if (!bytes) return false;
  must(await app.catalog.uploadImage(admin, product.id, { bytes, altText: product.name }), `photo ${product.sku}`);
  return true;
}

/** Adds the photos to demo products that have none, without touching anything else. */
async function addMissingPhotos(sql: postgres.Sql): Promise<void> {
  const { createContainer } = await import("../src/server/container");
  const app = createContainer({ sendNotifications: false });
  try {
    const [adminRow] = await sql<{ id: string }[]>`select id from public.app_users where email = ${ADMIN.email}`;
    if (!adminRow) throw new Error(`The demo administrator (${ADMIN.email}) does not exist: this is not a demo database.`);
    const admin: Session = { userId: adminRow.id, email: ADMIN.email, fullName: ADMIN.fullName, role: "ADMIN", customer: null };
    const products = await sql<{ id: string; sku: string; name: string }[]>`
      select p.id, p.sku, p.name from public.products p
      where not exists (select 1 from public.product_images i where i.product_id = p.id)
      order by p.sku`;
    let added = 0;
    for (const product of products) if (await addPhoto(app, admin, product)) added += 1;
    console.warn(`Photos added to ${added} product(s); products that already had photos were left as they were.`);
  } finally {
    await app.close();
  }
}

// ---------------------------------------------------------------- seeding

async function main(): Promise<void> {
  loadEnvConfig(process.cwd());
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const supabaseUrl = process.env.SUPABASE_URL ?? "";
  const toStaging = process.argv.includes("--staging");
  const allowed = toStaging
    ? Boolean(databaseUrl && supabaseUrl) && isStaging(supabaseUrl, databaseUrl)
    : Boolean(databaseUrl && supabaseUrl) && isLocal(databaseUrl) && isLocal(supabaseUrl);
  if (!allowed) {
    throw new Error("The demo seed only runs against the local Supabase, or the staging project with --staging. Nothing was changed.");
  }

  // prepare: false for Supabase's transaction pooler (staging).
  const sql = postgres(databaseUrl, { max: 1, prepare: false });
  if (process.argv.includes("--images-only")) {
    try {
      await addMissingPhotos(sql);
    } finally {
      await sql.end();
    }
    return;
  }
  const [existing] = await sql<{ count: string }[]>`select count(*)::text as count from public.customers`;
  if (existing?.count !== "0") {
    await sql.end();
    throw new Error("The database already has customers. Run `pnpm db:reset` first, then `pnpm demo:seed`.");
  }

  let current = new Date();
  const realNow = new Date();
  const clock = { now: () => current };
  const setClock = (at: Date) => {
    current = at.getTime() > realNow.getTime() ? realNow : at;
  };
  const { createContainer } = await import("../src/server/container");
  // The simulated history must not send e-mails to anyone (ADR-0022).
  const app = createContainer({ clock, sendNotifications: false });
  const today = isoOf(realNow);
  const userIdOf = async (email: string) => {
    const [row] = await sql<{ id: string }[]>`select id from public.app_users where email = ${email}`;
    if (!row) throw new Error(`User not found: ${email}`);
    return row.id;
  };

  try {
    // Administrator and company, as they would have been set up before the first customer.
    const start = addDays(today, -HISTORY_DAYS - 25);
    setClock(madrid(start, "09:00"));
    const { userId: adminId } = must(await app.identity.provisionUserAccount({ ...ADMIN, role: "ADMIN" }), "admin");
    const admin: Session = { userId: adminId, email: ADMIN.email, fullName: ADMIN.fullName, role: "ADMIN", customer: null };
    must(await app.company.updateSettings(admin, COMPANY), "company");
    must(await app.orders.updateDeliverySettings(admin, DELIVERY_SETTINGS), "delivery settings");

    // Catalog.
    const formatIds = new Map<string, string>();
    const formatSeeds = new Map<string, FormatSeed>();
    for (const product of PRODUCTS) {
      const { productId } = must(
        await app.catalog.createProduct(admin, { sku: product.sku, name: product.name, description: product.description, vatRateBp: 1000, isAvailable: product.available ?? true }),
        product.sku,
      );
      await addPhoto(app, admin, { id: productId, sku: product.sku, name: product.name });
      for (const [index, format] of product.formats.entries()) {
        const { formatId } = must(
          await app.catalog.createFormat(admin, productId, {
            name: format.name,
            unit: format.unit,
            decimals: format.decimals,
            minimum: format.minimum,
            step: format.step,
            nominalWeight: format.nominalWeight ?? "",
            isAvailable: format.available ?? true,
            sortOrder: index,
          }),
          format.key,
        );
        formatIds.set(format.key, formatId);
        formatSeeds.set(format.key, format);
      }
    }

    // Price lists: the general list, and discounts for hospitality and distributors.
    const priceListIds = new Map<PriceListKey, string>();
    // The schema already ships a default "Tarifa general"; reuse it and describe it.
    const existingLists = must(await app.pricing.listForAdmin(admin), "price lists");
    for (const list of PRICE_LISTS) {
      const found = existingLists.find((entry) => entry.name === list.name);
      const fields = { name: list.name, description: list.description };
      const priceListId = found
        ? (must(await app.pricing.updatePriceList(admin, found.id, fields), list.name), found.id)
        : must(await app.pricing.createPriceList(admin, fields), list.name).priceListId;
      const prices: Record<string, string> = {};
      for (const [key, format] of formatSeeds) prices[formatIds.get(key) as string] = cents(format.price * list.factor);
      must(await app.pricing.savePrices(admin, priceListId, { prices }), `${list.name} prices`);
      priceListIds.set(list.key, priceListId);
    }

    const routeIds = new Map<RouteKey, string>();
    for (const route of ROUTES) {
      const { routeId } = must(await app.delivery.createRoute(admin, { name: route.name, description: route.description, isActive: true }), route.name);
      routeIds.set(route.key, routeId);
    }

    // Customers: registration, then the administrator's decision.
    const sessions = new Map<string, Session>();
    const customerIds = new Map<string, string>();
    for (const customer of CUSTOMERS) {
      const registeredOn = addDays(today, -customer.registeredDaysAgo);
      setClock(madrid(registeredOn, "18:30"));
      const { customerId } = must(
        await app.customers.register({
          businessName: customer.businessName,
          taxId: customer.taxId,
          businessType: customer.businessType,
          contactName: customer.contactName,
          email: customer.email,
          phone: customer.phone,
          billingAddress: { line: customer.address.line, city: customer.address.city, postalCode: customer.address.postalCode, province: customer.address.province },
          deliveryAddress: { ...customer.address, instructions: customer.address.instructions ?? null },
          estimatedOrderVolume: customer.volume,
          password: CUSTOMER_PASSWORD,
        }),
        customer.businessName,
      );
      customerIds.set(customer.email, customerId);
      // Registration has no clock (the database stamps it); back-date it to keep the story coherent.
      await sql`update public.customers set created_at = ${madrid(registeredOn, "18:30")} where id = ${customerId}`;

      const decidedOn = addDays(registeredOn, 1);
      setClock(madrid(decidedOn, "10:15"));
      if (customer.state === "REJECTED") {
        must(await app.customers.reject(admin, { customerId, reason: customer.rejectionReason }), "reject");
        continue;
      }
      if (customer.state === "PENDING" || !customer.priceList || !customer.route) continue;
      must(await app.customers.approve(admin, { customerId, priceListId: priceListIds.get(customer.priceList) }), "approve");
      must(await app.delivery.assignCustomerRoute(admin, customerId, { routeId: routeIds.get(customer.route) }), "route");
      sessions.set(customer.email, {
        userId: await userIdOf(customer.email),
        email: customer.email,
        fullName: customer.contactName,
        role: "CUSTOMER",
        customer: { id: customerId, status: "ACTIVE", businessName: customer.businessName },
      });
    }

    // Holidays ahead are closed for deliveries.
    setClock(realNow);
    for (let day = 0; day <= 60; day += 1) {
      const iso = addDays(today, day);
      const holiday = holidayOf(iso);
      if (holiday && DELIVERY_WEEKDAYS.includes(isoWeekday(iso))) {
        must(await app.orders.addBlackoutDate(admin, { date: iso, reason: `Festivo: ${holiday}` }), `blackout ${iso}`);
      }
    }

    const placeOrder = async (customer: CustomerSeed, deliveryDate: string, placedAt: Date) => {
      const session = sessions.get(customer.email) as Session;
      setClock(placedAt);
      for (const [key, quantities] of customer.basket ?? []) {
        if (chance(0.2)) continue; // not every line every time
        must(await app.orders.addToCart(session, { formatId: formatIds.get(key), quantity: pick(quantities) }), `cart ${key}`);
      }
      let checkout = must(await app.orders.getCheckout(session), "checkout");
      // Below the minimum order the customer adds more of their usual products, as the app asks.
      for (let line = 0; !checkout.minimumReached && line < 8; line += 1) {
        const [key, quantities] = customer.basket?.[line % (customer.basket?.length ?? 1)] ?? [];
        must(await app.orders.addToCart(session, { formatId: formatIds.get(key as string), quantity: quantities?.at(-1) }), "top up");
        checkout = must(await app.orders.getCheckout(session), "checkout");
      }
      if (!checkout.deliveryDates.some((date) => date.toString() === deliveryDate)) {
        throw new Error(`${deliveryDate} is not available on ${placedAt.toISOString()} for ${customer.businessName}`);
      }
      const notes = customer.orderNotes && chance(0.25) ? pick(customer.orderNotes) : null;
      return must(await app.orders.placeOrder(session, { deliveryDate, notes, cartVersion: checkout.cart.version }), "order");
    };

    const advance = async (orderId: string, to: string, at: Date, reason?: string) => {
      setClock(at);
      must(await app.orders.changeStatus(admin, orderId, { to, reason }), `${to}`);
    };

    const deliver = async (orderId: string, deliveryDate: string, valued: boolean, options: { adjust?: boolean } = {}) => {
      const previous = addDays(deliveryDate, -1);
      await advance(orderId, "CONFIRMED", madrid(previous, "08:40"));
      await advance(orderId, "PREPARING", madrid(previous, "15:30"));
      await advance(orderId, "READY_FOR_DELIVERY", madrid(deliveryDate, "06:15"));
      setClock(madrid(deliveryDate, "06:30"));
      const { noteId } = must(await app.delivery.createDraft(admin, orderId), "note draft");
      const view = must(await app.delivery.getNote(admin, noteId), "note");
      const fields: Record<string, string> = {};
      let observations: string | null = null;
      for (const line of view.note.lines) {
        // Products with a nominal weight are weighed when loading the van.
        if (line.nominalWeightMilli !== null && line.unit !== "KILOGRAM" && chance(0.5)) {
          const expected = (line.nominalWeightMilli * line.requestedMilli) / 1_000_000;
          const weighed = expected * (0.96 + random() * 0.08);
          fields[`delivered.${line.id}`] = String(line.requestedMilli / 1000).replace(".", ",");
          fields[`actualWeight.${line.id}`] = weighed.toFixed(3).replace(".", ",");
        }
      }
      if (options.adjust) {
        const short = view.note.lines.find((line) => line.unit === "PACKAGE" && line.requestedMilli >= 2000);
        if (short) {
          fields[`delivered.${short.id}`] = String(short.requestedMilli / 1000 - 1);
          delete fields[`actualWeight.${short.id}`];
          observations = `Falta 1 × ${short.productName} (${short.formatName}): sin existencias. Se repone en el próximo reparto.`;
        }
      }
      must(await app.delivery.saveDraft(admin, noteId, { ...fields, observations }), "save note");
      must(await app.delivery.issue(admin, noteId, { valued: valued ? "VALUED" : "NOT_VALUED" }), "issue note");
      await advance(orderId, "IN_DELIVERY", madrid(deliveryDate, "07:10"));
      await advance(orderId, "DELIVERED", madrid(deliveryDate, chance(0.5) ? "10:20" : "12:05"));
      return noteId;
    };

    // Six weeks of history, delivery day by delivery day.
    let adjustedOnce = false;
    let voidedOnce = false;
    let cancelledByAdmin = false;
    const active = CUSTOMERS.filter((c) => sessions.has(c.email));
    for (let back = HISTORY_DAYS; back >= 1; back -= 1) {
      const day = addDays(today, -back);
      const weekday = isoWeekday(day);
      if (!DELIVERY_WEEKDAYS.includes(weekday) || holidayOf(day)) continue;
      // Orders arrive through the morning, before the 14:00 cutoff, in increasing order.
      let minuteOfDay = 8 * 60;
      for (const customer of active) {
        if (!customer.days?.includes(weekday)) continue;
        if (addDays(today, -customer.registeredDaysAgo + 2) > day) continue;
        if (customer.deactivatedDaysAgo !== undefined && day > addDays(today, -customer.deactivatedDaysAgo - 1)) continue;
        if (chance(0.12)) continue; // a skipped week
        const placedOn = addDays(day, weekday === 2 ? -3 : -2); // Tuesdays are ordered on Saturday
        minuteOfDay += 7 + Math.floor(random() * 33);
        const time = `${String(Math.floor(minuteOfDay / 60)).padStart(2, "0")}:${String(minuteOfDay % 60).padStart(2, "0")}`;
        const { orderId } = await placeOrder(customer, day, madrid(placedOn, time));

        if (!cancelledByAdmin && back < 25 && customer.businessType === "GROCERY") {
          cancelledByAdmin = true;
          await advance(orderId, "CONFIRMED", madrid(addDays(day, -1), "08:40"));
          await advance(orderId, "CANCELLED", madrid(addDays(day, -1), "11:20"), "El cliente avisó por teléfono: cierra esta semana por obras en el local.");
          continue;
        }
        const valued = customer.businessType !== "DISTRIBUTOR";
        const adjust = !adjustedOnce && back < 30 && customer.businessType === "GROCERY";
        if (adjust) adjustedOnce = true;
        const noteId = await deliver(orderId, day, valued, { adjust });

        if (!voidedOnce && back < 20 && customer.businessType === "RESTAURANT") {
          // A weighing mistake spotted after issuing: voided and issued again.
          voidedOnce = true;
          setClock(madrid(day, "13:30"));
          must(await app.delivery.void(admin, noteId, { reason: "Peso real mal anotado en una línea; se corrige y se emite de nuevo." }), "void");
          const { noteId: again } = must(await app.delivery.createDraft(admin, orderId), "redraft");
          must(await app.delivery.issue(admin, again, { valued: "VALUED" }), "reissue");
        }
      }
    }

    // The Macondo restaurant closed: deactivated after its last delivery.
    for (const customer of active) {
      if (customer.deactivatedDaysAgo === undefined) continue;
      setClock(madrid(addDays(today, -customer.deactivatedDaysAgo), "09:30"));
      must(await app.customers.deactivate(admin, { customerId: customerIds.get(customer.email) }), "deactivate");
    }

    // This week: orders for the next delivery days, some already confirmed.
    setClock(realNow);
    const nextDates = must(await app.orders.getCheckout(sessions.get(active[0]?.email ?? "") as Session), "dates").deliveryDates.map(String);
    const [firstDate, secondDate] = nextDates;
    let cancelledByCustomer = false;
    // Placed over the last two days, in time order so numbers follow the clock.
    const upcoming = active
      .filter((customer) => customer.deactivatedDaysAgo === undefined)
      .map((customer) => ({
        customer,
        date: customer.days?.includes(isoWeekday(firstDate ?? "")) ? firstDate : secondDate,
        hoursAgo: 2 + Math.floor(random() * 46),
      }))
      .sort((a, b) => b.hoursAgo - a.hoursAgo);
    for (const { customer, date, hoursAgo } of upcoming) {
      if (!date) continue;
      const placedAt = new Date(realNow.getTime() - hoursAgo * 3_600_000);
      const { orderId } = await placeOrder(customer, date, placedAt);
      // Orders from before yesterday were confirmed at the start of the next working morning.
      const confirmAt = madrid(addDays(isoOf(placedAt), 1), "09:05");
      if (hoursAgo > 30 && confirmAt < realNow) await advance(orderId, "CONFIRMED", confirmAt);
      else if (!cancelledByCustomer && customer.businessType === "RESTAURANT") {
        cancelledByCustomer = true;
        setClock(new Date(placedAt.getTime() + 40 * 60_000));
        const session = sessions.get(customer.email) as Session;
        must(await app.orders.cancelMyOrder(session, orderId, { reason: "Me equivoqué de cantidades, hago otro pedido." }), "cancel");
        await placeOrder(customer, date, new Date(placedAt.getTime() + 45 * 60_000));
      }
    }

    console.warn(`Demo data ready (${today}). Sign in at /acceso:`);
    console.warn(`  Administración: ${ADMIN.email} / ${ADMIN.password}`);
    for (const customer of active.filter((c) => c.deactivatedDaysAgo === undefined).slice(0, 3)) {
      console.warn(`  ${customer.businessName}: ${customer.email} / ${CUSTOMER_PASSWORD}`);
    }
    console.warn(`  (every demo customer uses the password ${CUSTOMER_PASSWORD})`);
  } finally {
    await app.close();
    await sql.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
