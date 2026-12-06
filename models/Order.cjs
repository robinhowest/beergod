const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema({
  products: [
    {
      productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
      name: String,
      price: Number,
      quantity: Number,
      image: String,
      size: String,
      personalizacao: {
        nome: { type: String },
        numero: { type: Number }
      }
    },
  ],
  total: Number,
  freteValor: { type: Number },       // Novo campo
  freteTipo: { type: String },        // Novo campo
  tipoPagamento: { type: String },    // Novo campo
  status: { type: String, default: 'Processamento' },
  trackingCode: { type: String, default: 'Aguarde' },
  parcelas: Number,
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('Order', orderSchema);
