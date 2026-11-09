import React from 'react';
import { Outlet } from 'react-router-dom';
import { Product } from '../views/Product';

export function DefaltLayout() {
  return (
    <div>
      <Product />
      <Outlet />
    </div>
  );
}
