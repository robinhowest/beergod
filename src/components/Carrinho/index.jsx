import React, { useContext, useEffect, useState } from 'react';
import { Header } from '../Header';
import { AppContext } from '../../Context/AppContext';
import './styles.css'
import { Sumary } from '../Sumary';
import { BiTrash } from 'react-icons/bi';
import { useNavigate } from 'react-router-dom';
import CalcularFrete from '../CalcularFrete';
const API_URL ="https://beergod.onrender.com";

export const Cart = () => {
  const [freteSelecionado, setFreteSelecionado] = useState(null);
  const { cart, setCart } = useContext(AppContext);
  const navigate = useNavigate();

  const userId = localStorage.getItem('userId');
  
  const handleCheckout = async () => {
    const purchaseTime = new Date().toLocaleString();
    const orderData = {
      products: cart.map(item => ({
        productId: item._id,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        image: item.image,
        size: item.size        
      })),
      total: cartTotal,
      frete: freteSelecionado,
      userId,
    };

    const allItemsSelected = cart.every(item => item.size);

  
  if (!allItemsSelected) {
    alert("Por favor, selecione o tamanho para todos os produtos antes de finalizar a compra.");
    return;
  }
 
    if (!userId) {
      alert("Usuário não identificado. Faça login antes de finalizar a compra.");
      return;
    }

    try {
      const token = localStorage.getItem("token");     
      const response = await fetch(`${API_URL}/order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(orderData),
      }).then(savedOrder => {
        // Processamento do pedido
        setCart([]);
        localStorage.removeItem('cart');
        navigate('/checkout', {
          state: {
            cartTotal,
            purchasedItems: cart,
            purchaseTime,
            orderId: savedOrder._id, // opcional
          },
        });
      })
  
    } catch (err) {
      console.error(err);
      alert("Erro ao finalizar pedido");
    }
  };
  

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
            alert(`Há apenas ${availableStock} da camisa do ${item.name} tamanho: (${item.size}).`);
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
      alert("Erro ao verificar estoque.");
    }
  }; 

  const handleRemove = (_id, size) => {
    const updatedCart = cart.filter((item) => !(item._id === _id && item.size === size));
    setCart(updatedCart);
    localStorage.setItem('cart', JSON.stringify(updatedCart));
  };
  
  

  const getTotal = () => {
    let sum =0    
    for(let item of cart) {
      sum += item.price * item.quantity;
    }
    return sum;
  }
  
  const cartTotal = getTotal();

  useEffect(() => {
    const storedCart = JSON.parse(localStorage.getItem('cart')) || [];
    setCart(storedCart);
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
                    <button>
                      <i className='bx bx-minus' onClick={() => handleDec(item._id, item.size)}>-</i>
                    </button>          
                    <span>{item.quantity}</span>
                    <button>
                      <i className='bx bx-plus' onClick={() => handleAdd(item._id, item.size)}>+</i>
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
  <Sumary total={cartTotal + (freteSelecionado ? parseFloat(freteSelecionado.Valor.replace(',', '.')) : 0)} onCheckout={handleCheckout} cart={cart} />
  
  <div style={{ marginTop: '20px' }}>
    <CalcularFrete setFreteSelecionado={setFreteSelecionado} />
  </div>

  {freteSelecionado && (
    <div className="p-4 border rounded mt-4 bg-green-100">
      <h3 className="text-lg font-bold">Frete Escolhido:</h3>
      <p><strong>Tipo:</strong> {freteSelecionado.tipo}</p>
      <p><strong>Valor:</strong> R$ {freteSelecionado.Valor}</p>
      <p><strong>Prazo:</strong> {freteSelecionado.PrazoEntrega} dias úteis</p>
    </div>
  )}
</aside>

      </div>
    </div>
  );
};