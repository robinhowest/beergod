import React from 'react';
import './styles.css';
import { toast } from 'react-toastify';

export const Sumary = ({ total, onCheckout, cart, freteSelecionado, userId }) => {
  // Verifica se o freteSelecionado existe e tem o valor.
  const freteValor = freteSelecionado?.price ? parseFloat(freteSelecionado.price) : 0; // Apenas converte para número diretamente

  const subTotal = total - freteValor;

  const handleButtonClick = () => {
    if (!userId) {
      toast.error("Você precisa fazer login para finalizar a compra.");
      return;
    }
    if (!freteSelecionado) {
      toast.error("Você precisa selecionar um frete antes de finalizar a compra.");
      return;
    }
    onCheckout();
  };

  return (
    <>
      <div className='box'>
        <header>Resumo da compra</header>
        <div className='info'>
          <div>
            <span>Sub-total</span>
            <span>
              {new Intl.NumberFormat('pt-BR', {
                style: 'currency',
                currency: 'BRL',
              }).format(subTotal)}
            </span>
          </div> 
          <div>
            <span>Frete</span>
            <span>
              {console.log('o que tem no frete:', freteSelecionado)}
              {freteSelecionado               
                ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(freteValor) // Formatando diretamente
                : 'A calcular'}
            </span>
          </div>         
        </div>
        <footer>
          <span>Total</span>
          <span>
            {new Intl.NumberFormat('pt-BR', {
              style: 'currency',
              currency: 'BRL',
            }).format(total)}
          </span>
        </footer>
      </div>

      <button 
        className='buttonSumary' 
        onClick={handleButtonClick} 
        disabled={cart.length === 0}
      >
        Finalizar Compra
      </button>  
    </>
  );
};
