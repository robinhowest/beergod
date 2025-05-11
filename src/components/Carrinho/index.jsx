import React, { useContext, useEffect, useState } from 'react';
import { Header } from '../Header';
import { AppContext } from '../../Context/AppContext';
import './styles.css'
import { Sumary } from '../Sumary';
import { BiTrash } from 'react-icons/bi';
import { useNavigate } from 'react-router-dom';
import CalcularFrete from '../CalcularFrete';
import { useMemo } from 'react';
import { toast } from 'react-toastify';
const API_URL = import.meta.env.VITE_API_URL || "https://beergod.onrender.com";

export const Cart = () => {
  const [freteSelecionado, setFreteSelecionado] = useState(null);
  const { cart, setCart } = useContext(AppContext);  
  const [paymentMethod, setPaymentMethod] = useState('');
  const [installments, setInstallments] = useState(1);


  const navigate = useNavigate();

  const userId = localStorage.getItem('userId');

  const freteValor = freteSelecionado && freteSelecionado.price
  ? parseFloat(freteSelecionado.price.replace(',', '.'))
  : 0;
  
  const handleCheckout = async () => {
    const purchaseTime = new Date().toLocaleString();

    const allItemsSelected = cart.every(item => item.size);
    if (!allItemsSelected) {
      toast.error("Por favor, selecione o tamanho para todos os produtos antes de finalizar a compra.");
      return;
    }
 
    if (!userId) {
      toast.error("Usuário não identificado. Faça login antes de finalizar a compra.");
      return;
    }     

    try {
      const token = localStorage.getItem("token");  
      
      for (const item of cart) {
      const response = await fetch(`${API_URL}/product/${item._id}/stock?size=${item.size}`);
      const stockItem = await response.json();
      
      if (!stockItem || stockItem.stock === undefined) {
        toast.error(`Estoque do produto ${item.name} não encontrado.`);
        return;
      }

      const availableStock = stockItem.stock;

      if (item.quantity > availableStock) {
        toast.error(`Estoque insuficiente para ${item.name} (Tamanho: ${item.size}). Apenas ${availableStock} disponível(s).`);
        return; // Interrompe o checkout
      }
    }

    const orderData = {
      products: cart.map(item => ({
        productId: item._id,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        image: item.image,
        size: item.size,
        paymentMethod,
        installments: paymentMethod === 'card' ? installments : 1,        
      })),
      total: cartTotal,
      frete: freteSelecionado,
      userId,
    };    
    
      const response = await fetch(`${API_URL}/order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(orderData),
      })
      
      const savedOrder = await response.json();      
      setCart([]);
      localStorage.removeItem('cart');
      navigate('/checkout', {
        state: {
          cartTotal,
          purchasedItems: cart,
          purchaseTime,
          orderId: savedOrder._id,
        },
      });      
  
    } catch (err) {
      console.error(err);
      toast.error("Erro ao finalizar pedido");
    }
  };
  
  const baseTotal = useMemo(() => {
    return cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  }, [cart]);

  const cartTotal = useMemo(() => {
    let total = baseTotal;
    if (paymentMethod === 'pix') {
      total *= 0.9; // 10% de desconto
    }
    return total;
  }, [baseTotal, freteValor, paymentMethod]);

  const handleDec = (_id, size) => {
    const updatedCart = cart.map((item) => {        
      if (item._id === _id && item.size === size) {
        const updatedQuantity = Math.max(1, item.quantity - 1);
        return { ...item, quantity: updatedQuantity };        
      }
      return item;      
    });
    setCart(updatedCart);  
    localStorage.setItem('cart', JSON.stringify(updatedCart));  
  };  
  
  const handleAdd = async (_id, size) => {
    // Chama a API para buscar o estoque disponível para o produto e o tamanho
    try {
      const response = await fetch(`${API_URL}/product/${_id}/stock?size=${size}`);
      const stockItem = await response.json(); // Supondo que a resposta contenha o estoque
      
      console.log("Resposta da API para estoque:", stockItem); // Verifique o que está sendo retornado
  
      if (!stockItem || stockItem.stock === undefined) {
        alert('Produto ou estoque não encontrado.');
        return;
      }
  
      const availableStock = stockItem.stock; // Acesse diretamente o estoque retornado pela API
  
      const updatedCart = cart.map((item) => {
        if (item._id === _id && item.size === size) {
          const updatedQuantity = item.quantity + 1;
  
          // Verifique se a quantidade no carrinho é menor que o estoque
          if (updatedQuantity <= availableStock) {
            return { ...item, quantity: updatedQuantity };
          } else {
            // Caso a quantidade ultrapasse o estoque, exibe a mensagem com a quantidade correta
            toast.error(`Há apenas ${availableStock} da camisa do ${item.name} tamanho: (${item.size}).`);
            return item; // Retorna o item original sem alteração
          }
        }
        return item; // Se não for o produto correto, retorna sem alteração
      });
  
      // Atualiza o carrinho e armazena no localStorage
      setCart(updatedCart);
      localStorage.setItem('cart', JSON.stringify(updatedCart));
  
    } catch (error) {
      console.error("Erro ao buscar o estoque: ", error);
      toast.error("Erro ao verificar estoque.");
    }
  }; 

  const handleRemove = (_id, size) => {
    const updatedCart = cart.filter((item) => !(item._id === _id && item.size === size));
    setCart(updatedCart);
    localStorage.setItem('cart', JSON.stringify(updatedCart));
  };

useEffect(() => {
  if (cart.length === 0) {
    const storedCart = JSON.parse(localStorage.getItem('cart')) || [];
    setCart(storedCart);
  }
}, []);

  return (
    <div>
      <Header />
      <h1 className="titledefalt">Carrinho</h1>
      <div className="content">
        <section>
          <table>
          <thead>
            <tr>
              <th>Produto</th>
              <th>Tamanho</th>
              <th>Preço</th>
              <th>Quantidade</th>            
              <th>Total</th>   
              <th>Remover</th>                
            </tr>
          </thead>
          <tbody>
            {cart.length > 0 ? (
              cart.map((item) => (
                <tr key={`item-${item._id}-${item.size}`}>
                  <td className="product-info">
                    <img src={item.image} alt={item.name} />
                    <span>{item.name}</span>
                  </td>
                  <td>
                    {item.size}
                  </td>
                  <td>
                    {new Intl.NumberFormat('pt-BR', {
                      style: 'currency',
                      currency: 'BRL',
                    }).format(item.price)}
                  </td>
                  <td>
                  <div className='qty'>
                    <button onClick={() => handleDec(item._id, item.size)}>
                      <i className='bx bx-minus'>-</i>
                    </button>          
                    <span>{item.quantity}</span>
                    <button onClick={() => handleAdd(item._id, item.size)}>
                      <i className='bx bx-plus'>+</i>
                    </button>
                  </div>
                  </td>
                  <td>
                    {new Intl.NumberFormat('pt-BR', {
                      style: 'currency',
                      currency: 'BRL',
                    }).format(item.price * item.quantity)}
                  </td>
                  <td>
                    <button className='remove' onClick={() => handleRemove(item._id, item.size)}>
                      <i className='bx bx-x'><BiTrash/></i>
                    </button>
                  </td>                                                                         
                </tr>
                ))
              ) : (
                <tr key="empty-cart">
                  <td colSpan="6">
              <h2 style={{ textAlign: 'center' }}>Seu carrinho está vazio</h2>
            </td>
            </tr>
            )}
          </tbody>
          </table>
        </section>
        <aside>
        <Sumary 
          total={cartTotal + freteValor} 
          onCheckout={handleCheckout} 
          cart={cart} 
          freteSelecionado={freteSelecionado}
          userId={userId}
        />
        <div style={{ marginTop: '20px' }}>
          <CalcularFrete setFreteSelecionado={setFreteSelecionado} cart={cart}/>
          {freteSelecionado && (
          <div className="payment-options">
            <h2>Selecione o método de pagamento:</h2>
            <div className="payment-methods">
              <label>
                <input 
                  type="radio" 
                  name="payment" 
                  value="pix" 
                  checked={paymentMethod === 'pix'} 
                  onChange={() => { setPaymentMethod('pix'); setInstallments(1); }}
                /><div className="promo-item">
                  <img src="/pix.svg" alt="Pix" className="promo-icon-pix" />
                  <h3>DESCONTO DE 10%</h3>
                  <p>No pagamento via PIX</p>
                </div>
              </label>

              <label>
                <input 
                  type="radio" 
                  name="payment" 
                  value="card" 
                  checked={paymentMethod === 'card'} 
                  onChange={() => setPaymentMethod('card')}
                />
                <div className="promo-item">
                  <img src="/cartoes.svg" alt="Cartão" className="promo-icon-cartoes" />
                  <h3>PARCELE EM ATÉ 12x</h3>
                  <p>Sem juros no cartão</p>
                </div>
              </label>
            </div>

            {paymentMethod === 'card' && (
              <div className="installments-select">
                <label>Selecione o número de parcelas:</label>
                <select value={installments} onChange={(e) => setInstallments(Number(e.target.value))}>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map(num => (
                    <option key={num} value={num}>
                      {num}x de {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format((cartTotal + freteValor) / num)}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}
        </div>  
      </aside>      
      </div>
    </div>
  );
};