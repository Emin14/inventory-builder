import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { lockBodyScroll } from './modal-scroll-lock.mjs';

export default function CreatorDialog({ id, title, description, initialFocusRef, onClose, children }) {
  const dialogRef = useRef(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    const trigger = document.activeElement;
    const releaseScroll = lockBodyScroll(document.body);
    const viewport = window.visualViewport;
    const fitViewport = () => {
      const height = viewport?.height ?? window.innerHeight;
      const top = viewport?.offsetTop ?? 0;
      dialog.style.setProperty('--creator-viewport-height', `${height}px`);
      dialog.style.setProperty('--creator-center', `${top + height / 2}px`);
    };
    fitViewport();
    dialog.showModal();
    initialFocusRef.current?.focus({ preventScroll: true });
    viewport?.addEventListener('resize', fitViewport);
    viewport?.addEventListener('scroll', fitViewport);
    window.addEventListener('resize', fitViewport);
    return () => {
      viewport?.removeEventListener('resize', fitViewport);
      viewport?.removeEventListener('scroll', fitViewport);
      window.removeEventListener('resize', fitViewport);
      dialog.close();
      releaseScroll();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  const dismissBackdrop = (event) => {
    if (event.target !== event.currentTarget) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
  };

  return createPortal(<dialog ref={dialogRef} id={id} className="custom-product-dialog" aria-modal="true" aria-labelledby={`${id}-title`} aria-describedby={`${id}-description`} onCancel={(event) => { event.preventDefault(); onClose(); }} onClick={dismissBackdrop} onKeyDown={(event) => { if (event.key === 'Escape' || event.key === 'Tab') event.stopPropagation(); }}>
    <header className="custom-dialog-heading">
      <span className="custom-dialog-icon" aria-hidden="true">＋</span>
      <h2 id={`${id}-title`}>{title}</h2>
      <button className="custom-dialog-close" type="button" aria-label="Закрыть окно" onClick={onClose}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" /></svg></button>
    </header>
    <p id={`${id}-description`} className="creator-dialog-description">{description}</p>
    {children}
  </dialog>, document.body);
}
