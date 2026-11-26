// Shared by the gig pages. The categories match GIG_CATEGORIES in backend/models/gigModel.js;
// the API checks the category again, so this list only has to be kept in step for the dropdowns.
export const GIG_CATEGORIES = [
  'design',
  'writing',
  'development',
  'marketing',
  'video',
  'music',
  'business',
  'lifestyle',
  'other',
];

export function categoryLabel(category) {
  if (!category) return '';
  return category.charAt(0).toUpperCase() + category.slice(1);
}

// The same rules as backend/validation/gigValidation.js, checked in the browser first so people
// get an answer straight away. The API still validates everything itself.
export function validateGig(values) {
  const errors = {};
  const title = values.title.trim();
  const description = values.description.trim();
  const price = Number(values.price);
  const deliveryTime = Number(values.deliveryTime);

  if (title.length < 3 || title.length > 100) errors.title = 'Title must be between 3 and 100 characters.';
  if (description.length < 20 || description.length > 2000) {
    errors.description = 'Description must be between 20 and 2000 characters.';
  }
  if (!GIG_CATEGORIES.includes(values.category)) errors.category = 'Choose a category.';
  if (!Number.isFinite(price) || price < 1 || price > 1000000) errors.price = 'Price must be between R1 and R1 000 000.';
  if (!Number.isInteger(deliveryTime) || deliveryTime < 1 || deliveryTime > 365) {
    errors.deliveryTime = 'Delivery time must be a whole number of days between 1 and 365.';
  }
  return errors;
}
