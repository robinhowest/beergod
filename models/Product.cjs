const mongoose = require('mongoose');

const ProductSchema = new mongoose.Schema({
  name: { type: String, required: true },
  price: { type: Number, required: true },
  promotion: {
    type: Number,
    required: false,
    default: null
  },
 /* category: {
    camisas: {type: Boolean, default: true},
    chuteiras: {type: Boolean, default: false},
    meias: {type: Boolean, default: false}
  },
  personalization: {
    name: {type: string},
    numero: {type: Number, default: null}
  },*/
  launch: {type: Boolean, default: false},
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
  },
}, { timestamps: true });

module.exports = mongoose.model('Product', ProductSchema);
