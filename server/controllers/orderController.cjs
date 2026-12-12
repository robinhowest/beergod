const mongoose = require('mongoose');
const Order = require('../models/Order.cjs');
const Product = require('../models/Product.cjs');
const User = require('../models/User.cjs');
const { sendTelegramMessage } = require('../services/telegramService.cjs');

const round2 = (val) => Math.round((Number(val) || 0) * 100) / 100;

function getCommissionConfig() {
  const ratePerDev = Math.max(0, Number(process.env.DEV_COMMISSION_RATE ?? 0.1) || 0.1);
  const dev1Name = process.env.DEV1_NAME || 'Desenvolvedor 1';
  const dev2Name = process.env.DEV2_NAME || 'Desenvolvedor 2';
  return { ratePerDev, devCount: 2, dev1Name, dev2Name };
}

function computeDeveloperCommissions(saleBaseAmount) {
  const { ratePerDev, devCount, dev1Name, dev2Name } = getCommissionConfig();
  const base = Math.max(0, Number(saleBaseAmount) || 0);
  const perDeveloperAmount = round2(base * ratePerDev);
  const totalCommissionAmount = round2(perDeveloperAmount * devCount);

  return {
    ratePerDev,
    developerCount: devCount,
    perDeveloperAmount,
    totalCommissionAmount,
    developers: [
      { name: dev1Name, rate: ratePerDev, amount: perDeveloperAmount },
      { name: dev2Name, rate: ratePerDev, amount: perDeveloperAmount },
    ],
  };
}

// Criar novo pedido com validação de preços e estoque no servidor
const createOrder = async (req, res) => {
  try {
    const userId = req.user.id;
    const user = await User.findById(userId).select(
      'firstName lastName email phone address houseNumber neighborhood complement state city postalCode document role'
    );
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });

    const {
      products,
      freteValor = 0,
      freteTipo = 'Padrão',
      tipoPagamento = '',
      parcelas = '1x',
      orderType = 'retail',
      customerData: incomingCustomer = {},
    } = req.body;

    // Monta snapshot completo dos dados do comprador (priorizando dados revisados no checkout, com fallback no cadastro do usuário)
    const cleanStr = (v) => (v !== undefined && v !== null ? String(v).trim() : '');
    const userFullName = `${user.firstName || ''} ${user.lastName || ''}`.trim();
    const resolvedCustomerData = {
      fullName: cleanStr(incomingCustomer.fullName) || userFullName,
      email: cleanStr(incomingCustomer.email) || cleanStr(user.email),
      phone: cleanStr(incomingCustomer.phone) || cleanStr(user.phone),
      document: cleanStr(incomingCustomer.document) || cleanStr(user.document),
      postalCode: (cleanStr(incomingCustomer.postalCode) || cleanStr(user.postalCode)).replace(/\D/g, ''),
      address: cleanStr(incomingCustomer.address) || cleanStr(user.address),
      houseNumber: cleanStr(incomingCustomer.houseNumber) || cleanStr(user.houseNumber),
      neighborhood: cleanStr(incomingCustomer.neighborhood) || cleanStr(user.neighborhood),
      complement: cleanStr(incomingCustomer.complement) || cleanStr(user.complement),
      city: cleanStr(incomingCustomer.city) || cleanStr(user.city),
      state: (cleanStr(incomingCustomer.state) || cleanStr(user.state)).toUpperCase(),
      notes: cleanStr(incomingCustomer.notes),
    };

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
    let estimatedCostTotal = 0;
    const defaultLocalCostRatio = Math.min(
      0.95,
      Math.max(0.05, Number(process.env.DEFAULT_LOCAL_COST_RATIO ?? 0.45) || 0.45)
    );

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

      const itemUnitCost =
        product.costPrice !== undefined && product.costPrice !== null && Number(product.costPrice) > 0
          ? Number(product.costPrice)
          : round2(unitPrice * defaultLocalCostRatio);
      estimatedCostTotal += itemUnitCost * quantity;

      validatedItems.push({
        productId: product._id,
        name: product.name,
        size: item.size,
        quantity,
        unitPrice,
        price: unitPrice,
        costPrice: itemUnitCost,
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
    const serverTotal = round2(
      tipoPagamento === 'pix'
        ? regularSubtotal * 0.9 + promotionalSubtotal
        : regularSubtotal + promotionalSubtotal
    );

    // Comissão dos Desenvolvedores (10% para cada um dos 2 devs = 20% sobre a venda dos produtos)
    const developerCommissions = computeDeveloperCommissions(serverTotal);

    // Frete
    const finalFreteValor = Math.max(0, Number(freteValor) || 0);
    const totalComFrete = round2(serverTotal + finalFreteValor);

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

      // 4. Salvar pedido com snapshot completo do comprador
      const newOrder = new Order({
        userId,
        products: validatedItems,
        itemsSubtotal: serverTotal,
        costTotal: round2(estimatedCostTotal),
        total: totalComFrete,
        freteValor: finalFreteValor,
        freteTipo,
        tipoPagamento,
        parcelas,
        orderType,
        status: 'Processamento',
        customerData: resolvedCustomerData,
        developerCommissions,
      });

      const savedOrder = await newOrder.save();

      // Atualiza dados de entrega/CPF no perfil do usuário caso estejam preenchidos no checkout
      try {
        const userPatch = {};
        if (resolvedCustomerData.phone) userPatch.phone = resolvedCustomerData.phone;
        if (resolvedCustomerData.document) userPatch.document = resolvedCustomerData.document;
        if (resolvedCustomerData.postalCode) userPatch.postalCode = resolvedCustomerData.postalCode;
        if (resolvedCustomerData.address) userPatch.address = resolvedCustomerData.address;
        if (resolvedCustomerData.houseNumber) userPatch.houseNumber = resolvedCustomerData.houseNumber;
        if (resolvedCustomerData.neighborhood) userPatch.neighborhood = resolvedCustomerData.neighborhood;
        if (resolvedCustomerData.complement) userPatch.complement = resolvedCustomerData.complement;
        if (resolvedCustomerData.city) userPatch.city = resolvedCustomerData.city;
        if (resolvedCustomerData.state) userPatch.state = resolvedCustomerData.state;
        if (Object.keys(userPatch).length > 0) {
          await User.findByIdAndUpdate(userId, { $set: userPatch });
        }
      } catch (profileSyncErr) {
        console.warn('Aviso ao sincronizar endereço do usuário:', profileSyncErr.message);
      }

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

          const esc = (s) => String(s || '').replace(/[_*[\]()~`>#+=|{}.!-]/g, '\\$&');
          const safeName = esc(resolvedCustomerData.fullName || 'Cliente');
          const safePhone = esc(resolvedCustomerData.phone || 'Não informado');
          const safeDoc = esc(resolvedCustomerData.document || 'Não informado');
          const safeAddress = esc(
            `${resolvedCustomerData.address}, ${resolvedCustomerData.houseNumber}${resolvedCustomerData.neighborhood ? ` - ${resolvedCustomerData.neighborhood}` : ''}${resolvedCustomerData.complement ? ` (${resolvedCustomerData.complement})` : ''} - ${resolvedCustomerData.city}/${resolvedCustomerData.state} - CEP: ${resolvedCustomerData.postalCode}`
          );
          const safeLogistica = esc(logisticaDesc);
          const safeFreteTipo = esc(freteTipo || 'Padrão');
          const itemsSummary = validatedItems
            .map(p => {
              const tagOrigem = p.toOrder ? 'CD Campinas/SP' : 'Pronta Entrega';
              return `- ${esc(p.name)} (${esc(p.size)}) [${esc(tagOrigem)}] x${p.quantity}`;
            })
            .join('\n');

          const message =
            `📦 *Novo Pedido (${orderType === 'wholesale' ? 'ATACADO' : 'VAREJO'})!*\n` +
            `Cliente: ${safeName}\n` +
            `CPF: ${safeDoc}\n` +
            `Telefone: ${safePhone}\n` +
            `Endereço: ${safeAddress}\n` +
            `Logística: ${safeLogistica}\n` +
            `Frete: R$ ${finalFreteValor.toFixed(2)} (${safeFreteTipo})\n` +
            `Total: R$ ${totalComFrete.toFixed(2)}\n` +
            `Forma de Pagamento: ${esc(tipoPagamento)} ${esc(parcelas)}\n` +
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

// Listar todos os pedidos (Admin) — retorna dados completos do comprador (snapshot + perfil)
const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate(
        'userId',
        'firstName lastName email phone address houseNumber neighborhood complement state city postalCode document'
      )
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

// Devolve ao estoque todas as unidades de um pedido (usado no cancelamento)
async function restoreOrderStock(orderProducts = []) {
  let restoredUnits = 0;
  const restoredItems = [];

  for (const item of orderProducts) {
    if (!item?.productId || !item?.size) continue;
    const qty = Math.max(0, Number(item.quantity) || 0);
    if (qty <= 0) continue;

    const product = await Product.findById(item.productId);
    if (!product) {
      console.warn(`⚠️ Produto ${item.productId} não encontrado ao estornar estoque do pedido.`);
      continue;
    }

    const current = Math.max(0, Number(product.stock?.[item.size]) || 0);
    await Product.updateOne(
      { _id: product._id },
      { $set: { [`stock.${item.size}`]: current + qty } }
    );

    restoredUnits += qty;
    restoredItems.push({ productId: product._id, name: product.name, size: item.size, quantity: qty });
  }

  return { restoredUnits, restoredItems };
}

// Re-debita estoque caso um pedido cancelado seja reativado pelo admin (com rollback em caso de falta)
async function deductOrderStock(orderProducts = []) {
  const toDeduct = [];

  for (const item of orderProducts) {
    if (!item?.productId || !item?.size) continue;
    const qty = Math.max(0, Number(item.quantity) || 0);
    if (qty <= 0) continue;

    const product = await Product.findById(item.productId);
    if (!product) {
      const err = new Error(`Produto "${item.name || item.productId}" não encontrado para reativar pedido.`);
      err.statusCode = 400;
      throw err;
    }

    const current = Math.max(0, Number(product.stock?.[item.size]) || 0);
    if (current < qty) {
      const err = new Error(
        `Estoque insuficiente para reativar "${product.name}" (Tam ${item.size}). Disponível: ${current}, necessário: ${qty}.`
      );
      err.statusCode = 400;
      throw err;
    }

    toDeduct.push({ product, size: item.size, qty });
  }

  const deducted = [];
  let deductedUnits = 0;
  try {
    for (const entry of toDeduct) {
      const nextVal = Math.max(0, (Number(entry.product.stock?.[entry.size]) || 0) - entry.qty);
      await Product.updateOne(
        { _id: entry.product._id },
        { $set: { [`stock.${entry.size}`]: nextVal } }
      );
      entry.prevVal = Number(entry.product.stock?.[entry.size]) || 0;
      deducted.push(entry);
      deductedUnits += entry.qty;
    }
    return { deductedUnits };
  } catch (err) {
    for (const rollback of deducted) {
      try {
        await Product.updateOne(
          { _id: rollback.product._id },
          { $set: { [`stock.${rollback.size}`]: rollback.prevVal } }
        );
      } catch (rbErr) {
        console.error('Erro no rollback ao reativar pedido:', rbErr);
      }
    }
    throw err;
  }
}

// Atualizar status do pedido (Admin) — estorna estoque automaticamente e de forma idempotente ao cancelar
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

    const order = await Order.findById(id);
    if (!order) return res.status(404).json({ msg: 'Pedido não encontrado.' });

    const previousStatus = order.status;
    let stockRestored = Boolean(order.stockRestored);
    let stockRestoredAt = order.stockRestoredAt || null;
    let stockRestoredUnits = 0;
    let stockDeductedUnits = 0;
    let actionMsg = 'Status atualizado com sucesso!';

    // 1. Transição para Cancelado -> devolve unidades ao estoque (apenas se ainda não devolvido)
    if (status === 'Cancelado' && !stockRestored) {
      const { restoredUnits } = await restoreOrderStock(order.products || []);
      stockRestored = true;
      stockRestoredAt = new Date();
      stockRestoredUnits = restoredUnits;
      actionMsg =
        restoredUnits > 0
          ? `Pedido cancelado e ${restoredUnits} unidade(s) devolvida(s) automaticamente ao estoque!`
          : 'Pedido cancelado com sucesso.';
    }

    // 2. Reativação de pedido Cancelado -> re-debita o estoque antes de confirmar mudança
    if (previousStatus === 'Cancelado' && status !== 'Cancelado' && stockRestored) {
      const { deductedUnits } = await deductOrderStock(order.products || []);
      stockRestored = false;
      stockRestoredAt = null;
      stockDeductedUnits = deductedUnits;
      actionMsg =
        deductedUnits > 0
          ? `Pedido reativado e ${deductedUnits} unidade(s) reservada(s) novamente no estoque.`
          : 'Pedido reativado com sucesso.';
    }

    const updatedOrder = await Order.findByIdAndUpdate(
      id,
      { $set: { status, stockRestored, stockRestoredAt } },
      { new: true }
    );

    res.status(200).json({
      ...(updatedOrder ? updatedOrder.toObject() : { _id: id, status, stockRestored, stockRestoredAt }),
      msg: actionMsg,
      stockRestoredUnits,
      stockDeductedUnits,
    });
  } catch (err) {
    const code = err.statusCode || 500;
    if (code >= 500) {
      console.error('Erro ao atualizar status:', err);
    }
    res.status(code).json({ msg: err.message || 'Erro ao atualizar status.' });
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
    const order = await Order.findByIdAndUpdate(
      id,
      { $set: { trackingCode: trackingCode ? String(trackingCode).trim() : '' } },
      { new: true }
    );
    if (!order) return res.status(404).json({ msg: 'Pedido não encontrado' });

    res.status(200).json({ msg: 'Código de rastreio atualizado', order });
  } catch (err) {
    console.error('Erro ao atualizar rastreio:', err);
    res.status(500).json({ msg: 'Erro ao atualizar rastreio' });
  }
};

// Métricas, Análise Financeira, Faturamento, Lucro e Comissões dos Desenvolvedores (Admin)
const getAdminAnalytics = async (req, res) => {
  try {
    const period = String(req.query.period || '30d');
    const defaultCostRatio = Math.min(
      0.95,
      Math.max(0.05, Number(req.query.defaultCostRatio ?? process.env.DEFAULT_LOCAL_COST_RATIO ?? 0.45) || 0.45)
    );

    const now = new Date();
    let startDate = null;

    if (period === 'today') {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (period === '7d') {
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (period === '30d') {
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else if (period === 'month') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    }

    const orderFilter = startDate ? { createdAt: { $gte: startDate } } : {};

    const [orders, allProducts] = await Promise.all([
      Order.find(orderFilter)
        .populate('userId', 'firstName lastName email')
        .sort({ createdAt: -1 })
        .lean(),
      Product.find().lean(),
    ]);

    const productCostLookup = new Map();
    let totalActiveProducts = 0;
    let totalUnitsInStock = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    const lowStockItems = [];

    for (const prod of allProducts) {
      productCostLookup.set(String(prod._id), {
        costPrice: prod.costPrice !== null && prod.costPrice !== undefined ? Number(prod.costPrice) : null,
        source: prod.source || 'local',
        toOrder: Boolean(prod.toOrder),
      });

      if (prod.active !== false) {
        totalActiveProducts += 1;
        const units = Object.values(prod.stock || {}).reduce(
          (acc, q) => acc + Math.max(0, Number(q) || 0),
          0
        );
        totalUnitsInStock += units;
        if (units === 0) {
          outOfStockCount += 1;
          if (lowStockItems.length < 10) {
            lowStockItems.push({
              _id: prod._id,
              name: prod.name,
              units: 0,
              origin: prod.toOrder ? 'CD Campinas/SP' : 'Estoque Local',
            });
          }
        } else if (units <= 3) {
          lowStockCount += 1;
          if (lowStockItems.length < 10) {
            lowStockItems.push({
              _id: prod._id,
              name: prod.name,
              units,
              origin: prod.toOrder ? 'CD Campinas/SP' : 'Estoque Local',
            });
          }
        }
      }
    }

    const { ratePerDev, devCount, dev1Name, dev2Name } = getCommissionConfig();

    let validOrders = 0;
    let cancelledOrders = 0;
    let grossRevenue = 0;
    let productsRevenue = 0;
    let shippingRevenue = 0;
    let estimatedCost = 0;
    let totalDev1Commission = 0;
    let totalDev2Commission = 0;
    let totalItemsSold = 0;

    const statusBreakdown = {};
    const paymentBreakdown = {
      pix: { count: 0, revenue: 0 },
      card: { count: 0, revenue: 0 },
      outros: { count: 0, revenue: 0 },
    };
    const originBreakdown = {
      local: { label: 'Estoque Local (Tobias Barreto/SE)', units: 0, revenue: 0 },
      campinas: { label: 'CD Campinas/SP', units: 0, revenue: 0 },
    };
    const dailyMap = new Map();
    const productStatsMap = new Map();
    const recentOrdersWithCommission = [];

    for (const order of orders) {
      const statusKey = order.status || 'Processamento';
      if (!statusBreakdown[statusKey]) {
        statusBreakdown[statusKey] = { count: 0, revenue: 0 };
      }
      statusBreakdown[statusKey].count += 1;
      statusBreakdown[statusKey].revenue = round2(
        statusBreakdown[statusKey].revenue + (Number(order.total) || 0)
      );

      if (statusKey === 'Cancelado') {
        cancelledOrders += 1;
        continue;
      }

      validOrders += 1;
      const orderTotal = Number(order.total) || 0;
      const orderShipping = Math.max(0, Number(order.freteValor) || 0);
      const orderItemsSubtotal =
        order.itemsSubtotal !== null && order.itemsSubtotal !== undefined && Number(order.itemsSubtotal) > 0
          ? Number(order.itemsSubtotal)
          : Math.max(0, round2(orderTotal - orderShipping));

      grossRevenue += orderTotal;
      productsRevenue += orderItemsSubtotal;
      shippingRevenue += orderShipping;

      // Pagamento
      const payType = String(order.tipoPagamento || '').toLowerCase();
      if (payType.includes('pix')) {
        paymentBreakdown.pix.count += 1;
        paymentBreakdown.pix.revenue = round2(paymentBreakdown.pix.revenue + orderTotal);
      } else if (payType.includes('card') || payType.includes('cart')) {
        paymentBreakdown.card.count += 1;
        paymentBreakdown.card.revenue = round2(paymentBreakdown.card.revenue + orderTotal);
      } else {
        paymentBreakdown.outros.count += 1;
        paymentBreakdown.outros.revenue = round2(paymentBreakdown.outros.revenue + orderTotal);
      }

      // Custo dos produtos + ranking + origem
      let orderCost = 0;
      const hasSavedCost =
        order.costTotal !== null && order.costTotal !== undefined && Number(order.costTotal) > 0;

      for (const item of order.products || []) {
        const qty = Math.max(1, Number(item.quantity) || 1);
        const unitSell = Number(item.unitPrice ?? item.price) || 0;
        const itemRevenue = unitSell * qty;
        totalItemsSold += qty;

        const lookup = productCostLookup.get(String(item.productId));
        const unitCost =
          item.costPrice !== null && item.costPrice !== undefined && Number(item.costPrice) > 0
            ? Number(item.costPrice)
            : lookup?.costPrice !== null && lookup?.costPrice !== undefined && lookup.costPrice > 0
            ? lookup.costPrice
            : round2(unitSell * defaultCostRatio);

        orderCost += unitCost * qty;

        const isCampinas = Boolean(item.toOrder || lookup?.toOrder || item.source === 'ruby_brasil');
        if (isCampinas) {
          originBreakdown.campinas.units += qty;
          originBreakdown.campinas.revenue = round2(originBreakdown.campinas.revenue + itemRevenue);
        } else {
          originBreakdown.local.units += qty;
          originBreakdown.local.revenue = round2(originBreakdown.local.revenue + itemRevenue);
        }

        const pKey = String(item.productId || item.name);
        const prev = productStatsMap.get(pKey) || {
          name: item.name || 'Produto',
          image: item.image || '',
          units: 0,
          revenue: 0,
          origin: isCampinas ? 'CD Campinas/SP' : 'Estoque Local',
        };
        prev.units += qty;
        prev.revenue = round2(prev.revenue + itemRevenue);
        productStatsMap.set(pKey, prev);
      }

      if (hasSavedCost) {
        orderCost = Number(order.costTotal);
      }
      orderCost = round2(orderCost);
      estimatedCost += orderCost;

      // Comissões dos 2 Desenvolvedores (10% cada = 20% total sobre a venda de produtos)
      const comm =
        order.developerCommissions && Number(order.developerCommissions.totalCommissionAmount) > 0
          ? {
              perDev: Number(order.developerCommissions.perDeveloperAmount) || round2(orderItemsSubtotal * ratePerDev),
              total: Number(order.developerCommissions.totalCommissionAmount) || round2(orderItemsSubtotal * ratePerDev * devCount),
            }
          : {
              perDev: round2(orderItemsSubtotal * ratePerDev),
              total: round2(round2(orderItemsSubtotal * ratePerDev) * devCount),
            };

      totalDev1Commission += comm.perDev;
      totalDev2Commission += comm.perDev;

      const orderGrossProfit = round2(orderItemsSubtotal - orderCost);
      const orderNetProfit = round2(orderGrossProfit - comm.total);

      // Série diária
      const created = new Date(order.createdAt || Date.now());
      const dateKey = created.toISOString().slice(0, 10);
      const dayEntry = dailyMap.get(dateKey) || {
        date: dateKey,
        label: `${String(created.getDate()).padStart(2, '0')}/${String(created.getMonth() + 1).padStart(2, '0')}`,
        revenue: 0,
        netProfit: 0,
        devCommission: 0,
        orders: 0,
      };
      dayEntry.revenue = round2(dayEntry.revenue + orderItemsSubtotal);
      dayEntry.netProfit = round2(dayEntry.netProfit + orderNetProfit);
      dayEntry.devCommission = round2(dayEntry.devCommission + comm.total);
      dayEntry.orders += 1;
      dailyMap.set(dateKey, dayEntry);

      if (recentOrdersWithCommission.length < 25) {
        const customerName = order.userId
          ? `${order.userId.firstName || ''} ${order.userId.lastName || ''}`.trim() || order.userId.email
          : 'Cliente';
        recentOrdersWithCommission.push({
          _id: order._id,
          createdAt: order.createdAt,
          customer: customerName,
          status: statusKey,
          payment: order.tipoPagamento || '-',
          freteTipo: order.freteTipo || '-',
          itemsSubtotal: round2(orderItemsSubtotal),
          freteValor: round2(orderShipping),
          total: round2(orderTotal),
          costTotal: orderCost,
          dev1Commission: comm.perDev,
          dev2Commission: comm.perDev,
          totalDevCommission: comm.total,
          netProfit: orderNetProfit,
        });
      }
    }

    grossRevenue = round2(grossRevenue);
    productsRevenue = round2(productsRevenue);
    shippingRevenue = round2(shippingRevenue);
    estimatedCost = round2(estimatedCost);
    totalDev1Commission = round2(totalDev1Commission);
    totalDev2Commission = round2(totalDev2Commission);
    const totalDevCommission = round2(totalDev1Commission + totalDev2Commission);
    const grossProfit = round2(productsRevenue - estimatedCost);
    const netProfitAfterCommissions = round2(grossProfit - totalDevCommission);
    const averageTicket = validOrders > 0 ? round2(grossRevenue / validOrders) : 0;
    const netMarginPercent =
      productsRevenue > 0 ? round2((netProfitAfterCommissions / productsRevenue) * 100) : 0;

    const dailySeries = Array.from(dailyMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    const topProducts = Array.from(productStatsMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    res.status(200).json({
      period,
      defaultCostRatio,
      summary: {
        totalOrders: orders.length,
        validOrders,
        cancelledOrders,
        totalItemsSold,
        grossRevenue,
        productsRevenue,
        shippingRevenue,
        averageTicket,
        estimatedCost,
        grossProfit,
        devCommissionRatePerDev: ratePerDev,
        devCount,
        dev1Commission: totalDev1Commission,
        dev2Commission: totalDev2Commission,
        totalDevCommission,
        netProfitAfterCommissions,
        netMarginPercent,
      },
      developers: [
        { name: dev1Name, rate: ratePerDev, amount: totalDev1Commission },
        { name: dev2Name, rate: ratePerDev, amount: totalDev2Commission },
      ],
      statusBreakdown,
      paymentBreakdown,
      originBreakdown,
      dailySeries,
      topProducts,
      stockHealth: {
        totalActiveProducts,
        totalUnitsInStock,
        lowStockCount,
        outOfStockCount,
        lowStockItems,
      },
      recentOrdersWithCommission,
    });
  } catch (err) {
    console.error('Erro ao gerar métricas administrativas:', err);
    res.status(500).json({ msg: 'Erro ao calcular métricas e faturamento' });
  }
};

module.exports = {
  createOrder,
  getAllOrders,
  getMyOrders,
  updateOrderStatus,
  updateTrackingCode,
  getAdminAnalytics,
  computeDeveloperCommissions,
  restoreOrderStock,
  deductOrderStock,
};
