import { useEffect, useState } from 'react';
import './styles.css';
import { useNavigate } from 'react-router-dom';
import { PedidosConfirmados } from '../PedidosConfirmados';
import { Carousel } from '../../components/Carousel/Carousel';


export function CadastrarProduct() {
  const [searchProduct, setSearchProduct] = useState('');
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [description, setDescription] = useState('');
  const [imageFiles, setImageFiles] = useState([]);
  const [imageUrls, setImageUrls]   = useState([]);
  const [message, setMessage] = useState('');
  const [uploading, setUploading] = useState(false);
  const [editingProductId, setEditingProductId] = useState(null);
  const [products, setProducts] = useState([]);
  const [activeTab, setActiveTab] = useState('cadastrar');
  const [activeSubTab, setActiveSubTab] = useState('processamento');
  const [promotion, setPromotion] = useState('');
  const [promotionEnabled, setPromotionEnabled] = useState(false);
  const [launch, setLaunch] = useState(false);
  const [selection, setSelection] = useState(false);
  const [personalizacao, setPersonalizacao] = useState({
    active: true});
  const [toOrder, setToOrder] = useState(false);
  const [bannerFiles, setBannerFiles] = useState([]);
  const [bannerUrls, setBannerUrls] = useState([]);
  const [bannerUploading, setBannerUploading] = useState(false);
  const [category, setCategory] = useState({
    camisas: true,
    chuteiras: false,
    meias: false,
  });
  const statusMap = {
          processamento: 'Processamento',
          confirmado: 'Pagamento Confirmado',
          enviado: 'Enviado',
          entregue: 'Entregue'
        };

  const [stock, setStock] = useState({
    P: 0, M: 0, G: 0, GG: 0,
    '1GG': 0, '2GG': 0, '3GG': 0, '4GG': 0, '36': 0, '37': 0, '38': 0, '39': 0, '40': 0, '41': 0, 
    '42': 0, '43': 0
  });

  const navigate = useNavigate();
  const API_URL ="https://beergod.onrender.com";

  const handleStockChange = (size, value) => {
    setStock(prev => ({
      ...prev,
      [size]: parseInt(value, 10) || 0,
    }));
  };

  const handleEdit = (product) => {
    setName(product.name);
    setPrice(product.price.toString());
    setDescription(product.description);
    setStock(product.stock || {});
    setImageFiles([]);
    setImageUrls((product.images || []).filter(
      url => typeof url === 'string' && url.trim() !== ''
    ));
    setEditingProductId(product._id);
    setActiveTab('cadastrar');
    setPromotion(product.promotion || '');
    setPromotionEnabled(!!product.promotion);
    setLaunch(!!product.launch);
    setSelection(!!product.selection);
    setPersonalizacao({
      active: product.personalizacao?.active || false});
    setCategory({
      camisas: product.category?.camisas || false,
      chuteiras: product.category?.chuteiras || false,
      meias: product.category?.meias || false,
    });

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

      setProducts(prev => prev.filter(p => p._id !== productId));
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
      setProducts(prev =>
        prev.map(p => (p._id === updatedProduct._id ? updatedProduct : p))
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

        const res = await fetch('https://api.cloudinary.com/v1_1/dswplpufs/image/upload', {
          method: 'POST',
          body: data,
        });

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

      const res = await fetch('https://api.cloudinary.com/v1_1/dswplpufs/image/upload', {
        method: 'POST',
        body: data,
      });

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
    setBannerUploading(true);

    try {
      const urls = await uploadBannerImagesToCloudinary(bannerFiles);
      
      // Salva no backend
      await fetch(`${API_URL}/banners`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ urls })
      });

      setBannerUrls((prev) => [...prev, ...urls]);
      setBannerFiles([]);
      setMessage('Banners enviados com sucesso!');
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
      const res = await fetch(`${API_URL}/banners`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlToRemove }),
      });

      if (res.ok) {
        setBannerUrls(prev => prev.filter((_, i) => i !== index));
      } else {
        console.error('Erro ao remover banner do banco');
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
      url => typeof url === 'string' && url.trim() !== ''
    );

    const product = {
      name,
      price: parseFloat(price),
      promotion: promotionEnabled && promotion ? parseFloat(promotion) : null,
      launch,
      selection,
      personalizacao,
      toOrder,
      description,
      images: allImages,
      stock,
      category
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

      setProducts(prev =>
        editingProductId
          ? prev.map(p => (p._id === editingProductId ? result : p))
          : [...prev, result]
      );

      setMessage(editingProductId ? 'Produto atualizado com sucesso!' : 'Produto cadastrado com sucesso!');
      setEditingProductId(null);
      setName('');
      setPrice('');
      setDescription('');
      setImageUrls([]);
      setImageFiles([]);
      setStock({ P: 0, M: 0, G: 0, GG: 0, '1GG': 0, '2GG': 0, '3GG': 0, '4GG': 0 });
    } catch (error) {
      console.error(error);
      setMessage('Erro no servidor. Tente novamente.');
    }
  };

  useEffect(() => {
    if (message) {
      const timer = setTimeout(() => {
        setMessage('');
      }, 10000); // 10 segundos

      return () => clearTimeout(timer); // Limpeza ao desmontar
    }
  }, [message]);


  useEffect(() => {
    const fetchProducts = async () => {
      const token = localStorage.getItem('token');
      const user = JSON.parse(localStorage.getItem('user'));

      if (!token || !user || user.role !== 'admin') {
        alert('Acesso negado.');
        navigate('/');
        return;
      }

      try {
        const res = await fetch(`${API_URL}/products`);
        const data = await res.json();
        setProducts(data);
      } catch (err) {
        console.error('Erro ao buscar produtos', err);
      }
    };

    fetchProducts();
  }, [navigate]);
  const handleRemoveImage = (index) => {
    setImageFiles(prev => prev.filter((_, i) => i !== index));
  };

  const filteredProducts = products.filter((product) =>
    product.name
      ?.toLowerCase()
      .includes(searchProduct.toLowerCase().trim())
  );

  return (
        <div className="container-cadastrar">
      <div className="tabs">
        <button className={activeTab === 'cadastrar' ? 'active' : ''} onClick={() => setActiveTab('cadastrar')}>Cadastrar Produto</button>
        <button className={activeTab === 'cadastrados' ? 'active' : ''} onClick={() => setActiveTab('cadastrados')}>Produtos Cadastrados</button>
        <button className={activeTab === 'pedidos' ? 'active' : ''} onClick={() => setActiveTab('pedidos')}>Pedidos Confirmados</button>
        <button className={activeTab === 'Banners' ? 'active' : ''} onClick={() => setActiveTab('Banners')}>Banners</button>
      </div>

      {activeTab === 'pedidos' && (
        <div className="sub-tabs">
          {['processamento', 'confirmado', 'enviado', 'entregue'].map(tab => (
            <button
              key={tab}
              className={activeSubTab === tab ? 'active' : ''}
              onClick={() => setActiveSubTab(tab)}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </button>
          ))}
        </div>
      )}
      
      {activeTab === 'Banners' && (
        <div>
          <form onSubmit={handleSubmitBanner}>
          <h2>Cadastrar Banner</h2>

          <input
            type="file"
            accept="image/*"
            multiple
            onChange={handleBannerChange}
          />

          <div>
            {bannerFiles.map((file, index) => (
              <div key={index} style={{ display: 'inline-block', position: 'relative', margin: '5px' }}>
                <img
                  src={URL.createObjectURL(file)}
                  alt="preview"
                  style={{ width: "150px", height: "auto" }}
                />
                <button
                  type="button"
                  onClick={() => setBannerFiles(prev => prev.filter((_, i) => i !== index))}
                  style={{
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    backgroundColor: 'rgba(255,0,0,0.7)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '50%',
                    cursor: 'pointer'
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
            <button style={{backgroundColor:"green"}} type="submit">Cadastrar Banner</button>
          </form>
          <div>
            <h3>Banners Enviados</h3>
            <div className="banner-grid">
              {bannerUrls.map((url, index) => (
                <div key={index}>
                  <img src={url} alt={`Banner ${index}`} style={{ width: "150px", height: "auto", margin: "5px" }} />
                  <button style={{backgroundColor:"#e53935"}} onClick={() => handleRemoveBannerUrl(index)}>Remover</button>
                </div>
              ))}
            </div>
          </div>  
        </div>        
      )}

      {message && <p className="status-message">{message}</p>}
      {uploading && <p>Enviando imagem...</p>}

      {activeTab === 'cadastrar' && (
        <>
          <h1>{editingProductId ? 'Editar Produto' : 'Cadastrar Produto'}</h1>
          <form className="form-cadastrar" onSubmit={handleSubmit}>
            <label>Nome do Produto</label>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />

            <label>Preço</label>
            <input type="number" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required />
            
            <div style={{ marginBottom: '1rem' }}>
              <label>
                <input
                  type="checkbox"
                  checked={promotionEnabled}
                  onChange={(e) => {
                    setPromotionEnabled(e.target.checked);
                    if (!e.target.checked) setPromotion('');
                  }}
                />
                Habilitar Preço Promocional
              </label>
            </div>

            {promotionEnabled && (
              <>
                <label>Preço Promocional</label>
                <input
                  type="number"
                  step="0.01"
                  value={promotion}
                  onChange={(e) => setPromotion(e.target.value)}
                  placeholder="Ex: 79.90"
                  required={promotionEnabled}
                />
              </>
            )}

            <div style={{ marginBottom: '1rem' }}>
              <label>
                <input
                  type="checkbox"
                  checked={launch}
                  onChange={(e) => setLaunch(e.target.checked)}
                />
                Marcar como Lançamento
              </label>
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <label>
                <input
                  type="checkbox"
                  checked={selection}
                  onChange={(e) => setSelection(e.target.checked)}
                />
                Marcar como seleção
              </label>
            </div>

             <div style={{ marginBottom: '1rem' }}>
              <label>
                <input
                  type="checkbox"
                  checked={personalizacao?.active ?? false}
                  onChange={(e) => 
                    setPersonalizacao({
                      ...personalizacao,
                      active: e.target.checked
                    })
                  }
                />
                ativar personalização
              </label>
            </div> 

            <div style={{ marginBottom: '1rem' }}>
              <label>
                <input
                  type="checkbox"
                  checked={toOrder}
                  onChange={(e) => setToOrder(e.target.checked)}
                />
                sob-encomenda
              </label>
            </div>            

            <div style={{ marginBottom: '1rem' }}>
              <label>
                <input
                  type="checkbox"
                  checked={category.camisas}
                  onChange={(e) =>
                    setCategory((prev) => ({ ...prev, camisas: e.target.checked }))
                  }
                />
                Camisas
              </label>

              <label>
                <input
                  type="checkbox"
                  checked={category.chuteiras}
                  onChange={(e) =>
                    setCategory((prev) => ({ ...prev, chuteiras: e.target.checked }))
                  }
                />
                Chuteiras
              </label>

              <label>
                <input
                  type="checkbox"
                  checked={category.meias}
                  onChange={(e) =>
                    setCategory((prev) => ({ ...prev, meias: e.target.checked }))
                  }
                />
                Meias
              </label>
            </div>

            <label>Descrição</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} />

            <label>Imagem</label>
            <input
              type="file"
              accept="image/*"
              multiple  
              onChange={(e) => {
                const selected = Array.from(e.target.files);
                setImageFiles(prev => [...prev, ...selected]);
              }}
            />
            <div className="image-preview-grid">
              {Array.isArray(imageFiles) && imageFiles.map((file, index) => (
                <div key={index}>
                  <img
                    src={URL.createObjectURL(file)}
                    alt={`Preview ${index}`}
                    className="image-preview"
                  />
                  <button onClick={() => handleRemoveImage(index)}>Remover</button>
                </div>
              ))}
            </div>            

            <fieldset className="stock-grid">
              <legend>Estoque por Tamanho</legend>
              {Object.keys(stock).map(size => (
                <div key={size} className="stock-item">
                  <label>{size}</label>
                  <input
                    type="number"
                    min="0"
                    value={stock[size]}
                    onChange={(e) => handleStockChange(size, e.target.value)}
                  />
                </div>
              ))}
            </fieldset>

            <button type="submit" disabled={uploading}>
              {editingProductId ? 'Atualizar' : 'Cadastrar'}
            </button>
          </form>
        </>
      )}

      {activeTab === 'cadastrados' && (
        <div>
          <div className="search-product">
            <input
              type="text"
              placeholder="🔍 Pesquisar produto pelo nome..."
              value={searchProduct}
              onChange={(e) => setSearchProduct(e.target.value)}
            />
          </div>

          <div className="product-list">
          {filteredProducts.map(product => (
            <div className="product-card" key={product._id}>
              <div className="carousel-container">
                {product.images?.length > 0  
                ? (
                  <Carousel images={product.images}/>                  
                )
                :(
                  <img src={product.image} alt={product.name} className="product-thumb" />
                )
              }
              </div>
              <div>
                <h3>{product.name}</h3>                
                <p><strong>Preço:</strong> R$ {product.price.toFixed(2)}</p>
                <p><strong>Descrição:</strong> {product.description}</p>
                <div className="stock-info">
                  <h4>Estoque:</h4>
                  <ul>
                    {Object.entries(product.stock || {}).map(([size, qty]) => (
                      <li key={size}>{size}: {qty}</li>
                    ))}
                  </ul>
                </div>
                <p><strong>Status:</strong> {product.active ? 'Ativo' : 'Inativo'}</p>                
                <div>
                  <button onClick={() => handleEdit(product)} disabled={uploading}>Editar</button>
                  <button onClick={() => toggleStatus(product._id, product.active)} disabled={uploading}>
                    {product.active ? 'Desativar' : 'Ativar'}
                  </button>
                  <button onClick={() => deleteProduct(product._id)} disabled={uploading}>Excluir</button>
                </div>
              </div>
            </div>
          ))}
          {filteredProducts.length === 0 && (
            <p>Nenhum produto encontrado.</p>
          )}
        </div>  
        </div>
      )}

      {activeTab === 'pedidos' && (
        <PedidosConfirmados status={statusMap[activeSubTab]} />
      )}

      <button className="logout-button" onClick={() => {
        if (window.confirm('Deseja mesmo sair da conta?')) {
          localStorage.removeItem('token');
          navigate('/login');
        }
      }}>
        Sair da Conta
      </button>
    </div>
  );
}