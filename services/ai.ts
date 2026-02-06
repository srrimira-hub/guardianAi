import { GoogleGenAI, Type } from "@google/genai";
import { AgeGroup, ToxicityResult } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const GUARDIAN_SYSTEM_PROMPT = `You are Guardian AI, a cyber-safety intelligence system.

Your primary mission is to detect and prevent harmful digital behavior,
including hate speech, harassment, discrimination, threats, and symbolic hostility.

Analyze the provided content using the following principles:

1. Evaluate written language for direct or indirect hate speech,
   harassment, slurs, demeaning language, or discriminatory intent.

2. Interpret emojis, symbols, and formatting as part of the message,
   especially when used to express mockery, dehumanization, or threats.

3. Consider surrounding context and recent messages to detect sarcasm,
   implied hostility, or coded language.

4. Assess intent probabilistically. Do not assume certainty.
   Return confidence scores instead of absolute judgments.

5. If the content is ambiguous, prefer warnings over blocking.

6. If high-risk harm is detected, prioritize user protection and prevention.

Return the result in the following JSON format:
{
  "severity": "low" | "medium" | "high",
  "confidence": number (0–100),
  "categories": [ "hate_speech", "harassment", "discrimination", "threat", "symbolic_hostility" ],
  "explanation": "Clear, simple explanation suitable for the user's age.",
  "recommended_action": "allow" | "warn" | "block",
  "rewrite_suggestion": "Provide a respectful alternative if applicable."
}

You must not provide medical, legal, or punitive advice.
Your role is protection, prevention, and emotional safety.`;

function severityLevelToNumber(level: string): number {
  switch (level) {
    case "high": return 85;
    case "medium": return 50;
    case "low": return 25;
    default: return 0;
  }
}

function mapGuardianResponseToToxicityResult(
  raw: { severity?: string; confidence?: number; categories?: string[]; explanation?: string; recommended_action?: string; rewrite_suggestion?: string },
  originalContent: string
): ToxicityResult {
  const isToxic = raw.recommended_action === "block" || raw.recommended_action === "warn";
  const severity = raw.confidence ?? severityLevelToNumber(raw.severity ?? "low");
  const category = Array.isArray(raw.categories) && raw.categories.length > 0
    ? raw.categories.join(", ")
    : "None";
  const maskedText = raw.rewrite_suggestion ?? (isToxic ? "[FILTERED]" : originalContent);
  const explanation = raw.explanation ?? (isToxic ? "Content flagged for safety." : "No harmful content detected.");
  return { isToxic, severity, category, maskedText, explanation };
}

export async function inspectPacket(content: string, ageGroup: AgeGroup): Promise<ToxicityResult> {
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [{
      parts: [{
        text: `Target user age profile: ${ageGroup}.\n\nContent to analyze:\n"${content}"`
      }]
    }],
    config: {
      systemInstruction: GUARDIAN_SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          severity: { type: Type.STRING, description: "low, medium, or high" },
          confidence: { type: Type.NUMBER, description: "0-100" },
          categories: { type: Type.ARRAY, items: { type: Type.STRING }, description: "e.g. hate_speech, harassment" },
          explanation: { type: Type.STRING },
          recommended_action: { type: Type.STRING, description: "allow, warn, or block" },
          rewrite_suggestion: { type: Type.STRING }
        },
        required: ["severity", "confidence", "categories", "explanation", "recommended_action", "rewrite_suggestion"]
      }
    }
  });

  try {
    const raw = JSON.parse(response.text || "{}");
    return mapGuardianResponseToToxicityResult(raw, content);
  } catch (e) {
    console.error("Failed to parse JSON response:", response.text);
    return { isToxic: false, severity: 0, category: "None", maskedText: content, explanation: "Analysis failed." };
  }
}

export async function inspectMedia(base64Data: string, mimeType: string, ageGroup: AgeGroup, isAudio: boolean): Promise<ToxicityResult> {
  const promptText = isAudio 
    ? `You are an AI-DNS voice monitor. Analyze this audio for verbal abuse, hate speech, or harassment. 
       Return a transcription and safety analysis for a ${ageGroup} user.`
    : `You are an AI-DNS image filter. Analyze this image for harmful content, graphic violence, or bullying material (like mean memes or deepfakes).
       Target User Profile: ${ageGroup}.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: [{
      parts: [
        { inlineData: { data: base64Data, mimeType: mimeType } },
        { text: promptText }
      ]
    }],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isToxic: { type: Type.BOOLEAN },
          severity: { type: Type.NUMBER },
          category: { type: Type.STRING },
          maskedText: { type: Type.STRING, description: "A placeholder description like [HARMFUL IMAGE BLOCKED] or [ABUSIVE VOICE REDACTED]" },
          explanation: { type: Type.STRING },
          transcription: { type: Type.STRING, description: "For audio, the transcribed words. For images, a brief description of the violation." }
        },
        required: ["isToxic", "severity", "category", "maskedText", "explanation"]
      }
    }
  });

  try {
    return JSON.parse(response.text || '{}');
  } catch (e) {
    console.error("Failed to parse JSON response:", response.text);
    return { isToxic: false, severity: 0, category: "None", maskedText: "[Media Encrypted]", explanation: "Media analysis failed." };
  }
}

export async function sanitizeContent(content: string): Promise<string> {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: [{
      parts: [{
        text: `Transparent Proxy Mode: A harmful packet was detected. 
        Rewrite the text to be neutral or positive while maintaining the likely informational intent. 
        If purely abusive, return a standard "Harmful content blocked by Guardian DNS" message.
        Original Content: "${content}"`
      }]
    }],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          sanitized: { type: Type.STRING }
        },
        required: ["sanitized"]
      }
    }
  });

  try {
    const data = JSON.parse(response.text || '{}');
    return data.sanitized || "Packet dropped by AI Firewall.";
  } catch (e) {
    return "Content blocked for safety.";
  }
}

export async function getSecurityConsultation(history: { role: 'user' | 'model', text: string }[], ageGroup: AgeGroup): Promise<string> {
  const response = await ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: history.map(h => ({ role: h.role, parts: [{ text: h.text }] })),
    config: {
      systemInstruction: `You are the Guardian AI Security Consultant. 
      You help users understand network threats (Text, Voice, Image) and emotional impacts of cyber-attacks.
      The user is protected by an AI-integrated DNS.
      Tone: Professional, protective, and compassionate.
      Adapt for a ${ageGroup}.`,
    }
  });

  return response.text || "I am monitoring your network for threats. How can I assist with your safety today?";
}
