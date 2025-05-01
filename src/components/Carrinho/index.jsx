import React, { useContext, useEffect } from 'react';
import { Header } from '../Header';
import { AppContext } from '../../Context/AppContext';
import './styles.css'
import { Sumary } from '../Sumary';
import { BiTrash } from 'react-icons/bi';
import { useNavigate } from 'react-router-dom';
const API_URL = import.meta.env.VITE_API_URL || "https://beergod.onrender.com";

export const Cart = () => { 
  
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
      })),
      total: cartTotal,
      userId,
    };
 
    if (!userId) {
      alert("Usuário não identificado. Faça login antes de finalizar a compra.");
      return;
    }

    try {
      const response = await fetch(`${API_URL}/order`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(orderData),
      });
  
      if (!response.ok) {
        throw new Error('Erro ao finalizar pedido');
      }
  
      const savedOrder = await response.json();
  
      // Limpa o carrinho e navega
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
  
    } catch (err) {
      console.error(err);
      alert("Erro ao finalizar pedido");
    }
  };
  

  const handleDec = (_id) => {
    const updatedCart = cart.map((item) => {        
      if (item._id === _id) {
        const updatedQuantity = Math.max(1, item.quantity - 1);
        return { ...item, quantity: updatedQuantity };        
      }
      return item;      
    });
    setCart(updatedCart);  
    localStorage.setItem('cart', JSON.stringify(updatedCart));  
  };  
  
  const handleAdd = (_id) => {
    const updatedCart = cart.map((item) => {
      if (item._id === _id) {
        const updatedQuantity = item.quantity + 1;
        return { ...item, quantity: updatedQuantity };
      }
      return item;
    });
    setCart(updatedCart);
    localStorage.setItem('cart', JSON.stringify(updatedCart));
  };

  const handleRemove = (_id) => {
    const updatedCart = cart.filter((item) => item._id !== _id); // Usando _id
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
                <th>Preço</th>
                <th>Quantidade</th>            
                <th>Total</th>                   
              </tr>
            </thead>
            <tbody>
              {cart.map((item) => (
                <tr key={`item-${item._id ?? Math.random()}`}>
                  <td className="product-info">
                    <img src={item.image} alt={item.name} />
                    <span>{item.name}</span>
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
                      <i className='bx bx-minus' onClick={() => handleDec(item._id)}>-</i>
                    </button>          
                    <span>{item.quantity}</span>
                    <button>
                      <i className='bx bx-plus' onClick={() => handleAdd(item._id)}>+</i>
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
                    <button className='remove' onClick={() => handleRemove(item._id)}>
                      <i className='bx bx-x'><BiTrash/></i>
                    </button>
                  </td>                                                                         
                </tr>
              ))}
              {cart.length === 0 && (
                <tr key="empty-cart">
                  <td colSpan="5">
                    <h2 style={{ textAlign: 'center' }}>Seu carrinho está vazio</h2>
                  </td>
                </tr>
              )}             
            </tbody>
          </table>
        </section>
        <aside>
        <Sumary total={cartTotal} onCheckout={handleCheckout} cart={cart} />
        </aside>
      </div>
    </div>
  );
};