
import React from 'react';

interface SeverityMeterProps {
  score: number;
}

export const SeverityMeter: React.FC<SeverityMeterProps> = ({ score }) => {
  const getColor = () => {
    if (score < 30) return 'bg-yellow-400';
    if (score < 70) return 'bg-orange-500';
    return 'bg-red-600';
  };

  const getLabel = () => {
    if (score < 30) return 'Low Intensity';
    if (score < 70) return 'Moderate Intensity';
    return 'High Intensity / Hate Speech';
  };

  return (
    <div className="w-full mt-2">
      <div className="flex justify-between items-center mb-1">
        <span className="text-xs font-semibold text-gray-600 uppercase">Severity Level</span>
        <span className={`text-xs font-bold px-2 py-0.5 rounded ${getColor()} text-white`}>
          {getLabel()}
        </span>
      </div>
      <div className="w-full bg-gray-200 rounded-full h-2.5 overflow-hidden">
        <div 
          className={`h-full transition-all duration-500 ${getColor()}`} 
          style={{ width: `${score}%` }}
        ></div>
      </div>
    </div>
  );
};
