const mongoose = require('mongoose');

const OrderItemSchema = new mongoose.Schema({
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  name: { type: String, required: true },
  size: { type: String, required: true },
  quantity: { type: Number, required: true, min: 1 },
  unitPrice: { type: Number, min: 0 },
  price: { type: Number },
  costPrice: { type: Number, default: null },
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
    itemsSubtotal: { type: Number, default: null },
    costTotal: { type: Number, default: null },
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
    stockRestored: { type: Boolean, default: false },
    stockRestoredAt: { type: Date, default: null },
    customerData: {
      fullName: { type: String, default: '' },
      email: { type: String, default: '' },
      phone: { type: String, default: '' },
      document: { type: String, default: '' },
      postalCode: { type: String, default: '' },
      address: { type: String, default: '' },
      houseNumber: { type: String, default: '' },
      neighborhood: { type: String, default: '' },
      complement: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      notes: { type: String, default: '' },
    },
    developerCommissions: {
      ratePerDev: { type: Number, default: 0.1 },
      developerCount: { type: Number, default: 2 },
      perDeveloperAmount: { type: Number, default: 0 },
      totalCommissionAmount: { type: Number, default: 0 },
      developers: [
        {
          name: { type: String },
          rate: { type: Number },
          amount: { type: Number },
        },
      ],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Order', OrderSchema);
