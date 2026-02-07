
import React from 'react';
// Correctly import ThreatIncident as it is the defined interface in types.ts
import { ThreatIncident } from '../types';

interface IncidentVaultProps {
  incidents: ThreatIncident[];
  onClose: () => void;
}

export const IncidentVault: React.FC<IncidentVaultProps> = ({ incidents, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white w-full max-w-3xl rounded-2xl shadow-2xl flex flex-col h-[80vh] overflow-hidden">
        <div className="p-6 border-b flex justify-between items-center bg-gray-50">
          <div>
            <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <i className="fas fa-vault text-amber-600"></i> Evidence Vault
            </h2>
            <p className="text-sm text-gray-500">Secure logs for incident reporting and safety reviews</p>
          </div>
          <div className="flex gap-2">
            <button 
              onClick={() => alert('Feature coming soon: Exporting encrypted PDF report...')}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 flex items-center gap-2"
            >
              <i className="fas fa-file-pdf"></i> Download Report
            </button>
            <button onClick={onClose} className="p-2 text-gray-400 hover:text-gray-600">
              <i className="fas fa-times text-xl"></i>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {incidents.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-gray-400">
              <i className="fas fa-folder-open text-5xl mb-4 opacity-20"></i>
              <p>No incidents recorded yet. Safety system active.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {incidents.map((incident) => (
                <div key={incident.id} className="border rounded-xl p-4 hover:border-indigo-200 transition-colors bg-white">
                  <div className="flex justify-between items-start mb-3">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        incident.type === 'incoming_attack' ? 'bg-blue-100 text-blue-700' : 'bg-amber-100 text-amber-700'
                      }`}>
                        {incident.type === 'incoming_attack' ? 'Incoming Attack' : 'Outgoing Moderation'}
                      </span>
                      <span className="text-xs text-gray-400">
                        {new Date(incident.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <span className={`text-xs font-bold ${incident.severity > 70 ? 'text-red-600' : 'text-orange-600'}`}>
                      Severity: {incident.severity}%
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-gray-50 p-3 rounded-lg border border-dashed">
                      <p className="text-xs font-bold text-gray-400 mb-1 uppercase">Original Content</p>
                      <p className="text-sm text-gray-800 italic">"{incident.content}"</p>
                    </div>
                    {incident.sanitized && (
                      <div className="bg-green-50 p-3 rounded-lg border border-dashed border-green-200">
                        <p className="text-xs font-bold text-green-600 mb-1 uppercase">Safety Adaptation</p>
                        <p className="text-sm text-gray-800 italic">"{incident.sanitized}"</p>
                      </div>
                    )}
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <span className="text-xs text-gray-500 font-medium italic">Category: {incident.category}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
