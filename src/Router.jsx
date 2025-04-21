import { Route, Routes } from "react-router-dom"
import { Product } from "./views/Product"
import { Cadastro } from "./components/Cadastro"
import { Login } from "./components/Login"
import { DefaltLayout } from "./layout/DefaltLayout"
import { Cart } from "./components/Carrinho"
import { History } from "./components/History"
import { LoginAdmin } from "./views/CadastrarProd"
import { Admin } from "./components/Admin"
import { ProductManager } from "./views/ProductManager"

export function Router () {
  return(
    <Routes>
      <Route path="/" element={<DefaltLayout/>}>        
      </Route>       
      <Route path="/login" element={<Login/>}/>   
      <Route path="/cadastro" element={<Cadastro/>}/> 
      <Route path="/carrinho" element={<Cart/>}/> 
      <Route path="/produto" element={<Product/>}/> 
      <Route path="/checkout" element={<History/>}/> 
      <Route path="/loginAdmin" element={<LoginAdmin/>}/>   
      <Route path="/admin" element={<Admin/>}/>
      <Route path="/productManager" element={<ProductManager/>}/>
    </Routes>
  )
}