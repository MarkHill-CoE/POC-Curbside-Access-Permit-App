
import { GoogleGenAI, Type } from "@google/genai";

const RETRY_COUNT = 1;

export async function extractPostalCode(base64Image: string, documentType: 'Driver\'s License' | 'Vehicle Registration'): Promise<string | null> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  let attempts = 0;
  while (attempts <= RETRY_COUNT) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: 'image/jpeg',
                data: base64Image.split(',')[1] || base64Image,
              },
            },
            {
              text: `You are an OCR expert. Extract the Canadian postal code (Format: A1B 2C3) from this ${documentType}. This is an Alberta-issued document. Return only the alphanumeric characters of the postal code in JSON format. If no postal code is visible, return null.`
            }
          ]
        },
        config: {
          temperature: 0, // Deterministic
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              postalCode: {
                type: Type.STRING,
                description: "The extracted postal code (e.g., T5J2R7)",
                nullable: true
              }
            },
            required: ["postalCode"]
          }
        }
      });

      const text = response.text;
      if (!text) throw new Error("Empty response from AI");
      
      try {
        const result = JSON.parse(text);
        if (!result.postalCode || result.postalCode === "null") return null;
        
        // Clean up string: uppercase, remove spaces/dashes
        return result.postalCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
      } catch (jsonError) {
        console.error(`Failed to parse JSON response for ${documentType}:`, text);
        throw new Error("Invalid JSON response from AI");
      }
    } catch (error) {
      console.error(`OCR Error ${documentType} (Attempt ${attempts}):`, error);
      attempts++;
      if (attempts > RETRY_COUNT) break;
      await new Promise(r => setTimeout(r, 1000));
    }
  }
  return null;
}

export async function extractLicensePlate(base64Image: string): Promise<string | null> {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64Image.split(',')[1] || base64Image,
            },
          },
          {
            text: "Identify the vehicle license plate number from this image. Return only the alphanumeric plate number in JSON format."
          }
        ]
      },
      config: {
        temperature: 0,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            plate: {
              type: Type.STRING,
              description: "The extracted plate number",
              nullable: true
            }
          },
          required: ["plate"]
        }
      }
    });

    const text = response.text;
    if (!text) return null;

    try {
      const result = JSON.parse(text);
      return result.plate ? result.plate.toUpperCase().replace(/[^A-Z0-9]/g, '') : null;
    } catch (jsonError) {
      console.error("Failed to parse JSON response for license plate:", text);
      return null;
    }
  } catch (error) {
    console.error("Plate OCR Error:", error);
    return null;
  }
}