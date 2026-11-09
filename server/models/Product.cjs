const mongoose = require('mongoose');

const ProductSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    description: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    image: { type: String, required: true },
    images: [{ type: String }],
    category: { type: mongoose.Schema.Types.Mixed, default: 'Camisas' },
    stock: {
      type: mongoose.Schema.Types.Mixed,
      default: {
        P: 0, M: 0, G: 0, GG: 0, XG: 0,
        '1GG': 0, '2GG': 0, '3GG': 0, '4GG': 0,
        '36': 0, '37': 0, '38': 0, '39': 0, '40': 0, '41': 0, '42': 0, '43': 0,
      },
    },
    personalizacao: {
      active: { type: Boolean, default: true },
    },
    promotion: { type: Number, default: null },
    launch: { type: Boolean, default: false },
    selection: { type: Boolean, default: false },
    toOrder: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
    isWholesaleAvailable: { type: Boolean, default: false },
    wholesalePrice: { type: Number, default: null },
    minWholesaleQty: { type: Number, default: 10 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Product', ProductSchema);
