const mongoose = require('mongoose');

const OrderItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  size: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, min: 0 },
  price: { type: Number },
  image: { type: String, default: '' },
  isWholesale: { type: Boolean, default: false },
  toOrder: { type: Boolean, default: false },
  source: { type: String, default: 'local' },
  personalizacao: {
    nome: { type: String, default: '' },
    numero: { type: mongoose.Schema.Types.Mixed, default: '' },
  },
});

const OrderSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    products: [OrderItemSchema],
    total: { type: Number, required: true, min: 0 },
    freteValor: { type: Number, default: 0, min: 0 },
    freteTipo: { type: String, default: '' },
    tipoPagamento: { type: String, default: '' },
    parcelas: { type: mongoose.Schema.Types.Mixed, default: 1 },
    trackingCode: { type: String, default: 'Aguarde' },
    orderType: { type: String, enum: ['retail', 'wholesale'], default: 'retail' },
    status: {
      type: String,
      default: 'Processamento',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', OrderSchema);
