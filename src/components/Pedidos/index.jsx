import React, { useEffect, useState } from 'react';
import './styles.css';

const API_URL ="https://beergod.onrender.com";

export const Pedidos = () => {
  const [pedidos, setPedidos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPedidos = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await fetch(`${API_URL}/my-orders`, {
           headers: {
             Authorization: `Bearer ${token}`}
        });
        const data = await response.json();
        setPedidos(data);
      } catch (error) {
        console.error('Erro ao buscar pedidos:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchPedidos();
  }, []);

  if (loading) {
    return <div className="pedidos-container"><h2>Carregando pedidos...</h2></div>;
  }

  if (pedidos.length === 0) {
    return <div className="pedidos-container"><h2>Você ainda não tem pedidos.</h2></div>;
  }

  return (
    <div>
      <h1 className="titledefalt">Meus Pedidos</h1>
      <div className="pedidos-container">
        {pedidos.map((pedido) => (
          <div key={pedido._id} className="pedido-card">
            <h3>Pedido #{pedido._id.slice(-6).toUpperCase()}</h3>
            <p><strong>Data:</strong> {new Date(pedido.createdAt).toLocaleString('pt-BR')}</p>
            <p><strong>Status:</strong> {pedido.status}</p>
            <p><strong>Frete:</strong> {pedido.freteValor} ({pedido.freteTipo || 'Tipo de frete não informado'})</p>
            <p><strong>Pagamento:</strong> {pedido.tipoPagamento}</p>
            {pedido.tipoPagamento?.toLowerCase() === 'card' && pedido.parcelas && (
              <p><strong>Parcelado em:</strong> {pedido.parcelas}x</p>
            )}

            <p><strong>Valor Total:</strong> {pedido.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>

            {pedido.trackingCode ? (
              <p><strong>Código de Rastreio:</strong> {pedido.trackingCode}</p>
            ) : (
              <p><strong>Código de Rastreio:</strong> Não disponível</p>
            )}

            <div className="produtos">
              <h4>Produtos:</h4>
              <ul>
                {pedido.products.map((produto, index) => (
                  <li key={index}>
                    <img src={produto.image} alt={produto.name} />
                    {produto.name} - Quantidade: {produto.quantity} - Tamanho: {produto.size}
                    <br/>   Personalização: {produto.personalizacao.nome}{" "}{produto.personalizacao.numero}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
