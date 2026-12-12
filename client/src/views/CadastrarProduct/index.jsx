import React, { useEffect, useState } from 'react';
import './styles.css';
import { useNavigate } from 'react-router-dom';
import { PedidosConfirmados } from '../PedidosConfirmados';
import { Carousel } from '../../components/Carousel/Carousel';
import { RubySyncPanel } from './RubySyncPanel';
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel';
import { API_URL } from '../../Api/config';
import {
  FiPackage,
  FiPlus,
  FiTruck,
  FiImage,
  FiLogOut,
  FiEdit2,
  FiTrash2,
  FiCheckCircle,
  FiXCircle,
  FiUploadCloud,
  FiCheck,
  FiRefreshCw,
  FiSearch,
  FiBarChart2,
} from 'react-icons/fi';

const defaultStock = {
  P: 0,
  M: 0,
  G: 0,
  GG: 0,
  '1GG': 0,
  '2GG': 0,
  '3GG': 0,
  '4GG': 0,
  '36': 0,
  '37': 0,
  '38': 0,
  '39': 0,
  '40': 0,
  '41': 0,
  '42': 0,
  '43': 0,
};

const shirtSizes = ['P', 'M', 'G', 'GG', '1GG', '2GG', '3GG', '4GG'];
const shoeSizes = ['36', '37', '38', '39', '40', '41', '42', '43'];

export function CadastrarProduct() {
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [description, setDescription] = useState('');
  const [imageFiles, setImageFiles] = useState([]);
  const [imageUrls, setImageUrls] = useState([]);
  const [message, setMessage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [products, setProducts] = useState([]);
  const [searchProduct, setSearchProduct] = useState('');
  const [sourceFilter, setSourceFilter] = useState('all'); // 'all' | 'local' | 'ruby_brasil'
  const [activeTab, setActiveTab] = useState('metricas');
  const [activeSubTab, setActiveSubTab] = useState('processamento');
  const [promotion, setPromotion] = useState('');
  const [promotionEnabled, setPromotionEnabled] = useState(false);
  const [launch, setLaunch] = useState(false);
  const [selection, setSelection] = useState(false);
  const [personalizacao, setPersonalizacao] = useState({ active: true });
  const [toOrder, setToOrder] = useState(false);
  const [bannerFiles, setBannerFiles] = useState([]);
  const [bannerUrls, setBannerUrls] = useState([]);
  const [bannerUploading, setBannerUploading] = useState(false);
  const [category, setCategory] = useState({
    camisas: true,
    chuteiras: false,
    meias: false,
  });

  const [stock, setStock] = useState(defaultStock);
  const navigate = useNavigate();

  const statusMap = {
    processamento: 'Processamento',
    confirmado: 'Pagamento Confirmado',
    enviado: 'Enviado',
    entregue: 'Entregue',
    cancelado: 'Cancelado',
  };

  const handleStockChange = (size, value) => {
    setStock((prev) => ({
      ...prev,
      [size]: Math.max(0, parseInt(value, 10) || 0),
    }));
  };

  const handleEdit = (product) => {
    setName(product.name || '');
    setPrice(product.price ? product.price.toString() : '');
    setCostPrice(product.costPrice ? product.costPrice.toString() : '');
    setDescription(product.description || '');
    setStock({ ...defaultStock, ...(product.stock || {}) });
    setImageFiles([]);
    setImageUrls(
      (product.images || []).filter(
        (url) => typeof url === 'string' && url.trim() !== ''
      )
    );
    setEditingProductId(product._id);
    setActiveTab('cadastrar');
    setPromotion(product.promotion ? product.promotion.toString() : '');
    setPromotionEnabled(Boolean(product.promotion));
    setLaunch(Boolean(product.launch));
    setSelection(Boolean(product.selection));
    setPersonalizacao({
      active: product.personalizacao?.active !== false,
    });
    setToOrder(Boolean(product.toOrder));
    setCategory({
      camisas: product.category?.camisas !== false,
      chuteiras: Boolean(product.category?.chuteiras),
      meias: Boolean(product.category?.meias),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelEdit = () => {
    setEditingProductId(null);
    setName('');
    setPrice('');
    setCostPrice('');
    setDescription('');
    setImageUrls([]);
    setImageFiles([]);
    setPromotion('');
    setPromotionEnabled(false);
    setLaunch(false);
    setSelection(false);
    setToOrder(false);
    setStock(defaultStock);
  };

  const deleteProduct = async (productId) => {
    const token = localStorage.getItem('token');
    if (!token || !window.confirm('Tem certeza que deseja excluir este produto?')) return;

    try {
      const response = await fetch(`${API_URL}/products/${productId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) throw new Error('Erro ao excluir produto');

      setProducts((prev) => prev.filter((p) => p._id !== productId));
      setMessage('Produto excluído com sucesso!');
    } catch (error) {
      console.error(error);
      setMessage('Erro ao excluir produto.');
    }
  };

  const toggleStatus = async (productId, currentStatus) => {
    const token = localStorage.getItem('token');
    if (!token) return;

    try {
      const response = await fetch(`${API_URL}/products/${productId}/toggle`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ active: !currentStatus }),
      });

      if (!response.ok) throw new Error('Erro ao atualizar status');

      const updatedProduct = await response.json();
      setProducts((prev) =>
        prev.map((p) => (p._id === updatedProduct._id ? updatedProduct : p))
      );
      setMessage('Status do produto atualizado!');
    } catch (error) {
      console.error(error);
      setMessage('Erro ao atualizar status.');
    }
  };

  const uploadImagesToCloudinary = async (files) => {
    const urls = [];
    for (const file of files) {
      try {
        const data = new FormData();
        data.append('file', file);
        data.append('upload_preset', 'unsigned_preset');
        data.append('cloud_name', 'dswplpufs');

        const res = await fetch(
          'https://api.cloudinary.com/v1_1/dswplpufs/image/upload',
          {
            method: 'POST',
            body: data,
          }
        );

        const result = await res.json();
        if (result.secure_url) {
          urls.push(result.secure_url);
        } else {
          console.warn('Imagem falhou ao subir:', result);
        }
      } catch (err) {
        console.error('Erro ao subir imagem:', err);
      }
    }
    return urls;
  };

  const uploadBannerImagesToCloudinary = async (files) => {
    const urls = [];
    for (const file of files) {
      try {
        const data = new FormData();
        data.append('file', file);
        data.append('upload_preset', 'unsigned_preset');
        data.append('cloud_name', 'dswplpufs');

        const res = await fetch(
          'https://api.cloudinary.com/v1_1/dswplpufs/image/upload',
          {
            method: 'POST',
            body: data,
          }
        );

        const result = await res.json();
        if (result.secure_url) {
          urls.push(result.secure_url);
        } else {
          console.warn('Falha ao enviar imagem:', result);
        }
      } catch (err) {
        console.error('Erro no upload:', err);
      }
    }
    return urls;
  };

  const handleBannerChange = (e) => {
    const selected = Array.from(e.target.files);
    setBannerFiles((prev) => [...prev, ...selected]);
  };

  const handleSubmitBanner = async (e) => {
    e.preventDefault();
    if (bannerFiles.length === 0) return alert('Selecione ao menos um arquivo');

    setBannerUploading(true);
    try {
      const urls = await uploadBannerImagesToCloudinary(bannerFiles);
      if (urls.length === 0) {
        setMessage('Nenhuma imagem enviada.');
        return;
      }

      const token = localStorage.getItem('token');
      await fetch(`${API_URL}/banners`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ urls }),
      });

      setBannerUrls((prev) => [...prev, ...urls]);
      setBannerFiles([]);
      setMessage('Banners adicionados com sucesso!');
    } catch (err) {
      console.error(err);
      setMessage('Erro ao enviar banners.');
    } finally {
      setBannerUploading(false);
    }
  };

  const handleRemoveBannerUrl = async (index) => {
    const urlToRemove = bannerUrls[index];

    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`${API_URL}/banners`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ url: urlToRemove }),
      });

      if (res.ok) {
        setBannerUrls((prev) => prev.filter((_, i) => i !== index));
        setMessage('Banner removido com sucesso!');
      } else {
        console.error('Erro ao remover banner');
      }
    } catch (err) {
      console.error('Erro na remoção:', err);
    }
  };

  useEffect(() => {
    const fetchBanners = async () => {
      try {
        const res = await fetch(`${API_URL}/banners`);
        const data = await res.json();
        setBannerUrls(data.urls || []);
      } catch (err) {
        console.error('Erro ao buscar banners:', err);
      }
    };

    fetchBanners();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem('token');
    if (!token) return alert('Você precisa estar logado.');

    if (!name || parseFloat(price) <= 0) {
      return setMessage('Preencha todos os campos obrigatórios corretamente.');
    }

    let newImageUrls = [];
    if (imageFiles.length > 0) {
      setUploading(true);
      try {
        newImageUrls = await uploadImagesToCloudinary(imageFiles);
      } catch (err) {
        setMessage('Erro ao fazer upload das imagens.');
        setUploading(false);
        return;
      }
      setUploading(false);
    }

    const allImages = [...imageUrls, ...newImageUrls].filter(
      (url) => typeof url === 'string' && url.trim() !== ''
    );

    const product = {
      name,
      price: parseFloat(price),
      costPrice: costPrice !== '' ? parseFloat(costPrice) : null,
      promotion: promotionEnabled && promotion ? parseFloat(promotion) : null,
      launch,
      selection,
      personalizacao,
      toOrder,
      description,
      images: allImages,
      image: allImages[0] || '/produtos/imagem1.jpg',
      stock,
      category,
    };

    try {
      const method = editingProductId ? 'PUT' : 'POST';
      const url = editingProductId
        ? `${API_URL}/products/${editingProductId}`
        : `${API_URL}/products`;
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(product),
      });

      const result = await response.json();
      if (!response.ok) {
        setMessage(result.msg || 'Erro ao salvar produto');
        return;
      }

      setProducts((prev) =>
        editingProductId
          ? prev.map((p) => (p._id === editingProductId ? result : p))
          : [...prev, result]
      );

      setMessage(
        editingProductId
          ? 'Produto atualizado com sucesso!'
          : 'Produto cadastrado com sucesso!'
      );
      cancelEdit();
    } catch (error) {
      console.error(error);
      setMessage('Erro no servidor. Tente novamente.');
    }
  };

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => setMessage(''), 6000);
      return () => clearTimeout(timer);
    }
  }, [message]);

  const reloadProducts = async () => {
    try {
      const res = await fetch(`${API_URL}/products?all=true`);
      const data = await res.json();
      if (Array.isArray(data)) {
        setProducts(data);
      }
    } catch (err) {
      console.error('Erro ao buscar produtos', err);
    }
  };

  useEffect(() => {
    const initAdmin = async () => {
      const token = localStorage.getItem('token');
      let user = null;
      try {
        const raw = localStorage.getItem('user');
        if (raw && raw !== 'undefined') user = JSON.parse(raw);
      } catch (e) {
        console.warn(e);
      }

      if (!token || !user || user.role !== 'admin') {
        alert('Acesso restrito para administradores.');
        navigate('/');
        return;
      }

      await reloadProducts();
    };

    initAdmin();
  }, [navigate]);

  const filteredProducts = products.filter((product) => {
    const isRuby = product.source === 'ruby_brasil';
    if (sourceFilter === 'local' && isRuby) return false;
    if (sourceFilter === 'ruby_brasil' && !isRuby) return false;

    const q = searchProduct.toLowerCase().trim();
    if (!q) return true;
    return (
      (product.name || '').toLowerCase().includes(q) ||
      (product.club || '').toLowerCase().includes(q) ||
      (product.league || '').toLowerCase().includes(q) ||
      (product.shirtType || '').toLowerCase().includes(q)
    );
  });

  const rubyProductsCount = products.filter((p) => p.source === 'ruby_brasil').length;
  const localProductsCount = products.length - rubyProductsCount;

  const handleRemoveImage = (index) => {
    setImageFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRemoveExistingImage = (index) => {
    setImageUrls((prev) => prev.filter((_, i) => i !== index));
  };

  const handleLogout = () => {
    if (window.confirm('Deseja mesmo sair da conta de administrador?')) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      localStorage.removeItem('userId');
      navigate('/login');
    }
  };

  return (
    <div className="admin-container">
      {/* Header do Painel */}
      <header className="admin-header">
        <div className="admin-header-info">
          <span className="admin-badge">Painel de Controle</span>
          <h1 className="admin-title">Administração BeerGod</h1>
          <p className="admin-subtitle">
            Gerenciamento de produtos, controle de estoque, pedidos e banners
          </p>
        </div>
        <button className="admin-logout-btn" onClick={handleLogout} title="Sair do painel">
          <FiLogOut size={16} />
          <span>Sair</span>
        </button>
      </header>

      {/* Abas Principais */}
      <nav className="admin-tabs" aria-label="Abas de Administração">
        <button
          type="button"
          className={`admin-tab-btn ${activeTab === 'metricas' ? 'active' : ''}`}
          onClick={() => setActiveTab('metricas')}
        >
          <FiBarChart2 size={16} />
          <span>Métricas & Lucro</span>
        </button>
        <button
          type="button"
          className={`admin-tab-btn ${activeTab === 'cadastrar' ? 'active' : ''}`}
          onClick={() => setActiveTab('cadastrar')}
        >
          <FiPlus size={16} />
          <span>{editingProductId ? 'Editar Produto' : 'Novo Produto'}</span>
        </button>
        <button
          type="button"
          className={`admin-tab-btn ${activeTab === 'cadastrados' ? 'active' : ''}`}
          onClick={() => setActiveTab('cadastrados')}
        >
          <FiPackage size={16} />
          <span>Produtos Cadastrados ({products.length})</span>
        </button>
        <button
          type="button"
          className={`admin-tab-btn ${activeTab === 'ruby' ? 'active' : ''}`}
          onClick={() => setActiveTab('ruby')}
        >
          <FiRefreshCw size={16} />
          <span>Estoque CD Campinas ({rubyProductsCount})</span>
        </button>
        <button
          type="button"
          className={`admin-tab-btn ${activeTab === 'pedidos' ? 'active' : ''}`}
          onClick={() => setActiveTab('pedidos')}
        >
          <FiTruck size={16} />
          <span>Pedidos</span>
        </button>
        <button
          type="button"
          className={`admin-tab-btn ${activeTab === 'Banners' ? 'active' : ''}`}
          onClick={() => setActiveTab('Banners')}
        >
          <FiImage size={16} />
          <span>Banners ({bannerUrls.length})</span>
        </button>
      </nav>

      {/* Sub-abas de Pedidos */}
      {activeTab === 'pedidos' && (
        <div className="admin-sub-tabs">
          {['processamento', 'confirmado', 'enviado', 'entregue', 'cancelado'].map((tab) => (
            <button
              key={tab}
              type="button"
              className={`admin-sub-tab-btn ${activeSubTab === tab ? 'active' : ''}`}
              onClick={() => setActiveSubTab(tab)}
            >
              <span className={`status-dot dot-${tab}`} />
              <span>{tab.charAt(0).toUpperCase() + tab.slice(1)}</span>
            </button>
          ))}
        </div>
      )}

      {/* Feedback de Mensagem */}
      {message && (
        <div className="admin-alert">
          <FiCheckCircle size={18} color="var(--emerald)" />
          <span>{message}</span>
        </div>
      )}

      {/* =========================================================================
         ABA 0: MÉTRICAS, FATURAMENTO, LUCRO E COMISSÕES DOS DESENVOLVEDORES
         ========================================================================= */}
      {activeTab === 'metricas' && <AdminAnalyticsPanel />}

      {/* =========================================================================
         ABA 1: CADASTRAR / EDITAR PRODUTO
         ========================================================================= */}
      {activeTab === 'cadastrar' && (
        <div className="admin-panel-card">
          <div className="panel-card-header">
            <h2>{editingProductId ? 'Editar Produto' : 'Cadastrar Novo Produto'}</h2>
            {editingProductId && (
              <button type="button" className="admin-btn-secondary" onClick={cancelEdit}>
                Cancelar Edição
              </button>
            )}
          </div>

          <form className="admin-form" onSubmit={handleSubmit}>
            {/* Linha 1: Nome e Preço */}
            <div className="form-row-2">
              <div className="form-group">
                <label>Nome do Produto *</label>
                <input
                  type="text"
                  placeholder="Ex: Camisa Real Madrid I 24/25 Torcedor"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Preço Base (R$) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="149.90"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label>Preço de Custo (R$) — Opcional</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="64.00 (usado no cálculo de lucro)"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                />
              </div>
            </div>

            {/* Linha 2: Atributos / Flags Rápidas */}
            <div className="form-flags-grid">
              <label className={`flag-card ${promotionEnabled ? 'active' : ''}`}>
                <input
                  type="checkbox"
                  checked={promotionEnabled}
                  onChange={(e) => {
                    setPromotionEnabled(e.target.checked);
                    if (!e.target.checked) setPromotion('');
                  }}
                />
                <span className="flag-label">Preço Promocional</span>
              </label>

              <label className={`flag-card ${launch ? 'active' : ''}`}>
                <input
                  type="checkbox"
                  checked={launch}
                  onChange={(e) => setLaunch(e.target.checked)}
                />
                <span className="flag-label">Lançamento</span>
              </label>

              <label className={`flag-card ${selection ? 'active' : ''}`}>
                <input
                  type="checkbox"
                  checked={selection}
                  onChange={(e) => setSelection(e.target.checked)}
                />
                <span className="flag-label">Seleção Nacional</span>
              </label>

              <label className={`flag-card ${personalizacao?.active ? 'active' : ''}`}>
                <input
                  type="checkbox"
                  checked={personalizacao?.active ?? true}
                  onChange={(e) =>
                    setPersonalizacao({ active: e.target.checked })
                  }
                />
                <span className="flag-label">Permitir Personalização</span>
              </label>

              <label className={`flag-card ${toOrder ? 'active' : ''}`}>
                <input
                  type="checkbox"
                  checked={toOrder}
                  onChange={(e) => setToOrder(e.target.checked)}
                />
                <span className="flag-label">Sob Encomenda</span>
              </label>
            </div>

            {/* Preço promocional condicional */}
            {promotionEnabled && (
              <div className="form-group">
                <label>Valor Promocional (R$) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Ex: 119.90"
                  value={promotion}
                  onChange={(e) => setPromotion(e.target.value)}
                  required={promotionEnabled}
                />
              </div>
            )}

            {/* Categorias */}
            <div className="form-group">
              <label>Categoria Principal</label>
              <div className="category-pills">
                <button
                  type="button"
                  className={`category-pill ${category.camisas ? 'active' : ''}`}
                  onClick={() =>
                    setCategory((prev) => ({ ...prev, camisas: !prev.camisas }))
                  }
                >
                  {category.camisas && <FiCheck size={14} />} Camisas
                </button>
                <button
                  type="button"
                  className={`category-pill ${category.chuteiras ? 'active' : ''}`}
                  onClick={() =>
                    setCategory((prev) => ({ ...prev, chuteiras: !prev.chuteiras }))
                  }
                >
                  {category.chuteiras && <FiCheck size={14} />} Chuteiras
                </button>
                <button
                  type="button"
                  className={`category-pill ${category.meias ? 'active' : ''}`}
                  onClick={() =>
                    setCategory((prev) => ({ ...prev, meias: !prev.meias }))
                  }
                >
                  {category.meias && <FiCheck size={14} />} Meias & Acessórios
                </button>
              </div>
            </div>

            {/* Descrição */}
            <div className="form-group">
              <label>Descrição do Produto</label>
              <textarea
                rows={3}
                placeholder="Detalhes sobre tecido, origem, tecnologia e especificações..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            {/* Upload de Imagens */}
            <div className="form-group">
              <label>Fotos do Produto</label>
              <div className="upload-dropzone">
                <input
                  type="file"
                  id="product-images"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    const selected = Array.from(e.target.files);
                    setImageFiles((prev) => [...prev, ...selected]);
                  }}
                />
                <label htmlFor="product-images" className="upload-dropzone-label">
                  <FiUploadCloud size={24} color="var(--accent)" />
                  <span>Clique para selecionar ou arraste imagens aqui</span>
                  <small>JPG, PNG ou WEBP</small>
                </label>
              </div>

              {/* Previews de Imagens */}
              {(imageUrls.length > 0 || imageFiles.length > 0) && (
                <div className="image-previews-grid">
                  {imageUrls.map((url, idx) => (
                    <div key={`existing-${idx}`} className="preview-thumb-card">
                      <img src={url} alt={`Foto existente ${idx + 1}`} />
                      <button
                        type="button"
                        onClick={() => handleRemoveExistingImage(idx)}
                        title="Remover imagem"
                      >
                        <FiTrash2 size={13} />
                      </button>
                    </div>
                  ))}

                  {imageFiles.map((file, idx) => (
                    <div key={`file-${idx}`} className="preview-thumb-card">
                      <img src={URL.createObjectURL(file)} alt={`Nova foto ${idx + 1}`} />
                      <button
                        type="button"
                        onClick={() => handleRemoveImage(idx)}
                        title="Remover"
                      >
                        <FiTrash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Grade de Estoque por Tamanho */}
            <div className="stock-section">
              <label className="section-subtitle">Estoque por Tamanho</label>

              <div className="stock-block">
                <span className="stock-group-label">Mantos / Camisas</span>
                <div className="stock-inputs-row">
                  {shirtSizes.map((size) => (
                    <div key={size} className="stock-input-item">
                      <span>{size}</span>
                      <input
                        type="number"
                        min="0"
                        value={stock[size] ?? 0}
                        onChange={(e) => handleStockChange(size, e.target.value)}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="stock-block">
                <span className="stock-group-label">Chuteiras & Tênis</span>
                <div className="stock-inputs-row">
                  {shoeSizes.map((size) => (
                    <div key={size} className="stock-input-item">
                      <span>{size}</span>
                      <input
                        type="number"
                        min="0"
                        value={stock[size] ?? 0}
                        onChange={(e) => handleStockChange(size, e.target.value)}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Botão de Envio */}
            <div className="form-submit-row">
              <button type="submit" className="admin-btn-primary" disabled={uploading}>
                {uploading
                  ? 'Enviando imagens...'
                  : editingProductId
                  ? 'Salvar Alterações'
                  : 'Cadastrar Produto'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =========================================================================
         ABA 2: PRODUTOS CADASTRADOS
         ========================================================================= */}
      {activeTab === 'cadastrados' && (
        <div className="admin-products-list">
          {/* Barra de Busca e Filtro por Origem */}
          <div className="admin-list-toolbar">
            <div className="admin-search-box">
              <FiSearch size={16} color="var(--text-muted)" />
              <input
                type="text"
                placeholder="Pesquisar por nome, clube, liga ou versão..."
                value={searchProduct}
                onChange={(e) => setSearchProduct(e.target.value)}
              />
            </div>

            <div className="admin-source-filters" role="group" aria-label="Filtrar por origem do estoque">
              <button
                type="button"
                className={`source-filter-pill ${sourceFilter === 'all' ? 'active' : ''}`}
                onClick={() => setSourceFilter('all')}
              >
                Todos ({products.length})
              </button>
              <button
                type="button"
                className={`source-filter-pill ${sourceFilter === 'local' ? 'active' : ''}`}
                onClick={() => setSourceFilter('local')}
              >
                Estoque Local ({localProductsCount})
              </button>
              <button
                type="button"
                className={`source-filter-pill ${sourceFilter === 'ruby_brasil' ? 'active' : ''}`}
                onClick={() => setSourceFilter('ruby_brasil')}
              >
                CD Campinas ({rubyProductsCount})
              </button>
            </div>
          </div>

          {filteredProducts.length === 0 ? (
            <div className="admin-empty-state">
              <FiPackage size={40} color="var(--text-muted)" />
              <p>Nenhum produto encontrado com os filtros atuais.</p>
            </div>
          ) : (
            filteredProducts.map((product) => {
              const totalStock = Object.values(product.stock || {}).reduce(
                (sum, q) => sum + (Number(q) || 0),
                0
              );
              const isRuby = product.source === 'ruby_brasil';

              return (
                <div className="admin-product-card" key={product._id}>
                  <div className="product-card-thumb-wrapper">
                    <img
                      src={product.images?.[0] || product.image || '/default.jpg'}
                      alt={product.name}
                      className="product-card-thumb"
                    />
                  </div>

                  <div className="product-card-body">
                    <div className="product-card-header">
                      <div className="product-card-title-group">
                        <h3>{product.name}</h3>
                        <div className="product-origin-badges">
                          <span className={`origin-pill ${isRuby ? 'origin-ruby' : 'origin-local'}`}>
                            {isRuby ? 'CD Campinas/SP' : 'Estoque Local'}
                          </span>
                          {product.shirtType && (
                            <span className="origin-pill origin-meta">{product.shirtType}</span>
                          )}
                          {product.league && (
                            <span className="origin-pill origin-meta">{product.league}</span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`status-pill ${
                          product.active ? 'status-active' : 'status-inactive'
                        }`}
                      >
                        {product.active ? 'Ativo na Loja' : 'Pausado'}
                      </span>
                    </div>

                    <div className="product-card-pricing">
                      {product.promotion ? (
                        <>
                          <span className="price-promo">
                            R$ {Number(product.promotion).toFixed(2)}
                          </span>
                          <s className="price-original">
                            R$ {Number(product.price).toFixed(2)}
                          </s>
                        </>
                      ) : (
                        <span className="price-regular">
                          R$ {Number(product.price).toFixed(2)}
                        </span>
                      )}
                      {isRuby && product.costPrice > 0 && (
                        <span className="ruby-cost-note">
                          Custo CD: R$ {Number(product.costPrice).toFixed(2)}
                        </span>
                      )}
                    </div>

                    <p className="product-card-desc">
                      {product.description || 'Sem descrição cadastrada.'}
                    </p>

                    <div className="product-stock-summary">
                      <span className="stock-total-badge">
                        Estoque Total: {totalStock} un.
                      </span>
                      <div className="stock-size-pills">
                        {Object.entries(product.stock || {})
                          .filter(([, qty]) => Number(qty) > 0)
                          .map(([sz, qty]) => (
                            <span key={sz} className="stock-size-pill">
                              {sz}: {qty}
                            </span>
                          ))}
                      </div>
                    </div>

                    <div className="product-card-actions">
                      <button
                        type="button"
                        className="admin-btn-action"
                        onClick={() => handleEdit(product)}
                      >
                        <FiEdit2 size={14} />
                        <span>Editar</span>
                      </button>

                      <button
                        type="button"
                        className="admin-btn-action"
                        onClick={() => toggleStatus(product._id, product.active)}
                      >
                        {product.active ? (
                          <>
                            <FiXCircle size={14} color="var(--accent)" />
                            <span>Pausar</span>
                          </>
                        ) : (
                          <>
                            <FiCheckCircle size={14} color="var(--emerald)" />
                            <span>Ativar</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        className="admin-btn-action danger"
                        onClick={() => deleteProduct(product._id)}
                      >
                        <FiTrash2 size={14} />
                        <span>Excluir</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* =========================================================================
         ABA 2.5: ESPELHAMENTO RUBY BRASIL
         ========================================================================= */}
      {activeTab === 'ruby' && (
        <RubySyncPanel onSyncComplete={reloadProducts} />
      )}

      {/* =========================================================================
         ABA 3: PEDIDOS CONFIRMADOS
         ========================================================================= */}
      {activeTab === 'pedidos' && (
        <PedidosConfirmados
          status={statusMap[activeSubTab]}
          onOrderStatusUpdated={reloadProducts}
        />
      )}

      {/* =========================================================================
         ABA 4: BANNERS PROMOCIONAIS
         ========================================================================= */}
      {activeTab === 'Banners' && (
        <div className="admin-panel-card">
          <div className="panel-card-header">
            <h2>Gerenciamento de Banners da Vitrine</h2>
          </div>

          <form onSubmit={handleSubmitBanner} className="admin-form">
            <div className="form-group">
              <label>Adicionar Novo Banner</label>
              <div className="upload-dropzone">
                <input
                  type="file"
                  id="banner-input"
                  accept="image/*"
                  multiple
                  onChange={handleBannerChange}
                />
                <label htmlFor="banner-input" className="upload-dropzone-label">
                  <FiUploadCloud size={24} color="var(--accent)" />
                  <span>Selecione uma imagem de alta resolução (1600x600 recomendado)</span>
                </label>
              </div>

              {bannerFiles.length > 0 && (
                <div className="image-previews-grid">
                  {bannerFiles.map((file, index) => (
                    <div key={index} className="preview-thumb-card banner-thumb">
                      <img src={URL.createObjectURL(file)} alt="preview" />
                      <button
                        type="button"
                        onClick={() =>
                          setBannerFiles((prev) => prev.filter((_, i) => i !== index))
                        }
                      >
                        <FiTrash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="form-submit-row">
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={bannerUploading || bannerFiles.length === 0}
              >
                {bannerUploading ? 'Enviando banner...' : 'Cadastrar Banners'}
              </button>
            </div>
          </form>

          <div className="banners-active-section">
            <h3>Banners Ativos na Loja ({bannerUrls.length})</h3>
            {bannerUrls.length === 0 ? (
              <p className="admin-empty-text">Nenhum banner ativo no momento.</p>
            ) : (
              <div className="banners-admin-grid">
                {bannerUrls.map((url, index) => (
                  <div key={index} className="banner-admin-card">
                    <img src={url} alt={`Banner ${index + 1}`} />
                    <button
                      type="button"
                      className="admin-btn-remove"
                      onClick={() => handleRemoveBannerUrl(index)}
                    >
                      <FiTrash2 size={14} />
                      <span>Remover</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
