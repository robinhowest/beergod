import React, { useState } from 'react';
import { FiUser, FiMapPin, FiSearch } from 'react-icons/fi';

function formatCpfCnpj(raw) {
  const d = String(raw || '').replace(/\D/g, '').slice(0, 14);
  if (d.length <= 11) {
    return d
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d)/, '$1.$2')
      .replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  }
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2');
}

function formatPhone(raw) {
  const d = String(raw || '').replace(/\D/g, '').slice(0, 11);
  if (d.length <= 10) {
    return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2');
  }
  return d.replace(/(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2');
}

export function CustomerCheckoutForm({ customerData, setCustomerData, onCepChange }) {
  const [lookingUpCep, setLookingUpCep] = useState(false);

  const updateField = (field, value) => {
    setCustomerData((prev) => ({ ...prev, [field]: value }));
  };

  const handleCepInput = async (rawValue) => {
    const digits = rawValue.replace(/\D/g, '').slice(0, 8);
    updateField('postalCode', digits);
    if (onCepChange) onCepChange(digits);

    if (digits.length === 8) {
      setLookingUpCep(true);
      try {
        const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
        const data = await res.json();
        if (!data.erro) {
          setCustomerData((prev) => ({
            ...prev,
            postalCode: digits,
            address: data.logradouro || prev.address,
            neighborhood: data.bairro || prev.neighborhood,
            city: data.localidade || prev.city,
            state: (data.uf || prev.state || '').toUpperCase(),
          }));
        }
      } catch (err) {
        console.warn('ViaCEP indisponível:', err.message);
      } finally {
        setLookingUpCep(false);
      }
    }
  };

  return (
    <div className="checkout-customer-card">
      <div className="checkout-customer-head">
        <FiUser size={16} color="var(--accent)" />
        <div>
          <h2>Dados do Comprador & Entrega</h2>
          <p>Informações obrigatórias para emissão de etiqueta e confirmação do pedido.</p>
        </div>
      </div>

      <div className="checkout-form-grid">
        <div className="checkout-field checkout-field-full">
          <label htmlFor="chk-fullname">Nome Completo *</label>
          <input
            id="chk-fullname"
            type="text"
            placeholder="Nome e sobrenome"
            value={customerData.fullName}
            onChange={(e) => updateField('fullName', e.target.value)}
            required
          />
        </div>

        <div className="checkout-field">
          <label htmlFor="chk-doc">CPF / CNPJ *</label>
          <input
            id="chk-doc"
            type="text"
            placeholder="000.000.000-00"
            value={formatCpfCnpj(customerData.document)}
            onChange={(e) => updateField('document', e.target.value.replace(/\D/g, '').slice(0, 14))}
            required
          />
        </div>

        <div className="checkout-field">
          <label htmlFor="chk-phone">WhatsApp / Telefone *</label>
          <input
            id="chk-phone"
            type="tel"
            placeholder="(79) 99999-9999"
            value={formatPhone(customerData.phone)}
            onChange={(e) => updateField('phone', e.target.value.replace(/\D/g, '').slice(0, 11))}
            required
          />
        </div>

        <div className="checkout-field checkout-field-full">
          <label htmlFor="chk-email">E-mail</label>
          <input
            id="chk-email"
            type="email"
            placeholder="seu@email.com"
            value={customerData.email}
            onChange={(e) => updateField('email', e.target.value)}
          />
        </div>
      </div>

      <div className="checkout-address-divider">
        <FiMapPin size={14} color="var(--accent)" />
        <span>Endereço de Entrega</span>
        {lookingUpCep && <small>Buscando CEP...</small>}
      </div>

      <div className="checkout-form-grid">
        <div className="checkout-field">
          <label htmlFor="chk-cep">CEP *</label>
          <div className="checkout-cep-wrap">
            <input
              id="chk-cep"
              type="text"
              placeholder="49300000"
              value={customerData.postalCode}
              onChange={(e) => handleCepInput(e.target.value)}
              maxLength={8}
              required
            />
            <FiSearch size={14} className="checkout-cep-icon" />
          </div>
        </div>

        <div className="checkout-field">
          <label htmlFor="chk-number">Número *</label>
          <input
            id="chk-number"
            type="text"
            placeholder="Ex: 120"
            value={customerData.houseNumber}
            onChange={(e) => updateField('houseNumber', e.target.value)}
            required
          />
        </div>

        <div className="checkout-field checkout-field-full">
          <label htmlFor="chk-street">Rua / Logradouro *</label>
          <input
            id="chk-street"
            type="text"
            placeholder="Nome da rua ou avenida"
            value={customerData.address}
            onChange={(e) => updateField('address', e.target.value)}
            required
          />
        </div>

        <div className="checkout-field">
          <label htmlFor="chk-neighborhood">Bairro *</label>
          <input
            id="chk-neighborhood"
            type="text"
            placeholder="Bairro"
            value={customerData.neighborhood}
            onChange={(e) => updateField('neighborhood', e.target.value)}
            required
          />
        </div>

        <div className="checkout-field">
          <label htmlFor="chk-complement">Complemento</label>
          <input
            id="chk-complement"
            type="text"
            placeholder="Apto, casa, referência"
            value={customerData.complement}
            onChange={(e) => updateField('complement', e.target.value)}
          />
        </div>

        <div className="checkout-field">
          <label htmlFor="chk-city">Cidade *</label>
          <input
            id="chk-city"
            type="text"
            placeholder="Cidade"
            value={customerData.city}
            onChange={(e) => updateField('city', e.target.value)}
            required
          />
        </div>

        <div className="checkout-field">
          <label htmlFor="chk-state">Estado (UF) *</label>
          <input
            id="chk-state"
            type="text"
            placeholder="SE"
            value={customerData.state}
            onChange={(e) => updateField('state', e.target.value.toUpperCase().slice(0, 2))}
            maxLength={2}
            required
          />
        </div>

        <div className="checkout-field checkout-field-full">
          <label htmlFor="chk-notes">Observações (opcional)</label>
          <input
            id="chk-notes"
            type="text"
            placeholder="Ponto de referência ou instrução para entrega"
            value={customerData.notes}
            onChange={(e) => updateField('notes', e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
