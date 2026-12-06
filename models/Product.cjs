const mongoose = require('mongoose');
const { boolean } = require('yup');

const ProductSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
  promotion: {
    type: Number,
    required: false,
    default: null
  },
  category: {
    camisas: {type: Boolean, default: true},
    chuteiras: {type: Boolean, default: false},
    meias: {type: Boolean, default: false}
  },
  personalizacao: {
    active: {type: Boolean, default: true},
    nome: {type: String, default:""},
    numero: {type: Number, default: null}
  },
  toOrder: {type: Boolean, default: false},
  launch: {type: Boolean, default: false},
  selection: {type: Boolean, default: false},
  description: {type: String},
  image: {type: String},
  images: { type: [String], default: [] },
  active: { type: Boolean, default: true },
  stock: {
    P: { type: Number, default: 0 },
    M: { type: Number, default: 0 },
    G: { type: Number, default: 0 },
    GG: { type: Number, default: 0 },
    "1GG": { type: Number, default: 0 },
    "2GG": { type: Number, default: 0 },
    "3GG": { type: Number, default: 0 },
    "4GG": { type: Number, default: 0 },
      // tamanhos chuteira
    "36": { type: Number, default: 0 },
    "37": { type: Number, default: 0 },
    "38": { type: Number, default: 0 },
    "39": { type: Number, default: 0 },
    "40": { type: Number, default: 0 },
    "41": { type: Number, default: 0 },
    "42": { type: Number, default: 0 },
    "43": { type: Number, default: 0 }
  },
}, { timestamps: true });

module.exports = mongoose.model('Product', ProductSchema);
