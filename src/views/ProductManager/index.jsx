import { useEffect, useState } from "react";
import "./styles.css";

export function ProductManager() {
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState({ name: "", price: "", description: "" });
  const [editMode, setEditMode] = useState(false);
  const [editProductId, setEditProductId] = useState(null);

  // Carrega a lista de produtos quando o componente é montado
  useEffect(() => {
    // Recupera o token do localStorage
    const token = localStorage.getItem("token");

    // Verifica se o token existe
    if (token) {
      fetch("http://localhost:3000/products", {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`, // Envia o token no cabeçalho de autenticação
        },
      })
        .then((res) => res.json())
        .then((data) => setProducts(data))
        .catch((err) => console.error("Erro ao buscar produtos:", err));
    } else {
      console.log("Token não encontrado");
    }
  }, []);

  // Atualiza o estado do formulário
  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // Cria um novo produto
  const handleCreate = async () => {
    if (!form.name || !form.price || !form.description) {
      alert("Por favor, preencha todos os campos.");
      return;
    }

    const token = localStorage.getItem("token");

    const response = await fetch("http://localhost:3000/products", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`, // Envia o token no cabeçalho de autenticação
      },
      body: JSON.stringify(form),
    });

    const newProduct = await response.json();
    setProducts([...products, newProduct]);
    setForm({ name: "", price: "", description: "" });
  };

  // Deleta um produto
  const handleDelete = async (id) => {
    const confirmDelete = window.confirm("Tem certeza que deseja excluir este produto?");
    if (!confirmDelete) return;

    const token = localStorage.getItem("token");

    await fetch(`http://localhost:3000/products/${id}`, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${token}`, // Envia o token no cabeçalho de autenticação
      },
    });

    setProducts(products.filter((p) => p._id !== id));
  };

  // Inicia o modo de edição
  const handleEdit = (product) => {
    setEditMode(true);
    setEditProductId(product._id);
    setForm({
      name: product.name,
      price: product.price,
      description: product.description,
    });
  };

  // Atualiza um produto
  const handleUpdate = async () => {
    if (!form.name || !form.price || !form.description) {
      alert("Por favor, preencha todos os campos.");
      return;
    }

    const token = localStorage.getItem("token");

    const response = await fetch(`http://localhost:3000/products/${editProductId}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`, // Envia o token no cabeçalho de autenticação
      },
      body: JSON.stringify(form),
    });

    const updatedProduct = await response.json();

    setProducts(products.map((p) => (p._id === editProductId ? updatedProduct : p)));
    setForm({ name: "", price: "", description: "" });
    setEditMode(false);
    setEditProductId(null);
  };

  return (
    <div className="product-manager">
      <h3>Gerenciar Produtos</h3>

      {/* Formulário de criação/edição */}
      <div className="product-form">
        <input
          type="text"
          name="name"
          placeholder="Nome do produto"
          value={form.name}
          onChange={handleChange}
        />
        <input
          type="number"
          name="price"
          placeholder="Preço"
          value={form.price}
          onChange={handleChange}
        />
        <input
          type="text"
          name="description"
          placeholder="Descrição"
          value={form.description}
          onChange={handleChange}
        />
        {!editMode ? (
          <button onClick={handleCreate}>Criar Produto</button>
        ) : (
          <button onClick={handleUpdate}>Atualizar Produto</button>
        )}
      </div>

      {/* Lista de produtos */}
      <ul className="product-list">
        {products.length === 0 ? (
          <li>Não há produtos cadastrados.</li>
        ) : (
          products.map((prod) => (
            <li key={prod._id}>
              <span>{prod.name} - R$ {prod.price}</span>
              <button onClick={() => handleEdit(prod)}>Editar</button>
              <button onClick={() => handleDelete(prod._id)}>Excluir</button>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
