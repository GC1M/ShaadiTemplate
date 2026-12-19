import type { Faces } from '../designs'

// The sample couple's faces in this design, measured by scripts/faces.py with MediaPipe's face landmarker (the same
// model the family's photos go through, faces.ts): bride first, then groom. Each is [x, y, width, tilt, box]: the
// midpoint of the eyes and the cheek-to-cheek width in story px (the print art's own 540 x 756 px for print), tilt in
// degrees, and which box of face-<n>.jpg it wears (0 the still, 1 the print art, 2 smiling, 3 winking, 4 mouth open).
// The video's track is [frame, bride, groom] at every frame (30 a second) either of them moves or changes expression;
// fade: the couple fades in over the video's first two thirds of a second.
const at = (file: string) => `${import.meta.env.BASE_URL}site-art/shehar-sketch/${file}`
export const faces: Faces = {
  sample: [at('face-0.jpg'), at('face-1.jpg')],
  marks: at('faces.json'),
  still: [[159.3,484.4,41.5,-6.6,0],[357,481.4,42.2,-3.4,0]],
  print: [[159.3,484.4,41.5,-6.6,1],[357,481.4,42.2,-3.4,1]],
}
