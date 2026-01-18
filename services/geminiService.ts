
import { GoogleGenAI, Type } from "@google/genai";

const RETRY_COUNT = 2;

export async function extractPostalCode(base64Image: string, documentType: 'Driver\'s License' | 'Vehicle Registration'): Promise<string | null> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  let attempts = 0;
  while (attempts <= RETRY_COUNT) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-pro-preview",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: 'image/jpeg',
                data: base64Image.split(',')[1] || base64Image,
              },
            },
            {
              text: `Extract the primary alphanumeric postal code from this ${documentType} image. Return the postal code in JSON format. If not found, return null.`
            }
          ]
        },
        config: {
          temperature: 0.1,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              postalCode: {
                type: Type.STRING,
                description: "The extracted postal code, or 'null' if not found",
                nullable: true
              }
            },
            required: ["postalCode"]
          }
        }
      });

      const text = response.text;
      if (!text) throw new Error("Empty response from model");
      
      const result = JSON.parse(text);
      return result.postalCode && result.postalCode !== "null" ? result.postalCode.toUpperCase().replace(/\s/g, '') : null;
    } catch (error) {
      console.error(`Attempt ${attempts + 1} failed for ${documentType}:`, error);
      attempts++;
      if (attempts > RETRY_COUNT) break;
      // Exponential backoff
      await new Promise(r => setTimeout(r, 1000 * attempts));
    }
  }
  return null;
}
