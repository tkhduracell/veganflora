import { ApiError } from "@google/genai";
import { HttpsError } from "firebase-functions/https";

/**
 * Turns whatever an import threw into an HttpsError the web app can show.
 *
 * A callable that throws anything but an HttpsError reaches the client as the bare
 * "INTERNAL", which hides why an import failed (e.g. the Gemini account ran out of
 * prepaid credits, HTTP 402). The messages are fixed Swedish strings shown as-is in the
 * import banner; the original error is logged by the caller, never sent to the client.
 */
export function toImportError(err: unknown): HttpsError {
	if (err instanceof HttpsError) return err;

	if (err instanceof ApiError) {
		switch (err.status) {
			case 402:
				return new HttpsError(
					"resource-exhausted",
					"Importen är pausad: Gemini-kontot har slut på förbetalda krediter. Fyll på i AI Studio.",
				);
			case 429:
				return new HttpsError(
					"resource-exhausted",
					"Gemini tar emot för många anrop just nu. Försök igen om en stund.",
				);
			case 401:
			case 403:
				return new HttpsError(
					"failed-precondition",
					"Gemini avvisade API-nyckeln. Kontrollera GEMINI_API_KEY.",
				);
			case 500:
			case 503:
			case 504:
				return new HttpsError(
					"unavailable",
					"Gemini är tillfälligt otillgängligt. Försök igen om en stund.",
				);
		}
	}

	return new HttpsError(
		"internal",
		"Importen misslyckades. Se funktionsloggarna för detaljer.",
	);
}
