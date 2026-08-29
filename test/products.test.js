const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const request = require('supertest');

const app = require('../src/server');

test('api products return image paths that resolve to existing local assets', async () => {
  const response = await request(app).get('/api/products').expect(200);
  const products = response.body;

  assert.ok(Array.isArray(products));
  assert.ok(products.length > 0);

  for (const product of products) {
    const imagePath = product.image || product.photos?.[0];
    assert.ok(imagePath, `missing image path for product ${product.id}`);
    assert.equal(imagePath.startsWith('/'), false, `image path should be relative: ${imagePath}`);

    const absoluteAssetPath = path.join(__dirname, '..', 'public', imagePath);
    assert.equal(fs.existsSync(absoluteAssetPath), true, `asset does not exist: ${absoluteAssetPath}`);
  }
});
