import React, { useRef, useState } from 'react';
import CreatorDialog from './CreatorDialog.jsx';
import { normalizeGroupName } from './group-creator.mjs';
import './group-creator.css';

export default function GroupCreator({ onCreate }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [status, setStatus] = useState('');
  const inputRef = useRef(null);
  const cancel = () => {
    setOpen(false);
    setName('');
  };
  const submit = (event) => {
    event.preventDefault();
    const value = normalizeGroupName(name);
    if (!value || onCreate(value) === false) return;
    setName('');
    setOpen(false);
    setStatus(`Создана группа «${value}»`);
  };

  return <div className="group-creator group-creator--right" data-open={open ? 'true' : 'false'} role="group" aria-label="Добавление группы">
    <button type="button" className="group-create-trigger" aria-label="Добавить группу" aria-haspopup="dialog" aria-expanded={open} aria-controls="group-creation-form" onClick={() => { setOpen(true); setStatus(''); }}>
      <span className="group-create-trigger-label"><span className="group-create-plus" aria-hidden="true">＋</span>Добавить группу</span>
    </button>
    <span className="group-create-sr" role="status" aria-live="polite">{status}</span>
    {open && <CreatorDialog id="group-creation-form" title="Новая группа" description="Объедините товары, чтобы удобнее считать остатки." initialFocusRef={inputRef} onClose={cancel}>
      <form className="custom-dialog-form" onSubmit={submit}>
        <label htmlFor="group-creation-name">Название группы</label>
        <input ref={inputRef} id="group-creation-name" aria-label="Название новой группы" placeholder="Например, овощи и зелень" value={name} onChange={(event) => setName(event.target.value)} autoComplete="off" required />
        <footer className="custom-dialog-actions"><button className="custom-editor-cancel" type="button" onClick={cancel}>Отмена</button><button className="custom-dialog-submit" type="submit" disabled={!normalizeGroupName(name)}>Создать</button></footer>
      </form>
    </CreatorDialog>}
  </div>;
}
