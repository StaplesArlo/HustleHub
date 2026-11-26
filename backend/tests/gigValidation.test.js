const { sanitizeText } = require('../utils/sanitizeText');
const Gig = require('../models/gigModel');

describe('gig text sanitisation', () => {
  test('removes HTML and script tags instead of storing executable markup', () => {
    expect(sanitizeText('<h1>Logo</h1><script>alert(1)</script><b>package</b>'))
      .toBe('Logo package');
  });

  test('normalises whitespace after tags are removed', () => {
    expect(sanitizeText('  Fast\n\n delivery <em>included</em>  '))
      .toBe('Fast delivery included');
  });
});

describe('gig schema booking contract', () => {
  test('uses a User ObjectId owner that booking records can reference', () => {
    const owner = Gig.schema.path('freelancer');
    expect(owner.instance).toBe('ObjectId');
    expect(owner.options.ref).toBe('User');
    expect(owner.options.required).toBe(true);
  });

  test('stores booking-critical availability and price fields with safe defaults', () => {
    expect(Gig.schema.path('price').instance).toBe('Number');
    expect(Gig.schema.path('isActive').getDefault()).toBe(true);
    expect(Gig.schema.path('deletedAt').getDefault()).toBeNull();
  });
});
