const mongoose = require('mongoose');
const Order = require('../models/Order.cjs');
const Product = require('../models/Product.cjs');
const User = require('../models/User.cjs');
const { sendTelegramMessage } = require('../services/telegramService.cjs');

// Criar novo pedido com validação de preços e estoque no servidor
const createOrder = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findById(userId).select('firstName lastName phone role');
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });

    const {
      products,
      freteValor = 0,
      freteTipo = 'Padrão',
      tipoPagamento = '',
      parcelas = '1x',
      orderType = 'retail',
    } = req.body;

    if (!Array.isArray(products) || products.length === 0) {
      return res.status(400).json({ msg: 'O carrinho está vazio ou em formato inválido.' });
    }

    // Validação de atacado
    if (orderType === 'wholesale') {
      const totalPieces = products.reduce((acc, item) => acc + (Number(item.quantity) || 0), 0);
      if (totalPieces < 10) {
        return res.status(400).json({ msg: 'O pedido mínimo para compras no atacado é de 10 peças.' });
      }
    }

    // 1. Validar e preparar itens com dados e preços do banco
    const validatedItems = [];
    const productsToUpdate = [];
    let regularSubtotal = 0;
    let promotionalSubtotal = 0;

    for (const item of products) {
      if (!item.productId || !mongoose.Types.ObjectId.isValid(item.productId)) {
        return res.status(400).json({ msg: `ID de produto inválido: ${item.productId}` });
      }

      const quantity = Number(item.quantity);
      if (!Number.isInteger(quantity) || quantity <= 0) {
        return res.status(400).json({ msg: `Quantidade inválida para o produto (${item.name || item.productId})` });
      }

      if (!item.size || typeof item.size !== 'string') {
        return res.status(400).json({ msg: `Tamanho obrigatório para o produto ${item.name || item.productId}` });
      }

      const product = await Product.findById(item.productId);
      if (!product) {
        return res.status(404).json({ msg: `Produto não encontrado: ${item.productId}` });
      }

      if (product.active === false) {
        return res.status(400).json({ msg: `O produto "${product.name}" não está mais disponível.` });
      }

      // Verificação de atacado por produto
      if (orderType === 'wholesale' && !product.isWholesaleAvailable) {
        return res.status(400).json({ msg: `O produto "${product.name}" não está disponível para atacado.` });
      }

      // Verificação de estoque
      const currentStock = (product.stock && product.stock[item.size] !== undefined)
        ? Number(product.stock[item.size])
        : 0;

      if (currentStock < quantity) {
        return res.status(400).json({
          msg: `Estoque insuficiente para o produto "${product.name}" (Tamanho ${item.size}). Disponível: ${currentStock}`,
        });
      }

      // Determinação segura do preço unitário a partir do banco
      const isPromotional = Boolean(product.promotion && Number(product.promotion) > 0);
      let unitPrice = product.price;
      if (orderType === 'wholesale' && product.wholesalePrice) {
        unitPrice = product.wholesalePrice;
      } else if (isPromotional) {
        unitPrice = product.promotion;
      }

      // Custo de personalização (+40 se houver nome ou número)
      const hasPersonalizacao = Boolean(
        item.personalizacao &&
        ((item.personalizacao.nome && String(item.personalizacao.nome).trim()) ||
         (item.personalizacao.numero && String(item.personalizacao.numero).trim()))
      );
      const personalizationCost = hasPersonalizacao ? 40 : 0;

      const itemSubtotal = (unitPrice + personalizationCost) * quantity;
      if (isPromotional) {
        promotionalSubtotal += itemSubtotal;
      } else {
        regularSubtotal += itemSubtotal;
      }

      validatedItems.push({
        productId: product._id,
        name: product.name,
        size: item.size,
        quantity,
        unitPrice,
        price: unitPrice,
        image: item.image || product.image || (product.images && product.images[0]) || '',
        isWholesale: orderType === 'wholesale',
        toOrder: Boolean(product.toOrder),
        source: product.source || 'local',
        personalizacao: {
          nome: item.personalizacao?.nome ? String(item.personalizacao.nome).trim() : '',
          numero: item.personalizacao?.numero ? String(item.personalizacao.numero).trim() : '',
        },
      });

      // Guardar referência para debitar estoque
      productsToUpdate.push({
        product,
        size: item.size,
        quantity,
      });
    }

    // 2. Cálculo do total seguro (desconto PIX de 10% apenas nos itens não promocionais)
    const serverTotal =
      tipoPagamento === 'pix'
        ? regularSubtotal * 0.9 + promotionalSubtotal
        : regularSubtotal + promotionalSubtotal;

    // Frete
    const finalFreteValor = Math.max(0, Number(freteValor) || 0);
    const totalComFrete = Math.round((serverTotal + finalFreteValor) * 100) / 100;

    // 3. Atualizar estoque com rollback de segurança em caso de falha
    const modifiedProducts = [];
    try {
      for (const update of productsToUpdate) {
        const { product, size, quantity } = update;
        product.stock = { ...product.stock };
        product.stock[size] = (Number(product.stock[size]) || 0) - quantity;
        if (product.stock[size] < 0) product.stock[size] = 0;

        product.markModified('stock');
        await product.save();
        modifiedProducts.push({ product, size, quantity });
      }

      // 4. Salvar pedido
      const newOrder = new Order({
        userId,
        products: validatedItems,
        total: totalComFrete,
        freteValor: finalFreteValor,
        freteTipo,
        tipoPagamento,
        parcelas,
        orderType,
        status: 'Processamento',
      });

      const savedOrder = await newOrder.save();

      // Notificação assíncrona para Telegram (não bloqueia a resposta)
      setImmediate(async () => {
        try {
          const hasPronta = validatedItems.some(i => !i.toOrder);
          const hasEncomenda = validatedItems.some(i => i.toOrder);
          let logisticaDesc = 'Pronta Entrega';
          if (hasPronta && hasEncomenda) {
            logisticaDesc = 'Remessa Dupla (Pronta Entrega + Sob Encomenda)';
          } else if (hasEncomenda) {
            logisticaDesc = 'Sob Encomenda (Fornecedor Parceiro)';
          }

          const safeName = `${user.firstName || ''} ${user.lastName || ''}`.replace(/[_*[\]()~`>#+=|{}.!-]/g, '\\$&');
          const safePhone = String(user.phone || 'Não informado').replace(/[_*[\]()~`>#+=|{}.!-]/g, '\\$&');
          const safeLogistica = logisticaDesc.replace(/[_*[\]()~`>#+=|{}.!-]/g, '\\$&');
          const safeFreteTipo = String(freteTipo || 'Padrão').replace(/[_*[\]()~`>#+=|{}.!-]/g, '\\$&');
          const itemsSummary = validatedItems
            .map(p => {
              const tagOrigem = p.toOrder ? 'Sob Encomenda' : 'Pronta Entrega';
              return `- ${p.name.replace(/[_*[\]()~`>#+=|{}.!-]/g, '\\$&')} (${p.size}) [${tagOrigem}] x${p.quantity}`;
            })
            .join('\n');

          const message =
            `📦 *Novo Pedido (${orderType === 'wholesale' ? 'ATACADO' : 'VAREJO'})!*\n` +
            `Cliente: ${safeName}\n` +
            `Telefone: ${safePhone}\n` +
            `Logística: ${safeLogistica}\n` +
            `Frete: R$ ${finalFreteValor.toFixed(2)} (${safeFreteTipo})\n` +
            `Total: R$ ${totalComFrete.toFixed(2)}\n` +
            `Forma de Pagamento: ${tipoPagamento} ${parcelas}\n` +
            `Produtos:\n${itemsSummary}`;

          await sendTelegramMessage(message);
        } catch (tgErr) {
          console.error('Falha ao enviar notificação para o Telegram:', tgErr.message);
        }
      });

      res.status(201).json(savedOrder);
    } catch (orderError) {
      // Rollback do estoque debitado caso o salvamento falhe
      for (const mod of modifiedProducts) {
        try {
          mod.product.stock[mod.size] = (Number(mod.product.stock[mod.size]) || 0) + mod.quantity;
          mod.product.markModified('stock');
          await mod.product.save();
        } catch (rollbackErr) {
          console.error('Erro no rollback de estoque:', rollbackErr);
        }
      }
      throw orderError;
    }
  } catch (err) {
    console.error('Erro na criação do pedido:', err);
    res.status(500).json({ error: 'Erro interno ao processar o pedido. Tente novamente.' });
  }
};

// Listar todos os pedidos (Admin)
const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate('userId', 'firstName lastName email phone')
      .populate('products.productId', 'name price image')
      .sort({ createdAt: -1 });
    res.status(200).json(orders);
  } catch (err) {
    console.error('Erro ao buscar pedidos:', err);
    res.status(500).json({ error: 'Erro ao buscar pedidos' });
  }
};

// Listar pedidos do usuário autenticado
const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ userId: req.user.id })
      .populate('products.productId', 'name price image')
      .sort({ createdAt: -1 });
    res.status(200).json(orders);
  } catch (err) {
    console.error('Erro ao buscar pedidos do usuário:', err);
    res.status(500).json({ msg: 'Erro ao buscar pedidos do usuário' });
  }
};

// Atualizar status do pedido (Admin)
const updateOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ msg: 'ID de pedido inválido' });
    }

    const { status } = req.body;
    const validStatuses = ['Processamento', 'Pagamento Confirmado', 'Enviado', 'Entregue', 'Cancelado'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ msg: 'Status inválido.' });
    }

    const order = await Order.findByIdAndUpdate(id, { status }, { new: true });
    if (!order) return res.status(404).json({ msg: 'Pedido não encontrado.' });

    res.status(200).json(order);
  } catch (err) {
    console.error('Erro ao atualizar status:', err);
    res.status(500).json({ msg: 'Erro ao atualizar status.' });
  }
};

// Atualizar código de rastreio (Admin)
const updateTrackingCode = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ msg: 'ID de pedido inválido' });
    }

    const { trackingCode } = req.body;
    const order = await Order.findById(id);
    if (!order) return res.status(404).json({ msg: 'Pedido não encontrado' });

    order.trackingCode = trackingCode ? String(trackingCode).trim() : '';
    await order.save();

    res.status(200).json({ msg: 'Código de rastreio atualizado', order });
  } catch (err) {
    console.error('Erro ao atualizar rastreio:', err);
    res.status(500).json({ msg: 'Erro ao atualizar rastreio' });
  }
};

module.exports = {
  createOrder,
  getAllOrders,
  getMyOrders,
  updateOrderStatus,
  updateTrackingCode,
};
