// ==========================
// Guardian AI - DeepSeek Integration
// Gemini-equivalent engine
// ==========================

import axios from "axios";
import Tesseract from "tesseract.js";

// --------------------------
// Types
// --------------------------
export type AgeGroup = "child" | "teen" | "adult";

export interface ToxicityResult {
  isToxic: boolean;
  severity: number;
  category: string;
  maskedText: string;
  explanation: string;
}

// --------------------------
// Helper: Severity mapping
// --------------------------
function severityLevelToNumber(level: string): number {
  switch (level) {
    case "high": return 85;
    case "medium": return 50;
    case "low": return 25;
    default: return 0;
  }
}

function mapGuardianResponseToToxicityResult(
  raw: any,
  originalContent: string
): ToxicityResult {
  const isToxic =
    raw.recommended_action === "block" ||
    raw.recommended_action === "warn";

  const severity =
    typeof raw.confidence === "number"
      ? raw.confidence
      : severityLevelToNumber(raw.severity);

  return {
    isToxic,
    severity,
    category: Array.isArray(raw.categories)
      ? raw.categories.join(", ")
      : "None",
    maskedText:
      raw.rewrite_suggestion ||
      (isToxic
        ? "⚠️ Guardian adjusted this message to promote respectful communication."
        : originalContent),
    explanation:
      raw.explanation ||
      (isToxic
        ? "Some wording here could be harmful. Guardian is here to help."
        : "Your message appears respectful and safe."),
  };
}

// --------------------------
// ✅ DeepSeek API call (REAL)
// --------------------------
async function callDeepSeek(prompt: string): Promise<any> {
  const response = await axios.post(
    "https://api.deepseek.com/v1/chat/completions",
    {
      model: "deepseek-chat",
      temperature: 0,
      messages: [
        {
          role: "system",
          content: `
You are Guardian AI, a cyber-safety and hate-speech detection engine.
You MUST respond with valid JSON only.
No markdown. No commentary.
          `,
        },
        {
          role: "user",
          content: prompt,
        },
      ],
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.DEEPSEEK_API_KEY}`,
        "Content-Type": "application/json",
      },
    }
  );

  return JSON.parse(response.data.choices[0].message.content);
}

// --------------------------
// Multi-modal analysis
// --------------------------
type MediaType = "text" | "audio" | "image";

// Placeholder for audio transcription
async function audioToText(_: Buffer): Promise<string> {
  return "Transcribed audio content";
}

// OCR for images
async function imageToText(imageBuffer: Buffer): Promise<string> {
  const { data: { text } } = await Tesseract.recognize(imageBuffer, "eng");
  return text;
}

// --------------------------
// Core Guardian Analysis
// --------------------------
export async function analyzeContent(
  input: string | Buffer,
  type: MediaType,
  ageGroup: AgeGroup
): Promise<Toxi
  