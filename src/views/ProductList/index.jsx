import React, { useContext, useState } from "react";
import { AppContext } from "../../Context/AppContext";
import "./styles.css";

export const ProductList = () => {
  const { products, setProducts } = useContext(AppContext);

  const [newProduct, setNewProduct] = useState({
    name: "",
    price: 0,
    description: "",
    image: "",
    quantity: 1,
    active: true,
  });

  const [editingProductId, setEditingProductId] = useState(null);
  const [editData, setEditData] = useState({});

  const handleNewChange = (e) => {
    const { name, value } = e.target;
    setNewProduct((prev) => ({
      ...prev,
      [name]: name === "price" ? parseFloat(value) : value,
    }));
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditData((prev) => ({
      ...prev,
      [name]: name === "price" ? parseFloat(value) : value,
    }));
  };

  const addProduct = () => {
    if (!newProduct.name || !newProduct.price) return;
    const newItem = {
      ...newProduct,
      id: Date.now(),
      price: parseFloat(newProduct.price),
    };
    setProducts([...products, newItem]);
    setNewProduct({ name: "", price: 0, description: "", image: "", quantity: 1, active: true });
  };

  const deleteProduct = (id) => {
    setProducts(products.filter((p) => p.id !== id));
  };

  const toggleActive = (id) => {
    setProducts(products.map((p) =>
      p.id === id ? { ...p, active: !p.active } : p
    ));
  };

  const startEdit = (product) => {
    setEditingProductId(product.id);
    setEditData(product);
  };

  const saveEdit = (id) => {
    setProducts(products.map((p) =>
      p.id === id ? { ...p, ...editData } : p
    ));
    setEditingProductId(null);
    setEditData({});
  };

  const cancelEdit = () => {
    setEditingProductId(null);
    setEditData({});
  };

  return (
    <div className="product-list">
      <h2>Gerenciar Produtos</h2>

      <input type="text" name="name" placeholder="Nome" value={newProduct.name} onChange={handleNewChange} />
      <input type="number" name="price" placeholder="Preço" value={newProduct.price} onChange={handleNewChange} />
      <input type="text" name="description" placeholder="Descrição" value={newProduct.description} onChange={handleNewChange} />
      <input type="text" name="image" placeholder="URL da Imagem" value={newProduct.image} onChange={handleNewChange} />
      <button onClick={addProduct}>Adicionar Produto</button>

      <ul>
        {products.map((product) => (
          <li key={product.id}>
            {editingProductId === product.id ? (
              <>
                <input type="text" name="name" value={editData.name} onChange={handleEditChange} />
                <input type="number" name="price" value={editData.price} onChange={handleEditChange} />
                <input type="text" name="description" value={editData.description} onChange={handleEditChange} />
                <input type="text" name="image" value={editData.image} onChange={handleEditChange} />
                <button onClick={() => saveEdit(product.id)}>Salvar</button>
                <button onClick={cancelEdit}>Cancelar</button>
              </>
            ) : (
              <>
                <div>
                  <strong>{product.name}</strong> — {product.active ? "Ativo" : "Inativo"}
                </div>
                <div>
                  <button onClick={() => toggleActive(product.id)}>
                    {product.active ? "Inativar" : "Ativar"}
                  </button>
                  <button onClick={() => startEdit(product)}>Editar</button>
                  <button onClick={() => deleteProduct(product.id)}>Deletar</button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};
