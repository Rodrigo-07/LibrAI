import React from 'react';

export default function TalkingCard({ speakerText, image, onNext }) {
  return (
    <div style={{ textAlign: 'center' }}>
      {image && <img src={image} alt="" style={{ maxWidth: '200px' }} />}
      <p>{speakerText}</p>
      {onNext && <button onClick={onNext}>Continuar</button>}
    </div>
  );
}
