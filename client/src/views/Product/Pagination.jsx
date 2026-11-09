import React from 'react';

export const Pagination = ({ currentPage, totalPages, onPageChange }) => {
  if (totalPages <= 1) return null;

  return (
    <div className="pagination">
      {currentPage > 1 && (
        <button
          className="pagination-button"
          onClick={() => onPageChange(currentPage - 1)}
        >
          Anterior
        </button>
      )}

      {Array.from({ length: totalPages }, (_, i) => (
        <button
          key={i}
          className={`pagination-button ${currentPage === i + 1 ? 'active' : ''}`}
          onClick={() => onPageChange(i + 1)}
        >
          {i + 1}
        </button>
      ))}

      {currentPage < totalPages && (
        <button
          className="pagination-button"
          onClick={() => onPageChange(currentPage + 1)}
        >
          Próxima
        </button>
      )}
    </div>
  );
};

