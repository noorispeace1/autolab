import type {
  Banner,
  Category,
  Manufacturer,
  Product,
  SiteSettings,
} from "@/types/catalog";

export const FALLBACK_SETTINGS: SiteSettings = {
  siteName: "AutoLab",
  logoUrl:
    "https://res.cloudinary.com/yp7qrlha/image/upload/v1791566036/autolabbd/logos/1cd41437-a177-42bd-8d40-2f81af6ecc49.webp",
  hotline: "01851644433",
  phones: ["01851644433", "01602047510", "01602047512"],
  emails: ["autolabbd.admin@gmail.com"],
  address: "47 Lalboru Super Market, R.N Road, Jashore, Bangladesh",
  socialLinks: [
    {
      _id: "fb-1",
      platform: "facebook",
      value: "https://www.facebook.com/webq.com.bd/",
      resolvedLink: "https://www.facebook.com/webq.com.bd/",
    },
    {
      _id: "ig-1",
      platform: "instagram",
      value: "https://www.instagram.com/webq.com.bd/",
      resolvedLink: "https://www.instagram.com/webq.com.bd/",
    },
    {
      _id: "wa-1",
      platform: "whatsapp",
      value: "01602047512",
      resolvedLink: "https://wa.me/8801602047512",
    },
  ],
};

export const FALLBACK_HERO_BANNERS: Banner[] = [
  {
    _id: "hero-1",
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1791563708/autolabbd/banners/da20c593-9fff-4697-b1c7-774338dbd7cf.webp",
    title: "AutoLab Smart Garage Parts & Service",
    position: "hero",
    status: "ACTIVE",
    sort: 0,
  },
  {
    _id: "hero-2",
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1791563777/autolabbd/banners/7dcb821f-1325-4f3a-b56d-9c2c649042a3.webp",
    title: "Genuine Motorcycle Parts & Lubricants",
    position: "hero",
    status: "ACTIVE",
    sort: 1,
  },
  {
    _id: "hero-3",
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1791564006/autolabbd/banners/58fb8650-0b7e-4459-b766-77e2b2645ded.webp",
    title: "Premium Riding Accessories",
    position: "hero",
    status: "ACTIVE",
    sort: 2,
  },
];

export const FALLBACK_SIDE_BANNERS: Banner[] = [
  {
    _id: "side-1",
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1791564080/autolabbd/banners/ef1d2bd0-da7b-4712-ab7a-17d34f6dba17.webp",
    title: "Bike-accessories",
    position: "side",
    status: "ACTIVE",
    sort: 0,
    categorySlug: "bike-accessories",
  },
  {
    _id: "side-2",
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1787580449/motolab/banners/5f175145-b634-4995-aba7-987739e324ea.webp",
    title: "Brake",
    position: "side",
    status: "ACTIVE",
    sort: 1,
    categorySlug: "brake",
  },
];

export const FALLBACK_CATEGORIES: Category[] = [
  {
    _id: "cat-1",
    title: "ALL BIKE SPARE PARTS",
    slug: "bike-accessories",
    images: [
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1791564262/autolabbd/categories/b54617f2-93d8-4af5-b224-6c037d536d26.webp",
    ],
    status: "ACTIVE",
    level: 0,
    parentId: null,
  },
  {
    _id: "cat-2",
    title: "BIKE ACCESSORIES",
    slug: "bike-accessories-all",
    images: [
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1789484617/motolab/categories/2c6106b4-7ba4-4c31-8770-03b87f0dee06.webp",
    ],
    status: "ACTIVE",
    level: 0,
    parentId: null,
  },
  {
    _id: "cat-3",
    title: "BIKE CARE PRODUCT",
    slug: "bike-care-product",
    images: [
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1789484976/motolab/categories/62e5d6b8-d178-414b-a7ae-de0fe4d4912c.webp",
    ],
    status: "ACTIVE",
    level: 0,
    parentId: null,
  },
  {
    _id: "cat-4",
    title: "ENGINE OIL AND LUBRICANTS",
    slug: "engine-oil",
    images: [
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1787581717/motolab/categories/58aea492-0853-4e9e-8952-b1c2026eec92.webp",
    ],
    status: "ACTIVE",
    level: 0,
    parentId: null,
  },
  {
    _id: "cat-5",
    title: "INDIAN AFTER MARKET PRODUCTS",
    slug: "after-market-products",
    images: [
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1791431839/autolabbd/categories/6dd34649-42e9-4b92-93cc-c0bdad210615.webp",
    ],
    status: "ACTIVE",
    level: 0,
    parentId: null,
  },
  {
    _id: "cat-6",
    title: "TIRE",
    slug: "tire",
    images: [
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1787581746/motolab/categories/208d8530-e7be-43da-85b5-068a42e43a4c.webp",
    ],
    status: "ACTIVE",
    level: 0,
    parentId: null,
  },
  // Subcategories
  {
    _id: "sub-bajaj",
    title: "ALL BAJAJ BIKES",
    slug: "all-bajaj-bike",
    status: "ACTIVE",
    level: 1,
    parentId: "cat-1",
  },
  {
    _id: "sub-tvs",
    title: "ALL TVS BIKES",
    slug: "all-tvs-bike",
    status: "ACTIVE",
    level: 1,
    parentId: "cat-1",
  },
  {
    _id: "sub-hero",
    title: "ALL HERO BIKES",
    slug: "all-hero-bike",
    status: "ACTIVE",
    level: 1,
    parentId: "cat-1",
  },
  {
    _id: "sub-yamaha",
    title: "ALL YAMAHA BIKES",
    slug: "all-yamaha-bike",
    status: "ACTIVE",
    level: 1,
    parentId: "cat-1",
  },
  // Child categories
  {
    _id: "child-pulsar",
    title: "PULSAR 150 / N160",
    slug: "pulsar-150",
    status: "ACTIVE",
    level: 2,
    parentId: "sub-bajaj",
  },
  {
    _id: "child-4v",
    title: "APACHE RTR 160 4V",
    slug: "apache-rtr-4v",
    status: "ACTIVE",
    level: 2,
    parentId: "sub-tvs",
  },
];

export const FALLBACK_MANUFACTURERS: Manufacturer[] = [
  {
    _id: "mfg-1",
    name: "LUMINA",
    slug: "lumina",
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1791564578/autolabbd/logos/e32d623e-57f1-4983-a483-c9f72930f541.webp",
  },
  {
    _id: "mfg-2",
    name: "HERO",
    slug: "hero",
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1788496457/motolab/logos/ae5bb8af-1efc-4698-a53b-c01f09081872.webp",
  },
  {
    _id: "mfg-3",
    name: "SUZUKI",
    slug: "suzuki",
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1788496387/motolab/logos/dd041c59-6c9c-4ecb-8170-29a8f4c2f615.webp",
  },
  {
    _id: "mfg-4",
    name: "TVS",
    slug: "tvs",
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1788496368/motolab/logos/41bec68f-504a-4015-a27a-a090a2aa1cc6.webp",
  },
  {
    _id: "mfg-5",
    name: "HONDA",
    slug: "honda",
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1788496340/motolab/logos/1df90fb2-419c-453b-9a43-2261ff20a9e1.webp",
  },
  {
    _id: "mfg-6",
    name: "YAMAHA",
    slug: "yamaha",
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1788233324/motolab/logos/c681e86e-26c3-4b68-a645-1ee1a706b6e2.webp",
  },
  {
    _id: "mfg-7",
    name: "BAJAJ",
    slug: "bajaj",
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1788233267/motolab/logos/1bc71eec-1872-4994-a180-92c40fab4a46.webp",
  },
];

export const FALLBACK_PRODUCTS: Product[] = [
  {
    _id: "prod-1",
    title: "DISC BRAKE PAD SHOE (FRONT) TVS APACHE RTR",
    slug: "disc-brake-pad-shoe-front-tvs-rtr",
    price: 533,
    compareAtPrice: 650,
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1787580449/motolab/banners/5f175145-b634-4995-aba7-987739e324ea.webp",
    stock: 15,
    brand: "TVS",
    status: "ACTIVE",
  },
  {
    _id: "prod-2",
    title: "LUMINA TYRE SEALANT & CARE GEL 500ML",
    slug: "lumina-tyre-sealant-500ml",
    price: 420,
    compareAtPrice: 520,
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1789484976/motolab/categories/62e5d6b8-d178-414b-a7ae-de0fe4d4912c.webp",
    stock: 22,
    brand: "LUMINA",
    status: "ACTIVE",
  },
  {
    _id: "prod-3",
    title: "FULL SYNTHETIC 10W-40 ENGINE OIL & FILTER COMBO",
    slug: "synthetic-engine-oil-filter-combo",
    price: 1290,
    compareAtPrice: 1490,
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1787581717/motolab/categories/58aea492-0853-4e9e-8952-b1c2026eec92.webp",
    stock: 18,
    brand: "YAMAHA",
    status: "ACTIVE",
  },
  {
    _id: "prod-4",
    title: "HIGH GRIP TUBELESS SPORT MOTORCYCLE TIRE",
    slug: "high-grip-tubeless-sport-tire",
    price: 3450,
    compareAtPrice: 3900,
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1787581746/motolab/categories/208d8530-e7be-43da-85b5-068a42e43a4c.webp",
    stock: 8,
    brand: "HONDA",
    status: "ACTIVE",
  },
  {
    _id: "prod-5",
    title: "LOCK KIT SET TVS METRO NEW MODEL (SELF)",
    slug: "lock-kit-set-tvs-metro-new",
    price: 1650,
    compareAtPrice: 1890,
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1789484617/motolab/categories/2c6106b4-7ba4-4c31-8770-03b87f0dee06.webp",
    stock: 10,
    brand: "TVS",
    status: "ACTIVE",
  },
  {
    _id: "prod-6",
    title: "COMPLETE MOTORBIKE SPARE PARTS & GASKET KIT",
    slug: "complete-motorbike-spare-parts-kit",
    price: 980,
    compareAtPrice: 1180,
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1791431839/autolabbd/categories/6dd34649-42e9-4b92-93cc-c0bdad210615.webp",
    stock: 12,
    brand: "BAJAJ",
    status: "ACTIVE",
  },
  {
    _id: "prod-7",
    title: "BALL RACER STEERING CONE SET TVS METRO / RTR",
    slug: "ball-racer-small-tvs-metro-rtr",
    price: 669,
    compareAtPrice: 780,
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1789485046/motolab/categories/cd2109f2-42ed-48eb-a4ea-4012b87f2dda.webp",
    stock: 14,
    brand: "TVS",
    status: "ACTIVE",
  },
  {
    _id: "prod-8",
    title: "DRUM BRAKE SHOE HEAVY DUTY SET (METRO/RTR)",
    slug: "drum-brake-shoe-set-tvs-metro-rtr",
    price: 246,
    compareAtPrice: 310,
    image:
      "https://res.cloudinary.com/yp7qrlha/image/upload/v1789485260/motolab/categories/59862d30-a4ee-4490-b7b9-941df75ede1c.webp",
    stock: 25,
    brand: "TVS",
    status: "ACTIVE",
  },
];
