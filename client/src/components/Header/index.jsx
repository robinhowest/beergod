import React, { useContext } from "react";
import { Link } from "react-router-dom";
import './styles.css';
import { AppContext } from "../../Context/AppContext";
import { BiShieldQuarter } from "react-icons/bi";

export const Header = ({ children }) => { 
  const { setSearchQuery } = useContext(AppContext);  

  const clearSearch = () => {
    setSearchQuery(''); 
  };

  return (    
    <header id='header'>               
      <h2>        
        <Link to='/' className="logo-brand" onClick={clearSearch}>
          <div className="logo-icon-box">
            <BiShieldQuarter size={22} color="var(--accent)" />
          </div>
          <span className="logo-text">BEER<strong>GOD</strong></span>
        </Link>           
      </h2>         
      { children }                           
    </header>     
  );
};
