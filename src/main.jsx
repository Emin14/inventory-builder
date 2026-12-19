import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as XLSX from 'xlsx';
import './styles.css';

const STORAGE_KEY = 'inventory-builder-state-v2';
const UOM_LABELS = {
  '2ec1170c-3f69-4409-87bb-c68e0011b275': 'кг',
  '19f1edc0-fc42-4001-94cb-c9ec9c62ec10': 'шт',
  'c11bc414-13b5-11f0-0a80-139f00124f93': 'упак',
  'deaa90f3-13b6-11f0-0a80-165b0097f33c': 'кор',
  'd7ab7c47-63d3-45fb-af85-ee8e209d5813': 'блок',
};
const UNIT_OPTIONS = ['кг', 'шт', 'пуч'];
const unitOptionsFor = (productUnit) => [...new Set([productUnit, ...UNIT_OPTIONS].filter(Boolean))];
const TODAY_LABEL = new Intl.DateTimeFormat('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date()).replace(/^./u, (letter) => letter.toLocaleUpperCase('ru'));

function emptyState() {
  return { catalog: [], selectedIds: [], inventoryLines: [], measurements: {}, notes: {}, groups: [], inventoryName: 'Новая инвентаризация' };
}

function readState() {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (value && Array.isArray(value.catalog)) {
      const restored = { ...emptyState(), ...value };
      restored.inventoryLines = Array.isArray(value.inventoryLines) ? value.inventoryLines : (value.selectedIds || []).map((productId) => ({ lineId: `line-${productId}`, productId, variant: '' }));
      return restored;
    }
  } catch { /* use empty state */ }
  return emptyState();
}

function normalizeProduct(row, index) {
  const name = String(row.name ?? row.Наименование ?? row.title ?? '').trim();
  if (!name) return null;
  const id = String(row.id ?? row.article ?? row.code ?? `${name}-${index}`).trim();
  return {
    id,
    name,
    code: String(row.code ?? row.Артикул ?? row.article ?? '').trim(),
    article: String(row.article ?? row.Артикул ?? '').trim(),
    unit: String(row.unit ?? row.uom?.name ?? UOM_LABELS[row.uom?.meta?.href?.split('/').pop()] ?? row.Единица ?? row['Единица измерения'] ?? '').trim(),
    groupId: row.groupId || null,
    archived: Boolean(row.archived),
  };
}

function extractRows(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.rows)) return payload.rows;
  if (Array.isArray(payload?.data?.rows)) return payload.data.rows;
  return [];
}

function mergeCatalog(filesPayloads) {
  const seen = new Map();
  filesPayloads.flatMap(extractRows).forEach((row, index) => {
    const product = normalizeProduct(row, index);
    if (product && !seen.has(product.id)) seen.set(product.id, product);
  });
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

function formatNumber(value) {
  if (value === '' || value === null || value === undefined) return '';
  return String(value).replace('.', ',');
}

function PinIcon() {
  return <svg className="pin-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6l-.8 4 3.1 3.2v1.2H6.7v-1.2L9.8 7 9 3Z" /><path d="M12 11.4V21" /></svg>;
}

function CloseIcon() {
  return <svg className="clear-note-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17" /></svg>;
}

function UnitPicker({ value, options, onChange, label, phone }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const dismiss = (event) => { if (!root.current?.contains(event.target)) setOpen(false); };
    const escape = (event) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  if (!phone) return <select className="unit-select" value={value} onChange={(event) => onChange(event.target.value)} aria-label={label}>{options.map((unit) => <option key={unit} value={unit}>{unit}</option>)}</select>;
  return <div className="phone-unit-picker" ref={root}>
    <button className="phone-unit-trigger" type="button" aria-label={label} aria-expanded={open} aria-haspopup="listbox" onClick={() => setOpen((current) => !current)}>{value}<span aria-hidden="true">⌄</span></button>
    {open && <div className="phone-unit-menu" role="listbox" aria-label={label}>{options.map((unit) => <button key={unit} type="button" role="option" aria-selected={unit === value} onClick={() => { onChange(unit); setOpen(false); }}>{unit}<span aria-hidden="true">{unit === value ? '✓' : ''}</span></button>)}</div>}
  </div>;
}

function PhoneLineActions({ name, groups, groupId, onDuplicate, onRemove, onMove }) {
  const [view, setView] = useState(null);
  const root = useRef(null);
  useEffect(() => {
    if (!view) return undefined;
    const outside = (event) => { if (!root.current?.contains(event.target)) setView(null); };
    const escape = (event) => { if (event.key === 'Escape') setView(null); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [view]);
  const act = (callback) => { setView(null); callback(); };
  return <div className="phone-line-actions" ref={root}>
    <button className="phone-actions-trigger" type="button" aria-label={`Действия: ${name}`} aria-expanded={Boolean(view)} onClick={() => setView((current) => current ? null : 'actions')}>⋯</button>
    {view && <div className="phone-actions-menu">
      {view === 'groups' ? <><button type="button" onClick={() => setView('actions')}>‹ Назад</button>{groups.map((group) => <button key={group.id} type="button" onClick={() => act(() => onMove(group.id))}>{group.name}{group.id === groupId ? ' ✓' : ''}</button>)}</> : <>
        <button type="button" onClick={() => act(onDuplicate)}>Дублировать</button>
        {groups.length > 0 && <button type="button" onClick={() => setView('groups')}>{groupId ? 'Переместить в группу' : 'Добавить в группу'} ›</button>}
        {groupId && <button type="button" onClick={() => act(() => onMove(''))}>Убрать из группы</button>}
        <button className="danger" type="button" onClick={() => act(onRemove)}>Убрать из инвентаризации</button>
      </>}
    </div>}
  </div>;
}

function App() {
  const [state, setState] = useState(readState);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [catalogOpen, setCatalogOpen] = useState(() => !window.matchMedia('(max-width: 1200px)').matches);
  const [phoneLayout, setPhoneLayout] = useState(() => window.matchMedia('(max-width: 700px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 700px)');
    const update = () => setPhoneLayout(media.matches);
    media.addEventListener('change', update);
    window.addEventListener('resize', update);
    return () => {
      media.removeEventListener('change', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  const [customProductOpen, setCustomProductOpen] = useState(false);
  const [customProductName, setCustomProductName] = useState('');
  const [customProductUnit, setCustomProductUnit] = useState('кг');
  const [inventoryGroupFormOpen, setInventoryGroupFormOpen] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [draggedLineId, setDraggedLineId] = useState('');
  const [dragOverGroupId, setDragOverGroupId] = useState(null);
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [editingGroupName, setEditingGroupName] = useState('');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState(null);
  const commentInput = useRef(null);
  useEffect(() => {
    if (!phoneLayout || !editingCommentId) return undefined;
    commentInput.current?.focus();
    const dismiss = (event) => {
      if (!event.target.closest('.comment-box, .phone-comment-toggle')) setEditingCommentId(null);
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  }, [phoneLayout, editingCommentId]);
  const [busy, setBusy] = useState(false);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const fileInput = useRef(null);

  useEffect(() => {
    if (state.catalog.length) return undefined;
    let active = true;
    setCatalogLoading(true);
    const base = import.meta.env.BASE_URL || '/';
    Promise.all([
      fetch(`${base}data/products.json`).then((response) => response.json()),
      fetch(`${base}data/products_offset-1000.json`).then((response) => response.json()),
    ]).then((payloads) => {
      if (!active) return;
      const catalog = mergeCatalog(payloads);
      if (!catalog.length) throw new Error('Встроенный ассортимент пуст.');
      setState((current) => ({ ...current, catalog }));
    }).catch((caught) => { if (active) setError(`Не удалось загрузить встроенный ассортимент: ${caught.message}`); }).finally(() => { if (active) setCatalogLoading(false); });
    return () => { active = false; };
  }, [state.catalog.length]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  const selected = useMemo(() => new Set(state.selectedIds), [state.selectedIds]);
  const selectedProducts = useMemo(() => state.inventoryLines.map((line) => { const product = state.catalog.find((entry) => entry.id === line.productId); return product ? { ...product, lineId: line.lineId, variant: line.variant || '' } : null; }).filter(Boolean), [state.catalog, state.inventoryLines]);
  const getMeasurement = (lineId) => state.measurements?.[lineId] || {};
  const getUnit = (lineId, field, fallback = 'шт') => getMeasurement(lineId)[field] || fallback;
  const hasMeasurement = (lineId) => Object.values(getMeasurement(lineId)).some((value) => value !== undefined && value !== '');
  const getTotal = (id, fallbackUnit = '') => {
    const value = getMeasurement(id);
    const packages = Number(value.packages);
    const perPackage = Number(value.perPackage);
    const loose = Number(value.loose);
    const hasPackages = value.packages !== undefined && value.packages !== '';
    const hasLoose = value.loose !== undefined && value.loose !== '';
    const perPackageUnit = value.perPackageUnit || fallbackUnit;
    const looseUnit = value.looseUnit || fallbackUnit;
    if (!hasPackages && !hasLoose) return '';
    if (hasPackages && value.perPackage !== undefined && value.perPackage !== '') {
      const packageTotal = packages * perPackage;
      if (hasLoose && perPackageUnit && looseUnit && perPackageUnit !== looseUnit) return `${formatNumber(packageTotal)} ${perPackageUnit} + ${formatNumber(loose)} ${looseUnit}`;
      return packageTotal + (hasLoose && Number.isFinite(loose) ? loose : 0);
    }
    return hasLoose ? loose : '';
  };
  const enteredCount = selectedProducts.filter((product) => hasMeasurement(product.lineId)).length;
  const filteredCatalog = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase('ru');
    return state.catalog.filter((product) => {
      const matchesQuery = !needle || [product.name, product.code, product.article].join(' ').toLocaleLowerCase('ru').includes(needle);
      if (!matchesQuery) return false;
      if (filter === 'selected') return selected.has(product.id);
      if (filter === 'remaining') return !selected.has(product.id);
      if (filter === 'added') return String(product.id).startsWith('custom-');
      return true;
    });
  }, [filter, query, selected, selectedProducts, state.catalog, state.measurements]);
  const orderedInventoryProducts = useMemo(() => {
    const groups = state.groups || [];
    const ordered = [];
    let rowIndex = 0;
    groups.forEach((group) => {
      const products = selectedProducts.filter((product) => state.inventoryLines.find((line) => line.lineId === product.lineId)?.groupId === group.id);
      ordered.push({ __groupHeader: true, groupId: group.id, name: group.name, collapsed: Boolean(group.collapsed), count: products.length });
      if (!group.collapsed) products.forEach((product) => ordered.push({ ...product, rowIndex: rowIndex++ }));
    });
    const ungrouped = selectedProducts.filter((product) => !state.inventoryLines.find((line) => line.lineId === product.lineId)?.groupId);
    if (groups.length && ungrouped.length) ordered.push({ __ungroupedDivider: true });
    ungrouped.forEach((product) => ordered.push({ ...product, __ungrouped: true, rowIndex: rowIndex++ }));
    return ordered;
  }, [selectedProducts, state.groups, state.inventoryLines]);

  const exportInventoryItems = useMemo(() => {
    const groups = state.groups || [];
    const items = [];
    const groupedLineIds = new Set();
    groups.forEach((group) => {
      const products = selectedProducts.filter((product) => state.inventoryLines.find((line) => line.lineId === product.lineId)?.groupId === group.id);
      products.forEach((product) => groupedLineIds.add(product.lineId));
      items.push({ __groupHeader: true, name: group.name, count: products.length });
      items.push(...products);
    });
    const ungrouped = selectedProducts.filter((product) => !groupedLineIds.has(product.lineId));
    if (groups.length && ungrouped.length) items.push({ __groupHeader: true, name: 'Без группы', count: ungrouped.length });
    items.push(...ungrouped);
    return items;
  }, [selectedProducts, state.groups, state.inventoryLines]);

  const persistCatalog = (catalog) => setState((current) => ({ ...current, catalog, selectedIds: [], inventoryLines: [], measurements: {}, notes: {} }));

  const onFiles = async (event) => {
    const files = [...(event.target.files || [])];
    event.target.value = '';
    if (!files.length) return;
    setBusy(true); setError('');
    try {
      const payloads = await Promise.all(files.map(async (file) => JSON.parse(await file.text())));
      const catalog = mergeCatalog(payloads);
      if (!catalog.length) throw new Error('В выбранном JSON не найден массив товаров rows.');
      persistCatalog(catalog);
      setMessage(`Ассортимент заменён: ${catalog.length} товаров`);
      window.setTimeout(() => setMessage(''), 2200);
    } catch (caught) {
      setError(caught.message || 'Не удалось прочитать JSON-файл.');
    } finally { setBusy(false); }
  };

  const addCustomProduct = () => {
    const name = customProductName.trim();
    if (!name) return;
    const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const product = { id, name, code: '', article: '', unit: customProductUnit, groupId: null, archived: false };
    const lineId = `${id}-line`;
    setState((current) => ({ ...current, catalog: [product, ...current.catalog], selectedIds: [...current.selectedIds, id], inventoryLines: [...current.inventoryLines, { lineId, productId: id, variant: '' }], measurements: { ...current.measurements, [lineId]: { perPackageUnit: customProductUnit, looseUnit: customProductUnit } } }));
    setCustomProductName('');
    setCustomProductUnit('кг');
    setCustomProductOpen(false);
  };

  const addGroup = () => {
    const name = groupName.trim();
    if (!name) return;
    setState((current) => ({ ...current, groups: [...(current.groups || []), { id: `group-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, name, collapsed: false }] }));
    setGroupName('');
    setInventoryGroupFormOpen(false);
  };
  const toggleGroup = (groupId) => setState((current) => ({ ...current, groups: (current.groups || []).map((group) => group.id === groupId ? { ...group, collapsed: !group.collapsed } : group) }));
  const moveLineToGroup = (lineId, groupId) => setState((current) => ({ ...current, inventoryLines: current.inventoryLines.map((line) => line.lineId === lineId ? { ...line, groupId: groupId || null } : line) }));
  const handleGroupDragOver = (event, groupId) => {
    event.preventDefault();
    if (draggedLineId) setDragOverGroupId(groupId || 'ungrouped');
  };
  const handleGroupDrop = (event, groupId) => {
    event.preventDefault();
    if (draggedLineId) moveLineToGroup(draggedLineId, groupId);
    setDraggedLineId('');
    setDragOverGroupId(null);
  };
  const renameGroup = (groupId) => {
    const group = (state.groups || []).find((entry) => entry.id === groupId);
    setEditingGroupId(groupId);
    setEditingGroupName(group?.name || '');
  };
  const saveGroupName = (groupId) => {
    const name = editingGroupName.trim();
    if (name) setState((current) => ({ ...current, groups: (current.groups || []).map((entry) => entry.id === groupId ? { ...entry, name } : entry) }));
    setEditingGroupId(null);
    setEditingGroupName('');
  };
  const removeGroup = (groupId) => setState((current) => ({ ...current, groups: (current.groups || []).filter((group) => group.id !== groupId), inventoryLines: current.inventoryLines.map((line) => line.groupId === groupId ? { ...line, groupId: null } : line), catalog: current.catalog.map((product) => product.groupId === groupId ? { ...product, groupId: null } : product) }));

  const toggleProduct = (id) => setState((current) => {
    const isSelected = current.selectedIds.includes(id);
    if (isSelected) {
      const lineIds = current.inventoryLines.filter((line) => line.productId === id).map((line) => line.lineId);
      return { ...current, selectedIds: current.selectedIds.filter((value) => value !== id), inventoryLines: current.inventoryLines.filter((line) => line.productId !== id), measurements: Object.fromEntries(Object.entries(current.measurements || {}).filter(([key]) => !lineIds.includes(key))), notes: Object.fromEntries(Object.entries(current.notes).filter(([key]) => !lineIds.includes(key))) };
    }
    return { ...current, selectedIds: [...current.selectedIds, id], inventoryLines: [...current.inventoryLines, { lineId: `${id}-${Date.now()}`, productId: id, variant: '' }] };
  });
  const duplicateLine = (lineId) => setState((current) => {
    const source = current.inventoryLines.find((line) => line.lineId === lineId);
    if (!source) return current;
    const copy = { ...source, lineId: `${source.productId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, variant: '' };
    const index = current.inventoryLines.findIndex((line) => line.lineId === lineId);
    const inventoryLines = [...current.inventoryLines];
    inventoryLines.splice(index + 1, 0, copy);
    return { ...current, inventoryLines };
  });
  const updateMeasurement = (id, field, value) => setState((current) => ({ ...current, measurements: { ...current.measurements, [id]: { ...current.measurements?.[id], [field]: field.endsWith('Unit') ? value : value.replace(',', '.').replace(/[^\d.]/g, '') } } }));
  const updateNote = (id, value) => setState((current) => ({ ...current, notes: { ...current.notes, [id]: { text: value, pinned: current.notes?.[id]?.pinned || false } } }));
  const togglePinnedNote = (id) => setState((current) => ({ ...current, notes: { ...current.notes, [id]: { text: current.notes?.[id]?.text || '', pinned: !current.notes?.[id]?.pinned } } }));
  const clearNote = (id) => setState((current) => ({ ...current, notes: Object.fromEntries(Object.entries(current.notes).filter(([key]) => key !== id)) }));
  const removeProduct = (lineId) => setState((current) => {
    const line = current.inventoryLines.find((entry) => entry.lineId === lineId);
    const inventoryLines = current.inventoryLines.filter((entry) => entry.lineId !== lineId);
    const stillSelected = line && inventoryLines.some((entry) => entry.productId === line.productId);
    return { ...current, selectedIds: stillSelected ? current.selectedIds : current.selectedIds.filter((value) => value !== line?.productId), inventoryLines, measurements: Object.fromEntries(Object.entries(current.measurements || {}).filter(([key]) => key !== lineId)), notes: Object.fromEntries(Object.entries(current.notes).filter(([key]) => key !== lineId)) };
  });

  const focusNextField = (event, selector) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    const fields = [...document.querySelectorAll(selector)];
    const next = fields[fields.indexOf(event.currentTarget) + 1];
    next?.focus();
  };

  const exportHtml = () => {
    if (!selectedProducts.length) { setError('Сначала добавьте товары в инвентаризацию.'); return; }
    const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character]));
    let productIndex = 0;
    const rows = exportInventoryItems.map((item) => {
      if (item.__groupHeader) return `<tr class="group-row"><th colspan="7">${escapeHtml(item.name)} <span>(${item.count})</span></th></tr>`;
      const product = item;
      const measurement = getMeasurement(product.lineId);
      const total = getTotal(product.lineId, product.unit || 'шт');
      const totalUnit = measurement.loose !== undefined && measurement.loose !== '' ? getUnit(product.lineId, 'looseUnit', product.unit || 'шт') : getUnit(product.lineId, 'perPackageUnit', product.unit || 'шт');
      return `<tr><td>${++productIndex}</td><td>${escapeHtml(product.name)}</td><td>${escapeHtml(measurement.perPackage === undefined || measurement.perPackage === '' ? '' : `${formatNumber(measurement.perPackage)} ${getUnit(product.lineId, 'perPackageUnit', product.unit || 'шт')}`)}</td><td>${escapeHtml(measurement.packages === undefined || measurement.packages === '' ? '' : `${formatNumber(measurement.packages)} шт`)}</td><td>${escapeHtml(measurement.loose === undefined || measurement.loose === '' ? '' : `${formatNumber(measurement.loose)} ${getUnit(product.lineId, 'looseUnit', product.unit || 'шт')}`)}</td><td>${escapeHtml(total === '' ? '' : typeof total === 'string' ? total : `${formatNumber(total)} ${totalUnit}`)}</td><td>${escapeHtml(state.notes[product.lineId]?.text || '')}</td></tr>`;
    }).join('');
    const html = `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(state.inventoryName || 'Инвентаризация')}</title><style>body{font-family:Arial,sans-serif;color:#17212f;margin:32px}h1{font-size:24px;margin:0 0 6px}p{color:#667085;margin:0 0 20px}table{width:100%;border-collapse:collapse;table-layout:auto;font-size:13px}th,td{border:1px solid #dbe3ee;padding:8px;text-align:left;vertical-align:top}th:nth-child(1),td:nth-child(1){width:4%}th:nth-child(2),td:nth-child(2){width:27%}th:nth-child(3),td:nth-child(3){width:5%}th:nth-child(4),td:nth-child(4){width:5%}th:nth-child(5),td:nth-child(5){width:5%}th:nth-child(6),td:nth-child(6){width:11%}th:nth-child(7),td:nth-child(7){width:18%}th:nth-child(3),th:nth-child(4){white-space:nowrap}th{background:#f1f5f9;font-weight:700}.group-row th{background:#e8eef6;color:#344054;font-size:14px;text-align:left}.group-row th span{color:#98a2b3;font-size:11px;font-weight:400}tr:nth-child(even){background:#edf2f7}@media(max-width:700px){body{margin:12px;overflow-x:auto;-webkit-overflow-scrolling:touch}h1{font-size:20px}table{min-width:760px;table-layout:fixed;font-size:11px}th,td{padding:6px}th:nth-child(3),td:nth-child(3),th:nth-child(4),td:nth-child(4),th:nth-child(5),td:nth-child(5){width:44px}th:nth-child(2),td:nth-child(2){width:24%}th:nth-child(3),th:nth-child(4){white-space:normal}td:nth-child(2),td:nth-child(7){white-space:normal;word-break:break-word}}</style></head><body><h1>${escapeHtml(state.inventoryName || 'Инвентаризация')}</h1><p>${escapeHtml(TODAY_LABEL)}</p><table><thead><tr><th>№</th><th>Товар</th><th>В коробке</th><th>Коробки</th><th>Доп.<br>кол-во</th><th>Итого</th><th>Комментарий</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${state.inventoryName || 'инвентаризация'}.html`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage('HTML-файл сохранён');
    window.setTimeout(() => setMessage(''), 2200);
  };

  const exportXlsx = () => {
    if (!selectedProducts.length) { setError('Сначала добавьте товары в инвентаризацию.'); return; }
    const rows = exportInventoryItems.reduce((result, item, index) => {
      if (item.__groupHeader) {
        result.push({ '№': '', 'Товар': item.name, 'Код': '', 'Единица': '', 'Ед. в коробке': '', 'Коробки': '', 'В коробке': '', 'Ед. доп.': '', 'Дополнительно': '', 'Итого': '', 'Комментарий': '' });
        return result;
      }
      const product = item;
      result.push({
        '№': result.filter((row) => row['№'] !== '').length + 1,
        'Товар': product.name,
        'Код': product.code || product.article,
        'Единица': product.unit,
        'Ед. в коробке': getUnit(product.lineId, 'perPackageUnit', product.unit || 'шт'),
        'Коробки': getMeasurement(product.lineId).packages === undefined ? '' : Number(getMeasurement(product.lineId).packages),
        'В коробке': getMeasurement(product.lineId).perPackage === undefined ? '' : Number(getMeasurement(product.lineId).perPackage),
        'Ед. доп.': getUnit(product.lineId, 'looseUnit', product.unit || 'шт'),
        'Дополнительно': getMeasurement(product.lineId).loose === undefined ? '' : Number(getMeasurement(product.lineId).loose),
        'Итого': getTotal(product.lineId, product.unit || 'шт') === '' ? '' : getTotal(product.lineId, product.unit || 'шт'),
        'Комментарий': state.notes[product.lineId]?.text || '',
      });
      return result;
    }, []);
    if (!rows.length) { setError('Сначала добавьте товары в инвентаризацию.'); return; }
    const sheet = XLSX.utils.json_to_sheet(rows);
    sheet['!cols'] = [{ wch: 6 }, { wch: 42 }, { wch: 18 }, { wch: 14 }, { wch: 14 }, { wch: 12 }, { wch: 14 }, { wch: 12 }, { wch: 16 }, { wch: 14 }, { wch: 38 }];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Инвентаризация');
    XLSX.writeFile(workbook, `${state.inventoryName || 'инвентаризация'}.xlsx`);
    setMessage('Таблица сохранена');
    window.setTimeout(() => setMessage(''), 2200);
  };

  const requestResetInventory = () => setResetConfirmOpen(true);
  const confirmResetInventory = () => {
    setState((current) => ({ ...current, measurements: Object.fromEntries(Object.entries(current.measurements || {}).map(([lineId, measurement]) => [lineId, { perPackage: measurement?.perPackage, perPackageUnit: measurement?.perPackageUnit, looseUnit: measurement?.looseUnit }])), notes: Object.fromEntries(Object.entries(current.notes || {}).filter(([, note]) => note && typeof note === 'object' && note.pinned)), inventoryName: 'Новая инвентаризация' }));
    setResetConfirmOpen(false);
  };
  const removeCustomProduct = (productId) => {
    if (!String(productId).startsWith('custom-')) return;
    if (!window.confirm('Удалить этот свой товар из ассортимента?')) return;
    setState((current) => {
      const lineIds = current.inventoryLines.filter((line) => line.productId === productId).map((line) => line.lineId);
      return { ...current, catalog: current.catalog.filter((product) => product.id !== productId), selectedIds: current.selectedIds.filter((id) => id !== productId), inventoryLines: current.inventoryLines.filter((line) => line.productId !== productId), measurements: Object.fromEntries(Object.entries(current.measurements || {}).filter(([id]) => !lineIds.includes(id))), notes: Object.fromEntries(Object.entries(current.notes || {}).filter(([id]) => !lineIds.includes(id))) };
    });
  };

  const renderCatalogItem = (product) => <div className={`catalog-item ${selected.has(product.id) ? 'selected' : ''}`} key={product.id}><button className="catalog-item-main" type="button" onClick={() => toggleProduct(product.id)}><span className="check">{selected.has(product.id) ? '✓' : '+'}</span><span><strong>{product.name}</strong><small>{product.code || product.article || 'Без кода'}{product.unit ? ` · ${product.unit}` : ''}</small></span></button>{String(product.id).startsWith('custom-') && <button className="custom-product-delete" type="button" title="Удалить свой товар" aria-label={`Удалить ${product.name}`} onClick={() => removeCustomProduct(product.id)}>×</button>}</div>;
  const renderCatalogSections = () => filteredCatalog.slice(0, 120).map(renderCatalogItem);

  return <div className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark">✓</div><div><p className="eyebrow">WAREHOUSE TOOL</p><h1>Инвентаризация</h1><span className="today-label">{TODAY_LABEL}</span></div></div>
      <div className="top-actions"><button className="button primary" type="button" onClick={exportHtml}>Скачать инвентаризацию</button></div>
    </header>
    {error && <div className="banner error">{error}<button onClick={() => setError('')} aria-label="Закрыть">×</button></div>}
    {message && <div className="banner success">{message}</div>}
    {catalogLoading ? <main className="empty-state"><div className="empty-icon loading-mark">…</div><h2>Загружаем ассортимент</h2><p>Подготавливаем встроенный список товаров.</p></main> : !state.catalog.length ? <main className="empty-state"><div className="empty-icon">↥</div><h2>Встроенный ассортимент не найден</h2><p>Можно вручную заменить его одним или несколькими JSON-файлами.</p><button className="button primary large" type="button" onClick={() => fileInput.current?.click()}>Выбрать JSON-файлы</button></main> : <main className={`workspace ${catalogOpen ? '' : 'catalog-collapsed'}`}>
      <section className="inventory-panel"><div className="progress-card"><div><strong>{enteredCount} <span>из</span> {selectedProducts.length}</strong><span>позиций посчитано</span></div><div className="progress-track"><i style={{ width: `${selectedProducts.length ? `${Math.round((enteredCount / selectedProducts.length) * 100)}%` : '0%'}` }} /></div><b>{selectedProducts.length ? Math.round((enteredCount / selectedProducts.length) * 100) : 0}%</b><button className="reset-inline-button" type="button" title="Удалит введённые количества и незакреплённые комментарии, но сохранит список товаров" onClick={requestResetInventory}>Сбросить ввод</button></div><div className="inventory-group-toolbar"><button className="phone-catalog-button" type="button" onClick={() => setCatalogOpen(true)}>＋ Добавить товары</button><button className="add-inventory-group-button" type="button" onClick={() => setInventoryGroupFormOpen((open) => !open)}>＋ Добавить группу</button>{inventoryGroupFormOpen && <div className="inventory-group-form"><input autoFocus value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="Название группы" onKeyDown={(event) => { if (event.key === 'Enter') addGroup(); }} /><button type="button" onClick={addGroup}>Добавить</button><button className="cancel-group-button" type="button" onClick={() => { setInventoryGroupFormOpen(false); setGroupName(''); }}>Отмена</button></div>}</div>
        {!selectedProducts.length && !(state.groups || []).length ? <div className="empty-list"><span>＋</span><strong>{phoneLayout ? 'Нажмите «Добавить товары»' : 'Добавьте товары справа'}</strong><small>После этого здесь появятся поля для фактических остатков</small></div> : <div className="count-table"><div className="table-head"><span>Товар</span><span>В коробке</span><span>Коробки</span><span>Доп. количество</span><span>Итого</span><span>Действия</span></div>{orderedInventoryProducts.map((product, index) => { if (product.__ungroupedDivider) return <div className="inventory-ungrouped-divider" key="ungrouped-divider" aria-hidden="true" />; if (product.__groupHeader) return <div className={`inventory-group-header ${dragOverGroupId === (product.groupId || 'ungrouped') ? 'is-drag-over' : ''}`} key={`group-${product.groupId || 'ungrouped'}`} onDragOver={(event) => handleGroupDragOver(event, product.groupId)} onDrop={(event) => handleGroupDrop(event, product.groupId)} onDragLeave={() => setDragOverGroupId(null)}><div className="inventory-group-title-row"><button className="inventory-group-toggle" type="button" onClick={() => product.groupId && toggleGroup(product.groupId)}>{editingGroupId === product.groupId ? <input className="inventory-group-name-input" autoFocus value={editingGroupName} onChange={(event) => setEditingGroupName(event.target.value)} onClick={(event) => event.stopPropagation()} onKeyDown={(event) => { if (event.key === 'Enter') saveGroupName(product.groupId); if (event.key === 'Escape') { setEditingGroupId(null); setEditingGroupName(''); } }} onBlur={() => saveGroupName(product.groupId)} aria-label="Название группы" /> : <span>{product.groupId ? (product.collapsed ? '▸' : '▾') : '•'} {product.name}</span>}<small>{product.count}</small></button>{product.groupId && <div className="inventory-group-actions"><button type="button" title="Переименовать группу" aria-label="Переименовать группу" onClick={() => renameGroup(product.groupId)}>✎</button><button type="button" title="Удалить группу" aria-label="Удалить группу" onClick={() => removeGroup(product.groupId)}>×</button></div>}</div><span className="group-drop-hint">Перетащите товары сюда</span></div>; const measurement = getMeasurement(product.lineId); const total = getTotal(product.lineId, product.unit || 'шт'); const totalUnit = measurement.loose !== undefined && measurement.loose !== '' ? getUnit(product.lineId, 'looseUnit', product.unit || 'шт') : getUnit(product.lineId, 'perPackageUnit', product.unit || 'шт'); const note = state.notes[product.lineId] || { text: '', pinned: false }; return <div className={`count-row ${product.__ungrouped ? 'ungrouped-inventory-row' : ''}`} key={product.lineId} draggable={!phoneLayout} onDragStart={() => setDraggedLineId(product.lineId)} onDragEnd={() => setDraggedLineId('')}><div className="product-cell"><b>{String(product.rowIndex + 1).padStart(2, '0')}</b><div><strong>{product.name}</strong><small>{product.code || product.article || 'Без кода'}{product.unit ? ` · ${product.unit}` : ''}</small></div>{phoneLayout && <button className={`phone-comment-toggle ${note.text?.trim() ? 'has-comment' : ''}`} type="button" title="Комментарий" aria-label={`Комментарий: ${product.name}`} aria-expanded={editingCommentId === product.lineId || Boolean(note.text?.trim())} onClick={() => setEditingCommentId(product.lineId)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2Z" /></svg></button>}</div><div className="measure-cell" data-label="В коробке"><input className="measure-input per-package" inputMode="decimal" onKeyDown={(event) => focusNextField(event, '.measure-input.per-package') } placeholder="" value={formatNumber(measurement.perPackage)} onChange={(event) => updateMeasurement(product.lineId, 'perPackage', event.target.value)} aria-label={`В одной коробке: ${product.name}`} /><UnitPicker phone={phoneLayout} value={getUnit(product.lineId, 'perPackageUnit', product.unit || 'шт')} options={unitOptionsFor(product.unit)} onChange={(unit) => updateMeasurement(product.lineId, 'perPackageUnit', unit)} label="Единица в коробке" /></div><div className="measure-cell" data-label="Коробки"><input className="measure-input packages-input" inputMode="decimal" onKeyDown={(event) => focusNextField(event, '.measure-input.packages-input') } placeholder="0" value={formatNumber(measurement.packages)} onChange={(event) => updateMeasurement(product.lineId, 'packages', event.target.value)} aria-label={`Коробки: ${product.name}`} /><span>шт</span></div><div className="measure-cell" data-label="Доп. кол-во"><input className="measure-input loose-input" inputMode="decimal" onKeyDown={(event) => focusNextField(event, '.measure-input.loose-input') } placeholder="0" value={formatNumber(measurement.loose)} onChange={(event) => updateMeasurement(product.lineId, 'loose', event.target.value)} aria-label={`Доп. количество: ${product.name}`} /><UnitPicker phone={phoneLayout} value={getUnit(product.lineId, 'looseUnit', product.unit || 'шт')} options={unitOptionsFor(product.unit)} onChange={(unit) => updateMeasurement(product.lineId, 'looseUnit', unit)} label="Единица доп. количества" /></div>{phoneLayout ? <div className="phone-product-summary"><small>{product.code || product.article || 'Без кода'}{product.unit ? ` · ${product.unit}` : ''}</small><output className={`total-output ${total === '' ? 'empty' : ''}`}>{total === '' ? '—' : typeof total === 'string' ? total : `${formatNumber(total)}${totalUnit ? ` ${totalUnit}` : ''}`}</output><PhoneLineActions name={product.name} groups={state.groups || []} groupId={state.inventoryLines.find((line) => line.lineId === product.lineId)?.groupId || ''} onDuplicate={() => duplicateLine(product.lineId)} onRemove={() => removeProduct(product.lineId)} onMove={(groupId) => moveLineToGroup(product.lineId, groupId)} /></div> : <output className={`total-output ${total === '' ? 'empty' : ''}`}>{total === '' ? '—' : typeof total === 'string' ? total : `${formatNumber(total)}${totalUnit ? ` ${totalUnit}` : ''}`}</output>}{!phoneLayout && <div className="line-actions"><button className="duplicate-button" type="button" title="Добавить дубликат строки" onClick={() => duplicateLine(product.lineId)} aria-label={`Дублировать ${product.name}`}>+ дубль</button><button className="remove-button" type="button" onClick={() => removeProduct(product.lineId)} aria-label={`Убрать ${product.name}`}>×</button></div>}{(!phoneLayout || note.text?.trim() || editingCommentId === product.lineId) && (note !== undefined ? <div className={`comment-box ${note.pinned ? 'is-pinned' : ''}`}><input className="note-input" placeholder="Комментарий" ref={editingCommentId === product.lineId ? commentInput : null} onBlur={() => setEditingCommentId(null)} value={note.text || ''} onChange={(event) => updateNote(product.lineId, event.target.value)} />{note.text?.trim() && <><button className="pin-button" type="button" title={note.pinned ? 'Открепить комментарий' : 'Закрепить комментарий'} onClick={() => togglePinnedNote(product.lineId)}><PinIcon /></button><button className="clear-note-button" type="button" title="Удалить комментарий" aria-label="Удалить комментарий" onClick={() => clearNote(product.lineId)}><CloseIcon /></button></>}</div> : <button className="note-link" type="button" onClick={() => updateNote(product.lineId, '')}>+ комментарий</button>)}</div>; })}</div>}
      </section>
      {catalogOpen && <button className="tablet-catalog-backdrop" type="button" aria-label="Закрыть список товаров" onClick={() => setCatalogOpen(false)} />}
      <aside className={`catalog-panel ${catalogOpen ? '' : 'is-collapsed'}`}><div className="catalog-heading"><div><span className="catalog-total">{state.catalog.length} товаров</span></div><span className="selected-count">Выбрано {selectedProducts.length}</span>{catalogOpen && <button className="custom-product-button" type="button" onClick={() => setCustomProductOpen((open) => !open)}>+ свой товар</button>}<button className="catalog-toggle" type="button" title={catalogOpen ? 'Свернуть блок товаров' : 'Раскрыть блок товаров'} aria-label={catalogOpen ? 'Свернуть блок товаров' : 'Раскрыть блок товаров'} onClick={() => setCatalogOpen((open) => !open)}>{catalogOpen ? '⟩' : '⟨'}</button></div>{catalogOpen && customProductOpen && <div className="custom-product-form"><input value={customProductName} onChange={(event) => setCustomProductName(event.target.value)} placeholder="Название товара" onKeyDown={(event) => { if (event.key === 'Enter') addCustomProduct(); }} /><select value={customProductUnit} onChange={(event) => setCustomProductUnit(event.target.value)}>{UNIT_OPTIONS.map((unit) => <option key={unit} value={unit}>{unit}</option>)}</select><button type="button" onClick={addCustomProduct}>Добавить</button></div>}{catalogOpen && <><label className="search-box"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Найти товар или код" /></label><div className="filters"><button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>Все</button><button className={filter === 'selected' ? 'active' : ''} onClick={() => setFilter('selected')}>Выбранные</button><button className={filter === 'remaining' ? 'active' : ''} onClick={() => setFilter('remaining')}>Осталось</button><button className={filter === 'added' ? 'active' : ''} onClick={() => setFilter('added')}>Добавленные</button></div><div className="catalog-list">{renderCatalogSections()}</div>{filteredCatalog.length > 120 && <div className="list-foot">Показаны первые 120. Уточните поиск.</div>}</>}{!catalogOpen && <button className="catalog-reopen" type="button" onClick={() => setCatalogOpen(true)}>Показать ассортимент</button>}</aside>
    </main>}
    {resetConfirmOpen && <div className="modal-backdrop reset-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setResetConfirmOpen(false); }}><section className="reset-modal" role="dialog" aria-modal="true" aria-labelledby="reset-title"><div className="reset-modal-icon">↺</div><h2 id="reset-title">Сбросить ввод?</h2><p>Удалятся введённые количества и незакреплённые комментарии. Значения «В коробке» останутся.</p><div className="reset-modal-actions"><button className="button ghost" type="button" onClick={() => setResetConfirmOpen(false)}>Отмена</button><button className="button primary" type="button" onClick={confirmResetInventory}>Подтвердить</button></div></section></div>}
    <footer className="privacy-note">Локальная работа · ассортимент и инвентаризация остаются в браузере</footer>
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
