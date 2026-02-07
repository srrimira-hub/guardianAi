
export type AgeGroup = 'Child' | 'Teen' | 'Adult';
export type MediaType = 'TEXT' | 'VOICE' | 'IMAGE';

export interface NetworkEvent {
  id: string;
  type: 'REQUEST' | 'RESPONSE';
  mediaType: MediaType;
  sourceApp: string;
  target: string;
  originalContent: string; // Text content or Base64 data
  sanitizedContent?: string;
  timestamp: number;
  toxicity?: ToxicityResult;
  status: 'CLEARED' | 'BLOCKED' | 'SANITIZED';
}

export interface ToxicityResult {
  isToxic: boolean;
  severity: number; // 0 to 100
  category: string;
  maskedText: string;
  explanation: string;
  transcription?: string; // For voice analysis
}

export interface ThreatIncident {
  id: string;
  content: string;
  mediaType: MediaType;
  sanitized?: string;
  severity: number;
  type: 'incoming_attack' | 'outgoing_violation';
  timestamp: number;
  category: string;
  sourceApp: string;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}
