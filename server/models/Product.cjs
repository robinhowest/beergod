const mongoose = require('mongoose');

const ProductSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    image: { type: String, default: '' },
    images: [{ type: String }],
    category: { type: mongoose.Schema.Types.Mixed, default: { camisas: true, chuteiras: false, meias: false } },
    stock: {
      type: mongoose.Schema.Types.Mixed,
      default: {
        P: 0, M: 0, G: 0, GG: 0, XG: 0,
        '1GG': 0, '2GG': 0, '3GG': 0, '4GG': 0,
        '16': 0, '18': 0, '20': 0, '22': 0, '24': 0, '26': 0, '28': 0,
        '36': 0, '37': 0, '38': 0, '39': 0, '40': 0, '41': 0, '42': 0, '43': 0,
      },
    },
    personalizacao: {
      active: { type: Boolean, default: true },
      nome: { type: String, default: '' },
      numero: { type: mongoose.Schema.Types.Mixed, default: null },
    },
    promotion: { type: Number, default: null },
    launch: { type: Boolean, default: false },
    selection: { type: Boolean, default: false },
    toOrder: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    isWholesaleAvailable: { type: Boolean, default: false },
    wholesalePrice: { type: Number, default: null },
    minWholesaleQty: { type: Number, default: 10 },

    // Metadados opcionais para espelhamento de estoque da Ruby Brasil (preserva produtos locais intactos)
    source: { type: String, enum: ['local', 'ruby_brasil'], default: 'local', index: true },
    externalId: { type: String, default: null, index: true },
    externalSlug: { type: String, default: null },
    externalUrl: { type: String, default: null },
    costPrice: { type: Number, default: null },
    league: { type: String, default: '' },
    club: { type: String, default: '' },
    season: { type: String, default: '' },
    shirtType: { type: String, default: '' },
    isPreSale: { type: Boolean, default: false },
    preSaleEta: { type: String, default: '' },
    lastSyncedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Product', ProductSchema);
