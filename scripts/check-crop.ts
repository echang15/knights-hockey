// Checks for web/src/crop.ts (square crop chooser math). Run: npx -w infra tsx ../scripts/check-crop.ts
import assert from 'node:assert/strict';
import { initialSquare, moveSquare, zoomSquare } from '../web/src/crop';

// starts as 60% of the short side, centred across, a third of the way down (faces sit high in action shots)
assert.deepEqual(initialSquare(1600, 1000), { x: 500, y: 133, size: 600 });
// portrait: short side is the width
assert.deepEqual(initialSquare(1000, 1600), { x: 200, y: 333, size: 600 });

// moving keeps the square inside the photo
const s = { x: 500, y: 133, size: 600 };
assert.deepEqual(moveSquare(s, 100, 50, 1600, 1000), { x: 600, y: 183, size: 600 });
assert.deepEqual(moveSquare(s, -900, -900, 1600, 1000), { x: 0, y: 0, size: 600 });
assert.deepEqual(moveSquare(s, 5000, 5000, 1600, 1000), { x: 1000, y: 400, size: 600 });

// zoom keeps the centre where it can, stays inside, and never goes below 10% or above the short side
assert.deepEqual(zoomSquare(s, 0.3, 1600, 1000), { x: 650, y: 283, size: 300 });
assert.deepEqual(zoomSquare(s, 1, 1600, 1000), { x: 300, y: 0, size: 1000 });
assert.equal(zoomSquare(s, 0.01, 1600, 1000).size, 100);
assert.deepEqual(zoomSquare({ x: 0, y: 0, size: 300 }, 0.8, 1600, 1000), { x: 0, y: 0, size: 800 });
console.log('ok');
