export interface SeedBranch {
  _id: string;
  name: string;
  code: string;
  address: string;
  phone: string;
  managerName: string;
  isActive: boolean;
}

export interface SeedProduct {
  _id: string;
  title: string;
  sku: string;
  brand: string;
  category: string;
  buyingPrice: number;
  sellingPrice: number;
  stock: number;
  lowStockThreshold: number;
  branchId: string;
  unit: string;
  image?: string;
  status: "ACTIVE" | "INACTIVE";
}

export interface SeedOrderItem {
  productId: string;
  title: string;
  qty: number;
  unitPrice: number;
  buyingPrice: number;
  total: number;
}

export interface SeedOrder {
  _id: string;
  orderNumber: string;
  branchId: string;
  customerName: string;
  customerPhone: string;
  channel: "pos" | "website" | "apps" | "dealer" | "wholesale" | "retail";
  paymentMethod: "CASH" | "BANK" | "BKASH" | "NAGAD" | "DUE";
  items: SeedOrderItem[];
  subtotal: number;
  discount: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  profit: number;
  status: "COMPLETED" | "PENDING" | "PROCESSING" | "RETURNED" | "CANCELLED";
  createdAt: string;
}

export interface SeedPurchase {
  _id: string;
  invoiceNo: string;
  branchId: string;
  supplierName: string;
  supplierPhone: string;
  productId?: string;
  productTitle?: string;
  quantity: number;
  unitCost: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  status: "RECEIVED" | "PENDING" | "CANCELLED";
  createdAt: string;
}

export interface SeedQuotation {
  _id: string;
  quoteNo: string;
  branchId: string;
  customerName: string;
  customerPhone: string;
  itemsSummary: string;
  totalAmount: number;
  validUntil: string;
  status: "DRAFT" | "SENT" | "APPROVED" | "EXPIRED";
  createdAt: string;
}

export interface SeedDealer {
  _id: string;
  name: string;
  shopName: string;
  phone: string;
  address: string;
  district: string;
  creditLimit: number;
  dueBalance: number;
  totalPurchases: number;
  totalOrders: number;
  discountPercent: number;
  isActive: boolean;
}

export interface SeedCustomer {
  _id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  type: "apps" | "website" | "wholesale" | "retail";
  totalOrders: number;
  totalSpent: number;
  dueAmount: number;
}

export interface SeedEmployee {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role:
    | "Super Admin"
    | "Branch Manager"
    | "Sales Executive"
    | "Accountant"
    | "Store Keeper";
  branchId: string;
  salary: number;
  isActive: boolean;
}

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

export const INITIAL_BRANCHES: SeedBranch[] = [
  {
    _id: "branch-jashore",
    name: "Jashore Main Branch",
    code: "JSR-01",
    address: "47 Lalboru Super Market, R.N Road, Jashore",
    phone: "01851644433",
    managerName: "Kamrul Hasan",
    isActive: true,
  },
  {
    _id: "branch-dhaka",
    name: "Dhaka Mirpur Hub",
    code: "DHK-02",
    address: "Plot 12, Mirpur-10, Dhaka",
    phone: "01602047510",
    managerName: "Tanvir Ahmed",
    isActive: true,
  },
  {
    _id: "branch-khulna",
    name: "Khulna City Point",
    code: "KHL-03",
    address: "KDA Avenue, Sonadanga, Khulna",
    phone: "01602047512",
    managerName: "Rakibul Islam",
    isActive: true,
  },
];

export const INITIAL_PRODUCTS: SeedProduct[] = [
  {
    _id: "prd-1",
    title: "LOCK KIT SET TVS METRO NEW.M (SELF)",
    sku: "N8211780",
    brand: "TVS",
    category: "All Bike Spare Parts",
    buyingPrice: 1388.36,
    sellingPrice: 1650.1,
    stock: 42,
    lowStockThreshold: 10,
    branchId: "branch-jashore",
    unit: "Set",
    status: "ACTIVE",
  },
  {
    _id: "prd-2",
    title: "DISC BRAKE PAD SHOE (FRONT) TVS RTR",
    sku: "N9111300",
    brand: "TVS",
    category: "Brake",
    buyingPrice: 434.7,
    sellingPrice: 532.98,
    stock: 118,
    lowStockThreshold: 15,
    branchId: "branch-jashore",
    unit: "Pair",
    status: "ACTIVE",
  },
  {
    _id: "prd-3",
    title: "BALL RACHER (SMALL) TVS METRO/RTR",
    sku: "N4320300",
    brand: "TVS",
    category: "Steering",
    buyingPrice: 573.6,
    sellingPrice: 669.2,
    stock: 3,
    lowStockThreshold: 8,
    branchId: "branch-dhaka",
    unit: "Set",
    status: "ACTIVE",
  },
  {
    _id: "prd-4",
    title: "FULL SYNTHETIC 10W-40 ENGINE OIL (1L)",
    sku: "OIL-10W40",
    brand: "YAMAHA",
    category: "Engine Oil & Lubricants",
    buyingPrice: 1050,
    sellingPrice: 1290,
    stock: 260,
    lowStockThreshold: 20,
    branchId: "branch-jashore",
    unit: "Bottle",
    status: "ACTIVE",
  },
  {
    _id: "prd-5",
    title: "HIGH GRIP TUBELESS SPORT TIRE 140/70-17",
    sku: "TIR-14070",
    brand: "HONDA",
    category: "Tire",
    buyingPrice: 2850,
    sellingPrice: 3450,
    stock: 64,
    lowStockThreshold: 8,
    branchId: "branch-dhaka",
    unit: "Pcs",
    status: "ACTIVE",
  },
  {
    _id: "prd-6",
    title: "LUMINA TYRE SEALANT & CARE GEL 500ML",
    sku: "LUM-500TS",
    brand: "LUMINA",
    category: "Bike Care Product",
    buyingPrice: 310,
    sellingPrice: 420,
    stock: 4,
    lowStockThreshold: 12,
    branchId: "branch-khulna",
    unit: "Bottle",
    status: "ACTIVE",
  },
  {
    _id: "prd-7",
    title: "CHAIN SPROCKET KIT BAJAJ PULSAR N160",
    sku: "BAJ-N160CS",
    brand: "BAJAJ",
    category: "Drive Train",
    buyingPrice: 1850,
    sellingPrice: 2290,
    stock: 92,
    lowStockThreshold: 10,
    branchId: "branch-jashore",
    unit: "Kit",
    status: "ACTIVE",
  },
  {
    _id: "prd-8",
    title: "DRUM BRAKE SHOE SET TVS METRO/RTR",
    sku: "3171090",
    brand: "TVS",
    category: "Brake",
    buyingPrice: 195,
    sellingPrice: 246,
    stock: 2,
    lowStockThreshold: 10,
    branchId: "branch-khulna",
    unit: "Set",
    status: "ACTIVE",
  },
  {
    _id: "prd-9",
    title: "HERO SPLENDOR CLUTCH PLATE ASSEMBLY",
    sku: "HRO-CP110",
    brand: "HERO",
    category: "Engine Parts",
    buyingPrice: 680,
    sellingPrice: 890,
    stock: 145,
    lowStockThreshold: 15,
    branchId: "branch-dhaka",
    unit: "Set",
    status: "ACTIVE",
  },
  {
    _id: "prd-10",
    title: "SUZUKI GIXXER SF LED HEADLIGHT UNIT",
    sku: "SZK-LED-SF",
    brand: "SUZUKI",
    category: "Electrical",
    buyingPrice: 4200,
    sellingPrice: 4950,
    stock: 26,
    lowStockThreshold: 5,
    branchId: "branch-jashore",
    unit: "Pcs",
    status: "ACTIVE",
  },
];

export const INITIAL_ORDERS: SeedOrder[] = [
  {
    _id: "ord-1001",
    orderNumber: "WEB-1001",
    branchId: "branch-jashore",
    customerName: "Sajjad Hossain",
    customerPhone: "01711223344",
    channel: "pos",
    paymentMethod: "CASH",
    items: [
      {
        productId: "prd-4",
        title: "FULL SYNTHETIC 10W-40 ENGINE OIL (1L)",
        qty: 4,
        unitPrice: 1290,
        buyingPrice: 1050,
        total: 5160,
      },
      {
        productId: "prd-2",
        title: "DISC BRAKE PAD SHOE (FRONT) TVS RTR",
        qty: 3,
        unitPrice: 533,
        buyingPrice: 435,
        total: 1599,
      },
    ],
    subtotal: 6759,
    discount: 0,
    totalAmount: 6759,
    paidAmount: 6759,
    dueAmount: 0,
    profit: 1254,
    status: "COMPLETED",
    createdAt: daysAgoIso(0),
  },
  {
    _id: "ord-1002",
    orderNumber: "DLR-1002",
    branchId: "branch-dhaka",
    customerName: "Karim Auto Enterprise",
    customerPhone: "01899887766",
    channel: "dealer",
    paymentMethod: "BANK",
    items: [
      {
        productId: "prd-5",
        title: "HIGH GRIP TUBELESS SPORT TIRE 140/70-17",
        qty: 12,
        unitPrice: 3450,
        buyingPrice: 2850,
        total: 41400,
      },
    ],
    subtotal: 41400,
    discount: 1400,
    totalAmount: 40000,
    paidAmount: 28000,
    dueAmount: 12000,
    profit: 5800,
    status: "COMPLETED",
    createdAt: daysAgoIso(2),
  },
  {
    _id: "ord-1003",
    orderNumber: "APP-1003",
    branchId: "branch-jashore",
    customerName: "Mahmudul Hasan",
    customerPhone: "01944556677",
    channel: "apps",
    paymentMethod: "BKASH",
    items: [
      {
        productId: "prd-7",
        title: "CHAIN SPROCKET KIT BAJAJ PULSAR N160",
        qty: 6,
        unitPrice: 2290,
        buyingPrice: 1850,
        total: 13740,
      },
    ],
    subtotal: 13740,
    discount: 240,
    totalAmount: 13500,
    paidAmount: 13500,
    dueAmount: 0,
    profit: 2400,
    status: "COMPLETED",
    createdAt: daysAgoIso(5),
  },
  {
    _id: "ord-1004",
    orderNumber: "WEB-1004",
    branchId: "branch-khulna",
    customerName: "Nafis Riders Corner",
    customerPhone: "01755667788",
    channel: "wholesale",
    paymentMethod: "DUE",
    items: [
      {
        productId: "prd-10",
        title: "SUZUKI GIXXER SF LED HEADLIGHT UNIT",
        qty: 5,
        unitPrice: 4950,
        buyingPrice: 4200,
        total: 24750,
      },
    ],
    subtotal: 24750,
    discount: 0,
    totalAmount: 24750,
    paidAmount: 15000,
    dueAmount: 9750,
    profit: 3750,
    status: "PROCESSING",
    createdAt: daysAgoIso(9),
  },
  {
    _id: "ord-1005",
    orderNumber: "POS-1005",
    branchId: "branch-jashore",
    customerName: "Rashedul Karim",
    customerPhone: "01677889900",
    channel: "retail",
    paymentMethod: "CASH",
    items: [
      {
        productId: "prd-1",
        title: "LOCK KIT SET TVS METRO NEW.M (SELF)",
        qty: 2,
        unitPrice: 1650,
        buyingPrice: 1388,
        total: 3300,
      },
    ],
    subtotal: 3300,
    discount: 0,
    totalAmount: 3300,
    paidAmount: 0,
    dueAmount: 0,
    profit: 0,
    status: "RETURNED",
    createdAt: daysAgoIso(14),
  },
  {
    _id: "ord-1006",
    orderNumber: "WEB-1006",
    branchId: "branch-dhaka",
    customerName: "Fahim Ahmed",
    customerPhone: "01733445566",
    channel: "website",
    paymentMethod: "NAGAD",
    items: [
      {
        productId: "prd-9",
        title: "HERO SPLENDOR CLUTCH PLATE ASSEMBLY",
        qty: 20,
        unitPrice: 890,
        buyingPrice: 680,
        total: 17800,
      },
    ],
    subtotal: 17800,
    discount: 300,
    totalAmount: 17500,
    paidAmount: 17500,
    dueAmount: 0,
    profit: 3900,
    status: "COMPLETED",
    createdAt: daysAgoIso(22),
  },
];

export const INITIAL_PURCHASES: SeedPurchase[] = [
  {
    _id: "pur-101",
    invoiceNo: "PUR-2026-01",
    branchId: "branch-jashore",
    supplierName: "TVS Genuine Parts BD",
    supplierPhone: "01710002211",
    productId: "prd-2",
    productTitle: "DISC BRAKE PAD SHOE (FRONT) TVS RTR",
    quantity: 50,
    unitCost: 430,
    totalAmount: 21500,
    paidAmount: 21500,
    dueAmount: 0,
    status: "RECEIVED",
    createdAt: daysAgoIso(1),
  },
  {
    _id: "pur-102",
    invoiceNo: "PUR-2026-02",
    branchId: "branch-dhaka",
    supplierName: "Yamaha Lube Distributors",
    supplierPhone: "01812345678",
    productId: "prd-4",
    productTitle: "FULL SYNTHETIC 10W-40 ENGINE OIL (1L)",
    quantity: 30,
    unitCost: 1020,
    totalAmount: 30600,
    paidAmount: 20600,
    dueAmount: 10000,
    status: "RECEIVED",
    createdAt: daysAgoIso(6),
  },
  {
    _id: "pur-103",
    invoiceNo: "PUR-2026-03",
    branchId: "branch-khulna",
    supplierName: "Bajaj Spare Imports",
    supplierPhone: "01999887755",
    productId: "prd-7",
    productTitle: "CHAIN SPROCKET KIT BAJAJ PULSAR N160",
    quantity: 12,
    unitCost: 1800,
    totalAmount: 21600,
    paidAmount: 21600,
    dueAmount: 0,
    status: "RECEIVED",
    createdAt: daysAgoIso(18),
  },
];

export const INITIAL_QUOTATIONS: SeedQuotation[] = [
  {
    _id: "quo-201",
    quoteNo: "QTN-2026-101",
    branchId: "branch-jashore",
    customerName: "Jashore Riders Club",
    customerPhone: "01711889900",
    itemsSummary: "10× Engine Oil 10W-40, 8× Brake Pad Set",
    totalAmount: 17160,
    validUntil: "2027-01-15",
    status: "SENT",
    createdAt: daysAgoIso(2),
  },
  {
    _id: "quo-202",
    quoteNo: "QTN-2026-102",
    branchId: "branch-dhaka",
    customerName: "Metro Garage Services",
    customerPhone: "01822334455",
    itemsSummary: "6× Pulsar Chain Sprocket, 4× Tire 140/70",
    totalAmount: 27540,
    validUntil: "2027-01-20",
    status: "APPROVED",
    createdAt: daysAgoIso(4),
  },
  {
    _id: "quo-203",
    quoteNo: "QTN-2026-103",
    branchId: "branch-khulna",
    customerName: "Sabbir Motors",
    customerPhone: "01611445522",
    itemsSummary: "5× Suzuki LED Headlight Unit",
    totalAmount: 24750,
    validUntil: "2027-01-10",
    status: "DRAFT",
    createdAt: daysAgoIso(1),
  },
];

export const INITIAL_DEALERS: SeedDealer[] = [
  {
    _id: "dlr-1",
    name: "Md. Karim Uddin",
    shopName: "Karim Auto Enterprise",
    phone: "01899887766",
    address: "Boro Bazar, Dhaka",
    district: "Dhaka",
    creditLimit: 350000,
    dueBalance: 12000,
    totalPurchases: 485000,
    totalOrders: 18,
    discountPercent: 12,
    isActive: true,
  },
  {
    _id: "dlr-2",
    name: "Nafis Rahman",
    shopName: "Nafis Riders Corner",
    phone: "01755667788",
    address: "Sonadanga Main Road",
    district: "Khulna",
    creditLimit: 250000,
    dueBalance: 9750,
    totalPurchases: 312000,
    totalOrders: 11,
    discountPercent: 10,
    isActive: true,
  },
  {
    _id: "dlr-3",
    name: "Imran Hossain",
    shopName: "Imran Bike House",
    phone: "01911223388",
    address: "R.N Road, Jashore",
    district: "Jashore",
    creditLimit: 400000,
    dueBalance: 0,
    totalPurchases: 620000,
    totalOrders: 24,
    discountPercent: 15,
    isActive: true,
  },
];

export const INITIAL_CUSTOMERS: SeedCustomer[] = [
  {
    _id: "cus-1",
    name: "Sajjad Hossain",
    email: "sajjad@example.com",
    phone: "01711223344",
    address: "Jashore Sadar",
    type: "retail",
    totalOrders: 4,
    totalSpent: 14200,
    dueAmount: 0,
  },
  {
    _id: "cus-2",
    name: "Mahmudul Hasan",
    email: "mahmud@example.com",
    phone: "01944556677",
    address: "Chanchra, Jashore",
    type: "apps",
    totalOrders: 7,
    totalSpent: 28900,
    dueAmount: 0,
  },
  {
    _id: "cus-3",
    name: "Fahim Ahmed",
    email: "fahim@example.com",
    phone: "01733445566",
    address: "Mirpur-11, Dhaka",
    type: "website",
    totalOrders: 5,
    totalSpent: 24300,
    dueAmount: 0,
  },
  {
    _id: "cus-4",
    name: "Nafis Riders Corner",
    email: "nafis@riders.com",
    phone: "01755667788",
    address: "Sonadanga, Khulna",
    type: "wholesale",
    totalOrders: 11,
    totalSpent: 152400,
    dueAmount: 9750,
  },
  {
    _id: "cus-5",
    name: "Arifur Rahman",
    email: "arif@example.com",
    phone: "01688776655",
    address: "Uttara Sector 7, Dhaka",
    type: "website",
    totalOrders: 3,
    totalSpent: 9450,
    dueAmount: 0,
  },
  {
    _id: "cus-6",
    name: "Tareq Aziz",
    email: "tareq@example.com",
    phone: "01844221199",
    address: "Benapole, Jashore",
    type: "apps",
    totalOrders: 6,
    totalSpent: 18750,
    dueAmount: 0,
  },
];

export const INITIAL_EMPLOYEES: SeedEmployee[] = [
  {
    _id: "emp-1",
    name: "Super Admin",
    email: "admin@autolab.com.bd",
    phone: "01851644433",
    role: "Super Admin",
    branchId: "branch-jashore",
    salary: 65000,
    isActive: true,
  },
  {
    _id: "emp-2",
    name: "Kamrul Hasan",
    email: "kamrul@autolab.com.bd",
    phone: "01602047510",
    role: "Branch Manager",
    branchId: "branch-jashore",
    salary: 35000,
    isActive: true,
  },
  {
    _id: "emp-3",
    name: "Tanvir Ahmed",
    email: "tanvir@autolab.com.bd",
    phone: "01602047511",
    role: "Sales Executive",
    branchId: "branch-dhaka",
    salary: 24000,
    isActive: true,
  },
  {
    _id: "emp-4",
    name: "Rakibul Islam",
    email: "rakib@autolab.com.bd",
    phone: "01602047512",
    role: "Accountant",
    branchId: "branch-khulna",
    salary: 28000,
    isActive: true,
  },
];
