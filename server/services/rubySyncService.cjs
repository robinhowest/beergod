const Product = require('../models/Product.cjs');

const DEFAULT_RUBY_BASE_URL = (process.env.RUBY_BASE_URL || 'https://www.rubybr.com.br').replace(/\/$/, '');
const DEFAULT_RUBY_API_URL = process.env.RUBY_API_URL || `${DEFAULT_RUBY_BASE_URL}/api/products`;

// Mapeamento de tamanhos da Ruby Brasil para a grade do BeerGod
const SIZE_ALIAS_MAP = {
  S: 'P',
  M: 'M',
  L: 'G',
  XL: 'GG',
  XXL: 'XG',
  '2XL': '2GG',
  '3XL': '3GG',
  '4XL': '4GG',
};

function normalizeSizeKey(rawSize) {
  const key = String(rawSize || '').trim().toUpperCase();
  if (!key) return null;
  return SIZE_ALIAS_MAP[key] || key;
}

function normalizeImageUrl(rawUrl, baseUrl = DEFAULT_RUBY_BASE_URL) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/')) return `${baseUrl}${trimmed}`;
  return `${baseUrl}/${trimmed}`;
}

function parseRubyGallery(galleryRaw, fallbackImageUrl, baseUrl = DEFAULT_RUBY_BASE_URL) {
  let parsed = {};
  if (typeof galleryRaw === 'string' && galleryRaw.trim()) {
    try {
      parsed = JSON.parse(galleryRaw);
    } catch {
      parsed = {};
    }
  } else if (galleryRaw && typeof galleryRaw === 'object') {
    parsed = galleryRaw;
  }

  const primary = normalizeImageUrl(fallbackImageUrl, baseUrl);
  const rawList = Array.isArray(parsed.images) ? parsed.images : [];
  const normalizedList = rawList
    .map((img) => normalizeImageUrl(img, baseUrl))
    .filter(Boolean);

  const uniqueImages = Array.from(new Set([primary, ...normalizedList].filter(Boolean)));

  return {
    image: uniqueImages[0] || primary || '',
    images: uniqueImages,
    isPreSale: Boolean(parsed.isPreSale),
    preSaleEta: typeof parsed.preSaleEta === 'string' ? parsed.preSaleEta.trim() : '',
    isGrade: Boolean(parsed.isGrade),
  };
}

function mapRubyVariantsToStock(variants) {
  const stock = {};
  let totalStock = 0;

  if (!Array.isArray(variants)) {
    return { stock, totalStock: 0 };
  }

  for (const variant of variants) {
    const sizeKey = normalizeSizeKey(variant?.size);
    if (!sizeKey || sizeKey === 'GRADE') continue;

    const qty = Math.max(0, Number(variant?.stockQuantity) || 0);
    stock[sizeKey] = (stock[sizeKey] || 0) + qty;
    totalStock += qty;
  }

  return { stock, totalStock };
}

function calculateRetailPrice(costPrice, options = {}) {
  const base = Number(costPrice) || 0;
  if (base <= 0) return 0;

  const markupType = options.markupType || process.env.RUBY_MARKUP_TYPE || 'fixed';
  const markupValue =
    options.markupValue !== undefined && options.markupValue !== null && options.markupValue !== ''
      ? Number(options.markupValue)
      : Number(process.env.RUBY_MARKUP_VALUE ?? 80);

  let computed = base;
  if (markupType === 'percent') {
    computed = base * (1 + markupValue / 100);
  } else {
    computed = base + markupValue;
  }

  if (options.roundTo90 !== false) {
    computed = Math.floor(computed) + 0.9;
  }

  return Math.round(computed * 100) / 100;
}

function buildDescription(rubyProd) {
  if (rubyProd.description && rubyProd.description.trim()) {
    return rubyProd.description.trim();
  }
  const parts = [];
  if (rubyProd.type) parts.push(`Versão ${rubyProd.type}`);
  if (rubyProd.club) parts.push(rubyProd.club.trim());
  if (rubyProd.league) parts.push(rubyProd.league.trim());
  if (rubyProd.season) parts.push(`Temporada ${rubyProd.season}`);
  return parts.length > 0
    ? `${parts.join(' · ')} — Camisa padrão Tailandês 1:1 com tecido respirável e acabamento oficial.`
    : 'Camisa confeccionada em tecido de alta tecnologia respirável, acabamento impecável, escudos em alta definição e padrão Tailandês 1:1.';
}

function mapRubyProductToBeerGod(rubyProd, options = {}) {
  const baseUrl = (options.baseUrl || DEFAULT_RUBY_BASE_URL).replace(/\/$/, '');
  const galleryInfo = parseRubyGallery(rubyProd.gallery, rubyProd.imageUrl, baseUrl);
  const { stock, totalStock } = mapRubyVariantsToStock(rubyProd.variants);

  const costPrice = Number(rubyProd.retailPrice) || 0;
  const retailPrice = calculateRetailPrice(costPrice, options);
  const league = String(rubyProd.league || '').trim();
  const isSelection = /sele[cç][õo]es?/i.test(league);

  return {
    name: String(rubyProd.name || '').trim(),
    description: buildDescription(rubyProd),
    price: retailPrice,
    image: galleryInfo.image,
    images: galleryInfo.images,
    category: { camisas: true, chuteiras: false, meias: false },
    stock,
    personalizacao: {
      active: rubyProd.allowCustom !== undefined ? Boolean(rubyProd.allowCustom) : true,
      nome: '',
      numero: null,
    },
    launch: Boolean(rubyProd.season && String(rubyProd.season).includes('26')),
    selection: isSelection,
    toOrder: true, // Sempre usa o 2º CEP (Campinas/SP - Estoque Ruby Brasil)
    active: Boolean(rubyProd.isActive) && totalStock > 0,
    isWholesaleAvailable: false,
    wholesalePrice: costPrice,
    source: 'ruby_brasil',
    externalId: String(rubyProd.id),
    externalSlug: rubyProd.slug || null,
    externalUrl: rubyProd.slug ? `${baseUrl}/produto/${rubyProd.slug}` : baseUrl,
    costPrice,
    league,
    club: String(rubyProd.club || '').trim(),
    season: String(rubyProd.season || '').trim(),
    shirtType: String(rubyProd.type || '').trim().toUpperCase(),
    isPreSale: galleryInfo.isPreSale,
    preSaleEta: galleryInfo.preSaleEta,
    lastSyncedAt: new Date(),
    _meta: {
      totalStock,
      isGrade: galleryInfo.isGrade || String(rubyProd.type || '').toUpperCase() === 'GRADE',
    },
  };
}

async function fetchRubyCatalog(apiUrl = DEFAULT_RUBY_API_URL) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(apiUrl, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'BeerGod-Sync/1.0',
      },
      redirect: 'follow',
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new Error(`Ruby Brasil API retornou status ${response.status}`);
    }

    const payload = await response.json();
    const products = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.products)
      ? payload.products
      : Array.isArray(payload?.data)
      ? payload.data
      : [];

    return {
      products,
      globalTiers: Array.isArray(payload?.globalTiers) ? payload.globalTiers : [],
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function previewRubyCatalog(options = {}) {
  const apiUrl = options.apiUrl || DEFAULT_RUBY_API_URL;
  const includeGrades = Boolean(options.includeGrades);
  const selectedTypes = Array.isArray(options.types) && options.types.length > 0
    ? options.types.map((t) => String(t).toUpperCase())
    : null;

  const { products } = await fetchRubyCatalog(apiUrl);
  const countsByType = {};
  const countsByLeague = {};
  const mappedSamples = [];
  let eligibleCount = 0;
  let inStockCount = 0;
  let skippedGrades = 0;

  for (const raw of products) {
    const mapped = mapRubyProductToBeerGod(raw, options);
    const typeKey = mapped.shirtType || 'OUTROS';
    countsByType[typeKey] = (countsByType[typeKey] || 0) + 1;

    if (!includeGrades && mapped._meta.isGrade) {
      skippedGrades += 1;
      continue;
    }

    if (selectedTypes && !selectedTypes.includes(typeKey)) {
      continue;
    }

    eligibleCount += 1;
    if (mapped.league) {
      countsByLeague[mapped.league] = (countsByLeague[mapped.league] || 0) + 1;
    }
    if (mapped._meta.totalStock > 0 && mapped.active) {
      inStockCount += 1;
    }

    if (mappedSamples.length < 8) {
      mappedSamples.push({
        externalId: mapped.externalId,
        name: mapped.name,
        shirtType: mapped.shirtType,
        league: mapped.league,
        club: mapped.club,
        season: mapped.season,
        costPrice: mapped.costPrice,
        retailPrice: mapped.price,
        image: mapped.image,
        totalStock: mapped._meta.totalStock,
        sizes: Object.entries(mapped.stock)
          .filter(([, q]) => q > 0)
          .map(([s, q]) => `${s}(${q})`),
      });
    }
  }

  return {
    apiUrl,
    totalFetched: products.length,
    eligibleCount,
    inStockCount,
    skippedGrades,
    countsByType,
    countsByLeague,
    samples: mappedSamples,
  };
}

async function syncFromRubyBrasil(options = {}) {
  const startedAt = Date.now();
  const apiUrl = options.apiUrl || DEFAULT_RUBY_API_URL;
  const includeGrades = Boolean(options.includeGrades);
  const preserveCustomPrices = Boolean(options.preserveCustomPrices);
  const selectedTypes = Array.isArray(options.types) && options.types.length > 0
    ? options.types.map((t) => String(t).toUpperCase())
    : null;

  const { products } = await fetchRubyCatalog(apiUrl);
  const seenExternalIds = new Set();

  let created = 0;
  let updated = 0;
  let skippedGrades = 0;
  let skippedByFilter = 0;

  for (const raw of products) {
    if (!raw || !raw.id || !raw.name) continue;

    const mapped = mapRubyProductToBeerGod(raw, options);
    const { _meta, ...productFields } = mapped;

    if (!includeGrades && _meta.isGrade) {
      skippedGrades += 1;
      continue;
    }

    if (selectedTypes && !selectedTypes.includes(productFields.shirtType)) {
      skippedByFilter += 1;
      continue;
    }

    seenExternalIds.add(productFields.externalId);

    // Garante que NUNCA modifica produtos locais do dono — busca estritamente source: 'ruby_brasil'
    const existing = await Product.findOne({
      source: 'ruby_brasil',
      externalId: productFields.externalId,
    });

    if (existing) {
      existing.name = productFields.name;
      existing.description = productFields.description;
      if (!preserveCustomPrices) {
        existing.price = productFields.price;
      }
      existing.costPrice = productFields.costPrice;
      existing.wholesalePrice = productFields.wholesalePrice;
      existing.image = productFields.image;
      existing.images = productFields.images;
      existing.stock = productFields.stock;
      existing.active = productFields.active;
      existing.toOrder = true;
      existing.league = productFields.league;
      existing.club = productFields.club;
      existing.season = productFields.season;
      existing.shirtType = productFields.shirtType;
      existing.selection = productFields.selection;
      existing.launch = productFields.launch;
      existing.isPreSale = productFields.isPreSale;
      existing.preSaleEta = productFields.preSaleEta;
      existing.externalSlug = productFields.externalSlug;
      existing.externalUrl = productFields.externalUrl;
      existing.lastSyncedAt = new Date();
      existing.markModified('stock');

      await existing.save();
      updated += 1;
    } else {
      await Product.create(productFields);
      created += 1;
    }
  }

  // Desativa produtos espelhados da Ruby que saíram do catálogo de lá (sem tocar em produtos locais!)
  const staleResult = await Product.updateMany(
    {
      source: 'ruby_brasil',
      externalId: { $nin: Array.from(seenExternalIds) },
      active: true,
    },
    {
      $set: {
        active: false,
        lastSyncedAt: new Date(),
      },
    }
  );

  return {
    totalFetched: products.length,
    created,
    updated,
    deactivated: staleResult.modifiedCount || 0,
    skippedGrades,
    skippedByFilter,
    syncedAt: new Date().toISOString(),
    durationMs: Date.now() - startedAt,
  };
}

async function getRubySyncStatus() {
  const [totalLocal, totalRuby, activeRuby, latestDoc] = await Promise.all([
    Product.countDocuments({ source: { $ne: 'ruby_brasil' } }),
    Product.countDocuments({ source: 'ruby_brasil' }),
    Product.countDocuments({ source: 'ruby_brasil', active: true }),
    Product.findOne({ source: 'ruby_brasil' })
      .sort({ lastSyncedAt: -1 })
      .select('lastSyncedAt')
      .lean(),
  ]);

  return {
    rubyApiUrl: DEFAULT_RUBY_API_URL,
    totalLocal,
    totalRuby,
    activeRuby,
    inactiveRuby: Math.max(0, totalRuby - activeRuby),
    lastSyncedAt: latestDoc?.lastSyncedAt || null,
    autoSyncMinutes: Number(process.env.RUBY_AUTO_SYNC_MINUTES) || 0,
    defaultMarkupType: process.env.RUBY_MARKUP_TYPE || 'fixed',
    defaultMarkupValue: Number(process.env.RUBY_MARKUP_VALUE ?? 80),
  };
}

async function clearRubyMirroredProducts() {
  // Remove exclusivamente produtos espelhados da Ruby Brasil; produtos locais permanecem intactos
  const result = await Product.deleteMany({ source: 'ruby_brasil' });
  return { deletedCount: result.deletedCount || 0 };
}

module.exports = {
  DEFAULT_RUBY_API_URL,
  DEFAULT_RUBY_BASE_URL,
  normalizeSizeKey,
  normalizeImageUrl,
  parseRubyGallery,
  mapRubyVariantsToStock,
  calculateRetailPrice,
  mapRubyProductToBeerGod,
  fetchRubyCatalog,
  previewRubyCatalog,
  syncFromRubyBrasil,
  getRubySyncStatus,
  clearRubyMirroredProducts,
};
