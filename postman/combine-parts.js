// Combines every Postman collection in postman/parts into one collection:
//   postman/HustleHubPlus.postman_collection.json
//
// Run it from the repo folder:  node postman/combine-parts.js
//
// Why a script instead of dragging folders around in Postman: it gives the same result every
// time, keeps the folders in the right order, and checks that no token or password ends up in
// the file that goes on GitHub.

const fs = require('fs');
const path = require('path');

const PARTS_DIR = path.join(__dirname, 'parts');
const OUT_FILE = path.join(__dirname, 'HustleHubPlus.postman_collection.json');
const SCHEMA = 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json';

// Parts run in this order. Setup must come first because it creates the test users and saves
// their tokens. Any part not named here runs after these, in alphabetical order.
const ORDER = ['setup', 'auth', 'admin', 'gigs', 'bookings', 'transactions', 'income', 'security'];

// Folders whose name mentions rate limiting run last: once a limit is hit, the requests after
// it would be refused too.
const RATE_LIMIT_FOLDER = /rate[\s_-]?limit/i;

// Variables that hold secrets are left out of the combined file completely. The tokens are
// created by the Setup folder while the collection runs, and the admin's details are given to
// Newman with --env-var, so none of them ever needs to be saved.
const SECRET_KEY = /token|password|secret/i;
const SAFE_TO_KEEP = new Set(['testPassword']); // throwaway password for the Setup test users

function partRank(fileName) {
  const base = fileName.split('.')[0].toLowerCase();
  const index = ORDER.indexOf(base);
  return index === -1 ? ORDER.length : index;
}

function countRequests(items) {
  return items.reduce((total, item) => total + (Array.isArray(item.item) ? countRequests(item.item) : 1), 0);
}

function fail(message) {
  console.error(`\nERROR: ${message}`);
  console.error('Nothing was written. Fix the problem above and run the command again.');
  process.exit(1);
}

if (!fs.existsSync(PARTS_DIR)) fail(`There is no folder ${PARTS_DIR}.`);

const files = fs
  .readdirSync(PARTS_DIR)
  .filter((name) => name.endsWith('.postman_collection.json'))
  .sort((a, b) => partRank(a) - partRank(b) || a.localeCompare(b));

if (files.length === 0) fail('postman/parts has no *.postman_collection.json files.');

const warnings = [];
const variables = new Map();
let items = [];

for (const file of files) {
  let collection;
  try {
    collection = JSON.parse(fs.readFileSync(path.join(PARTS_DIR, file), 'utf8'));
  } catch (error) {
    fail(`${file} is not valid JSON (${error.message}). Export it from Postman again.`);
  }
  if (!collection.info || !Array.isArray(collection.item)) {
    fail(`${file} is not a Postman collection. Export it with Export collection > Export JSON.`);
  }
  if (!String(collection.info.schema || '').includes('v2.1')) {
    warnings.push(`${file} is not in the Collection v2.1 format. Export it again as v2.1.`);
  }

  // Collection-level scripts and auth would be lost when the folders move into a new
  // collection, so they are copied onto each of the part's top-level folders instead.
  const sharedEvents = Array.isArray(collection.event) ? collection.event : [];
  if (sharedEvents.length > 0) {
    warnings.push(`${file} has scripts on the collection itself. They were copied onto its folders (rule 9).`);
  }
  for (const item of collection.item) {
    const copy = JSON.parse(JSON.stringify(item));
    if (sharedEvents.length > 0) copy.event = [...JSON.parse(JSON.stringify(sharedEvents)), ...(copy.event || [])];
    if (collection.auth && !copy.auth) copy.auth = JSON.parse(JSON.stringify(collection.auth));
    items.push(copy);
  }

  for (const variable of collection.variable || []) {
    if (!variable || !variable.key) continue;
    const value = variable.value === undefined || variable.value === null ? '' : String(variable.value);
    if (SECRET_KEY.test(variable.key) && !SAFE_TO_KEEP.has(variable.key)) {
      if (value !== '') warnings.push(`${file}: the variable "${variable.key}" had a value, so it was left out (secrets never go on GitHub).`);
      continue;
    }
    const existing = variables.get(variable.key);
    if (!existing || (existing.value === '' && value !== '')) {
      variables.set(variable.key, { key: variable.key, value, type: 'string' });
    }
  }
}

// Rate-limit folders go to the end, keeping their order otherwise
items = [...items.filter((item) => !RATE_LIMIT_FOLDER.test(item.name)), ...items.filter((item) => RATE_LIMIT_FOLDER.test(item.name))];

const names = items.map((item) => item.name);
const duplicates = names.filter((name, index) => names.indexOf(name) !== index);
if (duplicates.length > 0) warnings.push(`More than one top-level folder is called: ${[...new Set(duplicates)].join(', ')}`);
if (!names.some((name) => /^setup$/i.test(name))) {
  warnings.push('There is no Setup folder, so the token variables will be empty. Copy setup.postman_collection.json into postman/parts.');
}

if (!variables.has('baseUrl') || variables.get('baseUrl').value === '') {
  variables.set('baseUrl', { key: 'baseUrl', value: 'https://localhost:8443', type: 'string' });
}

const combined = {
  info: {
    name: 'HustleHub+ API - Part 3',
    description:
      'All the API tests (Parts 2 and 3) in one collection, combined from postman/parts by postman/combine-parts.js. ' +
      'The Setup folder runs first and creates the test users. Run it with Newman from the repo folder; ' +
      'the admin login needs --env-var "adminEmail=..." --env-var "adminPassword=..." and those values are never saved here.',
    schema: SCHEMA,
  },
  item: items,
  variable: [...variables.values()],
};

const output = `${JSON.stringify(combined, null, '\t')}\n`;

// Last safety check: a JSON Web Token always starts with "eyJ". If one is in the output, someone
// saved a real token in their part, and it must not go on GitHub.
const tokenMatch = output.match(/eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+/);
if (tokenMatch) {
  const culprit = files.find((file) => fs.readFileSync(path.join(PARTS_DIR, file), 'utf8').includes(tokenMatch[0]));
  fail(`A saved token (starting ${tokenMatch[0].slice(0, 12)}...) was found in ${culprit || 'a part'}. Remove it from that file first.`);
}

fs.writeFileSync(OUT_FILE, output);

console.log(`Combined ${files.length} parts into postman/${path.basename(OUT_FILE)}\n`);
console.log('Parts, in the order they run:');
files.forEach((file, index) => console.log(`  ${index + 1}. ${file}`));
console.log('\nTop-level folders, in the order they run:');
items.forEach((item, index) => {
  const count = Array.isArray(item.item) ? countRequests(item.item) : 1;
  console.log(`  ${index + 1}. ${item.name} (${count} request${count === 1 ? '' : 's'})`);
});
console.log(`\nTotal requests: ${countRequests(items)}`);
console.log(`Variables: ${[...variables.keys()].join(', ')}`);
if (warnings.length > 0) {
  console.log('\nWarnings:');
  warnings.forEach((warning) => console.log(`  - ${warning}`));
} else {
  console.log('\nNo warnings.');
}
