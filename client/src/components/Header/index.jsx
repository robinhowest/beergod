import React, { useContext } from "react";
import { Link } from "react-router-dom";
import './styles.css';
import { AppContext } from "../../Context/AppContext";

export const Header = ({ children }) => { 
  const { setSearchQuery } = useContext(AppContext);  

  const clearSearch = () => {
    setSearchQuery(''); 
  };

  return (    
    <header id='header'>               
      <h2>        
        <Link to='/' className="logo-brand" onClick={clearSearch} title="BeerGod - Início">
          <img src="/logo.png" alt="BeerGod" className="header-logo-img" />
        </Link>           
      </h2>         
      { children }                           
    </header>     
  );
};
