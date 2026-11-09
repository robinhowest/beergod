import { useState } from 'react';

export function Carousel({ images }) {
  const [index, setIndex] = useState(0);

  const next = () => setIndex((index + 1) % images.length);
  const prev = () => setIndex((index - 1 + images.length) % images.length);

  return (
    <div className="carousel">
      <img src={images[index]} alt="Produto" className="carousel-image" />
      {images.length > 1 && (
        <>
          <button onClick={prev} className="carousel-btn left">←</button>
          <button onClick={next} className="carousel-btn right">→</button>
        </>
      )}
    </div>
  );
}
