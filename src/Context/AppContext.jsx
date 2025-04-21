import { createContext, useEffect, useState } from "react"

export const AppContext = createContext();

/*
useEffect(() => {
  fetch('https://seu-backend.render.com/products') // ajusta com seu endpoint real
    .then(res => res.json())
    .then(data => setProducts(data));
}, []);
*/

export const AppProvider = ({children}) => {
    const [cart, setCart] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");
    const [products, setProducts] = useState([
      {
        id: 1,
        name: "Placa Mãe MSI B560M-A PRO",
        price: 498.00,
        description: "Placa Mãe MSI B560M-A PRO, Intel LGA 1200, Intel B560, mATX, DDR4",
        image: "/produtos/imagem1.jpg",
        quantity: 1,
        active: true,
      },
      {
        id: 2,
        name: "Placa Mãe Gigabyte X299",
        price: 6498.00,
        description: "Placa Mãe Cpu Intel LGA2066 DDR4 Rgb Fusión Dual M.2 USB",
        image: "/produtos/imagem13.jpg",
        quantity: 1,
        active: true,
      },
      {
        id: 3,
        name: "Placa Mãe Msi Meg Z690",
        price: 4699.00,
        description: "Para Intel 12ª Geração, Socket Lga 1700, DDR5, Atx, Pcie 5.0, Dual 2.5g",
        image: "../../produtos/imagem4.jpg",
        quantity: 1,
        active: true,
      },
      {
        id: 4,
        name: "Placa Mãe Asus Rog",
        price: 4699.00,
        description: "Placa Mãe Asus Rog Intel Lga (1200) Micro Atx Ddr4 - Strix Z590-f",
        image: "../../produtos/imagem5.jpg",
        quantity: 1,
        active: true,
      },
      {
        id: 5,
        name: "Placa Mãe Asus Rog Strix",
        price: 4299.00,
        description: "Placa Mãe Asus Rog Strix Z590-i Wifi Lga 1200 Ddr4",
        image: "../../produtos/imagem6.jpg",
        quantity: 1,
        active: true,
      },
      {
        id: 6,
        name: "Placa Mãe Asus Rog Strix",
        price: 4099.00,
        description: "Placa Mãe Asus Rog Strix Z590-a Gaming Wifi Lga 1200",
        image: "../../produtos/imagem7.jpg",
        quantity: 1,
        active: true,
      },
      {
        id: 7,
        name: "Placa Mãe Asus, Rog Strix",
        price: 3900.00,
        description: "Placa Mãe Asus, Rog Strix Z690-e, Gaming Wifi 1700, DDR5",
        image: "../../produtos/imagem8.jpg",
        quantity: 1,
        active: true,
      },
      {
        id: 8,
        name: "Placa Mãe Gigabyte X670",
        price: 3900.00,
        description: "Placa Mãe Gigabyte X670 Aorus Elite AX, AMD AM5, ATX, DDR5",
        image: "../../produtos/imagem9.jpg",
        quantity: 1,
        active: true,
      },
      {
        id: 9,
        name: "Placa Mãe Z590 Mpg",
        price: 3900.00,
        description: "Intel Core De 11ª / 10ª Geração, Lga 1200",
        image: "../../produtos/imagem10.jpg",
        quantity: 1,
        active: true,
      }      
    ]);


    useEffect(() => {
      const savedCart = localStorage.getItem("cart");
      if (savedCart) {
        setCart(JSON.parse(savedCart));
      }
    }, []);
    
    return (
      <AppContext.Provider value={{cart, setCart, searchQuery, setSearchQuery, products, setProducts }}>
        {children}
      </AppContext.Provider>
    );
};