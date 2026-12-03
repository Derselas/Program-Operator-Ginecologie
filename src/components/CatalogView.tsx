import React, { useMemo, useState } from 'react';
import { Check, Edit3, Plus, X } from 'lucide-react';
import {
  addDoc,
  collection,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  getDemoState,
  isDemoPreviewMode,
  makeId,
  saveDemoState,
} from '../demoStore';
import { ProcedureItem, ProcedureType } from '../types';

interface CatalogViewProps {
  procedureTypes: ProcedureType[];
  procedures: ProcedureItem[];
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  procedureTypes,
  procedures,
}) => {
  const [newTypeName, setNewTypeName] = useState('');
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null);
  const [editingTypeName, setEditingTypeName] = useState('');

  const [selectedTypeId, setSelectedTypeId] = useState<string>('ALL');
  const [newProcTypeId, setNewProcTypeId] = useState<string>('');
  const [newProcName, setNewProcName] = useState('');
  const [editingProcId, setEditingProcId] = useState<string | null>(null);
  const [editingProcName, setEditingProcName] = useState('');
  const [editingProcTypeId, setEditingProcTypeId] = useState('');

  const [saving, setSaving] = useState(false);

  const typesById = useMemo(() => {
    const map = new Map<string, ProcedureType>();
    procedureTypes.forEach((t) => map.set(t.id, t));
    return map;
  }, [procedureTypes]);

  const filteredProcedures = useMemo(() => {
    if (selectedTypeId === 'ALL') return procedures;
    return procedures.filter((p) => p.typeId === selectedTypeId);
  }, [procedures, selectedTypeId]);

  const handleAddType = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTypeName.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      if (isDemoPreviewMode) {
        const state = getDemoState();
        state.procedureTypes.push({ id: makeId('type'), name: trimmed, active: true });
        saveDemoState(state);
      } else {
        await addDoc(collection(db, 'procedureTypes'), {
          name: trimmed,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setNewTypeName('');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveTypeEdit = async (typeId: string) => {
    const trimmed = editingTypeName.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      if (isDemoPreviewMode) {
        const state = getDemoState();
        state.procedureTypes = state.procedureTypes.map((t) =>
          t.id === typeId ? { ...t, name: trimmed } : t
        );
        saveDemoState(state);
      } else {
        await updateDoc(doc(db, 'procedureTypes', typeId), {
          name: trimmed,
          updatedAt: serverTimestamp(),
        });
      }
      setEditingTypeId(null);
    } finally {
      setSaving(false);
    }
  };

  const handleAddProc = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newProcName.trim();
    const typeId =
      newProcTypeId ||
      (selectedTypeId !== 'ALL' ? selectedTypeId : procedureTypes[0]?.id || '');
    if (!trimmed || !typeId) return;

    setSaving(true);
    try {
      if (isDemoPreviewMode) {
        const state = getDemoState();
        state.procedures.push({
          id: makeId('proc'),
          typeId,
          name: trimmed,
          active: true,
        });
        saveDemoState(state);
      } else {
        await addDoc(collection(db, 'procedures'), {
          typeId,
          name: trimmed,
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setNewProcName('');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProcEdit = async (procId: string) => {
    const trimmed = editingProcName.trim();
    if (!trimmed || !editingProcTypeId) return;
    setSaving(true);
    try {
      if (isDemoPreviewMode) {
        const state = getDemoState();
        state.procedures = state.procedures.map((p) =>
          p.id === procId ? { ...p, name: trimmed, typeId: editingProcTypeId } : p
        );
        saveDemoState(state);
      } else {
        await updateDoc(doc(db, 'procedures', procId), {
          name: trimmed,
          typeId: editingProcTypeId,
          updatedAt: serverTimestamp(),
        });
      }
      setEditingProcId(null);
    } finally {
      setSaving(false);
    }
  };

  const toggleProcActive = async (proc: ProcedureItem) => {
    if (isDemoPreviewMode) {
      const state = getDemoState();
      state.procedures = state.procedures.map((p) =>
        p.id === proc.id ? { ...p, active: proc.active === false } : p
      );
      saveDemoState(state);
      return;
    }
    await updateDoc(doc(db, 'procedures', proc.id), {
      active: proc.active === false,
      updatedAt: serverTimestamp(),
    });
  };

  return (
    <section aria-label="Catalogul de operații">
      <div className="page-header">
        <div>
          <h2 className="page-title">Catalog operații</h2>
          <p className="page-subtitle">
            Gestionați tipurile și denumirile procedurilor. Modificarea unei denumiri din
            catalog păstrează neschimbată formularea salvată pe programele anterioare.
          </p>
        </div>
      </div>

      <div className="two-col-grid">
        {/* Tipuri de operații */}
        <div className="panel" style={{ padding: 18 }}>
          <h3 style={{ margin: '0 0 12px', fontSize: 16 }}>Tipuri de operații</h3>

          <form
            onSubmit={handleAddType}
            style={{ display: 'flex', gap: 8, marginBottom: 16 }}
          >
            <input
              type="text"
              className="input"
              placeholder="Ex.: Histeroscopie, Laparoscopie, Cezariană..."
              value={newTypeName}
              onChange={(e) => setNewTypeName(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving || !newTypeName.trim()}
            >
              <Plus size={15} />
              Adaugă
            </button>
          </form>

          <table className="data-table">
            <thead>
              <tr>
                <th>Denumire tip</th>
                <th style={{ textAlign: 'right' }}>Acțiuni</th>
              </tr>
            </thead>
            <tbody>
              {procedureTypes.map((t) => (
                <tr key={t.id}>
                  <td>
                    {editingTypeId === t.id ? (
                      <input
                        type="text"
                        className="input"
                        value={editingTypeName}
                        onChange={(e) => setEditingTypeName(e.target.value)}
                      />
                    ) : (
                      <span style={{ fontWeight: 500 }}>{t.name}</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {editingTypeId === t.id ? (
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleSaveTypeEdit(t.id)}
                          disabled={saving}
                        >
                          <Check size={14} />
                          Salvează
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setEditingTypeId(null)}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => {
                          setEditingTypeId(t.id);
                          setEditingTypeName(t.name);
                        }}
                      >
                        <Edit3 size={14} />
                        Editează
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Proceduri */}
        <div className="panel" style={{ padding: 18 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              marginBottom: 12,
              flexWrap: 'wrap',
            }}
          >
            <h3 style={{ margin: 0, fontSize: 16 }}>Denumiri proceduri</h3>
            <select
              className="select"
              style={{ width: 220 }}
              value={selectedTypeId}
              onChange={(e) => setSelectedTypeId(e.target.value)}
            >
              <option value="ALL">Toate tipurile</option>
              {procedureTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <form
            onSubmit={handleAddProc}
            style={{
              display: 'flex',
              gap: 8,
              marginBottom: 16,
              flexWrap: 'wrap',
            }}
          >
            <select
              className="select"
              style={{ width: 190 }}
              value={
                newProcTypeId ||
                (selectedTypeId !== 'ALL'
                  ? selectedTypeId
                  : procedureTypes[0]?.id || '')
              }
              onChange={(e) => setNewProcTypeId(e.target.value)}
            >
              {procedureTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              className="input"
              style={{ flex: 1, minWidth: 200 }}
              placeholder="Denumirea completă a procedurii..."
              value={newProcName}
              onChange={(e) => setNewProcName(e.target.value)}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={saving || !newProcName.trim()}
            >
              <Plus size={15} />
              Adaugă
            </button>
          </form>

          <table className="data-table">
            <thead>
              <tr>
                <th>Procedură</th>
                <th>Tip</th>
                <th style={{ textAlign: 'right' }}>Acțiuni</th>
              </tr>
            </thead>
            <tbody>
              {filteredProcedures.map((proc) => (
                <tr key={proc.id}>
                  <td>
                    {editingProcId === proc.id ? (
                      <input
                        type="text"
                        className="input"
                        value={editingProcName}
                        onChange={(e) => setEditingProcName(e.target.value)}
                      />
                    ) : (
                      <span
                        style={{
                          fontWeight: 500,
                          opacity: proc.active === false ? 0.5 : 1,
                        }}
                      >
                        {proc.name}
                      </span>
                    )}
                  </td>
                  <td>
                    {editingProcId === proc.id ? (
                      <select
                        className="select"
                        value={editingProcTypeId}
                        onChange={(e) => setEditingProcTypeId(e.target.value)}
                      >
                        {procedureTypes.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                        {typesById.get(proc.typeId)?.name || '—'}
                      </span>
                    )}
                  </td>
                  <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                    {editingProcId === proc.id ? (
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleSaveProcEdit(proc.id)}
                          disabled={saving}
                        >
                          <Check size={14} />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setEditingProcId(null)}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'inline-flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            setEditingProcId(proc.id);
                            setEditingProcName(proc.name);
                            setEditingProcTypeId(proc.typeId);
                          }}
                        >
                          <Edit3 size={14} />
                          Editează
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => toggleProcActive(proc)}
                        >
                          {proc.active === false ? 'Activează' : 'Arhivează'}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
