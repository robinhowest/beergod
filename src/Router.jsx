import { Route, Routes } from "react-router-dom"
import { Product } from "./views/Product"
import { Cadastro } from "./components/Cadastro"
import { Login } from "./components/Login"
import { DefaltLayout } from "./layout/DefaltLayout"
import { Cart } from "./components/Carrinho"
import { History } from "./components/History"
import { ProductManager } from "./views/ProductManager"
import { CadastrarProduct } from "./views/CadastrarProduct"
import { Perfil } from "./components/Perfil"
import { Pedidos } from "./components/Pedidos"
import { RecuperarSenha } from "./components/RecuperarSenha"
import { ResetPassword } from "./components/ResetPassword"

export function Router () {
  return(
    <Routes>
      <Route path="/" element={<DefaltLayout/>}>        
      </Route>
      <Route path="/reset-password/:token" element={<ResetPassword />} />
      <Route path="/recuperar-senha" element={<RecuperarSenha/>} />
      <Route path="/login" element={<Login/>}/>   
      <Route path="/cadastro" element={<Cadastro/>}/> 
      <Route path="/carrinho" element={<Cart/>}/> 
      <Route path="/produto" element={<Product/>}/> 
      <Route path="/checkout" element={<History/>}/> 
      <Route path="/perfil" element={<Perfil/>}/> 
      <Route path="/pedidos" element={<Pedidos/>}/> 
      <Route path="/cadastrar-product" element={<CadastrarProduct />} /> 
      <Route path="/productManager" element={<ProductManager/>}/>     
    </Routes>
  )
}