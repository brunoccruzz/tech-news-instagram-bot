// Estilo visual das fotos de fundo: still life conceitual, luz quente, tons claros com laranja
export const IMAGE_STYLE =
  "editorial still life photography, conceptual, objects resting on a clean desk, soft warm window light, " +
  "orange and peach glow in the background, shallow depth of field, blurred background, light neutral tones, " +
  "photorealistic, minimal composition, vertical 4:5, no text, no letters, no logos, no brand names, no people";

export function buildImagePrompt(scene: string): string {
  return `${scene.trim().replace(/\.$/, "")}. ${IMAGE_STYLE}`;
}

/** Busca de banco de fotos puxando pro mesmo estilo. */
export function stockQuery(query: string): string {
  return `${query} still life`;
}
