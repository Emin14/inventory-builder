import React, { useRef } from 'react';
import CreatorDialog from './CreatorDialog.jsx';

export default function CustomProductDialog({ name, unit, units, onNameChange, onUnitChange, onSubmit, onClose }) {
  const inputRef = useRef(null);
  return <CreatorDialog id="custom-product-editor" title="Свой товар" description="Добавьте позицию, которой нет в ассортименте." initialFocusRef={inputRef} onClose={onClose}>
    <form className="custom-dialog-form" onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
      <label htmlFor="custom-product-name">Название товара</label>
      <input ref={inputRef} id="custom-product-name" aria-label="Название своего товара" value={name} onChange={(event) => onNameChange(event.target.value)} placeholder="Например, яблоки сезонные" autoComplete="off" required />
      <span className="custom-unit-label" id="custom-product-unit-label">Единица измерения</span>
      <div className="custom-unit-options" role="group" aria-labelledby="custom-product-unit-label">{units.map((item) => <button key={item} className="custom-unit-option" type="button" aria-pressed={unit === item} onClick={() => onUnitChange(item)}>{item}</button>)}</div>
      <footer className="custom-dialog-actions"><button className="custom-editor-cancel" type="button" onClick={onClose}>Отмена</button><button className="custom-dialog-submit" type="submit" disabled={!name.trim()}>Добавить</button></footer>
    </form>
  </CreatorDialog>;
}
