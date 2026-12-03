import React from 'react';
import { Printer, X } from 'lucide-react';
import { CaseItem, PrintSettings } from '../types';
import { formatDateDDMMYYYY } from '../utils/dates';

interface PrintableSheetProps {
  selectedDate: string;
  cases: CaseItem[];
  printSettings: PrintSettings;
}

export const PrintableSheet: React.FC<PrintableSheetProps> = ({
  selectedDate,
  cases,
  printSettings,
}) => {
  const activeCases = cases.filter((c) => c.status === 'scheduled');

  return (
    <div className="print-sheet" id="printable-a4-sheet">
      <div className="print-sheet-header">
        <h1 className="print-sheet-title">PROGRAM OPERATOR</h1>
        <div className="print-sheet-date">{formatDateDDMMYYYY(selectedDate)}</div>
      </div>

      {activeCases.length === 0 ? (
        <div
          style={{
            border: '1px solid #000',
            padding: '24px 16px',
            textAlign: 'center',
            fontStyle: 'italic',
          }}
        >
          Nu există intervenții programate
        </div>
      ) : (
        <table className="print-table">
          <thead>
            <tr>
              <th className="print-col-nr">Nr. crt.</th>
              <th className="print-col-patient">Nume și prenume pacientă</th>
              <th className="print-col-age">Vârsta</th>
              <th className="print-col-diagnosis">Diagnostic</th>
              <th className="print-col-operation">Operație</th>
              <th className="print-col-team">Echipa operatorie</th>
            </tr>
          </thead>
          <tbody>
            {activeCases.map((item, idx) => {
              const orderedTeam = [...(item.team || [])].sort(
                (a, b) => Number(Boolean(b.isPrimary)) - Number(Boolean(a.isPrimary))
              );

              return (
                <tr key={item.id}>
                  <td className="print-col-nr">{idx + 1}</td>
                  <td>{item.patientName}</td>
                  <td className="print-col-age">
                    {item.age != null ? `${item.age} ani` : ''}
                  </td>
                  <td>{item.diagnosis}</td>
                  <td>
                    {(item.procedures || []).map((proc, pIdx) => (
                      <span
                        key={`${proc.procedureId}-${pIdx}`}
                        className="print-line"
                      >
                        {proc.name}
                      </span>
                    ))}
                  </td>
                  <td>
                    {orderedTeam.map((member) => (
                      <span key={member.doctorId} className="print-line">
                        {member.displayTitle}
                      </span>
                    ))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      <div className="print-signatures">
        <div className="print-signature-block">
          <div className="print-signature-role">{printSettings.leftRoleTitle}</div>
          <div className="print-signature-name">{printSettings.leftSignatoryName}</div>
          <div className="print-signature-line">Semnătura și parafa</div>
        </div>
        <div className="print-signature-block">
          <div className="print-signature-role">{printSettings.rightRoleTitle}</div>
          <div className="print-signature-name">{printSettings.rightSignatoryName}</div>
          <div className="print-signature-line">Semnătura și parafa</div>
        </div>
      </div>
    </div>
  );
};

interface PrintSheetModalProps {
  selectedDate: string;
  cases: CaseItem[];
  printSettings: PrintSettings;
  onClose: () => void;
}

export const PrintSheetModal: React.FC<PrintSheetModalProps> = ({
  selectedDate,
  cases,
  printSettings,
  onClose,
}) => {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="modal-backdrop no-print" role="dialog" aria-modal="true">
      <div className="modal-card modal-card-wide">
        <div className="modal-header">
          <div>
            <h2 className="modal-title">
              Previzualizare tipărire A4 peisaj – {formatDateDDMMYYYY(selectedDate)}
            </h2>
            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              Din fereastra de tipărire puteți alege imprimanta sau „Salvare ca PDF”.
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              id="btn-confirm-print"
              className="btn btn-primary"
              onClick={handlePrint}
            >
              <Printer size={16} />
              Tipărește / Salvează PDF
            </button>
            <button
              type="button"
              className="btn btn-icon"
              onClick={onClose}
              aria-label="Închide previzualizarea"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="print-preview-stage">
          <PrintableSheet
            selectedDate={selectedDate}
            cases={cases}
            printSettings={printSettings}
          />
        </div>
      </div>
    </div>
  );
};
