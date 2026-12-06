// models/Banner.js
const mongoose = require('mongoose');

const bannerSchema = new mongoose.Schema({
  urls: {
    type: [String],
    required: true,
  }
}, { collection: 'banners' }); // força usar a coleção 'banners'

module.exports = mongoose.model('Banner', bannerSchema);
