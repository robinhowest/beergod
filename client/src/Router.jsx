import React from "react";
import { Route, Routes } from "react-router-dom";
import { Product } from "./views/Product";
import { ProductDetail } from "./views/ProductDetail";
import { Cadastro } from "./components/Cadastro";
import { Login } from "./components/Login";
import { DefaltLayout } from "./layout/DefaltLayout";
import { Cart } from "./components/Carrinho";
import { History } from "./components/History";
import { CadastrarProduct } from "./views/CadastrarProduct";
import { Perfil } from "./components/Perfil";
import { Pedidos } from "./components/Pedidos";
import { RecuperarSenha } from "./components/RecuperarSenha";
import { ResetPassword } from "./components/ResetPassword";
import { ProtectedRoute, AdminRoute } from "./components/Guards/RouteGuards";

export function Router() {
  return (
    <Routes>
      <Route path="/" element={<DefaltLayout />} />
      <Route path="/reset-password/:token" element={<ResetPassword />} />
      <Route path="/recuperar-senha" element={<RecuperarSenha />} />
      <Route path="/login" element={<Login />} />
      <Route path="/cadastro" element={<Cadastro />} />
      <Route path="/carrinho" element={<Cart />} />
      <Route path="/produto" element={<Product />} />
      <Route path="/produto/:id" element={<ProductDetail />} />

      {/* Rotas protegidas para usuários autenticados */}
      <Route
        path="/checkout"
        element={
          <ProtectedRoute>
            <History />
          </ProtectedRoute>
        }
      />
      <Route
        path="/perfil"
        element={
          <ProtectedRoute>
            <Perfil />
          </ProtectedRoute>
        }
      />
      <Route
        path="/pedidos"
        element={
          <ProtectedRoute>
            <Pedidos />
          </ProtectedRoute>
        }
      />

      {/* Rota exclusiva para administradores */}
      <Route
        path="/cadastrar-product"
        element={
          <AdminRoute>
            <CadastrarProduct />
          </AdminRoute>
        }
      />
    </Routes>
  );
}
