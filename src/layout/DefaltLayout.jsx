import { Outlet } from 'react-router-dom'
import { Navbar } from '../components/Navbar'
import { Product } from '../views/Product'

export function DefaltLayout() {
    return(
      <div>        
        
        <Product/>     
        <Outlet/>     
      </div>  
    )
}